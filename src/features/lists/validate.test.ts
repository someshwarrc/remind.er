import { describe, expect, test } from 'vitest';
import type { ColumnDef, ListDef } from './types';
import {
  cleanText,
  formulaProblem,
  parseCell,
  validateColumnName,
  validateItem,
  validateListName,
  validateOptions,
} from './validate';

const col = (id: string, name: string, type: ColumnDef['type'], extra: Partial<ColumnDef> = {}): ColumnDef => ({
  id,
  name,
  type,
  required: false,
  options: null,
  position: 0,
  ...extra,
});

const num = col('c-num', 'Qty', 'number');
const date = col('c-date', 'Customer since', 'date');
const yesno = col('c-vip', 'VIP', 'yesno');
const tier = col('c-tier', 'Tier', 'choice', { options: ['Gold', 'Silver', 'Bronze'] });
const text = col('c-text', 'Notes', 'text');

const phoneId = 'c-phone';
const tierId = tier.id;
const vipId = yesno.id;
const list: ListDef = {
  id: 'l-1',
  name: 'Contacts',
  titleLabel: 'Name',
  columns: [col(phoneId, 'Phone', 'text', { required: true, position: 0 }), { ...tier, position: 1 }],
};
const listWithVip: ListDef = {
  ...list,
  columns: [col(phoneId, 'Phone', 'text', { position: 0 }), { ...tier, position: 1 }, { ...yesno, position: 2 }],
};

test('formulaProblem', () => {
  for (const bad of ['=SUM(A1)', '@x', '-2+3', '+cmd', "-cmd|' /C calc'!A0"]) expect(formulaProblem(bad)).not.toBeNull();
  for (const ok of ['+1 555 0100', '-5', '(555) 010-0100', 'Alex', '']) expect(formulaProblem(ok)).toBeNull();
});

test('cleanText strips control characters and trims', () => {
  expect(cleanText('  Al\u0000ex\t\n ')).toBe('Alex');
});

describe('parseCell', () => {
  test('number', () => {
    expect(parseCell(num, '12.5')).toEqual({ ok: true, value: 12.5 });
    expect(parseCell(num, '-3')).toEqual({ ok: true, value: -3 });
    expect(parseCell(num, '')).toEqual({ ok: true, value: undefined });
    expect(parseCell(num, '1,000').ok).toBe(false);
  });

  test('date', () => {
    expect(parseCell(date, '2026-11-03')).toEqual({ ok: true, value: '2026-11-03' });
    const r = parseCell(date, '14/3/25');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toContain('YYYY-MM-DD');
    expect(parseCell(date, '2026-02-30').ok).toBe(false);
  });

  test('yes/no', () => {
    expect(parseCell(yesno, 'YES')).toEqual({ ok: true, value: true });
    expect(parseCell(yesno, 'n')).toEqual({ ok: true, value: false });
    expect(parseCell(yesno, '')).toEqual({ ok: true, value: false });
    expect(parseCell(yesno, 'maybe').ok).toBe(false);
  });

  test('choice', () => {
    expect(parseCell(tier, 'gold')).toEqual({ ok: true, value: 'Gold' });
    const r = parseCell(tier, 'Platinum');
    expect(!r.ok && r.message).toContain('Gold, Silver, Bronze');
  });

  test('text', () => {
    expect(parseCell(text, '=1+1').ok).toBe(false);
    expect(parseCell(text, 'x'.repeat(1001)).ok).toBe(false);
    expect(parseCell(text, 'x'.repeat(1000)).ok).toBe(true);
  });
});

describe('validateItem', () => {
  test('collects all errors under display names', () => {
    const r = validateItem(list, { title: '', raw: { [phoneId]: '', [tierId]: 'Platinum' } });
    expect(!r.ok && r.errors.map((e) => e.column)).toEqual(['Name', 'Phone', 'Tier']);
  });

  test('ok drops empty values and keeps Yes/No false', () => {
    const r = validateItem(listWithVip, {
      title: ' Alex Chen ',
      raw: { [phoneId]: '+1 555 0100', [tierId]: '', [vipId]: '' },
    });
    expect(r).toEqual({ ok: true, value: { title: 'Alex Chen', values: { [phoneId]: '+1 555 0100', [vipId]: false } } });
  });

  test('rejects a 201-char title', () => {
    const r = validateItem(listWithVip, { title: 'x'.repeat(201), raw: {} });
    expect(!r.ok && r.errors[0].column).toBe('Name');
  });

  test('rejects a formula title', () => {
    const r = validateItem(listWithVip, { title: '=HYPERLINK("x")', raw: {} });
    expect(!r.ok && r.errors[0].column).toBe('Name');
  });
});

test('validateColumnName', () => {
  expect(validateColumnName('', list).ok).toBe(false);
  expect(validateColumnName('x'.repeat(61), list).ok).toBe(false);
  expect(validateColumnName('name', list).ok).toBe(false);
  expect(validateColumnName('PHONE', list).ok).toBe(false);
  expect(validateColumnName('=x', list).ok).toBe(false);
  expect(validateColumnName('PHONE', list, phoneId)).toEqual({ ok: true, value: 'PHONE' });
  expect(validateColumnName(' Email ', list)).toEqual({ ok: true, value: 'Email' });
});

test('validateOptions', () => {
  expect(validateOptions([]).ok).toBe(false);
  expect(validateOptions(Array.from({ length: 51 }, (_, i) => `o${i}`)).ok).toBe(false);
  expect(validateOptions(['Gold', 'gold']).ok).toBe(false);
  expect(validateOptions(['=x']).ok).toBe(false);
  expect(validateOptions([' Gold '])).toEqual({ ok: true, value: ['Gold'] });
});

test('validateListName', () => {
  expect(validateListName('').ok).toBe(false);
  expect(validateListName('x'.repeat(101)).ok).toBe(false);
  expect(validateListName('  Contacts ')).toEqual({ ok: true, value: 'Contacts' });
});

test('validateItem normalizes title spacing and Unicode form', () => {
  const r = validateItem(listWithVip, { title: ' Alex\u00A0  Chen ', raw: {} });
  expect(r.ok && r.value.title).toBe('Alex Chen');
  const cafe = validateItem(listWithVip, { title: 'Cafe\u0301', raw: {} });
  expect(cafe.ok && cafe.value.title).toBe('Caf\u00E9');
});
