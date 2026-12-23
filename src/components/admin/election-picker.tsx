'use client';
import { useEffect, useState } from 'react';
import { api, STATUS_LABEL } from './api';

export type Election = { id: string; title: string; status: string };

/** Loads the school's elections, optionally limited to some statuses, and selects the first. */
export function useElections(statuses?: string) {
  const [list, setList] = useState<Election[]>([]);
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    api('GET', '/api/admin/elections').then((r) => {
      if (!r.ok) { setError(r.error); return; }
      const found = (r.data.elections as Election[]).filter((e) => !statuses || statuses.split(',').includes(e.status));
      setList(found);
      const wanted = new URLSearchParams(window.location.search).get('election');
      setId(found.find((e) => e.id === wanted)?.id ?? found[0]?.id ?? '');
    });
  }, [statuses]);
  return { list, id, setId, error, current: list.find((e) => e.id === id) };
}

export function ElectionSelect({ list, id, setId }: { list: Election[]; id: string; setId: (v: string) => void }) {
  return (
    <select className="sm-input" aria-label="Election" value={id} onChange={(e) => setId(e.target.value)}>
      {!list.length && <option value="">No elections available</option>}
      {list.map((e) => <option key={e.id} value={e.id}>{e.title} ({STATUS_LABEL[e.status] ?? e.status})</option>)}
    </select>
  );
}
