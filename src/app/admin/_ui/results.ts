import type { Publication } from '@/lib/results/results-math';

export type ResultsPayload = {
  turnout: { eligible: number; voted: number; remaining: number; percent: number };
  results: Publication | null; enabled: boolean; reason: string | null; updatedAt: string;
  settings: { publishCandidateTotals: boolean; minimumCohortSize: number; publishAfter: string | null } | null;
};

export const REASON: Record<string, string> = {
  published: 'Published.', unchanged: 'The final results are already published.',
  disabled: 'Publication is switched off for this election.', hidden: 'Result visibility is set to Hidden.',
  not_due: 'Not due yet. Check the election status, visibility and publish-after time.',
  below_threshold: 'Waiting for enough ballots to protect voter privacy.',
  waiting_for_batch: 'Waiting for the next batch of ballots to protect voter privacy.',
  needs_admin_review: 'The final count differs from the last batch by only a few ballots, which could reveal them. A Super Admin must approve publishing.',
};
