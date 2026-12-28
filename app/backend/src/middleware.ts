import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import type { Db } from './db.ts';
import { HttpError } from './errors.ts';
import { findSession, type Role, type User } from './services/auth.ts';

export function readCookie(req: Request, name: string): string | undefined {
  const pairs = (req.headers.cookie ?? '').split(';').map((pair) => pair.trim().split('='));
  return pairs.find(([key]) => key === name)?.[1];
}

/** Puts the signed-in user in res.locals.user, or answers 401. */
export function requireUser(db: Db, cookieName: string): RequestHandler {
  return async (req, res, next) => {
    const token = readCookie(req, cookieName);
    const user = token ? await findSession(db, token) : null;
    if (!user) throw new HttpError(401, 'Please sign in.');
    res.locals.user = user;
    next();
  };
}

export function requireRole(role: Role): RequestHandler {
  return (_req, res, next) => {
    if (currentUser(res).role !== role) throw new HttpError(403, 'You do not have access to this.');
    next();
  };
}

export const currentUser = (res: Response): User => res.locals.user as User;

// Express recognises an error handler by its four parameters.
export function handleErrors(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? 'Invalid input.' });
    return;
  }
  const status = (err as { status?: number }).status ?? 500;
  if (status >= 500) console.error(req.method, req.path, err);
  const message = err instanceof HttpError ? err.message : 'The request could not be read.';
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : message });
}
