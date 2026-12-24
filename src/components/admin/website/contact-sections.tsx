'use client';
import { useState, type ReactNode } from 'react';
import { Building2, CircleHelp, Headset, Mail, MapPin, PanelTop, Search, Send, type LucideIcon } from 'lucide-react';
import type { Field } from '@/lib/editable-content';

type Section = { name: string; hint: string; icon: LucideIcon; match: RegExp };
const SECTIONS: Section[] = [
  { name: 'Header', hint: 'Small heading and description at the top of the page.', icon: PanelTop, match: /^(kicker|lead)$/ },
  { name: 'Highlights', hint: 'The three short highlights with icons.', icon: Headset, match: /^highlight/ },
  { name: 'Message form', hint: 'Heading and introduction above the contact form.', icon: Mail, match: /^form/ },
  { name: 'FAQ', hint: 'Heading, questions and answers. Open a question to edit it.', icon: CircleHelp, match: /^(faq|[qa]\d)/ },
  { name: 'Organizer', hint: 'Who students can contact, and where to find them.', icon: Building2, match: /^(org|school)/ },
  { name: 'Visit us', hint: 'Office visit text and the address used for the map.', icon: MapPin, match: /^(visit|address)/ },
  { name: 'Other ways', hint: 'Other channels and the general email.', icon: Send, match: /^(others|generalEmail)/ },
];

type Props = { fields: Field[]; value: Record<string, string | undefined>; render: (f: Field) => ReactNode };

export default function ContactSections({ fields, value, render }: Props) {
  const [active, setActive] = useState(SECTIONS[0].name);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const section = SECTIONS.find((s) => s.name === active) ?? SECTIONS[0];
  const list = fields.filter((f) => q
    ? `${f.label} ${f.original} ${value[f.key] ?? ''}`.toLowerCase().includes(q)
    : section.match.test(f.key));

  // Highlights and questions are edited as small groups.
  const group = (f: Field) => f.key.match(/^highlight(\d)/) ?? f.key.match(/^[qa](\d)$/);
  const grouped = !q && (active === 'Highlights' || active === 'FAQ');
  const ids = grouped ? [...new Set(list.map((f) => group(f)?.[1]).filter((n): n is string => !!n))] : [];
  const single = grouped ? list.filter((f) => !group(f)) : list;

  return (
    <div className="he-sections">
      <label className="he-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" aria-label="Search fields" placeholder="Search any text on this page" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <nav className="he-chips" aria-label="Contact Us sections">
        {SECTIONS.map(({ name, icon: Icon }) => (
          <button key={name} type="button" aria-current={!q && active === name} onClick={() => { setActive(name); setQuery(''); }}>
            <Icon size={16} aria-hidden="true" />{name}
          </button>
        ))}
      </nav>
      <div className="he-panel">
        <h2>{q ? 'Search results' : section.name}</h2>
        <p className="he-hint">{q ? `${list.length} matching field${list.length === 1 ? '' : 's'}` : section.hint}</p>
      </div>
      {single.length > 0 && <div className="he-grid">{single.map(render)}</div>}
      {ids.map((n) => {
        const items = list.filter((f) => group(f)?.[1] === n);
        const faq = active === 'FAQ';
        const first = items[0];
        const title = faq ? value[first.key] || first.original : `Highlight ${Number(n) + 1}`;
        return (
          <details key={`${active}${n}`} className="he-item" open={!faq}>
            <summary>{title}</summary>
            <div className="he-grid">{items.map(render)}</div>
          </details>
        );
      })}
    </div>
  );
}
