'use client';
import { DEFAULT_HEADER_SOCIALS, parseSocials } from '@/lib/social-links';
import { useSiteContent } from '@/lib/use-site-content';
import SocialIcon from './social-icon';

export default function HeaderSocials({ className, size = 22 }: { className: string; size?: number }) {
  const saved = parseSocials(useSiteContent('header').socials);
  const list = saved ?? DEFAULT_HEADER_SOCIALS;
  if (!list.length) return null;
  return (
    <div className={className}>
      {list.map((s, i) => (
        <a key={`${s.platform}-${i}`} href={s.url || '#'} aria-label={s.handle || s.platform} title={s.handle || s.platform}
          {...(s.url ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <SocialIcon platform={s.platform} size={size} />
        </a>
      ))}
    </div>
  );
}
