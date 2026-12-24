import type { Metadata } from 'next';
import MobileNav from '@/components/public/mobile/mobile-nav';
import BallotReview from '@/components/voting/ballot-review';

export const metadata: Metadata = { title: 'Review Your Ballot | School Voting', robots: { index: false, follow: false } };

export default function Page() {
  // Phones get the shared site header and tab bar; MobileNav renders nothing visible on desktop.
  return <MobileNav page="vote-now"><BallotReview /></MobileNav>;
}
