import {NextRequest,NextResponse} from 'next/server';import {z} from 'zod';import {studentAdmin} from '@/lib/student-admin';
const schema=z.object({studentId:z.string().uuid(),electionId:z.string().uuid(),eligible:z.boolean()});
export async function POST(req:NextRequest){if(!req.headers.get('origin')||req.headers.get('origin')!==req.nextUrl.origin)return NextResponse.json({error:'Request rejected'},{status:403});const ctx=await studentAdmin();if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});let raw:unknown;try{raw=await req.json()}catch{return NextResponse.json({error:'Invalid request'},{status:400})}const parsed=schema.safeParse(raw);if(!parsed.success)return NextResponse.json({error:'Invalid request'},{status:400});const {studentId,electionId,eligible}=parsed.data;const {data:student}=await ctx.db.from('students').select('enrollment_status').eq('id',studentId).eq('school_id',ctx.schoolId).maybeSingle();const {data:election}=await ctx.db.from('elections').select('status').eq('id',electionId).eq('school_id',ctx.schoolId).maybeSingle();if(!student||!election||!['draft','scheduled'].includes(election.status)||eligible&&student.enrollment_status!=='active')return NextResponse.json({error:'Student or editable election not found'},{status:404});const {data:old}=await ctx.db.from('election_eligibility').select('consumed').eq('student_id',studentId).eq('election_id',electionId).maybeSingle();if(old?.consumed)return NextResponse.json({error:'Voting eligibility already consumed'},{status:409});const {error}=await ctx.db.from('election_eligibility').upsert({school_id:ctx.schoolId,student_id:studentId,election_id:electionId,eligible},{onConflict:'election_id,student_id'});if(error)return NextResponse.json({error:'Unable to update eligibility'},{status:409});await ctx.db.from('audit_logs').insert({school_id:ctx.schoolId,actor_id:ctx.userId,action:eligible?'eligibility.student_allowed':'eligibility.student_removed',target_type:'election',target_id:electionId,metadata:{student_id:studentId}});return NextResponse.json({ok:true})}

/** ?options=1 lists the grades, sections and departments of active students. Otherwise searches students and shows whether each may vote in ?electionId. */
export async function GET(req: NextRequest) {
  const ctx = await studentAdmin();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  const sp = req.nextUrl.searchParams;

  if (sp.get('options') === '1') {
    const sets = { grade: new Set<string>(), section: new Set<string>(), department: new Set<string>() };
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await ctx.db.from('students').select('grade,section,department')
        .eq('school_id', ctx.schoolId).eq('enrollment_status', 'active').order('id').range(from, from + 999);
      if (error) return json({ error: 'Unable to load student groups' }, 503);
      for (const row of data ?? []) {
        for (const key of ['grade', 'section', 'department'] as const) if (row[key]?.trim()) sets[key].add(row[key].trim());
      }
      if ((data ?? []).length < 1000) break;
    }
    const sorted = (set: Set<string>) => [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return json({ grade: sorted(sets.grade), section: sorted(sets.section), department: sorted(sets.department) });
  }

  const electionId = z.string().uuid().safeParse(sp.get('electionId'));
  if (!electionId.success) return json({ error: 'Invalid request' }, 400);
  // Characters that have a meaning inside a PostgREST filter are removed from the search text.
  const q = (sp.get('q') ?? '').replace(/[,()%*\\"]/g, '').trim().slice(0, 80);
  if (q.length < 2) return json({ students: [] });
  const found = await ctx.db.from('students').select('id,student_id,full_name,grade,section,enrollment_status')
    .eq('school_id', ctx.schoolId).or(`full_name.ilike.%${q}%,student_id.ilike.%${q}%`).order('full_name').limit(20);
  if (found.error) return json({ error: 'Unable to search students' }, 503);
  const ids = (found.data ?? []).map((s) => s.id);
  const rows = ids.length
    ? await ctx.db.from('election_eligibility').select('student_id,eligible')
      .eq('school_id', ctx.schoolId).eq('election_id', electionId.data).in('student_id', ids)
    : { data: [], error: null };
  if (rows.error) return json({ error: 'Unable to check eligibility' }, 503);
  const eligible = new Set((rows.data ?? []).filter((r) => r.eligible).map((r) => r.student_id));
  return json({ students: (found.data ?? []).map((s) => ({ ...s, eligible: eligible.has(s.id) })) });
}
