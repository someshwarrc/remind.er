import { requireOwner } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return children;
}
