import type {Audience} from './flagship-routes';

/**
 * The learner-intent layer above the subject catalogue: six starting choices, each with its own language, starting point,
 * matching flagship routes (lib/flagship-routes.ts), realistic outcomes, the questions a counsellor will ask, and FAQs.
 * Everything here describes what ADIVAS actually offers today; FAQ answers avoid fees, dates and promises we cannot verify.
 */
export type Faq = {q: string; a: string};
export type AudienceInfo = {
  id: Audience; slug: string; label: string; title: string; intro: string;
  tier: 'school' | 'college' | 'professional';     // matches the audience levels used in course content
  contact: string;                                  // who should get in touch
  startingPoint: string; outcomes: string[]; evidence: string; counselling: string[]; faqs: Faq[];
};

const feesFaq: Faq = {q: 'How much does it cost?', a: 'Fees depend on the programme and batch. A counsellor shares current fees, batch timings and a suitable learning plan when you ask. Asking does not commit you to anything.'};
const certFaq: Faq = {q: 'Will I get a certificate?', a: 'ADIVAS issues an institute certificate when the course requirements are met: the course weeks, the graded quizzes and, where recorded, attendance. It is an ADIVAS certificate, not an external or vendor qualification. Anyone can check a certificate with its code on our verification page.'};
const jobFaq: Faq = {q: 'Do you guarantee a job?', a: 'No. We prepare you for employment; we do not guarantee employment. Enrolled college and working learners can use the resume builder, AI mock-interview practice, the Skill Passport and openings that employers share with ADIVAS.'};
const reviewFaq: Faq = {q: 'Is the curriculum final?', a: 'Our course outlines are drafts under academic review, and each course page says so. A counsellor confirms what the current batch covers before you join.'};

export const audiences: AudienceInfo[] = [
  {
    id: 'child', slug: 'my-child', label: 'Learning for my child', title: 'Computer, AI and coding skills for your child',
    intro: 'Safe, hands-on sessions where children build small things they can show you, at a pace that suits their age.',
    tier: 'school', contact: 'A parent or guardian should make the enquiry and be the main contact.',
    startingPoint: 'Ages 8–12 start with AI Explorers for Kids. Ages 13–17 start with AI & Creative Coding for Teens. No prior experience is needed.',
    outcomes: ['Uses a computer and simple AI tools safely', 'Explains what AI can and cannot do', 'Finishes small creative and coding projects with a trainer'],
    evidence: 'Each course ends in a small portfolio project, reviewed by a trainer. School-level practice questions can be switched to Tamil.',
    counselling: ['How old is your child, and which class are they in?', 'Has your child used a computer or tablet for schoolwork?', 'Which days and times suit your family?', 'Would your child prefer English or Tamil practice questions?'],
    faqs: [
      {q: 'Is it safe for my child to use AI tools?', a: 'Children use AI tools only in guided activities with a trainer. Safe use, privacy and checking answers are taught as part of the course. Some AI services have minimum ages; a trainer explains which tools are used and why.'},
      {q: 'Does my child need a laptop at home?', a: 'Ask a counsellor: practice at home helps, and the counsellor can tell you what the current batch expects.'},
      feesFaq, reviewFaq,
    ],
  },
  {
    id: 'college', slug: 'college', label: 'Skills alongside college', title: 'Practical skills alongside your degree',
    intro: 'Add skills you can show to employers while you study: software, data, AI, accounting or design, with a portfolio project in each course.',
    tier: 'college', contact: 'You can enquire yourself.',
    startingPoint: 'Pick a route that matches your goal. Most routes start from the basics; Applied Generative AI needs working Python first.',
    outcomes: ['A portfolio project you can explain in an interview', 'Practical tool skills that match your subject', 'A clear next step after your degree'],
    evidence: 'Every course ends in a portfolio project with a trainer review, and your progress is recorded in your Skill Passport.',
    counselling: ['What are you studying, and in which year?', 'What do you want to do after your degree?', 'How many hours a week can you give alongside college?', 'Have you learnt any programming, Excel or accounting before?'],
    faqs: [feesFaq, certFaq, jobFaq, reviewFaq],
  },
  {
    id: 'career', slug: 'career', label: 'Preparing for a career', title: 'Prepare for your first job in technology',
    intro: 'For graduates and job seekers: build the skills and the portfolio that entry-level roles ask for, with honest guidance on what to expect.',
    tier: 'college', contact: 'You can enquire yourself.',
    startingPoint: 'Software development, data analytics, Tally and accounting, or CAD are the common starting routes. A counsellor helps you choose.',
    outcomes: ['Two or more portfolio projects you can demonstrate', 'Interview practice and a resume built around your projects', 'Realistic understanding of entry-level roles'],
    evidence: 'Portfolio projects with trainer review, a Skill Passport you can share by private link, and AI mock-interview practice.',
    counselling: ['What did you study, and when did you finish?', 'Which kind of role are you aiming for?', 'What have you already learnt on your own?', 'How soon do you want to start applying?'],
    faqs: [jobFaq, certFaq, feesFaq, reviewFaq],
  },
  {
    id: 'upgrade', slug: 'work', label: 'Upgrading at work', title: 'Upgrade your skills without leaving your job',
    intro: 'Learn AI, data and automation skills you can use in your current role, with examples from real workplaces.',
    tier: 'professional', contact: 'You can enquire yourself.',
    startingPoint: 'Workplace AI suits most roles and needs no programming. Data Analytics suits people who report in Excel. Applied Generative AI needs Python.',
    outcomes: ['An AI-assisted or data workflow for your own role', 'Checks you apply before trusting AI output', 'A project you can show your manager'],
    evidence: 'A workplace-style portfolio project, documented with how it was checked and where a person approves.',
    counselling: ['What is your current role and industry?', 'Which task takes too much of your time today?', 'How many hours a week can you study?', 'Weekend or weekday batches?'],
    faqs: [feesFaq, certFaq, {q: 'Can I study while working full time?', a: 'Most courses list their weekly hours on the course page. A counsellor helps you pick a batch and a pace that fits your work.'}, reviewFaq],
  },
  {
    id: 'restart', slug: 'restart', label: 'Restarting my career', title: 'Restart your career with current skills',
    intro: 'Returning after a break or changing direction? Start from the basics you need, build confidence, and finish with work you can show.',
    tier: 'professional', contact: 'You can enquire yourself.',
    startingPoint: 'Computer Basics, Workplace AI, Tally and accounting, or Data Analytics are gentle starting routes. A counsellor helps you choose.',
    outcomes: ['Up-to-date computer and AI skills', 'A finished portfolio project', 'A resume and interview practice when you are ready'],
    evidence: 'Trainer-reviewed portfolio projects and a Skill Passport that records your progress.',
    counselling: ['What did you do before your break?', 'What kind of work do you want now?', 'Which days and times can you attend?', 'Would a slower pace help at the start?'],
    faqs: [feesFaq, jobFaq, certFaq, reviewFaq],
  },
  {
    id: 'business', slug: 'business', label: 'Digital skills for my business', title: 'Digital, AI and accounting skills for your business',
    intro: 'For owners and staff of small businesses: keep proper books, use AI safely, and save time on everyday work.',
    tier: 'professional', contact: 'You can enquire yourself, for you or your staff.',
    startingPoint: 'Tally and GST for the books, Workplace AI for everyday tasks, and AI for Managers to plan where AI helps.',
    outcomes: ['Books and GST entries kept in TallyPrime with practice data', 'AI used for drafts and analysis, with checks and privacy rules', 'A short plan for where AI can help your business'],
    evidence: 'Practice workbooks and a business workflow you build during the course.',
    counselling: ['What does your business do, and how many people work in it?', 'How are your books kept today?', 'Which tasks take most of your time?', 'Is the training for you or for your staff?'],
    faqs: [feesFaq, {q: 'Is this tax advice?', a: 'No. Courses use practice data to teach the software and the concepts. For your own tax and compliance questions, consult a qualified professional.'}, certFaq, reviewFaq],
  },
];
export const audienceBySlug = (slug: string) => audiences.find(a => a.slug === slug) ?? null;
