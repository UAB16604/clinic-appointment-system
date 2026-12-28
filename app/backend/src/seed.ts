import type { Db } from './db.ts';
import { createUser } from './services/auth.ts';
import { addDoctor } from './services/doctors.ts';

const DOCTORS = [
  { name: 'Dr. Ayesha Khan', email: 'ayesha.khan@clinic.example', specialty: 'Cardiology', room: '201' },
  { name: 'Dr. Bilal Ahmed', email: 'bilal.ahmed@clinic.example', specialty: 'Dermatology', room: '104' },
  { name: 'Dr. Sana Malik', email: 'sana.malik@clinic.example', specialty: 'Pediatrics', room: '112' },
  { name: 'Dr. Usman Tariq', email: 'usman.tariq@clinic.example', specialty: 'General medicine', room: '101' },
];
const VISITS = [
  { doctor: 0, days: 1, time: '09:30', reason: 'Follow-up on blood pressure' },
  { doctor: 3, days: 2, time: '10:00', reason: 'Seasonal allergy' },
  { doctor: 1, days: 3, time: '11:30', reason: 'Skin rash' },
];

/** Makes the first admin, and sample data when a demo password is set. Runs again without changing anything. */
export async function seed(db: Db, env: NodeJS.ProcessEnv, timeZone: string): Promise<void> {
  const [admin] = await db.query("SELECT 1 FROM users WHERE role = 'admin'");
  if (!admin && env.ADMIN_PASSWORD) {
    await ignoreExisting(
      createUser(db, { name: 'Clinic Admin', email: 'admin@clinic.example', password: env.ADMIN_PASSWORD, role: 'admin' }),
    );
  }

  const password = env.DEMO_PASSWORD;
  const [doctor] = await db.query('SELECT 1 FROM doctors');
  if (doctor || !password) return;
  const doctors = [];
  for (const input of DOCTORS) doctors.push(await addDoctor(db, { ...input, password }));
  const patient = await createUser(db, { name: 'Ali Raza', email: 'patient@clinic.example', password, role: 'patient' });
  for (const visit of VISITS) {
    // The nth coming weekday, because the sample doctors work from Monday to Friday.
    await db.query(
      `INSERT INTO appointments (doctor_id, patient_id, day, time, reason)
       SELECT $1, $2, d::date, $3, $4
       FROM generate_series((now() AT TIME ZONE $6)::date + 1, (now() AT TIME ZONE $6)::date + 14, interval '1 day') d
       WHERE extract(isodow FROM d) < 6 ORDER BY d OFFSET $5 LIMIT 1`,
      [doctors[visit.doctor]!.id, patient.id, visit.time, visit.reason, visit.days - 1, timeZone],
    );
  }
}

// Another copy of the API may have been a moment faster.
const ignoreExisting = (work: Promise<unknown>) =>
  work.catch((err: { status?: number }) => {
    if (err.status !== 409) throw err;
  });
