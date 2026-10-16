import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {loadLib} from './load-ts.mjs';

const load = await loadLib(['catalogue', 'taxonomy', 'route-hero']);
const R = await load('route-hero');
// the same lookup the homepage builds on the server: portfolio project plus the course's own "who it suits" line per level
const infoOf = id => { const f = `content/courses/${id}.json`; if (!existsSync(f)) return null; const c = JSON.parse(readFileSync(f, 'utf8')), p = c.projects?.[0]; if (!p) return null;
  return {title: p.title.replace(/:.*$/, ''), problem: p.problem, fit: Object.fromEntries((c.audiences ?? []).map(a => [a.tier, a.fit]))}; };
const byId = R.heroCourses(infoOf), AUD = [0, 1, 2];

test('every programme the hero uses exists in the catalogue with real hours, weeks and a project', () => {
  const ids = new Set([R.START_COURSE, ...AUD.flatMap(a => R.goalsFor(a).flatMap(g => g.ids)), ...R.NODES.flatMap(n => n.ids)]);
  for (const id of ids) { assert.ok(byId[id], id + ' is missing from the catalogue'); assert.ok(byId[id].hours > 0 && byId[id].weeks > 0 && byId[id].months && byId[id].level); }
  for (const a of AUD) for (const g of R.goalsFor(a)) for (const id of g.ids) assert.ok(byId[id].project, `${id} has no written portfolio project`);
});
test('each audience has its own goals, and they are not the same list', () => {
  for (const a of AUD) assert.ok(R.goalsFor(a).length >= 5, 'at least five goals for audience ' + a);
  const labels = a => R.goalsFor(a).map(g => g.label).sort().join('|');
  assert.notEqual(labels(0), labels(1)); assert.notEqual(labels(1), labels(2)); assert.notEqual(labels(0), labels(2));
});
test('every programme on an audience route really lists that audience as a fit; school students see foundation and beginner levels only', () => {
  for (const a of AUD) for (const g of R.goalsFor(a)) for (const id of R.routeIds(g.id, a)) {
    assert.ok(byId[id].fit[R.TIERS[a]], `${id} is on the ${R.TIERS[a]} route "${g.label}" but does not list ${R.TIERS[a]} as a fit`);
    if (a === 0) assert.ok(R.SCHOOL_LEVELS.includes(byId[id].level), `${id} (${byId[id].level}) is not a school-level programme`);
  }
});
test('routes are short, and a school student starts with Computer Basics unless the goal is career skills', () => {
  for (const a of AUD) for (const g of R.goalsFor(a)) { const r = R.routeIds(g.id, a); assert.ok(r.length >= 2 && r.length <= 4, `${g.label}: ${r.length} stations`); }
  assert.equal(R.routeIds('code', 0)[0], 'computer-basics'); assert.equal(R.routeIds('career', 0)[0], 'soft-skills-career-development');
  assert.notEqual(R.routeIds('code', 1)[0], 'computer-basics');
});
test('the same goal differs by audience (a school coder and a college coder do not get the same route)', () => {
  assert.notDeepEqual(R.routeIds('data', 1), R.routeIds('data', 2));
  assert.ok(!R.routeIds('cloud', 0).includes('cloud-devops'), 'no advanced cloud programme for school students');
  assert.ok(R.routeIds('software', 1).includes('mern-full-stack') && !R.routeIds('software', 2).includes('mern-full-stack'));
});
test('project decks differ by audience and only hold programmes that audience is offered', () => {
  const decks = AUD.map(a => R.projectDeck(byId, a));
  for (const [a, d] of decks.entries()) { assert.ok(d.length >= 6 && d.length <= 10, 'deck size for ' + a); assert.equal(new Set(d).size, d.length); assert.ok(d.every(id => R.offeredTo(byId[id], a) && byId[id].project)); }
  assert.notEqual(decks[0].join(), decks[1].join()); assert.notEqual(decks[1].join(), decks[2].join());
  assert.ok(decks[0].every(id => R.SCHOOL_LEVELS.includes(byId[id].level)), 'school deck is foundation or beginner only');
  assert.equal(R.projectDeck({}, 0).length, 0, 'no projects, no deck');
});
test('the circuit offers each audience only the programmes it is offered', () => {
  const school = R.NODES.flatMap(n => R.nodeCourses(n.id, 0, byId)); assert.ok(!school.includes('cloud-devops') && !school.includes('ai-machine-learning'));
  assert.ok(R.nodeCourses('cloud', 2, byId).includes('cloud-devops')); assert.deepEqual(R.nodeCourses('cloud', 0, byId), []);
  assert.ok(!R.nodeCourses('data', 0, byId).includes('data-analytics-power-bi'), 'Data Analytics is not offered to school students');
});
test('the circuit lights only nodes and links that lie on the route', () => {
  const a = R.activeNodes(R.routeIds('cloud', 1)); assert.ok(a.nodes.has('systems') && a.nodes.has('cloud') && !a.nodes.has('data'));
  assert.ok(a.links.some(([x, y]) => x === 'systems' && y === 'cloud') && !a.links.some(([x]) => x === 'data'));
});
test('a "who it suits" line is trimmed to one short sentence', () => {
  assert.equal(R.shortFit('Class 11-12 students curious about security. They need no prior knowledge.'), 'Class 11-12 students curious about security.');
  assert.ok(R.shortFit('x '.repeat(200)).length <= 152); assert.equal(R.shortFit(undefined), '');
});
test('picking a skill area lights a path from the start to it, and the route and project deck follow', () => {
  assert.deepEqual(R.pathTo('digital'), ['digital']);
  assert.deepEqual(R.pathTo('data'), ['digital', 'code', 'data']);
  assert.deepEqual(R.pathTo('cloud'), ['digital', 'systems', 'cloud']);
  assert.ok(R.pathTo('career')[0] === 'digital' && R.pathTo('career').at(-1) === 'career');
  const links = R.pathLinks(R.pathTo('data')); assert.deepEqual(links, [['digital', 'code'], ['code', 'data']]);
  for (const a of AUD) for (const n of R.NODES) { const r = R.routeForNode(n.id, a, byId); assert.ok(r.length <= 4); for (const id of r) assert.ok(R.offeredTo(byId[id], a), `${id} is offered to audience ${a}`); }
  const route = R.routeForNode('data', 1, byId); assert.ok(route.length >= 2 && R.nodeCourses('data', 1, byId).includes(route.at(-1)), 'the chosen area is the destination');
  assert.deepEqual(R.routeForNode('cloud', 0, byId), [R.nodeCourses('digital', 0, byId)[0]], 'school students: areas with no programme at their level are skipped');
  const deck = R.projectDeck(byId, 1, 10, route); assert.deepEqual(deck.slice(0, route.length), route.filter(id => byId[id].project), 'the route comes first in the project deck');
  assert.equal(new Set(deck).size, deck.length);
});
