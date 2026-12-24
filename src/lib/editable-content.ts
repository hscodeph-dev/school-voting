import { INFO, PRIVACY_EXTRA, TERMS_EXTRA } from '@/components/public/info-content';

export type Field = { key: string; label: string; original: string; type?: 'long' | 'icon' };
export const ICON_NAMES = ['BarChart3', 'CircleCheck', 'Clock', 'Eye', 'Gem', 'GraduationCap', 'Headset', 'Lock', 'Mail', 'MapPin', 'Monitor', 'Phone', 'Send', 'ShieldCheck', 'Target', 'User', 'Users', 'Bell', 'Calendar', 'Star', 'Heart', 'Award', 'Flag', 'Vote', 'CircleHelp', 'MessageCircle'];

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
    .flatMap(([i, v, l, note], n) => [icon(`stat${n}Icon`, `Statistic ${n + 1} icon`, i), t(`stat${n}Label`, `Statistic ${n + 1} label`, l),
      // Only "Secure & Verified" has editable numbers; the other three show live election data.
      ...(n === 2 ? [t(`stat${n}Value`, `Statistic ${n + 1} number`, v), t(`stat${n}Note`, `Statistic ${n + 1} note`, note)] : [])]),
  t('whyTitle', 'Features heading', 'Why School Voting?'),
  t('whyText', 'Features introduction', 'We combine technology, security, and transparency to create a better voting experience for everyone.'),
  ...[['Lock', 'Secure Voting', 'Verified student IDs and identity verification.', 'Verified student IDs and additional identity verification ensure that only eligible students can vote.'], ['BarChart3', 'Real-Time Results', 'Live vote counts and participation statistics.', 'Live vote counts and student participation statistics keep everyone informed.'], ['User', 'Anonymous', 'Private votes that cannot be traced back to you.', 'Your vote is private. Individual selections cannot be traced back to you.'], ['Monitor', 'Accessible Anywhere', 'Vote anytime using any device.', 'Vote using any device, anytime, with a simple and user-friendly interface.']]
    .flatMap(([i, a, s, x], n) => [icon(`feature${n}Icon`, `Feature ${n + 1} icon`, i), t(`feature${n}Title`, `Feature ${n + 1} title`, a), t(`feature${n}Short`, `Feature ${n + 1} text (phone)`, s), t(`feature${n}Text`, `Feature ${n + 1} text (desktop)`, x)]),
  t('orgTitle', 'Organizer heading', 'School Election Organizer'), t('orgText', 'Organizer introduction', 'For questions, concerns, or assistance, please contact:'),
  t('orgName', 'Organizer name', 'Mr. HS code'), t('orgPosition', 'Position', 'School Election Coordinator'), t('orgOffice', 'Office', 'Student Affairs Office'),
  t('orgPhone', 'Phone', '09XX-XXX-XXXX'), t('orgEmail', 'Email', 'elections@school.edu.ph'), t('orgRoom', 'Room', 'Student Affairs Office'), t('orgHours', 'Office hours', 'Mon - Fri, 8:00 AM - 5:00 PM'),
];

const contactUs: Field[] = [
  t('kicker', 'Small heading', 'Contact Us'),
  t('lead', 'Hero description', 'The School Election Organizer is ready to assist you. Feel free to reach out for any concerns about student ID verification, voting, or other election-related inquiries.'),
  icon('highlight0Icon', 'Highlight 1 icon', 'Headset'),
  t('highlight0Title', 'Highlight 1 title', 'Get Support'),
  t('highlight0Text', 'Highlight 1 text', 'Fast and reliable assistance'),
  icon('highlight1Icon', 'Highlight 2 icon', 'Users'),
  t('highlight1Title', 'Highlight 2 title', 'For All Students'),
  t('highlight1Text', 'Highlight 2 text', 'Your concerns matter'),
  icon('highlight2Icon', 'Highlight 3 icon', 'ShieldCheck'),
  t('highlight2Title', 'Highlight 3 title', 'A Fairer Election'),
  t('highlight2Text', 'Highlight 3 text', 'Together for a better school'),
  icon('formIcon', 'Message form icon', 'Mail'),
  t('formTitle', 'Message form heading', 'Send Us a Message'),
  t('formText', 'Message form introduction', 'Fill out the form below and we’ll get back to you as soon as possible.'),
  icon('faqIcon', 'FAQ icon', 'CircleHelp'),
  t('faqTitle', 'FAQ heading', 'Frequently Asked Questions'),
  t('faqText', 'FAQ introduction', 'Find quick answers to common questions.'),
  icon('orgIcon', 'Organizer icon', 'Users'),
  t('orgTitle', 'Organizer heading', 'School Election Organizer'),
  t('orgText', 'Organizer introduction', 'For direct assistance, you may contact the election organizer through the following channels:'),
  icon('visitIcon', 'Visit Us icon', 'MapPin'),
  t('visitTitle', 'Visit Us heading', 'Visit Us'),
  t('visitText', 'Visit Us introduction', 'You can also visit the Student Affairs Office for in-person assistance.'),
  icon('othersIcon', 'Other ways icon', 'Send'),
  t('othersTitle', 'Other ways heading', 'Other Ways to Reach Us'),
  t('othersText', 'Other ways introduction', 'Stay connected through our official channels.'),
  t('q0', 'Question 1', 'What if my Student ID is not recognized?'),
  t('a0', 'Answer 1', 'Send a message with this form, or contact the School Election Organizer at the Student Affairs Office.'),
  t('q1', 'Question 2', 'Do I need to create an account to vote?'),
  t('a1', 'Answer 2', 'Accounts are not yet required. Official voting instructions will be posted on this site when voting opens.'),
  t('q2', 'Question 3', 'Can I change my vote after submitting?'),
  t('a2', 'Answer 3', 'The School Election Organizer will confirm the final ballot rules before voting opens.'),
  t('q3', 'Question 4', 'Is my vote really anonymous?'),
  t('a3', 'Answer 4', 'Ballot privacy depends on a design that is still under independent review.'),
  t('q4', 'Question 5', 'How will I know if my vote was successful?'),
  t('a4', 'Answer 5', 'A confirmation will be shown after you submit, once voting is enabled.'),
  t('q5', 'Question 6', 'Who can I contact if I have other concerns?'),
  t('a5', 'Answer 6', 'Use the form above or the General Inquiries email to reach the School Election Organizer.'),
  t('orgName', 'Organizer name', 'Mr. HS code'),
  t('orgPosition', 'Position', 'School Election Coordinator'),
  t('orgOffice', 'Office', 'Student Affairs Office'),
  t('school', 'School name', 'San Isidro National High School'),
  t('orgPhone', 'Phone', '09XX-XXX-XXXX'),
  t('orgEmail', 'Organizer email', 'elections@school.edu.ph'),
  t('orgRoom', 'Room', 'Room 102, Main Building'),
  t('orgHours', 'Office hours', 'Mon - Fri, 8:00 AM - 5:00 PM'),
  t('address', 'School address (also used for the map)', '123 Education St., San Isidro, Taguig City, Metro Manila'),
  t('generalEmail', 'General inquiries email', 'info@school.edu.ph'),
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
  ...(s.summary ? [t(`${s.id}.summary`, `${s.title}: short summary (phone)`, s.summary)] : []),
  ...(s.text ?? []).map((x, i) => t(`${s.id}.text${i}`, `${s.title}: paragraph ${i + 1}`, x)),
  ...(s.table ?? []).flatMap(([a, b], i) => [t(`${s.id}.row${i}a`, `${s.title}: row ${i + 1}, left`, a), t(`${s.id}.row${i}b`, `${s.title}: row ${i + 1}, right`, b)]),
  ...(s.after ?? []).map((x, i) => t(`${s.id}.after${i}`, `${s.title}: note ${i + 1}`, x)),
  ...(s.list ?? []).map((x, i) => t(`${s.id}.list${i}`, `${s.title}: bullet ${i + 1}`, x)),
  ...(s.qa ?? []).flatMap(([q, a], i) => [t(`${s.id}.q${i}`, `${s.title}: question ${i + 1}`, q), t(`${s.id}.a${i}`, `${s.title}: answer ${i + 1}`, a)]),
])]));

info['privacy-policy'].unshift(...Object.entries(PRIVACY_EXTRA).map(([key, [label, original]]) => t(key, label, original)));

info.terms.unshift(...Object.entries(TERMS_EXTRA).map(([key, [label, original]]) => t(key, label, original)));

export const FIELDS: Record<string, Field[]> = { about, 'contact-us': contactUs, 'live-results': liveResults, ...info };
