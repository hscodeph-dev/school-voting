'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import Link from 'next/link';
import type {ComponentType, ReactNode} from 'react';
import {
  BarChart3, CircleCheck, Clock, GraduationCap, Headset, Lock, Mail, MapPin,
  Monitor, Phone, Send, ShieldCheck, User, Users,
} from 'lucide-react';
import './about-page.css';
import './about-mobile.css';
import {FIELDS, ICON_NAMES} from '@/lib/editable-content';
import * as Lucide from 'lucide-react';
import HeroImage from './hero-image';

type Icon = ComponentType<{size?: number}>;

export default function AboutPage() {
  const cms = useSiteContent('page:about');
  const c = (key: string) => cms[key] || FIELDS.about.find((f) => f.key === key)?.original || '';
  const ic = (key: string): Icon => (ICON_NAMES.includes(c(key)) ? Lucide[c(key) as keyof typeof Lucide] as Icon : Lucide.Star);
  const VALUES = [0, 1, 2, 3].map((i) => [c(`value${i}Title`), c(`value${i}Text`)]);
  const STATS = [0, 1, 2, 3].map((i) => ({icon: ic(`stat${i}Icon`), value: c(`stat${i}Value`), label: c(`stat${i}Label`), note: c(`stat${i}Note`)}));
  const FEATURES = [0, 1, 2, 3].map((i) => ({icon: ic(`feature${i}Icon`), title: c(`feature${i}Title`), short: c(`feature${i}Short`), text: c(`feature${i}Text`)}));
  const ORGANIZER = {name: c('orgName'), position: c('orgPosition'), office: c('orgOffice'), phone: c('orgPhone'), email: c('orgEmail'), room: c('orgRoom'), hours: c('orgHours')};
  const Mission = ic('missionIcon'), Vision = ic('visionIcon'), Values = ic('valuesIcon');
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
            <span className="ab-circle"><Mission size={34} /></span>
            <div>
              <h2>{c('missionTitle')}</h2>
              <p>{c('missionText')}</p>
            </div>
          </article>
          <article className="ab-panel">
            <span className="ab-circle"><Vision size={34} /></span>
            <div>
              <h2>{c('visionTitle')}</h2>
              <p>{c('visionText')}</p>
            </div>
          </article>
          <article className="ab-panel">
            <span className="ab-circle"><Values size={34} /></span>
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

        {/* Organizer bar */}
        <section className="ab-organizer">
          <div className="ab-org-title">
            <Headset size={54} />
            <div>
              <h2>{c('orgTitle')}</h2>
              <p>{c('orgText')}</p>
            </div>
          </div>
          <div className="ab-org-person">
            <Image src="/about/organizer.jpg" alt={ORGANIZER.name} width={70} height={70} className="ab-org-photo" />
            <div>
              <strong>{ORGANIZER.name}</strong>
              <span>{ORGANIZER.position}</span>
              <span>{ORGANIZER.office}</span>
            </div>
          </div>
          <ul className="ab-org-contact">
            <OrgLine icon={Phone}><a href={`tel:${ORGANIZER.phone.replace(/\D/g, '')}`}>{ORGANIZER.phone}</a></OrgLine>
            <OrgLine icon={Mail}><a href={`mailto:${ORGANIZER.email}`}>{ORGANIZER.email}</a></OrgLine>
            <OrgLine icon={MapPin}><span>{ORGANIZER.room}</span></OrgLine>
            <OrgLine icon={Clock}><span>{ORGANIZER.hours}</span></OrgLine>
          </ul>
          <div className="ab-org-cta">
            <Link href="/contact-us" className="ab-btn"><Send size={18} /> Contact Us</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function OrgLine({icon: I, children}: {icon: Icon; children: ReactNode}) {
  return (
    <li>
      <I size={16} />
      {children}
    </li>
  );
}
