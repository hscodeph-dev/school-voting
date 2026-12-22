import { NextResponse } from 'next/server';
import { fail, guard, ok } from '@/lib/election-admin';

export async function GET(req: Request) {
  const a = await guard(req, { adminOnly: true });
  if (a instanceof NextResponse) return a;
  const bucket = a.db.storage.from('site-media');
  const { data, error } = await bucket.list(a.schoolId, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) return fail('Could not load the media library.', 500);
  return NextResponse.json({
    items: (data ?? []).map((f) => ({ name: f.name, url: bucket.getPublicUrl(`${a.schoolId}/${f.name}`).data.publicUrl })),
  });
}

export async function DELETE(req: Request) {
  const a = await guard(req, { write: true, adminOnly: true });
  if (a instanceof NextResponse) return a;
  const name = String((await req.json().catch(() => null))?.name ?? '');
  if (!/^[\w-]+\.(jpg|jpeg|png|webp)$/.test(name)) return fail('Invalid file.');
  const used = await a.db.from('site_content').select('value').eq('school_id', a.schoolId);
  if (used.error) return fail('Could not check where this image is used.', 500);
  if (JSON.stringify(used.data).includes(name)) return fail('This image is in use on the website. Replace it there first.', 409);
  const { error } = await a.db.storage.from('site-media').remove([`${a.schoolId}/${name}`]);
  return error ? fail('Could not delete the image.', 500) : ok();
}
