'use client';
import { useEffect, useState } from 'react';
import * as Lucide from 'lucide-react';
import { CloudUpload, Eye, ImageIcon, Images, Trash2, type LucideIcon } from 'lucide-react';
import { NO_PHOTO, PAGES, type Content } from '@/lib/site-content';
import { FIELDS, ICON_NAMES, type Field } from '@/lib/editable-content';
import MediaLibrary from './media-library';
import SocialEditor from './social-editor';
import { DEFAULT_HEADER_SOCIALS } from '@/lib/social-links';
import PageSections from './page-sections';
import '@/components/admin/admin-ui.css';
import './hero-editor.css';

const API = '/api/admin/site-content';

export default function PageEditor() {
  const [all, setAll] = useState<Record<string, Content> | null>(null);
  const [slug, setSlug] = useState<string>(PAGES[0][0]);
  const [tab, setTab] = useState('General Settings');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const isHeader = slug === 'header';
  const key = isHeader ? 'header' : `page:${slug}`;
  const value: Content = all?.[key] ?? {};
  const set = (name: string, v: string) => { setMessage(''); setAll((s) => ({ ...s, [key]: { ...s?.[key], [name]: v } })); };
  const report = (text: string, error = false) => { setMessage(text); setFailed(error); };
  const tabs = isHeader ? ['Social Media'] : ['General Settings', 'Background', ...(FIELDS[slug]?.length ? ['Page Content'] : []), ...(slug === 'contact-us' ? ['Social Media'] : [])];

  useEffect(() => {
    fetch(API, { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json(); if (!r.ok) throw Error(d.error);
        const wanted = new URLSearchParams(window.location.search).get('page');
        if (wanted === 'header') { setSlug(wanted); setTab('Social Media'); }
        else if (PAGES.some(([s]) => s === wanted)) setSlug(wanted as string);
        setAll(d.content);
      })
      .catch((e) => report(e.message || 'Could not load content.', true));
  }, []);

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
  async function upload(file?: File, field = 'image') {
    if (!file) return;
    const body = new FormData(); body.set('file', file);
    const d = await send({ method: 'POST', body }, 'Image uploaded. Publish to show it on the website.');
    if (d?.url) set(field, d.url);
  }
  const publish = () => send({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, value }) }, 'Published. The public website is updated.');

  const render = (f: Field) => {
    const Icon = f.type === 'icon' ? Lucide[(value[f.key] || f.original) as keyof typeof Lucide] as LucideIcon : null;
    return (
      <label key={`${slug}:${f.key}`} className={f.type === 'long' ? 'he-field he-wide' : 'he-field'}>
        <span>{f.label} {Icon && <Icon size={16} aria-hidden="true" />}</span>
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
  };

  const photo = value.orgPhoto;
  const photoControl = (
    <div className="he-field">
      <span>Organizer profile picture</span>
      <div className="he-media">
        <div className="he-avatar">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo || '/organizer-placeholder.svg'} alt="Organizer profile" />
        </div>
        <label className="he-btn">
          <CloudUpload size={17} aria-hidden="true" />Upload photo
          <input className="he-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={!all || busy}
            onChange={(e) => { void upload(e.target.files?.[0], 'orgPhoto'); e.target.value = ''; }} />
        </label>
        <button type="button" className="he-btn he-danger" disabled={!all || busy || photo === NO_PHOTO} onClick={() => set('orgPhoto', NO_PHOTO)}><Trash2 size={18} />Remove</button>
      </div>
      <small>Square JPG, PNG or WebP, under 3 MB. Publish to show the change.</small>
    </div>
  );

  return (
    <div className="he he-lg he-xl">
      <header className="he-head">
        <div>
          <h1>Page Content Management</h1>
          <p>Edit the heading, content and banner of each public page.</p>
        </div>
      </header>

      <div className="he-bar">
        <label className="he-field he-select">
          <span>Select Page</span>
          <select value={slug} onChange={(e) => { setSlug(e.target.value); setTab(e.target.value === 'header' ? 'Social Media' : 'General Settings'); setPicking(false); setMessage(''); }}>
            <option value="header">Header Social Media (all pages)</option>
            {PAGES.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
          </select>
        </label>
        <div className="he-actions">
          <a className="he-btn" href={isHeader ? '/' : `/${slug}`} target="_blank" rel="noreferrer" title="Opens the published page"><Eye size={18} />Preview</a>
          <button type="button" className="he-btn he-primary" disabled={!all || busy} onClick={publish}>{busy ? 'Working…' : 'Publish Changes'}</button>
        </div>
      </div>

      {message && <p className={`he-alert${failed ? ' err' : ''}`} role="status">{message}</p>}

      <div className="he-body">
        <nav className="he-tabs" aria-label="Page settings">
          {tabs.map((t) => (
            <button key={t} type="button" aria-current={tab === t} onClick={() => { setTab(t); setPicking(false); }}>{t}</button>
          ))}
        </nav>
        <section className="he-card">
          {tab === 'General Settings' && <>
            <label className="he-field">
              <span>Page heading</span>
              <input value={value.title ?? ''} disabled={!all} onChange={(e) => set('title', e.target.value)} />
            </label>
            <label className="he-field">
              <span>Introduction</span>
              <textarea rows={4} value={value.intro ?? ''} disabled={!all} onChange={(e) => set('intro', e.target.value)} />
            </label>
          </>}

          {tab === 'Background' && (
            <div className="he-field">
              <span>Banner image</span>
              <div className="he-media">
                <div className="he-thumb">
                  {value.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={value.image} alt="Selected banner" />
                    : <small><ImageIcon size={22} aria-hidden="true" />No banner image</small>}
                </div>
                <label className="he-btn">
                  <CloudUpload size={17} aria-hidden="true" />Change Image
                  <input className="he-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={!all || busy}
                    onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                <button type="button" className="he-btn" disabled={!all} onClick={() => setPicking(!picking)}><Images size={17} />{picking ? 'Close library' : 'Library'}</button>
                <button type="button" className="he-btn he-danger" aria-label="Remove image" title="Remove image" disabled={!value.image} onClick={() => set('image', '')}><Trash2 size={18} /></button>
              </div>
              <small>JPG, PNG or WebP, under 3 MB.</small>
              {picking && <MediaLibrary onPick={(url) => { set('image', url); setPicking(false); }} />}
            </div>
          )}

          {tab === 'Page Content' && FIELDS[slug] && <PageSections key={slug} slug={slug} fields={FIELDS[slug]} value={value} render={render} extra={slug === 'contact-us' ? { Organizer: photoControl } : undefined} />}

          {tab === 'Social Media' && slug === 'contact-us' && <SocialEditor value={value.socials} onChange={(v) => set('socials', v)} />}

          {isHeader && <SocialEditor value={value.socials} defaults={DEFAULT_HEADER_SOCIALS} onChange={(v) => set('socials', v)} />}

          {!isHeader && <p className="he-hint">Leave a field blank to keep the original website text.</p>}
        </section>
      </div>
    </div>
  );
}
