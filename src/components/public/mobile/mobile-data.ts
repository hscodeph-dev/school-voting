// Demonstration data only (mirrors the desktop pages). Replace with real data in a later phase.
export const POSITIONS = ['President', 'Vice President', 'Secretary', 'Treasurer', 'Auditor'];

export const CANDIDATES = [
  {id: 'juan', name: 'Juan Dela Cruz', position: 'President', party: 'Student Unity Party', slogan: 'Together, We Lead.', img: '/images/home/juan.jpg', tone: '#1257e0', about: 'A dedicated student leader passionate about education, innovation and student welfare.', platform: ['Expand peer tutoring for STEM subjects.', 'Create a student welfare desk.', 'Make student council decisions open to all.']},
  {id: 'maria', name: 'Maria Santos', position: 'President', party: 'Progressive Students Alliance', slogan: 'Students Today, Leaders Tomorrow.', img: '/images/home/maria.jpg', tone: '#d12f46', about: 'Believes every student deserves a voice and has led several community projects.', platform: ['Monthly student forums.', 'Support for school clubs and organizations.', 'Clear reporting on council projects.']},
  {id: 'pedro', name: 'Pedro Reyes', position: 'Secretary', party: 'Forward Party', slogan: 'Service Beyond Limits.', img: '/images/home/pedro.jpg', tone: '#168a4c', about: 'Focused on organized, transparent and dependable student records and communication.', platform: ['Publish meeting minutes within 48 hours.', 'Open suggestion box for students.', 'Simple monthly progress report.']},
  {id: 'anna', name: 'Anna Villanueva', position: 'Treasurer', party: 'Student Unity Party', slogan: 'Transparent and Accountable.', img: '/images/home/anna.jpg', tone: '#b57a00', about: 'Committed to open budgeting and responsible use of student funds.', platform: ['Publish the student council budget.', 'Quarterly expense summaries.', 'Fund requests with clear criteria.']},
];

export const RESULTS: Record<string, {name: string; votes: number; pct: number; img: string; tone: string}[]> = {
  President: [{name: 'Juan Dela Cruz', votes: 850, pct: 45.9, img: '/images/home/juan.jpg', tone: '#1257e0'}, {name: 'Maria Santos', votes: 650, pct: 35.1, img: '/images/home/maria.jpg', tone: '#d12f46'}, {name: 'Pedro Reyes', votes: 350, pct: 18.9, img: '/images/home/pedro.jpg', tone: '#168a4c'}],
  'Vice President': [{name: 'Maria Santos', votes: 790, pct: 42.9, img: '/images/home/maria.jpg', tone: '#d12f46'}, {name: 'Anna Villanueva', votes: 610, pct: 33.1, img: '/images/home/anna.jpg', tone: '#b57a00'}, {name: 'Juan Dela Cruz', votes: 442, pct: 24.0, img: '/images/home/juan.jpg', tone: '#1257e0'}],
  Secretary: [{name: 'Pedro Reyes', votes: 905, pct: 49.1, img: '/images/home/pedro.jpg', tone: '#168a4c'}, {name: 'Anna Villanueva', votes: 560, pct: 30.4, img: '/images/home/anna.jpg', tone: '#b57a00'}, {name: 'Maria Santos', votes: 377, pct: 20.5, img: '/images/home/maria.jpg', tone: '#d12f46'}],
  Treasurer: [{name: 'Anna Villanueva', votes: 870, pct: 47.2, img: '/images/home/anna.jpg', tone: '#b57a00'}, {name: 'Juan Dela Cruz', votes: 640, pct: 34.7, img: '/images/home/juan.jpg', tone: '#1257e0'}, {name: 'Pedro Reyes', votes: 332, pct: 18.0, img: '/images/home/pedro.jpg', tone: '#168a4c'}],
  Auditor: [{name: 'Pedro Reyes', votes: 820, pct: 44.5, img: '/images/home/pedro.jpg', tone: '#168a4c'}, {name: 'Maria Santos', votes: 700, pct: 38.0, img: '/images/home/maria.jpg', tone: '#d12f46'}, {name: 'Juan Dela Cruz', votes: 322, pct: 17.5, img: '/images/home/juan.jpg', tone: '#1257e0'}],
};

export type Status = 'Ongoing' | 'Upcoming' | 'Completed';
export const ELECTIONS: {id: string; title: string; status: Status; dates: string; audience: string; positions: string; blurb: string; note: string; pct?: number}[] = [
  {id: 'council', title: 'Student Council Election 2026', status: 'Ongoing', dates: 'Dec 1 – 5, 2026', audience: 'All students, Grades 7 – 12', positions: 'President, Vice President, Secretary, Treasurer, Auditor, PIO', blurb: 'Vote for your student leaders.', note: '1,842 of 2,500 voted', pct: 73.7},
  {id: 'classroom', title: 'Class Officers Election 2026', status: 'Upcoming', dates: 'Dec 10 – 15, 2026', audience: 'Per class, all grade levels', positions: 'President, Vice President, Secretary, Treasurer', blurb: 'Choose your classroom leaders.', note: 'Starts in 5 days'},
  {id: 'clubs', title: 'Club and Organization Elections 2026', status: 'Upcoming', dates: 'Dec 20 – 22, 2026', audience: 'Club members only', positions: 'Varies per club', blurb: 'Support your fellow students and your club.', note: 'Starts in 15 days'},
  {id: 'sports', title: 'Sports Council Election 2025', status: 'Completed', dates: 'Aug 15 – 18, 2025', audience: 'All students', positions: 'President, Vice President, Secretary, Treasurer', blurb: 'Thank you to everyone who voted.', note: '1,710 of 2,500 voted', pct: 68.4},
];

export const ANNOUNCEMENTS = [
  {date: 'Dec 1, 2026', category: 'Election Updates', title: 'Voting Period Is Now Open!', text: 'Cast your vote now using your Student ID.'},
  {date: 'Nov 28, 2026', category: 'General', title: 'Meet the Candidates', text: 'Candidate profiles are now available.'},
  {date: 'Nov 25, 2026', category: 'Reminders', title: 'Important Voting Reminder', text: 'Please read the updated voting guidelines.'},
  {date: 'Nov 20, 2026', category: 'Schedule', title: 'Election Schedule', text: 'Online voting runs from Dec 1 to Dec 5.'},
];

export const SCHEDULE = [
  {date: 'Nov 15', label: 'Candidate filing', status: 'done'},
  {date: 'Nov 28', label: 'Campaign period', status: 'done'},
  {date: 'Dec 1', label: 'Online voting opens', status: 'live'},
  {date: 'Dec 5', label: 'Online voting closes, 11:59 PM', status: 'next'},
  {date: 'Dec 6', label: 'Results announced', status: 'next'},
] as const;

export const STEPS = [
  ['Enter your Student ID', 'Open Vote Now and type your school-issued Student ID.'],
  ['Verify your identity', 'Enter the code sent to your school email.'],
  ['Confirm your information', 'Check that the name shown is yours.'],
  ['Select your candidates', 'Pick one candidate for each position.'],
  ['Review your ballot', 'Check your picks. You can still go back and edit.'],
  ['Submit your vote', 'Your vote is recorded anonymously and is final.'],
];

export const REMINDERS = ['Only use your own Student ID.', 'You can vote only once per election.', 'Review your ballot before you submit.', 'Your vote is anonymous.', 'Vote before the deadline.'];

export const FAQS = [
  ['Do I need to create an account?', 'No. You vote with your school-issued Student ID and a verification step.'],
  ['What if my Student ID is not recognized?', 'Contact your School Election Organizer so they can check your registration.'],
  ['Can I change my vote after submitting?', 'No. A submitted vote is final, so review your ballot first.'],
  ['Is my vote anonymous?', 'Your vote is not linked to your identity, and administrators cannot see who you voted for.'],
  ['Who can I contact for help?', 'Use the Contact Us page to reach your School Election Organizer.'],
];

export const CONCERNS = ['Student ID Not Recognized', 'Incorrect Student Information', 'Unable to Vote', 'Already Voted Dispute', 'Email OTP Problem', 'Technical Issue', 'Other Concern'];
