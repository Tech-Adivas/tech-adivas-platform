import {courses, levels, subjects, subjectLabel, levelLabel, type Course, type Subject} from './taxonomy';

/**
 * Career guidance questionnaire (public, private by design: answers are scored in the browser and never sent anywhere).
 * Every audience answers 15 questions: 9 about what they enjoy (one per subject area), 4 about what they want (for four subject areas) and 2 about their situation (experience and weekly time). A subject's score is the average of the questions asked about it.
 * The result is a set of suggested starting programmes, not a prediction or a decision; a counsellor can discuss it.
 * Tamil wording is proposed and should be reviewed by a native-speaker academic before it is treated as final.
 */
export type Audience = 'school' | 'college' | 'professional';
export const audiences: {id: Audience; en: string; ta: string; blurb: {en: string; ta: string}}[] = [
  {id: 'school', en: 'School student', ta: 'பள்ளி மாணவர்', blurb: {en: 'Explore what you enjoy and try technology early.', ta: 'உங்களுக்குப் பிடித்ததை ஆராய்ந்து தொழில்நுட்பத்தை முன்கூட்டியே முயலுங்கள்.'}},
  {id: 'college', en: 'College student or graduate', ta: 'கல்லூரி மாணவர் / பட்டதாரி', blurb: {en: 'Add job-ready skills to your degree.', ta: 'உங்கள் பட்டத்துடன் வேலைக்குத் தேவையான திறன்களைச் சேருங்கள்.'}},
  {id: 'professional', en: 'Working professional', ta: 'பணிபுரிபவர்', blurb: {en: 'Switch, grow or add a skill alongside work.', ta: 'தொழிலை மாற்ற, வளர, அல்லது வேலையுடன் புதிய திறனைச் சேர்க்க.'}},
];
export type T = {en: string; ta: string};
export type Likert = {id: string; kind: 'activity' | 'goal'; subject?: Subject; text: T; by?: Partial<Record<Audience, T>>};
export type Choice = {id: 'exp' | 'time'; kind: 'context'; text: T; by?: Partial<Record<Audience, T>>; options: {id: string; label: T; by?: Partial<Record<Audience, T>>; only?: Audience[]}[]};
export type Question = Likert | Choice;

const g = (subject: Subject, school: [string, string], college: [string, string], pro: [string, string]): Likert =>
  ({id: 'g-' + subject, kind: 'goal', subject, text: {en: college[0], ta: college[1]}, by: {school: {en: school[0], ta: school[1]}, college: {en: college[0], ta: college[1]}, professional: {en: pro[0], ta: pro[1]}}});
const v3 = (kind: 'activity', key: string, school: [string, string], college: [string, string], pro: [string, string], extra: Partial<Likert> = {}): Likert =>
  ({id: 'a-' + key, kind, ...extra, text: {en: college[0], ta: college[1]}, by: {school: {en: school[0], ta: school[1]}, college: {en: college[0], ta: college[1]}, professional: {en: pro[0], ta: pro[1]}}});

export const activity: Likert[] = [
  v3('activity', 'fundamentals', ['I enjoy using a computer for school projects, typing and presentations.', 'பள்ளித் திட்டங்கள், தட்டச்சு, விளக்கக்காட்சிகளுக்குக் கணினியைப் பயன்படுத்துவது எனக்குப் பிடிக்கும்.'], ['I am comfortable learning new software and getting better at everyday computer tasks.', 'புதிய மென்பொருள்களைக் கற்பதும் அன்றாடக் கணினிப் பணிகளில் மேம்படுவதும் எனக்கு வசதியாக இருக்கிறது.'], ['I use computer tools at work every day and enjoy getting faster and more accurate with them.', 'வேலையில் தினமும் கணினிக் கருவிகளைப் பயன்படுத்துகிறேன்; அவற்றில் வேகமாகவும் துல்லியமாகவும் மாறுவது எனக்குப் பிடிக்கும்.'], {subject: 'fundamentals'}),
  v3('activity', 'programming', ['I like making things on a screen, like games, animations or simple websites.', 'விளையாட்டுகள், அசைவூட்டங்கள் அல்லது எளிய இணையதளங்கள் போன்றவற்றைத் திரையில் உருவாக்குவது எனக்குப் பிடிக்கும்.'], ['I enjoy writing code or logic to build projects, even small ones.', 'சிறிய திட்டங்களாக இருந்தாலும் கோடு அல்லது தர்க்கத்தை எழுதி உருவாக்குவது எனக்குப் பிடிக்கும்.'], ['I enjoy automating repetitive tasks or working out how software behaves.', 'திரும்பத் திரும்ப வரும் பணிகளைத் தானியக்கமாக்குவதும் மென்பொருள் எப்படி நடந்துகொள்கிறது என்று கண்டுபிடிப்பதும் எனக்குப் பிடிக்கும்.'], {subject: 'programming'}),
  v3('activity', 'ai-data', ['I wonder how apps like chatbots or video suggestions know what to show me.', 'அரட்டை இயந்திரங்கள் அல்லது காணொளிப் பரிந்துரைகள் போன்ற செயலிகள் எனக்கு எதைக் காட்ட வேண்டும் என்று எப்படி அறிகின்றன என்று வியப்பாக இருக்கும்.'], ['I like finding patterns in numbers, data or results and explaining what they mean.', 'எண்கள், தரவு அல்லது முடிவுகளில் வடிவங்களைக் கண்டுபிடித்து அவற்றின் பொருளை விளக்குவது எனக்குப் பிடிக்கும்.'], ['I often look at reports or data to understand what is happening in my work.', 'என் வேலையில் என்ன நடக்கிறது என்பதைப் புரிந்துகொள்ள அறிக்கைகளையோ தரவையோ அடிக்கடி பார்க்கிறேன்.'], {subject: 'ai-data'}),
  v3('activity', 'accounting', ['I like working with numbers, like keeping track of pocket money or game scores.', 'கைச்செலவுப் பணம் அல்லது விளையாட்டு மதிப்பெண்கள் போன்ற எண்களைக் கணக்கிட்டு வைப்பது எனக்குப் பிடிக்கும்.'], ['I like accuracy with numbers, such as accounts, billing or business records.', 'கணக்குகள், பில்லிங், வணிகப் பதிவுகள் போன்ற எண்களில் துல்லியம் எனக்குப் பிடிக்கும்.'], ['I handle or closely follow invoices, accounts, taxes or business figures at work.', 'வேலையில் விலைப்பட்டியல்கள், கணக்குகள், வரிகள் அல்லது வணிக எண்களைக் கையாள்கிறேன் அல்லது நெருக்கமாகக் கவனிக்கிறேன்.'], {subject: 'accounting'}),
  v3('activity', 'cad-design', ['I enjoy drawing, building models or planning how things are made.', 'வரைவது, மாதிரிகள் செய்வது, பொருள்கள் எப்படி உருவாக்கப்படுகின்றன என்று திட்டமிடுவது எனக்குப் பிடிக்கும்.'], ['I enjoy drawing, drafting or visualising designs and layouts.', 'வரைவது, வரைவு செய்வது, வடிவமைப்புகளையும் அமைப்புகளையும் கற்பனை செய்வது எனக்குப் பிடிக்கும்.'], ['I work with, or want to work with, drawings, layouts or technical designs.', 'வரைபடங்கள், அமைப்புகள் அல்லது தொழில்நுட்ப வடிவமைப்புகளுடன் பணிபுரிகிறேன் அல்லது பணிபுரிய விரும்புகிறேன்.'], {subject: 'cad-design'}),
  v3('activity', 'hardware-security', ['I like opening up devices, fixing things or learning how online accounts are kept safe.', 'சாதனங்களைத் திறந்து பார்ப்பது, பொருள்களைச் சரிசெய்வது, இணையக் கணக்குகள் எப்படிப் பாதுகாக்கப்படுகின்றன என்று கற்பது எனக்குப் பிடிக்கும்.'], ['I like troubleshooting computers and networks or thinking about how systems are secured.', 'கணினிகளிலும் வலையமைப்புகளிலும் சிக்கல்களைத் தீர்ப்பதும் அமைப்புகள் எப்படிப் பாதுகாக்கப்படுகின்றன என்று சிந்திப்பதும் எனக்குப் பிடிக்கும்.'], ['I am the person colleagues call when a computer, network or system has a problem.', 'கணினி, வலையமைப்பு அல்லது அமைப்பில் சிக்கல் வந்தால் சக ஊழியர்கள் அழைப்பது என்னைத்தான்.'], {subject: 'hardware-security'}),
  v3('activity', 'cloud-devops', ['I wonder how a website or game stays online for millions of people.', 'ஒரு இணையதளமோ விளையாட்டோ கோடிக்கணக்கானவர்களுக்காக எப்படி இணையத்தில் இயங்குகிறது என்று வியப்பாக இருக்கும்.'], ['I am interested in servers, deployment and how applications are run at scale.', 'சேவையகங்கள், வெளியீடு, பெரிய அளவில் செயலிகள் எப்படி இயக்கப்படுகின்றன என்பதில் எனக்கு ஆர்வம் உண்டு.'], ['I am interested in how applications are deployed, monitored and kept running reliably.', 'செயலிகள் எப்படி வெளியிடப்பட்டுக் கண்காணிக்கப்பட்டு நம்பகமாக இயங்குகின்றன என்பதில் எனக்கு ஆர்வம் உண்டு.'], {subject: 'cloud-devops'}),
  v3('activity', 'digital-business', ['I like the idea of promoting something online, such as a hobby, a club or a small shop.', 'பொழுதுபோக்கு, மன்றம் அல்லது சிறிய கடை போன்றவற்றை இணையத்தில் விளம்பரப்படுத்தும் யோசனை எனக்குப் பிடிக்கும்.'], ['I like creating content, campaigns or online stores that attract customers.', 'வாடிக்கையாளர்களை ஈர்க்கும் உள்ளடக்கம், பிரச்சாரங்கள் அல்லது இணையக் கடைகளை உருவாக்குவது எனக்குப் பிடிக்கும்.'], ['I want to attract customers or grow a business through websites, social media and online sales.', 'இணையதளங்கள், சமூக ஊடகங்கள், இணைய விற்பனை மூலம் வாடிக்கையாளர்களை ஈர்க்கவும் வணிகத்தை வளர்க்கவும் விரும்புகிறேன்.'], {subject: 'digital-business'}),
  v3('activity', 'employability', ['I like speaking in class, working in groups and explaining my ideas.', 'வகுப்பில் பேசுவது, குழுவில் வேலை செய்வது, என் யோசனைகளை விளக்குவது எனக்குப் பிடிக்கும்.'], ['I want to communicate clearly in presentations, group discussions and interviews.', 'விளக்கக்காட்சிகள், குழு விவாதங்கள், நேர்காணல்களில் தெளிவாகத் தொடர்புகொள்ள விரும்புகிறேன்.'], ['I regularly present, lead meetings or mentor others, and I want to do it better.', 'நான் தொடர்ந்து விளக்கமளிக்கிறேன், கூட்டங்களை வழிநடத்துகிறேன் அல்லது பிறருக்கு வழிகாட்டுகிறேன்; அதை இன்னும் சிறப்பாகச் செய்ய விரும்புகிறேன்.'], {subject: 'employability'}),
];
const GOAL_SUBJECTS: Subject[] = ['fundamentals', 'programming', 'ai-data', 'accounting'];
const allGoals: Likert[] = [
  g('fundamentals', ['I want to feel confident using a computer for school work.', 'பள்ளிப் பணிகளுக்குக் கணினியை நம்பிக்கையுடன் பயன்படுத்த விரும்புகிறேன்.'], ['I want strong computer basics before I look for a job.', 'வேலை தேடுவதற்கு முன் வலுவான கணினி அடிப்படைகளை விரும்புகிறேன்.'], ['I want to work faster and more confidently with office tools and the computer.', 'அலுவலக மென்பொருள்களுடனும் கணினியுடனும் வேகமாகவும் நம்பிக்கையுடனும் வேலை செய்ய விரும்புகிறேன்.']),
  g('programming', ['I would like to build a small game or app as a project.', 'ஒரு திட்டமாக சிறிய விளையாட்டு அல்லது செயலியை உருவாக்க விரும்புகிறேன்.'], ['I want to become a software developer.', 'நான் மென்பொருள் உருவாக்குநராக விரும்புகிறேன்.'], ['I want to move into software development or automate parts of my work.', 'மென்பொருள் உருவாக்கத்திற்கு மாற அல்லது என் வேலையின் பகுதிகளைத் தானியக்கமாக்க விரும்புகிறேன்.']),
  g('ai-data', ['I would like to understand how AI tools work, not only use them.', 'செயற்கை நுண்ணறிவுக் கருவிகளைப் பயன்படுத்துவதோடு அவை எப்படி இயங்குகின்றன என்பதையும் புரிந்துகொள்ள விரும்புகிறேன்.'], ['I want a career working with data or AI.', 'தரவு அல்லது செயற்கை நுண்ணறிவுடன் பணிபுரியும் தொழிலை விரும்புகிறேன்.'], ['I want to use data and AI to make better decisions at work.', 'பணியில் சிறந்த முடிவுகளை எடுக்கத் தரவையும் செயற்கை நுண்ணறிவையும் பயன்படுத்த விரும்புகிறேன்.']),
  g('accounting', ['I like the idea of keeping accounts for a shop or a family business.', 'கடை அல்லது குடும்ப வணிகத்திற்குக் கணக்கு வைப்பது என்ற யோசனை எனக்குப் பிடிக்கும்.'], ['I want skills for an accounts or finance job, such as Tally and GST.', 'டேலி, ஜி.எஸ்.டி போன்ற திறன்களுடன் கணக்கு அல்லது நிதி வேலையை விரும்புகிறேன்.'], ['I want to upgrade my accounting, GST or business software skills.', 'என் கணக்கியல், ஜி.எஸ்.டி அல்லது வணிக மென்பொருள் திறன்களை மேம்படுத்த விரும்புகிறேன்.']),
  g('cad-design', ['I would like to learn to draw plans or models on a computer.', 'கணினியில் திட்ட வரைபடங்கள் அல்லது மாதிரிகள் வரையக் கற்க விரும்புகிறேன்.'], ['I want design or drafting skills that employers ask for.', 'நிறுவனங்கள் கேட்கும் வடிவமைப்பு அல்லது வரைவுத் திறன்களை விரும்புகிறேன்.'], ['I want to add CAD or design tools to my engineering or technical work.', 'என் பொறியியல் அல்லது தொழில்நுட்பப் பணியில் கேட் அல்லது வடிவமைப்புக் கருவிகளைச் சேர்க்க விரும்புகிறேன்.']),
  g('hardware-security', ['I would like to learn how computers and the internet are protected from harm.', 'கணினிகளும் இணையமும் தீங்கிலிருந்து எவ்வாறு பாதுகாக்கப்படுகின்றன என்பதைக் கற்க விரும்புகிறேன்.'], ['I want to work in IT support, networking or cyber security.', 'ஐ.டி ஆதரவு, வலையமைப்பு அல்லது இணையப் பாதுகாப்பில் பணிபுரிய விரும்புகிறேன்.'], ['I want to build skills in networking, systems support or security.', 'வலையமைப்பு, அமைப்பு ஆதரவு அல்லது பாதுகாப்பில் திறன்களை வளர்க்க விரும்புகிறேன்.']),
  g('cloud-devops', ['I want to know how apps and websites reach millions of people.', 'செயலிகளும் இணையதளங்களும் எப்படி கோடிக்கணக்கான மக்களைச் சென்றடைகின்றன என்பதை அறிய விரும்புகிறேன்.'], ['I want to work with cloud platforms and automation.', 'மேகக் கணினி தளங்களிலும் தானியக்கத்திலும் பணிபுரிய விரும்புகிறேன்.'], ['I want to move into cloud, DevOps or infrastructure roles.', 'மேகக் கணினி, டெவ்ஆப்ஸ் அல்லது உள்கட்டமைப்புப் பணிகளுக்கு மாற விரும்புகிறேன்.']),
  g('digital-business', ['I would like to learn to promote something online, like a hobby or a small shop.', 'பொழுதுபோக்கு அல்லது சிறிய கடை போன்றவற்றை இணையத்தில் விளம்பரப்படுத்தக் கற்க விரும்புகிறேன்.'], ['I want to work in digital marketing or an online business.', 'டிஜிட்டல் சந்தைப்படுத்தல் அல்லது இணைய வணிகத்தில் பணிபுரிய விரும்புகிறேன்.'], ['I want to grow a business or career through digital marketing and online sales.', 'டிஜிட்டல் சந்தைப்படுத்தல், இணைய விற்பனை மூலம் வணிகத்தையோ தொழிலையோ வளர்க்க விரும்புகிறேன்.']),
  g('employability', ['I want to speak and write better in English and in front of people.', 'ஆங்கிலத்திலும் மக்கள் முன்னிலையிலும் நன்றாகப் பேசவும் எழுதவும் விரும்புகிறேன்.'], ['I want help with communication, resumes and interviews.', 'தொடர்புத் திறன், சுயவிவரம், நேர்காணல்களுக்கு உதவி வேண்டும்.'], ['I want to improve communication and leadership for the next step in my career.', 'என் தொழிலின் அடுத்த கட்டத்திற்குத் தொடர்புத் திறனையும் தலைமைத் திறனையும் மேம்படுத்த விரும்புகிறேன்.']),
];
export const goals: Likert[] = allGoals.filter(q => GOAL_SUBJECTS.includes(q.subject!));
export const contexts: Choice[] = [
  {id: 'exp', kind: 'context', text: {en: 'How much hands-on experience do you have with computers and software?', ta: 'கணினிகள், மென்பொருள்களுடன் உங்களுக்கு எவ்வளவு நேரடி அனுபவம் உண்டு?'}, by: {
    school: {en: 'How much have you used computers so far?', ta: 'இதுவரை கணினியை எவ்வளவு பயன்படுத்தியிருக்கிறீர்கள்?'},
    professional: {en: 'How much do you use computers and software in your work today?', ta: 'இன்று உங்கள் வேலையில் கணினிகளையும் மென்பொருள்களையும் எவ்வளவு பயன்படுத்துகிறீர்கள்?'}}, options: [
    {id: 'none', label: {en: 'Hardly at all', ta: 'கிட்டத்தட்ட இல்லை'}},
    {id: 'basic', label: {en: 'A little: videos, games, messages or simple tasks', ta: 'சிறிதளவு: காணொளி, விளையாட்டு, செய்திகள் அல்லது எளிய பணிகள்'}, by: {
      college: {en: 'A little: documents, presentations and browsing for coursework', ta: 'சிறிதளவு: பாடப் பணிகளுக்கான ஆவணங்கள், விளக்கக்காட்சிகள், உலாவல்'}, professional: {en: 'Basic: email, documents and simple spreadsheets', ta: 'அடிப்படை: மின்னஞ்சல், ஆவணங்கள், எளிய விரிதாள்கள்'}}},
    {id: 'ok', label: {en: 'Comfortable: files, documents and the internet are fine', ta: 'வசதியாக: கோப்புகள், ஆவணங்கள், இணையம் பயன்படுத்த முடியும்'}, by: {
      school: {en: 'Comfortable: I can use files, documents and the internet on my own', ta: 'வசதியாக: கோப்புகள், ஆவணங்கள், இணையத்தை நானே பயன்படுத்த முடியும்'}, professional: {en: 'Comfortable: I use several business tools every day', ta: 'வசதியாக: தினமும் பல வணிகக் கருவிகளைப் பயன்படுத்துகிறேன்'}}},
    {id: 'adv', label: {en: 'Experienced: I have used programming or specialist tools', ta: 'அனுபவம் உண்டு: நிரலாக்கம் அல்லது சிறப்புக் கருவிகளைப் பயன்படுத்தியிருக்கிறேன்'}, by: {
      school: {en: 'I have already tried coding or a creative tool', ta: 'ஏற்கனவே கோடிங் அல்லது படைப்புக் கருவியை முயன்றிருக்கிறேன்'}, professional: {en: 'Advanced: I build, administer or support systems in my work', ta: 'மேம்பட்டது: வேலையில் அமைப்புகளை உருவாக்குகிறேன், நிர்வகிக்கிறேன் அல்லது ஆதரிக்கிறேன்'}}}]},
  {id: 'time', kind: 'context', text: {en: 'How many hours a week could you give beside your classes or exams?', ta: 'வகுப்புகள் அல்லது தேர்வுகளுக்கு அப்பால் வாரத்திற்கு எத்தனை மணி நேரம் ஒதுக்க முடியும்?'}, by: {
    school: {en: 'How many hours a week could you give outside school hours?', ta: 'பள்ளி நேரத்திற்கு வெளியே வாரத்திற்கு எத்தனை மணி நேரம் ஒதுக்க முடியும்?'},
    professional: {en: 'How many hours a week could you give beside work and family?', ta: 'வேலை, குடும்பத்திற்கு அப்பால் வாரத்திற்கு எத்தனை மணி நேரம் ஒதுக்க முடியும்?'}}, options: [
    {id: '4', label: {en: 'Up to 4 hours', ta: '4 மணி நேரம் வரை'}}, {id: '8', label: {en: '5 to 8 hours', ta: '5 முதல் 8 மணி நேரம்'}},
    {id: '12', label: {en: '9 to 12 hours', ta: '9 முதல் 12 மணி நேரம்'}}, {id: '99', label: {en: 'More than 12 hours', ta: '12 மணி நேரத்திற்கு மேல்'}}]},
];

export const sections = [
  {id: 'interests', en: 'What you enjoy', ta: 'உங்களுக்குப் பிடித்தவை', items: activity as Question[]},
  {id: 'goals', en: 'What you want', ta: 'நீங்கள் விரும்புவது', items: goals as Question[]},
  {id: 'about', en: 'Your situation', ta: 'உங்கள் சூழல்', items: contexts as Question[]},
];
export const questionsFor = (_aud: Audience): Question[] => sections.flatMap(x => x.items);
export const textOf = (q: Question | Choice['options'][number] | {text?: T; label?: T; by?: Partial<Record<Audience, T>>}, aud: Audience, lang: 'en' | 'ta'): string => {
  const o = q as any, base: T = o.by?.[aud] ?? o.text ?? o.label;
  return base[lang];
};
export const optionsFor = (c: Choice, aud: Audience) => c.options.filter(o => !o.only || o.only.includes(aud));
export const total = (aud: Audience) => questionsFor(aud).length;

export type Answers = Record<string, number | string>;     // Likert: 1..5; choices: option id
const EXP_RANK: Record<string, number> = {none: 2, basic: 2, ok: 3, adv: 5};   // highest level rank worth starting from
const TIME_MAX: Record<string, number> = {'4': 4, '8': 8, '12': 12, '99': 99};
const rank = (l: string) => levels.find(x => x.id === l)!.rank;

export type Pick = {id: string; title: string; level: string; weeks: number; hoursPerWeek: number; fitsTime: boolean};
export type Result = {complete: boolean; missing: number; top: {subject: Subject; label: string; percent: number; picks: Pick[]}[]; unclear: boolean};

export function score(aud: Audience, ans: Answers, catalogue: readonly Course[] = courses): Result {
  const qs = questionsFor(aud), missing = qs.filter(q => ans[q.id] === undefined || ans[q.id] === '').length;
  const lk = (q: Likert) => { const v = Number(ans[q.id]); return Number.isInteger(v) && v >= 1 && v <= 5 ? v : 3; };
  const sum = new Map<Subject, number>(), count = new Map<Subject, number>();
  for (const q of [...activity, ...goals]) { sum.set(q.subject!, (sum.get(q.subject!) ?? 0) + lk(q)); count.set(q.subject!, (count.get(q.subject!) ?? 0) + 1); }
  const pct = (sj: Subject) => {
    const n = count.get(sj) ?? 0; return n ? Math.max(0, Math.min(1, ((sum.get(sj)! / n) - 1) / 4)) : 0.5;   // 0..1 from the average of the subject's questions
  };
  const ranked = subjects.map(s => ({subject: s.id as Subject, p: pct(s.id as Subject)})).sort((x, y) => y.p - x.p || String(x.subject).localeCompare(String(y.subject)));
  const exp = String(ans['exp'] ?? 'basic'), cap = Math.min(EXP_RANK[exp] ?? 2, aud === 'school' ? 2 : 5), hours = TIME_MAX[String(ans['time'] ?? '99')] ?? 99;
  const allowed = (c: Course) => c.programType !== 'corporate' || aud === 'professional' ? (c.programType !== 'junior' || aud === 'school') : false;
  const strong = ranked.filter(r => r.p >= 0.6).slice(0, 3);
  const top = strong.map(r => {
    const pool = catalogue.filter(c => c.subject === r.subject && allowed(c)).sort((x, y) => rank(x.level) - rank(y.level) || x.weeks - y.weeks || x.title.localeCompare(y.title));
    const fit = pool.filter(c => rank(c.level) <= cap), use = (fit.length ? fit : pool.slice(0, 1));
    // Prefer the gentlest suitable starting points first, but keep one step up when the learner is experienced.
    const ordered = exp === 'ok' || exp === 'adv' ? [...use].sort((x, y) => rank(y.level) - rank(x.level) || x.title.localeCompare(y.title)) : use;
    return {subject: r.subject, label: subjectLabel(r.subject), percent: Math.round(r.p * 100), picks: ordered.slice(0, 2).map(c => ({id: c.id, title: c.title, level: levelLabel(c.level), weeks: c.weeks, hoursPerWeek: c.hoursPerWeek, fitsTime: c.hoursPerWeek <= hours}))};
  });
  return {complete: missing === 0, missing, top, unclear: top.length === 0};
}
