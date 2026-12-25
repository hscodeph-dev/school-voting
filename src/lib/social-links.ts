export const PLATFORMS = ['Facebook', 'Messenger', 'Instagram', 'YouTube', 'X', 'TikTok', 'Website'] as const;
export type Social = { platform: string; handle: string; url: string };
export const MAX_SOCIALS = 8;

/** The header's original icons, shown until the admin saves their own list. */
export const DEFAULT_HEADER_SOCIALS: Social[] = [
  { platform: 'Facebook', handle: '', url: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK ?? '' },
  { platform: 'X', handle: '', url: process.env.NEXT_PUBLIC_SOCIAL_X ?? '' },
  { platform: 'Instagram', handle: '', url: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM ?? '' },
  { platform: 'YouTube', handle: '', url: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE ?? '' },
];

/** Saved links, or null when the admin has never saved any (so the original ones show). */
export function parseSocials(raw?: string): Social[] | null {
  if (!raw) return null;
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return null;
    return list.map((s) => ({ platform: String(s?.platform ?? ''), handle: String(s?.handle ?? ''), url: String(s?.url ?? '') }));
  } catch { return null; }
}

export const validSocials = (raw: string) => {
  const list = parseSocials(raw);
  return !raw || (!!list && list.length <= MAX_SOCIALS && list.every((s) =>
    (PLATFORMS as readonly string[]).includes(s.platform) && s.handle.length <= 80 && s.url.length <= 250 && /^https:\/\/[^\s]+$/i.test(s.url)));
};
