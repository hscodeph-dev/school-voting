import type { Metadata } from 'next';
import VoteConfirmation from '@/components/voting/vote-confirmation';

export const metadata: Metadata = { title: 'Vote Submitted | School Voting', robots: { index: false, follow: false } };

export default function Page() {
  return <VoteConfirmation />;
}
