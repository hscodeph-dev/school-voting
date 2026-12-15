import { redirect } from 'next/navigation';
import { activeRole } from '@/lib/auth-server';
import AdminShell from '@/components/admin/admin-shell';
import StudentManager from './student-manager';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let role = null;
  try { role = await activeRole('admin'); } catch { /* signed out */ }
  if (!role) redirect('/admin/login');
  return (
    <AdminShell
      title="Student Management"
      name={role.profile.full_name}
      description="Authorized administrators only. Use fictional test records until security review is complete."
    >
      <StudentManager />
    </AdminShell>
  );
}
