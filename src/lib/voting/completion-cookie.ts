import { hmac, setCookie } from '@/lib/student-verification';
import { COMPLETE_TTL_SECONDS, signCompletion } from './completion-token';

const PROD = process.env.NODE_ENV === 'production';
/** Same convention as the Phase 7 cookies: the __Host- prefix needs Secure + Path=/ and is only used on HTTPS. */
export const COMPLETE_COOKIE = `${PROD ? '__Host-' : ''}sv_complete`;

/** Called right after a ballot signature is issued. Failure is non-fatal: the vote itself does not depend on it. */
export async function setCompletionCookie(studentId: string, electionId: string): Promise<void> {
  await setCookie(COMPLETE_COOKIE, signCompletion((p) => hmac('vote-complete', p), studentId, electionId), COMPLETE_TTL_SECONDS);
}
