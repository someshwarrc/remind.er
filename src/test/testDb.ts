import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Db } from '@/lib/db';

const MIGRATIONS = join(process.cwd(), 'db', 'migrations');

// Neon Auth creates neon_auth."user" on the real branch; this stand-in has the columns the migrations rely on.
const NEON_AUTH_STUB = `
  create schema neon_auth;
  create table neon_auth."user" (
    id uuid primary key default gen_random_uuid(),
    email text not null,
    "createdAt" timestamptz not null default now()
  );`;

// In-process Postgres with the real migrations applied: a fresh database per call.
export async function makeTestDb(): Promise<Db> {
  const pg = new PGlite();
  await pg.exec(NEON_AUTH_STUB);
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

/** A signed-up person, as Neon Auth would store them. Returns their user id. */
export async function addUser(db: Db, email = `${crypto.randomUUID()}@example.com`): Promise<string> {
  const [row] = await db.query<{ id: string }>('insert into neon_auth."user" (email) values ($1) returning id', [email]);
  return row.id;
}
