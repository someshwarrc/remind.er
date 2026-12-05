import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { getList, insertItems, visibleTitlesLower } from '@/features/lists/repo';
import { checkUpload, UPLOAD_LIMITS } from '@/features/upload/csv';

export async function POST(req: Request, ctx: RouteContext<'/api/lists/[listId]/upload'>) {
  const userId = await requireUser();
  const db = getDb();
  const list = await getList(db, userId, (await ctx.params).listId);
  if (!list) return Response.json({ ok: false, fatal: 'List not found' }, { status: 404 });

  const file = (await req.formData().catch(() => null))?.get('file');
  if (!(file instanceof File)) return Response.json({ ok: false, fatal: 'No file' }, { status: 400 });
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return Response.json({ ok: false, fatal: 'File is larger than 1 MB' }, { status: 400 });
  }

  const outcome = checkUpload(new Uint8Array(await file.arrayBuffer()), list, await visibleTitlesLower(db, userId, list.id));
  if (!outcome.ok) return Response.json(outcome, { status: 400 });

  await insertItems(db, userId, list.id, outcome.rows);
  revalidatePath('/lists');
  revalidatePath('/');
  return Response.json({ ok: true, added: outcome.rows.length, skipped: outcome.skipped });
}
