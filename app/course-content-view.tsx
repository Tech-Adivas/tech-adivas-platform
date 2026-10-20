import {moduleTopics} from '@/lib/module-topics';
import {Diagram} from './diagram';
import {INTENSIVE_HOURS_PER_WEEK, durationLabel, intensiveWeeks} from '@/lib/taxonomy';
import {PracticeLab} from './practice-lab';
import {tiers, type CourseContent} from '@/lib/course-content';
import {PrintButton} from './print-button';

export type CourseMeta = {title: string; level: string; programType: string; subject: string; weeks: number; hours: number; hoursPerWeek: number};

const ladder = [
  {name: 'Explored', how: 'You have seen the idea and tried a first example.'},
  {name: 'Practising', how: 'You can do it with hints and keep improving.'},
  {name: 'Proficient', how: 'You complete the weekly practical task correctly on your own.'},
  {name: 'Proven', how: 'You apply it in a project reviewed by your trainer.'},
];

/** `weeklyPlan`: the week-by-week plan (topics, labs, deliverables, checkpoints) is for enrolled learners and staff; the public course page leaves it out. */
export function CourseContentView({c, meta, weeklyPlan = false}: {c: CourseContent; meta?: CourseMeta; weeklyPlan?: boolean}) {
  const shown = weeklyPlan ? c.lessons : c.lessons.some(l => l.id) ? c.lessons.filter(l => l.sample) : c.lessons;   // a course with a full lesson set shows a sample only; the rest are for enrolled learners
  const labs = c.labs ?? [], policy = c.certification, sy = c.syllabus, shared = c.weeks.some(w => w.segments);   // `shared`: a week can span two modules, so the plan is listed week by week
  const outcomeText = (id: string) => c.outcomes.find(o => o.id === id)?.text ?? id;
  const inside = {topics: sy ? sy.modules.reduce((n, m) => n + m.units.length, 0) : c.weeks.reduce((n, w) => n + w.theory.length, 0), theory: c.modules.reduce((n, m) => n + (m.theory ?? 0), 0), hands: Math.round(c.modules.reduce((n, m) => n + (m.practical ?? 0), 0) * 10) / 10};
  return (
    <div className="cc cc-course">
      {c.status === 'approved' ? <p className="cc-draft" role="note">Curriculum {c.version} · <strong>Approved for delivery</strong>{c.reviewed ? ` on ${c.reviewed}` : ''}.</p> : <p className="cc-draft" role="note">Curriculum {c.version} · <strong>Draft</strong>: written for ADIVAS and awaiting academic review and approval. Topics and weeks may change before your batch starts.</p>}
      {meta && <section id="glance" className="cc-sec cc-glance-sec" aria-labelledby="glance-h">
        <div className="cc-glance-top"><h2 id="glance-h">Programme at a glance</h2><PrintButton /></div>
        <dl className="cc-glance">
          <div><dt>Programme</dt><dd>{meta.title}{c.meta ? ` (${c.meta.code})` : ''}</dd></div>
          <div><dt>Level</dt><dd>{meta.level}</dd></div>
          <div><dt>Programme type</dt><dd>{meta.programType}</dd></div>
          <div><dt>Subject area</dt><dd>{meta.subject}</dd></div>
          <div><dt>Duration</dt><dd>{durationLabel(meta.weeks)} (proposed)</dd></div>
          <div><dt>Training hours</dt><dd>{meta.hours} hours · about {meta.hoursPerWeek} a week</dd></div>
          {intensiveWeeks(meta.hours, meta.weeks) && <div><dt>Pace options</dt><dd>Standard: {durationLabel(meta.weeks)} at about {meta.hoursPerWeek} hours a week. Intensive (estimate): about {intensiveWeeks(meta.hours, meta.weeks)} weeks at {INTENSIVE_HOURS_PER_WEEK} hours a week (three hours a day, six days). A counsellor confirms what is available.</dd></div>}
          <div><dt>Structure</dt><dd>{c.modules.length} modules · {c.weeks.length} weekly plans with a {c.weeks.some(w => w.homework) ? 'lab, homework, deliverable and checkpoint' : 'practical, deliverable and checkpoint'} · {c.projects.length} {c.syllabus ? 'portfolio project' : 'project'}{c.projects.length > 1 ? 's' : ''}</dd></div>
          <div><dt>Language</dt><dd>English. School-level practice questions and explanations also have Tamil</dd></div>
          <div><dt>Prerequisites</dt><dd>{c.prerequisites.join(' ')}</dd></div>
          <div><dt>Tools</dt><dd>{c.tools.join(', ')}</dd></div>
          <div><dt>Recognition</dt><dd>ADIVAS certificate of completion with a public verification code. No accreditation is claimed.</dd></div>
        </dl>
        <h3 className="cc-h3">What is inside</h3>
        <ul className="cc-depth" aria-label="Depth of this programme">
          <li><b>{inside.topics}</b><span>topics taught</span></li>
          <li><b>{c.weeks.length}</b><span>weekly hands-on labs</span></li>
          <li><b>{c.weeks.length}</b><span>weekly deliverables you hand in</span></li>
          {inside.theory > 0 && <li><b>{inside.hands}</b><span>hours hands-on, {inside.theory} hours of explanation</span></li>}
          <li><b>1</b><span>portfolio project: {c.projects[0].title}</span></li>
        </ul>
        <h3 className="cc-h3">Syllabus overview</h3>
        <ol className="cc-modlist">
          {c.modules.map((m, i) => { const units = moduleTopics(c, m.id).map(u => u.replace(/^Unit [\d.]+: /, '')), lab = sy?.modules[i]?.labBrief; return (
            <li key={m.id}><span aria-hidden="true">{i + 1}</span><div><strong>{m.title}</strong><small>Week{m.weeks.length > 1 ? 's' : ''} {m.weeks[0]}{m.weeks.length > 1 ? '–' + m.weeks[m.weeks.length - 1] : ''}{m.hours ? ` · ${m.hours} hours${m.theory !== undefined && m.practical !== undefined ? ` (${m.practical} hands-on)` : ''}` : ''}</small><p>{m.objective}</p>
              <ul className="cc-units">{units.slice(0, 4).map(u => <li key={u}>{u}</li>)}</ul>
              {units.length > 4 && <details className="cc-more"><summary>{units.length - 4} more topics</summary><ul className="cc-units">{units.slice(4).map(u => <li key={u}>{u}</li>)}</ul></details>}
              {lab && <p className="cc-hands"><b>Hands-on:</b> {lab}</p>}</div></li>); })}
        </ol>
      </section>}
      <nav className="cc-nav" aria-label="On this page">
        <a href="#trail">Skill trail</a>{weeklyPlan && <a href="#weeks">Weekly plan</a>}<a href="#lessons">Sample lessons</a><a href="#practice">Practice questions</a><a href="#projects">Projects</a><a href="#assessment">Assessment</a>{sy && <a href="#syllabus">Syllabus</a>}{!!labs.length && <a href="#labs">Labs</a>}{policy && <a href="#certification">Certification</a>}
      </nav>

      <section id="trail" className="cc-sec" aria-labelledby="trail-h">
        <h2 id="trail-h">Your skill trail</h2>
        <p>You move through {c.modules.length} stations. Each week builds one skill you can show, not just a topic you have heard.</p>
        <ol className="trail">
          {c.modules.map((m, i) => (
            <li key={m.id}>
              <span className="trail-dot" aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{m.title}</h3>
                <p>{m.objective}</p>
                {weeklyPlan && <ul className="trail-weeks">{m.weeks.map(n => { const w = c.weeks[n - 1]; return <li key={n}><span>Week {n}</span> {w.title}</li>; })}</ul>}
              </div>
            </li>
          ))}
          <li className="trail-end"><span className="trail-dot" aria-hidden="true">★</span><div><h3>{c.projects[0].title}</h3><p>Your project, reviewed by a trainer.</p></div></li>
        </ol>
        <details className="cc-ladder"><summary>The ADIVAS mastery ladder: how each skill is recognised</summary>
          <ol>{ladder.map(l => <li key={l.name}><strong>{l.name}</strong> {l.how}</li>)}</ol>
          <p className="cc-note">Once you are enrolled, your Skill Passport records your level for each outcome from the weeks you complete, the work you submit and the work your trainer accepts. It is not an external qualification.</p>
        </details>
        <h3 className="cc-h3">What you will be able to do</h3>
        <ul className="cc-outcomes">{c.outcomes.map(o => <li key={o.id}>{o.text}</li>)}</ul>
        <h3 className="cc-h3">Who it suits</h3>
        <ul className="cc-aud">{c.audiences.map(a => <li key={a.tier}><strong>{tiers.find(t => t.id === a.tier)!.label}</strong> {a.fit}</li>)}</ul>
        <p><strong>Prerequisites:</strong> {c.prerequisites.join(' ')} <strong>Tools:</strong> {c.tools.join(', ')}.</p>
      </section>

      {weeklyPlan ? (<section id="weeks" className="cc-sec" aria-labelledby="weeks-h">
          <h2 id="weeks-h">Weekly plan</h2>
          {shared ? c.weeks.map(w => (
            <details key={w.n} className="cc-mod" open={w.n === 1}>
              <summary>Week {w.n}: {w.title} <span>{w.hours} h</span></summary>
              <article className="cc-week">
                <dl>
                  <div><dt>Covers</dt><dd><ul>{w.theory.map(t => <li key={t}>{t}</li>)}</ul></dd></div>
                  <div><dt>Practical</dt><dd>{w.lab}</dd></div>
                  {w.homework && <div><dt>Homework</dt><dd>{w.homework}</dd></div>}
                  <div><dt>Time</dt><dd>{w.hours} hours{w.theoryHours ? ` (${w.theoryHours} theory, ${w.labHours} lab)` : ''}</dd></div>
                  <div><dt>Deliverable</dt><dd>{w.deliverable}</dd></div>
                  <div><dt>Weekly checkpoint</dt><dd>{w.checkpoint}</dd></div>
                  <div><dt>You will be able to</dt><dd>{w.outcomes.map(outcomeText).join(' ')}</dd></div>
                </dl>
              </article>
            </details>
          )) : c.modules.map(m => (
            <details key={m.id} className="cc-mod" open={m.id === c.modules[0].id}>
              <summary>{m.title} <span>Weeks {m.weeks[0]}{m.weeks.length > 1 ? '–' + m.weeks[m.weeks.length - 1] : ''}</span></summary>
              {m.weeks.map(n => {
                const w = c.weeks[n - 1];
                return (
                  <article key={n} className="cc-week">
                    <h3>Week {n}: {w.title}</h3>
                    <dl>
                      <div><dt>Theory</dt><dd><ul>{w.theory.map(t => <li key={t}>{t}</li>)}</ul></dd></div>
                      <div><dt>Lab</dt><dd>{w.lab}</dd></div>
                      {w.homework && <div><dt>Homework</dt><dd>{w.homework}</dd></div>}
                      <div><dt>Deliverable</dt><dd>{w.deliverable}</dd></div>
                      <div><dt>Weekly checkpoint</dt><dd>{w.checkpoint}</dd></div>
                      <div><dt>You will be able to</dt><dd>{w.outcomes.map(outcomeText).join(' ')}</dd></div>
                    </dl>
                  </article>
                );
              })}
            </details>
          ))}
        </section>) : <p className="cc-note cc-weeks-note" role="note">The week-by-week plan, with each week's labs, deliverables and checkpoint, is shared with enrolled learners inside their course.</p>}

      <section id="lessons" className="cc-sec" aria-labelledby="lessons-h">
        <h2 id="lessons-h">{shown.length === c.lessons.length ? 'Sample lessons' : `Sample lessons (${shown.length} of ${c.lessons.length})`}</h2>
        {shown.map((l, i) => (
          <article key={i} className="cc-lesson">
            <p className="cc-eyebrow">Week {l.week}</p>
            <h3>{l.title}</h3>
            <p>{l.explain}</p>
            {l.diagram && <Diagram d={l.diagram} />}
            <h4>Step by step</h4>
            <ol>{l.steps.map(s => <li key={s}>{s}</li>)}</ol>
            <h4>In real life</h4><p>{l.realWorld}</p>
            <h4>Worked example</h4>
            <div className="cc-worked"><p><strong>Problem.</strong> {l.worked.problem}</p><p><strong>Solution.</strong> {l.worked.solution}</p></div>
            <h4>Common mistakes</h4><ul>{l.mistakes.map(s => <li key={s}>{s}</li>)}</ul>
            <h4>Try it yourself</h4><ul>{l.practice.map(s => <li key={s}>{s}</li>)}</ul>
            {!!l.resources?.length && <><h4>Learn more</h4><ul className="cc-res">{l.resources.map((r, k) => <li key={k}>
              {r.type === 'file' ? <a href={'/api/files?id=' + encodeURIComponent(r.fileId || '')}>{r.title} (download)</a>
                : <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}{r.type === 'video' ? ' (video)' : ''}</a>}
              {r.type === 'video' && r.transcript && <details><summary>Read the transcript</summary><p>{r.transcript}</p></details>}
            </li>)}</ul></>}
          </article>
        ))}
      </section>

      <section id="practice" className="cc-sec" aria-labelledby="practice-h">
        <h2 id="practice-h">Try the questions</h2>
        <p>The same skills are asked at three levels: School (Classes 6–12), College and Professional. Switch the level (School level also offers Tamil), and say how sure you are before you check: knowing what you are unsure about is part of learning.</p>
        <PracticeLab questions={c.questions} />
      </section>

      <section id="projects" className="cc-sec" aria-labelledby="projects-h">
        <h2 id="projects-h">Projects</h2>
        {c.projects.map(p => (
          <article key={p.title} className="cc-project">
            <h3>{p.title}</h3>
            <p>{p.problem}</p>
            <h4>Tasks</h4><ol>{p.tasks.map(t => <li key={t}>{t}</li>)}</ol>
            <div className="cc-io"><div><h4>Sample input</h4><pre>{p.sampleInput}</pre></div><div><h4>Expected output</h4><pre>{p.expectedOutput}</pre></div></div>
            <h4>How it is assessed</h4>
            <table className="cc-rubric"><thead><tr><th scope="col">Criterion</th><th scope="col">Weight</th></tr></thead><tbody>{p.rubric.map(r => <tr key={r.criterion}><td>{r.criterion}</td><td>{r.weight}%</td></tr>)}</tbody></table>
            <p><strong>Stretch challenge:</strong> {p.extension}</p>
          </article>
        ))}
      </section>

      <section id="assessment" className="cc-sec" aria-labelledby="assess-h">
        <h2 id="assess-h">How you are assessed</h2>
        <p>{c.assessmentBlueprint.weeklyFormat}</p>
        <p><strong>Practical work.</strong> {c.assessmentBlueprint.practical}</p>
        <table className="cc-rubric"><thead><tr><th scope="col">What trainers look for</th><th scope="col">Weight</th></tr></thead><tbody>{c.assessmentBlueprint.rubric.map(r => <tr key={r.criterion}><td>{r.criterion}</td><td>{r.weight}%</td></tr>)}</tbody></table>
        <h3 className="cc-h3">Where this can lead</h3>
        <ul>{c.careerOutcomes.map(o => <li key={o}>{o}</li>)}</ul>
        <p className="cc-note">These describe skills you will build. ADIVAS does not guarantee jobs, placement or salary.</p>
      </section>
      {sy && <section id="syllabus" className="cc-sec" aria-labelledby="syllabus-h">
        <h2 id="syllabus-h">Detailed syllabus</h2>
        <p className="cc-note">From the institute's 2026/27 curriculum master (reviewed {sy.reviewed}). {sy.status}. {sy.positioning}.</p>
        <div className="cc-table-wrap"><table className="cc-overview"><thead><tr><th scope="col">Module</th><th scope="col">Hours</th><th scope="col">Theory / lab</th><th scope="col">Outcome</th></tr></thead><tbody>
          {sy.modules.map(m => <tr key={m.id}><th scope="row"><span>{m.seq}</span> {m.title}</th><td data-label="Hours">{m.hours}</td><td data-label="Theory / lab">{m.theory} / {m.lab}</td><td data-label="Outcome">{m.outcome}</td></tr>)}</tbody></table></div>
        {sy.modules.map(m => (
          <details key={m.id} className="cc-mod"><summary>{m.seq}. {m.title} <span>{m.hours} h</span></summary>
            <h4>Units</h4><ul>{m.units.map(u => <li key={u}>{u}</li>)}</ul>
            <h4>Practical lab</h4><p>{m.labBrief}</p>
            <h4>Evidence required</h4><p>{m.evidence}</p>
            <h4>Suggested assessment</h4><p>{m.assessment}</p>
          </details>))}
      </section>}
      {sy && <section id="syllabus-labs" className="cc-sec" aria-labelledby="sylabs-h">
        <h2 id="sylabs-h">Labs and portfolio project</h2>
        <div className="cc-table-wrap"><table className="cc-overview"><thead><tr><th scope="col">Lab</th><th scope="col">Title</th><th scope="col">Evidence</th><th scope="col">Quality check</th></tr></thead><tbody>
          {sy.labs.map(l => <tr key={l.id}><th scope="row">{l.capstone ? 'Portfolio project' : `Lab ${l.module}`}</th><td data-label="Title">{l.title}</td><td data-label="Evidence">{l.evidence}</td><td data-label="Quality check">{l.rubric}</td></tr>)}</tbody></table></div>
        <h3 className="cc-h3">Suggested assessment framework</h3>
        <p>Labs and projects support guided practice. Course assessments use quizzes at their published pass marks. Certificate eligibility also requires course completion and attendance.</p>
      </section>}
      {!!labs.length && <section id="labs" className="cc-sec" aria-labelledby="labs-h">
        <h2 id="labs-h">Practical labs and assessments</h2>
        <p>{labs.filter(l => l.kind !== 'assessment').length} guided labs and {labs.filter(l => l.kind === 'assessment').length} assessments, each with downloadable practice data, a published marking rubric and trainer feedback. The full lab sheets open to enrolled learners.</p>
        <div className="cc-table-wrap"><table className="cc-overview"><thead><tr><th scope="col">Code</th><th scope="col">Title</th><th scope="col">Level</th><th scope="col">Guided time</th><th scope="col">Week</th></tr></thead><tbody>
          {labs.map(l => <tr key={l.code}><th scope="row">{l.code}</th><td data-label="Title">{l.title}</td><td data-label="Level">{l.difficulty}</td><td data-label="Guided time">{l.minutes >= 60 ? `${Math.floor(l.minutes / 60)} h${l.minutes % 60 ? ' ' + (l.minutes % 60) + ' min' : ''}` : `${l.minutes} min`}</td><td data-label="Week">{l.week}</td></tr>)}</tbody></table></div>
      </section>}
      {policy && <section id="certification" className="cc-sec" aria-labelledby="cert-h">
        <h2 id="cert-h">Certification</h2>
        <p>The replacement quiz-based certification policy is awaiting academic review. New certificates for this programme remain on hold until that review is complete.</p>
      </section>}
    </div>
  );
}
