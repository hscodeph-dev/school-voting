import { NextRequest, NextResponse } from 'next/server';
import { checkOrigin } from '@/lib/auth-security';
import { clientIp, hmac, serviceDb } from '@/lib/student-verification';
import { supportRequestSchema } from '@/lib/support-request';

const IP_LIMIT_PER_HOUR = 30; // schools often share one public IP, so this stays generous
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return json({ error: 'Request rejected' }, 403);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }
  const parsed = supportRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message ?? 'Please check the form and try again.';
    return json({ error: first }, 400);
  }
  const { name, email, studentId, concernType, message } = parsed.data;

  try {
    const db = serviceDb();
    const { data: allowed, error: limitError } = await db.rpc('hit_rate_limit', {
      p_key: `support-ip:${hmac('ip', clientIp(req))}`, p_max: IP_LIMIT_PER_HOUR, p_window_seconds: 3600, p_cooldown_seconds: 0,
    });
    // A failed check is a setup problem, not a sender who wrote too often.
    if (limitError) {
      console.error('Contact form limit check failed:', limitError.message);
      return json({ error: 'This form is not available right now. Please try again later.' }, 503);
    }
    if (allowed !== true) return json({ error: 'Too many messages. Please try again in an hour.' }, 429);

    // Requests are stored under the school. This assumes one school per deployment; anything else is refused.
    const { data: schools, error: schoolError } = await db.from('schools').select('id').limit(2);
    if (schoolError || !schools || schools.length !== 1) {
      return json({ error: 'This form is not available right now. Please try again later.' }, 503);
    }

    const { error: insertError } = await db.from('support_requests').insert({
      school_id: schools[0].id,
      name,
      email,
      student_id_text: studentId || null,
      concern_type: concernType,
      message,
    });
    if (insertError) return json({ error: 'Your message could not be sent. Please try again.' }, 503);

    return json({ ok: true }, 201);
  } catch {
    return json({ error: 'Service unavailable. Please try again later.' }, 503);
  }
}
