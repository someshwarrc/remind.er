import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// Every page, route handler and server action must check the signed-in user first, and every repo function must be
// told whose data to touch. This test fails if one forgets.

const SRC = join(process.cwd(), 'src');
const files = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/'));
const read = (f: string) => readFileSync(join(SRC, f), 'utf8');
const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;
const GUARD = /await require(User|Admin)\(\)/g;

// The only page a signed-out visitor may load. It must never touch data.
const PUBLIC_PAGES = ['app/auth/sign-in/page.tsx'];

test('every page calls requireUser or requireAdmin', () => {
  const pages = files.filter((f) => f.startsWith('app/') && f.endsWith('/page.tsx') && !PUBLIC_PAGES.includes(f));
  expect(pages.length).toBeGreaterThan(0);
  for (const page of pages) expect(read(page), page).toMatch(GUARD);
});

test('public pages stay free of data access', () => {
  for (const page of PUBLIC_PAGES) expect(read(page), page).not.toMatch(/@\/lib\/db|\/repo'|actions'/);
});

test('every route handler calls requireUser or requireAdmin', () => {
  const routes = files.filter((f) => f.startsWith('app/api/') && f.endsWith('/route.ts') && !f.startsWith('app/api/auth/'));
  for (const route of routes) {
    const text = read(route);
    expect(count(text, GUARD), route).toBe(count(text, /export async function (GET|POST|PUT|PATCH|DELETE)\b/g));
  }
});

test('every server action calls requireUser or requireAdmin', () => {
  const actions = files.filter((f) => f.startsWith('features/') && f.endsWith('/actions.ts'));
  for (const file of actions) {
    const text = read(file);
    expect(count(text, GUARD), file).toBe(count(text, /export async function /g));
  }
});

test('every repo function takes the user id right after the database', () => {
  const repos = files.filter((f) => f.startsWith('features/') && f.endsWith('/repo.ts'));
  expect(repos.length).toBeGreaterThan(0);
  for (const file of repos) {
    const text = read(file);
    expect(count(text, /export async function \w+\(\s*db: Db,\s*userId: string/g), file).toBe(
      count(text, /export async function /g),
    );
  }
});

test('only admin-checked code calls the Neon Auth admin API', () => {
  const callers = files.filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.') && /auth\.admin\b/.test(read(f)));
  expect(callers.length).toBeGreaterThan(0);
  for (const file of callers) {
    const text = read(file);
    expect(count(text, /await requireAdmin\(\)/g), file).toBe(count(text, /export (default )?async function /g));
  }
});
