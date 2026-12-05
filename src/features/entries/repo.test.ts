import { beforeEach, expect, test } from 'vitest';
import type { Db } from '@/lib/db';
import { makeTestDb } from '@/test/testDb';
import { seedBasic } from '@/test/fixtures';
import { hideItem, hideList } from '@/features/lists/repo';
import {
  createEntry,
  entryDatesInMonth,
  listDue,
  listEntriesOn,
  markReminded,
  removeEntry,
  restoreReminders,
  stopReminders,
} from './repo';

let db: Db;
let s: Awaited<ReturnType<typeof seedBasic>>;

beforeEach(async () => {
  db = await makeTestDb();
  s = await seedBasic(db);
});

async function entry(onDate: string, itemIds = [s.alexId, s.widgetId], note = '') {
  const r = await createEntry(db, { onDate, note, itemIds });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.value.id;
}

const columnsOf = (r: Awaited<ReturnType<typeof createEntry>>) => (r.ok ? [] : r.errors.map((e) => e.column));

test('createEntry validation', async () => {
  expect(columnsOf(await createEntry(db, { onDate: '2026-11-03', note: '', itemIds: [] }))).toEqual(['Items']);
  expect(columnsOf(await createEntry(db, { onDate: '2026-11-03', note: '', itemIds: [s.alexId, s.jordanId] }))).toEqual([
    'Items',
  ]);
  expect(columnsOf(await createEntry(db, { onDate: '2026-02-30', note: '', itemIds: [s.alexId] }))).toEqual(['Date']);
  expect(columnsOf(await createEntry(db, { onDate: '2026-11-03', note: 'x'.repeat(1001), itemIds: [s.alexId] }))).toEqual([
    'Note',
  ]);
  expect(columnsOf(await createEntry(db, { onDate: '2026-11-03', note: '', itemIds: ['not-a-uuid'] }))).toEqual(['Items']);
  await hideItem(db, s.jordanId);
  expect(columnsOf(await createEntry(db, { onDate: '2026-11-03', note: '', itemIds: [s.jordanId] }))).toEqual(['Items']);
});

test('returns onDate exactly as stored', async () => {
  await entry('2026-11-03', [s.alexId], '  called about refill \n');
  const [e] = await listEntriesOn(db, '2026-11-03');
  expect(e.onDate).toBe('2026-11-03');
  expect(e.nextDueOn).toBe('2026-12-03');
  expect(e.note).toBe('called about refill');
  expect(e.remindCount).toBe(0);
});

test('due 30 days after its date', async () => {
  const id = await entry('2026-11-03');
  expect(await listDue(db, '2026-12-02')).toEqual([]);
  expect((await listDue(db, '2026-12-03')).map((e) => e.id)).toEqual([id]);
});

test('items in list order with details', async () => {
  await entry('2026-11-03', [s.widgetId, s.alexId]);
  const [e] = await listEntriesOn(db, '2026-11-03');
  expect(e.items.map((i) => i.title)).toEqual(['Alex Chen', 'Widget Pro']);
  expect(e.items[0]).toMatchObject({ listId: s.contacts.id, listName: 'Contacts', itemId: s.alexId });
  expect(e.items[0].details).toEqual([
    { column: 'Phone', type: 'text', value: '+1 555 0100' },
    { column: 'Tier', type: 'choice', value: 'Gold' },
  ]);
  expect(e.items[1].details).toEqual([]);
});

test('reminded snoozes 30 days from today', async () => {
  const id = await entry('2026-11-03');
  expect(await markReminded(db, id, '2026-12-05')).toEqual({ nextDueOn: '2026-12-03', remindCount: 0 });
  expect(await listDue(db, '2027-01-03')).toEqual([]);
  const [due] = await listDue(db, '2027-01-04');
  expect(due).toMatchObject({ id, remindCount: 1, nextDueOn: '2027-01-04' });
});

test('delete stops reminders and undo restores', async () => {
  const id = await entry('2026-11-03');
  const snap = await stopReminders(db, id);
  expect(snap).toEqual({ nextDueOn: '2026-12-03', remindCount: 0 });
  expect(await listDue(db, '2030-01-01')).toEqual([]);
  expect((await listEntriesOn(db, '2026-11-03')).map((e) => e.id)).toEqual([id]);
  await restoreReminders(db, id, snap);
  expect((await listDue(db, '2026-12-03')).map((e) => e.id)).toEqual([id]);
});

test('restoreReminders rejects a bad snapshot', async () => {
  const id = await entry('2026-11-03');
  await expect(restoreReminders(db, id, { nextDueOn: 'nope', remindCount: 0 })).rejects.toThrow();
  await expect(restoreReminders(db, id, { nextDueOn: null, remindCount: -1 })).rejects.toThrow();
  await expect(restoreReminders(db, id, { nextDueOn: null, remindCount: 1.5 })).rejects.toThrow();
});

test('removeEntry deletes it', async () => {
  const id = await entry('2026-11-03');
  await removeEntry(db, id);
  expect(await listEntriesOn(db, '2026-11-03')).toEqual([]);
});

test('listDue order', async () => {
  const newer = await entry('2026-11-03');
  const older = await entry('2026-10-01');
  expect((await listDue(db, '2026-12-05')).map((e) => e.id)).toEqual([older, newer]);
});

test('entryDatesInMonth', async () => {
  await entry('2026-11-03');
  await entry('2026-11-03', [s.jordanId]);
  await entry('2026-11-20');
  await entry('2026-12-01');
  expect(await entryDatesInMonth(db, '2026-11-01', '2026-11-30')).toEqual(['2026-11-03', '2026-11-20']);
});

test('hidden item still shows on its entries', async () => {
  await entry('2026-11-03');
  await hideItem(db, s.alexId);
  await hideList(db, s.products.id);
  const [due] = await listDue(db, '2026-12-03');
  expect(due.items.map((i) => i.title)).toEqual(['Alex Chen', 'Widget Pro']);
});
