import 'server-only';
import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { activeRole } from '@/lib/auth-server';

export async function electionAdmin(){const role=await activeRole('admin');if(!role)return null;const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw Error('Missing server Supabase config');return {schoolId:role.profile.school_id,userId:role.user.id,db:createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}}
export function originAllowed(req:Request){const origin=req.headers.get('origin');try{return !!origin&&new URL(origin).origin===new URL(req.url).origin}catch{return false}}

/* ---------------------------------------------------------------------------
 * Below: shared helpers for the richer admin + organizer API routes
 * (candidates/positions/eligibility/status/organizers/uploads).
 * The database is the real source of truth for every permission check
 * (see can_manage_election / staff_scope in the phase 8 migrations) — these
 * helpers just get a caller to the database and translate its responses.
 * ------------------------------------------------------------------------ */

export type Actor = {
  schoolId: string; userId: string; db: SupabaseClient; kind: 'admin' | 'organizer';
  /** An organizer who has not yet replaced their temporary password. Blocked by guard() until they do. */
  mustChangePassword?: boolean;
};

function serviceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error('Missing server Supabase config');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Resolves the signed-in staff member, admin or organizer, for API routes and server components. */
export async function currentActor(): Promise<Actor | null> {
  const admin = await activeRole('admin');
  if (admin) return { schoolId: admin.profile.school_id, userId: admin.user.id, db: serviceClient(), kind: 'admin' };
  const organizer = await activeRole('organizer');
  if (organizer) {
    return {
      schoolId: organizer.profile.school_id, userId: organizer.user.id, db: serviceClient(), kind: 'organizer',
      mustChangePassword: organizer.profile.must_change_password,
    };
  }
  return null;
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function ok<T extends object | undefined = undefined>(data?: T, status = 200) {
  return NextResponse.json(data ?? { ok: true }, { status });
}

/** Turns a Postgres `raise exception 'ERR:code'` from one of the SECURITY DEFINER functions into a friendly response. */
export function rpcError(error: { message?: string; details?: string } | null | undefined) {
  const raw = (error?.message ?? '').trim();
  const code = raw.startsWith('ERR:') ? raw.slice(4) : raw;
  if (code === 'forbidden') return fail('You do not have permission to do this.', 403);
  if (code === 'not_found') return fail('Not found.', 404);
  if (code === 'election_locked') return fail('This election is no longer editable at its current status.', 409);
  if (code === 'invalid_transition') return fail('That status change is not allowed.', 409);
  if (code === 'has_ballots') return fail('This cannot change once voting has started.', 409);
  if (code === 'reason_required') return fail('A reason of at least 3 characters is required.', 400);
  if (!code) return fail('Something went wrong.', 500);
  return fail(code.replace(/_/g, ' '), 409);
}

type GuardOpts = { write?: boolean; adminOnly?: boolean; upload?: boolean };

/** Authenticates the caller for an API route and optionally enforces CSRF / admin-only checks. */
export async function guard(req: Request, opts: GuardOpts = {}): Promise<Actor | NextResponse> {
  if (opts.write && !originAllowed(req)) return fail('Request rejected', 403);
  const actor = await currentActor();
  if (!actor) return fail('Unauthorized', 401);
  // Server-side gate: a signed-in organizer on a temporary password gets nothing until they choose their own.
  if (actor.mustChangePassword) {
    return NextResponse.json(
      { error: 'Please set a new password before continuing.', code: 'password_change_required' },
      { status: 403 },
    );
  }
  if (opts.adminOnly && actor.kind !== 'admin') return fail('You do not have permission to do this.', 403);
  return actor;
}

/** Action-level permission check, delegated to the database (public.can_manage_election). */
export async function can(actor: Actor, electionId: string, action: string): Promise<boolean> {
  const { data, error } = await actor.db.rpc('can_manage_election', { p_actor: actor.userId, p_election: electionId, p_action: action });
  return !error && data === true;
}

/** Short-lived signed URLs for private storage paths, keyed by path. Null/empty paths are skipped. */
export async function signedUrls(db: SupabaseClient, bucket: string, paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const clean = [...new Set(paths.filter((p): p is string => !!p))];
  if (clean.length === 0) return {};
  const { data } = await db.storage.from(bucket).createSignedUrls(clean, 3600);
  const map: Record<string, string> = {};
  (data ?? []).forEach((d) => { if (d?.signedUrl && d.path) map[d.path] = d.signedUrl; });
  return map;
}
