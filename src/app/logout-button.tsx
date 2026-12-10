'use client';
export default function LogoutButton(){return <button type="button" onClick={async()=>{const r=await fetch('/api/auth/logout',{method:'POST'});if(r.ok)window.location.assign('/')}}>Log out</button>}
