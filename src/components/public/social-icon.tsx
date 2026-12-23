import { Facebook, Globe, Instagram, MessageCircle, Music2, Twitter, Youtube, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = { Facebook, Messenger: MessageCircle, Instagram, YouTube: Youtube, X: Twitter, TikTok: Music2, Website: Globe };

export default function SocialIcon({ platform, size, className }: { platform: string; size: number; className?: string }) {
  const Icon = ICONS[platform] ?? Globe;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
