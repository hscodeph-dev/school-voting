import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { fail, guard, ok } from '@/lib/election-admin';
import { MAX_BANNER_BYTES, detectImage } from '@/lib/image-upload';
import { schemaFor } from '@/lib/site-content';

export async function GET(req: Request) {
  const a = await guard(req, { adminOnly: true });
  if (a instanceof NextResponse) return a;
  const { data, error } = await a.db.from('site_content').select('key,value').eq('school_id', a.schoolId);
  if (error) return fail('Could not load content. Has the website CMS migration been run?', 500);
  return NextResponse.json({ content: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) });
}

export async function PUT(req: Request) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const body = await req.json().catch(() => null);
  const key = String(body?.key ?? '');
  const parsed = schemaFor(key)?.safeParse(body?.value);
  if (!parsed?.success) return fail(parsed?.error.issues[0]?.message ?? 'Invalid content.');
  const { error } = await a.db.from('site_content').upsert({
    school_id: a.schoolId, key, value: parsed.data, updated_by: a.userId, updated_at: new Date().toISOString(),
  });
  return error ? fail('Could not save content.', 500) : ok();
}

/** Hero image upload. The file type is checked from its bytes. */
export async function POST(req: Request) {
  const a = await guard(req, { write: true, upload: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const file = (await req.formData().catch(() => null))?.get('file');
  if (!(file instanceof File) || !file.size || file.size > MAX_BANNER_BYTES) return fail('Choose an image under 3 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = detectImage(bytes);
  if (!image) return fail('Only JPG, PNG or WebP images are accepted.', 415);
  const path = `${a.schoolId}/${randomUUID()}.${image.ext}`;
  const bucket = a.db.storage.from('site-media');
  const up = await bucket.upload(path, bytes, { contentType: image.mime });
  if (up.error) return fail('The image could not be stored.', 502);
  return NextResponse.json({ url: bucket.getPublicUrl(path).data.publicUrl });
}
