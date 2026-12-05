// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/lists', useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/lib/authClient', () => ({ authClient: { signOut: vi.fn() } }));

const { default: TopBar } = await import('./TopBar');

afterEach(cleanup);

test('the top bar is icons with names for screen readers, not words', () => {
  render(<TopBar isAdmin={false} />);
  expect(screen.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/');
  expect(screen.getByRole('link', { name: 'Lists' }).getAttribute('href')).toBe('/lists');
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  for (const word of ['Home', 'Lists', 'Sign out']) expect(screen.queryByText(word)).toBeNull();
});

test('the current page is marked', () => {
  render(<TopBar isAdmin={false} />);
  expect(screen.getByRole('link', { name: 'Lists' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();
});

test('only admins get the Settings icon', () => {
  render(<TopBar isAdmin={false} />);
  expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
  cleanup();
  render(<TopBar isAdmin />);
  expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe('/settings');
});
