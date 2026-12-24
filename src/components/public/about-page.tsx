'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import {createElement, useEffect, useState, type ComponentType} from 'react';
import {CircleCheck} from 'lucide-react';
import './about-page.css';
import './about-mobile.css';
import './about-desktop.css';
import {FIELDS, ICON_NAMES} from '@/lib/editable-content';
import * as Lucide from 'lucide-react';
import HeroImage from './hero-image';

type Icon = ComponentType<{size?: number}>;
type LiveStats = {election: {schoolYear: string | null} | null; eligible?: number; voted?: number; totalElections: number};

/** Current turnout and election totals. Stays null (shown as dashes) until real numbers arrive. */
function useLiveStats() {
  const [data, setData] = useState<LiveStats | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => fetch('/api/home-stats', {cache: 'no-store'})
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live && d) setData(d as LiveStats); })
      .catch(() => {});
    load();
    const poll = setInterval(load, 20000);
    return () => { live = false; clearInterval(poll); };
  }, []);
  return data;
}

export default function AboutPage() {
  const cms = useSiteContent('page:about');
  const c = (key: string) => cms[key] || FIELDS.about.find((f) => f.key === key)?.original || '';
  const ic = (key: string): Icon => (ICON_NAMES.includes(c(key)) ? Lucide[c(key) as keyof typeof Lucide] as Icon : Lucide.Star);
  const VALUES = [0, 1, 2, 3].map((i) => [c(`value${i}Title`), c(`value${i}Text`)]);
  const data = useLiveStats();
  const year = data?.election?.schoolYear;
  const {eligible, voted} = data ?? {};
  const turnout = eligible && voted != null ? Math.round((voted / eligible) * 1000) / 10 : 0;
  // Statistic 3 (Secure & Verified) is a statement, so it still comes from the website editor.
  const LIVE: Record<number, [string, string]> = {
    0: [eligible?.toLocaleString() ?? '—', year ? `For SY ${year}` : 'Current election'],
    1: [data?.totalElections.toLocaleString() ?? '—', year ? 'This school year' : 'Published elections'],
    3: [voted?.toLocaleString() ?? '—', voted != null ? `${turnout}% voter turnout` : 'Voter turnout'],
  };
  const STATS = [0, 1, 2, 3].map((i) => ({icon: ic(`stat${i}Icon`), value: LIVE[i]?.[0] ?? c(`stat${i}Value`), label: c(`stat${i}Label`), note: LIVE[i]?.[1] ?? c(`stat${i}Note`)}));
  const FEATURES = [0, 1, 2, 3].map((i) => ({icon: ic(`feature${i}Icon`), title: c(`feature${i}Title`), short: c(`feature${i}Short`), text: c(`feature${i}Text`)}));
  return (
    <div className="ab">
      {/* Hero: photo at its natural size on the right; handwriting and fades are positioned in photo coordinates. */}
      <section className="ab-hero">
        <HeroImage slot="about" src={cms.image} />
        <div className="ab-wrap ab-hero-inner">
          <p className="ab-kicker">{c('kicker')}</p>
          <h1>{cms.title || <><span>Empowering</span><span className="ab-accent">Student Voices</span></>}</h1>
          <p className="ab-lead">{cms.intro || <>
            School Voting is a modern, secure, and transparent online voting platform designed to strengthen
            student participation and leadership in our school.
          </>}</p>
          <p className="ab-quote">{c('quote')}</p>
          <span className="ab-bar" aria-hidden="true" />
        </div>
      </section>

      <div className="ab-wrap ab-body">
        {/* Mission / Vision / Values */}
        <section className="ab-three">
          <article className="ab-panel">
            <span className="ab-circle">{createElement(ic('missionIcon'), {size: 34})}</span>
            <div>
              <h2>{c('missionTitle')}</h2>
              <p>{c('missionText')}</p>
            </div>
          </article>
          <article className="ab-panel">
            <span className="ab-circle">{createElement(ic('visionIcon'), {size: 34})}</span>
            <div>
              <h2>{c('visionTitle')}</h2>
              <p>{c('visionText')}</p>
            </div>
          </article>
          <article className="ab-panel">
            <span className="ab-circle">{createElement(ic('valuesIcon'), {size: 34})}</span>
            <div>
              <h2>{c('valuesTitle')}</h2>
              <ul className="ab-values">
                {VALUES.map(([t, d]) => (
                  <li key={t}><CircleCheck size={16} /><span><b>{t}</b> {d}</span></li>
                ))}
              </ul>
            </div>
          </article>
        </section>

        {/* Stats */}
        <section className="ab-stats">
          {STATS.map(({icon: I, value, label, note}) => (
            <div className="ab-stat" key={label}>
              <span className="ab-circle sm"><I size={30} /></span>
              <div>
                <strong>{value}</strong>
                <span className="ab-stat-label">{label}</span>
                <small>{note}</small>
              </div>
            </div>
          ))}
        </section>

        {/* Why School Voting */}
        <section className="ab-why">
          <div className="ab-why-main">
            <header className="ab-why-head">
              <h2>{c('whyTitle')}</h2>
              <p>{c('whyText')}</p>
            </header>
            <div className="ab-features">
              {FEATURES.map(({icon: I, title, short, text}) => (
                <div className="ab-feature" key={title}>
                  <span className="ab-circle sm"><I size={24} /></span>
                  <h3>{title}</h3>
                  <p className="ab-long">{text}</p>
                  <p className="ab-short">{short}</p>
                </div>
              ))}
            </div>
          </div>
          <figure className="ab-illustration">
            <Image src="/about/students.jpg" alt="" width={419} height={231} className="ab-illustration-img" />
            <p className="ab-script ab-script-3" aria-hidden="true">Better Students<br /><span>A Brighter Tomorrow</span></p>
          </figure>
        </section>

      </div>
    </div>
  );
}
