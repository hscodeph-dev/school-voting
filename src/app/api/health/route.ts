import {NextResponse} from "next/server";
export function GET(){return NextResponse.json({status:"ok",application:"School Voting",phase:2,productionReady:false},{headers:{"Cache-Control":"no-store"}})}
