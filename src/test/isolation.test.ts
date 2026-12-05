import { beforeEach, expect, test } from 'vitest';
import type { Db } from '@/lib/db';
import { addUser, makeTestDb } from './testDb';
import { seedBasic } from './fixtures';
import {
  addColumn,
  addItem,
  createList,
  deleteColumn,
  getList,
  hideItem,
  hideList,
  insertItems,
  listItems,
  listLists,
  listPickerOptions,
  renameColumn,
  renameList,
  setColumnOptions,
  setColumnRequired,
  setTitleLabel,
  updateItem,
  visibleTitlesLower,
} from '@/features/lists/repo';
import {
  createEntry,
  entryDates,
  listDue,
  listEntriesOn,
  markReminded,
  removeEntry,
  restoreReminders,
  stopReminders,
} from '@/features/entries/repo';

// Each person's lists, items and entries are private. Bob holds every id of Alice's data and tries every repo call.

let db: Db;
let alice: string;
let bob: string;
let s: Awaited<ReturnType<typeof seedBasic>>;
let entryId: string;

beforeEach(async () => {
  db = await makeTestDb();
  alice = await addUser(db);
  bob = await addUser(db);
  s = await seedBasic(db, alice);
  const r = await createEntry(db, alice, { onDate: '2026-11-03', note: 'hers', itemIds: [s.alexId, s.widgetId] });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  entryId = r.value.id;
});

const aliceStillHasEverything = async () => {
  expect((await listLists(db, alice)).map((l) => [l.name, l.titleLabel, l.itemCount])).toEqual([
    ['Contacts', 'Name', 2],
    ['Products', 'Title', 1],
  ]);
  expect(await getList(db, alice, s.contacts.id)).toEqual(s.contacts);
  const { items } = await listItems(db, alice, s.contacts.id, {});
  expect(items.map((i) => [i.title, i.values])).toEqual([
    ['Alex Chen', { [s.phoneId]: '+1 555 0100', [s.tierId]: 'Gold' }],
    ['Jordan Park', {}],
  ]);
  const [due] = await listDue(db, alice, '2026-12-03');
  expect(due).toMatchObject({ id: entryId, nextDueOn: '2026-12-03', remindCount: 0 });
};

test("another user sees none of Alice's data", async () => {
  expect(await listLists(db, bob)).toEqual([]);
  expect(await listPickerOptions(db, bob)).toEqual([]);
  expect(await getList(db, bob, s.contacts.id)).toBeNull();
  expect(await listItems(db, bob, s.contacts.id, {})).toEqual({ items: [], total: 0 });
  expect(await visibleTitlesLower(db, bob, s.contacts.id)).toEqual(new Set());
  expect(await listDue(db, bob, '2030-01-01')).toEqual([]);
  expect(await listEntriesOn(db, bob, '2026-11-03')).toEqual([]);
  expect(await entryDates(db, bob)).toEqual([]);
});

test("another user cannot change Alice's lists, columns or items", async () => {
  expect((await renameList(db, bob, s.contacts.id, 'Mine')).ok).toBe(false);
  expect((await setTitleLabel(db, bob, s.contacts.id, 'Mine')).ok).toBe(false);
  await hideList(db, bob, s.products.id);
  expect((await addColumn(db, bob, s.contacts.id, { name: 'X', type: 'text', required: false, options: null })).ok).toBe(false);
  expect((await renameColumn(db, bob, s.phoneId, 'Mine')).ok).toBe(false);
  await setColumnRequired(db, bob, s.phoneId, true);
  expect((await setColumnOptions(db, bob, s.tierId, ['Mine'])).ok).toBe(false);
  await deleteColumn(db, bob, s.phoneId);
  expect((await addItem(db, bob, s.contacts.id, { title: 'Mine', raw: {} })).ok).toBe(false);
  expect((await updateItem(db, bob, s.alexId, { title: 'Mine', raw: {} })).ok).toBe(false);
  await hideItem(db, bob, s.jordanId);
  await insertItems(db, bob, s.contacts.id, [{ title: 'Smuggled', values: {} }]);

  await aliceStillHasEverything();
});

test("another user cannot use, snooze, stop or delete Alice's entries", async () => {
  const r = await createEntry(db, bob, { onDate: '2026-11-04', note: '', itemIds: [s.alexId] });
  expect(r.ok ? [] : r.errors.map((e) => e.column)).toEqual(['Items']);
  await expect(markReminded(db, bob, entryId, '2026-12-05')).rejects.toThrow();
  await expect(stopReminders(db, bob, entryId)).rejects.toThrow();
  await expect(restoreReminders(db, bob, entryId, { nextDueOn: null, remindCount: 0 })).rejects.toThrow();
  await removeEntry(db, bob, entryId);

  await aliceStillHasEverything();
});

test("each user's new lists and entries are their own", async () => {
  const list = await createList(db, bob, { name: 'Bob list', titleLabel: 'Title' });
  if (!list.ok) throw new Error('createList failed');
  const item = await addItem(db, bob, list.value.id, { title: 'Bob item', raw: {} });
  if (!item.ok) throw new Error('addItem failed');
  expect((await createEntry(db, bob, { onDate: '2026-11-03', note: '', itemIds: [item.value.id] })).ok).toBe(true);

  expect((await listLists(db, bob)).map((l) => l.name)).toEqual(['Bob list']);
  expect((await listEntriesOn(db, bob, '2026-11-03')).map((e) => e.note)).toEqual([null]);
  expect((await listEntriesOn(db, alice, '2026-11-03')).map((e) => e.note)).toEqual(['hers']);
  expect((await listLists(db, alice)).map((l) => l.name)).toEqual(['Contacts', 'Products']);
});
