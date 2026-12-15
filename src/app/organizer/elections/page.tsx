import { redirect } from 'next/navigation';
import { currentActor } from '@/lib/election-admin';
import StaffShell from '@/components/admin/staff-shell';
import ElectionList from '@/app/admin/elections/election-list';
export const dynamic = 'force-dynamic';
export default async function Page() {
  let actor = null;
  try { actor = await currentActor(); } catch { /* signed out */ }
  if (!actor) redirect('/admin/login');
  // The API returns only elections this person is assigned to (admins: whole school).
  return <StaffShell title="My elections" role={actor.kind === 'admin' ? 'Super Admin' : 'Organizer'}><ElectionList base="/organizer/elections" /></StaffShell>;
}
