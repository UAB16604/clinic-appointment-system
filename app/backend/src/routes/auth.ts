import { Router, type CookieOptions, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Config } from '../config.ts';
import type { Db } from '../db.ts';
import { currentUser, readCookie, requireUser } from '../middleware.ts';
import * as schemas from '../schemas.ts';
import { createUser, endSession, login, startSession, type User } from '../services/auth.ts';

export function authRoutes(db: Db, config: Config): Router {
  const router = Router();
  const cookie: CookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.cookieSecure, path: '/' };

  // Only failed attempts count, so normal use is never blocked.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many failed attempts. Please wait 15 minutes.' },
  });

  async function signIn(res: Response, user: User) {
    const token = await startSession(db, user.id, config.sessionHours);
    res.cookie(config.cookieName, token, { ...cookie, maxAge: config.sessionHours * 3_600_000 });
    return { user };
  }

  router.post('/register', limiter, async (req, res) => {
    const input = schemas.register.parse(req.body);
    const user = await createUser(db, { ...input, role: 'patient' });
    res.status(201).json(await signIn(res, user));
  });

  router.post('/login', limiter, async (req, res) => {
    const { email, password } = schemas.login.parse(req.body);
    res.json(await signIn(res, await login(db, email, password)));
  });

  router.post('/logout', async (req, res) => {
    const token = readCookie(req, config.cookieName);
    if (token) await endSession(db, token);
    res.clearCookie(config.cookieName, cookie).sendStatus(204);
  });

  router.get('/me', requireUser(db, config.cookieName), (_req, res) => {
    res.json({ user: currentUser(res) });
  });

  return router;
}
