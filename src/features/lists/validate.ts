import { isValidIsoDate } from '@/lib/dates';
import type { CellValue, ColumnDef, FieldError, ItemInput, ItemValues, ListDef, Result } from './types';

// One set of rules for every write: forms, uploads, column and list dialogs. Runs on the server.

export const LIMITS = {
  title: 200,
  text: 1000,
  columnName: 60,
  option: 100,
  maxOptions: 50,
  listName: 100,
  note: 1000,
} as const;

type Check<T> = { ok: true; value: T } | { ok: false; message: string };

export function cleanText(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

/**
 * Titles are what tell items apart in dropdowns, so look-alikes collapse: one Unicode form, and any run of
 * spaces (including non-breaking ones) becomes a single space.
 */
export function normalizeTitle(raw: string): string {
  return cleanText(raw).normalize('NFC').replace(/\s+/g, ' ');
}

/** Blocks spreadsheet formula injection while letting phone numbers and negative numbers through. */
export function formulaProblem(value: string): string | null {
  if (/^[=@]/.test(value) || (/^[+-]/.test(value) && !/^[+-][\d\s().-]*$/.test(value))) {
    return `can't start with "${value[0]}" (spreadsheet formulas are not allowed)`;
  }
  return null;
}

/** Cleans, then applies required, length and formula rules. Empty and not required → ''. */
function checkText(raw: string, max: number, required: boolean): Check<string> {
  const value = cleanText(raw);
  if (!value) return required ? { ok: false, message: 'is required' } : { ok: true, value };
  if (value.length > max) return { ok: false, message: `must be at most ${max} characters` };
  const formula = formulaProblem(value);
  return formula ? { ok: false, message: formula } : { ok: true, value };
}

const YES = new Set(['yes', 'y', 'true', '1']);
const NO = new Set(['no', 'n', 'false', '0', '']);

export function parseCell(col: ColumnDef, raw: string): Check<CellValue | undefined> {
  const value = cleanText(raw);
  if (col.type === 'yesno') {
    const v = value.toLowerCase();
    if (YES.has(v)) return { ok: true, value: true };
    if (NO.has(v)) return { ok: true, value: false };
    return { ok: false, message: 'must be yes or no' };
  }
  if (!value) return { ok: true, value: undefined };
  switch (col.type) {
    case 'number':
      return /^-?\d+(\.\d+)?$/.test(value)
        ? { ok: true, value: Number(value) }
        : { ok: false, message: 'must be a number like 12 or -3.5 (no thousands separators)' };
    case 'date':
      return isValidIsoDate(value) ? { ok: true, value } : { ok: false, message: 'must be a date as YYYY-MM-DD' };
    case 'choice': {
      const options = col.options ?? [];
      const match = options.find((o) => o.toLowerCase() === value.toLowerCase());
      return match ? { ok: true, value: match } : { ok: false, message: `must be one of: ${options.join(', ')}` };
    }
    case 'text':
      return checkText(value, LIMITS.text, false);
  }
}

export function validateItem(list: ListDef, input: ItemInput): Result<{ title: string; values: ItemValues }> {
  const errors: FieldError[] = [];
  const title = checkText(normalizeTitle(input.title), LIMITS.title, true);
  if (!title.ok) errors.push({ column: list.titleLabel, message: title.message });

  const values: ItemValues = {};
  for (const col of list.columns) {
    const cell = parseCell(col, input.raw[col.id] ?? '');
    if (!cell.ok) errors.push({ column: col.name, message: cell.message });
    else if (cell.value === undefined) {
      if (col.required) errors.push({ column: col.name, message: 'is required' });
    } else values[col.id] = cell.value;
  }

  return errors.length || !title.ok ? { ok: false, errors } : { ok: true, value: { title: title.value, values } };
}

const asResult = (column: string, check: Check<string>): Result<string> =>
  check.ok ? check : { ok: false, errors: [{ column, message: check.message }] };

export function validateListName(name: string): Result<string> {
  return asResult('Name', checkText(name, LIMITS.listName, true));
}

/** For a new Title label, pass a list whose titleLabel is ''. */
export function validateColumnName(name: string, list: ListDef, ignoreColumnId?: string): Result<string> {
  const check = checkText(name, LIMITS.columnName, true);
  if (!check.ok) return asResult('Name', check);
  const lower = check.value.toLowerCase();
  const taken = [list.titleLabel, ...list.columns.filter((c) => c.id !== ignoreColumnId).map((c) => c.name)];
  if (taken.some((n) => n.toLowerCase() === lower)) {
    return { ok: false, errors: [{ column: 'Name', message: 'is already used in this list' }] };
  }
  return check;
}

export function validateOptions(options: string[]): Result<string[]> {
  const errors: FieldError[] = [];
  if (options.length === 0) errors.push({ column: 'Choices', message: 'add at least one choice' });
  if (options.length > LIMITS.maxOptions) {
    errors.push({ column: 'Choices', message: `can have at most ${LIMITS.maxOptions} choices` });
  }
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of options) {
    const check = checkText(raw, LIMITS.option, true);
    if (!check.ok) {
      errors.push({ column: 'Choices', message: `"${cleanText(raw)}" ${check.message}` });
      continue;
    }
    const key = check.value.toLowerCase();
    if (seen.has(key)) errors.push({ column: 'Choices', message: `"${check.value}" is listed twice` });
    seen.add(key);
    cleaned.push(check.value);
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: cleaned };
}
