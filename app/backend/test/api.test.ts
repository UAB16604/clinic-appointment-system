import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { connect, type Db } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';
import { seed } from '../src/seed.ts';
import { testDb } from './database.ts';

const config = readConfig({});
const password = 'only-for-tests';
let db: Db;
let server: Server;

/** One browser: remembers its own cookie. */
function browser(base = server) {
  let cookie = '';
  return async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`http://127.0.0.1:${(base.address() as AddressInfo).port}/api${path}`, {
      method,
      headers: { cookie, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0]!;
    const text = await res.text();
    return { status: res.status, setCookie, body: text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : text };
  };
}

async function signedIn(email: string) {
  const call = browser();
  assert.equal((await call('POST', '/auth/login', { email, password })).status, 200);
  return call;
}

let patients = 0;
async function newPatient() {
  const call = browser();
  patients += 1;
  const res = await call('POST', '/auth/register', { name: `Patient ${patients}`, email: `p${patients}@test.example`, password });
  assert.equal(res.status, 201);
  return call;
}

/** The next weekday that is at least `ahead` days away. */
function weekday(ahead: number): string {
  const date = new Date(Date.now() + ahead * 86_400_000);
  while ([0, 6].includes(date.getUTCDay())) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

async function doctorId(call: ReturnType<typeof browser>, name: string): Promise<number> {
  return (await call('GET', '/doctors')).body.find((doctor: { name: string }) => doctor.name.includes(name)).id;
}

before(async () => {
  db = await testDb();
  await migrate(db);
  await seed(db, { ADMIN_PASSWORD: password, DEMO_PASSWORD: password }, config.timeZone);
  server = createApp(db, config).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
});
after(async () => {
  server.close();
  await db.close();
});

test('starting again changes nothing', async () => {
  await migrate(db);
  await seed(db, { ADMIN_PASSWORD: password, DEMO_PASSWORD: password }, config.timeZone);
  const [row] = await db.query<{ users: number }>('SELECT count(*)::int AS users FROM users WHERE email LIKE $1', ['%@clinic.example']);
  assert.equal(row!.users, 6);
});

test('health reports the database', async () => {
  const res = await browser()('GET', '/health');
  assert.deepEqual([res.status, res.body.database], [200, 'connected']);
});

test('health answers 503 while the database is away', async () => {
  const offline = connect('postgres://nobody@127.0.0.1:1/none');
  const app = createApp(offline, config).listen(0, '127.0.0.1');
  await new Promise((resolve) => app.once('listening', resolve));
  const res = await browser(app)('GET', '/health');
  app.close();
  await assert.rejects(offline.transaction(async () => undefined));
  await offline.close();
  assert.equal(res.status, 503);
});

test('patients can register, sign out and sign in', async () => {
  const call = browser();
  const account = { name: 'Hina', email: 'Hina@Test.example', password };
  const created = await call('POST', '/auth/register', account);
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'patient');
  assert.match(created.setCookie!, /HttpOnly; SameSite=Strict/);
  assert.equal((await call('GET', '/auth/me')).body.user.email, 'hina@test.example');
  assert.equal((await browser()('POST', '/auth/register', account)).status, 409);

  assert.equal((await call('POST', '/auth/logout')).status, 204);
  assert.equal((await call('GET', '/auth/me')).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'hina@test.example', password: 'wrong' })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'nobody@test.example', password })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'hina@test.example', password })).status, 200);
});

test('invalid input is rejected with a clear message', async () => {
  const call = browser();
  for (const [body, message] of [
    [{ name: 'A', email: 'nope', password }, /valid email/],
    [{ name: ' ', email: 'a@test.example', password }, /Name is required/],
    [{ name: 'A', email: 'a@test.example', password: 'short' }, /10 characters/],
    [undefined, /./],
  ] as const) {
    const res = await call('POST', '/auth/register', body);
    assert.equal(res.status, 400);
    assert.match(res.body.error, message);
  }
  assert.equal((await call('GET', '/nothing')).status, 401);
  assert.equal((await (await newPatient())('GET', '/nothing')).status, 404);
});

test('nobody gets data without the right role', async () => {
  assert.equal((await browser()('GET', '/appointments')).status, 401);
  const patient = await newPatient();
  for (const path of ['/admin/summary', '/admin/doctors', '/working-hours']) {
    assert.equal((await patient('GET', path)).status, 403, path);
  }
  const doctor = await signedIn('ayesha.khan@clinic.example');
  assert.equal((await doctor('POST', '/appointments', {})).status, 403);
});

test('a time can only be booked once', async () => {
  const [first, second] = [await newPatient(), await newPatient()];
  const id = await doctorId(first, 'Ayesha');
  const visit = { doctorId: id, day: weekday(10), time: '10:00', reason: 'Check-up' };
  const results = await Promise.all([first('POST', '/appointments', visit), second('POST', '/appointments', visit)]);
  assert.deepEqual(results.map((res) => res.status).sort((a, b) => a - b), [201, 409]);

  const slots = (await first('GET', `/doctors/${id}/slots?day=${visit.day}`)).body;
  assert.equal(slots.length, 8);
  assert.equal(slots.find((slot: { time: string }) => slot.time === '10:00').free, false);
});

test('a patient cannot be in two places at once', async () => {
  const patient = await newPatient();
  const visit = { day: weekday(11), time: '09:00', reason: 'Check-up' };
  assert.equal((await patient('POST', '/appointments', { ...visit, doctorId: await doctorId(patient, 'Bilal') })).status, 201);
  const res = await patient('POST', '/appointments', { ...visit, doctorId: await doctorId(patient, 'Sana') });
  assert.deepEqual([res.status, res.body.error], [409, 'You already have an appointment at this time.']);
});

test('times outside working hours cannot be booked', async () => {
  const patient = await newPatient();
  const visit = { doctorId: await doctorId(patient, 'Usman'), day: weekday(12), time: '10:00', reason: 'Check-up' };
  for (const change of [{ time: '08:30' }, { time: '13:00' }, { time: '10:15' }, { day: '2020-01-06' }, { day: weekday(90) }, { reason: '' }]) {
    assert.equal((await patient('POST', '/appointments', { ...visit, ...change })).status, 400, JSON.stringify(change));
  }
});

test('a cancelled time is free again, and only for its owner to cancel', async () => {
  const [owner, other] = [await newPatient(), await newPatient()];
  const visit = { doctorId: await doctorId(owner, 'Sana'), day: weekday(13), time: '11:00', reason: 'Fever' };
  const { id } = (await owner('POST', '/appointments', visit)).body;

  assert.equal((await other('PATCH', `/appointments/${id}`, { status: 'cancelled' })).status, 404);
  assert.equal((await owner('PATCH', `/appointments/${id}`, { status: 'completed' })).status, 403);
  assert.equal((await owner('PATCH', `/appointments/${id}`, { status: 'cancelled' })).status, 204);
  assert.equal((await owner('PATCH', `/appointments/${id}`, { status: 'cancelled' })).status, 409);
  assert.equal((await other('POST', '/appointments', visit)).status, 201);
  assert.equal((await owner('GET', '/appointments?status=cancelled')).body.length, 1);
  assert.equal((await other('GET', '/appointments')).body.length, 1);
});

test('a doctor completes a visit with notes, on its day', async () => {
  const doctor = await signedIn('bilal.ahmed@clinic.example');
  const [future] = (await doctor('GET', '/appointments')).body;
  assert.equal((await doctor('PATCH', `/appointments/${future.id}`, { status: 'completed' })).status, 409);

  const [today] = await db.query<{ id: number }>(
    `INSERT INTO appointments (doctor_id, patient_id, day, time, reason)
     SELECT d.id, p.id, (now() AT TIME ZONE $1)::date, '00:00', 'Rash' FROM users d, users p
     WHERE d.email = 'bilal.ahmed@clinic.example' AND p.email = 'patient@clinic.example' RETURNING id`,
    [config.timeZone],
  );
  const patient = await signedIn('patient@clinic.example');
  assert.equal((await patient('PATCH', `/appointments/${today!.id}`, { status: 'cancelled' })).status, 409);
  assert.equal((await doctor('PATCH', `/appointments/${today!.id}`, { status: 'completed', notes: 'Use the cream' })).status, 204);
  const [done] = (await patient('GET', '/appointments?status=completed')).body;
  assert.deepEqual([done.notes, done.upcoming], ['Use the cream', false]);
});

test('a doctor sets working hours', async () => {
  const doctor = await signedIn('usman.tariq@clinic.example');
  const hours = [{ weekday: 1, start: '14:00', end: '16:30' }];
  assert.equal((await doctor('PUT', '/working-hours', hours)).status, 204);
  assert.deepEqual((await doctor('GET', '/working-hours')).body, hours);
  assert.equal((await doctor('PUT', '/working-hours', [{ weekday: 1, start: '14:00', end: '13:00' }])).status, 400);
  assert.equal((await doctor('PUT', '/working-hours', [...hours, ...hours])).status, 400);
});

test('an admin manages doctors and sees the numbers', async () => {
  const admin = await signedIn('admin@clinic.example');
  const input = { name: 'Dr. New', email: 'new@clinic.test', password, specialty: 'ENT', room: '9' };
  const { id } = (await admin('POST', '/admin/doctors', input)).body;
  assert.equal((await admin('POST', '/admin/doctors', input)).status, 409);

  const doctor = await signedIn('new@clinic.test');
  assert.equal((await admin('PATCH', `/admin/doctors/${id}`, { active: false })).status, 204);
  assert.equal((await doctor('GET', '/auth/me')).status, 401);
  assert.equal((await admin('GET', '/doctors')).body.some((row: { id: number }) => row.id === id), false);
  assert.equal((await admin('GET', '/admin/doctors')).body.some((row: { id: number }) => row.id === id), true);
  assert.equal((await admin('PATCH', '/admin/doctors/999999', { active: false })).status, 404);

  const { totals, week } = (await admin('GET', '/admin/summary')).body;
  assert.equal(totals.doctors, 4);
  assert.ok(totals.upcoming >= 5);
  assert.equal(week.length, 7);
});

test('too many wrong passwords are blocked', async () => {
  const call = browser();
  let status = 0;
  for (let i = 0; i < 25 && status !== 429; i += 1) {
    status = (await call('POST', '/auth/login', { email: 'x@test.example', password: 'wrong' })).status;
  }
  assert.equal(status, 429);
});
