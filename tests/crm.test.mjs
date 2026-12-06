import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync, crc32} from 'node:zlib';
import {loadLib} from './load-ts.mjs';
import {newDb} from './pg-adapter.mjs';

const load = await loadLib(['rbac', 'mailer', 'notifications', 'leads', 'followup-centre', 'crm', 'spreadsheet']);
const rbac = await load('rbac'), fc = await load('followup-centre'), crm = await load('crm'), sheet = await load('spreadsheet'), leads = await load('leads');
const {db, pg} = await newDb();
const H = 36e5, DAY = 24 * H, NOW = Date.UTC(2031, 5, 10, 6, 0);
const people = [['a1', 'admin'], ['c1', 'counsellor'], ['c2', 'counsellor'], ['m1', 'manager'], ['l1', 'learner']];
for (const [i, [id, role]] of people.entries()) await db.prepare('INSERT INTO students(id,name,email,phone,place,password_hash,salt,created,role,audience) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, id.toUpperCase(), id + '@x.in', '900000000' + i, 'x', 'h', 's', 1, role, 'college').run();
await pg.exec("INSERT INTO courses(id,title,category,summary,duration,fee,weeks) VALUES ('generative-ai','Applied Generative AI','x','s','6w',0,6)");
const as = id => ({id, role: Object.fromEntries(people)[id]});
const denied = (p, status) => assert.rejects(p, e => e instanceof rbac.Denied && (status === undefined || e.status === status));

test('a website lead appears in the centre at once, with priority, owner and a reply deadline', async () => {
  await leads.createLead(db, {name: 'Asha Devi', phone: '9876543210', email: 'asha@x.in', courseId: 'generative-ai', requestType: 'demo', message: 'Evening batch please', consent: true}, {emails: false, site: 'school'});
  const e = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9876543210'")).rows[0];
  assert.ok(e, 'mirrored'); assert.equal(e.track, 'school'); assert.equal(e.priority, 'hot'); assert.equal(e.interest, 'Applied Generative AI'); assert.ok(e.consent_at); assert.match(e.requirement, /Evening batch/);
  assert.ok(e.lead_id); assert.equal(Number(e.next_action_due) - Number(e.created), 4 * H);                  // hot: reply within 4 hours
  const l = await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'sla', now: Number(e.created) + 5 * H});
  assert.equal(l.enquiries.length, 1); assert.equal(l.counts.sla, 1);                                          // the reply deadline passed with no contact
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'sla', now: Number(e.created) + 2 * H})).enquiries.length, 0);
});
test('syncing is repeatable, links a hand-typed person instead of duplicating, and notes a repeat submission', async () => {
  await fc.createEnquiry(db, as('c1'), {track: 'school', name: 'Ravi typed by hand', phone: '9876500011'}, NOW);
  await pg.exec("INSERT INTO leads(id,name,email,phone,phone_norm,source,status,message,created,updated,priority) VALUES('ld9','Ravi Kumar','r@x.in','9876500011','9876500011','website','new','Python class?',1000,1000,'warm')");
  const r = await crm.syncLeadsToCentre(db, NOW);
  assert.equal(r.linked, 1); assert.equal(r.added, 0);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE phone='9876500011'")).rows[0].n, 1);
  assert.equal((await crm.syncLeadsToCentre(db, NOW)).linked, 0);
  await pg.exec("UPDATE leads SET message=message||E'\\n---\\nAlso interested in AI course',updated=2000 WHERE id='ld9'");
  const again = await crm.syncLeadsToCentre(db, NOW + H);
  assert.equal(again.repeats, 1);
  const e = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9876500011'")).rows[0];
  assert.equal(e.needs_reply, 1);
  assert.match((await pg.query("SELECT note FROM fc_notes WHERE enquiry_id=$1 AND note LIKE '%submitted again%'", [e.id])).rows[0].note, /AI course/);
  assert.equal((await crm.syncLeadsToCentre(db, NOW + 2 * H)).repeats, 0);
});
test('custom fields are defined by administrators, checked on every save, and kept per record', async () => {
  await denied(crm.saveField(db, as('c1'), {label: 'Batch preference', kind: 'choice', options: 'Morning,Evening'}), 403);
  await denied(crm.saveField(db, as('a1'), {label: 'Batch preference', kind: 'choice'}), 400);
  await crm.saveField(db, as('a1'), {label: 'Batch preference', kind: 'choice', options: 'Morning,Evening', track: 'school'});
  await crm.saveField(db, as('a1'), {label: 'Team size', kind: 'number', track: 'business'});
  await denied(crm.saveField(db, as('a1'), {label: 'Batch preference', kind: 'text'}), 409);
  const id = (await pg.query("SELECT id FROM fc_enquiries WHERE phone='9876543210'")).rows[0].id;
  await denied(fc.updateEnquiry(db, as('a1'), id, {custom: {batch_preference: 'Night'}}, NOW), 400);
  await denied(fc.updateEnquiry(db, as('a1'), id, {custom: {team_size: '5'}}, NOW), 400);                        // that field is for business only
  await denied(fc.updateEnquiry(db, as('a1'), id, {custom: {nonsense: 'x'}}, NOW), 400);
  await fc.updateEnquiry(db, as('a1'), id, {custom: {batch_preference: 'Evening'}, tags: ['Scholarship Query', 'parent-call', 'x'.repeat(40)], guardianName: 'Mr Kumar', city: 'Madurai', priority: 'warm'}, NOW);
  const r = await fc.getEnquiry(db, as('a1'), id);
  assert.deepEqual(r.enquiry.custom, {batch_preference: 'Evening'}); assert.deepEqual(r.enquiry.tags.slice(0, 2), ['scholarship-query', 'parent-call']); assert.equal(r.enquiry.priority, 'warm');
  assert.equal(r.fields.length, 1); assert.deepEqual(r.fields[0].options, ['Morning', 'Evening']);
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'all', tag: 'parent-call', now: NOW})).enquiries.length, 1);
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'all', tag: 'nothing', now: NOW})).enquiries.length, 0);
});
test('the timeline shows notes, completed follow-ups, applications and creation in one list', async () => {
  const id = (await pg.query("SELECT id FROM fc_enquiries WHERE phone='9876543210'")).rows[0].id;
  await fc.addNote(db, as('a1'), id, 'Called the parent', true, NOW);
  const t = (await fc.getEnquiry(db, as('a1'), id)).timeline;
  assert.ok(t.some(x => x.type === 'contact') && t.some(x => x.type === 'form') && t.some(x => x.type === 'created'));
  assert.ok(t.every((x, i) => i === 0 || t[i - 1].at >= x.at), 'newest first');
});
test('saved views belong to their owner; administrators can share them', async () => {
  await crm.saveView(db, as('c1'), {name: 'My hot ones', filters: {track: 'school', view: 'sla', priority: 'hot', junk: 'x'}});
  await crm.saveView(db, as('a1'), {name: 'Team: stale', filters: {track: 'school', view: 'stale'}, shared: true});
  await crm.saveView(db, as('c1'), {name: 'Tried to share', filters: {}, shared: true});
  const mine = await crm.listViews(db, as('c1')), theirs = await crm.listViews(db, as('c2'));
  assert.deepEqual(mine.map(v => v.name).sort(), ['My hot ones', 'Team: stale', 'Tried to share']);
  assert.equal(mine.find(v => v.name === 'Tried to share').shared, false);                                      // only administrators share
  assert.deepEqual(theirs.map(v => v.name), ['Team: stale']);
  assert.deepEqual(mine.find(v => v.name === 'My hot ones').filters, {track: 'school', view: 'sla', priority: 'hot'});
  await denied(crm.deleteView(db, as('c2'), mine.find(v => v.name === 'My hot ones').id), 404);
  await crm.deleteView(db, as('c1'), mine.find(v => v.name === 'My hot ones').id);
});
test('bulk actions apply to a selection and report what failed and why', async () => {
  const ids = [];
  for (const [n, p] of [['Bulk A', '9000000001'], ['Bulk B', '9000000002'], ['Bulk C', '9000000003']]) ids.push((await fc.createEnquiry(db, as('c1'), {track: 'school', name: n, phone: p}, NOW)).id);
  await denied(crm.bulkApply(db, as('c1'), {ids: [], action: 'tag', tag: 'x'}), 400);
  await denied(crm.bulkApply(db, as('c1'), {ids, action: 'owner', ownerId: 'c2'}), 403);
  await denied(crm.bulkApply(db, as('m1'), {ids, action: 'tag', tag: 'x'}), 403);
  await denied(crm.bulkApply(db, as('c1'), {ids: new Array(101).fill('x').map((_, i) => 'i' + i), action: 'tag', tag: 'x'}), 400);
  let r = await crm.bulkApply(db, as('c1'), {ids, action: 'tag', tag: 'Event Leads'}, NOW);
  assert.equal(r.done, 3); assert.equal((await fc.getEnquiry(db, as('c1'), ids[0])).enquiry.tags[0], 'event-leads');
  r = await crm.bulkApply(db, as('a1'), {ids, action: 'owner', ownerId: 'c2'}, NOW);
  assert.equal(r.done, 3); assert.equal((await fc.getEnquiry(db, as('c2'), ids[1])).enquiry.ownerId, 'c2');
  assert.equal((await pg.query("SELECT count(*)::int n FROM notifications WHERE user_id='c2' AND kind='fc.assigned' AND title LIKE '3 enquiries%'")).rows[0].n, 1);   // one alert, not three
  r = await crm.bulkApply(db, as('a1'), {ids: [...ids, 'missing'], action: 'stage', stage: 'contacted', nextAction: 'Call', nextActionDue: NOW + DAY}, NOW);
  assert.equal(r.done, 3); assert.equal(r.failed.length, 1); assert.match(r.failed[0].reason, /not found/i);
  r = await crm.bulkApply(db, as('a1'), {ids, action: 'stage', stage: 'lost'}, NOW);
  assert.equal(r.done, 0); assert.equal(r.failed.length, 3); assert.match(r.failed[0].reason, /why/i);          // a closing reason is still required
  r = await crm.bulkApply(db, as('a1'), {ids, action: 'schedule', kind: 'call', due: NOW + 2 * DAY, note: 'Batch call'}, NOW);
  assert.equal(r.done, 3);
});
test('duplicates are found by phone or email and only an administrator can merge them, keeping everything', async () => {
  const a = (await fc.createEnquiry(db, as('a1'), {track: 'school', name: 'Dup One', phone: '9111100001', email: 'dup@x.in', requirement: 'Wants AI course', tags: ['one']}, NOW)).id;
  const b = (await fc.createEnquiry(db, as('a1'), {track: 'school', name: 'Dup Two', phone: '9111100002', email: 'dup@x.in', requirement: 'Weekend only', tags: ['two'], priority: 'hot', allowDuplicate: true}, NOW)).id;
  await fc.addNote(db, as('a1'), b, 'Spoke on Monday', true, NOW + H);
  const d = await crm.findDuplicates(db, as('a1'), 'school');
  assert.ok(d.groups.some(g => g.by === 'email' && g.value === 'dup@x.in' && g.records.length === 2));
  await denied(crm.mergeEnquiries(db, as('c1'), a, b, NOW), 403);
  await denied(crm.mergeEnquiries(db, as('a1'), a, a, NOW), 400);
  await denied(crm.mergeEnquiries(db, as('a1'), a, (await pg.query("SELECT id FROM fc_enquiries WHERE track='business' LIMIT 1")).rows[0]?.id ?? 'zz', NOW));
  await crm.mergeEnquiries(db, as('a1'), a, b, NOW + 2 * H);
  const r = await fc.getEnquiry(db, as('a1'), a);
  assert.deepEqual(r.enquiry.tags.sort(), ['one', 'two']); assert.equal(r.enquiry.priority, 'hot'); assert.match(r.enquiry.requirement, /AI course[\s\S]*Weekend only/); assert.equal(r.enquiry.lastContactAt, NOW + H);
  assert.ok(r.timeline.some(x => /Spoke on Monday/.test(x.text)) && r.timeline.some(x => x.type === 'merge'));
  await denied(fc.getEnquiry(db, as('a1'), b), 404);                                      // the merged-away record is gone from view
  assert.equal((await fc.listEnquiries(db, as('a1'), {track: 'school', view: 'all', q: 'Dup Two', now: NOW})).enquiries.length, 0);
  assert.ok(!(await crm.findDuplicates(db, as('a1'), 'school')).groups.some(g => g.value === 'dup@x.in'));
  await denied(crm.mergeEnquiries(db, as('a1'), a, b, NOW), 404);   // the dropped record no longer exists to merge
});

const rows = [
  {Name: 'Kavya', Mobile: '+91 90000 11111', Email: 'kavya@x.in', From: 'WhatsApp msg', Course: 'AI', Tags: 'fair, hot', Owner: 'c1@x.in', Next: '15/06/2031', Consent: 'yes', Batch: 'Evening'},
  {Name: 'Arun', Mobile: '9000022222', Email: '', From: '', Course: '', Tags: '', Owner: '', Next: '47649', Consent: '', Batch: 'Morning'},
  {Name: 'Nobody', Mobile: '', Email: '', From: '', Course: '', Tags: '', Owner: '', Next: '', Consent: '', Batch: ''},
  {Name: 'Kavya Again', Mobile: '9000011111', Email: '', From: '', Course: '', Tags: '', Owner: '', Next: '', Consent: '', Batch: ''},
  {Name: 'Meena', Mobile: '9000033333', Email: '', From: 'Walk in', Course: '', Tags: '', Owner: '', Next: '', Consent: '', Batch: ''},
];
const mapping = {name: 'Name', phone: 'Mobile', email: 'Email', source: 'From', interest: 'Course', tags: 'Tags', owner_email: 'Owner', next_action_due: 'Next', consent_given: 'Consent', 'custom:batch_preference': 'Batch'};
test('import previews counts and reasons, writes nothing until confirmed, and applies defaults and owner rules', async () => {
  await denied(crm.importContacts(db, as('c1'), {track: 'school', rows, mapping}, NOW), 403);
  await denied(crm.importContacts(db, as('a1'), {track: 'school', rows, mapping: {}}, NOW), 400);
  await denied(crm.importContacts(db, as('a1'), {track: 'school', rows, mapping, ownerMode: 'fixed', ownerId: 'l1'}, NOW), 400);
  const p = await crm.importContacts(db, as('a1'), {track: 'school', rows, mapping, ownerMode: 'round_robin', defaults: {source: 'event', tags: ['legacy-sheet']}}, NOW);
  assert.equal(p.committed, false); assert.equal(p.willAdd, 3); assert.equal(p.skipped.length, 2); assert.match(p.skipped.map(s => s.reason).join('|'), /phone number or an email[\s\S]*Repeated/);
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE legacy=1 AND import_id IS NOT NULL")).rows[0].n, 0);
  const c = await crm.importContacts(db, as('a1'), {track: 'school', filename: 'sheet.csv', rows, mapping, ownerMode: 'round_robin', defaults: {source: 'event', tags: ['legacy-sheet']}, notify: true, saveTemplate: 'Old sheet', commit: true}, NOW);
  assert.equal(c.committed, true);
  const k = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9000011111'")).rows[0], a = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9000022222'")).rows[0], m = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9000033333'")).rows[0];
  assert.equal(k.source, 'whatsapp'); assert.equal(k.tags, 'legacy-sheet,fair,hot'); assert.ok(k.consent_at); assert.equal(Number(k.next_action_due), Date.UTC(2031, 5, 15, 10, 0) - 19800000); assert.equal(JSON.parse(k.custom).batch_preference, 'Evening');
  assert.equal(a.source, 'event'); assert.equal(a.consent_at, null); assert.equal(Number(a.next_action_due), Math.round((47649 - 25569) * DAY) - 19800000 + 10 * H);   // an Excel date serial
  assert.equal(m.source, 'walk_in'); assert.ok(m.owner_id === 'c1' || m.owner_id === 'c2'); assert.notEqual(k.owner_id, a.owner_id);                      // round robin alternates
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_followups WHERE enquiry_id=$1 AND done_at IS NULL", [k.id])).rows[0].n, 1);
  assert.equal((await crm.listImportTemplates(db, as('a1'), 'school'))[0].name, 'Old sheet');
  const again = await crm.importContacts(db, as('a1'), {track: 'school', rows, mapping}, NOW);
  assert.equal(again.willAdd, 0); assert.match(again.skipped[0].reason, /Already in the centre/);
});
test('update mode fills blanks and merges tags but never wipes data; "both" adds and updates', async () => {
  const up = [{Name: 'Kavya', Mobile: '9000011111', Email: '', City: 'Madurai', Tags: 'followed-up', Course: ''}, {Name: 'Brand New', Mobile: '9000044444', Email: '', City: '', Tags: '', Course: 'Python'}];
  const map = {name: 'Name', phone: 'Mobile', city: 'City', tags: 'Tags', interest: 'Course'};
  const u = await crm.importContacts(db, as('a1'), {track: 'school', rows: up, mapping: map, mode: 'update', commit: true, filename: 'fix.csv'}, NOW + H);
  assert.equal(u.willUpdate, 1); assert.equal(u.willAdd, 0); assert.match(u.skipped[0].reason, /No existing record/);
  const k = (await pg.query("SELECT * FROM fc_enquiries WHERE phone='9000011111'")).rows[0];
  assert.equal(k.city, 'Madurai'); assert.equal(k.interest, 'AI'); assert.equal(k.tags, 'legacy-sheet,fair,hot,followed-up');
  const b = await crm.importContacts(db, as('a1'), {track: 'school', rows: up, mapping: map, mode: 'both', commit: true}, NOW + 2 * H);
  assert.equal(b.willAdd, 1); assert.equal(b.willUpdate, 1);
});
test('an import can be undone for 7 days, removing only records nobody has worked on', async () => {
  const hist = await crm.listImports(db, as('a1'));
  const first = hist.find(h => h.filename === 'sheet.csv');
  assert.equal(first.canUndo, true); assert.equal(first.added, 3);
  const worked = (await pg.query("SELECT id FROM fc_enquiries WHERE phone='9000022222'")).rows[0].id;
  await fc.addNote(db, as('a1'), worked, 'Called him, wants a demo', true, NOW + 3 * H);
  await denied(crm.undoImport(db, as('c1'), first.id, NOW + 4 * H), 403);
  await denied(crm.undoImport(db, as('a1'), first.id, NOW + 8 * DAY), 409);
  const r = await crm.undoImport(db, as('a1'), first.id, NOW + 4 * H);
  assert.equal(r.removed + r.kept, 3); assert.ok(r.kept >= 2);                                                // Arun (note) and Kavya (updated by the fix import) stay
  assert.equal((await pg.query("SELECT count(*)::int n FROM fc_enquiries WHERE id=$1", [worked])).rows[0].n, 1);
  await denied(crm.undoImport(db, as('a1'), first.id, NOW + 5 * H), 409);
  assert.equal((await crm.listImports(db, as('a1'))).find(h => h.id === first.id).canUndo, false);
});

// ---- readers ----
function makeZip(files) {
  const parts = [], central = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text), comp = deflateRawSync(data), nm = Buffer.from(name), crc = crc32(data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc >>> 0, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nm.length, 26);
    parts.push(lh, nm, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc >>> 0, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    central.push(ch, nm); off += 30 + nm.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  const all = Buffer.concat([...parts, cd, end]); return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}
test('CSV, Excel and vCard files are read without extra libraries', async () => {
  assert.deepEqual(sheet.parseCsv('﻿Name,Note\n"Asha, D","said ""hi""\nthen left"\n\nRavi,ok\r\n'), [['Name', 'Note'], ['Asha, D', 'said "hi"\nthen left'], ['Ravi', 'ok']]);
  const xlsx = makeZip({
    'xl/sharedStrings.xml': '<sst><si><t>Name</t></si><si><t>Phone</t></si><si><t>Asha &amp; Co</t></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>7</v></c><c r="C2" t="inlineStr"><is><t>98765</t></is></c></row></sheetData></worksheet>',
  });
  assert.deepEqual(await sheet.parseXlsx(xlsx), [['Name', '', 'Phone'], ['Asha & Co', '7', '98765']]);
  await assert.rejects(sheet.parseXlsx(new ArrayBuffer(10)), /Excel/);
  const v = sheet.parseVcf('BEGIN:VCARD\nVERSION:3.0\nFN:Asha Devi\nTEL;TYPE=CELL:+91 98765 43210\nEMAIL:asha@x.in\nORG:Acme;Sales\nEND:VCARD\nBEGIN:VCARD\nN:Kumar;Ravi;;;\nEND:VCARD\n');
  assert.deepEqual(v[1], ['Asha Devi', '+91 98765 43210', 'asha@x.in', 'Acme Sales']); assert.equal(v[2][0], 'Ravi Kumar');
  await assert.rejects(sheet.readTable({name: 'x.xls', text: async () => '', arrayBuffer: async () => new ArrayBuffer(0)}), /\.xlsx/);
});
