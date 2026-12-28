import { readdir, readFile } from 'node:fs/promises';
import type { Db } from './db.ts';

const folder = new URL('./migrations/', import.meta.url);

/** Brings the database up to date. Safe when several copies of the API start together. */
export async function migrate(db: Db): Promise<void> {
  const files = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort((a, b) => a.localeCompare(b));
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(4711)');
    await tx.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
    const done = new Set((await tx.query<{ name: string }>('SELECT name FROM schema_migrations')).map((row) => row.name));
    for (const name of files.filter((file) => !done.has(file))) {
      await tx.exec(await readFile(new URL(name, folder), 'utf8'));
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      console.log('Applied', name);
    }
  });
}
