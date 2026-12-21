import type { ReactNode } from 'react';
import { activeRole } from '@/lib/auth-server';
import ForcePasswordChange from '@/components/auth/force-password-change';

export const dynamic = 'force-dynamic';

/**
 * Gate for every organizer page. An organizer who still has the temporary password a Super Admin gave them sees
 * only the "set your new password" window. The page content is NOT rendered (no data reaches the browser), and
 * the API routes refuse the same account until the password is changed (guard() in src/lib/election-admin.ts).
 */
export default async function OrganizerLayout({ children }: { children: ReactNode }) {
  let role = null;
  try { role = await activeRole('organizer'); } catch { /* signed out, or not configured: the page handles that */ }
  if (role?.profile.must_change_password) {
    return <ForcePasswordChange fullName={role.profile.full_name} username={role.profile.username} />;
  }
  return <>{children}</>;
}
