import {tcpsCourses, tcpsDuration} from '@/lib/sites';
import {programTypeLabel} from '@/lib/taxonomy';
import {tcpsMeta} from '@/lib/tcps-seo';
import {CampusPhoto} from '@/app/campus-photo';

export const generateMetadata = () => tcpsMeta({title: 'Diploma, accounting, programming and design courses in Madurai', description: 'Diploma, certificate and foundation courses at the TCPS study centre in Anna Nagar, Madurai.', path: '/tcps/courses'});

export default function Page() {
  return (
    <>
      <div className="tc-page-head tc-head-split"><div><h1>All courses</h1><p className="tc-lede">{tcpsCourses.length} courses at the study centre in Anna Nagar. Choose one to see the topics, the fee and how to enquire.</p></div><CampusPhoto id="tcps-lab-wall" /></div>
      <ul className="tc-grid">{tcpsCourses.map(c => <li key={c.id}><a className="tc-card" href={'/tcps/courses/' + c.id}><h2 className="tc-h3">{c.title}</h2><span className="tc-card-meta"><span className="tc-chip">{programTypeLabel(c.programType)}</span><span className="tc-chip">{tcpsDuration(c.weeks)}</span></span><span className="tc-card-go">View course</span></a></li>)}</ul>
    </>
  );
}
