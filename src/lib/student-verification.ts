import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';

/* ---------- policy constants (enforced server-side) ---------- */
export const OTP_TTL_SECONDS = 300; // OTP + challenge lifetime: 5 minutes
export const CHALLENGE_COOKIE_TTL_SECONDS = 1800; // browser may resend for 30 minutes
export const SESSION_TTL_SECONDS = 900; // verified session: 15 minutes
export const MAX_REQUESTS_PER_HOUR = 3; // OTP emails per student per hour
export const RESEND_COOLDOWN_SECONDS = 60;
export const MIN_RESPONSE_MS = 900; // floor on response time (anti-enumeration timing)

const PROD = process.env.NODE_ENV === 'production';
const PREFIX = PROD ? '__Host-' : ''; // __Host- needs Secure + Path=/ and is only used on HTTPS
export const CHALLENGE_COOKIE = `${PREFIX}sv_challenge`;
export const SESSION_COOKIE = `${PREFIX}sv_session`;

/* ---------- secrets and hashing ---------- */
function secret(): string {
  const s = process.env.LOGIN_RATE_LIMIT_SECRET;
  if (!s || s.length < 32) throw new Error('LOGIN_RATE_LIMIT_SECRET must be 32+ characters');
  return s;
}
/** Keyed hash with domain separation. Used for tokens, IPs and identifier buckets. */
export function hmac(purpose: string, value: string): string {
  return createHmac('sha256', secret()).update(`${purpose}\u0000${value}`).digest('hex');
}
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}
export const isUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const normalizeStudentId = (v: string) => v.normalize('NFKC').trim().toLowerCase();

/* ---------- Supabase clients ---------- */
export function serviceDb(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing server Supabase configuration');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
/** Stateless anon client: never touches cookies, so a student can never get an admin-style session. */
function authClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Missing public Supabase configuration');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/* ---------- request helpers ---------- */
export function clientIp(req: NextRequest): string {
  const raw =
    req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || '';
  return raw.split(',')[0]?.trim().slice(0, 64) || 'unknown';
}
/** Returns true when the call is allowed. Fails CLOSED if the limiter cannot be reached. */
export async function allow(
  db: SupabaseClient, key: string, max: number, windowSeconds: number, cooldownSeconds = 0,
): Promise<boolean> {
  const { data, error } = await db.rpc('hit_rate_limit', {
    p_key: key, p_max: max, p_window_seconds: windowSeconds, p_cooldown_seconds: cooldownSeconds,
  });
  return !error && data === true;
}
export async function padResponse(startedAt: number): Promise<void> {
  const wait = MIN_RESPONSE_MS - (Date.now() - startedAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

/* ---------- cookies (HTTP-only, SameSite=Strict, Secure in production) ---------- */
const baseCookie = { httpOnly: true, secure: PROD, sameSite: 'strict' as const, path: '/' };
export async function setCookie(name: string, value: string, maxAge: number) {
  (await cookies()).set(name, value, { ...baseCookie, maxAge });
}
export async function clearCookie(name: string) {
  (await cookies()).set(name, '', { ...baseCookie, maxAge: 0 });
}
export async function readCookie(name: string) {
  return (await cookies()).get(name)?.value;
}

/* ---------- signed challenge cookie (same shape for real and unknown students) ---------- */
export type Challenge = { b: string; n: string; e: string; x: number };
function sign(body: string) {
  return createHmac('sha256', secret()).update(`challenge\u0000${body}`).digest('base64url');
}
export function packChallenge(c: Challenge): string {
  const body = Buffer.from(JSON.stringify(c)).toString('base64url');
  return `${body}.${sign(body)}`;
}
export function unpackChallenge(raw: string | undefined): Challenge | null {
  if (!raw || raw.length > 600) return null;
  const [body, sig, extra] = raw.split('.');
  if (!body || !sig || extra !== undefined) return null;
  const a = Buffer.from(sig), b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Challenge;
    if (typeof c.b !== 'string' || typeof c.n !== 'string' || !isUuid(c.e) || typeof c.x !== 'number') return null;
    return c.x > Date.now() ? c : null;
  } catch {
    return null;
  }
}
export const newChallenge = (bucket: string, electionId: string): Challenge => ({
  b: bucket, n: newToken(), e: electionId, x: Date.now() + CHALLENGE_COOKIE_TTL_SECONDS * 1000,
});

/* ---------- Supabase Auth Email OTP ---------- */
/** Sends a 6-digit code. shouldCreateUser:false means this can NEVER create an account. */
export async function sendOtp(email: string): Promise<boolean> {
  const { error } = await authClient().auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  return !error;
}
/** Verifies a code with Supabase Auth, then discards the Auth session immediately. */
export async function checkOtp(email: string, token: string): Promise<string | null> {
  const client = authClient();
  const { data, error } = await client.auth.verifyOtp({ email, token, type: 'email' });
  if (error || !data.user) return null;
  await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
  return data.user.id;
}

/* ---------- verified session ---------- */
export type StudentSession = {
  id: string; studentId: string; schoolId: string; electionId: string; confirmed: boolean; digest: string;
};
export async function currentStudentSession(db: SupabaseClient): Promise<StudentSession | null> {
  const raw = await readCookie(SESSION_COOKIE);
  if (!raw || raw.length > 100) return null;
  const digest = hmac('session', raw);
  const { data } = await db
    .from('student_verification_sessions')
    .select('id,student_id,school_id,election_id,identity_confirmed_at,revoked_at,expires_at')
    .eq('token_hash', digest)
    .maybeSingle();
  if (!data || data.revoked_at || new Date(data.expires_at).getTime() <= Date.now()) return null;
  return {
    id: data.id, studentId: data.student_id, schoolId: data.school_id, electionId: data.election_id,
    confirmed: !!data.identity_confirmed_at, digest,
  };
}
/** Re-checks every eligibility rule at read time and returns the profile to show. */
export async function eligibleProfile(db: SupabaseClient, s: StudentSession) {
  const { data: cand } = await db.rpc('otp_candidate', { p_election: s.electionId, p_student: s.studentId });
  if (!Array.isArray(cand) || cand.length !== 1) return null;
  const { data: st } = await db
    .from('students').select('student_id,full_name,grade,section')
    .eq('id', s.studentId).eq('school_id', s.schoolId).maybeSingle();
  if (!st) return null;
  return { studentCode: st.student_id as string, fullName: st.full_name as string,
           grade: (st.grade ?? '') as string, section: (st.section ?? '') as string };
}
export async function issueSession(db: SupabaseClient, studentId: string, electionId: string): Promise<boolean> {
  const token = newToken();
  const { error } = await db.rpc('issue_student_session', {
    p_student: studentId, p_election: electionId, p_digest: hmac('session', token), p_ttl_seconds: SESSION_TTL_SECONDS,
  });
  if (error) return false;
  await setCookie(SESSION_COOKIE, token, SESSION_TTL_SECONDS);
  return true;
}

/* ---------- audit (no OTP, no email, no raw IP ever recorded) ---------- */
export async function audit(
  db: SupabaseClient, schoolId: string | null, action: string, studentId: string | null,
  metadata: Record<string, unknown> = {},
) {
  try {
    await db.from('audit_logs').insert({
      school_id: schoolId, actor_id: null, action, target_type: 'student', target_id: studentId, metadata,
    });
  } catch { /* auditing must never break the flow */ }
}
export async function securityEvent(
  db: SupabaseClient, schoolId: string | null, eventType: string, severity: 'info' | 'warning' | 'critical',
  details: Record<string, unknown> = {},
) {
  try {
    await db.from('security_events').insert({ school_id: schoolId, event_type: eventType, severity, details });
  } catch { /* best effort */ }
}

/** "juandelacruz@school.edu.ph" -> "ju•••z@school.edu.ph": enough to pick the right inbox, not the full address. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '';
  const name = email.slice(0, at);
  const start = name.slice(0, name.length > 3 ? 2 : 1);
  return `${start}•••${name.length > 3 ? name.slice(-1) : ''}${email.slice(at)}`;
}

/** Masked address for the code behind this challenge. Empty when no code was created for it. */
export async function challengeEmail(db: SupabaseClient, c: Challenge): Promise<string> {
  const { data: row } = await db.from('verification_challenges').select('student_id')
    .eq('challenge_digest', hmac('challenge', c.n)).maybeSingle();
  if (!row) return '';
  const { data: student } = await db.from('students').select('school_email').eq('id', row.student_id).maybeSingle();
  return student ? maskEmail(student.school_email as string) : '';
}
