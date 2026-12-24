'use client';
import { useEffect, useSyncExternalStore } from 'react';
import type { Content } from './site-content';

// Saved text is remembered between pages (and reloads), so the header does not blink while it is fetched again.
const STORE = 'site-content';
const EMPTY: Content = {};
const listeners = new Set<() => void>();
let cache: Record<string, Content> | null = null;

function read() {
  if (!cache) {
    try { cache = JSON.parse(localStorage.getItem(STORE) || '{}') ?? {}; } catch { cache = {}; }
  }
  return cache!;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Saved website text for one section. Empty until first loaded, so the built-in design text shows. */
export function useSiteContent(key: string): Content {
  const value = useSyncExternalStore(subscribe, () => read()[key] ?? EMPTY, () => EMPTY);
  useEffect(() => {
    fetch('/api/site-content', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        cache = d.content ?? {};
        try { localStorage.setItem(STORE, JSON.stringify(cache)); } catch { /* storage is off */ }
        listeners.forEach((l) => l());
      })
      .catch(() => {});
  }, [key]);
  return value;
}
