import { expect, test } from 'vitest';
import type { Entry } from './repo';
import { dueLine, titleLine } from './format';

const entryWith = (titles: string[]): Entry => ({
  id: 'e-1',
  onDate: '2026-11-03',
  note: null,
  nextDueOn: '2026-12-03',
  remindCount: 0,
  items: titles.map((title, i) => ({ listId: `l-${i}`, listName: `List ${i}`, itemId: `i-${i}`, title, details: [] })),
});

test('dueLine shows the date and how long ago', () => {
  expect(dueLine({ onDate: '2026-11-03', remindCount: 0 }, '2026-12-05')).toBe('Nov 3 · 32 days ago');
  expect(dueLine({ onDate: '2026-12-04', remindCount: 0 }, '2026-12-05')).toBe('Dec 4 · 1 day ago');
  expect(dueLine({ onDate: '2026-12-05', remindCount: 0 }, '2026-12-05')).toBe('Dec 5 · today');
});

test('dueLine adds the year when it differs from today', () => {
  expect(dueLine({ onDate: '2025-12-01', remindCount: 0 }, '2026-01-05')).toBe('Dec 1, 2025 · 35 days ago');
});

test('dueLine counts reminders', () => {
  expect(dueLine({ onDate: '2026-10-02', remindCount: 1 }, '2026-12-05')).toBe('Oct 2 · 64 days ago · reminded once');
  expect(dueLine({ onDate: '2026-10-02', remindCount: 3 }, '2026-12-05')).toBe('Oct 2 · 64 days ago · reminded 3×');
});

test('titleLine joins item titles', () => {
  expect(titleLine(entryWith(['Alex Chen', 'Widget Pro']))).toBe('Alex Chen · Widget Pro');
});
