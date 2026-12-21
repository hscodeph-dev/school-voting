// One password policy, used by the browser (live checklist) and the server (the real enforcement).
// Pure functions: no I/O, so they are unit tested in plain Node.

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

const COMMON = new Set([
  'password', 'passw0rd', 'letmein', 'welcome', 'admin', 'administrator', 'iloveyou', 'monkey', 'dragon', 'football',
  'baseball', 'master', 'login', 'princess', 'sunshine', 'trustno1', 'whatever', 'qwerty', 'qwertyuiop', 'abc123',
  'schoolvoting', 'voting', 'election', 'organizer', 'student', 'changeme', 'temporary', 'temppassword', 'newpassword',
]);
// Doubled so a run that wraps around (…890123…) is still recognised.
const SEQUENCES = ['0123456789', '9876543210', 'abcdefghijklmnopqrstuvwxyz', 'zyxwvutsrqponmlkjihgfedcba', 'qwertyuiopasdfghjklzxcvbnm'].map((s) => s + s);

/** True for passwords everyone tries first: common words with digits or symbols added, repeated characters, keyboard runs. */
export function isTooCommon(password: string): boolean {
  const p = password.toLowerCase().replace(/\s+/g, '');
  if (p.length === 0) return false;
  if (/^(.)\1+$/.test(p)) return true;                        // aaaaaaaaaaaa
  if (p.length >= 8 && SEQUENCES.some((s) => s.includes(p))) return true; // 123456789012, abcdefghijkl
  if (COMMON.has(p)) return true;
  const base = p.replace(/[\d!@#$%^&*._\-+=?]+$/, '');         // Welcome2026! -> welcome
  return base.length > 0 && base !== p && COMMON.has(base);
}

function classes(p: string): number {
  return [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
}

export type PolicyInput = { password: string; confirm?: string; username?: string; email?: string };

/** Every rule the new password breaks, in plain language. An empty list means it is acceptable. */
export function passwordProblems({ password, confirm, username, email }: PolicyInput): string[] {
  const out: string[] = [];
  if (password.length < MIN_PASSWORD_LENGTH) out.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (password.length > MAX_PASSWORD_LENGTH) out.push(`Use ${MAX_PASSWORD_LENGTH} characters or fewer.`);
  if (confirm !== undefined && password !== confirm) out.push('The two passwords do not match.');
  const lower = password.toLowerCase();
  if (username && username.length >= 3 && lower.includes(username.toLowerCase())) out.push('Do not include your username.');
  const local = email?.split('@')[0] ?? '';
  if (local.length >= 4 && lower.includes(local.toLowerCase())) out.push('Do not include your email address.');
  if (password.length >= MIN_PASSWORD_LENGTH && isTooCommon(password)) out.push('That password is too common. Choose something harder to guess.');
  if (password.length >= MIN_PASSWORD_LENGTH && password.length < 16 && classes(password) < 2) {
    out.push('Mix letters with numbers or symbols, or make it 16 characters or longer.');
  }
  return out;
}

export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string };

/** Advisory meter for the form. The server enforces passwordProblems, not this. */
export function passwordStrength(password: string): Strength {
  if (!password) return { score: 0, label: '' };
  if (isTooCommon(password)) return { score: 0, label: 'Too weak' };
  const len = password.length;
  const lengthPts = (len >= 8 ? 1 : 0) + (len >= 12 ? 1 : 0) + (len >= 16 ? 1 : 0) + (len >= 20 ? 1 : 0);
  const total = lengthPts + Math.max(0, classes(password) - 1);
  if (total <= 1) return { score: 0, label: 'Too weak' };
  if (total === 2) return { score: 1, label: 'Weak' };
  if (total <= 4) return { score: 2, label: 'Fair' };
  if (total <= 6) return { score: 3, label: 'Good' };
  return { score: 4, label: 'Strong' };
}
