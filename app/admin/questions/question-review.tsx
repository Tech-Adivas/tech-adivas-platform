/** Staff-only answer guide. This component is used only in the permission-checked question bank. */
export function QuestionReview({question}: {question: any}) {
  const q=question, e=q.body?.en;
  if (!e) return null;
  const indices=q.type==='mcq' ? [q.answer] : Array.isArray(q.answer) ? q.answer : [];
  return <div className="cc-note" style={{textAlign:'left', whiteSpace:'normal', overflowWrap:'anywhere', maxWidth:'min(42rem, calc(100vw - 100px))'}}>
    {(q.type==='mcq'||q.type==='multi') && <><ol type="A">{e.options?.map((o: string,i: number)=><li key={i}>{o}</li>)}</ol><p><strong>Correct answer{q.type==='multi'?'s':''}: </strong>{indices.filter((i: unknown)=>Number.isInteger(i)).map((i: number)=>String.fromCharCode(65+i)).join(', ') || 'Answer key missing — return for correction'}</p></>}
    {q.type==='sequence' && <><strong>Correct order</strong><ol>{e.items?.map((item: string,i: number)=><li key={i}>{item}</li>)}</ol></>}
    {q.type==='match' && <><strong>Correct pairs</strong><ul>{e.pairs?.map((p: any,i: number)=><li key={i}>{p.l} → {p.r}</li>)}</ul></>}
    <p><strong>Explanation: </strong>{e.explain}</p>
  </div>;
}
