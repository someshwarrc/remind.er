import { describe, expect, test } from 'vitest';
import type { ColumnDef, ListDef } from '@/features/lists/types';
import { checkUpload, templateCsv, templateFileName } from './csv';

const col = (id: string, name: string, type: ColumnDef['type'], position: number, options: string[] | null = null): ColumnDef => ({
  id,
  name,
  type,
  required: false,
  options,
  position,
});

const contacts: ListDef = {
  id: 'l-1',
  name: 'Contacts',
  titleLabel: 'Name',
  columns: [
    col('c-phone', 'Phone', 'text', 0),
    col('c-since', 'Customer since', 'date', 1),
    col('c-tier', 'Tier', 'choice', 2, ['Gold', 'Silver', 'Bronze']),
  ],
};

const enc = (s: string) => new TextEncoder().encode(s);
const HEADER = 'Name,Phone,Customer since,Tier\r\n';
const none = new Set<string>();

describe('template', () => {
  test('templateCsv', () => {
    expect(templateCsv(contacts)).toBe('﻿Name,Phone,Customer since,Tier\r\n');
    const withComma = { ...contacts, columns: [col('c-city', 'City, State', 'text', 0)] };
    expect(templateCsv(withComma)).toBe('﻿Name,"City, State"\r\n');
  });

  test('templateFileName', () => {
    expect(templateFileName('My Contacts!')).toBe('my-contacts-template.csv');
    expect(templateFileName('***')).toBe('list-template.csv');
  });
});

describe('checkUpload', () => {
  test('rejects bad files', () => {
    const fatal = (bytes: Uint8Array) => {
      const r = checkUpload(bytes, contacts, none);
      return 'fatal' in r ? r.fatal : '';
    };
    expect(fatal(new Uint8Array(1_048_577).fill(0x41))).toContain('1 MB');
    expect(fatal(new Uint8Array([0x4e, 0x00]))).toContain('not a text CSV');
    expect(fatal(new Uint8Array([0xc3, 0x28]))).toContain('UTF-8');
    expect(fatal(enc(''))).toContain('empty');
    expect(fatal(enc(HEADER + 'x,,,\r\n'.repeat(5001)))).toContain('5,000');
  });

  test('header must match', () => {
    expect(checkUpload(enc('Name,Phone,Tier\r\n'), contacts, none)).toEqual({ ok: false, fatal: 'Missing column: Customer since' });
    expect(checkUpload(enc('Name,Phone,Customer since,Tier,Email\r\n'), contacts, none)).toEqual({
      ok: false,
      fatal: 'Unknown column: Email',
    });
    expect(checkUpload(enc('Name,Phone,Customer since,Tier,name\r\n'), contacts, none)).toEqual({
      ok: false,
      fatal: 'Duplicate column: name',
    });
  });

  test('accepts an Excel-style file', () => {
    const file = '﻿ Tier ,NAME,customer since,Phone\r\nGold,"Chen, Alex","2025-03-14","+1 555\n0100"\r\n\r\n\r\n';
    expect(checkUpload(enc(file), contacts, none)).toEqual({
      ok: true,
      skipped: 0,
      rows: [{ title: 'Chen, Alex', values: { 'c-phone': '+1 5550100', 'c-since': '2025-03-14', 'c-tier': 'Gold' } }],
    });
  });

  test('accepts a header-only file as zero rows', () => {
    expect(checkUpload(enc(HEADER), contacts, none)).toEqual({ ok: true, rows: [], skipped: 0 });
  });

  test('row errors are all-or-nothing', () => {
    const file = HEADER + 'Alex,=cmd,,\r\nJordan,,,\r\nPriya,,14/3/25,\r\n';
    const r = checkUpload(enc(file), contacts, none);
    expect(r.ok).toBe(false);
    if (r.ok || !('errors' in r)) throw new Error('expected row errors');
    expect(r.errors).toHaveLength(2);
    expect(r.errors[0]).toMatch(/^Row 2 · Phone: /);
    expect(r.errors[1]).toMatch(/^Row 4 · Customer since: .*YYYY-MM-DD/);
    expect(r.moreErrors).toBe(0);
  });

  test('caps the error list', () => {
    const r = checkUpload(enc(HEADER + ',+1 555 0100,,\r\n'.repeat(60)), contacts, none);
    if (r.ok || !('errors' in r)) throw new Error('expected row errors');
    expect(r.errors).toHaveLength(50);
    expect(r.errors[0]).toBe('Row 2 · Name: is required');
    expect(r.moreErrors).toBe(10);
  });

  test('too many fields', () => {
    const r = checkUpload(enc(HEADER + 'Alex,1,2026-01-01,Gold,extra\r\n'), contacts, none);
    expect(r).toEqual({ ok: false, errors: ['Row 2: has 5 values, expected 4'], moreErrors: 0 });
  });

  test('fewer fields are treated as empty', () => {
    const r = checkUpload(enc(HEADER + 'Alex\r\n'), contacts, none);
    expect(r).toEqual({ ok: true, rows: [{ title: 'Alex', values: {} }], skipped: 0 });
  });

  test('skips duplicates against existing and within the file', () => {
    const r = checkUpload(enc(HEADER + 'Alex Chen,,,\r\nJordan Park,,,\r\n JORDAN park ,,,\r\n'), contacts, new Set(['alex chen']));
    expect(r).toEqual({ ok: true, rows: [{ title: 'Jordan Park', values: {} }], skipped: 2 });
  });
});
