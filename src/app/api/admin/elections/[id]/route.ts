import {NextRequest,NextResponse} from 'next/server';import {z} from 'zod';import {electionAdmin,originAllowed,can,signedUrls,rpcError} from '@/lib/election-admin';
const input=z.object({title:z.string().trim().min(3).max(160).optional(),description:z.string().max(3000).optional(),category:z.enum(['student_council','classroom','grade_level','club','organization','custom']).optional(),school_year:z.string().max(40).optional(),starts_at:z.string().datetime({offset:true}).optional(),ends_at:z.string().datetime({offset:true}).optional(),results_visibility:z.enum(['hidden','delayed','public','final_only']).optional(),voting_rules:z.record(z.string(),z.boolean()).optional()}).strict();
export async function GET(req:NextRequest,context:{params:Promise<{id:string}>}){
  const ctx=await electionAdmin();
  if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});
  const {id}=await context.params;
  if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Not found.'},{status:404});
  const actor={schoolId:ctx.schoolId,userId:ctx.userId,db:ctx.db,kind:'admin' as const};
  if(!(await can(actor,id,'view')))return NextResponse.json({error:'Not found.'},{status:404});
  const {data:e}=await ctx.db.from('elections')
    .select('id,title,description,category,school_year,status,starts_at,ends_at,results_visibility,eligibility_rule,banner_path,voting_rules')
    .eq('id',id).eq('school_id',ctx.schoolId).maybeSingle();
  if(!e)return NextResponse.json({error:'Not found.'},{status:404});
  const [stats,problems,lifecycle,edit,candidates,students,eligibility]=await Promise.all([
    ctx.db.rpc('election_stats',{p_actor:ctx.userId,p_election:id}),
    ctx.db.rpc('publish_problems',{p_election:id}),
    can(actor,id,'lifecycle'),can(actor,id,'edit'),can(actor,id,'candidates'),can(actor,id,'students'),can(actor,id,'eligibility'),
  ]);
  if(stats.error)return NextResponse.json({error:'Unable to load election'},{status:503});
  const urls=await signedUrls(ctx.db,'election-banners',[e.banner_path]);
  const {banner_path,...rest}=e;
  return NextResponse.json({
    election:{...rest,banner_url:banner_path?urls[banner_path]??null:null},
    stats:stats.data,
    problems:Array.isArray(problems.data)?problems.data:[],
    permissions:{lifecycle,edit,candidates,students,eligibility},
  });
}
export async function PATCH(req:NextRequest,context:{params:Promise<{id:string}>}){
  if(!originAllowed(req))return NextResponse.json({error:'Request rejected'},{status:403});
  const ctx=await electionAdmin();
  if(!ctx)return NextResponse.json({error:'Unauthorized'},{status:401});
  const {id}=await context.params;
  if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Invalid election'},{status:400});
  let body:unknown;
  try{body=await req.json()}catch{return NextResponse.json({error:'Invalid JSON'},{status:400})}
  const parsed=input.safeParse(body);
  if(!parsed.success||!Object.keys(parsed.data).length)return NextResponse.json({error:'Please check the election details.'},{status:400});
  const {error}=await ctx.db.rpc('update_election',{p_actor:ctx.userId,p_election:id,p_data:parsed.data});
  if(error)return rpcError(error);
  return NextResponse.json({ok:true});
}
