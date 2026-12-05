'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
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
  const userId = await requireUser();
  const result = await createEntry(getDb(), userId, {
    onDate: String(input?.onDate ?? ''),
    note: String(input?.note ?? ''),
    itemIds: Array.isArray(input?.itemIds) ? input.itemIds.map(String) : [],
  });
  revalidatePath('/');
  return result;
}

export async function removeEntryAction(entryId: string): Promise<void> {
  const userId = await requireUser();
  await removeEntry(getDb(), userId, String(entryId));
  revalidatePath('/');
}

export async function remindedAction(entryId: string): Promise<ReminderSnapshot> {
  const userId = await requireUser();
  const before = await markReminded(getDb(), userId, String(entryId), ownerToday());
  revalidatePath('/');
  return before;
}

export async function stopRemindersAction(entryId: string): Promise<ReminderSnapshot> {
  const userId = await requireUser();
  const before = await stopReminders(getDb(), userId, String(entryId));
  revalidatePath('/');
  return before;
}

export async function undoReminderAction(entryId: string, snap: ReminderSnapshot): Promise<void> {
  const userId = await requireUser();
  await restoreReminders(getDb(), userId, String(entryId), snap);
  revalidatePath('/');
}
