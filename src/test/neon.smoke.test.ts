import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { type Db, getDb } from '@/lib/db';
import { seedBasic } from '@/test/fixtures';
import { insertItems, listItems } from '@/features/lists/repo';
import { createEntry, entryDates, listDue, listEntriesOn, markReminded, restoreReminders } from '@/features/entries/repo';

// The real driver (node-postgres) against the Neon branch in .env.local. Skipped by `npm test`; run it with
// `npm run test:neon`. Works as the branch's first account (lists belong to a real Neon Auth user), creates its own
// two lists there and deletes everything it made afterwards.
describe.runIf(import.meta.env.MODE === 'neon')('Neon smoke', () => {
  let db: Db;
  let user: string;
  let s: Awaited<ReturnType<typeof seedBasic>>;
  const today = '2026-12-06';

  beforeAll(async () => {
    db = getDb();
    [{ id: user }] = await db.query<{ id: string }>('select id from neon_auth."user" order by "createdAt" limit 1');
    s = await seedBasic(db, user);
  });

  afterAll(async () => {
    if (!s) return;
    const lists = [s.contacts.id, s.products.id];
    await db.query('delete from entries where id in (select entry_id from entry_items where list_id = any($1::uuid[]))', [lists]);
    for (const table of ['items', 'list_columns']) {
      await db.query(`delete from ${table} where list_id = any($1::uuid[])`, [lists]);
    }
    await db.query('delete from lists where id = any($1::uuid[])', [lists]);
  });

  test('bulk insert with unnest arrays round-trips', async () => {
    await insertItems(db, user, s.contacts.id, [
      { title: 'Smoke One', values: { [s.phoneId]: '+1 555 0101' } },
      { title: 'Smoke Two', values: {} },
    ]);
    const { items, total } = await listItems(db, user, s.contacts.id, { search: 'Smoke' });
    expect(total).toBe(2);
    expect(items.map((i) => [i.title, i.values])).toEqual([
      ['Smoke One', { [s.phoneId]: '+1 555 0101' }],
      ['Smoke Two', {}],
    ]);
  });

  test('an entry is saved in one transaction, comes due, snoozes and restores', async () => {
    const r = await createEntry(db, user, { onDate: '2026-01-01', note: 'smoke', itemIds: [s.alexId, s.widgetId] });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const id = r.value.id;
    const due = async () => (await listDue(db, user, today)).some((e) => e.id === id);

    const [saved] = (await listEntriesOn(db, user, '2026-01-01')).filter((e) => e.id === id);
    expect(saved.items.map((i) => i.title)).toEqual(['Alex Chen', 'Widget Pro']);
    expect(saved.nextDueOn).toBe('2026-01-31');
    expect(await entryDates(db, user)).toContain('2026-01-01');
    expect(await due()).toBe(true);

    const snap = await markReminded(db, user, id, today);
    expect(await due()).toBe(false);
    await restoreReminders(db, user, id, snap);
    expect(await due()).toBe(true);
  });

  test('a failing statement rolls the whole transaction back', async () => {
    const id = crypto.randomUUID();
    await expect(
      db.transaction([
        { text: 'insert into entries (id, owner_id, on_date) values ($1, $2, $3)', params: [id, user, '2026-01-02'] },
        { text: 'insert into entries (id, owner_id, on_date) values ($1, $2, $3)', params: ['not-a-uuid', user, '2026-01-02'] },
      ]),
    ).rejects.toThrow();
    expect(await db.query('select 1 from entries where id = $1', [id])).toEqual([]);
  });
});
