import {subjects, courses, type Subject} from './taxonomy';

/** What the homepage says about each subject area. `builds` is a plain statement of the kind of work a learner produces; it makes no outcome promise. */
const copy: Record<Subject, {short: string; builds: string}> = {
  fundamentals: {short: 'Computer basics', builds: 'professional documents, spreadsheets and a digital portfolio you can keep'},
  programming: {short: 'Programming', builds: 'working programs and applications, with tests, that you can demonstrate'},
  'ai-data': {short: 'AI & Data', builds: 'dashboards, data analysis and AI-assisted work that you have checked and can explain'},
  accounting: {short: 'Accounting', builds: 'sets of books with vouchers, GST entries and reconciliations'},
  'cad-design': {short: 'CAD & Design', builds: 'dimensioned drawings and design files ready to plot or publish'},
  'hardware-security': {short: 'Hardware & Security', builds: 'a working network or system, a fault-finding log and a security checklist'},
  'cloud-devops': {short: 'Cloud & DevOps', builds: 'a small system deployed, monitored and recoverable on the cloud'},
  'digital-business': {short: 'Digital business', builds: 'an online store or campaign with reports on how it performed'},
  employability: {short: 'Career skills', builds: 'a reviewed resume, a portfolio and interview practice'},
};
/** The homepage skill areas, from the real taxonomy and catalogue (counts are live). Order: the subjects with the most programmes first, so the field leads with what is on offer. */
export function homeAreas() {
  return subjects.map(s => ({id: s.id as Subject, label: copy[s.id as Subject].short, builds: copy[s.id as Subject].builds, href: '/school/courses?subject=' + s.id, courses: courses.filter(c => c.subject === s.id).length}))
    .filter(a => a.courses > 0).sort((a, b) => b.courses - a.courses || a.label.localeCompare(b.label));
}

/** The short, friendly name of a subject area, used on cards and chips. */
export const areaLabel = (id: Subject) => copy[id].short;
