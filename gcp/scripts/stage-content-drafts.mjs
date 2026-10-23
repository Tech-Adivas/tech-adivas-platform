// Stages the course files shipped with the app as content-studio DRAFTS, one per course, for the academic head to review and publish.
// Never changes a published version. A course that already has work in progress, or whose published content is identical, is skipped.
// The studio normally serves the published version in preference to the shipped file, so a new file only reaches visitors through this review path.
//   STAGE_COURSES=id1,id2,... STAGE_AUTHOR_EMAIL=owner@example.com node gcp/scripts/stage-content-drafts.mjs check|apply
// `check` makes no change (a read-only transaction) and prints what `apply` would do.
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';

const STAGED_NOTE_PREFIX = 'Staged from the 2026-10-23 content refresh';
const norm = body => { const {status, version, reviewed, ...rest} = body; return JSON.stringify(rest); };

/** `q(sql, params)` returns rows (PostgreSQL placeholders $1..). Returns one result per course. */
export async function stageDrafts(q, {courses, authorEmail, apply, readBody, now = Date.now()}) {
  const author = (await q('SELECT id FROM students WHERE lower(email)=lower($1) AND active=1', [authorEmail]))[0];
  assert.ok(author, 'The author account was not found (or is inactive): ' + authorEmail);
  const out = [];
  for (const id of courses) {
    const body = await readBody(id);
    assert.equal(body?.id, id, 'The file for ' + id + ' has a different id');
    const course = (await q('SELECT id FROM courses WHERE id=$1 AND active=1', [id]))[0];
    if (!course) { out.push({id, result: 'skipped', reason: 'no active course with this id'}); continue; }
    const open = (await q("SELECT id,version,status,change_summary,body FROM course_content_versions WHERE course_id=$1 AND status IN ('draft','under_review','approved')", [id]))[0];
    if (open) {
      // A draft THIS job staged and nobody has touched (still a draft, still carrying our change summary) is refreshed in place with the newer file; anything else is left alone.
      const ours = open.status === 'draft' && String(open.change_summary).startsWith(STAGED_NOTE_PREFIX);
      const staged = {...body, status: 'draft', version: `${open.version}.0-draft`};
      if (!ours) { out.push({id, result: 'skipped', reason: `version ${open.version} is already in progress (${open.status})`}); continue; }
      if (norm(JSON.parse(open.body)) === norm(staged)) { out.push({id, result: 'skipped', reason: `the staged draft (version ${open.version}) already matches the file`}); continue; }
      if (apply) {
        await q('UPDATE course_content_versions SET body=$1,updated=$2 WHERE id=$3 AND status=$4 AND change_summary=$5', [JSON.stringify(staged), now, open.id, 'draft', open.change_summary]);
        await q('INSERT INTO audit(id,actor,role,action,resource,created,detail) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)', [randomUUID(), 'content-refresh', 'operator', 'content-draft-refreshed', `${id}:v${open.version}`, now, JSON.stringify({})]);
      }
      out.push({id, result: apply ? 'refreshed' : 'would refresh', version: Number(open.version)}); continue;
    }
    const live = (await q("SELECT id,version,body FROM course_content_versions WHERE course_id=$1 AND status IN ('published','scheduled_review')", [id]))[0];
    if (live && norm(JSON.parse(live.body)) === norm(body)) { out.push({id, result: 'skipped', reason: 'identical to the published version'}); continue; }
    const next = Number((await q('SELECT COALESCE(max(version),0) AS m FROM course_content_versions WHERE course_id=$1', [id]))[0].m) + 1;
    if (apply) {
      const staged = {...body, status: 'draft', version: `${next}.0-draft`};
      await q('INSERT INTO course_content_versions(id,course_id,version,status,body,change_summary,based_on,created_by,created,updated) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)',
        [randomUUID(), id, next, 'draft', JSON.stringify(staged), STAGED_NOTE_PREFIX + ' (course files shipped with the app). Review the changes before approving; nothing here is published yet.', live?.id ?? null, author.id, now]);
      await q('INSERT INTO audit(id,actor,role,action,resource,created,detail) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)', [randomUUID(), 'content-refresh', 'operator', 'content-draft-staged', `${id}:v${next}`, now, JSON.stringify({basedOn: live?.version ?? null})]);
    }
    out.push({id, result: apply ? 'staged' : 'would stage', version: next, basedOn: live?.version ?? null});
  }
  return out;
}

if (process.argv[1]?.endsWith('stage-content-drafts.mjs')) {
  const mode = process.argv[2], apply = mode === 'apply';
  assert.ok(['check', 'apply'].includes(mode), 'Choose check or apply');
  const courses = (process.env.STAGE_COURSES || '').split(',').map(s => s.trim()).filter(Boolean);
  assert.ok(courses.length && courses.length <= 40, 'Set STAGE_COURSES to a comma-separated list of course ids');
  assert.ok(process.env.STAGE_AUTHOR_EMAIL, 'Set STAGE_AUTHOR_EMAIL to the account that will be the draft author of record');
  const {Pool} = await import('pg');
  const pool = new Pool({max: 1, connectionTimeoutMillis: 15000}), c = await pool.connect();
  try {
    await c.query(apply ? 'BEGIN' : 'BEGIN READ ONLY');
    if (apply) await c.query('SELECT pg_advisory_xact_lock(71420261023)');
    const res = await stageDrafts(async (sql, p) => (await c.query(sql, p)).rows, {courses, authorEmail: process.env.STAGE_AUTHOR_EMAIL, apply, readBody: async id => JSON.parse(await readFile(`content/courses/${id}.json`, 'utf8'))});
    await c.query(apply ? 'COMMIT' : 'ROLLBACK');
    for (const r of res) console.log('STAGE ' + JSON.stringify(r));
    console.log('STAGE_SUMMARY ' + JSON.stringify({mode, staged: res.filter(r => r.result === 'staged').length, wouldStage: res.filter(r => r.result === 'would stage').length, refreshed: res.filter(r => r.result === 'refreshed').length, wouldRefresh: res.filter(r => r.result === 'would refresh').length, skipped: res.filter(r => r.result === 'skipped').length}));
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); await pool.end(); }
}
