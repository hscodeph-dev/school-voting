// Client-side ballot validation. It mirrors phase9_submit_ballot so the UI can explain problems early.
// The server re-validates everything; passing here never replaces server validation.

export type PositionRule = {
  id: string;
  minSelections: number;
  maxSelections: number;
  allowAbstain: boolean;
};

export type CandidateRef = { id: string; positionIds: string[]; approved: boolean };

export type Selections = Record<string, string[]>; // positionId -> candidateIds

export type BallotProblem = { positionId: string; code: 'required' | 'too_many' | 'too_few' | 'duplicate' | 'not_eligible' };

export function validateBallot(
  positions: PositionRule[],
  candidates: CandidateRef[],
  selections: Selections,
): BallotProblem[] {
  const problems: BallotProblem[] = [];
  const byId = new Map(candidates.map(c => [c.id, c]));
  for (const pos of positions) {
    const picked = selections[pos.id] ?? [];
    if (new Set(picked).size !== picked.length) {
      problems.push({ positionId: pos.id, code: 'duplicate' });
      continue;
    }
    if (picked.length === 0) {
      if (pos.minSelections > 0 && !pos.allowAbstain) problems.push({ positionId: pos.id, code: 'required' });
      continue;
    }
    if (picked.length > pos.maxSelections) problems.push({ positionId: pos.id, code: 'too_many' });
    if (picked.length < pos.minSelections) problems.push({ positionId: pos.id, code: 'too_few' });
    const eligible = picked.every(id => {
      const c = byId.get(id);
      return !!c && c.approved && c.positionIds.includes(pos.id);
    });
    if (!eligible) problems.push({ positionId: pos.id, code: 'not_eligible' });
  }
  return problems;
}
