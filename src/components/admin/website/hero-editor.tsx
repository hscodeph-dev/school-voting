'use client';
import { useEffect, useState } from 'react';
import * as Lucide from 'lucide-react';
import { type LucideIcon, Eye, ImageIcon, Images, CloudUpload, Trash2 } from 'lucide-react';
import { PAGES, type Content } from '@/lib/site-content';
import { FIELDS, ICON_NAMES } from '@/lib/editable-content';
import SocialEditor from './social-editor';
import '@/components/admin/admin-ui.css';
import MediaLibrary from './media-library';
import './hero-editor.css';

const API = '/api/admin/site-content';
type Tab = 'General Settings' | 'Background' | 'Buttons' | 'Page Content' | 'Social Media';
const OPTIONS: [string, string][] = [['home', 'Homepage'], ...PAGES.map(([s, n]): [string, string] => [s, n])];

export default function HeroEditor({ mode = 'hero' }: { mode?: 'hero' | 'pages' }) {
  const pages = mode === 'pages';
  const [all, setAll] = useState<Record<string, Content> | null>(null);
  const [page, setPage] = useState<string>(pages ? PAGES[0][0] : 'home');
  const [tab, setTab] = useState<Tab>('General Settings');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const home = page === 'home';
  const key = home ? 'hero' : `page:${page}`;
  const value = (all?.[key] ?? {}) as Record<string, string | undefined>;
  const set = (name: string, v: string) => { setMessage(''); setAll((s) => ({ ...s, [key]: { ...s?.[key], [name]: v } })); };

  const extra = pages ? FIELDS[page] ?? [] : [];
  const tabs: Tab[] = ['General Settings', 'Background',
    ...(home ? ['Buttons' as const] : []),
    ...(extra.length ? ['Page Content' as const] : []),
    ...(pages && page === 'contact-us' ? ['Social Media' as const] : [])];

  const report = (text: string, error = false) => { setMessage(text); setFailed(error); };

  useEffect(() => {
    fetch(API, { cache: 'no-store' })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw Error(d.error);
        const wanted = new URLSearchParams(window.location.search).get('page');
        if (pages && PAGES.some(([s]) => s === wanted)) setPage(wanted as string);
        setAll(d.content);
      })
      .catch((e) => report(e.message || 'Could not load content.', true));
  }, [pages]);

  async function send(init: RequestInit, done: string) {
    setBusy(true); setMessage('');
    try {
      const r = await fetch(API, init);
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      report(done);
      return d;
    } catch (e) {
      report(e instanceof Error ? e.message : 'Something went wrong.', true);
    } finally { setBusy(false); }
  }
  async function upload(file?: File) {
    if (!file) return;
    const body = new FormData(); body.set('file', file);
    const d = await send({ method: 'POST', body }, 'Image uploaded. Publish to show it on the website.');
    if (d?.url) set('image', d.url);
  }
  const publish = () => send({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, value: all?.[key] ?? {} }) }, 'Published.');

  const field = (name: string, label: string, placeholder = '') => (
    <label className="he-field">
      <span>{label}</span>
      <input value={value[name] ?? ''} placeholder={placeholder} disabled={!all} onChange={(e) => set(name, e.target.value)} />
    </label>
  );

  const background = (
    <div className="he-field">
      <span>Background Image</span>
      <div className="he-media">
        <div className="he-thumb">
          {value.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={value.image} alt="Selected background" />
            : <small><ImageIcon size={22} aria-hidden="true" />No banner image</small>}
        </div>
        <label className="he-btn">
          <CloudUpload size={17} aria-hidden="true" />Change Image
          <input className="he-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={!all || busy}
            onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button type="button" className="he-btn" onClick={() => setPicking(!picking)}><Images size={17} />{picking ? 'Close library' : 'Library'}</button>
        <button type="button" className="he-btn he-danger" aria-label="Remove image" title="Remove image" disabled={!value.image} onClick={() => set('image', '')}><Trash2 size={18} /></button>
      </div>
      <small>JPG, PNG or WebP, under 3 MB.</small>
      {picking && <MediaLibrary onPick={(url) => { set('image', url); setPicking(false); }} />}
    </div>
  );

  return (
    <div className="he he-lg he-xl">
      <header className="he-head">
        <div>
          <h1>{pages ? 'Page Content Management' : 'Hero Section Management'}</h1>
          <p>{pages ? 'Edit the heading, introduction and content of each public page.' : 'Customize the hero section for each public page.'}</p>
        </div>
      </header>

      <div className="he-bar">
        <label className="he-field he-select">
          <span>Select Page</span>
          <select value={page} onChange={(e) => { setPage(e.target.value); setTab('General Settings'); setPicking(false); setMessage(''); }}>
            {OPTIONS.filter(([s]) => !pages || s !== 'home').map(([s, n]) => <option key={s} value={s}>{n}</option>)}
          </select>
        </label>
        <div className="he-actions">
          <a className="he-btn" href={home ? '/' : `/${page}`} target="_blank" rel="noreferrer" title="Opens the published page"><Eye size={18} />Preview</a>
          <button type="button" className="he-btn he-primary" disabled={!all || busy} onClick={publish}>{busy ? 'Working…' : 'Publish Changes'}</button>
        </div>
      </div>

      {message && <p className={`he-alert${failed ? ' err' : ''}`} role="status">{message}</p>}

      <div className="he-body">
        <nav className="he-tabs" aria-label="Settings">
          {tabs.map((t) => (
            <button key={t} type="button" aria-current={tab === t} onClick={() => { setTab(t); setPicking(false); }}>{t}</button>
          ))}
        </nav>
        <section className="he-card">
          {tab === 'General Settings' && (home ? <>
            {field('line1', 'Hero Title (line 1)')}
            {field('line2', 'Hero Title (line 2)')}
            {field('line3', 'Hero Title (line 3)')}
            {field('kicker', 'Hero Subtitle', 'Blank shows the election title')}
            {field('lead', 'Hero Description')}
            {background}
          </> : <>
            {field('title', 'Hero Title')}
            {field('intro', 'Hero Description')}
            {background}
          </>)}
          {tab === 'Background' && background}
          {tab === 'Buttons' && <>
            {field('primaryLabel', 'Main button text')}
            {field('primaryLink', 'Main button link')}
            {field('secondaryLabel', 'Second button text')}
            {field('secondaryLink', 'Second button link')}
          </>}
          {tab === 'Page Content' && extra.map((f) => {
            const Preview = f.type === 'icon' ? Lucide[(value[f.key] || f.original) as keyof typeof Lucide] as LucideIcon : null;
            return (
              <label key={f.key} className="he-field">
                <span>{f.label} {Preview && <Preview size={16} aria-hidden="true" />}</span>
                {f.type === 'icon'
                  ? <select value={value[f.key] ?? ''} disabled={!all} onChange={(e) => set(f.key, e.target.value)}>
                      <option value="">Original ({f.original})</option>
                      {ICON_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  : f.type === 'long'
                    ? <textarea rows={3} placeholder={f.original} value={value[f.key] ?? ''} disabled={!all} onChange={(e) => set(f.key, e.target.value)} />
                    : <input placeholder={f.original} value={value[f.key] ?? ''} disabled={!all} onChange={(e) => set(f.key, e.target.value)} />}
              </label>
            );
          })}
          {tab === 'Social Media' && all && <SocialEditor value={value.socials} onChange={(v) => set('socials', v)} />}
          <p className="he-hint">Leave a field blank to keep the original website text.</p>
        </section>
      </div>
    </div>
  );
}
