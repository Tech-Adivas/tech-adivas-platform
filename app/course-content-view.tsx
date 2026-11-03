import {Diagram} from './diagram';
import {PracticeLab} from './practice-lab';
import {tiers, type CourseContent} from '@/lib/course-content';

const ladder = [
  {name: 'Explored', how: 'You have seen the idea and tried a first example.'},
  {name: 'Practising', how: 'You can do it with hints and keep improving.'},
  {name: 'Proficient', how: 'You complete the weekly practical task correctly on your own.'},
  {name: 'Proven', how: 'You apply it in a project reviewed by your trainer.'},
];

export function CourseContentView({c}: {c: CourseContent}) {
  const outcomeText = (id: string) => c.outcomes.find(o => o.id === id)?.text ?? id;
  return (
    <div className="cc">
      <p className="cc-draft" role="note">Curriculum {c.version} · <strong>Draft</strong>: written for ADIVAS and awaiting academic review and approval. Topics and weeks may change before your batch starts.</p>
      <nav className="cc-nav" aria-label="On this page">
        <a href="#trail">Skill trail</a><a href="#weeks">Weekly plan</a><a href="#lessons">Sample lessons</a><a href="#practice">Practice questions</a><a href="#projects">Projects</a><a href="#assessment">Assessment</a>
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
                <ul className="trail-weeks">{m.weeks.map(n => { const w = c.weeks[n - 1]; return <li key={n}><span>Week {n}</span> {w.title}</li>; })}</ul>
              </div>
            </li>
          ))}
          <li className="trail-end"><span className="trail-dot" aria-hidden="true">★</span><div><h3>{c.projects[0].title}</h3><p>Your project, reviewed by a trainer.</p></div></li>
        </ol>
        <details className="cc-ladder"><summary>The ADIVAS mastery ladder: how each skill is recognised</summary>
          <ol>{ladder.map(l => <li key={l.name}><strong>{l.name}</strong> {l.how}</li>)}</ol>
          <p className="cc-note">Skill-level tracking is being added to the learner workspace. Your trainer already reviews weekly practical work.</p>
        </details>
        <h3 className="cc-h3">What you will be able to do</h3>
        <ul className="cc-outcomes">{c.outcomes.map(o => <li key={o.id}>{o.text}</li>)}</ul>
        <h3 className="cc-h3">Who it suits</h3>
        <ul className="cc-aud">{c.audiences.map(a => <li key={a.tier}><strong>{tiers.find(t => t.id === a.tier)!.label}</strong> {a.fit}</li>)}</ul>
        <p><strong>Prerequisites:</strong> {c.prerequisites.join(' ')} <strong>Tools:</strong> {c.tools.join(', ')}.</p>
      </section>

      <section id="weeks" className="cc-sec" aria-labelledby="weeks-h">
        <h2 id="weeks-h">Weekly plan</h2>
        {c.modules.map(m => (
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
                    <div><dt>Homework</dt><dd>{w.homework}</dd></div>
                    <div><dt>Deliverable</dt><dd>{w.deliverable}</dd></div>
                    <div><dt>Weekly checkpoint</dt><dd>{w.checkpoint}</dd></div>
                    <div><dt>You will be able to</dt><dd>{w.outcomes.map(outcomeText).join(' ')}</dd></div>
                  </dl>
                </article>
              );
            })}
          </details>
        ))}
      </section>

      <section id="lessons" className="cc-sec" aria-labelledby="lessons-h">
        <h2 id="lessons-h">Sample lessons</h2>
        {c.lessons.map((l, i) => (
          <article key={i} className="cc-lesson">
            <p className="cc-eyebrow">Week {l.week}</p>
            <h3>{l.title}</h3>
            <p>{l.explain}</p>
            <Diagram d={l.diagram} />
            <h4>Step by step</h4>
            <ol>{l.steps.map(s => <li key={s}>{s}</li>)}</ol>
            <h4>In real life</h4><p>{l.realWorld}</p>
            <h4>Worked example</h4>
            <div className="cc-worked"><p><strong>Problem.</strong> {l.worked.problem}</p><p><strong>Solution.</strong> {l.worked.solution}</p></div>
            <h4>Common mistakes</h4><ul>{l.mistakes.map(s => <li key={s}>{s}</li>)}</ul>
            <h4>Try it yourself</h4><ul>{l.practice.map(s => <li key={s}>{s}</li>)}</ul>
          </article>
        ))}
      </section>

      <section id="practice" className="cc-sec" aria-labelledby="practice-h">
        <h2 id="practice-h">Try the questions</h2>
        <p>The same skills are asked at three levels: School (Classes 6–12), College and Professional. Switch the level and the language (English or Tamil), and say how sure you are before you check: knowing what you are unsure about is part of learning.</p>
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
    </div>
  );
}
