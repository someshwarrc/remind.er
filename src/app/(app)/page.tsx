import { requireOwner } from '@/lib/auth';

// Placeholder until the Home screen lands.
export default async function HomePage() {
  await requireOwner();
  return <main>Remind.er</main>;
}
