import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { studentAdmin } from '@/lib/student-admin';
import { MAX_PHOTO_BYTES, detectImage } from '@/lib/image-upload';

const BUCKET = 'student-photos';
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return fail('Request rejected', 403);
  const ctx = await studentAdmin();
  if (!ctx) return fail('Unauthorized', 401);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_PHOTO_BYTES + 100_000) return fail('The photo is too large.', 413);
  const form = await req.formData().catch(() => null);
  const id = z.string().uuid().safeParse(form?.get('id'));
  const file = form?.get('file');
  if (!id.success || !(file instanceof File)) return fail('Invalid upload.');
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) return fail('The photo is too large.', 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImage(bytes);
  if (!detected) return fail('Only JPG, PNG or WebP images are accepted.', 415);

  const student = await ctx.db.from('students').select('photo_path').eq('id', id.data).eq('school_id', ctx.schoolId).maybeSingle();
  if (student.error || !student.data) return fail('Student not found.', 404);

  const path = `${ctx.schoolId}/${id.data}/${randomUUID()}.${detected.ext}`;
  const up = await ctx.db.storage.from(BUCKET).upload(path, bytes, { contentType: detected.mime, upsert: false });
  if (up.error) return fail('The photo could not be stored.', 502);
  const saved = await ctx.db.from('students').update({ photo_path: path }).eq('id', id.data).eq('school_id', ctx.schoolId);
  if (saved.error) {
    await ctx.db.storage.from(BUCKET).remove([path]);
    return fail('The photo could not be saved.', 502);
  }
  if (student.data.photo_path) await ctx.db.storage.from(BUCKET).remove([student.data.photo_path]);
  await ctx.db.from('audit_logs').insert({ school_id: ctx.schoolId, actor_id: ctx.userId, action: 'student.photo_updated', target_type: 'student', target_id: id.data });
  return NextResponse.json({ ok: true }, { status: 201 });
}
