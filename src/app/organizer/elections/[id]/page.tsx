import { redirect } from 'next/navigation';
import Link from 'next/link';
import { currentActor } from '@/lib/election-admin';
import StaffShell from '@/components/admin/staff-shell';
import ElectionDetail from '@/app/admin/elections/[id]/election-detail';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  let actor = null;
  try { actor = await currentActor(); } catch { /* signed out */ }
  if (!actor) redirect('/admin/login');
  const { id } = await params;
  return (
    <StaffShell title="Election details" role={actor.kind === 'admin' ? 'Super Admin' : 'Organizer'}>
      <p><Link href="/organizer/elections" style={{ color: '#0866f5' }}>← My elections</Link></p>
      {/* Lifecycle, eligibility and edit controls appear only when the server reports the permission. */}
      <ElectionDetail id={id} base="/organizer/elections" />
    </StaffShell>
  );
}
