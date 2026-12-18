import 'server-only';
import { createHash } from 'crypto';
import { SESSION_COOKIE } from '@/lib/student-verification';

/**
 * Voting is OFF unless the server environment sets VOTING_ENABLED=true.
 * Keep it unset (or false) until the independent security and privacy review is signed off.
 */
export function votingEnabled(): boolean {
  return process.env.VOTING_ENABLED === 'true';
}

/** One-time ballot token cookie. Same flags as the session cookie, separate name. */
export const VOTE_COOKIE = SESSION_COOKIE.replace('sv_session', 'sv_vote');
export const VOTE_TOKEN_TTL_SECONDS = 900;

/** Only the hash of a ballot token is ever stored or sent to the database. */
export function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export const VOTING_DISABLED_MESSAGE = 'Voting unavailable pending security and anonymity review.';
