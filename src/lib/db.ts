import { neon } from '@neondatabase/serverless';

export type Query = { text: string; params?: unknown[] };

// Every statement goes through $n parameters. User text never becomes SQL text.
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  transaction(queries: Query[]): Promise<void>;
}

let db: Db | undefined;

export function getDb(): Db {
  if (db) return db;
  const sql = neon(process.env.DATABASE_URL!);
  db = {
    query: async <T,>(text: string, params?: unknown[]) => (await sql.query(text, params ?? [])) as T[],
    transaction: async (queries) => {
      await sql.transaction(queries.map((q) => sql.query(q.text, q.params ?? [])));
    },
  };
  return db;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (s: string): boolean => UUID.test(s);
