import type { Db } from '@/lib/db';
import type { ListDef, Result } from '@/features/lists/types';
import { addColumn, addItem, createList, getList } from '@/features/lists/repo';

function must<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`fixture failed: ${JSON.stringify(r.errors)}`);
  return r.value;
}

/**
 * Contacts (Title label "Name"; Phone text; Tier choice Gold/Silver/Bronze) with Alex Chen (+1 555 0100, Gold)
 * and Jordan Park; then Products (Title label "Title") with Widget Pro. All owned by userId.
 */
export async function seedBasic(db: Db, userId: string) {
  const { id: contactsId } = must(await createList(db, userId, { name: 'Contacts', titleLabel: 'Name' }));
  const { id: phoneId } = must(await addColumn(db, userId, contactsId, { name: 'Phone', type: 'text', required: false, options: null }));
  const { id: tierId } = must(
    await addColumn(db, userId, contactsId, { name: 'Tier', type: 'choice', required: false, options: ['Gold', 'Silver', 'Bronze'] }),
  );
  const { id: alexId } = must(
    await addItem(db, userId, contactsId, { title: 'Alex Chen', raw: { [phoneId]: '+1 555 0100', [tierId]: 'Gold' } }),
  );
  const { id: jordanId } = must(await addItem(db, userId, contactsId, { title: 'Jordan Park', raw: {} }));

  const { id: productsId } = must(await createList(db, userId, { name: 'Products', titleLabel: 'Title' }));
  const { id: widgetId } = must(await addItem(db, userId, productsId, { title: 'Widget Pro', raw: {} }));

  const contacts = (await getList(db, userId, contactsId)) as ListDef;
  const products = (await getList(db, userId, productsId)) as ListDef;
  return { contacts, products, alexId, jordanId, widgetId, phoneId, tierId };
}
