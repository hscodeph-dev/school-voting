'use client';
import {INFO} from './info-content';
import FaqPage from './faq-page';
import PolicyPage from './privacy-page';

export default function InfoPage({page}: {page: keyof typeof INFO}) {
  return page === 'faq' ? <FaqPage /> : <PolicyPage page={page} />;
}
