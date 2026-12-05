import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// Every page, route handler and server action must check the owner first. This test fails if one forgets.

const SRC = join(process.cwd(), 'src');
const files = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/'));
const read = (f: string) => readFileSync(join(SRC, f), 'utf8');
const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;
const GUARD = /await requireOwner\(\)/g;

test('every page calls requireOwner', () => {
  const pages = files.filter((f) => f.startsWith('app/') && f.endsWith('/page.tsx'));
  expect(pages.length).toBeGreaterThan(0);
  for (const page of pages) expect(read(page), page).toMatch(GUARD);
});

test('every route handler calls requireOwner', () => {
  const routes = files.filter((f) => f.startsWith('app/api/') && f.endsWith('/route.ts') && !f.startsWith('app/api/auth/'));
  for (const route of routes) {
    const text = read(route);
    expect(count(text, GUARD), route).toBe(count(text, /export async function (GET|POST|PUT|PATCH|DELETE)\b/g));
  }
});

test('every server action calls requireOwner', () => {
  const actions = files.filter((f) => f.startsWith('features/') && f.endsWith('/actions.ts'));
  for (const file of actions) {
    const text = read(file);
    expect(count(text, GUARD), file).toBe(count(text, /export async function /g));
  }
});
