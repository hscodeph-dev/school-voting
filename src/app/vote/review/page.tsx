import type { Metadata } from 'next';
import BallotReview from '@/components/voting/ballot-review';

export const metadata: Metadata = { title: 'Review Your Ballot | School Voting', robots: { index: false, follow: false } };

export default function Page() {
  return <BallotReview />;
}
