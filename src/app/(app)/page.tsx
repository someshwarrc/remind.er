import { requireOwner } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { isValidIsoDate, ownerToday } from '@/lib/dates';
import HomeView from '@/features/entries/components/HomeView';
import { entryDates, listDue, listEntriesOn } from '@/features/entries/repo';
import { listPickerOptions } from '@/features/lists/repo';

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  await requireOwner();
  const sp = await searchParams;
  const today = ownerToday();
  const selected = typeof sp.d === 'string' && isValidIsoDate(sp.d) ? sp.d : today;

  const db = getDb();
  const [due, dayEntries, marked, picker] = await Promise.all([
    listDue(db, today),
    listEntriesOn(db, selected),
    entryDates(db),
    listPickerOptions(db),
  ]);

  return <HomeView today={today} selected={selected} due={due} dayEntries={dayEntries} marked={marked} picker={picker} />;
}
