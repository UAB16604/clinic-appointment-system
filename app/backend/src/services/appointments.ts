import type { Db } from '../db.ts';
import { HttpError } from '../errors.ts';
import type { AppointmentChange, AppointmentFilter, Booking } from '../schemas.ts';
import type { User } from './auth.ts';

export interface Appointment {
  id: number;
  day: string;
  time: string;
  reason: string;
  notes: string;
  status: 'booked' | 'completed' | 'cancelled';
  upcoming: boolean;
  doctor: string;
  specialty: string;
  room: string;
  patient: string;
}

const TAKEN: Record<string, string> = {
  one_booking_per_doctor_slot: 'Someone has just booked this time. Please choose another.',
  one_booking_per_patient_slot: 'You already have an appointment at this time.',
};

/** Patients and doctors see their own appointments. Admins see all of them. */
export function listAppointments(db: Db, user: User, filter: AppointmentFilter, timeZone: string): Promise<Appointment[]> {
  return db.query<Appointment>(
    `SELECT a.id, to_char(a.day, 'YYYY-MM-DD') AS day, to_char(a.time, 'HH24:MI') AS time, a.reason, a.notes, a.status,
            a.day + a.time > now() AT TIME ZONE $1 AS upcoming,
            du.name AS doctor, d.specialty, d.room, pu.name AS patient
     FROM appointments a
     JOIN doctors d ON d.user_id = a.doctor_id
     JOIN users du ON du.id = a.doctor_id
     JOIN users pu ON pu.id = a.patient_id
     WHERE ($2 = 'admin' OR ($2 = 'doctor' AND a.doctor_id = $3) OR ($2 = 'patient' AND a.patient_id = $3))
       AND ($4::date IS NULL OR a.day = $4::date)
       AND ($5::text IS NULL OR a.status = $5::text)
     ORDER BY a.day, a.time, du.name
     LIMIT 500`,
    [timeZone, user.role, user.id, filter.day ?? null, filter.status ?? null],
  );
}

export async function book(db: Db, patient: User, input: Booking, timeZone: string): Promise<number> {
  const offered = await db.query(
    `SELECT 1 FROM working_hours w JOIN users u ON u.id = w.doctor_id AND u.active
     WHERE w.doctor_id = $1 AND w.weekday = extract(isodow FROM $2::date)
       AND $3::time >= w.start_time AND w.end_time - $3::time >= interval '30 minutes'
       AND $2::date + $3::time > now() AT TIME ZONE $4
       AND $2::date <= (now() AT TIME ZONE $4)::date + 60`,
    [input.doctorId, input.day, input.time, timeZone],
  );
  if (offered.length === 0) throw new HttpError(400, 'The doctor is not available at this time.');

  try {
    const [row] = await db.query<{ id: number }>(
      'INSERT INTO appointments (doctor_id, patient_id, day, time, reason) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [input.doctorId, patient.id, input.day, input.time, input.reason],
    );
    return row!.id;
  } catch (err) {
    const message = TAKEN[(err as { constraint?: string }).constraint ?? ''];
    throw message ? new HttpError(409, message) : err;
  }
}

/** Patients can cancel before the visit. Doctors can finish or cancel a visit. Admins can cancel any. */
export async function changeStatus(db: Db, user: User, id: number, change: AppointmentChange, timeZone: string): Promise<void> {
  if (change.status === 'completed' && user.role !== 'doctor') throw new HttpError(403, 'Only the doctor can complete a visit.');

  const [current] = await db.query<{ status: string; started: boolean; today: boolean }>(
    `SELECT status, day + time <= now() AT TIME ZONE $4 AS started, day <= (now() AT TIME ZONE $4)::date AS today
     FROM appointments
     WHERE id = $1 AND ($2 = 'admin' OR ($2 = 'doctor' AND doctor_id = $3) OR ($2 = 'patient' AND patient_id = $3))`,
    [id, user.role, user.id, timeZone],
  );
  if (!current) throw new HttpError(404, 'Appointment not found.');
  if (user.role === 'patient' && current.started) throw new HttpError(409, 'This appointment has already started.');
  if (change.status === 'completed' && !current.today) throw new HttpError(409, 'A visit can be completed on its day, not before.');

  const changed = await db.query("UPDATE appointments SET status = $2, notes = $3 WHERE id = $1 AND status = 'booked' RETURNING id", [
    id,
    change.status,
    user.role === 'doctor' ? change.notes : '',
  ]);
  if (changed.length === 0) throw new HttpError(409, 'This appointment is already finished or cancelled.');
}

export async function summary(db: Db, timeZone: string) {
  const [totals] = await db.query(
    `SELECT (SELECT count(*) FROM users WHERE role = 'patient')::int AS patients,
            (SELECT count(*) FROM users WHERE role = 'doctor' AND active)::int AS doctors,
            count(*) FILTER (WHERE day = today AND status <> 'cancelled')::int AS today,
            count(*) FILTER (WHERE day > today AND status = 'booked')::int AS upcoming,
            count(*) FILTER (WHERE status = 'completed')::int AS completed,
            count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
     FROM appointments, (SELECT (now() AT TIME ZONE $1)::date AS today) clock`,
    [timeZone],
  );
  const week = await db.query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day, count(a.id)::int AS visits
     FROM generate_series((now() AT TIME ZONE $1)::date, (now() AT TIME ZONE $1)::date + 6, interval '1 day') d
     LEFT JOIN appointments a ON a.day = d::date AND a.status <> 'cancelled'
     GROUP BY d ORDER BY d`,
    [timeZone],
  );
  return { totals, week };
}
