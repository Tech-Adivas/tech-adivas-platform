import {tcpsCourses, tcpsDuration} from '@/lib/sites';
import {programTypeLabel} from '@/lib/taxonomy';
import {TcpsCourseSearch} from '../course-search';
import {tcpsMeta} from '@/lib/tcps-seo';

export const generateMetadata = () => tcpsMeta({title: 'Diploma, accounting, programming and design courses in Madurai', description: 'Diploma, certificate and foundation courses at the TCPS study centre in Anna Nagar, Madurai.', path: '/tcps/courses'});

export default function Page() {
  return (
    <>
      <div className="tc-page-head"><h1>All courses</h1><p className="tc-lede">{tcpsCourses.length} courses at the study centre in Anna Nagar. Choose one to see the topics, the fee and how to enquire.</p></div>
      <TcpsCourseSearch courses={tcpsCourses.map(c => ({id: c.id, title: c.title, type: c.programType, typeLabel: programTypeLabel(c.programType), duration: tcpsDuration(c.weeks)}))} />
    </>
  );
}
