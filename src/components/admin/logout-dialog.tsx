'use client';
import { useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';
import './logout-dialog.css';

type Props = { open: boolean; busy: boolean; onCancel: () => void; onConfirm: () => void };

/** Asks before signing out. A native modal dialog keeps keyboard focus inside and closes on Escape. */
export default function LogoutDialog({ open, busy, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="ld"
      aria-labelledby="ld-title"
      aria-describedby="ld-text"
      onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}
      onClose={() => { if (open) onCancel(); }}
      onClick={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}
    >
      <div className="ld-body">
        <span className="ld-icon" aria-hidden="true"><LogOut size={26} /></span>
        <h2 id="ld-title">Log out?</h2>
        <p id="ld-text">You will need to sign in again to access the admin pages.</p>
        <div className="ld-actions">
          <button type="button" className="ld-cancel" autoFocus disabled={busy} onClick={onCancel}>Cancel</button>
          <button type="button" className="ld-confirm" disabled={busy} onClick={onConfirm}>{busy ? 'Logging out…' : 'Yes, log out'}</button>
        </div>
      </div>
    </dialog>
  );
}
