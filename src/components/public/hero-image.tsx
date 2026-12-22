'use client';

import {useState} from 'react';
import './hero-image.css';

/** Uploaded hero banner. Renders nothing when there is no image, so the plain hero colour shows. */
export default function HeroImage({slot, src}: {slot: string; src?: string}) {
  const url = src || `/site-media/hero/${slot}`;
  const [failed, setFailed] = useState('');
  if (failed === url) return null;
  return (
    <div className="hero-media" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" onError={() => setFailed(url)}
        ref={el => { if (el?.complete && !el.naturalWidth) setFailed(url); }} />
    </div>
  );
}
