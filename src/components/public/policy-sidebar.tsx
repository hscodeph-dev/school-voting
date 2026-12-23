import Link from 'next/link';
import {CircleHelp, FileText, Gavel, Headset, Mail, ShieldCheck} from 'lucide-react';
import './policy-sidebar.css';

const LINKS = [
  ['Privacy Policy', '/privacy-policy', FileText],
  ['Terms of Use', '/terms', Gavel],
  ['FAQ', '/faq', CircleHelp],
] as const;

/** Sidebar shared by the Privacy Policy, Terms of Use and FAQ pages. */
export default function PolicySidebar({active}: {active: (typeof LINKS)[number][1]}) {
  return (
    <aside className="ps-side">
      <nav className="ps-nav" aria-label="Policies and help">
        <h2><ShieldCheck size={24} aria-hidden="true" />Policies &amp; Help</h2>
        {LINKS.map(([label, href, Icon]) => (
          <Link key={href} href={href} aria-current={href === active ? 'page' : undefined}>
            <Icon size={19} aria-hidden="true" />{label}
          </Link>
        ))}
      </nav>
      <div className="ps-help">
        <h2><Headset size={28} aria-hidden="true" />Need Help?</h2>
        <p>Can’t find what you’re looking for? Contact our support team.</p>
        <Link href="/contact-us"><Mail size={17} aria-hidden="true" />Contact Support</Link>
      </div>
    </aside>
  );
}
