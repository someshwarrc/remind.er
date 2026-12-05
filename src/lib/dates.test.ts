import { expect, test } from 'vitest';
import { addDays, daysBetween, isValidIsoDate, monthRange, ownerToday, todayIn } from './dates';

test('todayIn uses the zone, not UTC', () => {
  expect(todayIn('America/Los_Angeles', new Date('2026-12-06T05:30:00Z'))).toBe('2026-12-05');
  expect(todayIn('Asia/Kolkata', new Date('2026-12-05T20:00:00Z'))).toBe('2026-12-06');
});

test('addDays crosses months, years and leap days', () => {
  expect(addDays('2026-11-03', 30)).toBe('2026-12-03');
  expect(addDays('2026-12-15', 30)).toBe('2027-01-14');
  expect(addDays('2028-02-15', 14)).toBe('2028-02-29');
});

test('daysBetween', () => {
  expect(daysBetween('2026-11-03', '2026-12-05')).toBe(32);
  expect(daysBetween('2026-12-05', '2026-12-05')).toBe(0);
});

test('isValidIsoDate', () => {
  expect(isValidIsoDate('2028-02-29')).toBe(true);
  for (const bad of ['2026-02-29', '2026-13-01', '2026-1-5', '14/3/25', '']) expect(isValidIsoDate(bad)).toBe(false);
});

test('monthRange', () => {
  expect(monthRange(2026, 2)).toEqual({ first: '2026-02-01', last: '2026-02-28' });
  expect(monthRange(2026, 12)).toEqual({ first: '2026-12-01', last: '2026-12-31' });
});

test('ownerToday uses APP_TIMEZONE and refuses to guess without it', () => {
  const saved = process.env.APP_TIMEZONE;
  try {
    process.env.APP_TIMEZONE = 'America/Los_Angeles';
    expect(ownerToday(new Date('2026-12-06T05:30:00Z'))).toBe('2026-12-05');
    delete process.env.APP_TIMEZONE;
    expect(() => ownerToday()).toThrow('APP_TIMEZONE');
  } finally {
    if (saved === undefined) delete process.env.APP_TIMEZONE;
    else process.env.APP_TIMEZONE = saved;
  }
});
