import {NextRequest,NextResponse} from 'next/server';
import {sessionDb} from '@/lib/auth-server';import {checkOrigin,errorJson} from '@/lib/auth-security';
export async function POST(req:NextRequest){if(!checkOrigin(req))return errorJson('Request rejected',403);try{const db=await sessionDb();await db.auth.signOut();return NextResponse.json({ok:true})}catch{return errorJson('Logout unavailable',503)}}
