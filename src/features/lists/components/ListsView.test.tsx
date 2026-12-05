// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ListDef } from '../types';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock('next/link', () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock('../actions', () => ({}));

const { default: ListsView } = await import('./ListsView');

const contacts: ListDef = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Contacts',
  titleLabel: 'Name',
  columns: [{ id: 'c-phone', name: 'Phone', type: 'text', required: false, options: null, position: 0 }],
};

afterEach(cleanup);

test('the ⋯ menu reaches each column’s options, so phones can manage columns', () => {
  render(
    <ListsView
      lists={[{ id: contacts.id, name: 'Contacts', titleLabel: 'Name', itemCount: 0 }]}
      list={contacts}
      items={[]}
      total={0}
      page={1}
      q=""
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'List options' }));
  // Phone-only item: jsdom applies the md media query and hides it from role queries, so find it by text.
  fireEvent.click(screen.getByText('Phone column…'));
  expect(screen.getByRole('menuitem', { name: 'Make required' })).toBeTruthy();
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeTruthy();
});
