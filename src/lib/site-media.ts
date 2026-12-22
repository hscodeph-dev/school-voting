export const BUCKET = 'website-media';
// Live Results is deliberately absent: its page and UI stay as they are.
export const HEROES = {
  home: ['Home', '/home/hero-students.jpg'],
  elections: ['Elections', '/elections/hero-campus-v2.jpg'],
  candidates: ['Candidates', '/candidates/hero-students.jpg'],
  'how-to-vote': ['How to Vote', '/how-to-vote/hero-students.jpg'],
  announcements: ['Announcements', '/announcements/hero-campus.jpg'],
  about: ['About', '/about/hero-campus.jpg'],
  'contact-us': ['Contact Us', '/contact-us/hero-building-v2.jpg'],
  'vote-now': ['Vote Now', '/images/vote-now/hero-building.jpg'],
} as const;
export type Slot = keyof typeof HEROES;
