'use client';
import { FIELDS } from './editable-content';
import { useSiteContent } from './use-site-content';

/** Organizer details for every public page. Edited in one place: Page Content > Contact Us. */
export function useOrganizer() {
  const saved = useSiteContent('page:contact-us');
  return (key: string): string => saved[key] || FIELDS['contact-us'].find((f) => f.key === key)?.original || '';
}
