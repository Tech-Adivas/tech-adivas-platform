import {ArrowUpRight, Languages, Layers, Route, ShieldCheck, Target} from 'lucide-react';
import {EducationHeader, EducationFooter} from './education';
import {Diagram} from './diagram';
import {PathwayFinder} from './pathway-finder';
import {courses, levels, subjects, levelLabel} from '@/lib/taxonomy';
import {loadCourseContent} from '@/lib/course-content-server';

const ladders = ['programming', 'ai-data', 'cloud-devops', 'accounting'] as const;

export function SchoolHome() {
  const contents = courses.map(c => loadCourseContent(c.id)).filter((c): c is NonNullable<typeof c> => !!c);
  const stats = [
    {n: courses.length, l: 'programmes'},
    {n: contents.reduce((a, c) => a + c.weeks.length, 0).toLocaleString('en-IN'), l: 'planned weeks of curriculum'},
    {n: contents.reduce((a, c) => a + c.questions.length, 0).toLocaleString('en-IN'), l: 'bilingual practice questions'},
    {n: 3, l: 'levels: School · College · Professional'},
  ];
  const featured = courses.find(c => c.id === 'cloud-devops')!;
  const featuredContent = loadCourseContent(featured.id);
  const slim = courses.map(c => ({id: c.id, title: c.title, level: c.level, levelRank: levels.find(l => l.id === c.level)!.rank, subject: c.subject, weeks: c.weeks, type: c.programType}));
  const demo = {kind: 'flow' as const, nodes: [{en: 'Learn the idea', ta: 'கருத்தைக் கற்க'}, {en: 'Try it in the lab', ta: 'ஆய்வகத்தில் முயல்க'}, {en: 'Check your skill', ta: 'திறனைச் சரிபார்க்க'}, {en: 'Build a project', ta: 'திட்டம் உருவாக்க'}], alt: {en: 'Learn, practise, check, build.', ta: 'கற்றல், பயிற்சி, சரிபார்ப்பு, உருவாக்கம்.'}};

  return <>
    <EducationHeader />
    <main id="main" className="hm">
      <section className="hm-hero">
        <div className="hm-wrap hm-hero-grid">
          <div>
            <p className="hm-eyebrow">ADIVAS · School of Future Technologies · Madurai</p>
            <h1>Learn skills you can <span>show</span>, not just certificates you can frame.</h1>
            <p className="hm-lede">Practical technology programmes for school students, college students and working professionals, taught in English with Tamil support, built around weekly practice and real projects.</p>
            <div className="hm-cta">
              <a className="hm-btn" href="#pathway">Find my pathway <ArrowUpRight size={18} aria-hidden="true" /></a>
              <a className="hm-link" href="/school/courses">Browse all {courses.length} programmes</a>
            </div>
            <p className="hm-assoc">In association with TCPS IT Education Pvt Ltd</p>
          </div>
          {featuredContent && (
            <aside className="hm-trail" aria-label="Example skill trail">
              <p className="hm-eyebrow">Example skill trail</p>
              <h2>{featured.title}</h2>
              <ol>{featuredContent.modules.slice(0, 5).map((m, i) => <li key={m.id}><span aria-hidden="true">{i + 1}</span><div><strong>{m.title}</strong><small>Weeks {m.weeks[0]}{m.weeks.length > 1 ? '–' + m.weeks[m.weeks.length - 1] : ''}</small></div></li>)}</ol>
              <a href={'/school/courses/' + featured.id + '#trail'}>See the full trail <ArrowUpRight size={16} aria-hidden="true" /></a>
            </aside>
          )}
        </div>
        <ul className="hm-stats hm-wrap" aria-label="ADIVAS at a glance">{stats.map(s => <li key={s.l}><strong>{s.n}</strong><span>{s.l}</span></li>)}</ul>
      </section>

      <section id="pathway" className="hm-sec">
        <div className="hm-wrap">
          <p className="hm-eyebrow">Career discovery</p>
          <h2>Not sure where to start? Tell us two things.</h2>
          <p className="hm-sub">We will suggest programmes to explore first. It takes ten seconds and nothing is stored.</p>
          <PathwayFinder courses={slim} subjects={subjects.map(s => ({id: s.id, label: s.label, goal: s.goal}))} />
        </div>
      </section>

      <section className="hm-sec alt">
        <div className="hm-wrap">
          <p className="hm-eyebrow">Learning ladders</p>
          <h2>Start where you are. Go as far as you want.</h2>
          <div className="hm-ladders">
            {ladders.map(id => {
              const s = subjects.find(x => x.id === id)!;
              const steps = courses.filter(c => c.subject === id && c.programType !== 'diploma' && c.programType !== 'advanced-diploma')
                .sort((a, b) => levels.findIndex(l => l.id === a.level) - levels.findIndex(l => l.id === b.level) || a.title.localeCompare(b.title)).slice(0, 4);
              return (
                <article key={id}>
                  <h3>{s.label}</h3>
                  <ol>{steps.map(c => <li key={c.id}><a href={'/school/courses/' + c.id}><span>{levelLabel(c.level)}</span>{c.title}</a></li>)}</ol>
                  <a className="hm-more" href={'/school/courses?subject=' + id}>All {s.label.split(' ')[0]} programmes <ArrowUpRight size={15} aria-hidden="true" /></a>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="hm-sec">
        <div className="hm-wrap">
          <p className="hm-eyebrow">How learning works here</p>
          <h2>Built around practice, not slides.</h2>
          <div className="hm-feats">
            {[{i: Route, t: 'A skill trail for every course', p: 'Each course is a trail of weekly stops. Every week has a lab, a deliverable and a checkpoint tied to a skill you can show.', h: '/school/courses/computer-basics#trail'},
              {i: Layers, t: 'One skill, three levels', p: 'Practice questions are written for School, College and Professional learners, so the same idea fits your starting point.', h: '/school/courses/computer-basics#practice'},
              {i: Languages, t: 'Tamil and English together', p: 'Questions, options and explanations are available in both languages. Switch any time.', h: '/school/courses/computer-basics#practice'},
              {i: Target, t: 'Confidence, not just scores', p: 'Say how sure you are before you check. We help you spot what you think you know but do not.', h: '/school/courses/computer-basics#practice'}].map(f =>
              <a key={f.t} href={f.h} className="hm-feat"><f.i size={26} aria-hidden="true" /><h3>{f.t}</h3><p>{f.p}</p></a>)}
          </div>
          <div className="hm-demo"><p><strong>The weekly rhythm</strong></p><Diagram d={demo} /></div>
        </div>
      </section>

      <section className="hm-sec alt">
        <div className="hm-wrap hm-trust">
          <ShieldCheck size={30} aria-hidden="true" />
          <div>
            <h2>Honest by design.</h2>
            <p>We do not promise jobs or placement. Our curriculum is a draft under academic review, and we say so on every course page. Your assessment feedback comes from a trainer, and you can always ask a counsellor before you decide.</p>
          </div>
          <a className="hm-btn" href="/school/contact?interest=Course%20enquiry">Speak to our team <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </section>
    </main>
    <EducationFooter />
  </>;
}
