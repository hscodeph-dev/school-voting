'use client';
import { useState, type ReactNode } from 'react';
import { BarChart3, Building2, CircleHelp, FileText, Headset, Heart, Mail, MapPin, PanelTop, Search, Send, Star, Target, type LucideIcon } from 'lucide-react';
import type { Field } from '@/lib/editable-content';

type Section = { name: string; hint: string; icon: LucideIcon; keys: (f: Field) => boolean };
const by = (name: string, icon: LucideIcon, match: RegExp, hint: string): Section => ({ name, icon, hint, keys: (f) => match.test(f.key) });
const PRESETS: Record<string, Section[]> = {
  'contact-us': [
    by('Header', PanelTop, /^(kicker|lead)$/, 'Small heading and description at the top of the page.'),
    by('Highlights', Headset, /^highlight/, 'The three short highlights with icons.'),
    by('Message form', Mail, /^form/, 'Heading and introduction above the contact form.'),
    by('FAQ', CircleHelp, /^(faq|[qa]\d)/, 'Heading, questions and answers. Open a question to edit it.'),
    by('Organizer', Building2, /^(org|school)/, 'Used on every public page that shows the organizer. Edit it here only.'),
    by('Visit us', MapPin, /^(visit|address)/, 'Office visit text and the address used for the map.'),
    by('Other ways', Send, /^(others|generalEmail)/, 'Other channels and the general email.'),
  ],
  about: [
    by('Header', PanelTop, /^(kicker|quote)$/, 'Small heading and quote at the top of the page.'),
    by('Mission and vision', Target, /^(mission|vision)/, 'Your mission and vision blocks.'),
    by('Values', Heart, /^value/, 'The values heading and each value.'),
    by('Statistics', BarChart3, /^stat/, 'The figures shown on the page.'),
    by('Why and features', Star, /^(why|feature)/, 'Why this system, and each feature.'),
  ],
  'live-results': [by('Page text', PanelTop, /./, 'Headings and notes on the results page.')],
};

// Privacy, Terms and FAQ: one section per "id." prefix, named from the field label.
function sectionsFor(slug: string, fields: Field[]): Section[] {
  const preset = PRESETS[slug];
  const made: Section[] = preset ? [...preset] : [...new Set(fields.filter((f) => f.key.includes('.')).map((f) => f.key.split('.')[0]))]
    .map((id) => ({ name: fields.find((f) => f.key.startsWith(`${id}.`))!.label.split(':')[0], icon: FileText,
      hint: 'Text for this section of the page.', keys: (f: Field) => f.key.startsWith(`${id}.`) }));
  const known = [...made];
  const rest = (f: Field) => !known.some((s) => s.keys(f));
  if (fields.some(rest)) made.push({ name: 'Page details', icon: PanelTop, hint: 'Other text on this page.', keys: rest });
  return made;
}

// Related fields (a question and answer, one value, one statistic) are edited together.
const KINDS: [RegExp, string][] = [
  [/^highlight(\d+)/, 'Highlight'], [/^value(\d+)/, 'Value'], [/^stat(\d+)/, 'Statistic'], [/^feature(\d+)/, 'Feature'],
  [/(?:^|\.)[qa](\d+)$/, 'Question'], [/\.row(\d+)[ab]$/, 'Row'],
];
function group(f: Field) {
  for (const [match, kind] of KINDS) {
    const n = f.key.match(match)?.[1];
    if (n !== undefined) return { id: `${kind}${n}`, kind, n: Number(n) };
  }
  return null;
}

type Props = { extra?: Record<string, ReactNode>; slug: string; fields: Field[]; value: Record<string, string | undefined>; render: (f: Field) => ReactNode };

export default function PageSections({ slug, fields, value, render, extra }: Props) {
  const sections = sectionsFor(slug, fields);
  const [active, setActive] = useState(sections[0].name);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const section = sections.find((s) => s.name === active) ?? sections[0];
  const list = fields.filter((f) => q
    ? `${f.label} ${f.original} ${value[f.key] ?? ''}`.toLowerCase().includes(q)
    : section.keys(f));
  const groups = q ? [] : [...new Map(list.flatMap((f) => { const g = group(f); return g ? [[g.id, g] as const] : []; })).values()];
  const single = q ? list : list.filter((f) => !group(f));
  return (
    <div className="he-sections">
      <label className="he-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" aria-label="Search fields" placeholder="Search any text on this page" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <nav className="he-chips" aria-label="Page sections">
        {sections.map(({ name, icon: Icon }) => (
          <button key={name} type="button" aria-current={!q && active === name} onClick={() => { setActive(name); setQuery(''); }}>
            <Icon size={16} aria-hidden="true" />{name}
          </button>
        ))}
      </nav>
      <div className="he-panel">
        <h2>{q ? 'Search results' : section.name}</h2>
        <p className="he-hint">{q ? `${list.length} matching field${list.length === 1 ? '' : 's'}` : section.hint}</p>
      </div>
      {!q && extra?.[section.name]}
      {single.length > 0 && <div className="he-grid">{single.map(render)}</div>}
      {groups.map(({ id, kind, n }) => {
        const items = list.filter((f) => group(f)?.id === id);
        const main = items.find((f) => kind === 'Question' || /(Title|Label)$/.test(f.key));
        const text = main ? value[main.key] || main.original : '';
        return (
          <details key={`${section.name}${id}`} className="he-item" open={kind === 'Highlight'}>
            <summary>{kind === 'Question' ? text : `${kind} ${n + 1}${text ? `: ${text}` : ''}`}</summary>
            <div className="he-grid">{items.map(render)}</div>
          </details>
        );
      })}
    </div>
  );
}
