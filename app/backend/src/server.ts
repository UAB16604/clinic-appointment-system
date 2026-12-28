import { setTimeout as sleep } from 'node:timers/promises';
import { createApp } from './app.ts';
import { readConfig } from './config.ts';
import { connect } from './db.ts';
import { migrate } from './migrate.ts';
import { seed } from './seed.ts';

const config = readConfig();
const db = connect(process.env.DATABASE_URL ?? 'postgres://clinic@localhost:5432/clinic');
let ready = false;

const server = createApp(db, config, () => ready).listen(3000, () => console.log('API listening on port 3000'));

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close(() => void db.close().finally(() => process.exit(0)));
  });
}

// The database can start after the API, for example when the server has just been switched on.
while (!ready) {
  try {
    await migrate(db);
    await seed(db, process.env, config.timeZone);
    ready = true;
    console.log('Database is ready');
  } catch (err) {
    console.error('Waiting for the database:', (err as Error).message);
    await sleep(2000);
  }
}
