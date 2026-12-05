import { daysBetween } from '@/lib/dates';
import type { Entry } from './repo';

export const titleLine = (entry: Pick<Entry, 'items'>): string => entry.items.map((i) => i.title).join(' · ');

/** 'Nov 3', or 'Dec 1, 2025' when the year differs from `today`'s. */
export function shortDate(isoDate: string, today: string): string {
  const sameYear = isoDate.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export function dueLine(entry: Pick<Entry, 'onDate' | 'remindCount'>, today: string): string {
  const days = daysBetween(entry.onDate, today);
  const ago = days === 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`;
  const reminded =
    entry.remindCount === 1 ? ' · reminded once' : entry.remindCount > 1 ? ` · reminded ${entry.remindCount}×` : '';
  return `${shortDate(entry.onDate, today)} · ${ago}${reminded}`;
}

/** Home URL with a selected day and the visible month (defaults to the day's month). */
export const homeHref = (date: string, month: string = date.slice(0, 7)) => `/?d=${date}&m=${month}`;

/** 'Saturday, Dec 5' */
export const dayHeading = (isoDate: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
