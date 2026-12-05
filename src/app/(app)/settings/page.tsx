import { auth, requireAdmin } from '@/lib/auth';
import PeopleView from '@/features/users/components/PeopleView';
import { type Admin, listPeople } from '@/features/users/people';

export default async function SettingsPage() {
  const selfId = await requireAdmin();
  const people = await listPeople(auth.admin as Admin);
  return <PeopleView selfId={selfId} people={people} />;
}
