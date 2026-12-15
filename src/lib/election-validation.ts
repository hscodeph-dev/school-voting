import {z} from 'zod';
export const electionInput=z.object({title:z.string().trim().min(3).max(160),description:z.string().max(3000).default(''),category:z.enum(['student_council','classroom','grade_level','club','organization','custom']).default('custom'),school_year:z.string().max(40).default(''),starts_at:z.string().datetime({offset:true}),ends_at:z.string().datetime({offset:true})}).refine(v=>Date.parse(v.ends_at)>Date.parse(v.starts_at),{message:'End must be after start'});
export const positionInput=z.object({election_id:z.string().uuid(),title:z.string().trim().min(2).max(120),sort_order:z.number().int().min(0).max(1000).default(0),min_selections:z.number().int().min(0).default(0),max_selections:z.number().int().min(1).max(20).default(1),allow_abstain:z.boolean().default(false)}).refine(v=>v.max_selections>=v.min_selections);
export const candidateInput=z.object({election_id:z.string().uuid(),candidate_number:z.number().int().positive(),full_name:z.string().trim().min(2).max(160),grade:z.string().max(40).default(''),section:z.string().max(80).default(''),party:z.string().max(120).default(''),slogan:z.string().max(300).default(''),biography:z.string().max(3000).default(''),platform:z.string().max(5000).default(''),position_ids:z.array(z.string().uuid()).min(1).max(10)});

/* ---------------------------------------------------------------------------
 * Partial / action schemas for the richer admin + organizer routes. These
 * only shape the request; the database functions re-validate and enforce
 * every real rule (lifecycle, locking, uniqueness) on top of this.
 * ------------------------------------------------------------------------ */

export const candidatePatch = z.object({
  candidate_number: z.number().int().positive(),
  full_name: z.string().trim().min(2).max(160),
  grade: z.string().max(40),
  section: z.string().max(80),
  party: z.string().max(120),
  slogan: z.string().max(300),
  biography: z.string().max(3000),
  platform: z.string().max(5000),
  achievements: z.array(z.string().trim().min(1).max(120)).max(20),
  position_ids: z.array(z.string().uuid()).min(1).max(10),
}).partial();

export const candidateStatusInput = z.object({
  status: z.enum(['pending', 'approved', 'disqualified', 'archived']),
  reason: z.string().trim().max(500).optional(),
});

const eligibilityRule = z.object({
  mode: z.enum(['all', 'grade', 'section', 'class', 'department', 'manual']),
  grades: z.array(z.string().trim().min(1).max(40)).max(100).optional(),
  sections: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  departments: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  classes: z.array(z.object({ grade: z.string().trim().max(40), section: z.string().trim().max(80) })).max(100).optional(),
}).passthrough();

export const eligibilityAction = z.object({
  action: z.enum(['preview', 'apply']),
  rule: eligibilityRule,
});

export const statusInput = z.object({
  to: z.enum(['draft', 'scheduled', 'ongoing', 'paused', 'completed', 'cancelled', 'archived']),
  reason: z.string().trim().min(3).max(500).optional(),
});

export const positionPatch = z.object({
  title: z.string().trim().min(2).max(120),
  sort_order: z.number().int().min(0).max(1000),
  min_selections: z.number().int().min(0).max(20),
  max_selections: z.number().int().min(1).max(20),
  allow_abstain: z.boolean(),
}).partial();

export const reorderInput = z.object({
  election_id: z.string().uuid(),
  ids: z.array(z.string().uuid()).min(1).max(200),
});
