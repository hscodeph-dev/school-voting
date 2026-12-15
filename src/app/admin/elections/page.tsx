import { redirect } from 'next/navigation';
import { activeRole } from '@/lib/auth-server';
import AdminShell from '@/components/admin/admin-shell';
import ElectionManager from './election-manager';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let role = null;
  try { role = await activeRole('admin'); } catch { /* signed out */ }
  if (!role) redirect('/admin/login');
  return (
    <AdminShell
      title="Elections"
      name={role.profile.full_name}
      description="Create draft elections, then open one to manage its positions and candidates."
    >
      <ElectionManager />
    </AdminShell>
  );
}
