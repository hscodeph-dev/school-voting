'use client';
import { useEffect, useState } from 'react';
import { PAGES, type Content } from '@/lib/site-content';
import { Check, CloudUpload, FileText, ImageIcon, Images, Palette, PencilLine, RotateCcw, type LucideIcon } from 'lucide-react';
import { CardHead, PageHeader } from '@/components/admin/admin-ui';
import * as Lucide from 'lucide-react';
import { FIELDS, ICON_NAMES } from '@/lib/editable-content';
import MediaLibrary from './media-library';
import SocialEditor from './social-editor';

const HERO = [
  ['kicker', 'Small heading (blank shows the election title)'], ['line1', 'Headline line 1'], ['line2', 'Headline line 2'],
  ['line3', 'Headline line 3'], ['lead', 'Description'], ['primaryLabel', 'Main button text'], ['primaryLink', 'Main button link'],
  ['secondaryLabel', 'Second button text'], ['secondaryLink', 'Second button link'],
];
const BRAND = [['name', 'Site name'], ['tagline', 'Tagline (desktop header)']];
const PAGE = [['title', 'Page heading'], ['intro', 'Introduction']];
const HEADER: Record<'hero' | 'pages' | 'branding', { title: string; icon: LucideIcon; text: string }> = {
  hero: { title: 'Hero Section Management', icon: ImageIcon, text: 'Edit the headline, buttons and banner at the top of the home page.' },
  pages: { title: 'Page Content Management', icon: FileText, text: 'Edit the heading, introduction and banner of each public page.' },
  branding: { title: 'Website Branding', icon: Palette, text: 'Set the site name, tagline and logo shown on the public website.' },
};

export default function ContentEditor({ mode }: { mode: 'hero' | 'pages' | 'branding' }) {
  const [all, setAll] = useState<Record<string, Content> | null>(null);
  const [slug, setSlug] = useState<string>(PAGES[0][0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const key = mode === 'pages' ? `page:${slug}` : mode;
  const imageField = mode === 'branding' ? 'logo' : 'image';
  const { title, icon, text } = HEADER[mode];
  const imageLabel = mode === 'branding' ? 'Logo' : 'Banner image';
  const [failed, setFailed] = useState(false);
  const value = all?.[key] ?? {};
  const set = (name: string, v: string) => setAll((s) => ({ ...s, [key]: { ...s?.[key], [name]: v } }));

  useEffect(() => {
    fetch('/api/admin/site-content', { cache: 'no-store' })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw Error(d.error);
        const wanted = new URLSearchParams(window.location.search).get('page');
        if (PAGES.some(([s]) => s === wanted)) setSlug(wanted as string);
        setAll(d.content);
      })
      .catch((e) => { setMessage(e.message || 'Could not load content.'); setFailed(true); });
  }, []);

  async function send(init: RequestInit, done: string) {
    setBusy(true); setMessage('');
    try {
      const r = await fetch('/api/admin/site-content', init);
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setMessage(done);
      setFailed(false);
      return d;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Something went wrong.');
      setFailed(true);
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
    <div className="sm-page">
      <PageHeader icon={icon} title={title}>{text}</PageHeader>

      {message && <p className={`sm-alert ${failed ? 'err' : 'ok'}`} role="status">{message}</p>}

      {mode === 'pages' && (
        <div className="ui-tabs" role="group" aria-label="Page">
          {PAGES.map(([s, name]) => (
            <button key={s} type="button" aria-pressed={slug === s} onClick={() => { setSlug(s); setMessage(''); setPicking(false); }}>{name}</button>
          ))}
        </div>
      )}

      <div className="ui-split">
        <section className="sm-card sm-card-accent">
          <CardHead icon={PencilLine} title="Text" text="Leave a field blank to keep the original website text." />
          <div className="ui-fields">
            {(mode === 'hero' ? HERO : mode === 'branding' ? BRAND : PAGE).map(([name, label]) => {
              const long = name === 'lead' || name === 'intro';
              return (
                <label key={name} className={long || name === 'kicker' || mode !== 'hero' ? 'sm-field wide' : 'sm-field'}>
                  <span className="sm-label">{label}</span>
                  {long
                    ? <textarea className="sm-input" rows={3} value={value[name] ?? ''} onChange={(e) => set(name, e.target.value)} />
                    : <input className="sm-input" value={value[name] ?? ''} onChange={(e) => set(name, e.target.value)} />}
                </label>
              );
            })}
            {mode === 'pages' && FIELDS[slug]?.map((f) => {
              const Preview = f.type === 'icon' ? Lucide[(value[f.key] || f.original) as keyof typeof Lucide] as LucideIcon : null;
              return (
                <label key={f.key} className="sm-field wide">
                  <span className="sm-label">{f.label} {Preview && <Preview size={16} aria-hidden="true" />}</span>
                  {f.type === 'icon'
                    ? <select className="sm-input" value={value[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)}>
                        <option value="">Original ({f.original})</option>
                        {ICON_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    : f.type === 'long'
                      ? <textarea className="sm-input" rows={3} placeholder={f.original} value={value[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                      : <input className="sm-input" placeholder={f.original} value={value[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />}
                </label>
              );
            })}
            {mode === 'pages' && slug === 'contact-us' && <SocialEditor value={value.socials} onChange={(v) => set('socials', v)} />}
          </div>
        </section>

        <section className="sm-card">
          <CardHead icon={ImageIcon} title={imageLabel} text="JPG, PNG or WebP, under 3 MB." />
          <div className="ui-preview">
            {value[imageField]
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={value[imageField]} alt="Selected image preview" />
              : <span><ImageIcon size={34} aria-hidden="true" />Using the original {imageLabel.toLowerCase()}</span>}
          </div>
          <div className="ui-row">
            <label className="sm-file-btn">
              <CloudUpload size={18} aria-hidden="true" />Upload
              <input className="sm-file-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
                onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button type="button" className="sm-btn sm-btn-clear" onClick={() => setPicking(!picking)}><Images size={17} />{picking ? 'Close library' : 'Choose from library'}</button>
            {value[imageField] && (
              <button type="button" className="sm-btn sm-btn-clear" onClick={() => set(imageField, '')}><RotateCcw size={17} />Use original</button>
            )}
          </div>
          {picking && <MediaLibrary onPick={(url) => { set(imageField, url); setPicking(false); }} />}
        </section>
      </div>

      <div className="ui-actions">
        <span className="ui-hint">Changes go live when you save.</span>
        <button type="button" className="sm-btn sm-btn-primary" disabled={!all || busy} onClick={save}><Check size={18} />{busy ? 'Working…' : 'Save changes'}</button>
      </div>
    </div>
  );
}
