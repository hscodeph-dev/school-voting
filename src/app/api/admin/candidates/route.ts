import {z} from 'zod';
import {NextRequest,NextResponse} from 'next/server';import {electionAdmin,originAllowed,signedUrls} from '@/lib/election-admin';import {candidateInput} from '@/lib/election-validation';
export async function GET(req:NextRequest){
  const ctx=await electionAdmin();
  if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});
  const sp=req.nextUrl.searchParams;
  const electionId=sp.get('electionId');
  const q=(sp.get('q')||'').replace(/[%,()*]/g,'').trim();
  const status=sp.get('status')||'';
  if(electionId&&!z.string().uuid().safeParse(electionId).success)return NextResponse.json({error:'Not found.'},{status:404});
  let query=ctx.db.from('candidates')
    .select('id,election_id,candidate_number,full_name,grade,section,party,slogan,biography,platform,achievements,approval_status,status_reason,photo_path,elections!inner(title,status,school_id)')
    .eq('elections.school_id',ctx.schoolId)
    .order('candidate_number');
  if(electionId)query=query.eq('election_id',electionId);
  if(q)query=query.or(`full_name.ilike.%${q}%,party.ilike.%${q}%`);
  if(['pending','approved','disqualified','archived'].includes(status))query=query.eq('approval_status',status);
  const {data,error}=await query;
  if(error)return NextResponse.json({error:'Unable to load candidates'},{status:503});
  type Row={id:string;election_id:string;candidate_number:number;full_name:string;grade:string;section:string;party:string;slogan:string;biography:string;platform:string;achievements:string[];approval_status:string;status_reason:string|null;photo_path:string|null;elections:{title:string;status:string}|null};
  const rows=(data??[]) as unknown as Row[];
  const ids=rows.map((r)=>r.id);
  const {data:links}=ids.length?await ctx.db.from('candidate_positions').select('candidate_id,position_id').in('candidate_id',ids):{data:[] as {candidate_id:string;position_id:string}[]};
  const posIds=[...new Set((links??[]).map((l)=>l.position_id))];
  const {data:posRows}=posIds.length?await ctx.db.from('election_positions').select('id,title').in('id',posIds):{data:[] as {id:string;title:string}[]};
  const titleOf=new Map((posRows??[]).map((p)=>[p.id,p.title]));
  const urls=await signedUrls(ctx.db,'candidate-photos',rows.map((r)=>r.photo_path));
  const candidates=rows.map(({elections,photo_path,...c})=>{
    const mine=(links??[]).filter((l)=>l.candidate_id===c.id);
    return {
      ...c,
      election_title:elections?.title??'',
      election_status:elections?.status??'',
      photo_url:photo_path?urls[photo_path]??null:null,
      position_ids:mine.map((l)=>l.position_id),
      positions:mine.map((l)=>titleOf.get(l.position_id)??'').filter(Boolean),
    };
  });
  return NextResponse.json({candidates});
}
export async function POST(req:NextRequest){if(!originAllowed(req))return NextResponse.json({error:'Request rejected'},{status:403});const ctx=await electionAdmin();if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});let body:unknown;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid JSON'},{status:400})}const parsed=candidateInput.safeParse(body);if(!parsed.success)return NextResponse.json({error:'Invalid candidate information'},{status:400});const {position_ids,...candidate}=parsed.data;const {data:election}=await ctx.db.from('elections').select('id').eq('id',candidate.election_id).eq('school_id',ctx.schoolId).eq('status','draft').maybeSingle();if(!election)return NextResponse.json({error:'Draft election not found'},{status:404});const unique=[...new Set(position_ids)];if(unique.length!==position_ids.length)return NextResponse.json({error:'Duplicate positions'},{status:400});const {data:positions}=await ctx.db.from('election_positions').select('id').eq('election_id',election.id).in('id',unique);if(positions?.length!==unique.length)return NextResponse.json({error:'Position does not belong to election'},{status:400});const {data:created,error}=await ctx.db.from('candidates').insert({...candidate,approval_status:'pending'}).select('id').single();if(error||!created)return NextResponse.json({error:'Unable to create candidate'},{status:409});const {error:linkError}=await ctx.db.from('candidate_positions').insert(unique.map(position_id=>({election_id:election.id,candidate_id:created.id,position_id})));if(linkError){await ctx.db.from('candidates').delete().eq('id',created.id);return NextResponse.json({error:'Candidate assignment failed; review required'},{status:409})}await ctx.db.from('audit_logs').insert({school_id:ctx.schoolId,actor_id:ctx.userId,action:'candidate.created',target_type:'candidate',target_id:created.id});return NextResponse.json({id:created.id},{status:201})}
