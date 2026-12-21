// The rules for changing your own password, with every side effect injected so the order and the
// security checks can be tested without Supabase. The route in src/app/api/auth/change-password wires real services in.
import { passwordProblems } from './password-policy';

export type Profile = { username: string; schoolId: string | null };
export type ChangeDeps = {
  getUser(): Promise<{ id: string; email: string } | null>;
  getProfile(userId: string): Promise<Profile | null>;
  allowAttempt(userId: string): Promise<boolean>;
  /** True when `password` is already this account's current password. */
  isSameAsCurrent(email: string, password: string): Promise<boolean>;
  updatePassword(password: string): Promise<boolean>;
  clearMustChange(userId: string): Promise<boolean>;
  audit(userId: string, schoolId: string | null): Promise<void>;
};
export type ChangeResult = { ok: true } | { ok: false; status: number; error: string };

const fail = (status: number, error: string): ChangeResult => ({ ok: false, status, error });

/**
 * Order matters: validate, then change the password, and only then lift the "must change" lock.
 * If the lock were lifted first and the password update failed, the temporary password would keep working with no lock.
 */
export async function changePassword(deps: ChangeDeps, input: { password: unknown; confirm: unknown }): Promise<ChangeResult> {
  if (typeof input.password !== 'string' || typeof input.confirm !== 'string') return fail(400, 'Enter and confirm your new password.');
  const { password, confirm } = input;

  const user = await deps.getUser();
  if (!user) return fail(401, 'Your session has expired. Please sign in again.');

  const profile = await deps.getProfile(user.id);
  if (!profile) return fail(403, 'This account cannot change its password here.');

  if (!(await deps.allowAttempt(user.id))) return fail(429, 'Too many attempts. Please try again later.');

  const problems = passwordProblems({ password, confirm, username: profile.username, email: user.email });
  if (problems.length > 0) return fail(400, problems[0]);

  if (await deps.isSameAsCurrent(user.email, password)) {
    return fail(400, 'Choose a password that is different from your current one.');
  }

  if (!(await deps.updatePassword(password))) return fail(400, 'Your password could not be updated. Please try again.');

  if (!(await deps.clearMustChange(user.id))) {
    return fail(503, 'Your password was changed, but we could not finish unlocking your account. Choose another new password to try again.');
  }
  await deps.audit(user.id, profile.schoolId).catch(() => undefined);
  return { ok: true };
}
