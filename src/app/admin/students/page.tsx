import {redirect} from 'next/navigation';import {activeRole} from '@/lib/auth-server';import StudentManager from './student-manager';
export const dynamic='force-dynamic';export default async function Page(){let role=null;try{role=await activeRole('admin')}catch{}if(!role)redirect('/admin/login');return <StudentManager/>}
