import type { Db } from '../db.ts';
import { HttpError } from '../errors.ts';
import type { NewDoctor, WorkingHours } from '../schemas.ts';
import { createUser } from './auth.ts';

export interface Doctor {
  id: number;
  name: string;
  email: string;
  specialty: string;
  room: string;
  active: boolean;
}
export interface Slot {
  time: string;
  free: boolean;
}

export function listDoctors(db: Db, { includeInactive = false } = {}): Promise<Doctor[]> {
  return db.query<Doctor>(
    `SELECT u.id, u.name, u.email, d.specialty, d.room, u.active FROM doctors d JOIN users u ON u.id = d.user_id
     WHERE u.active OR $1 ORDER BY u.name`,
    [includeInactive],
  );
}

export function addDoctor(db: Db, input: NewDoctor): Promise<Doctor> {
  return db.transaction(async (tx) => {
    const user = await createUser(tx, { ...input, role: 'doctor' });
    await tx.query('INSERT INTO doctors (user_id, specialty, room) VALUES ($1, $2, $3)', [user.id, input.specialty, input.room]);
    await tx.query(
      `INSERT INTO working_hours (doctor_id, weekday, start_time, end_time)
       SELECT $1, weekday, '09:00', '13:00' FROM generate_series(1, 5) weekday`,
      [user.id],
    );
    return { id: user.id, name: user.name, email: user.email, specialty: input.specialty, room: input.room, active: true };
  });
}

/** An inactive doctor is signed out and cannot be booked. Existing appointments stay. */
export async function setDoctorActive(db: Db, doctorId: number, active: boolean): Promise<void> {
  await db.transaction(async (tx) => {
    const rows = await tx.query("UPDATE users SET active = $2 WHERE id = $1 AND role = 'doctor' RETURNING id", [doctorId, active]);
    if (rows.length === 0) throw new HttpError(404, 'Doctor not found.');
    if (!active) await tx.query('DELETE FROM sessions WHERE user_id = $1', [doctorId]);
  });
}

export function listSlots(db: Db, doctorId: number, day: string, timeZone: string): Promise<Slot[]> {
  return db.query<Slot>(
    `SELECT to_char(slot, 'HH24:MI') AS time,
            slot > now() AT TIME ZONE $3 AND NOT EXISTS (
              SELECT 1 FROM appointments a
              WHERE a.doctor_id = $1 AND a.day = $2::date AND a.time = slot::time AND a.status <> 'cancelled'
            ) AS free
     FROM working_hours w
     JOIN users u ON u.id = w.doctor_id AND u.active
     CROSS JOIN generate_series($2::date + w.start_time, $2::date + w.end_time - interval '30 minutes', interval '30 minutes') slot
     WHERE w.doctor_id = $1 AND w.weekday = extract(isodow FROM $2::date)
     ORDER BY slot`,
    [doctorId, day, timeZone],
  );
}

export function getWorkingHours(db: Db, doctorId: number): Promise<WorkingHours> {
  return db.query<WorkingHours[number]>(
    `SELECT weekday, to_char(start_time, 'HH24:MI') AS start, to_char(end_time, 'HH24:MI') AS "end"
     FROM working_hours WHERE doctor_id = $1 ORDER BY weekday`,
    [doctorId],
  );
}

export async function setWorkingHours(db: Db, doctorId: number, hours: WorkingHours): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query('DELETE FROM working_hours WHERE doctor_id = $1', [doctorId]);
    for (const row of hours) {
      await tx.query('INSERT INTO working_hours (doctor_id, weekday, start_time, end_time) VALUES ($1, $2, $3, $4)', [
        doctorId,
        row.weekday,
        row.start,
        row.end,
      ]);
    }
  });
}
