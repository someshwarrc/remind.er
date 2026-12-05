import { beforeEach, expect, test } from 'vitest';
import type { Db } from '@/lib/db';
import { addUser, makeTestDb } from '@/test/testDb';
import { seedBasic } from '@/test/fixtures';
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
  setColumnOptions,
  setColumnRequired,
  updateItem,
  visibleTitlesLower,
} from './repo';

let db: Db;
let user: string;
let s: Awaited<ReturnType<typeof seedBasic>>;

beforeEach(async () => {
  db = await makeTestDb();
  user = await addUser(db);
  s = await seedBasic(db, user);
});

const textCol = (name: string) => ({ name, type: 'text' as const, required: false, options: null });

test('createList defaults', async () => {
  const r = await createList(db, user, { name: 'Places', titleLabel: 'Title' });
  if (!r.ok) throw new Error('createList failed');
  const list = await getList(db, user, r.value.id);
  expect(list).toMatchObject({ name: 'Places', titleLabel: 'Title', columns: [] });
});

test('columns get increasing positions', async () => {
  const r = await createList(db, user, { name: 'Places', titleLabel: 'Title' });
  if (!r.ok) throw new Error('createList failed');
  for (const name of ['A', 'B', 'C']) await addColumn(db, user, r.value.id, textCol(name));
  const list = await getList(db, user, r.value.id);
  expect(list?.columns.map((c) => [c.name, c.position])).toEqual([['A', 0], ['B', 1], ['C', 2]]);
});

test('choice column needs options', async () => {
  const r = await addColumn(db, user, s.contacts.id, { name: 'Region', type: 'choice', required: false, options: [] });
  expect(r.ok).toBe(false);
});

test('column name cannot repeat the title label', async () => {
  expect((await addColumn(db, user, s.contacts.id, textCol('name'))).ok).toBe(false);
  expect((await renameColumn(db, user, s.phoneId, 'NAME')).ok).toBe(false);
});

test('rejects duplicate title ignoring case and spaces', async () => {
  const r = await addItem(db, user, s.contacts.id, { title: ' alex chen ', raw: {} });
  expect(r).toEqual({ ok: false, errors: [{ column: 'Name', message: 'already exists in this list' }] });
});

test('rejects a title that differs only by inner spaces', async () => {
  const r = await addItem(db, user, s.contacts.id, { title: 'Alex  Chen', raw: {} });
  expect(r).toEqual({ ok: false, errors: [{ column: 'Name', message: 'already exists in this list' }] });
});

test('updateItem may keep its own title', async () => {
  const r = await updateItem(db, user, s.alexId, { title: 'ALEX CHEN', raw: { [s.phoneId]: '+1 555 0100' } });
  expect(r.ok).toBe(true);
});

test('stale choice blocks the edit', async () => {
  expect((await setColumnOptions(db, user, s.tierId, ['Silver', 'Bronze'])).ok).toBe(true);
  const { items } = await listItems(db, user, s.contacts.id, {});
  expect(items.find((i) => i.id === s.alexId)?.values[s.tierId]).toBe('Gold');
  const r = await updateItem(db, user, s.alexId, { title: 'Alex Chen', raw: { [s.phoneId]: '+1 555 0100', [s.tierId]: 'Gold' } });
  expect(!r.ok && r.errors.map((e) => e.column)).toEqual(['Tier']);
});

test('deleteColumn removes the key from every item', async () => {
  await deleteColumn(db, user, s.phoneId);
  const { items } = await listItems(db, user, s.contacts.id, {});
  expect(items.some((i) => s.phoneId in i.values)).toBe(false);
  expect((await getList(db, user, s.contacts.id))?.columns.map((c) => c.name)).toEqual(['Tier']);
});

test('required applies on next write only', async () => {
  await setColumnRequired(db, user, s.phoneId, true);
  const { items } = await listItems(db, user, s.contacts.id, {});
  expect(items.map((i) => i.title)).toContain('Jordan Park');
  const r = await updateItem(db, user, s.jordanId, { title: 'Jordan Park', raw: {} });
  expect(!r.ok && r.errors.map((e) => e.column)).toEqual(['Phone']);
});

test('hiding an item frees its title and hides it from pickers', async () => {
  await hideItem(db, user, s.alexId);
  const { items } = await listItems(db, user, s.contacts.id, {});
  expect(items.map((i) => i.title)).toEqual(['Jordan Park']);
  const picker = await listPickerOptions(db, user);
  expect(picker.find((l) => l.id === s.contacts.id)?.items.map((i) => i.title)).toEqual(['Jordan Park']);
  expect((await addItem(db, user, s.contacts.id, { title: 'Alex Chen', raw: {} })).ok).toBe(true);
});

test('hideList removes it from lists and pickers', async () => {
  await hideList(db, user, s.products.id);
  expect((await listLists(db, user)).map((l) => l.name)).toEqual(['Contacts']);
  expect((await listPickerOptions(db, user)).map((l) => l.name)).toEqual(['Contacts']);
  expect(await getList(db, user, s.products.id)).toBeNull();
});

test('listLists counts visible items in creation order', async () => {
  expect(await listLists(db, user)).toEqual([
    { id: s.contacts.id, name: 'Contacts', titleLabel: 'Name', itemCount: 2 },
    { id: s.products.id, name: 'Products', titleLabel: 'Title', itemCount: 1 },
  ]);
});

test('listItems search and pages', async () => {
  for (let i = 1; i <= 55; i++) await addItem(db, user, s.contacts.id, { title: `Item ${String(i).padStart(2, '0')}`, raw: {} });
  const page1 = await listItems(db, user, s.contacts.id, {});
  expect(page1.items).toHaveLength(50);
  expect(page1.total).toBe(57);
  expect((await listItems(db, user, s.contacts.id, { page: 2 })).items).toHaveLength(7);
  expect((await listItems(db, user, s.contacts.id, { search: 'ALEX' })).items.map((i) => i.title)).toEqual(['Alex Chen']);
  expect((await listItems(db, user, s.contacts.id, { search: '%' })).total).toBe(0);
});

test('visibleTitlesLower', async () => {
  await hideItem(db, user, s.jordanId);
  expect(await visibleTitlesLower(db, user, s.contacts.id)).toEqual(new Set(['alex chen']));
});

test('insertItems adds all rows in one statement', async () => {
  await insertItems(db, user, s.contacts.id, [
    { title: 'Priya Nair', values: { [s.tierId]: 'Silver' } },
    { title: 'Sam Lee', values: {} },
    { title: 'Kim Ito', values: { [s.phoneId]: '+44 20 7946 0000' } },
  ]);
  const { items, total } = await listItems(db, user, s.contacts.id, {});
  expect(total).toBe(5);
  expect(items.find((i) => i.title === 'Priya Nair')?.values).toEqual({ [s.tierId]: 'Silver' });
  await insertItems(db, user, s.contacts.id, []);
  expect((await listItems(db, user, s.contacts.id, {})).total).toBe(5);
});

test('insertItems is atomic', async () => {
  await expect(
    insertItems(db, user, s.contacts.id, [
      { title: 'New One', values: {} },
      { title: 'Alex Chen', values: {} },
    ]),
  ).rejects.toMatchObject({ code: '23505' });
  const { items } = await listItems(db, user, s.contacts.id, { search: 'New One' });
  expect(items).toEqual([]);
});

test('garbage ids are not found', async () => {
  expect(await getList(db, user, 'not-a-uuid')).toBeNull();
  expect(await listItems(db, user, 'x', {})).toEqual({ items: [], total: 0 });
  expect((await addItem(db, user, 'x', { title: 'A', raw: {} })).ok).toBe(false);
  expect((await updateItem(db, user, 'x', { title: 'A', raw: {} })).ok).toBe(false);
});
