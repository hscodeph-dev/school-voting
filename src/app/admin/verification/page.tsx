import { redirect } from 'next/navigation';
import { activeRole } from '@/lib/auth-server';
import SuperAdminFrame from '@/components/admin/super-admin-frame';
import VerificationRequests from '@/components/admin/verification-requests';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let role = null;
  try { role = await activeRole('admin'); } catch { /* signed out */ }
  if (!role) redirect('/admin/login');
  return (
    <SuperAdminFrame name={role.profile.full_name}>
      <VerificationRequests />
    </SuperAdminFrame>
  );
}
