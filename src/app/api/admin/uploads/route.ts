import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { can, fail, guard, ok, rpcError, signedUrls, type Actor } from '@/lib/election-admin';
import { MAX_BANNER_BYTES, MAX_PHOTO_BYTES, detectImage } from '@/lib/image-upload';

const KINDS = { 'candidate-photo': { bucket: 'candidate-photos', max: MAX_PHOTO_BYTES }, 'election-banner': { bucket: 'election-banners', max: MAX_BANNER_BYTES } } as const;
type Kind = keyof typeof KINDS;
const uuid = z.string().uuid();

async function resolve(a: Actor, kind: Kind, targetId: string) {
  if (kind === 'candidate-photo') {
    const { data: c } = await a.db.from('candidates').select('election_id').eq('id', targetId).maybeSingle();
    if (!c || !(await can(a, c.election_id, 'candidates'))) return null;
    return { electionId: c.election_id as string };
  }
  return (await can(a, targetId, 'edit')) ? { electionId: targetId } : null;
}

async function applyPath(a: Actor, kind: Kind, targetId: string, path: string | null): Promise<{ error: { message?: string; details?: string } | null; old: string | null }> {
  if (kind === 'candidate-photo') {
    const r = await a.db.rpc('set_candidate_photo', { p_actor: a.userId, p_candidate: targetId, p_path: path });
    return { error: r.error, old: (r.data as string | null) ?? null };
  }
  const { data: e } = await a.db.from('elections').select('banner_path').eq('id', targetId).maybeSingle();
  const r = await a.db.rpc('update_election', { p_actor: a.userId, p_election: targetId, p_data: { banner_path: path } });
  return { error: r.error, old: e?.banner_path ?? null };
}

/** Secure image upload: real type is detected from the file bytes, size is capped, names are server-generated. */
export async function POST(req: Request) {
  const a = await guard(req, { write: true, upload: true });
  if (a instanceof NextResponse) return a;
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BANNER_BYTES + 100_000) return fail('The file is too large.', 413);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Invalid upload.'); }
  const kind = String(form.get('kind') ?? '') as Kind;
  const targetId = String(form.get('targetId') ?? '');
  const file = form.get('file');
  if (!(kind in KINDS) || !uuid.safeParse(targetId).success || !(file instanceof File)) return fail('Invalid upload.');
  const { bucket, max } = KINDS[kind];
  if (file.size === 0 || file.size > max) return fail(`The image must be smaller than ${Math.round(max / 1048576)} MB.`, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImage(bytes);
  if (!detected) return fail('Only JPG, PNG or WebP images are accepted.', 415);
  if (file.type && file.type !== detected.mime) return fail('The file type does not match its contents.', 415);

  const scope = await resolve(a, kind, targetId);
  if (!scope) return fail('You do not have permission to do this.', 403);
  const path = kind === 'candidate-photo'
    ? `candidates/${scope.electionId}/${targetId}/${randomUUID()}.${detected.ext}`
    : `banners/${scope.electionId}/${randomUUID()}.${detected.ext}`;
  const up = await a.db.storage.from(bucket).upload(path, bytes, { contentType: detected.mime, upsert: false, cacheControl: '3600' });
  if (up.error) return fail('The image could not be stored.', 502);

  const applied = await applyPath(a, kind, targetId, path);
  if (applied.error) {                       // roll back the orphaned file
    await a.db.storage.from(bucket).remove([path]);
    return rpcError(applied.error);
  }
  if (applied.old) await a.db.storage.from(bucket).remove([applied.old]);
  const urls = await signedUrls(a.db, bucket, [path]);
  return ok({ ok: true, path, url: urls[path] ?? null }, 201);
}

export async function DELETE(req: Request) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  let body: { kind?: string; targetId?: string };
  try { body = await req.json(); } catch { return fail('Invalid request'); }
  const kind = body.kind as Kind;
  if (!(kind in KINDS) || !uuid.safeParse(body.targetId).success) return fail('Invalid request');
  const applied = await applyPath(a, kind, body.targetId as string, null);
  if (applied.error) return rpcError(applied.error);
  if (applied.old) await a.db.storage.from(KINDS[kind].bucket).remove([applied.old]);
  return ok();
}
