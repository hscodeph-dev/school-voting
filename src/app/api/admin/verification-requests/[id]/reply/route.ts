import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { studentAdmin } from '@/lib/student-admin';

export const runtime = 'nodejs';
const TYPES = ['Student ID Not Recognized', 'Incorrect Student Information', 'Email OTP Problem', 'Unable to Vote'];
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
type Params = { params: Promise<{ id: string }> };

async function find(params: Params['params']) {
  const ctx = await studentAdmin();
  if (!ctx) return { error: json({ error: 'Unauthorized' }, 401) };
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return { error: json({ error: 'Invalid request' }, 400) };
  const { data } = await ctx.db.from('support_requests').select('id,name,email,concern_type,status')
    .eq('id', id.data).eq('school_id', ctx.schoolId).in('concern_type', TYPES).maybeSingle();
  return data ? { ctx, request: data } : { error: json({ error: 'Request not found' }, 404) };
}

/** Earlier replies, kept in the audit log. */
export async function GET(_req: NextRequest, { params }: Params) {
  const found = await find(params);
  if (found.error) return found.error;
  const { data, error } = await found.ctx.db.from('audit_logs').select('metadata,created_at')
    .eq('school_id', found.ctx.schoolId).eq('action', 'support_request.replied').eq('target_id', found.request.id)
    .order('created_at');
  return error ? json({ error: 'Unable to load replies' }, 503) : json({ replies: data });
}

export async function POST(req: NextRequest, { params }: Params) {
  if (req.headers.get('origin') !== req.nextUrl.origin) return json({ error: 'Request rejected' }, 403);
  const found = await find(params);
  if (found.error) return found.error;
  const body = z.object({ message: z.string().trim().min(2).max(2000) }).strict().safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: 'Write a reply of 2 to 2000 characters.' }, 400);
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return json({ error: 'Email is not set up. Add the SMTP settings to .env.local and restart.' }, 503);

  const { ctx, request } = found;
  const { message } = body.data;
  try {
    const port = Number(SMTP_PORT) || 465;
    await nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, requireTLS: true, auth: { user: SMTP_USER, pass: SMTP_PASS } })
      .sendMail({ from: SMTP_FROM || SMTP_USER, to: { name: request.name, address: request.email }, subject: `Re: ${request.concern_type}`, text: message });
  } catch (e) {
    console.error('Reply email failed:', e instanceof Error ? e.message : e);
    return json({ error: 'The email could not be sent. Check the SMTP settings.' }, 502);
  }
  await ctx.db.from('audit_logs').insert({ school_id: ctx.schoolId, actor_id: ctx.userId, action: 'support_request.replied', target_type: 'support_request', target_id: request.id, metadata: { message } });
  if (request.status === 'submitted') await ctx.db.from('support_requests').update({ status: 'in_progress' }).eq('id', request.id).eq('school_id', ctx.schoolId);
  return json({ ok: true });
}
