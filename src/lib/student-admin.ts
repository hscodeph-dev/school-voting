import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {activeRole} from '@/lib/auth-server';
export async function studentAdmin(){const role=await activeRole('admin');if(!role)return null;const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw Error('Supabase server configuration missing');return {schoolId:role.profile.school_id,userId:role.user.id,db:createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}}
