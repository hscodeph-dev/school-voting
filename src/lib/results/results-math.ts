export type Candidate = { id: string; name: string; party: string | null; votes: number };
export type Position = { id: string; title: string; maxSelections: number; answered: number; candidates: Candidate[] };
export type Publication = {
  version: number; ballots: number; eligible: number; isFinal: boolean; publishedAt: string; positions: Position[];
};

/** Percentage with one decimal; 0 when the denominator is 0, so NaN/Infinity never appear. */
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

export function turnout(eligible: number, voted: number) {
  return { eligible, voted, remaining: Math.max(0, eligible - voted), percent: percent(voted, eligible) };
}

/**
 * Competition ranking (ties share a rank: 1, 1, 3). The percentage denominator is the number of ballots
 * that chose someone for this position, so multiple-choice positions can total more than 100%.
 */
export function rank(position: Position) {
  const sorted = [...position.candidates].sort((a, b) => b.votes - a.votes);
  return sorted.map((c) => ({
    ...c,
    rank: sorted.findIndex((x) => x.votes === c.votes) + 1,
    percent: percent(c.votes, position.answered),
  }));
}
