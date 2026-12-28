// Local API with an in-memory database: npm run dev
import { createApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { migrate } from '../src/migrate.ts';
import { seed } from '../src/seed.ts';
import { memoryDb } from '../test/database.ts';

const config = readConfig();
const db = await memoryDb();
await migrate(db);
await seed(db, { ADMIN_PASSWORD: 'local-admin-only', DEMO_PASSWORD: 'local-demo-only' }, config.timeZone);
createApp(db, config).listen(3000, '127.0.0.1', () => console.log('API on http://127.0.0.1:3000'));
