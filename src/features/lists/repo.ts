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

// ---- Lists ----------------------------------------------------------------

export async function listLists(db: Db): Promise<ListSummary[]> {
  return db.query<ListSummary>(
    `select l.id, l.name, l.title_label as "titleLabel",
            (select count(*)::int from items i where i.list_id = l.id and i.hidden_at is null) as "itemCount"
       from lists l where l.hidden_at is null order by l.created_at`,
  );
}

export async function getList(db: Db, listId: string): Promise<ListDef | null> {
  if (!isUuid(listId)) return null;
  const [list] = await db.query<{ id: string; name: string; titleLabel: string }>(
    'select id, name, title_label as "titleLabel" from lists where id = $1 and hidden_at is null',
    [listId],
  );
  if (!list) return null;
  const columns = await db.query<ColumnDef>(
    'select id, name, type, required, options, position from list_columns where list_id = $1 order by position',
    [listId],
  );
  return { ...list, columns };
}

export async function createList(db: Db, input: { name: string; titleLabel: string }): Promise<Result<{ id: string }>> {
  const name = validateListName(input.name);
  if (!name.ok) return name;
  const label = validateColumnName(input.titleLabel, EMPTY_LIST);
  if (!label.ok) return relabel(label.errors, 'Title column');
  const [row] = await db.query<{ id: string }>('insert into lists (name, title_label) values ($1, $2) returning id', [
    name.value,
    label.value,
  ]);
  return ok({ id: row.id });
}

export async function renameList(db: Db, listId: string, name: string): Promise<Result<void>> {
  const checked = validateListName(name);
  if (!checked.ok) return checked;
  if (!(await getList(db, listId))) return fail('List', 'not found');
  await db.query('update lists set name = $2 where id = $1', [listId, checked.value]);
  return ok(undefined);
}

export async function setTitleLabel(db: Db, listId: string, label: string): Promise<Result<void>> {
  const list = await getList(db, listId);
  if (!list) return fail('List', 'not found');
  const checked = validateColumnName(label, { ...list, titleLabel: '' });
  if (!checked.ok) return relabel(checked.errors, 'Title column');
  await db.query('update lists set title_label = $2 where id = $1', [listId, checked.value]);
  return ok(undefined);
}

export async function hideList(db: Db, listId: string): Promise<void> {
  if (!isUuid(listId)) return;
  await db.query('update lists set hidden_at = now() where id = $1 and hidden_at is null', [listId]);
}

// ---- Columns --------------------------------------------------------------

async function columnWithList(db: Db, columnId: string): Promise<{ column: ColumnDef; list: ListDef } | null> {
  if (!isUuid(columnId)) return null;
  const [row] = await db.query<{ listId: string }>('select list_id as "listId" from list_columns where id = $1', [columnId]);
  const list = row && (await getList(db, row.listId));
  const column = list && list.columns.find((c) => c.id === columnId);
  return column ? { column, list } : null;
}

export async function addColumn(
  db: Db,
  listId: string,
  input: { name: string; type: ColumnType; required: boolean; options: string[] | null },
): Promise<Result<{ id: string }>> {
  const list = await getList(db, listId);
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

export async function renameColumn(db: Db, columnId: string, name: string): Promise<Result<void>> {
  const found = await columnWithList(db, columnId);
  if (!found) return fail('Column', 'not found');
  const checked = validateColumnName(name, found.list, columnId);
  if (!checked.ok) return checked;
  await db.query('update list_columns set name = $2 where id = $1', [columnId, checked.value]);
  return ok(undefined);
}

export async function setColumnRequired(db: Db, columnId: string, required: boolean): Promise<void> {
  if (!isUuid(columnId)) return;
  await db.query('update list_columns set required = $2 where id = $1', [columnId, required === true]);
}

export async function setColumnOptions(db: Db, columnId: string, options: string[]): Promise<Result<void>> {
  const found = await columnWithList(db, columnId);
  if (!found) return fail('Column', 'not found');
  if (found.column.type !== 'choice') return fail('Choices', 'only Choice columns have choices');
  const checked = validateOptions(options);
  if (!checked.ok) return checked;
  await db.query('update list_columns set options = $2 where id = $1', [columnId, checked.value]);
  return ok(undefined);
}

export async function deleteColumn(db: Db, columnId: string): Promise<void> {
  const found = await columnWithList(db, columnId);
  if (!found) return;
  await db.transaction([
    { text: 'update items set cells = cells - $1::text where list_id = $2', params: [columnId, found.list.id] },
    { text: 'delete from list_columns where id = $1', params: [columnId] },
  ]);
}

// ---- Items ----------------------------------------------------------------

const duplicateTitle = (list: ListDef) => fail(list.titleLabel, 'already exists in this list');

async function titleTaken(db: Db, listId: string, title: string, exceptItemId: string | null): Promise<boolean> {
  const rows = await db.query(
    `select 1 from items
      where list_id = $1 and hidden_at is null and lower(title) = lower($2) and ($3::uuid is null or id <> $3::uuid)`,
    [listId, title, exceptItemId],
  );
  return rows.length > 0;
}

export async function addItem(db: Db, listId: string, input: ItemInput): Promise<Result<{ id: string }>> {
  const list = await getList(db, listId);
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

export async function updateItem(db: Db, itemId: string, input: ItemInput): Promise<Result<void>> {
  if (!isUuid(itemId)) return fail('Item', 'not found');
  const [row] = await db.query<{ listId: string }>(
    'select list_id as "listId" from items where id = $1 and hidden_at is null',
    [itemId],
  );
  const list = row && (await getList(db, row.listId));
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

export async function hideItem(db: Db, itemId: string): Promise<void> {
  if (!isUuid(itemId)) return;
  await db.query('update items set hidden_at = now() where id = $1 and hidden_at is null', [itemId]);
}

export async function listItems(
  db: Db,
  listId: string,
  opts: { search?: string; page?: number },
): Promise<{ items: Item[]; total: number }> {
  if (!isUuid(listId)) return { items: [], total: 0 };
  const search = opts.search?.trim() ? opts.search.trim().replace(/[\\%_]/g, '\\$&') : null;
  const page = Math.max(1, Math.floor(opts.page ?? 1) || 1);
  const where = `list_id = $1 and hidden_at is null and ($2::text is null or title ilike '%' || $2 || '%')`;
  const [{ total }] = await db.query<{ total: number }>(`select count(*)::int as total from items where ${where}`, [
    listId,
    search,
  ]);
  const rows = await db.query<{ id: string; listId: string; title: string; cells: ItemValues }>(
    `select id, list_id as "listId", title, cells from items where ${where}
      order by lower(title), id limit ${PAGE_SIZE} offset $3`,
    [listId, search, (page - 1) * PAGE_SIZE],
  );
  return { items: rows.map(({ cells, ...rest }) => ({ ...rest, values: cells })), total };
}

export async function visibleTitlesLower(db: Db, listId: string): Promise<Set<string>> {
  if (!isUuid(listId)) return new Set();
  const rows = await db.query<{ t: string }>(
    'select lower(title) as t from items where list_id = $1 and hidden_at is null',
    [listId],
  );
  return new Set(rows.map((r) => r.t));
}

/** One statement, so a CSV upload lands completely or not at all. Rows must already be validated. */
export async function insertItems(db: Db, listId: string, rows: { title: string; values: ItemValues }[]): Promise<void> {
  if (rows.length === 0) return;
  await db.query(
    'insert into items (list_id, title, cells) select $1, t, c::jsonb from unnest($2::text[], $3::text[]) as u(t, c)',
    [listId, rows.map((r) => r.title), rows.map((r) => JSON.stringify(r.values))],
  );
}

export async function listPickerOptions(db: Db): Promise<PickerList[]> {
  const lists = await db.query<{ id: string; name: string }>(
    'select id, name from lists where hidden_at is null order by created_at',
  );
  const items = await db.query<{ id: string; listId: string; title: string }>(
    `select i.id, i.list_id as "listId", i.title from items i join lists l on l.id = i.list_id
      where i.hidden_at is null and l.hidden_at is null order by lower(i.title), i.id`,
  );
  return lists.map((l) => ({
    ...l,
    items: items.filter((i) => i.listId === l.id).map(({ id, title }) => ({ id, title })),
  }));
}
