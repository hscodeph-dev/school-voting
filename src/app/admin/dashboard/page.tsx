import {redirect} from 'next/navigation';
import {activeRole} from '@/lib/auth-server';
import AdminDashboard from '@/components/dashboard/admin-dashboard';
export const dynamic='force-dynamic';
export default async function Page(){let role=null;try{role=await activeRole('admin')}catch{}if(!role)redirect('/admin/login');return <AdminDashboard name={role.profile.full_name}/>}
