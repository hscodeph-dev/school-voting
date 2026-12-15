import {z} from 'zod';

export const SUPPORT_CONCERN_TYPES = [
  'Student ID Not Recognized',
  'Incorrect Student Information',
  'Unable to Vote',
  'Already Voted Dispute',
  'Email OTP Problem',
  'Technical Issue',
  'Other Concern',
] as const;

/** Shared by the Contact Us form (client validation) and the submit route (server validation). */
export const supportRequestSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.').max(120, 'Name must be 120 characters or fewer.'),
    email: z.string().trim().email('Enter a valid school email address.').max(254, 'Email is too long.'),
    studentId: z.string().trim().max(60, 'Student ID must be 60 characters or fewer.'),
    concernType: z.enum(SUPPORT_CONCERN_TYPES, {errorMap: () => ({message: 'Select a concern type.'})}),
    message: z.string().trim().min(1, 'Enter a message.').max(500, 'Message must be 500 characters or fewer.'),
  })
  .strict();

export type SupportRequestInput = z.infer<typeof supportRequestSchema>;
