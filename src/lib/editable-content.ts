import { INFO } from '@/components/public/info-content';

export type Field = { key: string; label: string; original: string; type?: 'long' | 'icon' };
export const ICON_NAMES = ['BarChart3', 'CircleCheck', 'Clock', 'Eye', 'Gem', 'GraduationCap', 'Headset', 'Lock', 'Mail', 'MapPin', 'Monitor', 'Phone', 'Send', 'ShieldCheck', 'Target', 'User', 'Users', 'Bell', 'Calendar', 'Star', 'Heart', 'Award', 'Flag', 'Vote'];

const t = (key: string, label: string, original: string): Field => ({ key, label, original, type: original.length > 60 ? 'long' : undefined });
const icon = (key: string, label: string, original: string): Field => ({ key, label, original, type: 'icon' });

const about: Field[] = [
  t('kicker', 'Small heading', 'About School Voting'),
  t('quote', 'Quote', '“A stronger school community starts with an informed and engaged student body.”'),
  icon('missionIcon', 'Mission icon', 'Target'), t('missionTitle', 'Mission title', 'Our Mission'),
  t('missionText', 'Mission text', 'To provide a secure, fair, and accessible voting platform that empowers students to participate in school governance and help build a better and more inclusive school community.'),
  icon('visionIcon', 'Vision icon', 'Eye'), t('visionTitle', 'Vision title', 'Our Vision'),
  t('visionText', 'Vision text', 'A school where every student’s voice is heard, respected, and valued, fostering future leaders who are responsible, engaged, and ready to make a positive impact.'),
  icon('valuesIcon', 'Values icon', 'Users'), t('valuesTitle', 'Values title', 'Our Values'),
  ...[['Integrity', 'We uphold honesty and fairness.'], ['Transparency', 'We promote openness in the election process.'], ['Inclusivity', 'We value every student’s participation.'], ['Service', 'We commit to a better school community.']]
    .flatMap(([a, b], i) => [t(`value${i}Title`, `Value ${i + 1} name`, a), t(`value${i}Text`, `Value ${i + 1} text`, b)]),
  ...[['GraduationCap', '2,500', 'Total Eligible Students', 'For SY 2026 - 2027'], ['Users', '4', 'Total Elections', 'This school year'], ['ShieldCheck', '100%', 'Secure & Verified', 'Student ID Verification'], ['BarChart3', '1,842', 'Active Participation', '73.7% voter turnout']]
    .flatMap(([i, v, l, note], n) => [icon(`stat${n}Icon`, `Statistic ${n + 1} icon`, i), t(`stat${n}Value`, `Statistic ${n + 1} number`, v), t(`stat${n}Label`, `Statistic ${n + 1} label`, l), t(`stat${n}Note`, `Statistic ${n + 1} note`, note)]),
  t('whyTitle', 'Features heading', 'Why School Voting?'),
  t('whyText', 'Features introduction', 'We combine technology, security, and transparency to create a better voting experience for everyone.'),
  ...[['Lock', 'Secure Voting', 'Verified student IDs and identity verification.', 'Verified student IDs and additional identity verification ensure that only eligible students can vote.'], ['BarChart3', 'Real-Time Results', 'Live vote counts and participation statistics.', 'Live vote counts and student participation statistics keep everyone informed.'], ['User', 'Anonymous', 'Private votes that cannot be traced back to you.', 'Your vote is private. Individual selections cannot be traced back to you.'], ['Monitor', 'Accessible Anywhere', 'Vote anytime using any device.', 'Vote using any device, anytime, with a simple and user-friendly interface.']]
    .flatMap(([i, a, s, x], n) => [icon(`feature${n}Icon`, `Feature ${n + 1} icon`, i), t(`feature${n}Title`, `Feature ${n + 1} title`, a), t(`feature${n}Short`, `Feature ${n + 1} text (phone)`, s), t(`feature${n}Text`, `Feature ${n + 1} text (desktop)`, x)]),
  t('orgTitle', 'Organizer heading', 'School Election Organizer'), t('orgText', 'Organizer introduction', 'For questions, concerns, or assistance, please contact:'),
  t('orgName', 'Organizer name', 'Mr. HS code'), t('orgPosition', 'Position', 'School Election Coordinator'), t('orgOffice', 'Office', 'Student Affairs Office'),
  t('orgPhone', 'Phone', '09XX-XXX-XXXX'), t('orgEmail', 'Email', 'elections@school.edu.ph'), t('orgRoom', 'Room', 'Student Affairs Office'), t('orgHours', 'Office hours', 'Mon - Fri, 8:00 AM - 5:00 PM'),
];

const liveResults: Field[] = [
  t('kicker', 'Small heading above the title', 'Live Report'),
  t('sub2', 'Second description line', 'Transparent results for a stronger, brighter tomorrow.'),
  t('privacyNote', 'Note under the vote distribution', 'Note: Vote totals and percentages are shown only after results are published, to protect voter privacy.'),
  t('helpText', 'Help line (before the contact link)', 'Questions about the results? Contact the'),
];

// Privacy, Terms and FAQ: one field per heading, paragraph, bullet, question and answer.
const info = Object.fromEntries(Object.entries(INFO).map(([slug, doc]) => [slug, doc.sections.flatMap((s) => [
  t(`${s.id}.title`, `${s.title}: heading`, s.title),
  ...(s.text ?? []).map((x, i) => t(`${s.id}.text${i}`, `${s.title}: paragraph ${i + 1}`, x)),
  ...(s.list ?? []).map((x, i) => t(`${s.id}.list${i}`, `${s.title}: bullet ${i + 1}`, x)),
  ...(s.qa ?? []).flatMap(([q, a], i) => [t(`${s.id}.q${i}`, `${s.title}: question ${i + 1}`, q), t(`${s.id}.a${i}`, `${s.title}: answer ${i + 1}`, a)]),
])]));

export const FIELDS: Record<string, Field[]> = { about, 'live-results': liveResults, ...info };
