import {NextResponse} from 'next/server';
// Fail closed until an independently reviewed unlinkable ballot authorization and
// atomic submission protocol is implemented and tested.
export async function POST(){return NextResponse.json({error:'Voting unavailable pending security and anonymity review.'},{status:503,headers:{'Cache-Control':'no-store'}})}
