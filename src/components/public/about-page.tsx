'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Image from 'next/image';
import Link from 'next/link';
import type {ComponentType, ReactNode} from 'react';
import {
  BarChart3, CircleCheck, Clock, Eye, GraduationCap, Headset, Lock, Mail, MapPin,
  Monitor, Phone, Send, ShieldCheck, Target, User, Users,
} from 'lucide-react';
import './about-page.css';

type Icon = ComponentType<{size?: number}>;

const VALUES = [
  ['Integrity', 'We uphold honesty and fairness.'],
  ['Transparency', 'We promote openness in the election process.'],
  ['Inclusivity', 'We value every student’s participation.'],
  ['Service', 'We commit to a better school community.'],
];

const STATS: {icon: Icon; value: string; label: string; note: string}[] = [
  {icon: GraduationCap, value: '2,500', label: 'Total Eligible Students', note: 'For SY 2026 - 2027'},
  {icon: Users, value: '4', label: 'Total Elections', note: 'This school year'},
  {icon: ShieldCheck, value: '100%', label: 'Secure & Verified', note: 'Student ID Verification'},
  {icon: BarChart3, value: '1,842', label: 'Active Participation', note: '73.7% voter turnout'},
];

const FEATURES: {icon: Icon; title: string; text: string}[] = [
  {icon: Lock, title: 'Secure Voting', text: 'Verified student IDs and additional identity verification ensure that only eligible students can vote.'},
  {icon: BarChart3, title: 'Real-Time Results', text: 'Live vote counts and student participation statistics keep everyone informed.'},
  {icon: User, title: 'Anonymous', text: 'Your vote is private. Individual selections cannot be traced back to you.'},
  {icon: Monitor, title: 'Accessible Anywhere', text: 'Vote using any device, anytime, with a simple and user-friendly interface.'},
];

const ORGANIZER = {
  name: 'Mr. HS code',
  position: 'School Election Coordinator',
  office: 'Student Affairs Office',
  phone: '09XX-XXX-XXXX',
  email: 'elections@school.edu.ph',
  room: 'Student Affairs Office',
  hours: 'Mon - Fri, 8:00 AM - 5:00 PM',
};

export default function AboutPage() {
  const cms = useSiteContent('page:about');
  return (
    <div className="ab">
      {/* Hero: photo at its natural size on the right; handwriting and fades are positioned in photo coordinates. */}
      <section className="ab-hero">
        <div className="ab-hero-art" aria-hidden="true">
          <Image src="/about/hero-campus.jpg" alt="" fill sizes="(max-width:980px) 100vw, 896px" priority className="ab-hero-photo" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cms.image && <img src={cms.image} alt="" style={{display: 'block', position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'}} />}
          <p className="ab-script ab-script-1">Same<br />Students<br />Bewbrow</p>
          <p className="ab-script ab-script-2">Same<br />Students<br />Brighter<br />Tomorrows</p>
        </div>
        <div className="ab-wrap ab-hero-inner">
          <p className="ab-kicker">About School Voting</p>
          <h1>{cms.title || <><span>Empowering</span><span className="ab-accent">Student Voices</span></>}</h1>
          <p className="ab-lead">{cms.intro || <>
            School Voting is a modern, secure, and transparent online voting platform designed to strengthen
            student participation and leadership in our school.
          </>}</p>
          <p className="ab-quote">“A stronger school community starts with an informed and engaged student body.”</p>
          <span className="ab-bar" aria-hidden="true" />
        </div>
      </section>

      <div className="ab-wrap ab-body">
        {/* Mission / Vision / Values */}
        <section className="ab-three">
          <article className="ab-panel">
            <span className="ab-circle"><Target size={34} /></span>
            <div>
              <h2>Our Mission</h2>
              <p>To provide a secure, fair, and accessible voting platform that empowers students to participate in school governance and help build a better and more inclusive school community.</p>
            </div>
          </article>
          <article className="ab-panel">
            <span className="ab-circle"><Eye size={34} /></span>
            <div>
              <h2>Our Vision</h2>
              <p>A school where every student’s voice is heard, respected, and valued, fostering future leaders who are responsible, engaged, and ready to make a positive impact.</p>
            </div>
          </article>
          <article className="ab-panel">
            <span className="ab-circle"><Users size={34} /></span>
            <div>
              <h2>Our Values</h2>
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
              <h2>Why School Voting?</h2>
              <p>We combine technology, security, and transparency to create a better voting experience for everyone.</p>
            </header>
            <div className="ab-features">
              {FEATURES.map(({icon: I, title, text}) => (
                <div className="ab-feature" key={title}>
                  <span className="ab-circle sm"><I size={24} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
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
              <h2>School Election Organizer</h2>
              <p>For questions, concerns, or assistance, please contact:</p>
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
