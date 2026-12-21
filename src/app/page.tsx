import PublicSite from "@/components/public/public-site";
import {getMobileData} from "@/lib/public-mobile-data";
export const revalidate = 30;
export default async function Page(){return <PublicSite page="home" data={await getMobileData(['elections','candidates','announcements','turnout'])}/>}
