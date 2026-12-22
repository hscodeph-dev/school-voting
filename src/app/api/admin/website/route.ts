import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { fail, guard, ok, type Actor } from '@/lib/election-admin';
import { MAX_BANNER_BYTES, detectImage } from '@/lib/image-upload';
import { BUCKET, HEROES } from '@/lib/site-media';

const isLibrary = (p: string) => /^library\/[0-9a-f-]+\.(jpg|png|webp)$/.test(p);
const store = (a: Actor) => a.db.storage.from(BUCKET);

export async function GET(req: Request) {
  const a = await guard(req, { adminOnly: true });
  if (a instanceof NextResponse) return a;
  // Fails harmlessly when the bucket already exists.
  await a.db.storage.createBucket(BUCKET, { public: false, fileSizeLimit: MAX_BANNER_BYTES, allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] });
  const [lib, hero] = await Promise.all([store(a).list('library', { limit: 100, sortBy: { column: 'created_at', order: 'desc' } }), store(a).list('hero')]);
  if (lib.error || hero.error) return fail('Unable to load website media.', 503);
  const paths = lib.data.map((f) => `library/${f.name}`);
  const signed = paths.length ? (await store(a).createSignedUrls(paths, 3600)).data ?? [] : [];
  return ok({ library: signed.map((s) => ({ path: s.path, url: s.signedUrl })), custom: hero.data.map((f) => f.name) });
}

/** With a file: add it to the library. With slot + path: use a library picture as that page's hero. */
export async function POST(req: Request) {
  const a = await guard(req, { write: true, upload: true });
  if (a instanceof NextResponse) return a;
  if (!(await isAdmin(req))) return fail('You do not have permission to do this.', 403);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Invalid upload.'); }
  const file = form.get('file');
  if (file instanceof File) {
    if (!file.size || file.size > MAX_BANNER_BYTES) return fail('The image must be smaller than 3 MB.', 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectImage(bytes);
    if (!kind) return fail('Only JPG, PNG or WebP images are accepted.', 415);
    const up = await store(a).upload(`library/${randomUUID()}.${kind.ext}`, bytes, { contentType: kind.mime });
    return up.error ? fail('The image could not be stored.', 502) : ok({ ok: true }, 201);
  }
  const slot = String(form.get('slot'));
  const path = String(form.get('path'));
  if (!Object.hasOwn(HEROES, slot) || !isLibrary(path)) return fail('Invalid request');
  const source = await store(a).download(path);
  if (!source.data) return fail('That picture no longer exists.', 404);
  const up = await store(a).upload(`hero/${slot}`, source.data, { contentType: source.data.type, upsert: true });
  return up.error ? fail('The hero could not be saved.', 502) : ok();
}

/** ?slot= restores the built-in hero; ?path= deletes a library picture. */
export async function DELETE(req: Request) {
  const a = await guard(req, { write: true });
  if (a instanceof NextResponse) return a;
  if (!(await isAdmin(req))) return fail('You do not have permission to do this.', 403);
  const q = new URL(req.url).searchParams;
  const slot = q.get('slot') ?? '';
  const path = q.get('path') ?? '';
  const target = Object.hasOwn(HEROES, slot) ? `hero/${slot}` : isLibrary(path) ? path : null;
  if (!target) return fail('Invalid request');
  const r = await store(a).remove([target]);
  return r.error ? fail('Unable to remove the picture.', 502) : ok();
}

const isAdmin = async (req: Request) => !((await guard(req, { adminOnly: true })) instanceof NextResponse);
