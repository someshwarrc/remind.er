import { expect, test } from 'vitest';
import type { Db } from '@/lib/db';
import { addUser, makeTestDb } from './testDb';

const one = async (db: Db, text: string, params: unknown[] = []) => (await db.query<{ id: string }>(text, params))[0].id;
const newList = async (db: Db, name: string, owner?: string) =>
  one(db, 'insert into lists (name, owner_id) values ($1, $2) returning id', [name, owner ?? (await addUser(db))]);
const newItem = (db: Db, listId: string, title: string) =>
  one(db, 'insert into items (list_id, title) values ($1, $2) returning id', [listId, title]);
const newEntry = async (db: Db, owner?: string) =>
  one(db, "insert into entries (on_date, owner_id) values ('2026-11-03', $1) returning id", [owner ?? (await addUser(db))]);
const link = (db: Db, entryId: string, listId: string, itemId: string) =>
  db.query('insert into entry_items (entry_id, list_id, item_id) values ($1, $2, $3)', [entryId, listId, itemId]);

test('visible titles are unique per list ignoring case', async () => {
  const db = await makeTestDb();
  const list = await newList(db, 'Contacts');
  await newItem(db, list, 'Alex');
  await expect(newItem(db, list, 'alex')).rejects.toMatchObject({ code: '23505' });
});

test('a hidden item frees its title', async () => {
  const db = await makeTestDb();
  const list = await newList(db, 'Contacts');
  const alex = await newItem(db, list, 'Alex');
  await db.query('update items set hidden_at = now() where id = $1', [alex]);
  await expect(newItem(db, list, 'alex')).resolves.toBeTypeOf('string');
});

test('entry item must belong to the stated list', async () => {
  const db = await makeTestDb();
  const listA = await newList(db, 'A');
  const listB = await newList(db, 'B');
  const itemA = await newItem(db, listA, 'From A');
  const entry = await newEntry(db);
  await expect(link(db, entry, listB, itemA)).rejects.toMatchObject({ code: '23503' });
});

test('one item per list per entry', async () => {
  const db = await makeTestDb();
  const list = await newList(db, 'Contacts');
  const alex = await newItem(db, list, 'Alex');
  const jordan = await newItem(db, list, 'Jordan');
  const entry = await newEntry(db);
  await link(db, entry, list, alex);
  await expect(link(db, entry, list, jordan)).rejects.toMatchObject({ code: '23505' });
});

test('deleting an entry cascades', async () => {
  const db = await makeTestDb();
  const list = await newList(db, 'Contacts');
  const alex = await newItem(db, list, 'Alex');
  const entry = await newEntry(db);
  await link(db, entry, list, alex);
  await db.query('delete from entries where id = $1', [entry]);
  const rows = await db.query<{ n: number }>('select count(*)::int as n from entry_items where entry_id = $1', [entry]);
  expect(rows[0].n).toBe(0);
});

test('column type is constrained', async () => {
  const db = await makeTestDb();
  const list = await newList(db, 'Contacts');
  await expect(
    db.query("insert into list_columns (list_id, name, type, position) values ($1, 'Owner', 'person', 0)", [list]),
  ).rejects.toMatchObject({ code: '23514' });
});

test('lists and entries need an owner', async () => {
  const db = await makeTestDb();
  await expect(db.query("insert into lists (name) values ('Contacts')")).rejects.toMatchObject({ code: '23502' });
  await expect(db.query("insert into entries (on_date) values ('2026-11-03')")).rejects.toMatchObject({ code: '23502' });
  await expect(newList(db, 'Contacts', crypto.randomUUID())).rejects.toMatchObject({ code: '23503' });
});

test("deleting a user deletes their lists, columns, items and entries, and nobody else's", async () => {
  const db = await makeTestDb();
  const gone = await addUser(db);
  const kept = await addUser(db);
  for (const owner of [gone, kept]) {
    const list = await newList(db, 'Contacts', owner);
    await db.query("insert into list_columns (list_id, name, type, position) values ($1, 'Phone', 'text', 0)", [list]);
    await link(db, await newEntry(db, owner), list, await newItem(db, list, 'Alex'));
  }
  await db.query('delete from neon_auth."user" where id = $1', [gone]);
  const counts = await db.query(
    `select (select count(*)::int from lists) as lists, (select count(*)::int from list_columns) as columns,
            (select count(*)::int from items) as items, (select count(*)::int from entries) as entries,
            (select count(*)::int from entry_items) as links, (select count(*)::int from lists where owner_id = $1) as kept`,
    [kept],
  );
  expect(counts).toEqual([{ lists: 1, columns: 1, items: 1, entries: 1, links: 1, kept: 1 }]);
});
