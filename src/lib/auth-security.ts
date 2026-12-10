import 'server-only';
import {createHmac} from 'node:crypto';
import type {NextRequest} from 'next/server';
export function checkOrigin(req:NextRequest){try{const origin=req.headers.get('origin');return !!origin&&new URL(origin).origin===req.nextUrl.origin}catch{return false}}
export function fingerprint(req:NextRequest,portal:string,username:string){const key=process.env.LOGIN_RATE_LIMIT_SECRET;if(!key||key.length<32)throw Error('LOGIN_RATE_LIMIT_SECRET must be 32+ characters');const ip=req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()||'unknown';return createHmac('sha256',key).update(`${portal}|${username}|${ip}`).digest('hex')}
export function errorJson(message:string,status:number){return Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}})}
