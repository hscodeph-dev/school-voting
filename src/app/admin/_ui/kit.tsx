'use client';
import { useEffect, useState } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { api, STATUS_LABEL } from '@/components/admin/api';
import '../students/student-management.css';
import './kit.css';

export type Election = { id: string; title: string; status: string; results_visibility: string; starts_at: string; ends_at: string };

export function PageHeader({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <header className="sm-header">
      <span className="sm-header-icon" aria-hidden="true"><Icon size={36} /></span>
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <span className="sm-dots" aria-hidden="true" />
    </header>
  );
}

export function CardHead({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="sm-records-title">
      <span className="sm-square" aria-hidden="true"><Icon size={24} /></span>
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
    </div>
  );
}

export function Stat({ icon: Icon, tone, label, value }: { icon: LucideIcon; tone: 'blue' | 'green' | 'amber' | 'violet'; label: string; value: number | string }) {
  return (
    <div className="ak-stat">
      <span className={`ak-stat-icon ${tone}`} aria-hidden="true"><Icon size={24} /></span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

/** Loads the school's elections that are in one of the given statuses and keeps one selected. */
export function useElections(statuses: string[]) {
  const [list, setList] = useState<Election[] | null>(null);
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const key = statuses.join(',');
  useEffect(() => {
    let live = true;
    api<{ elections: Election[] }>('GET', '/api/admin/elections').then((r) => {
      if (!live) return;
      if (!r.ok) { setError(r.error); return; }
      const wanted = key.split(',');
      // Keep the status order given by the caller, so the most relevant election is selected first.
      const found = r.data.elections.filter((e) => wanted.includes(e.status)).sort((a, b) => wanted.indexOf(a.status) - wanted.indexOf(b.status));
      setList(found);
      setId((current) => current || found[0]?.id || '');
    });
    return () => { live = false; };
  }, [key, tick]);
  return { list, id, setId, error, selected: list?.find((e) => e.id === id), reload: () => setTick((t) => t + 1) };
}

export function ElectionPicker({ list, id, onChange }: { list: Election[]; id: string; onChange: (id: string) => void }) {
  return (
    <section className="sm-card sm-card-accent ak-picker">
      <label htmlFor="ak-election">Election</label>
      <span className="sm-select-wrap">
        <select id="ak-election" className="sm-input sm-select" value={id} onChange={(e) => onChange(e.target.value)}>
          {list.map((e) => <option key={e.id} value={e.id}>{e.title} ({STATUS_LABEL[e.status]})</option>)}
        </select>
        <ChevronDown size={18} className="sm-select-chevron" aria-hidden="true" />
      </span>
    </section>
  );
}
