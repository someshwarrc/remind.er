import Papa from 'papaparse';
import type { ItemValues, ListDef } from '@/features/lists/types';
import { normalizeTitle, validateItem } from '@/features/lists/validate';

export const UPLOAD_LIMITS = { maxBytes: 1_048_576, maxRows: 5000, maxErrorsShown: 50 } as const;

export type UploadOutcome =
  | { ok: false; fatal: string }
  | { ok: false; errors: string[]; moreErrors: number }
  | { ok: true; rows: { title: string; values: ItemValues }[]; skipped: number };

const TITLE = Symbol('title');
const norm = (s: string) => s.trim().toLowerCase();
const isBlank = (cells: string[]) => cells.every((c) => c.trim() === '');

/** Header row only, with a BOM so Excel reads non-English characters correctly. */
export function templateCsv(list: ListDef): string {
  return '﻿' + Papa.unparse([[list.titleLabel, ...list.columns.map((c) => c.name)]]) + '\r\n';
}

export function templateFileName(listName: string): string {
  const slug = listName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${slug || 'list'}-template.csv`;
}

/** Validates a whole upload. Nothing is returned for saving unless every row is clean. */
export function checkUpload(bytes: Uint8Array, list: ListDef, existingTitlesLower: Set<string>): UploadOutcome {
  if (bytes.length > UPLOAD_LIMITS.maxBytes) return { ok: false, fatal: 'File is larger than 1 MB' };
  if (bytes.includes(0)) return { ok: false, fatal: 'File is not a text CSV' };
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); // drops a leading BOM
  } catch {
    return { ok: false, fatal: 'File must be UTF-8 encoded' };
  }

  // Blank lines are kept while parsing so a record's index is the row number Excel shows (index + 1).
  const parsed = Papa.parse<string[]>(text, { skipEmptyLines: false });
  const quote = parsed.errors.find((e) => e.type === 'Quotes');
  if (quote) return { ok: false, fatal: `Row ${(quote.row ?? 0) + 1}: a quoted value is not closed` };

  const records = parsed.data.map((cells, i) => ({ cells, row: i + 1 })).filter((r) => !isBlank(r.cells));
  const [headerRecord, ...rows] = records;
  if (!headerRecord) return { ok: false, fatal: 'File is empty' };
  if (rows.length > UPLOAD_LIMITS.maxRows) return { ok: false, fatal: 'File has more than 5,000 rows' };
  const header = headerRecord.cells;

  // Map each header position to the Title or a column id: names match ignoring case and spaces, any order.
  // A nameless position is Excel's empty trailing column: ignored while its cells are empty too.
  const expected = new Map<string, string | typeof TITLE>([
    [norm(list.titleLabel), TITLE],
    ...list.columns.map((c) => [norm(c.name), c.id] as [string, string]),
  ]);
  const targets: (string | typeof TITLE | null)[] = [];
  const seenHeaders = new Set<string>();
  const unknown: string[] = [];
  for (const [i, cell] of header.entries()) {
    const key = norm(cell);
    if (!key) {
      if (rows.some((r) => (r.cells[i] ?? '').trim())) return { ok: false, fatal: `Column ${i + 1} has no name` };
      targets.push(null);
      continue;
    }
    if (seenHeaders.has(key)) return { ok: false, fatal: `Duplicate column: ${cell.trim()}` };
    seenHeaders.add(key);
    if (!expected.has(key)) unknown.push(cell.trim());
    targets.push(expected.get(key) ?? null);
  }
  if (unknown.length) return { ok: false, fatal: `Unknown column: ${unknown.join(', ')}` };
  const missing = [list.titleLabel, ...list.columns.map((c) => c.name)].filter((n) => !seenHeaders.has(norm(n)));
  if (missing.length) return { ok: false, fatal: `Missing column: ${missing.join(', ')}` };

  const errors: string[] = [];
  const out: { title: string; values: ItemValues }[] = [];
  const seenTitles = new Set(existingTitlesLower);
  let skipped = 0;

  for (const { cells, row } of rows) {
    if (cells.slice(header.length).some((c) => c.trim())) {
      errors.push(`Row ${row}: has ${cells.length} values, expected ${header.length}`);
      continue;
    }
    const input = { title: '', raw: {} as Record<string, string> };
    targets.forEach((target, i) => {
      const value = cells[i] ?? '';
      if (target === TITLE) input.title = value;
      else if (target !== null) input.raw[target] = value;
    });
    // Duplicates are skipped before validation: re-uploading a master sheet must not trip over rows already saved.
    const key = normalizeTitle(input.title).toLowerCase();
    if (key && seenTitles.has(key)) {
      skipped++;
      continue;
    }
    seenTitles.add(key);
    const checked = validateItem(list, input);
    if (!checked.ok) {
      for (const e of checked.errors) errors.push(`Row ${row} · ${e.column}: ${e.message}`);
      continue;
    }
    out.push(checked.value);
  }

  if (errors.length) {
    return {
      ok: false,
      errors: errors.slice(0, UPLOAD_LIMITS.maxErrorsShown),
      moreErrors: Math.max(0, errors.length - UPLOAD_LIMITS.maxErrorsShown),
    };
  }
  return { ok: true, rows: out, skipped };
}
