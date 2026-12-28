import { setTimeout as sleep } from 'node:timers/promises';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { connect, type Db, type Queryable } from '../src/db.ts';

/** PostgreSQL inside Node, so the project also runs on a laptop without Docker. */
export async function memoryDb(): Promise<Db> {
  const lite = await PGlite.create();
  const wrap = (client: PGlite | Transaction): Queryable => ({
    async query<T>(sql: string, params: unknown[] = []) {
      return (await client.query<T>(sql, params as never[])).rows;
    },
    async exec(sql) {
      await client.exec(sql);
    },
  });
  return {
    ...wrap(lite),
    transaction: (work) => lite.transaction((tx) => work(wrap(tx))),
    close: () => lite.close(),
  };
}

/** The real PostgreSQL from DATABASE_URL in the pipeline, otherwise the one inside Node. */
export async function testDb(): Promise<Db> {
  if (!process.env.DATABASE_URL) return memoryDb();
  const db = connect(process.env.DATABASE_URL);
  for (let i = 0; i < 60; i += 1) {
    if (await db.query('SELECT 1').then(() => true, () => false)) break;
    await sleep(500);
  }
  await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  return db;
}
