'use client';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

/** Width the admin pages are designed at. Content is scaled from this width to fit the window. */
export const DESIGN_WIDTH = 1600;

/**
 * Draws its children at DESIGN_WIDTH and scales them with CSS zoom so they fill the
 * available width. The layout stays the same at every window size.
 */
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function FitToDesign({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useBeforePaint(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    const fit = () => {
      // Phones and small tablets get the real responsive layout instead of a shrunken desktop.
      content.style.zoom = window.innerWidth <= 850 ? '' : String(box.clientWidth / DESIGN_WIDTH);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sa-fit" ref={outer}>
      <div className="sa-fit-inner" ref={inner}>
        {children}
      </div>
    </div>
  );
}
