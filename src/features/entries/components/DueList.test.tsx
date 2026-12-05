// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Entry } from '../repo';

const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('next/link', () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock('../actions', () => ({ remindedAction: vi.fn(), stopRemindersAction: vi.fn(), undoReminderAction: vi.fn() }));

const { default: DueList } = await import('./DueList');

const alex: Entry = {
  id: 'e-1',
  onDate: '2026-11-03',
  note: null,
  nextDueOn: '2026-12-03',
  remindCount: 0,
  items: [{ listId: 'l-1', listName: 'Contacts', itemId: 'i-1', title: 'Alex Chen', details: [] }],
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

test('due cards still show when every list is hidden', () => {
  render(<DueList due={[alex]} today="2026-12-05" hasLists={false} />);
  expect(screen.getByText('Alex Chen')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Reminded' })).toBeTruthy();
});

test('the create-a-list hint shows only when nothing is due and no list exists', () => {
  render(<DueList due={[]} today="2026-12-05" hasLists={false} />);
  expect(screen.getByRole('link', { name: 'Lists page' })).toBeTruthy();
});

test('tapping a due card jumps to its day and scrolls the day panel into view', () => {
  render(<DueList due={[alex]} today="2026-12-05" hasLists />);
  fireEvent.click(screen.getByText('Alex Chen'));
  expect(router.push).toHaveBeenCalledWith('/?d=2026-11-03#day');
});
