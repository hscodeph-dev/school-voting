'use client';
import { useCallback, useEffect, useState } from 'react';
import { HEROES } from '@/lib/site-media';

type Media = { library: { path: string; url: string }[]; custom: string[] };
const API = '/api/admin/website';
const grid = { display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' };
const img = { width: '100%', aspectRatio: '16 / 9', objectFit: 'cover' as const, borderRadius: 8 };

export default function WebsiteManager() {
  const [media, setMedia] = useState<Media>({ library: [], custom: [] });
  const [message, setMessage] = useState('Loading…');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    const r = await fetch(API, { cache: 'no-store' });
    if (!r.ok) return setMessage('Unable to load website media. Reload the page to try again.');
    setMedia(await r.json());
    setVersion(Date.now());
    setMessage('');
  }, []);
  useEffect(() => { void (async () => { await load(); })(); }, [load]);

  async function send(init: RequestInit, done: string, query = '') {
    setBusy(true);
    const r = await fetch(API + query, init);
    if (r.ok) { await load(); setMessage(done); }
    else setMessage((await r.json().catch(() => null))?.error ?? 'The change was not saved.');
    setBusy(false);
  }
  const post = (values: Record<string, string | File>, done: string) => {
    const body = new FormData();
    Object.entries(values).forEach(([k, v]) => body.append(k, v));
    return send({ method: 'POST', body }, done);
  };

  return (
    <div style={{ padding: 24, display: 'grid', gap: 24 }}>
      <h1>Website management</h1>
      <p role="status">{message}</p>
      <h2>Hero images</h2>
      <div style={grid}>
        {Object.entries(HEROES).map(([slot, [label]]) => (
          <article key={slot}>
            {version > 0 && <img style={img} src={`/site-media/hero/${slot}?v=${version}`} alt={`${label} hero`} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
            <h3>{label}</h3>
            <select aria-label={`Change ${label} hero`} disabled={busy || !media.library.length} value=""
              onChange={(e) => post({ slot, path: e.target.value }, `${label} hero published.`)}>
              <option value="">Choose from library</option>
              {media.library.map((m, i) => <option key={m.path} value={m.path}>Picture {i + 1}</option>)}
            </select>{' '}
            {media.custom.includes(slot) && (
              <button type="button" disabled={busy} onClick={() => send({ method: 'DELETE' }, `${label} hero removed.`, `?slot=${slot}`)}>Remove image</button>
            )}
          </article>
        ))}
      </div>
      <h2>Media library</h2>
      <label>Upload a picture (JPG, PNG or WebP, up to 3 MB){' '}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void post({ file: f }, 'Picture uploaded.'); }} />
      </label>
      <div style={grid}>
        {media.library.map((m, i) => (
          <figure key={m.path}>
            <img style={img} src={m.url} alt={`Picture ${i + 1}`} />
            <figcaption>Picture {i + 1}{' '}
              <button type="button" disabled={busy} onClick={() => send({ method: 'DELETE' }, 'Picture deleted.', `?path=${encodeURIComponent(m.path)}`)}>Delete</button>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
