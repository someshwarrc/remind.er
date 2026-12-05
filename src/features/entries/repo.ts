import { type Db, isUuid } from '@/lib/db';
import { isValidIsoDate } from '@/lib/dates';
import type { CellValue, ColumnType, FieldError, ItemValues, Result } from '@/features/lists/types';
import { cleanText, LIMITS } from '@/features/lists/validate';
import { firstDueOn, remindedDueOn } from './rules';

export type EntryItem = {
  listId: string;
  listName: string;
  itemId: string;
  title: string;
  details: { column: string; type: ColumnType; value: CellValue }[];
};

export type Entry = {
  id: string;
  onDate: string;
  note: string | null;
  nextDueOn: string | null;
  remindCount: number;
  items: EntryItem[];
};

export type ReminderSnapshot = { nextDueOn: string | null; remindCount: number };

export async function createEntry(
  db: Db,
  input: { onDate: string; note: string; itemIds: string[] },
): Promise<Result<{ id: string }>> {
  const errors: FieldError[] = [];
  if (!isValidIsoDate(input.onDate)) errors.push({ column: 'Date', message: 'must be a valid date' });

  const note = cleanText(input.note ?? '');
  if (note.length > LIMITS.note) errors.push({ column: 'Note', message: `must be at most ${LIMITS.note} characters` });

  const ids = [...new Set(input.itemIds ?? [])];
  let picked: { id: string; listId: string }[] = [];
  if (ids.length === 0) {
    errors.push({ column: 'Items', message: 'pick at least one item' });
  } else {
    if (ids.every(isUuid)) {
      picked = await db.query<{ id: string; listId: string }>(
        `select i.id, i.list_id as "listId" from items i join lists l on l.id = i.list_id
          where i.id = any($1::uuid[]) and i.hidden_at is null and l.hidden_at is null`,
        [ids],
      );
    }
    if (picked.length !== ids.length) {
      errors.push({ column: 'Items', message: 'one of the picked items no longer exists' });
    } else if (new Set(picked.map((p) => p.listId)).size !== picked.length) {
      errors.push({ column: 'Items', message: 'pick at most one item from each list' });
    }
  }
  if (errors.length) return { ok: false, errors };

  const id = crypto.randomUUID();
  await db.transaction([
    {
      text: 'insert into entries (id, on_date, note, next_due_on) values ($1, $2, $3, $4)',
      params: [id, input.onDate, note || null, firstDueOn(input.onDate)],
    },
    ...picked.map((p) => ({
      text: 'insert into entry_items (entry_id, list_id, item_id) values ($1, $2, $3)',
      params: [id, p.listId, p.id],
    })),
  ]);
  return { ok: true, value: { id } };
}

export async function removeEntry(db: Db, entryId: string): Promise<void> {
  if (!isUuid(entryId)) return;
  await db.query('delete from entries where id = $1', [entryId]);
}

async function snapshot(db: Db, entryId: string): Promise<ReminderSnapshot> {
  const [row] = isUuid(entryId)
    ? await db.query<ReminderSnapshot>(
        'select next_due_on::text as "nextDueOn", remind_count as "remindCount" from entries where id = $1',
        [entryId],
      )
    : [];
  if (!row) throw new Error('Entry not found');
  return row;
}

export async function markReminded(db: Db, entryId: string, today: string): Promise<ReminderSnapshot> {
  const before = await snapshot(db, entryId);
  await db.query('update entries set next_due_on = $2, remind_count = remind_count + 1 where id = $1', [
    entryId,
    remindedDueOn(today),
  ]);
  return before;
}

export async function stopReminders(db: Db, entryId: string): Promise<ReminderSnapshot> {
  const before = await snapshot(db, entryId);
  await db.query('update entries set next_due_on = null where id = $1', [entryId]);
  return before;
}

export async function restoreReminders(db: Db, entryId: string, snap: ReminderSnapshot): Promise<void> {
  const validDue = snap?.nextDueOn === null || (typeof snap?.nextDueOn === 'string' && isValidIsoDate(snap.nextDueOn));
  if (!validDue || !Number.isInteger(snap.remindCount) || snap.remindCount < 0) {
    throw new Error('Invalid reminder snapshot');
  }
  await snapshot(db, entryId);
  await db.query('update entries set next_due_on = $2, remind_count = $3 where id = $1', [
    entryId,
    snap.nextDueOn,
    snap.remindCount,
  ]);
}

const ENTRY_COLUMNS = `id, on_date::text as "onDate", note, next_due_on::text as "nextDueOn", remind_count as "remindCount"`;

export async function listDue(db: Db, today: string): Promise<Entry[]> {
  if (!isValidIsoDate(today)) return [];
  return loadEntries(
    db,
    `select ${ENTRY_COLUMNS} from entries
      where next_due_on is not null and next_due_on <= $1 order by next_due_on, on_date, created_at`,
    [today],
  );
}

export async function listEntriesOn(db: Db, date: string): Promise<Entry[]> {
  if (!isValidIsoDate(date)) return [];
  return loadEntries(db, `select ${ENTRY_COLUMNS} from entries where on_date = $1 order by created_at`, [date]);
}

export async function entryDatesInMonth(db: Db, first: string, last: string): Promise<string[]> {
  if (!isValidIsoDate(first) || !isValidIsoDate(last)) return [];
  const rows = await db.query<{ d: string }>(
    'select distinct on_date::text as d from entries where on_date between $1 and $2 order by 1',
    [first, last],
  );
  return rows.map((r) => r.d);
}

/** Entries plus their items (hidden ones included), ordered by list creation, with every present column value. */
async function loadEntries(db: Db, text: string, params: unknown[]): Promise<Entry[]> {
  const entries = await db.query<Omit<Entry, 'items'>>(text, params);
  if (entries.length === 0) return [];

  const links = await db.query<{
    entryId: string;
    itemId: string;
    title: string;
    cells: ItemValues;
    listId: string;
    listName: string;
  }>(
    `select ei.entry_id as "entryId", i.id as "itemId", i.title, i.cells, l.id as "listId", l.name as "listName"
       from entry_items ei join items i on i.id = ei.item_id join lists l on l.id = ei.list_id
      where ei.entry_id = any($1::uuid[]) order by l.created_at, l.id`,
    [entries.map((e) => e.id)],
  );
  const listIds = [...new Set(links.map((l) => l.listId))];
  const columns = listIds.length
    ? await db.query<{ id: string; listId: string; name: string; type: ColumnType }>(
        'select id, list_id as "listId", name, type from list_columns where list_id = any($1::uuid[]) order by position',
        [listIds],
      )
    : [];

  return entries.map((e) => ({
    ...e,
    items: links
      .filter((l) => l.entryId === e.id)
      .map(({ itemId, title, cells, listId, listName }) => ({
        listId,
        listName,
        itemId,
        title,
        details: columns
          .filter((c) => c.listId === listId && c.id in cells)
          .map((c) => ({ column: c.name, type: c.type, value: cells[c.id] })),
      })),
  }));
}
