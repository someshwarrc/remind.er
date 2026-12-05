// Applies db/migrations/*.sql in name order, each once, each in its own transaction.
// Usage: npm run db:migrate   (reads DATABASE_URL from .env.local)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const dir = join(process.cwd(), 'db', 'migrations');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();

try {
  await client.query(
    'create table if not exists schema_migrations (name text primary key, applied_at timestamptz default now())',
  );
  const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
  const pending = readdirSync(dir).filter((f) => f.endsWith('.sql') && !done.has(f)).sort();
  for (const name of pending) {
    await client.query('begin');
    try {
      await client.query(readFileSync(join(dir, name), 'utf8'));
      await client.query('insert into schema_migrations (name) values ($1)', [name]);
      await client.query('commit');
      console.log(`applied ${name}`);
    } catch (err) {
      await client.query('rollback');
      throw err;
    }
  }
  if (pending.length === 0) console.log('up to date');
} finally {
  client.release();
  await pool.end();
}
