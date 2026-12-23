// Text for the Privacy Policy, Terms of Use and FAQ pages.
// Keep it in step with what the system really does. Have the school approve it before launch.
export type Section = {id: string; title: string; text?: string[]; list?: string[]; qa?: [string, string][]; head?: [string, string]; table?: [string, string][]; after?: string[]; summary?: string};
export type InfoDoc = {title: string; intro: string; draft?: string; sections: Section[]};

const DRAFT = 'Draft for school review. This text takes effect only after the school approves it.';

// Extra Privacy Policy lines, editable in Admin > Website > Page Content.
export const PRIVACY_EXTRA = {
  effective: ['Effective date', '[Month Day, Year]'],
  operator: ['Operated by', '[Full school or organization name]'],
  contactPerson: ['Privacy contact', '[Data Protection Officer or designated privacy office email]'],
} as const;

// Extra Terms of Use lines, editable in Admin > Website > Page Content.
export const TERMS_EXTRA = {
  effective: ['Effective date', '[Month Day, Year]'],
  operator: ['Operated by', '[Full school or organization name]'],
} as const;

export const INFO: Record<'privacy-policy' | 'terms' | 'faq', InfoDoc> = {
  'privacy-policy': {
    title: 'Privacy Policy',
    intro: 'Learn how we collect, use, protect, and manage your information in School Voting.',
    draft: DRAFT,
    sections: [
      {id: 'about', summary: 'How School Voting uses, shares, and protects your personal information in school elections.', title: 'About this Policy', text: ['[School name] operates School Voting to conduct school elections. This policy explains what personal information we use, why we use it, who can access it, how long we keep it, and how you can contact us about your privacy.']},
      {id: 'information', summary: 'Student, verification, support, and staff activity records, and why each is used.', title: 'Information We Collect and Why', head: ['Information Collected', 'Purpose'], table: [
        ['Student and eligibility records, such as your student ID and registered school email address', 'To match you to the school’s records and confirm whether you are eligible to vote in a specific election.'],
        ['Verification and participation records, such as whether your email verification succeeded or whether a ballot has already been accepted for you', 'To verify access, enforce the one-ballot-per-election rule, and help resolve voting access issues.'],
        ['Support request information, such as your contact details and the description you submit', 'To respond to your request and follow up on reported problems. Please do not include your password, one-time password (OTP), or ballot choices.'],
        ['Staff account and administrative activity records, such as authorized changes to election settings or results publication', 'To manage staff access, protect the platform, and review administrative changes.'],
      ], after: [
        'Some information comes from school records. Other information comes from what you enter or from actions the platform records when you use it. If we cannot verify the information required for voting, you may not be able to cast a ballot through the platform. Contact [election support channel] if you believe your school record is incorrect.',
        'Basis for processing: [Insert the school-approved lawful basis for each applicable purpose, including eligibility verification, election administration, support, and security.]',
      ]},
      {id: 'ballot-privacy', summary: 'Your identity is used to check eligibility, not to show election staff who you voted for.', title: 'Ballot Privacy and Election Results', text: [
        'School Voting uses your identity to check whether you can vote, not to show election staff who you voted for. [Insert the verified description of how the deployed platform keeps eligibility and participation records separate from ballot choices, including what staff can see and any relevant limits.]',
        'Public results show approved totals, such as candidate vote counts or overall turnout, rather than individual ballots. Results are published only when authorized by the school.',
      ]},
      {id: 'access', summary: 'Authorized school staff and service providers, according to their role.', title: 'Who Can Access Your Information', text: [
        'Authorized school staff may access the information they need to verify eligibility, administer an election, respond to a support request, or investigate a security issue. Access depends on their assigned role.',
        'We use [confirmed service providers and their purposes] to support functions such as hosting, database services, or delivery of verification emails. [Describe any other recipients or recipient categories, applicable disclosures, and any processing outside the Philippines, if confirmed.]',
      ]},
      {id: 'sessions', summary: 'Cookies, sign-in session data, and technical records used by the platform.', title: 'Cookies, Sessions, and Technical Logs', text: ['[Describe the cookies or session data actually used for sign-in and verification, the technical information recorded by the app or its providers, and how long it is kept. Disclose analytics separately if enabled.]']},
      {id: 'retention', summary: 'Records are kept according to the school’s approved retention schedule.', title: 'How Long We Keep Information', text: ['We keep personal information according to the school’s approved retention schedule. Different records may need to be kept for different periods.'],
        head: ['Record Type', 'Retention Period or Criteria'], table: [
        ['Student eligibility, verification, and participation records', '[Approved period or criteria, including when the period starts]'],
        ['Support requests', '[Approved period or criteria]'],
        ['Staff activity and security logs', '[Approved period or criteria]'],
        ['Ballot records and published aggregate results', '[Approved periods or criteria for each, where applicable]'],
      ], after: ['When information is no longer needed, we securely delete it or, where appropriate, anonymize it in accordance with school policy and applicable requirements.']},
      {id: 'your-rights', summary: 'Ask to access or correct your data, and make other privacy requests.', title: 'Your Privacy Rights', text: [
        'Subject to applicable conditions, you may ask to be informed about how your personal data is used, request access to it, ask us to correct inaccurate information, object to certain processing, or request erasure, blocking, or portability where applicable. You may also file a complaint with the Philippine National Privacy Commission.',
        'To make a request, email [privacy email] with the subject School Voting Privacy Request. We may ask for enough information to confirm your identity before responding. A parent or legal guardian may contact us on behalf of a minor student where applicable. Do not send passwords, OTPs, or ballot choices.',
      ]},
      {id: 'contact', summary: 'How we announce updates and who to contact with questions.', title: 'Changes and Contact Information', text: ['If we update this policy, we will post the revised version here and update the effective date.'], list: [
        'Privacy questions and requests: [Privacy office email]',
        'Verification or technical issues: [School Voting support email or Help page]',
        'Eligibility questions and election complaints: [School election committee contact]',
      ]},
    ],
  },
  terms: {
    title: 'Terms of Use',
    intro: 'The rules for students, election organizers, administrators, and visitors using School Voting.',
    draft: DRAFT,
    sections: [
      {id: 'about-terms', summary: 'What School Voting is and who these Terms apply to.', title: 'About School Voting', text: [
        'School Voting is a platform for administering and participating in school elections. These Terms explain how students, election organizers, administrators, and visitors may use the platform.',
        'The school’s [Official Election Rules] govern voter and candidate eligibility, voting schedules, election complaints, and how results become official. These Terms do not replace those rules or limit your ability to raise a concern with the school.',
      ]},
      {id: 'eligibility', summary: 'You must be eligible for the election and complete the required verification.', title: 'Who Can Vote', text: [
        'To vote, you must be eligible for the specific election and complete the required verification steps. Use your own student ID and registered school email address. Do not use another person’s information or ask someone else to vote on your behalf.',
        'If the platform says you are not eligible or your school information is incorrect, contact [School Election Committee]. Technical support can help with access problems, but the election committee handles eligibility decisions.',
      ]},
      {id: 'security', summary: 'Never share your password, one-time password (OTP), or account access.', title: 'Keep Your Account and Verification Code Safe', text: [
        'Do not share your password, one-time password (OTP), or account access. School Voting support will not ask for your password, OTP, or ballot choices.',
        'If you think someone has accessed your account or used your student information without permission, report it through [Technical Support Contact] as soon as possible.',
      ]},
      {id: 'submit', summary: 'One ballot per election. Review your selections before you submit.', title: 'Review and Submit Your Ballot', text: [
        'Each eligible student may submit one ballot per election. Review your selections before confirming your submission. Once the platform accepts your ballot, you cannot edit it or submit a replacement through School Voting. If you believe a technical error affected your submission, contact [Technical Support Contact].',
        'If your connection drops or you do not see a confirmation, do not assume your ballot was accepted or rejected. Check your voting status if that feature is available. Otherwise, contact support for help. Do not include your ballot choices or a screenshot that shows them.',
      ]},
      {id: 'conduct', summary: 'No impersonation, unauthorized access, tampering, or abuse of the platform.', title: 'Use the Platform Responsibly', text: ['Do not:'], list: [
        'Impersonate another person or attempt to vote more than once.',
        'Access accounts, records, or administrative features without permission.',
        'Tamper with ballots, results, election settings, or platform records.',
        'Disrupt the service or attempt to bypass its verification and security controls.',
        'Use the platform to harass others or submit misleading or abusive content.',
      ], after: ['Organizers and administrators may use their access only for assigned duties. They must protect student information and must not attempt to identify how a student voted. The school may restrict platform access to address suspected misuse under its applicable policies. Election-related complaints follow the school’s official election process.']},
      {id: 'availability', summary: 'Outages do not automatically extend voting. Results appear when the school publishes them.', title: 'Availability, Outages, and Results', text: [
        'If the platform is unavailable, report the issue through [Technical Support Contact] and check [Official Announcements Page] for updates. An outage does not automatically extend the voting deadline. Any pause, extension, or rerun will be decided and announced by the school under its election rules.',
        'Results appear only when the school authorizes publication. If the platform displays partial or preliminary totals, those totals are not final. Refer to the school’s official announcement for the final results.',
      ]},
      {id: 'privacy', summary: 'The Privacy Policy explains what information is used and whom to contact.', title: 'Privacy', text: ['Read our [Privacy Policy] to learn what information School Voting uses for eligibility, verification, support, and election administration, and whom to contact about your personal information.']},
      {id: 'contact-terms', summary: 'How updates are announced and who to contact for help.', title: 'Changes and Contact Information', text: ['If we update these Terms, we will post the revised version here and update the effective date. Changes to an election’s rules or schedule will be communicated through the school’s official election announcements.'],
        head: ['If you need help with…', 'Contact'], table: [
        ['OTP delivery, sign-in, or ballot submission', '[Technical Support Contact]'],
        ['Eligibility, election rules, complaints, or final results', '[School Election Committee Contact]'],
        ['Personal information or privacy requests', '[School Privacy Office Contact]'],
      ]},
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    intro: 'Find answers about voter eligibility, school email verification, ballot submission, and election results.',
    draft: DRAFT,
    sections: [
      {id: 'faq-eligibility', title: 'Eligibility and Verification', qa: [
        ['Who can vote?', 'You can vote if the school has listed you as eligible for that election and you complete the required verification. Being enrolled at the school does not necessarily make you eligible for every election.'],
        ['How do I start voting?', 'Select Vote Now and choose your election. Enter your student ID and registered school email address, then follow the prompts to verify your identity. Once verified, select your candidates, review your ballot, and submit it.'],
        ['Why does it say I’m not eligible, or that my details don’t match?', 'Check that you entered the student ID and school email address on file with the school. If your details are correct but you still can’t proceed, contact the [School Election Committee]. They can check your voter record and eligibility for that election.'],
        ['I didn’t receive my verification code. What should I do?', 'Check your registered school inbox and your spam or junk folder. If the code doesn’t arrive, use Resend when it becomes available. If you still can’t receive a code or no longer have access to your school inbox, contact [Technical Support]. Never share your one-time password (OTP).'],
        ['What if my verification code expires or doesn’t work?', 'Use the most recent code sent to your school email. If it has expired, request a new one when Resend is available. If verification keeps failing, contact [Technical Support] and describe the error without including the code.'],
      ]},
      {id: 'faq-casting', title: 'Casting Your Ballot', qa: [
        ['How many candidates can I select?', 'The ballot shows the selection rules for each position. Some positions allow one choice, while others may allow more. Follow the limits shown on your ballot. You can leave an optional position blank or abstain where the election rules allow it.'],
        ['Can I change my choices or vote again?', 'You can edit your selections before submitting. Once your ballot is accepted, you can’t change it or submit another ballot through School Voting. Each eligible student may submit one ballot per election.'],
        ['How do I know my ballot was submitted?', 'Wait for the successful submission confirmation. If your connection drops or you see an error instead, don’t assume your ballot was accepted or rejected. Check your voting status if that option is available. Otherwise, contact [Technical Support] promptly, especially if voting is about to close. Don’t include your ballot choices or a screenshot that shows them.'],
        ['Can anyone see who I voted for?', 'Your student ID and school email are used to verify your eligibility, not to display your choices. Published results show totals, not individual ballots. Read the [Privacy Policy] for details about how the platform handles verification records and ballot data.'],
      ]},
      {id: 'faq-schedules', title: 'Election Schedules and Results', qa: [
        ['When does voting open and close?', 'Open Elections and select your election to check its schedule. Follow the school’s [Official Announcements] for any changes. A technical issue does not automatically extend the voting deadline.'],
        ['When can I see the results? Are live totals final?', 'Check Live Results. Totals become visible only when the school authorizes publication, which may be after voting closes. If results are labeled partial or preliminary, they are not final. Check the school’s official announcement for the final results.'],
        ['How do I report a problem or raise an election concern?', 'Contact [Technical Support] for sign-in, OTP, or ballot submission issues. Contact the [School Election Committee] for eligibility disputes, candidate concerns, or election complaints. For questions about your personal information, use [School Privacy Office]. When reporting a technical issue, include the election name, approximate time, and error message. Never send your password, OTP, or ballot choices.'],
      ]},
    ],
  },
};
