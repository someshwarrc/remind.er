'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import {
  addColumn,
  addItem,
  createList,
  deleteColumn,
  hideItem,
  hideList,
  renameColumn,
  renameList,
  setColumnOptions,
  setColumnRequired,
  setTitleLabel,
  updateItem,
} from './repo';
import type { ColumnType, ItemInput, Result } from './types';

// Thin wrappers: check who is signed in, coerce the shape of client input, let the repo validate, refresh both pages.

const done = <T,>(result: T): T => {
  revalidatePath('/lists');
  revalidatePath('/');
  return result;
};
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.map(str) : []);
const itemInput = (v: ItemInput): ItemInput => ({
  title: str(v?.title),
  raw: Object.fromEntries(Object.entries(v?.raw ?? {}).map(([k, x]) => [k, str(x)])),
});

export async function createListAction(input: { name: string; titleLabel: string }): Promise<Result<{ id: string }>> {
  const userId = await requireUser();
  return done(await createList(getDb(), userId, { name: str(input?.name), titleLabel: str(input?.titleLabel) }));
}

export async function renameListAction(listId: string, name: string): Promise<Result<void>> {
  const userId = await requireUser();
  return done(await renameList(getDb(), userId, str(listId), str(name)));
}

export async function setTitleLabelAction(listId: string, label: string): Promise<Result<void>> {
  const userId = await requireUser();
  return done(await setTitleLabel(getDb(), userId, str(listId), str(label)));
}

export async function hideListAction(listId: string): Promise<void> {
  const userId = await requireUser();
  done(await hideList(getDb(), userId, str(listId)));
}

export async function addColumnAction(
  listId: string,
  input: { name: string; type: ColumnType; required: boolean; options: string[] | null },
): Promise<Result<{ id: string }>> {
  const userId = await requireUser();
  return done(
    await addColumn(getDb(), userId, str(listId), {
      name: str(input?.name),
      type: str(input?.type) as ColumnType,
      required: input?.required === true,
      options: input?.options ? strings(input.options) : null,
    }),
  );
}

export async function renameColumnAction(columnId: string, name: string): Promise<Result<void>> {
  const userId = await requireUser();
  return done(await renameColumn(getDb(), userId, str(columnId), str(name)));
}

export async function setColumnRequiredAction(columnId: string, required: boolean): Promise<void> {
  const userId = await requireUser();
  done(await setColumnRequired(getDb(), userId, str(columnId), required === true));
}

export async function setColumnOptionsAction(columnId: string, options: string[]): Promise<Result<void>> {
  const userId = await requireUser();
  return done(await setColumnOptions(getDb(), userId, str(columnId), strings(options)));
}

export async function deleteColumnAction(columnId: string): Promise<void> {
  const userId = await requireUser();
  done(await deleteColumn(getDb(), userId, str(columnId)));
}

export async function addItemAction(listId: string, input: ItemInput): Promise<Result<{ id: string }>> {
  const userId = await requireUser();
  return done(await addItem(getDb(), userId, str(listId), itemInput(input)));
}

export async function updateItemAction(itemId: string, input: ItemInput): Promise<Result<void>> {
  const userId = await requireUser();
  return done(await updateItem(getDb(), userId, str(itemId), itemInput(input)));
}

export async function hideItemAction(itemId: string): Promise<void> {
  const userId = await requireUser();
  done(await hideItem(getDb(), userId, str(itemId)));
}
