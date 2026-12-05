import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';

export type Query = { text: string; params?: unknown[] };

// Every statement goes through $n parameters. User text never becomes SQL text.
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  transaction(queries: Query[]): Promise<void>;
}

let db: Db | undefined;

/**
 * node-postgres pool on Neon's pooled URL, per Neon's guidance for Vercel Fluid compute: a warm instance reuses its
 * TCP connection, and attachDatabasePool closes idle connections before Vercel suspends the function.
 */
export function getDb(): Db {
  if (db) return db;
  const connectionString = process.env.DATABASE_URL;
  // Without this, pg silently falls back to localhost:5432 and fails with a confusing connection error.
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  // Neon URLs say sslmode=require; pg 9 will stop verifying the certificate for that, so pin today's verify-full.
  const pool = new Pool({ connectionString: connectionString.replace('sslmode=require', 'sslmode=verify-full') });
  attachDatabasePool(pool);
  db = {
    query: async <T,>(text: string, params?: unknown[]) => (await pool.query(text, params ?? [])).rows as T[],
    transaction: async (queries) => {
      const client = await pool.connect();
      try {
        await client.query('begin');
        for (const q of queries) await client.query(q.text, q.params ?? []);
        await client.query('commit');
        client.release();
      } catch (err) {
        await client.query('rollback').catch(() => {});
        client.release(true); // drop the connection rather than reuse one in an unknown state
        throw err;
      }
    },
  };
  return db;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (s: string): boolean => UUID.test(s);
