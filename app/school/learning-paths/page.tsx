import {EducationHeader, EducationFooter} from '@/app/education';
import {pageMeta} from '@/lib/seo';
import {listedProgrammes as programmes} from '@/lib/programmes';
import {publicCourses} from '@/lib/taxonomy';
import {categories} from '@/lib/course-categories';
import {tierNames} from '@/lib/programmes';
import '@/app/styles/ui.css';
export const metadata = pageMeta({title: 'Learning Paths: courses and programmes in Madurai', description: 'ADIVAS learning paths in Madurai: open courses in AI, data, software and cloud, and planned programmes in four pathways, each ending in work you present and defend.', absoluteTitle: true, path: '/school/learning-paths'});

export default function Page() {
  return <><EducationHeader />
    <main id="main" className="ui"><header className="ui-phero ui-phero--compact"><div className="ui-phero__in">
      <ol className="ui-crumbs" aria-label="Breadcrumb"><li><a href="/school">ADIVAS</a></li><li aria-current="page">Learning Paths</li></ol>
      <p className="ui-eyebrow">Learning paths</p>
      <h1>Two ways to learn. <span className="ui-grad">Both end in real work.</span></h1>
      <p className="ui-lede">A course teaches one subject. A programme joins several into a pathway that ends in a capstone you present and defend. Not sure where to start? <a href="/school/diagnostic">Take the free diagnostic</a>.</p>
    </div></header><div className="ui-wrap">
      <div className="ui-doors">
        <a className="ui-door" data-cat="software" href="/school/courses"><small>Open now</small><b>Courses ({publicCourses.length})</b><p>One subject and a portfolio project, in {categories.length} groups: software, generative AI, data, AI for work and young learners.</p><span>Browse courses →</span></a>
        <a className="ui-door" data-cat="genai" href="/school/programmes"><small>Planned</small><b>Programmes ({programmes.length})</b><p>{tierNames.length} pathways that join several subjects and end in a capstone you present and defend.</p><span>Browse programmes →</span></a>
      </div>
    </div></main><EducationFooter /></>;
}
