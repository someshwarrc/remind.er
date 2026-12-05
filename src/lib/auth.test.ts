import { expect, test, vi } from 'vitest';

vi.mock('next-auth', () => ({ default: () => ({ handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }) }));
vi.mock('next-auth/providers/google', () => ({ default: {} }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));

const { isAllowedEmail } = await import('./auth');

test('isAllowedEmail matches the owner only, verified, ignoring case and spaces', () => {
  expect(isAllowedEmail('Owner@Gmail.com ', true, 'owner@gmail.com')).toBe(true);
  expect(isAllowedEmail('owner@gmail.com', true, ' OWNER@gmail.com')).toBe(true);
  expect(isAllowedEmail('owner@gmail.com', false, 'owner@gmail.com')).toBe(false);
  expect(isAllowedEmail('owner@gmail.com', undefined, 'owner@gmail.com')).toBe(false);
  expect(isAllowedEmail('other@gmail.com', true, 'owner@gmail.com')).toBe(false);
  expect(isAllowedEmail(undefined, true, 'owner@gmail.com')).toBe(false);
  expect(isAllowedEmail(null, true, 'owner@gmail.com')).toBe(false);
});

test('isAllowedEmail fails closed without an allowed address', () => {
  expect(isAllowedEmail('owner@gmail.com', true, undefined)).toBe(false);
  expect(isAllowedEmail('', true, '')).toBe(false);
  expect(isAllowedEmail(' ', true, ' ')).toBe(false);
});
