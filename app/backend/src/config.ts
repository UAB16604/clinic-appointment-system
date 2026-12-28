export interface Config {
  timeZone: string;
  cookieName: string;
  cookieSecure: boolean;
  sessionHours: number;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    timeZone: env.CLINIC_TIME_ZONE ?? 'Asia/Karachi',
    cookieName: env.SESSION_COOKIE ?? 'clinic_session',
    // Turn on when the site is served over HTTPS.
    cookieSecure: env.COOKIE_SECURE === 'true',
    sessionHours: 12,
  };
}
