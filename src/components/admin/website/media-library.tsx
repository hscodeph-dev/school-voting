'use client';
import { useCallback, useEffect, useState } from 'react';
import { Check, CloudUpload, Copy, Images, Trash2 } from 'lucide-react';
import { CardHead, PageHeader } from '@/components/admin/admin-ui';

type Item = { name: string; url: string };

/** With onPick it is a chooser inside an editor; without it, the full library. */
export default function MediaLibrary({ onPick }: { onPick?: (url: string) => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/media', { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setItems(d.items);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not load images.'); setFailed(true); }
  }, []);
  useEffect(() => {
    const start = setTimeout(load, 0);
    return () => clearTimeout(start);
  }, [load]);

  async function change(init: RequestInit, url: string, done: string) {
    setMessage(''); setFailed(false);
    const r = await fetch(url, init);
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? done : d.error ?? 'Something went wrong.');
    setFailed(!r.ok);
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

  const alert = message && <p className={`sm-alert ${failed ? 'err' : 'ok'}`} role="status">{message}</p>;
  const gallery = (
    <>
      {items === null && !message && <p className="sm-empty">Loading…</p>}
      {items?.length === 0 && <p className="sm-empty">No images yet. Upload one in the Media Library or in an editor.</p>}
      <div className="ui-gallery">
        {items?.map((i) => (
          <figure key={i.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.url} alt={i.name} loading="lazy" />
            <figcaption>
              {onPick
                ? <button type="button" className="sm-edit" onClick={() => onPick(i.url)}><Check size={14} />Use this image</button>
                : <>
                    <button type="button" className="sm-edit" onClick={() => navigator.clipboard.writeText(i.url).then(() => { setMessage('Link copied.'); setFailed(false); })}><Copy size={14} />Copy link</button>
                    <button type="button" className="sm-edit danger" onClick={() => remove(i.name)}><Trash2 size={14} />Delete</button>
                  </>}
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );

  if (onPick) return <div className="ui-picker">{alert}{gallery}</div>;

  return (
    <div className="sm-page">
      <PageHeader icon={Images} title="Media Library">Upload and manage the pictures used across the public website.</PageHeader>
      {alert}
      <section className="sm-card sm-import">
        <span className="sm-import-icon" aria-hidden="true"><CloudUpload size={34} /></span>
        <div className="sm-import-text">
          <h2>Upload Image</h2>
          <p>JPG, PNG or WebP, under 3 MB.</p>
        </div>
        <label className="sm-file-btn sm-import-action">
          <CloudUpload size={18} aria-hidden="true" />Choose File
          <input className="sm-file-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </section>
      <section className="sm-card">
        <CardHead icon={Images} title={`All Images (${items?.length ?? 0})`} text="Copy a link or delete an image you no longer need." />
        {gallery}
      </section>
    </div>
  );
}
