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

export async function activeRole(portal: Portal) {
  const db = await sessionDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const table = portal === 'admin' ? 'admin_users' : 'organizer_users';
  const { data } = await db
    .from(table)
    .select('id,school_id,full_name,active')
    .eq('id', user.id)
    .eq('active', true)
    .maybeSingle();
  return data ? { user, profile: data } : null;
}