export const BUCKET = 'website-media';
export const HEROES = {
  home: ['Home'],
  elections: ['Elections'],
  candidates: ['Candidates'],
  'how-to-vote': ['How to Vote'],
  announcements: ['Announcements'],
  about: ['About'],
  'contact-us': ['Contact Us'],
  'live-results': ['Live Results'],
  'vote-now': ['Vote Now'],
} as const;
export type Slot = keyof typeof HEROES;
