'use server';

import { revalidatePath } from 'next/cache';
import { requireOwner } from '@/lib/auth';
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

// Thin wrappers: check the owner, coerce the shape of client input, let the repo validate, refresh both pages.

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
  await requireOwner();
  return done(await createList(getDb(), { name: str(input?.name), titleLabel: str(input?.titleLabel) }));
}

export async function renameListAction(listId: string, name: string): Promise<Result<void>> {
  await requireOwner();
  return done(await renameList(getDb(), str(listId), str(name)));
}

export async function setTitleLabelAction(listId: string, label: string): Promise<Result<void>> {
  await requireOwner();
  return done(await setTitleLabel(getDb(), str(listId), str(label)));
}

export async function hideListAction(listId: string): Promise<void> {
  await requireOwner();
  done(await hideList(getDb(), str(listId)));
}

export async function addColumnAction(
  listId: string,
  input: { name: string; type: ColumnType; required: boolean; options: string[] | null },
): Promise<Result<{ id: string }>> {
  await requireOwner();
  return done(
    await addColumn(getDb(), str(listId), {
      name: str(input?.name),
      type: str(input?.type) as ColumnType,
      required: input?.required === true,
      options: input?.options ? strings(input.options) : null,
    }),
  );
}

export async function renameColumnAction(columnId: string, name: string): Promise<Result<void>> {
  await requireOwner();
  return done(await renameColumn(getDb(), str(columnId), str(name)));
}

export async function setColumnRequiredAction(columnId: string, required: boolean): Promise<void> {
  await requireOwner();
  done(await setColumnRequired(getDb(), str(columnId), required === true));
}

export async function setColumnOptionsAction(columnId: string, options: string[]): Promise<Result<void>> {
  await requireOwner();
  return done(await setColumnOptions(getDb(), str(columnId), strings(options)));
}

export async function deleteColumnAction(columnId: string): Promise<void> {
  await requireOwner();
  done(await deleteColumn(getDb(), str(columnId)));
}

export async function addItemAction(listId: string, input: ItemInput): Promise<Result<{ id: string }>> {
  await requireOwner();
  return done(await addItem(getDb(), str(listId), itemInput(input)));
}

export async function updateItemAction(itemId: string, input: ItemInput): Promise<Result<void>> {
  await requireOwner();
  return done(await updateItem(getDb(), str(itemId), itemInput(input)));
}

export async function hideItemAction(itemId: string): Promise<void> {
  await requireOwner();
  done(await hideItem(getDb(), str(itemId)));
}
