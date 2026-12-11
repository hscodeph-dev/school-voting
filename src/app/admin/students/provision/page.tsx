import { redirect } from 'next/navigation';
import Link from 'next/link';
import { studentAdmin } from '@/lib/student-admin';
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
    <main style={{ fontFamily: 'Arial, sans-serif', maxWidth: 720, margin: '40px auto', padding: 24, color: '#08265f' }}>
      <p><Link href="/admin/students">← Back to Student Management</Link></p>
      <h1>Provision student verification identities</h1>
      <p>
        Students cannot create accounts. This step creates a secure login identity for each <strong>active</strong> student,
        linked to their registered school email, so they can receive email codes when voting opens.
      </p>
      <ProvisionPanel initial={{ activeStudents: active ?? 0, provisioned: done ?? 0 }} />
    </main>
  );
}
