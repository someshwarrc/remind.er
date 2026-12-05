import { requireUser } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { getList } from '@/features/lists/repo';
import { templateCsv, templateFileName } from '@/features/upload/csv';

export async function GET(_req: Request, ctx: RouteContext<'/api/lists/[listId]/template'>) {
  const userId = await requireUser();
  const list = await getList(getDb(), userId, (await ctx.params).listId);
  if (!list) return new Response('Not found', { status: 404 });
  return new Response(templateCsv(list), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${templateFileName(list.name)}"`,
    },
  });
}
