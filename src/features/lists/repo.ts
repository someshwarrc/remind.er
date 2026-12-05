import { type Db, isUuid } from '@/lib/db';
import { PAGE_SIZE, type ColumnDef, type ColumnType, type FieldError, type Item, type ItemInput, type ItemValues, type ListDef, type Result } from './types';
import { validateColumnName, validateItem, validateListName, validateOptions } from './validate';

export type ListSummary = { id: string; name: string; titleLabel: string; itemCount: number };
export type PickerList = { id: string; name: string; items: { id: string; title: string }[] };

export { PAGE_SIZE };
const COLUMN_TYPES: readonly ColumnType[] = ['text', 'number', 'date', 'yesno', 'choice'];
const EMPTY_LIST: ListDef = { id: '', name: '', titleLabel: '', columns: [] };

const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (column: string, message: string): Result<never> => ({ ok: false, errors: [{ column, message }] });
const relabel = (errors: FieldError[], column: string): Result<never> => ({
  ok: false,
  errors: errors.map((e) => ({ ...e, column })),
});
const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === '23505';

// Every exported function takes the signed-in user's id and touches only that user's lists (and through them, their
// columns and items). Someone else's id behaves exactly like an id that does not exist.

// ---- Lists ----------------------------------------------------------------

export async function listLists(db: Db, userId: string): Promise<ListSummary[]> {
  return db.query<ListSummary>(
    `select l.id, l.name, l.title_label as "titleLabel",
            (select count(*)::int from items i where i.list_id = l.id and i.hidden_at is null) as "itemCount"
       from lists l where l.owner_id = $1 and l.hidden_at is null order by l.created_at`,
    [userId],
  );
}

export async function getList(db: Db, userId: string, listId: string): Promise<ListDef | null> {
  if (!isUuid(listId)) return null;
  const [list] = await db.query<{ id: string; name: string; titleLabel: string }>(
    'select id, name, title_label as "titleLabel" from lists where id = $1 and owner_id = $2 and hidden_at is null',
    [listId, userId],
  );
  if (!list) return null;
  const columns = await db.query<ColumnDef>(
    'select id, name, type, required, options, position from list_columns where list_id = $1 order by position',
    [listId],
  );
  return { ...list, columns };
}

export async function createList(
  db: Db,
  userId: string,
  input: { name: string; titleLabel: string },
): Promise<Result<{ id: string }>> {
  const name = validateListName(input.name);
  if (!name.ok) return name;
  const label = validateColumnName(input.titleLabel, EMPTY_LIST);
  if (!label.ok) return relabel(label.errors, 'Title column');
  const [row] = await db.query<{ id: string }>(
    'insert into lists (owner_id, name, title_label) values ($1, $2, $3) returning id',
    [userId, name.value, label.value],
  );
  return ok({ id: row.id });
}

export async function renameList(db: Db, userId: string, listId: string, name: string): Promise<Result<void>> {
  const checked = validateListName(name);
  if (!checked.ok) return checked;
  if (!(await getList(db, userId, listId))) return fail('List', 'not found');
  await db.query('update lists set name = $3 where id = $1 and owner_id = $2', [listId, userId, checked.value]);
  return ok(undefined);
}

export async function setTitleLabel(db: Db, userId: string, listId: string, label: string): Promise<Result<void>> {
  const list = await getList(db, userId, listId);
  if (!list) return fail('List', 'not found');
  const checked = validateColumnName(label, { ...list, titleLabel: '' });
  if (!checked.ok) return relabel(checked.errors, 'Title column');
  await db.query('update lists set title_label = $3 where id = $1 and owner_id = $2', [listId, userId, checked.value]);
  return ok(undefined);
}

export async function hideList(db: Db, userId: string, listId: string): Promise<void> {
  if (!isUuid(listId)) return;
  await db.query('update lists set hidden_at = now() where id = $1 and owner_id = $2 and hidden_at is null', [
    listId,
    userId,
  ]);
}

// ---- Columns --------------------------------------------------------------

async function columnWithList(
  db: Db,
  userId: string,
  columnId: string,
): Promise<{ column: ColumnDef; list: ListDef } | null> {
  if (!isUuid(columnId)) return null;
  const [row] = await db.query<{ listId: string }>('select list_id as "listId" from list_columns where id = $1', [columnId]);
  const list = row && (await getList(db, userId, row.listId));
  const column = list && list.columns.find((c) => c.id === columnId);
  return column ? { column, list } : null;
}

export async function addColumn(
  db: Db,
  userId: string,
  listId: string,
  input: { name: string; type: ColumnType; required: boolean; options: string[] | null },
): Promise<Result<{ id: string }>> {
  const list = await getList(db, userId, listId);
  if (!list) return fail('List', 'not found');
  const name = validateColumnName(input.name, list);
  if (!name.ok) return name;
  if (!COLUMN_TYPES.includes(input.type)) return fail('Type', 'is not a supported column type');
  let options: string[] | null = null;
  if (input.type === 'choice') {
    const checked = validateOptions(input.options ?? []);
    if (!checked.ok) return checked;
    options = checked.value;
  }
  const [row] = await db.query<{ id: string }>(
    `insert into list_columns (list_id, name, type, required, options, position)
     values ($1, $2, $3, $4, $5, (select coalesce(max(position) + 1, 0) from list_columns where list_id = $1))
     returning id`,
    [listId, name.value, input.type, input.required === true, options],
  );
  return ok({ id: row.id });
}

export async function renameColumn(db: Db, userId: string, columnId: string, name: string): Promise<Result<void>> {
  const found = await columnWithList(db, userId, columnId);
  if (!found) return fail('Column', 'not found');
  const checked = validateColumnName(name, found.list, columnId);
  if (!checked.ok) return checked;
  await db.query('update list_columns set name = $2 where id = $1', [columnId, checked.value]);
  return ok(undefined);
}

export async function setColumnRequired(db: Db, userId: string, columnId: string, required: boolean): Promise<void> {
  if (!isUuid(columnId)) return;
  await db.query(
    `update list_columns c set required = $3 from lists l
      where c.id = $1 and l.id = c.list_id and l.owner_id = $2 and l.hidden_at is null`,
    [columnId, userId, required === true],
  );
}

export async function setColumnOptions(db: Db, userId: string, columnId: string, options: string[]): Promise<Result<void>> {
  const found = await columnWithList(db, userId, columnId);
  if (!found) return fail('Column', 'not found');
  if (found.column.type !== 'choice') return fail('Choices', 'only Choice columns have choices');
  const checked = validateOptions(options);
  if (!checked.ok) return checked;
  await db.query('update list_columns set options = $2 where id = $1', [columnId, checked.value]);
  return ok(undefined);
}

export async function deleteColumn(db: Db, userId: string, columnId: string): Promise<void> {
  const found = await columnWithList(db, userId, columnId);
  if (!found) return;
  await db.transaction([
    { text: 'update items set cells = cells - $1::text where list_id = $2', params: [columnId, found.list.id] },
    { text: 'delete from list_columns where id = $1', params: [columnId] },
  ]);
}

// ---- Items ----------------------------------------------------------------

/** SQL condition: items.list_id is a list of user $n. */
const ownedList = (n: number) => `list_id in (select id from lists where owner_id = $${n})`;

const duplicateTitle = (list: ListDef) => fail(list.titleLabel, 'already exists in this list');

async function titleTaken(db: Db, listId: string, title: string, exceptItemId: string | null): Promise<boolean> {
  const rows = await db.query(
    `select 1 from items
      where list_id = $1 and hidden_at is null and lower(title) = lower($2) and ($3::uuid is null or id <> $3::uuid)`,
    [listId, title, exceptItemId],
  );
  return rows.length > 0;
}

export async function addItem(db: Db, userId: string, listId: string, input: ItemInput): Promise<Result<{ id: string }>> {
  const list = await getList(db, userId, listId);
  if (!list) return fail('List', 'not found');
  const checked = validateItem(list, input);
  if (!checked.ok) return checked;
  if (await titleTaken(db, listId, checked.value.title, null)) return duplicateTitle(list);
  try {
    const [row] = await db.query<{ id: string }>(
      'insert into items (list_id, title, cells) values ($1, $2, $3::jsonb) returning id',
      [listId, checked.value.title, JSON.stringify(checked.value.values)],
    );
    return ok({ id: row.id });
  } catch (e) {
    if (isUniqueViolation(e)) return duplicateTitle(list);
    throw e;
  }
}

export async function updateItem(db: Db, userId: string, itemId: string, input: ItemInput): Promise<Result<void>> {
  if (!isUuid(itemId)) return fail('Item', 'not found');
  const [row] = await db.query<{ listId: string }>(
    'select list_id as "listId" from items where id = $1 and hidden_at is null',
    [itemId],
  );
  const list = row && (await getList(db, userId, row.listId));
  if (!list) return fail('Item', 'not found');
  const checked = validateItem(list, input);
  if (!checked.ok) return checked;
  if (await titleTaken(db, list.id, checked.value.title, itemId)) return duplicateTitle(list);
  try {
    await db.query('update items set title = $2, cells = $3::jsonb where id = $1', [
      itemId,
      checked.value.title,
      JSON.stringify(checked.value.values),
    ]);
    return ok(undefined);
  } catch (e) {
    if (isUniqueViolation(e)) return duplicateTitle(list);
    throw e;
  }
}

export async function hideItem(db: Db, userId: string, itemId: string): Promise<void> {
  if (!isUuid(itemId)) return;
  await db.query(
    `update items i set hidden_at = now() from lists l
      where i.id = $1 and l.id = i.list_id and l.owner_id = $2 and i.hidden_at is null`,
    [itemId, userId],
  );
}

export async function listItems(
  db: Db,
  userId: string,
  listId: string,
  opts: { search?: string; page?: number },
): Promise<{ items: Item[]; total: number }> {
  if (!isUuid(listId)) return { items: [], total: 0 };
  const search = opts.search?.trim() ? opts.search.trim().replace(/[\\%_]/g, '\\$&') : null;
  const page = Math.max(1, Math.floor(opts.page ?? 1) || 1);
  const where = `list_id = $1 and ${ownedList(2)} and hidden_at is null and ($3::text is null or title ilike '%' || $3 || '%')`;
  const [{ total }] = await db.query<{ total: number }>(`select count(*)::int as total from items where ${where}`, [
    listId,
    userId,
    search,
  ]);
  const rows = await db.query<{ id: string; listId: string; title: string; cells: ItemValues }>(
    `select id, list_id as "listId", title, cells from items where ${where}
      order by lower(title), id limit ${PAGE_SIZE} offset $4`,
    [listId, userId, search, (page - 1) * PAGE_SIZE],
  );
  return { items: rows.map(({ cells, ...rest }) => ({ ...rest, values: cells })), total };
}

export async function visibleTitlesLower(db: Db, userId: string, listId: string): Promise<Set<string>> {
  if (!isUuid(listId)) return new Set();
  const rows = await db.query<{ t: string }>(
    `select lower(title) as t from items where list_id = $1 and ${ownedList(2)} and hidden_at is null`,
    [listId, userId],
  );
  return new Set(rows.map((r) => r.t));
}

/** One statement, so a CSV upload lands completely or not at all. Rows must already be validated. */
export async function insertItems(
  db: Db,
  userId: string,
  listId: string,
  rows: { title: string; values: ItemValues }[],
): Promise<void> {
  if (rows.length === 0) return;
  await db.query(
    `insert into items (list_id, title, cells)
     select $1, t, c::jsonb from unnest($3::text[], $4::text[]) as u(t, c)
      where exists (select 1 from lists where id = $1 and owner_id = $2)`,
    [listId, userId, rows.map((r) => r.title), rows.map((r) => JSON.stringify(r.values))],
  );
}

export async function listPickerOptions(db: Db, userId: string): Promise<PickerList[]> {
  const lists = await db.query<{ id: string; name: string }>(
    'select id, name from lists where owner_id = $1 and hidden_at is null order by created_at',
    [userId],
  );
  const items = await db.query<{ id: string; listId: string; title: string }>(
    `select i.id, i.list_id as "listId", i.title from items i join lists l on l.id = i.list_id
      where l.owner_id = $1 and i.hidden_at is null and l.hidden_at is null order by lower(i.title), i.id`,
    [userId],
  );
  return lists.map((l) => ({
    ...l,
    items: items.filter((i) => i.listId === l.id).map(({ id, title }) => ({ id, title })),
  }));
}
