'use client';
import {useSiteContent} from '@/lib/use-site-content';
import Link from 'next/link';
import {INFO} from './info-content';
import './info-page.css';

export default function InfoPage({page}: {page: keyof typeof INFO}) {
  const doc = INFO[page];
  const cms = useSiteContent(`page:${page}`);
  const c = (key: string, original: string) => cms[key] || original;
  return (
    <div className="info">
      <header className="info-head">
        <div className="info-wrap">
          <h1>{c('title', doc.title)}</h1>
          <p>{c('intro', doc.intro)}</p>
        </div>
      </header>
      <div className="info-wrap info-body">
        <nav className="info-toc" aria-label="On this page">
          <h2>On this page</h2>
          <ul>{doc.sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{c(`${s.id}.title`, s.title)}</a></li>)}</ul>
        </nav>
        <article>
          {doc.draft && <p className="info-draft" role="note">{doc.draft}</p>}
          {doc.sections.map((s) => (
            <section key={s.id} id={s.id}>
              <h2>{c(`${s.id}.title`, s.title)}</h2>
              {s.text?.map((t, i) => <p key={t}>{c(`${s.id}.text${i}`, t)}</p>)}
              {s.list && <ul>{s.list.map((t, i) => <li key={t}>{c(`${s.id}.list${i}`, t)}</li>)}</ul>}
              {s.qa?.map(([q, a], i) => <details key={q}><summary>{c(`${s.id}.q${i}`, q)}</summary><p>{c(`${s.id}.a${i}`, a)}</p></details>)}
            </section>
          ))}
          <p className="info-help">Still have a question? <Link href="/contact-us">Contact the election organizer</Link></p>
        </article>
      </div>
    </div>
  );
}
