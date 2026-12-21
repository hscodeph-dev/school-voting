// Signed "completion cookie" value. Issued with the ballot signature, it lets the student's browser
// tell the server "I finished" WITHOUT the submit request carrying any student identity.
// Pure functions (the keyed hash is injected) so they can be unit tested in plain Node.
// The cookie holds a student id, so it is HttpOnly and is only ever read by /api/vote/complete.

export const COMPLETE_TTL_SECONDS = 3600; // one hour to confirm completion
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Mac = (payload: string) => string;

export function signCompletion(mac: Mac, studentId: string, electionId: string, nowMs = Date.now()): string {
  const exp = Math.floor(nowMs / 1000) + COMPLETE_TTL_SECONDS;
  const payload = `${studentId}.${electionId}.${exp}`;
  return `${payload}.${mac(payload)}`;
}

function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Returns the student and election the cookie was issued for, or null if forged, malformed or expired. */
export function verifyCompletion(
  mac: Mac, value: string | undefined | null, nowMs = Date.now(),
): { studentId: string; electionId: string } | null {
  if (!value || value.length > 300) return null;
  const parts = value.split('.');
  if (parts.length !== 4) return null;
  const [studentId, electionId, exp, tag] = parts;
  if (!UUID.test(studentId) || !UUID.test(electionId) || !/^\d{1,12}$/.test(exp)) return null;
  if (Number(exp) * 1000 <= nowMs) return null;
  if (!equal(tag, mac(`${studentId}.${electionId}.${exp}`))) return null;
  return { studentId, electionId };
}
