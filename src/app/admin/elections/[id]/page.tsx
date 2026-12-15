import { redirect } from 'next/navigation';
import Link from 'next/link';
import { activeRole } from '@/lib/auth-server';
import AdminShell from '@/components/admin/admin-shell';
import ElectionDetail from './election-detail';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  let role = null;
  try { role = await activeRole('admin'); } catch { /* signed out */ }
  if (!role) redirect('/admin/login');
  const { id } = await params;
  return (
    <AdminShell
      title="Election details"
      name={role.profile.full_name}
      crumb={<Link href="/admin/elections">← All elections</Link>}
    >
      <ElectionDetail id={id} />
    </AdminShell>
  );
}
