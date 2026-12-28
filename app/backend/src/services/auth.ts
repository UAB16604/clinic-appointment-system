import type { Db, Queryable } from '../db.ts';
import { HttpError } from '../errors.ts';
import { hashPassword, hashToken, newToken, verifyPassword } from '../security.ts';

export type Role = 'patient' | 'doctor' | 'admin';
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export async function createUser(
  db: Queryable,
  { name, email, password, role }: { name: string; email: string; password: string; role: Role },
): Promise<User> {
  const [user] = await db.query<User>(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role`,
    [name, email, await hashPassword(password), role],
  );
  if (!user) throw new HttpError(409, 'An account with this email already exists.');
  return user;
}

export async function login(db: Db, email: string, password: string): Promise<User> {
  const [row] = await db.query<User & { password_hash: string }>(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1 AND active',
    [email],
  );
  // Unknown emails take as long as wrong passwords, so nobody can find out who has an account.
  const correct = await verifyPassword(password, row?.password_hash ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`);
  if (!row || !correct) throw new HttpError(401, 'Wrong email or password.');
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export async function startSession(db: Db, userId: number, hours: number): Promise<string> {
  const token = newToken();
  await db.query('DELETE FROM sessions WHERE expires_at < now()');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(hours => $3))', [
    hashToken(token),
    userId,
    hours,
  ]);
  return token;
}

export async function findSession(db: Db, token: string): Promise<User | null> {
  const [user] = await db.query<User>(
    `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`,
    [hashToken(token)],
  );
  return user ?? null;
}

export async function endSession(db: Db, token: string): Promise<void> {
  await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}
