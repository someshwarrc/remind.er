import Papa from 'papaparse';
import type { ItemValues, ListDef } from '@/features/lists/types';
import { validateItem } from '@/features/lists/validate';

export const UPLOAD_LIMITS = { maxBytes: 1_048_576, maxRows: 5000, maxErrorsShown: 50 } as const;

export type UploadOutcome =
  | { ok: false; fatal: string }
  | { ok: false; errors: string[]; moreErrors: number }
  | { ok: true; rows: { title: string; values: ItemValues }[]; skipped: number };

const TITLE = Symbol('title');
const norm = (s: string) => s.trim().toLowerCase();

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

  const [header, ...rows] = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' }).data;
  if (!header) return { ok: false, fatal: 'File is empty' };
  if (rows.length > UPLOAD_LIMITS.maxRows) return { ok: false, fatal: 'File has more than 5,000 rows' };

  // Map each header position to the Title or a column id: names match ignoring case and spaces, any order.
  const expected = new Map<string, string | typeof TITLE>([
    [norm(list.titleLabel), TITLE],
    ...list.columns.map((c) => [norm(c.name), c.id] as [string, string]),
  ]);
  const seenHeaders = new Set<string>();
  const unknown: string[] = [];
  for (const cell of header) {
    const key = norm(cell);
    if (seenHeaders.has(key)) return { ok: false, fatal: `Duplicate column: ${cell.trim()}` };
    seenHeaders.add(key);
    if (!expected.has(key)) unknown.push(cell.trim());
  }
  if (unknown.length) return { ok: false, fatal: `Unknown column: ${unknown.join(', ')}` };
  const missing = [list.titleLabel, ...list.columns.map((c) => c.name)].filter((n) => !seenHeaders.has(norm(n)));
  if (missing.length) return { ok: false, fatal: `Missing column: ${missing.join(', ')}` };
  const targets = header.map((cell) => expected.get(norm(cell))!);

  const errors: string[] = [];
  const out: { title: string; values: ItemValues }[] = [];
  const seenTitles = new Set(existingTitlesLower);
  let skipped = 0;

  rows.forEach((cells, index) => {
    const rowNumber = index + 2; // as Excel shows it: the header is row 1
    if (cells.length > header.length) {
      errors.push(`Row ${rowNumber}: has ${cells.length} values, expected ${header.length}`);
      return;
    }
    const input = { title: '', raw: {} as Record<string, string> };
    targets.forEach((target, i) => {
      const value = cells[i] ?? '';
      if (target === TITLE) input.title = value;
      else input.raw[target] = value;
    });
    const checked = validateItem(list, input);
    if (!checked.ok) {
      for (const e of checked.errors) errors.push(`Row ${rowNumber} · ${e.column}: ${e.message}`);
      return;
    }
    const key = checked.value.title.toLowerCase();
    if (seenTitles.has(key)) {
      skipped++;
      return;
    }
    seenTitles.add(key);
    out.push(checked.value);
  });

  if (errors.length) {
    return {
      ok: false,
      errors: errors.slice(0, UPLOAD_LIMITS.maxErrorsShown),
      moreErrors: Math.max(0, errors.length - UPLOAD_LIMITS.maxErrorsShown),
    };
  }
  return { ok: true, rows: out, skipped };
}
