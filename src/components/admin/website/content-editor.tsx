'use client';
import { useEffect, useState } from 'react';
import { PAGES, type Content } from '@/lib/site-content';
import MediaLibrary from './media-library';
import './content-editor.css';

const HERO = [
  ['kicker', 'Small heading (blank shows the election title)'], ['line1', 'Headline line 1'], ['line2', 'Headline line 2'],
  ['line3', 'Headline line 3'], ['lead', 'Description'], ['primaryLabel', 'Main button text'], ['primaryLink', 'Main button link'],
  ['secondaryLabel', 'Second button text'], ['secondaryLink', 'Second button link'],
];
const BRAND = [['name', 'Site name'], ['tagline', 'Tagline (desktop header)']];
const PAGE = [['title', 'Page heading'], ['intro', 'Introduction']];

export default function ContentEditor({ mode }: { mode: 'hero' | 'pages' | 'branding' }) {
  const [all, setAll] = useState<Record<string, Content> | null>(null);
  const [slug, setSlug] = useState<string>(PAGES[0][0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const key = mode === 'pages' ? `page:${slug}` : mode;
  const imageField = mode === 'branding' ? 'logo' : 'image';
  const title = { hero: 'Hero section', pages: 'Page content', branding: 'Website branding' }[mode];
  const value = all?.[key] ?? {};
  const set = (name: string, v: string) => setAll((s) => ({ ...s, [key]: { ...s?.[key], [name]: v } }));

  useEffect(() => {
    fetch('/api/admin/site-content', { cache: 'no-store' })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw Error(d.error);
        const wanted = new URLSearchParams(window.location.search).get('page');
        if (PAGES.some(([s]) => s === wanted)) setSlug(wanted as string);
        setAll(d.content);
      })
      .catch((e) => setMessage(e.message || 'Could not load content.'));
  }, []);

  async function send(init: RequestInit, done: string) {
    setBusy(true); setMessage('');
    try {
      const r = await fetch('/api/admin/site-content', init);
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setMessage(done);
      return d;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Something went wrong.');
    } finally { setBusy(false); }
  }
  async function upload(file?: File) {
    if (!file) return;
    const body = new FormData(); body.set('file', file);
    const d = await send({ method: 'POST', body }, 'Image uploaded. Save to publish it.');
    if (d?.url) set(imageField, d.url);
  }
  const save = () => send({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, value }) }, 'Saved. The public website is updated.');

  return (
    <div className="ce">
      <h1>{title}</h1>
      <p>Leave a field blank to keep the original website text.</p>
      {mode === 'pages' && (
        <label>Page
          <select value={slug} onChange={(e) => { setSlug(e.target.value); setMessage(''); }}>
            {PAGES.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
          </select>
        </label>
      )}
      {(mode === 'hero' ? HERO : mode === 'branding' ? BRAND : PAGE).map(([name, label]) => (
        <label key={name}>{label}
          {name === 'lead' || name === 'intro'
            ? <textarea rows={3} value={value[name] ?? ''} onChange={(e) => set(name, e.target.value)} />
            : <input value={value[name] ?? ''} onChange={(e) => set(name, e.target.value)} />}
        </label>
      ))}
      <label>{mode === 'branding' ? 'Logo' : 'Banner image'} (JPG, PNG or WebP, under 3 MB)
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      <button type="button" onClick={() => setPicking(!picking)}>{picking ? 'Close library' : 'Choose from library'}</button>
      {picking && <MediaLibrary onPick={(url) => { set(imageField, url); setPicking(false); }} />}
      {value[imageField] && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value[imageField]} alt="Selected image preview" />
          <button type="button" onClick={() => set(imageField, '')}>{mode === 'branding' ? 'Use original logo' : 'Remove image'}</button>
        </>
      )}
      <button type="button" className="ce-save" disabled={!all || busy} onClick={save}>Save changes</button>
      <p role="status">{message}</p>
    </div>
  );
}
