import {publicCourses, durationLabel, levelLabel, subjectLabel} from './taxonomy';
import {loadCourseContent} from './course-content-server';
import {FEE_NOTE, FEE_NOTE_SHORT, rupees} from './fee-format';
import {CAREER_SUPPORT} from './career-support';
import {CONTACT_PHONE_LABEL, CONTACT_EMAIL, OFFICE_ADDRESS, OPENING_HOURS_TEXT} from './site';
import {modeLabel} from './batch-labels';
import type {SearchItem} from './course-search';

/**
 * The only facts "Ask ADIVAS" may answer from. Every passage here is either copied from a page that is already public (the FAQs on the home,
 * how-you-learn and certificates pages, the career-support limits, the contact details) or built from live records (course list, fees, open batches).
 * Nothing is added from outside: if a question is not covered, the assistant says so and hands over to a counsellor.
 */
export type Fact = SearchItem & {href: string; kind: 'policy' | 'course' | 'batch'};

const F = (id: string, title: string, summary: string, topics: string[], href: string): Fact => ({id, title, summary, topics, href, kind: 'policy'});

export const STATIC_FACTS: Fact[] = [
  F('fees', 'How much do courses cost?', `The published fee is shown on each course page. Where no fee is set, the page says to ask a counsellor for the fee. ${FEE_NOTE} Asking does not commit you to anything.`, ['fee', 'fees', 'cost', 'price', 'how much', 'gst', 'exam fee', 'examination fee', 'material fee', 'payment', 'rupees', 'charges', 'கட்டணம்', 'எவ்வளவு', 'விலை', 'பணம்'], '/school/courses'),
  F('payment', 'Payment options, instalments and other terms', 'A counsellor confirms payment options and any other terms with you before you enrol. Ask the counsellor; this site does not list instalment or refund terms.', ['payment', 'pay', 'instalment', 'installment', 'emi', 'refund', 'terms', 'discount', 'scholarship'], '/school/contact'),
  F('who-can-join', 'Who can join ADIVAS courses?', 'ADIVAS teaches advanced AI and full-stack engineering to college students and graduates and to working professionals, and runs two AI courses for young learners (ages 8 to 17). Each course page says who it suits and what you should already know, for example working Python for the AI development courses; a counsellor can confirm the right starting point.', ['join', 'eligible', 'eligibility', 'age', 'class 12', 'after 12th', 'school', 'college', 'graduate', 'professional', 'working', 'beginner', 'who can', 'admission', 'qualification', 'requirement', 'சேர', 'சேரலாமா', 'வயது', 'தகுதி', 'மாணவர்'], '/school/path'),
  F('which-course', 'Which course should I choose?', 'Start with your goal. Use Find my course: answer three questions and see up to three courses straight away, with no sign-in and nothing sent. A counsellor can then confirm the right starting point.', ['choose', 'which course', 'recommend', 'suggest', 'start', 'beginner', 'path', 'guidance', 'career', 'confused'], '/school/path'),
  F('certificate', 'Will I get a certificate?', 'Yes, an ADIVAS institute certificate when the course requirements are met. It is an institute certificate issued by ADIVAS School of Future Technologies. It is not a university degree, a government qualification or a software vendor certification, and anyone can verify it with its code.', ['certificate', 'certification', 'degree', 'valid', 'recognised', 'recognized', 'diploma', 'vendor', 'qualification', 'proof', 'சான்றிதழ்', 'சான்றிதழ்'], '/school/certificates'),
  F('verify-certificate', 'How can an employer check a certificate?', 'Each certificate has a code. Anyone can enter it on the ADIVAS verification page, which confirms the learner, the course, the issue date and whether the certificate is still valid.', ['verify', 'verification', 'check certificate', 'employer', 'code', 'authentic', 'genuine'], '/verify'),
  F('skill-passport', 'What is the Skill Passport?', 'The Skill Passport records your progress in each skill of a course as you learn, and you can share it by private link. It is not the same as a certificate, which is issued once at the end when the course requirements are met.', ['skill passport', 'passport', 'portfolio', 'progress', 'share', 'link'], '/school/certificates'),
  F('job-guarantee', 'Do you guarantee a job?', 'No. We do not promise jobs, salaries or placement. We prepare you for employment and offer career support (see the career-support answer), structured practice, honest feedback and evidence of what you can do.', ['job', 'jobs', 'placement', 'guarantee', 'salary', 'employment', 'hire', 'hiring', 'work', 'வேலை', 'வேலைவாய்ப்பு', 'சம்பளம்'], '/school/placements'),
  F('career-support', 'What career support do I get?', `${CAREER_SUPPORT.eligibility} ${CAREER_SUPPORT.period} It includes a guided resume builder and up to ${CAREER_SUPPORT.resumeReviews} resume reviews, AI mock-interview practice (up to ${CAREER_SUPPORT.aiPracticePerDay} sessions a day) and ${CAREER_SUPPORT.humanMockInterviews} practice interview with a counsellor or trainer, ${CAREER_SUPPORT.portfolioReviews} portfolio review, a private Skill Passport, and openings that employers share with ADIVAS. None of this is a job guarantee.`, ['career', 'support', 'resume', 'cv', 'interview', 'mock interview', 'placement', 'portfolio', 'openings', 'employer', 'job help', 'வேலை', 'நேர்காணல்', 'ரெஸ்யூம்'], '/school/placements'),
  F('tamil', 'Is teaching in Tamil?', 'Courses are taught in English. School-level practice questions, options and explanations can be switched between Tamil and English at any time. College and professional practice is in English.', ['tamil', 'language', 'english', 'medium', 'தமிழ்', 'தமிழில்', 'மொழி'], '/school/how-you-learn'),
  F('missed-class', 'What if I miss a class or fall behind?', 'Your dashboard shows how many weeks you are behind, and your trainer can see it too. Tell your trainer early, and ask the counsellor about catching up with a later session.', ['miss', 'missed', 'absent', 'behind', 'catch up', 'attendance', 'leave', 'late'], '/school/how-you-learn'),
  F('who-sees-results', 'Who sees my work and results? Can parents see progress?', 'You do, and your trainer. If a parent or guardian is linked to your account, they can see your attendance, course progress, released results and trainer feedback, but not the work you submitted. You can stop sharing at any time.', ['parent', 'parents', 'guardian', 'privacy', 'results', 'progress', 'attendance', 'report', 'marks', 'பெற்றோர்', 'முடிவுகள்'], '/school/how-you-learn'),
  F('results-timing', 'Are results shown straight away?', 'That depends on the assessment. A trainer chooses whether results appear immediately, after the assessment closes, or when they release them.', ['results', 'marks', 'score', 'quiz', 'test', 'exam', 'assessment'], '/school/how-you-learn'),
  F('syllabus', 'Can I see the syllabus? Can I download it?', 'Every course page has a "Download syllabus overview (PDF)" button: the topics, what you finish each module with and the portfolio project. You can leave a WhatsApp number so a counsellor can send fees and batch dates, or download without leaving details. The detailed weekly plan is inside the learner workspace once you enrol.', ['syllabus', 'curriculum', 'pdf', 'download', 'topics', 'modules', 'what will i learn', 'course content', 'brochure', 'பாடத்திட்டம்'], '/school/courses'),
  F('try-first', 'Can I try before I join?', 'Yes. You can take the free Skill Challenge and read a sample lesson on this site before deciding, and speak to a counsellor at no cost.', ['try', 'demo', 'trial', 'sample', 'free', 'challenge', 'test', 'preview', 'இலவசம்', 'முயற்சி'], '/school/challenge'),
  F('contact', 'How do I contact ADIVAS? Where is the institute?', `ADIVAS School of Future Technologies, ${OFFICE_ADDRESS.line1}, ${OFFICE_ADDRESS.line2}, ${OFFICE_ADDRESS.line3}. Phone and WhatsApp: ${CONTACT_PHONE_LABEL}. Email: ${CONTACT_EMAIL}. Opening hours: ${OPENING_HOURS_TEXT}.`, ['contact', 'centre', 'center', 'institute', 'phone', 'call', 'whatsapp', 'address', 'location', 'where', 'visit', 'directions', 'map', 'email', 'hours', 'timing', 'open', 'sunday', 'counsellor', 'callback', 'anna nagar', 'madurai', 'தொடர்பு', 'முகவரி', 'தொலைபேசி', 'எங்கே', 'மதுரை', 'நேரம்'], '/school/contact'),
  F('batches-info', 'When do batches start? What are the timings?', 'Batches that are open for admission are listed with their mode and start date on the course page. A counsellor confirms current batch dates, timings and seats with you.', ['batch', 'batches', 'start', 'starts', 'date', 'when', 'timing', 'timings', 'schedule', 'evening', 'morning', 'weekend', 'seats', 'next', 'வகுப்பு', 'எப்போது', 'தொடங்கும்', 'தொடக்கம்'], '/school/courses'),
  F('online', 'Are there online classes?', 'Some batches run online. The batch list shows each batch\'s mode, and for online classes the class link appears in your learner portal. A counsellor confirms the mode and timings of a batch with you.', ['online', 'classroom', 'offline', 'hybrid', 'zoom', 'meet', 'link', 'remote', 'distance', 'from home', 'ஆன்லைன்', 'நேரடி'], '/school/courses'),
  F('duration', 'How long are the courses?', 'Each course page shows its length in months and what you will build. Lengths and weekly pace differ by course; a counsellor can confirm what fits your time.', ['duration', 'how long', 'months', 'weeks', 'length', 'time', 'pace', 'hours', 'காலம்', 'மாதம்', 'மாதங்கள்'], '/school/courses'),
  F('ai-courses', 'What AI courses do you have?', 'The AI courses cover AI for everyday work, for managers, finance, HR, sales and marketing, teachers, children and teens, and AI development (generative AI, machine learning, agents, security and retrieval evaluation).', ['ai', 'artificial intelligence', 'generative', 'chatgpt', 'machine learning', 'agents', 'prompt', 'automation', 'productivity', 'செயற்கை', 'ஏஐ'], '/school/courses'),
  F('skill-courses', 'What full-stack and cloud engineering courses do you have?', 'Alongside the AI courses, ADIVAS teaches full-stack engineering: Java full stack with AI, Python full stack with generative AI, MERN full stack, front-end development with AI, and cloud and DevOps. Use the course list to filter by group and level.', ['skill', 'skills', 'courses', 'full stack', 'programming', 'python', 'java', 'web', 'frontend', 'mern', 'cloud', 'devops', 'படிப்பு', 'படிப்புகள்', 'பாடநெறி', 'கணினி'], '/school/courses'),
  F('privacy', 'How is my personal information handled?', 'The privacy page explains what personal data ADIVAS holds and how it is used. When you use Ask ADIVAS, please do not type personal details such as phone numbers or addresses; a counsellor can take those from you directly.', ['privacy', 'data', 'personal', 'information', 'safe', 'secure', 'consent'], '/school/privacy'),
  F('ask-ai', 'About this assistant', 'Ask ADIVAS is an AI assistant that answers only from the information on this website. It can make mistakes, so please confirm fees, dates and anything important with a counsellor.', ['assistant', 'ai assistant', 'bot', 'chatbot', 'who are you', 'how do you work', 'accuracy', 'mistake'], '/school/contact'),
];

/** Course passages: title, level, length in months, fee, what it covers. Built from the live public course list, so a hidden or new course follows automatically. */
const moduleTitles = new Map<string, string[]>();
const modulesOf = (id: string) => { let m = moduleTitles.get(id); if (!m) { m = loadCourseContent(id)?.modules?.map(x => x.title).slice(0, 8) ?? []; moduleTitles.set(id, m); } return m; };
export function courseFacts(fees: Record<string, number>): Fact[] {
  return publicCourses.map(c => {
    const modules = modulesOf(c.id);
    const fee = fees[c.id] ? `Course fee ${rupees(fees[c.id])}${FEE_NOTE_SHORT ? ` (${FEE_NOTE_SHORT})` : ''}.` : 'Ask a counsellor for the fee.';
    const summary = `${c.summary.replace(/ Proposed programme;.*$/, '')} Level: ${levelLabel(c.level)}. Length: ${durationLabel(c.weeks)}. ${fee}${modules.length ? ' Modules: ' + modules.join('; ') + '.' : ''} Subject: ${subjectLabel(c.subject)}.`;
    return {id: 'course:' + c.id, title: c.title, summary, topics: [...c.topics, ...modules], href: '/school/courses/' + c.id, kind: 'course' as const};
  });
}

const day = (ms: number) => new Date(Number(ms)).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric'});
/** Batch passages: real open batches with seats. Dates and seat counts come only from the database. */
export function batchFacts(batches: {code: string; course_id: string; course_title: string; mode: string; starts_on: number; seats_left: number}[]): Fact[] {
  return batches.map(b => ({
    id: 'batch:' + b.code, title: `Next batch: ${b.course_title}`, kind: 'batch' as const, href: '/school/courses/' + b.course_id,
    summary: `${b.course_title} batch ${b.code}: ${modeLabel(b.mode)}, starts ${day(b.starts_on)}, ${b.seats_left} seat${b.seats_left === 1 ? '' : 's'} left. A counsellor confirms timings.`,
    topics: ['batch', 'start', 'next batch', 'seats', 'date', 'when', b.course_title],
  }));
}

export type AskContext = {facts: Fact[]};
