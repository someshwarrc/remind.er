import { requireOwner } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { isValidIsoDate, monthRange, ownerToday } from '@/lib/dates';
import HomeView from '@/features/entries/components/HomeView';
import { entryDatesInMonth, listDue, listEntriesOn } from '@/features/entries/repo';
import { listPickerOptions } from '@/features/lists/repo';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  await requireOwner();
  const sp = await searchParams;
  const today = ownerToday();
  const selected = typeof sp.d === 'string' && isValidIsoDate(sp.d) ? sp.d : today;
  const month = typeof sp.m === 'string' && MONTH.test(sp.m) ? sp.m : selected.slice(0, 7);
  const { first, last } = monthRange(Number(month.slice(0, 4)), Number(month.slice(5, 7)));

  const db = getDb();
  const [due, dayEntries, marked, picker] = await Promise.all([
    listDue(db, today),
    listEntriesOn(db, selected),
    entryDatesInMonth(db, first, last),
    listPickerOptions(db),
  ]);

  return <HomeView today={today} selected={selected} due={due} dayEntries={dayEntries} marked={marked} picker={picker} />;
}
