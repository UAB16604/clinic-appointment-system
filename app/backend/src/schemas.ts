import { z } from 'zod';

const text = (label: string, max: number) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);

const email = z.string({ error: 'Email is required.' }).trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.'));
const newPassword = z
  .string({ error: 'Password is required.' })
  .min(10, 'Use at least 10 characters for the password.')
  .max(200, 'Password is too long.');
const halfHour = z.string({ error: 'Choose a time.' }).regex(/^([01]\d|2[0-3]):[03]0$/, 'Times must be on the hour or half hour.');

export const id = z.coerce.number().int().positive().max(2_147_483_647);
export const day = z.iso.date('Choose a valid date.');

export const login = z.object({ email, password: z.string({ error: 'Password is required.' }).max(200) });
export const register = z.object({ name: text('Name', 80), email, password: newPassword });
export const newDoctor = register.extend({ specialty: text('Specialty', 60), room: text('Room', 20) });
export const doctorState = z.object({ active: z.boolean() });

export const booking = z.object({ doctorId: id, day, time: halfHour, reason: text('Reason', 300) });
export const appointmentFilter = z.object({
  day: day.optional(),
  status: z.enum(['booked', 'completed', 'cancelled']).optional(),
});
export const appointmentChange = z.object({
  status: z.enum(['completed', 'cancelled']),
  notes: z.string().trim().max(1000, 'Notes are too long.').default(''),
});

export const workingHours = z
  .array(z.object({ weekday: z.number().int().min(1).max(7), start: halfHour, end: halfHour }))
  .max(7)
  .refine((rows) => new Set(rows.map((row) => row.weekday)).size === rows.length, 'Each weekday can be listed once.')
  .refine((rows) => rows.every((row) => row.start < row.end), 'The end time must be after the start time.');

export type Booking = z.infer<typeof booking>;
export type AppointmentFilter = z.infer<typeof appointmentFilter>;
export type AppointmentChange = z.infer<typeof appointmentChange>;
export type NewDoctor = z.infer<typeof newDoctor>;
export type WorkingHours = z.infer<typeof workingHours>;
