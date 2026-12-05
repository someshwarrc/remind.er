// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const { default: MonthCalendar } = await import('./MonthCalendar');

const ui = (selected: string, marked: string[] = []) => (
  <LocalizationProvider dateAdapter={AdapterDayjs}>
    <MonthCalendar selected={selected} marked={marked} />
  </LocalizationProvider>
);

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

test('browsing to the previous month survives a server re-render', async () => {
  const { rerender } = render(ui('2026-12-05'));
  fireEvent.click(screen.getByRole('button', { name: /previous month/i }));
  await screen.findByText('November 2026');
  rerender(ui('2026-12-05')); // the page re-renders with the same selected day
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByText('December 2026')).toBeNull();
  expect(screen.getByText('November 2026')).toBeTruthy();
});

test('tapping a day replaces the URL without scrolling to the top', () => {
  render(ui('2026-12-05'));
  fireEvent.click(screen.getByRole('gridcell', { name: '7' }));
  expect(router.replace).toHaveBeenCalledWith('/?d=2026-12-07', { scroll: false });
  expect(router.push).not.toHaveBeenCalled();
});
