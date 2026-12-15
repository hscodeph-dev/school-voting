import { redirect } from 'next/navigation';
import Link from 'next/link';
import { studentAdmin } from '@/lib/student-admin';
import AdminShell from '@/components/admin/admin-shell';
import ProvisionPanel from './provision-panel';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let ctx = null;
  try { ctx = await studentAdmin(); } catch { /* treated as signed out */ }
  if (!ctx) redirect('/admin/login');
  const [{ count: active }, { count: done }] = await Promise.all([
    ctx.db.from('students').select('id', { count: 'exact', head: true }).eq('school_id', ctx.schoolId).eq('enrollment_status', 'active'),
    ctx.db.from('student_identities').select('student_id', { count: 'exact', head: true }).eq('school_id', ctx.schoolId),
  ]);
  return (
    <AdminShell
      title="Provision verification identities"
      crumb={<Link href="/admin/students">← Back to Student Management</Link>}
      description={
        <>
          Students cannot create accounts. This step creates a secure login identity for each <strong>active</strong> student,
          linked to their registered school email, so they can receive email codes when voting opens.
        </>
      }
    >
      <ProvisionPanel initial={{ activeStudents: active ?? 0, provisioned: done ?? 0 }} />
    </AdminShell>
  );
}
