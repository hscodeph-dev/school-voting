import { z } from 'zod';
import { FIELDS } from './editable-content';
import { validSocials } from './social-links';

export const PAGES = [
  ['about', 'About'], ['announcements', 'Announcements'], ['candidates', 'Candidates'], ['contact-us', 'Contact Us'],
  ['elections', 'Elections'], ['how-to-vote', 'How to Vote'], ['live-results', 'Live Results'], ['vote-now', 'Vote Now'],
  ['privacy-policy', 'Privacy Policy'], ['terms', 'Terms of Use'], ['faq', 'FAQ'],
] as const;

const text = (max: number) => z.string().trim().max(max).optional();
const link = z.string().trim().max(200).regex(/^$|^\/(?!\/)[\w\-/#?=&]*$/, 'Links must start with /').optional();

export const heroSchema = z.object({
  kicker: text(80), line1: text(40), line2: text(40), line3: text(40), lead: text(240),
  primaryLabel: text(30), primaryLink: link, secondaryLabel: text(30), secondaryLink: link,
  image: z.string().url().max(500).or(z.literal('')).optional(),
});
const image = z.string().url().max(500).or(z.literal('')).optional();
/** Stored when the Super Admin removes the organizer photo. */
export const NO_PHOTO = '/organizer-placeholder.svg';
export const pageSchema = z.object({ title: text(90), intro: text(400), image });
export const brandingSchema = z.object({ name: text(40), tagline: text(60), logo: image });

const socials = z.string().max(4000).refine(validSocials, 'Each social media link must start with https://').optional();
/** Social icons in the header of every public page. */
export const headerSchema = z.object({ socials });

export const schemaFor = (key: string) =>
  key === 'header' ? headerSchema : key === 'hero' ? heroSchema : key === 'branding' ? brandingSchema : PAGES.some(([slug]) => key === `page:${slug}`)
    ? pageSchema.extend(Object.fromEntries((FIELDS[key.slice(5)] ?? []).map((f) => [f.key, text(2000)])))
      .extend(key === 'page:contact-us' ? { orgPhoto: image.or(z.literal(NO_PHOTO)), socials } : {}) : null;

export type Content = Record<string, string | undefined>;
