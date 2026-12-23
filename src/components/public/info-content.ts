// Text for the Privacy Policy, Terms of Use and FAQ pages.
// Keep it in step with what the system really does. Have the school approve it before launch.
export type Section = {id: string; title: string; text?: string[]; list?: string[]; qa?: [string, string][]};
export type InfoDoc = {title: string; intro: string; draft?: string; sections: Section[]};

const DRAFT = 'Draft for school review. This text takes effect only after the school approves it.';

export const INFO: Record<'privacy-policy' | 'terms' | 'faq', InfoDoc> = {
  'privacy-policy': {
    title: 'Privacy Policy',
    intro: 'What School Voting collects about you, why, and what you can ask us to do about it.',
    draft: DRAFT,
    sections: [
      {id: 'who', title: 'Who this covers', text: [
        'School Voting is used to run student elections for the school. The school decides how your personal data is used, following the Data Privacy Act of 2012 (Republic Act No. 10173).',
        'This policy covers students, election organizers and anyone who sends us a message through this website.',
      ]},
      {id: 'collect', title: 'What we collect', list: [
        'Student records from the school: Student ID, full name, grade, section, department, school email and enrollment status.',
        'Verification data: one-time codes sent to your school email and short-lived verification sessions.',
        'Voting status: whether a ballot was issued to you, the approximate time (rounded to 10 minutes), whether you confirmed you finished, and whether staff reset a failed attempt.',
        'Messages you send us: name, email, Student ID if you give it, type of concern and your message.',
        'Technical and security data: IP addresses and request times in hosting logs, scrambled (hashed) IP values to limit repeated attempts, and records of security and staff actions.',
      ]},
      {id: 'use', title: 'Why we use it', list: [
        'To check that you are an eligible student.',
        'To allow one ballot per student in each election.',
        'To answer your questions and fix failed voting attempts.',
        'To protect the system from misuse and to let the school audit an election.',
      ]},
      {id: 'ballot', title: 'Your ballot', text: [
        'Your choices are stored without your name, Student ID or email. Election staff can see who has voted, but the website does not show them who you voted for.',
        'No system can promise complete anonymity. Someone with access to the servers or their logs might be able to narrow down a ballot by comparing timing, especially when very few students vote. Access to these systems must be limited, and an independent review is required before real elections.',
      ]},
      {id: 'cookies', title: 'Cookies and browser storage', text: [
        'We use only the cookies needed for signing in, verifying you and finishing your vote. We do not use advertising cookies.',
        'While you vote, your browser tab temporarily keeps your selections so a lost connection does not lose your vote. It is removed after confirmation or when you close the tab. On a shared computer, close the tab when you finish.',
      ]},
      {id: 'share', title: 'Who can see your data', text: [
        'Only authorized school staff, according to their role, and the service providers that run the website, database and email. Those providers may process data outside the Philippines.',
        'We do not sell your data. We may disclose it when the law requires.',
      ]},
      {id: 'keep', title: 'How long we keep it', text: [
        'We keep records only as long as needed to run and audit elections and to meet school rules, then delete or anonymize them. The school must set the exact periods before launch.',
      ]},
      {id: 'rights', title: 'Your rights', text: [
        'Under the Data Privacy Act you may ask to be informed, to see your data, to correct it, to object to its use, to have it erased or blocked, and to receive a copy. Some requests may be limited, for example where an anonymous ballot cannot be traced back to you.',
        'A parent or guardian can help you make a request. Contact the School Election Organizer through the Contact Us page. You may also file a complaint with the National Privacy Commission (privacy.gov.ph).',
      ]},
      {id: 'changes', title: 'Changes to this policy', text: ['We will post changes on this page. Important changes should be announced before an election opens.']},
    ],
  },
  terms: {
    title: 'Terms of Use',
    intro: 'The rules for using School Voting. By using the website, you agree to follow them.',
    draft: DRAFT,
    sections: [
      {id: 'who', title: 'Who may vote', text: ['Only students who are enrolled and listed as eligible for an election may vote in it. Each eligible student gets one ballot per election.']},
      {id: 'duties', title: 'Your responsibilities', list: [
        'Use only your own Student ID and school email.',
        'Keep your one-time code private.',
        'Vote on your own, without pressure from anyone.',
        'Close your browser tab after voting on a shared computer.',
        'Report a problem to the School Election Organizer as soon as you notice it.',
      ]},
      {id: 'not', title: 'What is not allowed', list: [
        'Voting or trying to vote as another student.',
        'Buying, selling or forcing votes.',
        'Trying to access staff pages, other people’s data or the election system without permission.',
        'Disrupting the website, for example with automated or repeated requests.',
        'Sending false, abusive or harmful messages through the contact form.',
      ]},
      {id: 'vote', title: 'Submitting your vote', text: [
        'A submitted vote is final and cannot be changed. Submit before the election closes.',
        'If your attempt fails, the organizer may check it and reset it so you can vote again, following the election rules.',
      ]},
      {id: 'results', title: 'Results', text: ['Results are official only when the school publishes or confirms them. The school decides disputes, recounts and ties under its election rules.']},
      {id: 'availability', title: 'Availability', text: ['The website may be paused for maintenance, security or technical problems. The school may pause, extend or rerun an election and will announce it.']},
      {id: 'breaking', title: 'If these rules are broken', text: ['The school may block access, review the matter and apply disciplinary action under the student handbook and applicable law.']},
      {id: 'contact', title: 'Questions and changes', text: ['We may update these terms and will post the new version here. Send questions through the Contact Us page.']},
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    intro: 'Quick answers about signing in, voting, privacy and results.',
    sections: [
      {id: 'start', title: 'Before you vote', qa: [
        ['Do I need to create an account?', 'No. You use your school-issued Student ID and a one-time code sent to your school email.'],
        ['Who can vote?', 'Enrolled students who are listed as eligible for that election.'],
        ['My Student ID is not recognized. What do I do?', 'Contact the School Election Organizer so they can check your record.'],
        ['I did not get the code. What do I do?', 'Check your school email, including the spam folder. Wait one minute before asking for another. You can request up to 3 codes per hour, and each code expires after 5 minutes.'],
      ]},
      {id: 'voting', title: 'Voting', qa: [
        ['Can I vote on my phone?', 'Yes. You can use a phone, tablet or computer with an up-to-date browser.'],
        ['Can I change my vote after submitting?', 'No. Review your ballot carefully before you submit.'],
        ['Can I leave a position blank?', 'It depends on the rules set for that election. The ballot will tell you if a position is required.'],
        ['My connection dropped while submitting. Is my vote lost?', 'Keep the same tab open and try again when you are back online. If you closed the tab, contact the organizer.'],
      ]},
      {id: 'privacy', title: 'Privacy', qa: [
        ['Can staff see who I voted for?', 'The website does not show this to staff, and your ballot is stored without your name or Student ID. Staff can see whether you voted. See the Privacy Policy for the limits.'],
        ['What if I use a shared computer?', 'Close the browser tab after you see your confirmation.'],
      ]},
      {id: 'results', title: 'Results and help', qa: [
        ['When can I see the results?', 'On the Live Results page, once the organizers make them available.'],
        ['Who can I contact for help?', 'Use the Contact Us page to reach your School Election Organizer.'],
      ]},
    ],
  },
};
