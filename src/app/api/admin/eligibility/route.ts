import {NextRequest,NextResponse} from 'next/server';import {z} from 'zod';import {studentAdmin} from '@/lib/student-admin';
const schema=z.object({studentId:z.string().uuid(),electionId:z.string().uuid(),eligible:z.boolean()});
export async function POST(req:NextRequest){if(!req.headers.get('origin')||req.headers.get('origin')!==req.nextUrl.origin)return NextResponse.json({error:'Request rejected'},{status:403});const ctx=await studentAdmin();if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});let raw:unknown;try{raw=await req.json()}catch{return NextResponse.json({error:'Invalid request'},{status:400})}const parsed=schema.safeParse(raw);if(!parsed.success)return NextResponse.json({error:'Invalid request'},{status:400});const {studentId,electionId,eligible}=parsed.data;const {data:student}=await ctx.db.from('students').select('enrollment_status').eq('id',studentId).eq('school_id',ctx.schoolId).maybeSingle();const {data:election}=await ctx.db.from('elections').select('status').eq('id',electionId).eq('school_id',ctx.schoolId).maybeSingle();if(!student||!election||!['draft','scheduled','ongoing','paused'].includes(election.status)||eligible&&student.enrollment_status!=='active')return NextResponse.json({error:'Student or editable election not found'},{status:404});if(!eligible&&!['draft','scheduled'].includes(election.status))return NextResponse.json({error:'Students cannot be removed once voting has started'},{status:409});const {data:old}=await ctx.db.from('election_eligibility').select('consumed').eq('student_id',studentId).eq('election_id',electionId).maybeSingle();if(old?.consumed)return NextResponse.json({error:'Voting eligibility already consumed'},{status:409});const {error}=await ctx.db.from('election_eligibility').upsert({school_id:ctx.schoolId,student_id:studentId,election_id:electionId,eligible},{onConflict:'election_id,student_id'});if(error)return NextResponse.json({error:'Unable to update eligibility'},{status:409});await ctx.db.from('audit_logs').insert({school_id:ctx.schoolId,actor_id:ctx.userId,action:'eligibility.student_changed',target_type:'election',target_id:electionId,metadata:{studentId,eligible}});return NextResponse.json({ok:true})}

export async function GET(req:NextRequest){
  const ctx=await studentAdmin();if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});
  const sp=req.nextUrl.searchParams;const electionId=sp.get('electionId')||'';
  const q=(sp.get('q')||'').replace(/[^a-zA-Z0-9 -]/g,'').slice(0,60);const page=Math.max(1,Math.min(1000,Number(sp.get('page'))||1));
  const {data:election}=await ctx.db.from('elections').select('id').eq('id',electionId).eq('school_id',ctx.schoolId).maybeSingle();
  if(!election)return NextResponse.json({error:'Election not found'},{status:404});
  let query=ctx.db.from('students').select('id,student_id,full_name,grade,section,department,school_email,enrollment_status',{count:'exact'}).eq('school_id',ctx.schoolId).order('student_id').range((page-1)*25,page*25-1);
  if(q)query=query.or(`student_id.ilike.%${q}%,full_name.ilike.%${q}%`);
  const {data:students,count,error}=await query;
  if(error)return NextResponse.json({error:'Unable to load students'},{status:503});
  const {data:rows,error:e2}=await ctx.db.from('election_eligibility').select('student_id,eligible,consumed').eq('election_id',electionId).in('student_id',(students??[]).map(s=>s.id));
  if(e2)return NextResponse.json({error:'Unable to load eligibility'},{status:503});
  const map=new Map((rows??[]).map(r=>[r.student_id,r]));
  return NextResponse.json({count,students:(students??[]).map(s=>({...s,eligible:map.get(s.id)?.eligible??false,locked:map.get(s.id)?.consumed??false}))},{headers:{'Cache-Control':'no-store'}});
}
