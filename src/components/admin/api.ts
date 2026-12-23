/* eslint-disable @typescript-eslint/no-explicit-any -- JSON from our own validated routes */
'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- JSON responses are validated by the server routes */
/** Small fetch helper for the admin screens. Never throws; returns a friendly message on failure. */
export type ApiResult<T = any> = { ok: boolean; status: number; data: T; error: string };
export async function api<T = any>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const init: RequestInit = { method, cache: 'no-store', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined };
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) window.location.href = window.location.pathname.startsWith('/organizer') ? '/organizer/login' : '/admin/login';
    // The server says this organizer still has a temporary password: reload so the "set a new password" window appears.
    if (res.status === 403 && (data as { code?: string }).code === 'password_change_required') window.location.reload();
    return { ok: res.ok, status: res.status, data: data as T, error: res.ok ? '' : (data.error || 'Something went wrong.') };
  } catch {
    return { ok: false, status: 0, data: {} as T, error: 'Connection problem. Please try again.' };
  }
}
export async function upload(kind: 'candidate-photo' | 'election-banner', targetId: string, file: File): Promise<ApiResult> {
  const f = new FormData(); f.append('kind', kind); f.append('targetId', targetId); f.append('file', file);
  try {
    const res = await fetch('/api/admin/uploads', { method: 'POST', body: f });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data, error: res.ok ? '' : (data.error || 'Upload failed.') };
  } catch { return { ok: false, status: 0, data: {}, error: 'Connection problem.' }; }
}
export const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft', scheduled: 'Scheduled', ongoing: 'Ongoing', paused: 'Paused', completed: 'Completed', cancelled: 'Cancelled', archived: 'Archived',
};
export const NEXT: Record<string, { to: string; label: string; needsReason?: boolean }[]> = {
  draft: [{ to: 'scheduled', label: 'Publish (schedule)' }, { to: 'cancelled', label: 'Cancel', needsReason: true }],
  scheduled: [{ to: 'ongoing', label: 'Start voting' }, { to: 'cancelled', label: 'Cancel', needsReason: true }],
  ongoing: [{ to: 'paused', label: 'Pause', needsReason: true }, { to: 'completed', label: 'Close election', needsReason: true }],
  paused: [{ to: 'ongoing', label: 'Resume' }, { to: 'cancelled', label: 'Cancel', needsReason: true }],
  completed: [{ to: 'archived', label: 'Archive' }],
  cancelled: [{ to: 'archived', label: 'Archive' }],
  archived: [],
};
export const btn = { background: '#0866f5', color: '#fff', border: 0, borderRadius: 8, padding: '9px 14px', fontWeight: 700, cursor: 'pointer' } as const;
export const btnAlt = { background: '#fff', color: '#0866f5', border: '1px solid #0866f5', borderRadius: 8, padding: '8px 13px', fontWeight: 700, cursor: 'pointer' } as const;
export const btnDanger = { background: '#fff', color: '#b42318', border: '1px solid #f1b0aa', borderRadius: 8, padding: '8px 13px', fontWeight: 700, cursor: 'pointer' } as const;
export const card = { background: '#fff', border: '1px solid #d7e5f5', borderRadius: 14, padding: 20, marginBottom: 18, boxShadow: '0 8px 24px #12326a14' } as const;
export const input = { padding: '9px 11px', border: '1px solid #b7cce8', borderRadius: 8, fontSize: 14, margin: '3px 6px 3px 0' } as const;
