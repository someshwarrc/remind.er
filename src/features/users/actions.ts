'use server';

import { revalidatePath } from 'next/cache';
import { auth, requireAdmin } from '@/lib/auth';
import type { Result } from '@/features/lists/types';
import { type Admin, addPerson, removePerson } from './people';

export async function addPersonAction(email: string): Promise<Result<void>> {
  await requireAdmin();
  const result = await addPerson(auth.admin as Admin, email);
  revalidatePath('/settings');
  return result;
}

export async function removePersonAction(userId: string): Promise<Result<void>> {
  const selfId = await requireAdmin();
  const result = await removePerson(auth.admin as Admin, selfId, userId);
  revalidatePath('/settings');
  return result;
}
