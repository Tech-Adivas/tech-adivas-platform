import {norm} from './course-search';

/**
 * Skills that employers name in entry-level job adverts, with the other ways they are written. Used by the job-advert check on "Ask ADIVAS".
 * Add a skill when a real advert uses a word that is not here. A skill that no course teaches is shown as "not taught", never hidden.
 * Format: "Name|alias|alias". Names are what the visitor sees.
 */
const RAW = `Tally Prime|tally|tally prime|tallyprime|tally erp
GST|gst|goods and services tax
GST returns (GSTR-1, GSTR-3B)|gstr|gstr-1|gstr 1|gstr-3b|gstr 3b|gst return|gst filing
e-way bill|e-way|eway|e way bill
e-invoice|e-invoicing|einvoice|e invoice
TDS|tds|tax deducted at source
Bank reconciliation|bank reconciliation|brs
Accounting and bookkeeping|bookkeeping|book keeping|accounting|accounts assistant|accounts executive|ledger|journal entries|vouchers
Payroll|payroll|salary processing
Income tax filing|income tax|itr
Inventory and stock|inventory|stock management|stock control
MS Excel|excel|advanced excel|spreadsheet|vlookup|xlookup|pivot|pivot table
MS Word|ms word|word processing|microsoft word
PowerPoint|powerpoint|ppt|presentations
MS Office|ms office|microsoft office|office automation|computer basics
Typing and data entry|data entry|typing
Email and Outlook|outlook|email etiquette|mail merge
Python|python|python programming
Django|django
Flask|flask
FastAPI|fastapi
Java|java|core java|j2ee|jdk
Spring Boot|spring boot|springboot|spring
Hibernate and JPA|hibernate|jpa
JavaScript|javascript|js|ecmascript
TypeScript|typescript
React|react|reactjs|react.js
Angular|angular
Node.js|node|nodejs|node.js|express
HTML and CSS|html|css|html5|css3|front end|frontend
PHP|php
Laravel|laravel
C and C++|c++|cpp|c programming|c language
.NET and C#|.net|dotnet|asp.net|c#|csharp
REST APIs|rest api|restful|rest apis|api development
SQL|sql
MySQL|mysql
PostgreSQL|postgres|postgresql
MongoDB|mongodb|mongo|nosql
Git and GitHub|git|github|version control
Docker|docker|containers
Kubernetes|kubernetes|k8s
AWS|aws|amazon web services
Azure|azure
Cloud computing|cloud|devops|ci/cd|cicd
Linux|linux|ubuntu|shell scripting|bash
Software testing|unit test|testing|junit|pytest|qa|test cases|selenium
Data structures and algorithms|dsa|data structures|algorithms
Full stack development|full stack|fullstack
Power BI|power bi|powerbi|dax|power query
Tableau|tableau
Data analysis|data analysis|data analytics|data analyst|analytics
Statistics|statistics|statistical
pandas and NumPy|pandas|numpy
Data visualisation and dashboards|dashboard|visualisation|visualization|data visualization
Machine learning|machine learning|ml|scikit-learn|sklearn|model training
Data science|data science|data scientist
ETL and data pipelines|etl|data pipeline|data warehouse
Generative AI and prompts|generative ai|genai|chatgpt|prompt|prompt engineering|llm|large language model|copilot|gemini
AI tools at work|ai tools|artificial intelligence|ai|ai automation
AI agents|ai agent|agentic
RAG and retrieval|rag|retrieval|vector database|embeddings
Process automation|automation|rpa|zapier|n8n
Computer hardware|hardware|assembly|pc assembly|laptop repair|chip level
Troubleshooting and support|troubleshoot|troubleshooting|technical support|help desk|helpdesk|it support|desktop support|remote support
Windows installation|windows installation|os installation|bios|operating system
Networking|networking|tcp/ip|tcp ip|subnet|subnetting|lan|wan|wifi|wi-fi|router|network engineer
CCNA|ccna|cisco
CCTV|cctv|surveillance
Active Directory|active directory|group policy
Printers and peripherals|printer|printers|peripherals
Fibre and cabling|fibre|fiber|ftth|crimping|cabling|splicing
Cyber security|cyber security|cybersecurity|information security|infosec|security analyst
Ethical hacking|ethical hacking|penetration testing|pentest|vapt|kali
SOC and SIEM|soc|siem|incident response|splunk
Firewall|firewall|vpn
OWASP and application security|owasp|application security|secure coding|vulnerability
AutoCAD|autocad|cad|drafting|2d drafting|draughtsman|draftsman
3D design|3d|3d modelling|3d modeling|solidworks|revit|sketchup
Photoshop|photoshop|photo editing
Illustrator|illustrator|vector graphics
CorelDRAW|coreldraw|corel draw|corel
Canva and graphic design|canva|graphic design|designer|poster
Video editing|video editing|premiere|capcut|reel
Digital marketing|digital marketing|online marketing
SEO|seo|search engine optimisation|search engine optimization
Social media marketing|social media|instagram|facebook|content calendar
Google Ads and Meta Ads|google ads|meta ads|facebook ads|ppc|paid ads|adwords
Google Analytics|google analytics|ga4|analytics tools
Content writing|content writing|copywriting|blog
WhatsApp and email marketing|whatsapp marketing|email marketing|bulk email|newsletter
E-commerce|e-commerce|ecommerce|online store|shopify
Communication skills|communication|english communication|spoken english|presentation skills
Resume and interview skills|resume|cv|interview|interview skills
Soft skills|soft skills|teamwork|time management|customer service
Teaching and training|teaching|trainer|faculty|tutor|lesson plan
Project work and portfolio|project work|capstone`;

export type SkillTerm = {skill: string; aliases: string[]};
export const SKILLS: SkillTerm[] = RAW.split('\n').map(l => { const [skill, ...aliases] = l.split('|'); return {skill, aliases: aliases.map(a => norm(a)).filter(Boolean)}; });

const wrap = (t: string) => ' ' + norm(t) + ' ';
/** Skills named in an advert: whole words or phrases only, so "ml" never matches inside another word. Order of first appearance. */
export function skillsInAdvert(text: string): string[] {
  const hay = wrap(text.slice(0, 6000));
  const found: {skill: string; at: number}[] = [];
  for (const s of SKILLS) {
    let at = -1;
    for (const a of s.aliases) { const i = hay.indexOf(' ' + a + ' '); if (i >= 0 && (at < 0 || i < at)) at = i; }
    if (at >= 0) found.push({skill: s.skill, at});
  }
  return found.sort((a, b) => a.at - b.at).map(f => f.skill);
}

/** `named` is true when the skill appears in the course's own title or topic list (the course is about it), not only in one weekly unit. */
export type TaughtEntry = {courseId: string; courseTitle: string; weeks: number; unit: string; week?: number; named?: boolean};
export type SkillMatch = {skill: string; taught: TaughtEntry[]};

/**
 * Where each skill is taught, from the course units only (module titles, weekly titles and weekly theory points, and the catalogue topics),
 * never from a lab or lesson that merely mentions a tool. `index` is built once from the public courses (lib/xray.ts).
 */
export function matchSkills(skills: string[], index: Map<string, TaughtEntry[]>): SkillMatch[] {
  return skills.map(skill => ({skill, taught: index.get(skill) ?? []}));
}

/** Programming languages: a course named for one language is not suggested for an advert that asks for a different one and not that one. */
const LANGS: {skill: string; title: RegExp}[] = [
  {skill: 'Java', title: /\bjava\b(?!script)/i}, {skill: 'Python', title: /python/i}, {skill: 'JavaScript', title: /\bmern\b|javascript/i},
  {skill: 'C and C++', title: /\bc\s?(&|and)\s?c\+\+|\bc\+\+/i}, {skill: 'PHP', title: /\bphp\b/i}, {skill: '.NET and C#', title: /\.net|\bc#/i},
];
const unsuitable = (title: string, asked: Set<string>) => LANGS.some(l => l.title.test(title) && !asked.has(l.skill) && LANGS.some(o => o !== l && asked.has(o.skill)));

/**
 * The courses that teach the most of the skills an advert names, best first (not a sequence: a learner usually needs only the first one or two).
 * A course named for a skill counts double, one that merely teaches it in a weekly unit counts once; among equals the shorter course comes first.
 */
export function bestCourses(matches: SkillMatch[], max = 3): {courseId: string; courseTitle: string; weeks: number; covers: string[]}[] {
  const asked = new Set(matches.map(m => m.skill));
  const tally = new Map<string, {courseId: string; courseTitle: string; weeks: number; covers: string[]; score: number}>();
  for (const m of matches) for (const t of m.taught) {
    if (unsuitable(t.courseTitle, asked)) continue;
    const e = tally.get(t.courseId) ?? {courseId: t.courseId, courseTitle: t.courseTitle, weeks: t.weeks, covers: [], score: 0};
    if (!e.covers.includes(m.skill)) { e.covers.push(m.skill); e.score += t.named ? 2 : 1; }
    tally.set(t.courseId, e);
  }
  return [...tally.values()].sort((a, b) => b.score - a.score || a.weeks - b.weeks).slice(0, max).map(({courseId, courseTitle, weeks, covers}) => ({courseId, courseTitle, weeks, covers}));
}
