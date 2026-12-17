import {NextResponse} from 'next/server';
// Fail closed until an independently reviewed aggregate publisher is implemented.
export async function GET(){return NextResponse.json({status:'unavailable',results:[],message:'Verified election results have not been published.'},{status:503,headers:{'Cache-Control':'no-store'}})}
