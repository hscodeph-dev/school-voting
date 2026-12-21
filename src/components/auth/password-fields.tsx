'use client';
import { useId, useState } from 'react';
import { Check, Eye, EyeOff, Lock } from 'lucide-react';
import { MIN_PASSWORD_LENGTH, passwordProblems, passwordStrength } from '@/lib/password-policy';

type Props = {
  password: string;
  confirm: string;
  onPassword: (v: string) => void;
  onConfirm: (v: string) => void;
  /** When given, the checklist also checks the password does not contain it. */
  username?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

/** New password + confirm password with a strength meter and a live checklist. The server re-checks every rule. */
export default function PasswordFields({ password, confirm, onPassword, onConfirm, username, disabled, autoFocus }: Props) {
  const [show, setShow] = useState(false);
  const id = useId();
  const problems = passwordProblems({ password, confirm, username });
  const strength = passwordStrength(password);
  const longEnough = password.length >= MIN_PASSWORD_LENGTH;
  const rules = [
    { ok: longEnough, text: `At least ${MIN_PASSWORD_LENGTH} characters` },
    { ok: longEnough && !problems.some((m) => m.includes('too common') || m.startsWith('Mix letters')), text: 'Hard to guess: not a common password, and mixes letters with numbers or symbols (or is 16+ characters)' },
    ...(username ? [{ ok: password.length > 0 && !problems.includes('Do not include your username.'), text: 'Does not contain your username' }] : []),
    { ok: confirm.length > 0 && password === confirm, text: 'Both passwords match' },
  ];

  return (
    <>
      <div className="svx-field">
        <label htmlFor={`${id}-new`}>New password</label>
        <div className="svx-input-wrap">
          <Lock size={18} className="svx-input-icon" aria-hidden="true" />
          <input
            id={`${id}-new`} name="new-password" type={show ? 'text' : 'password'} className="svx-input has-toggle"
            autoComplete="new-password" required maxLength={128} value={password} disabled={disabled} autoFocus={autoFocus}
            onChange={(e) => onPassword(e.target.value)} aria-describedby={`${id}-rules`}
          />
          <button type="button" className="svx-toggle" onClick={() => setShow(!show)} aria-pressed={show}
            aria-label={show ? 'Hide passwords' : 'Show passwords'} disabled={disabled}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <div className="svx-meter" aria-hidden="true" data-score={strength.score}>
          <span /><span /><span /><span />
        </div>
        <p className="svx-meter-label" aria-live="polite">{strength.label ? `Strength: ${strength.label}` : '\u00a0'}</p>
      </div>

      <div className="svx-field">
        <label htmlFor={`${id}-confirm`}>Confirm password</label>
        <div className="svx-input-wrap">
          <Lock size={18} className="svx-input-icon" aria-hidden="true" />
          <input
            id={`${id}-confirm`} name="confirm-password" type={show ? 'text' : 'password'} className="svx-input"
            autoComplete="new-password" required maxLength={128} value={confirm} disabled={disabled}
            onChange={(e) => onConfirm(e.target.value)}
          />
        </div>
      </div>

      <ul className="svx-rules" id={`${id}-rules`} aria-label="Password requirements">
        {rules.map((r) => (
          <li key={r.text} className={r.ok ? 'is-ok' : ''}>
            <span className="svx-rule-dot" aria-hidden="true">{r.ok && <Check size={12} strokeWidth={3} />}</span>
            <span>{r.text}<span className="svx-sr">{r.ok ? ' (done)' : ' (not yet)'}</span></span>
          </li>
        ))}
      </ul>
    </>
  );
}
