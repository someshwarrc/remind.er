'use server';

import { revalidatePath } from 'next/cache';
import { requireOwner } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { ownerToday } from '@/lib/dates';
import type { Result } from '@/features/lists/types';
import {
  createEntry,
  markReminded,
  type ReminderSnapshot,
  removeEntry,
  restoreReminders,
  stopReminders,
} from './repo';

// Server actions accept anything a client sends; the repo validates the content, these coerce the shape.

export async function createEntryAction(input: { onDate: string; note: string; itemIds: string[] }): Promise<Result<{ id: string }>> {
  await requireOwner();
  const result = await createEntry(getDb(), {
    onDate: String(input?.onDate ?? ''),
    note: String(input?.note ?? ''),
    itemIds: Array.isArray(input?.itemIds) ? input.itemIds.map(String) : [],
  });
  revalidatePath('/');
  return result;
}

export async function removeEntryAction(entryId: string): Promise<void> {
  await requireOwner();
  await removeEntry(getDb(), String(entryId));
  revalidatePath('/');
}

export async function remindedAction(entryId: string): Promise<ReminderSnapshot> {
  await requireOwner();
  const before = await markReminded(getDb(), String(entryId), ownerToday());
  revalidatePath('/');
  return before;
}

export async function stopRemindersAction(entryId: string): Promise<ReminderSnapshot> {
  await requireOwner();
  const before = await stopReminders(getDb(), String(entryId));
  revalidatePath('/');
  return before;
}

export async function undoReminderAction(entryId: string, snap: ReminderSnapshot): Promise<void> {
  await requireOwner();
  await restoreReminders(getDb(), String(entryId), snap);
  revalidatePath('/');
}
