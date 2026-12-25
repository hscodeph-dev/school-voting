'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from './api';
import './notifications.css';

type Item = { id: string; name: string; concern_type: string; message: string; created_at: string };

/** Unread notifications, refreshed every 30 seconds. */
export function useNotifications() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const r = await api('GET', '/api/admin/notifications');
    if (!r.ok) return setError(r.error);
    setItems(r.data.items);
    setCount(r.data.count);
    setError('');
  }, []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const poll = setInterval(load, 30000);
    return () => { clearTimeout(first); clearInterval(poll); };
  }, [load]);

  async function markRead(body: { id: string } | { all: true }) {
    const r = await api('POST', '/api/admin/notifications', body);
    if (!r.ok) return setError(r.error);
    await load();
  }
  return { items, count, error, markRead };
}

export function NotificationPanel({ items, count, error, markRead, onClose }: ReturnType<typeof useNotifications> & { onClose: () => void }) {
  const [open, setOpen] = useState('');
  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);

  return (
    <div className="sa-popover sa-notes" role="region" aria-label="Notifications">
      <div className="sa-notes-head">
        <b>Notifications{count > 0 ? ` (${count})` : ''}</b>
        {count > 0 && <button type="button" onClick={() => markRead({ all: true })}>Mark all as read</button>}
      </div>
      {error && <p role="alert" className="sa-notes-error">{error}</p>}
      {!items ? (!error && <p>Loading…</p>) : !items.length ? <p>No new notifications.</p> : (
        <ul>
          {items.map((n) => (
            <li key={n.id}>
              <button type="button" className="sa-note" aria-expanded={open === n.id} onClick={() => setOpen(open === n.id ? '' : n.id)}>
                <b>{n.concern_type}</b>
                <span>{n.name}, {new Date(n.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                <span className={open === n.id ? 'sa-note-full' : 'sa-note-short'}>{n.message}</span>
              </button>
              <div className="sa-note-actions">
                {open === n.id && <Link href="/admin/verification" onClick={onClose}>Open Verification Requests</Link>}
                <button type="button" onClick={() => markRead({ id: n.id })}>Mark as read</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
