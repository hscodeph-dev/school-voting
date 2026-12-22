'use client';
import { useCallback, useEffect, useState } from 'react';
import './content-editor.css';

type Item = { name: string; url: string };

/** With onPick it is a chooser inside an editor; without it, the full library. */
export default function MediaLibrary({ onPick }: { onPick?: (url: string) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/media', { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setItems(d.items);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not load images.'); }
  }, []);
  useEffect(() => {
    const start = setTimeout(load, 0);
    return () => clearTimeout(start);
  }, [load]);

  async function change(init: RequestInit, url: string, done: string) {
    setMessage('');
    const r = await fetch(url, init);
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? done : d.error ?? 'Something went wrong.');
    if (r.ok) await load();
  }
  function upload(file?: File) {
    if (!file) return;
    const body = new FormData(); body.set('file', file);
    void change({ method: 'POST', body }, '/api/admin/site-content', 'Image uploaded.');
  }
  function remove(name: string) {
    if (window.confirm('Delete this image permanently?'))
      void change({ method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }, '/api/admin/media', 'Image deleted.');
  }

  return (
    <div className={onPick ? 'ce-pick' : 'ce ce-wide'}>
      {!onPick && (
        <>
          <h1>Media library</h1>
          <label>Upload an image (JPG, PNG or WebP, under 3 MB)
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </>
      )}
      <p role="status">{message || (items?.length === 0 ? 'No images yet. Upload one in the Media Library or here in an editor.' : '')}</p>
      <div className="ce-grid">
        {items?.map((i) => (
          <figure key={i.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.url} alt={i.name} loading="lazy" />
            {onPick
              ? <button type="button" onClick={() => onPick(i.url)}>Use this image</button>
              : <>
                  <button type="button" onClick={() => navigator.clipboard.writeText(i.url).then(() => setMessage('Link copied.'))}>Copy link</button>
                  <button type="button" onClick={() => remove(i.name)}>Delete</button>
                </>}
          </figure>
        ))}
      </div>
    </div>
  );
}
