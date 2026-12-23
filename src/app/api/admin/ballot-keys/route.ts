import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { studentAdmin } from '@/lib/student-admin';
import { generateElectionKeyPair } from '@/lib/voting/blind-ballot-token';
import { envKey } from '@/lib/voting/ballot-keys';
import { sealKey } from '@/lib/voting/key-vault';

export const runtime = 'nodejs';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const SETUP = 'Run migration 202612250001_election_signing_keys.sql in Supabase first.';

export async function GET() {
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const { data: elections, error } = await ctx.db.from('elections').select('id,title,status').eq('school_id', ctx.schoolId)
    .in('status', ['draft', 'scheduled', 'ongoing', 'paused']).order('created_at', { ascending: false }).limit(100);
  if (error) return json({ error: 'Unable to load elections' }, 503);
  const stored = await ctx.db.from('election_signing_keys').select('election_id').in('election_id', elections.map((e) => e.id));
  if (stored.error) return json({ error: SETUP }, 503);
  const here = new Set(stored.data.map((r) => r.election_id));
  return json({
    votingOn: process.env.PHASE9_VOTING_ENABLED === 'true',
    elections: elections.map((e) => ({ ...e, key: here.has(e.id) ? 'admin' : envKey(e.id) ? 'server' : 'none' })),
  });
}

export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return json({ error: 'Request rejected' }, 403);
  const ctx = await studentAdmin();
  if (!ctx) return json({ error: 'Unauthorized' }, 401);
  const body = z.object({ electionId: z.string().uuid() }).strict().safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: 'Invalid request' }, 400);
  const id = body.data.electionId;
  const { data: election } = await ctx.db.from('elections').select('id').eq('id', id).eq('school_id', ctx.schoolId)
    .in('status', ['draft', 'scheduled', 'ongoing', 'paused']).maybeSingle();
  if (!election) return json({ error: 'Election not found or already finished' }, 404);

  const existing = await ctx.db.from('election_signing_keys').select('election_id').eq('election_id', id).maybeSingle();
  if (existing.error) return json({ error: SETUP }, 503);
  if (existing.data || envKey(id)) {
    // Replacing a key would strand students who already hold a ballot signed with it.
    const issued = await ctx.db.from('election_eligibility').select('id', { count: 'exact', head: true }).eq('election_id', id).eq('ballot_token_issued', true);
    if (issued.error) return json({ error: 'Unable to check issued ballots' }, 503);
    if (issued.count) return json({ error: 'Ballots have already been issued, so this key cannot be replaced.' }, 409);
  }
  const { privatePkcs8B64 } = await generateElectionKeyPair();
  const saved = await ctx.db.from('election_signing_keys').upsert({ election_id: id, encrypted_key: sealKey(id, privatePkcs8B64), created_at: new Date().toISOString() });
  if (saved.error) return json({ error: 'Unable to save the key' }, 503);
  await ctx.db.from('audit_logs').insert({ school_id: ctx.schoolId, actor_id: ctx.userId, action: 'election.signing_key_created', target_type: 'election', target_id: id });
  return json({ ok: true });
}
