'use client';
import { Plus, Trash2 } from 'lucide-react';
import { MAX_SOCIALS, PLATFORMS, parseSocials, type Social } from '@/lib/social-links';

export default function SocialEditor({ value, onChange, defaults }: { value?: string; onChange: (v: string) => void; defaults?: Social[] }) {
  // With defaults, the original icons are listed so each one can be edited or removed.
  const list = parseSocials(value) ?? defaults ?? [];
  const save = (next: Social[]) => onChange(JSON.stringify(next));
  const edit = (i: number, patch: Partial<Social>) => save(list.map((s, n) => (n === i ? { ...s, ...patch } : s)));

  return (
    <div className="sm-field wide">
      <span className="sm-label">Social media links</span>
      <span className="ui-hint">
        {defaults
          ? 'These icons appear in the header of every public page. Give each one a link, or remove it.'
          : value ? 'These links replace the original ones.' : 'The original links show until you add your own. Include every link you want to appear.'} Links must start with https://
      </span>
      {list.map((s, i) => (
        <div key={i} className="ui-row">
          <select className="sm-input" aria-label="Platform" value={s.platform} onChange={(e) => edit(i, { platform: e.target.value })}>
            {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
          </select>
          <input className="sm-input" aria-label="Name shown" placeholder="Name shown, e.g. @school" maxLength={80} value={s.handle} onChange={(e) => edit(i, { handle: e.target.value })} />
          <input className="sm-input" aria-label="Link" placeholder="https://..." maxLength={250} value={s.url} onChange={(e) => edit(i, { url: e.target.value })} />
          <button type="button" className="sm-btn sm-btn-clear" onClick={() => save(list.filter((_, n) => n !== i))}><Trash2 size={17} />Remove</button>
        </div>
      ))}
      <div className="ui-row">
        <button type="button" className="sm-btn sm-btn-clear" disabled={list.length >= MAX_SOCIALS}
          onClick={() => save([...list, { platform: 'Facebook', handle: '', url: '' }])}><Plus size={17} />Add social media</button>
        {value && <button type="button" className="sm-btn sm-btn-clear" onClick={() => onChange('')}>Use original links</button>}
      </div>
    </div>
  );
}
