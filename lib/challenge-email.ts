import {durationLabel} from './taxonomy';
import {OFFICE_ADDRESS} from './site';

/**
 * The email a person receives after the Skill Challenge: their result, what to practise and the suggested programmes. Built from the graded result only
 * (programme names, levels and published lengths): no fees, no promises of jobs or marks, and the person's own words are always escaped.
 * Table layout with inline styles, because email programs ignore most modern CSS. A plain-text version is always built too.
 */
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));
const RED = '#da0202', INK = '#1f2024', MUTED = '#5b6070', LINE = '#ebe6e3', SOFT = '#faf7f5';
export type ChallengeMail = {first: string; subjectLabel: string; levelLabel: string; baseUrl: string; result: any};

export function challengeEmail(m: ChallengeMail): {subject: string; html: string; text: string} {
  const r = m.result, rm = r.roadmap ?? {}, right = (r.review ?? []).filter((x: any) => x.correct).length, total = (r.review ?? []).length, pct = Math.round(Number(r.percent) || 0);
  const link = (id: string) => `${m.baseUrl}/school/courses/${encodeURIComponent(id)}`;
  const path: any[] = rm.path ?? [], start = rm.startAt;
  const subject = `Your ADIVAS Skill Challenge result: ${right} of ${total} in ${m.subjectLabel}`;
  const list = (items: string[], empty: string) => items.length ? `<ul style="margin:8px 0 0;padding-left:20px;color:${INK};line-height:1.6">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p style="margin:8px 0 0;color:${MUTED}">${esc(empty)}</p>`;
  const card = (p: any) => `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:#ffffff"><tr>
    <td width="52" valign="top" style="padding:16px 0 16px 16px"><div style="width:36px;height:36px;border-radius:18px;background:${RED};color:#fff;font-weight:700;font-size:16px;line-height:36px;text-align:center">${esc(p.step)}</div></td>
    <td style="padding:14px 16px"><a href="${esc(link(p.id))}" style="color:${INK};font-weight:700;font-size:16px;text-decoration:none">${esc(p.title)}</a><div style="color:${MUTED};font-size:13px;margin-top:4px">${esc(p.level)} &middot; ${esc(durationLabel(p.weeks))}</div></td>
    <td align="right" valign="middle" style="padding:14px 16px 14px 0"><a href="${esc(link(p.id))}" style="color:${RED};font-weight:700;font-size:13px;text-decoration:none">View&nbsp;&rarr;</a></td></tr></table></td></tr>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${SOFT};font-family:Segoe UI,Helvetica,Arial,sans-serif;color:${INK}">
<div style="display:none;max-height:0;overflow:hidden">You got ${right} of ${total} right. Here is where to start.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SOFT}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ${LINE}">
<tr><td style="background:${RED};padding:20px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="48"><img src="${esc(m.baseUrl)}/brand/ta-tile-96.png" width="40" height="40" alt="" style="display:block;border-radius:8px;background:#fff"></td>
<td style="color:#ffffff"><div style="font-size:18px;font-weight:700;letter-spacing:.08em">ADIVAS</div><div style="font-size:12px;opacity:.9">School of Future Technologies</div></td></tr></table></td></tr>
<tr><td style="padding:28px 28px 8px"><h1 style="margin:0 0 8px;font-size:24px;line-height:1.25;color:${INK}">Hi ${esc(m.first)}, here is your Skill Challenge result</h1>
<p style="margin:0;color:${MUTED};font-size:15px;line-height:1.6">${esc(m.subjectLabel)} &middot; ${esc(m.levelLabel)}. Thank you for taking the challenge.</p></td></tr>
<tr><td style="padding:16px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SOFT};border:1px solid ${LINE};border-radius:12px"><tr>
<td width="140" align="center" style="padding:18px"><div style="font-size:38px;font-weight:800;color:${RED};line-height:1">${right}<span style="font-size:20px;color:${MUTED}"> / ${total}</span></div><div style="font-size:12px;color:${MUTED};margin-top:4px">${pct}% correct</div></td>
<td style="padding:18px 18px 18px 0;font-size:14px;line-height:1.6;color:${INK}">${esc(rm.summary ?? '')}</td></tr></table></td></tr>
<tr><td style="padding:8px 28px 0"><h2 style="margin:0;font-size:17px">What you did well</h2>${list(r.strengths ?? [], 'Keep practising; every skill grows with use.')}
<h2 style="margin:20px 0 0;font-size:17px">What to practise first</h2>${list(r.toDevelop ?? [], 'Nothing stood out. Try a harder level next time.')}</td></tr>
<tr><td style="padding:24px 28px 0"><h2 style="margin:0 0 4px;font-size:17px">Your suggested route</h2>${start ? `<p style="margin:0 0 12px;color:${MUTED};font-size:14px;line-height:1.6"><strong style="color:${INK}">Start with ${esc(start.title)}.</strong> ${esc(start.why ?? '')}</p>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${path.map(card).join('')}</table></td></tr>
<tr><td align="center" style="padding:8px 28px 28px"><a href="${esc(m.baseUrl)}/school/courses" style="display:inline-block;background:${RED};color:#ffffff;font-weight:700;font-size:15px;text-decoration:none;padding:13px 26px;border-radius:10px">See all programmes</a>
<p style="margin:14px 0 0;color:${MUTED};font-size:13px;line-height:1.6">A counsellor may call you to answer questions about batches and timings. Fees are shared by the counsellor, never in email.</p></td></tr>
<tr><td style="background:${SOFT};border-top:1px solid ${LINE};padding:18px 28px;color:${MUTED};font-size:12px;line-height:1.6">
<strong style="color:${INK}">ADIVAS School of Future Technologies</strong><br>${esc(OFFICE_ADDRESS.line1)}, ${esc(OFFICE_ADDRESS.line2)}${OFFICE_ADDRESS.line3 ? ', ' + esc(OFFICE_ADDRESS.line3) : ''}<br>
This result is a learning aid, not a test of ability or a prediction of any career or marks. You are receiving this email because this address was entered on the ADIVAS Skill Challenge page. If that was not you, you can ignore it; nothing more will be sent. See our <a href="${esc(m.baseUrl)}/school/privacy" style="color:${RED}">privacy notice</a>.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [`Hi ${m.first},`, '', `Your ADIVAS Skill Challenge result (${m.subjectLabel}, ${m.levelLabel}): ${right} of ${total} correct (${pct}%).`, '', rm.summary ?? '', '',
    'What you did well:', ...((r.strengths ?? []).length ? r.strengths.map((x: string) => ' - ' + x) : [' - Keep practising.']), '', 'What to practise first:', ...((r.toDevelop ?? []).length ? r.toDevelop.map((x: string) => ' - ' + x) : [' - Nothing stood out.']), '',
    'Your suggested route:', ...path.map(p => ` ${p.step}. ${p.title} (${p.level}, ${durationLabel(p.weeks)}) ${link(p.id)}`), '', `All programmes: ${m.baseUrl}/school/courses`,
    'A counsellor may call you about batches and timings. Fees are shared by the counsellor, never in email.', '',
    'This result is a learning aid, not a prediction. You received this because this address was entered on the ADIVAS Skill Challenge page; if that was not you, ignore this email.', 'ADIVAS School of Future Technologies'].join('\n');
  return {subject, html, text};
}
