import { redirect } from 'next/navigation';
import { activeRole } from '@/lib/auth-server';
import SuperAdminFrame from '@/components/admin/super-admin-frame';
import ElectionDetail from './election-detail';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  let role = null;
  try { role = await activeRole('admin'); } catch { /* signed out */ }
  if (!role) redirect('/admin/login');
  const { id } = await params;
  return (
    <SuperAdminFrame name={role.profile.full_name}>
      <ElectionDetail id={id} />
    </SuperAdminFrame>
  );
}
