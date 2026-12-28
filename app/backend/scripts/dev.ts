// Local API with an in-memory database: npm run dev
// Uses ADMIN_PASSWORD and DEMO_PASSWORD, or makes new passwords and shows them.
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { migrate } from '../src/migrate.ts';
import { seed } from '../src/seed.ts';
import { memoryDb } from '../test/database.ts';

const config = readConfig();
const passwordFrom = (value?: string) => value || randomBytes(9).toString('base64url');
const logins = { ADMIN_PASSWORD: passwordFrom(process.env.ADMIN_PASSWORD), DEMO_PASSWORD: passwordFrom(process.env.DEMO_PASSWORD) };
const db = await memoryDb();
await migrate(db);
await seed(db, logins, config.timeZone);
createApp(db, config).listen(3000, '127.0.0.1', () => {
  console.log('API on http://127.0.0.1:3000');
  console.log(`admin@clinic.example: ${logins.ADMIN_PASSWORD}`);
  console.log(`patient@clinic.example and the doctors: ${logins.DEMO_PASSWORD}`);
});
