import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

type CookieToSet = { name: string; value: string; options?: CookieOptions };

export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error('Missing server Supabase configuration');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function sessionDb() {
  const jar = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw Error('Missing public Supabase configuration');
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items: CookieToSet[]) => {
        try {
          items.forEach(({ name, value, options }) =>
            jar.set(name, value, options)
          );
        } catch {
          /* Read-only server component context */
        }
      },
    },
  });
}

export type Portal = 'admin' | 'organizer';

export type RoleProfile = {
  id: string;
  school_id: string;
  full_name: string;
  username: string;
  active: boolean;
  /** True for an organizer who still has the temporary password a Super Admin gave them. */
  must_change_password: boolean;
};

export async function activeRole(portal: Portal): Promise<{ user: { id: string }; profile: RoleProfile } | null> {
  const db = await sessionDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;

  if (portal === 'admin') {
    const { data } = await db
      .from('admin_users')
      .select('id,school_id,full_name,username,active')
      .eq('id', user.id)
      .eq('active', true)
      .maybeSingle();
    return data ? { user, profile: { ...data, must_change_password: false } } : null;
  }

  const full = await db
    .from('organizer_users')
    .select('id,school_id,full_name,username,active,must_change_password')
    .eq('id', user.id)
    .eq('active', true)
    .maybeSingle();
  if (!full.error) {
    return full.data ? { user, profile: { ...full.data, must_change_password: full.data.must_change_password === true } } : null;
  }
  // Only the "column does not exist" error (migration 202612220001 not applied yet) is tolerated, so sign-in keeps
  // working during a deploy. Any other database error fails CLOSED: no role, no access.
  if (full.error.code !== '42703') return null;
  const legacy = await db
    .from('organizer_users')
    .select('id,school_id,full_name,username,active')
    .eq('id', user.id)
    .eq('active', true)
    .maybeSingle();
  return legacy.data ? { user, profile: { ...legacy.data, must_change_password: false } } : null;
}
