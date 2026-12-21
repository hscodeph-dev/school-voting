// Static page copy (not election data). Mirrors the desktop pages.
export const STEPS = [
  ['Enter your Student ID', 'Open Vote Now and type your school-issued Student ID.'],
  ['Verify your identity', 'Enter the code sent to your school email.'],
  ['Confirm your information', 'Check that the name shown is yours.'],
  ['Select your candidates', 'Pick one candidate for each position.'],
  ['Review your ballot', 'Check your picks. You can still go back and edit.'],
  ['Submit your vote', 'Your vote is recorded anonymously and is final.'],
] as const;
export const REMINDERS = ['Only use your own Student ID.', 'You can vote only once per election.', 'Review your ballot before you submit.', 'Your vote is anonymous.', 'Vote before the deadline.'] as const;
export const FAQS = [
  ['Do I need to create an account?', 'No. You vote with your school-issued Student ID and a verification step.'],
  ['What if my Student ID is not recognized?', 'Contact your School Election Organizer so they can check your registration.'],
  ['Can I change my vote after submitting?', 'No. A submitted vote is final, so review your ballot first.'],
  ['Is my vote anonymous?', 'Your vote is not linked to your identity, and administrators cannot see who you voted for.'],
  ['Who can I contact for help?', 'Use the Contact Us page to reach your School Election Organizer.'],
] as const;
export const CONTACT = {
  name: 'Mr. Ramil J. Raqueño', role: 'School Election Coordinator', phone: '09XX-XXX-XXXX',
  email: 'elections@school.edu.ph', room: 'Room 102, Main Building', messenger: 'https://m.me/VoteSphere.SINHS',
};
