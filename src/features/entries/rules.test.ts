import { expect, test } from 'vitest';
import { FOLLOW_UP_DAYS, firstDueOn, isDue, remindedDueOn } from './rules';

test('follow-up interval is 30 days', () => {
  expect(FOLLOW_UP_DAYS).toBe(30);
});

test('first due 30 days after the entry date', () => {
  expect(firstDueOn('2026-11-03')).toBe('2026-12-03');
});

test('reminded snoozes 30 days from today', () => {
  expect(remindedDueOn('2026-12-05')).toBe('2027-01-04');
});

test('isDue', () => {
  expect(isDue(null, '2026-12-05')).toBe(false);
  expect(isDue('2026-12-05', '2026-12-05')).toBe(true);
  expect(isDue('2026-12-06', '2026-12-05')).toBe(false);
});
