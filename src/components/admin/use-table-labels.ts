import { useEffect, type RefObject } from 'react';

/** Copies each column heading onto its cells, so mobile.css can show tables as labelled cards. */
export default function useTableLabels(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const label = () => {
      for (const table of element.querySelectorAll('table')) {
        const headings = [...table.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '');
        for (const row of table.querySelectorAll('tbody tr')) {
          [...row.children].forEach((cell, i) => {
            const text = cell.hasAttribute('colspan') ? '' : headings[i] ?? '';
            if (cell.getAttribute('data-label') !== text) cell.setAttribute('data-label', text);
          });
        }
      }
    };
    label();
    // Attribute changes are not observed, so setting data-label cannot retrigger this.
    const observer = new MutationObserver(label);
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [root]);
}
