import {z} from 'zod';
export const studentSchema=z.object({student_id:z.string().trim().min(3).max(80),full_name:z.string().trim().min(2).max(160),grade:z.string().trim().max(40).optional().default(''),section:z.string().trim().max(80).optional().default(''),department:z.string().trim().max(100).optional().default(''),school_email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),enrollment_status:z.enum(['active','inactive','graduated','suspended']).default('inactive')}).strict();
export type StudentInput=z.infer<typeof studentSchema>;
