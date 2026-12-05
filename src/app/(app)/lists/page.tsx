import { requireOwner } from '@/lib/auth';
import { getDb } from '@/lib/db';
import ListsView from '@/features/lists/components/ListsView';
import { getList, listItems, listLists } from '@/features/lists/repo';

export default async function ListsPage({ searchParams }: PageProps<'/lists'>) {
  await requireOwner();
  const sp = await searchParams;
  const db = getDb();
  const lists = await listLists(db);
  const listId = typeof sp.list === 'string' && lists.some((l) => l.id === sp.list) ? sp.list : lists[0]?.id;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 200) : '';
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const list = listId ? await getList(db, listId) : null;
  const { items, total } = list ? await listItems(db, list.id, { search: q, page }) : { items: [], total: 0 };

  return <ListsView key={list?.id ?? 'none'} lists={lists} list={list} items={items} total={total} page={page} q={q} />;
}
