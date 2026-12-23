'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ChartNoAxesColumnIncreasing, ChevronDown, CircleHelp, MessageCircleMore, Users, Vote} from 'lucide-react';
import {useSiteContent} from '@/lib/use-site-content';
import {INFO} from './info-content';
import PolicySidebar from './policy-sidebar';
import './faq-page.css';
import './faq-mobile.css';

const ICONS = [Users, Vote, ChartNoAxesColumnIncreasing];

export default function FaqPage() {
  const doc = INFO.faq;
  const cms = useSiteContent('page:faq');
  const c = (key: string, original: string) => cms[key] || original;
  const [open, setOpen] = useState<number | null>(0);
  const groups = doc.sections.map((s) => ({
    id: s.id,
    title: c(`${s.id}.title`, s.title),
    qa: (s.qa ?? []).map(([q, a], i) => [c(`${s.id}.q${i}`, q), c(`${s.id}.a${i}`, a)]),
  }));
  // The draft note stays until every [placeholder] has been filled in.
  const unfinished = /\[[^\]]+\]/.test(JSON.stringify(groups.map((g) => g.qa)).replaceAll('[Privacy Policy]', ''));
  const linked = (t: string) => t.split('[Privacy Policy]').flatMap((part, i) => (i ? [<Link key={i} href="/privacy-policy">Privacy Policy</Link>, part] : [part]));

  return (
    <div className="fq">
      <header className="fq-hero" style={cms.image ? {['--fq-photo' as string]: `url("${cms.image}")`} : undefined}>
        <div className="fq-wrap fq-hero-inner">
          <div>
            <h1>{c('title', doc.title)}</h1>
            <p>{c('intro', doc.intro)}</p>
          </div>
          <span className="fq-bubbles" aria-hidden="true"><span>?</span><span><MessageCircleMore size={44} /></span></span>
        </div>
      </header>

      <div className="fq-wrap fq-body">
        <PolicySidebar active="/faq" />

        <div className="fq-main">
          {unfinished && <p className="fq-draft" role="note">{doc.draft}</p>}
          {groups.map((g, n) => {
            const Icon = ICONS[n] ?? CircleHelp;
            const expanded = open === n;
            return (
              <section key={g.id} className={expanded ? 'fq-group open' : 'fq-group'}>
                <h2>
                  <button type="button" aria-expanded={expanded} aria-controls={g.id} onClick={() => setOpen(expanded ? null : n)}>
                    <Icon size={25} aria-hidden="true" /><span>{g.title}</span><ChevronDown size={20} aria-hidden="true" />
                  </button>
                </h2>
                <div id={g.id} hidden={!expanded}>
                  {g.qa.map(([q, a], i) => (
                    <div className="fq-item" key={i}>
                      <b className="fq-q" aria-hidden="true"><span className="fq-letter">Q</span><span className="fq-num">{groups.slice(0, n).reduce((sum, x) => sum + x.qa.length, 0) + i + 1}</span></b>
                      <div><h3>{q}</h3><p>{linked(a)}</p></div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          <p className="fq-links"><Link href="/privacy-policy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link><Link href="/contact-us">Contact Support</Link></p>
        </div>
      </div>
    </div>
  );
}
