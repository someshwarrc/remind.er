import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Db } from '@/lib/db';

const MIGRATIONS = join(process.cwd(), 'db', 'migrations');

// In-process Postgres with the real migrations applied: a fresh database per call.
export async function makeTestDb(): Promise<Db> {
  const pg = new PGlite();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    await pg.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }
  return {
    query: async <T,>(text: string, params?: unknown[]) => (await pg.query<T>(text, params ?? [])).rows,
    transaction: async (queries) => {
      await pg.transaction(async (tx) => {
        for (const q of queries) await tx.query(q.text, q.params ?? []);
      });
    },
  };
}
