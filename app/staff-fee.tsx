'use client';
import {useEffect, useState} from 'react';
import {useSession} from './session';

const MAY_SEE = ['super_admin', 'institute_admin', 'admin', 'finance_admin'];

let notes: Promise<Record<string, number>> | null = null, at = 0;

/** One request per page for the approved fees, answered only to a signed-in person who may see fees (administrators, including finance administrators).
 *  The public page carries no fee data: everyone else receives an empty list and nothing is drawn. */
function load(): Promise<Record<string, number>> {
  if (!notes || Date.now() - at > 30_000) { at = Date.now(); notes = fetch('/api/fees?op=staff-notes', {cache: 'no-store'}).then(async r => { const j = r.ok ? await r.json() : {fees: []}; return Object.fromEntries((j.fees || []).map((f: any) => [f.course_id, f.amount])); }).catch(() => ({})); }
  return notes!;
}

export function StaffFee({courseId, row = false, fallback = null}: {courseId: string; row?: boolean; fallback?: string | null}) {
  const [amount, setAmount] = useState<number | null>(null), {status, who} = useSession(), allowed = status === 'in' && !!who && MAY_SEE.includes(who.role);
  // Visitors, learners, trainers and parents never make the request at all.
  useEffect(() => { setAmount(null); if (!allowed) return; let live = true; void load().then(m => { if (live && typeof m[courseId] === 'number') setAmount(m[courseId]); }); return () => { live = false; }; }, [courseId, allowed]);
  if (!allowed || amount === null) return fallback;
  const value = `₹${amount.toLocaleString('en-IN')}`;
  return row ? <div><dt>Fee</dt><dd>{value}</dd></div> : <>{value}</>;
}
