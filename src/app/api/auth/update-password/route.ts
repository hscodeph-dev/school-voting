import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sessionDb } from '@/lib/auth-server';
import { checkOrigin, errorJson } from '@/lib/auth-security';
import { passwordProblems } from '@/lib/password-policy';

/** Sets a new password from a password-recovery session, then signs out everywhere so the user signs in fresh. */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return errorJson('Request rejected', 403);
  let body: unknown;
  try { body = await req.json(); } catch { return errorJson('Invalid request', 400); }
  const parsed = z.object({ password: z.string().min(12).max(128) }).safeParse(body);
  if (!parsed.success) return errorJson('Password must be 12 to 128 characters', 400);
  const problems = passwordProblems({ password: parsed.data.password });
  if (problems.length > 0) return errorJson(problems[0], 400);
  try {
    const db = await sessionDb();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return errorJson('Recovery session expired', 401);
    const { error } = await db.auth.updateUser({ password: parsed.data.password });
    if (error) return errorJson('Password update failed', 400);
    await db.auth.signOut();
    return NextResponse.json({ message: 'Password updated. Please sign in again.' });
  } catch {
    return errorJson('Service unavailable', 503);
  }
}
