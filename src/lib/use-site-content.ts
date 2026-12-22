'use client';
import { useEffect, useState } from 'react';
import type { Content } from './site-content';

/** Saved website text for one section. Empty until loaded, so the built-in design text shows. */
export function useSiteContent(key: string): Content {
  const [value, setValue] = useState<Content>({});
  useEffect(() => {
    let live = true;
    fetch('/api/site-content', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => { if (live) setValue(d.content?.[key] ?? {}); })
      .catch(() => {});
    return () => { live = false; };
  }, [key]);
  return value;
}
