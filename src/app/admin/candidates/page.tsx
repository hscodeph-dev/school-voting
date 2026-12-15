import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/admin-shell';
import { activeRole } from '@/lib/auth-server';
import CandidateList from './candidate-list';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let role = null;
  try { role = await activeRole('admin'); } catch { /* signed out */ }
  if (!role) redirect('/admin/login');
  return (
    <AdminShell title="Candidates" name={role.profile.full_name}>
      <CandidateList />
    </AdminShell>
  );
}
