// test/search-copies.test.mjs — identical copies of a transcript (one name, the same bytes, in one project) across the
// pages of a search. ltms prints a search's matching turns newest file first, each file's turns in order, and a page is
// the turns from `skip`, at most `max`: a boundary of pages can fall between a transcript's turns and its copy's. The
// copy's turns are its transcript's turns again: shown once, where they first come in ltms's order, never said to have
// been read differently because a page shows only some of them; the pager counts the turns still to come without them;
// and a copy that ltms did read with other turns than the copy shown is still kept and marked. Every expected figure here
// is computed from ltms's own listing of every matching turn (`ltms search --max 0`), not by the engine.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, childEnv, CLI } from '../src/engine.mjs';
import { searchRows } from '../src/app.mjs';

const top = mkdtempSync(path.join(tmpdir(), 'ltms-reader-copies-'));
const root = path.join(top, 'projects');
mkdirSync(root);
test.after(() => rmSync(top, { recursive: true, force: true }));

const Q = 'pagewords';
/** A session of n turns, each prompt holding the query's word unless `plain(k)`, a reply holding it where `inReply(k)`;
 *  every record at the given time. */
const session = (name, n, time, plain = () => false, inReply = () => false) => {
  const sid = name.slice(0, 36), base = { isSidechain: false, userType: 'external', cwd: '/work/pages', sessionId: sid, version: '2.1.300', gitBranch: 'main', entrypoint: 'cli' };
  const usage = { input_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 5 };
  const lines = [];
  let parent = null;
  const rec = (r) => { const uuid = `${sid.slice(0, 8)}-0000-4000-8000-${String(lines.length + 1).padStart(12, '0')}`; lines.push(JSON.stringify({ ...base, parentUuid: parent, uuid, timestamp: time, ...r })); parent = uuid; };
  for (let k = 1; k <= n; k++) {
    rec({ type: 'user', message: { role: 'user', content: `question ${k} about ${plain(k) ? 'something else' : Q}` }, promptSource: 'typed' });
    rec({ type: 'assistant', message: { id: `msg_${k}`, type: 'message', role: 'assistant', model: 'm', content: [{ type: 'text', text: `answer ${k}${inReply(k) ? ` on ${Q}` : ''}` }], stop_reason: 'end_turn', usage }, requestId: `req_${k}` });
  }
  return `${lines.join('\n')}\n`;
};
const put = (project, rel, text) => { const to = path.join(root, project, ...rel.split('/')); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, text); return to; };
const A = 'abababab-abab-4bab-8bab-abababababab.jsonl', C = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd.jsonl', D = 'fefefefe-fefe-4efe-8efe-fefefefefefe.jsonl';
const X = 'acacacac-acac-4cac-8cac-acacacacacac.jsonl', Y = 'bdbdbdbd-bdbd-4dbd-8dbd-bdbdbdbdbdbd.jsonl';
const DAY = (d) => `2026-02-0${d}T10:00:00.000Z`;
/** A project of one transcript of 5 turns and its identical copy in mirror/. */
const split = (p) => { const text = session(A, 5, DAY(1)); put(p, A, text); put(p, `mirror/${A}`, text); return p; };

/** ltms's own lines for a search over a project's folder (every matching turn without skip and max). */
const ltms = (project, ...args) => execFileSync(process.execPath, [CLI, 'search', ...args, '--', Q, path.join(root, project)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).split('\n').filter(Boolean).map((l) => JSON.parse(l));
/** Every matching turn in ltms's order: its file (its path in the project) and its turn id. */
function order(project) {
  const lines = ltms(project, '--max', '0'), fileOf = new Map(lines.filter((l) => l.k === 'file').map((l) => [l.f, path.relative(path.join(root, project), l.path).split(path.sep).join('/')]));
  return lines.filter((l) => l.k === 'hit').map((l) => ({ file: fileOf.get(l.f), ta: l.ta }));
}
const run = async (engine, project, skip, max) => {
  const r = await engine.searchFor({ project, q: Q, skip, max });
  const fileOf = new Map(r.files.map((f) => [f.f, f.file]));
  return { r, rows: searchRows(r), files: r.files.map((f) => [f.file, f.copyOf ?? null, f.readDiffers ?? null]), hits: r.hits.map((h) => `${fileOf.get(h.f)} ${h.ta}`) };
};
const moreOf = (rows) => { const m = rows.find((x) => x.kind === 'more'); return m ? { skip: m.skip, next: m.next, left: m.left } : null; };

// a runtime that runs ltms, then writes the copy shown over the copy: a copy that changed while ltms read it, the same
// bytes again when they are compared
const racing = (from, to) => {
  const sh = path.join(top, `race-${path.basename(path.dirname(from))}.sh`);
  writeFileSync(sh, `#!/bin/sh\nif [ "$2" = search ]; then ${JSON.stringify(process.execPath)} "$@"; rc=$?; cp ${JSON.stringify(from)} ${JSON.stringify(to)}; exit $rc; fi\nexec ${JSON.stringify(process.execPath)} "$@"\n`, { mode: 0o755 });
  return sh;
};

test('a transcript and its identical copy split by a page boundary: the copy is folded wherever the transcript is on the page, kept as a copy where it is alone, never said to be read differently', async () => {
  const p = split('-split');
  const all = order(p);
  assert.deepEqual(all.map((h) => h.file), [A, A, A, A, A, `mirror/${A}`, `mirror/${A}`, `mirror/${A}`, `mirror/${A}`, `mirror/${A}`], "ltms lists the transcript's 5 turns, then the copy's");
  const engine = new Engine({ root, env: childEnv(process.env) });
  try {
    // pages of 3, from the first, as the pager leads: [0, 3) the transcript's first three; [3, 6) its last two and the
    // copy's first
    const one = await run(engine, p, 0, 3), two = await run(engine, p, 3, 3);
    assert.deepEqual(one.files, [[A, null, null]]);
    assert.deepEqual(two.files, [[A, null, null]], 'on the second page the copy is folded under the transcript, not kept as one read differently');
    assert.deepEqual(two.hits, [`${A} abababab:T004`, `${A} abababab:T005`]);
    assert.deepEqual([two.r.folded, two.r.shown], [{ files: 1, turns: 1 }, 3], "the copy's one turn there folded; the page is ltms's 3");
    // a page that holds the copy alone keeps it, marked as a copy of the transcript, as a page without the copy shown
    // first does (its turns were shown on the pages before)
    const alone = await run(engine, p, 6, 3);
    assert.deepEqual(alone.files, [[`mirror/${A}`, A, null]], 'kept as an identical copy, not as one read differently');
    assert.deepEqual(alone.hits, [`mirror/${A} abababab:T002`, `mirror/${A} abababab:T003`, `mirror/${A} abababab:T004`]);
    // the page is the turns `ltms search --skip --max` prints, its files numbered as it numbers them
    for (const [skip, max] of [[0, 3], [3, 3], [6, 3], [4, 4]]) {
      const lines = ltms(p, '--skip', String(skip), '--max', String(max)), r = (await run(engine, p, skip, max)).r;
      const cov = lines.find((l) => l.k === 'coverage');
      assert.equal(r.shown, cov.shown.turns, `skip ${skip} max ${max}: the turns on the page`);
      const kept = new Set(r.files.map((f) => f.f));
      assert.deepEqual(r.hits, lines.filter((l) => l.k === 'hit' && kept.has(l.f)), `skip ${skip} max ${max}: the hits kept are ltms's lines`);
      const rel = (abs) => path.relative(path.join(root, p), abs).split(path.sep).join('/');
      assert.deepEqual(r.files.map((f) => [f.f, f.p, f.file, f.last]), lines.filter((l) => l.k === 'file' && kept.has(l.f)).map((l) => [l.f, l.p, rel(l.path), l.last]), `skip ${skip} max ${max}: the files kept are ltms's lines`);
      assert.equal(r.hits.length + r.folded.turns, cov.shown.turns, `skip ${skip} max ${max}: the turns shown and folded are the page`);
    }
  } finally { engine.dispose(); }
});

test("the pager counts the turns still to come without a copy's: a split transcript, and a transcript none of whose turns is on the page", async () => {
  const engine = new Engine({ root, env: childEnv(process.env) });
  try {
    // a transcript split from its copy: after its first 3 turns, 2 remain; the copy's 5 are not to come
    const s = split('-split-pager');
    const one = await run(engine, s, 0, 3);
    assert.deepEqual(moreOf(one.rows), { skip: 3, next: 2, left: 2 }, 'the next 2 of 2 more matching turns');
    const two = await run(engine, s, 3, 3);
    assert.equal(moreOf(two.rows), null, 'no more: what follows is the copy');
    // two transcripts, each with a copy: X (newest) with 2 turns, Y with 3; a page of X's two
    const p = '-two', x = session(X, 2, DAY(2)), y = session(Y, 3, DAY(1));
    put(p, X, x); put(p, `mirror/${X}`, x); put(p, Y, y); put(p, `mirror/${Y}`, y);
    assert.deepEqual(order(p).map((h) => h.file), [X, X, `mirror/${X}`, `mirror/${X}`, Y, Y, Y, `mirror/${Y}`, `mirror/${Y}`, `mirror/${Y}`]);
    const first = await run(engine, p, 0, 2);
    assert.deepEqual(first.files, [[X, null, null]]);
    assert.deepEqual(moreOf(first.rows), { skip: 4, next: 2, left: 3 }, "Y's 3 to come, from its first (past X's copy), 2 of them on the next page");
    const next = await run(engine, p, 4, 2);
    assert.deepEqual([next.files, next.hits], [[[Y, null, null]], [`${Y} bdbdbdbd:T001`, `${Y} bdbdbdbd:T002`]]);
    assert.deepEqual(moreOf(next.rows), { skip: 6, next: 1, left: 1 });
  } finally { engine.dispose(); }
});

test('a copy that ltms read with other turns than the copy shown, between two pages, is still reported as read differently', async () => {
  for (const [n, [what, changed, mirrorTurns, more]] of [
    ['a turn more in the copy', session(A, 4, DAY(1)), ['abababab:T001', 'abababab:T002', 'abababab:T003'], { skip: 6, next: 1, left: 1 }],
    ['a turn of the copy no longer matching', session(A, 3, DAY(1), (k) => k === 2), ['abababab:T001', 'abababab:T003'], null],
    ['as many matching turns, one matching in another record (its reply, not its prompt)', session(A, 3, DAY(1), (k) => k === 2, (k) => k === 2), ['abababab:T001', 'abababab:T002', 'abababab:T003'], null],
  ].entries()) {
    const p = `-changed-${n}`, text = session(A, 3, DAY(1));
    const live = put(p, A, text), mirror = put(p, `mirror/${A}`, text);
    const plain = new Engine({ root, env: childEnv(process.env) });
    try {
      const one = await run(plain, p, 0, 3);
      assert.deepEqual(one.files, [[A, null, null]], `${what}: the first page, before the change`);
    } finally { plain.dispose(); }
    // between the pages the copy changes, and ltms reads it so; then it is written over by the transcript again
    writeFileSync(mirror, changed);
    const e = new Engine({ root, runtime: racing(live, mirror), env: childEnv(process.env) });
    try {
      const two = await run(e, p, 3, 3);
      assert.deepEqual(two.files, [[`mirror/${A}`, A, true]], `${what}: the copy kept, marked as read differently`);
      assert.deepEqual(two.hits, mirrorTurns.map((ta) => `mirror/${A} ${ta}`), `${what}: its turns as ltms read them`);
      assert.deepEqual(moreOf(two.rows), more, `${what}: its turns count as turns to come`);
    } finally { e.dispose(); }
  }
});

test('over every page a small project allows, each skip and each max: copies folded or kept as copies, never read differently; the pager counts the turns to come without the copies; and following it shows each turn once', async () => {
  // C (newest) of 1 turn; A of 2 with its copy in mirror/, which ltms lists after A; D (oldest) of 2 with its copy in
  // backup/, which ltms lists before D: 9 turns in all, 5 of them distinct
  const p = '-sweep', a = session(A, 2, DAY(2)), d = session(D, 2, DAY(1));
  put(p, C, session(C, 1, DAY(3))); put(p, A, a); put(p, `mirror/${A}`, a); put(p, D, d); put(p, `backup/${D}`, d);
  const all = order(p), P = all.length;
  assert.deepEqual(all.map((h) => h.file), [C, A, A, `mirror/${A}`, `mirror/${A}`, `backup/${D}`, `backup/${D}`, D, D], 'the fixture holds a copy after its transcript and one before it');
  // the fixture's groups: each copy's transcript (the copy Claude Code keeps: the fewest folders) and its copies
  const repOf = new Map([[A, A], [`mirror/${A}`, A], [D, D], [`backup/${D}`, D]]);
  const firstAt = (file) => all.findIndex((h) => h.file === file);
  // in each group the file that comes first in ltms's order holds the turns where they first come; the others repeat them
  const shownFirst = new Map(), repeats = new Set();
  for (const rep of new Set(repOf.values())) {
    const members = [...repOf.keys()].filter((f) => repOf.get(f) === rep).sort((x, y) => firstAt(x) - firstAt(y));
    shownFirst.set(rep, members[0]);
    for (const f of members.slice(1)) repeats.add(f);
  }
  const places = (f) => f.split('/').length;
  const engine = new Engine({ root, env: childEnv(process.env) });
  try {
    for (let skip = 0; skip <= P; skip++) {
      for (let max = 1; max <= Math.max(1, P - skip + 1); max++) {
        const at = `skip ${skip} max ${max}`;
        const got = await run(engine, p, skip, max);
        // expected, from ltms's order: the page [skip, end)
        const end = Math.min(P, skip + max), page = all.slice(Math.min(skip, P), end);
        const filesHere = [...new Set(page.map((h) => h.file))];
        const folded = new Set(), marked = new Map();
        for (const rep of new Set(filesHere.filter((f) => repOf.has(f)).map((f) => repOf.get(f)))) {
          const here = filesHere.filter((f) => repOf.get(f) === rep), turnsOf = (f) => page.filter((h) => h.file === f).map((h) => h.ta).join(' ');
          const first = shownFirst.get(rep);
          let keep;
          if (here.includes(first)) keep = here.includes(rep) && turnsOf(rep) === turnsOf(first) ? rep : first;
          else keep = [...here].sort((x, y) => places(x) - places(y) || (x < y ? -1 : 1))[0];
          for (const f of here) if (f !== keep) folded.add(f);
          if (keep !== rep) marked.set(keep, rep);
        }
        assert.deepEqual(got.files, filesHere.filter((f) => !folded.has(f)).map((f) => [f, marked.get(f) ?? null, null]), `${at}: the files`);
        assert.deepEqual(got.hits, page.filter((h) => !folded.has(h.file)).map((h) => `${h.file} ${h.ta}`), `${at}: the turns`);
        assert.deepEqual(got.r.folded, { files: folded.size, turns: page.filter((h) => folded.has(h.file)).length }, `${at}: folded`);
        const toCome = all.map((h, i) => [h, i]).filter(([h, i]) => i >= end && !repeats.has(h.file));
        const nextSkip = toCome.length ? toCome[0][1] : null;
        const want = toCome.length ? { skip: nextSkip, next: toCome.filter(([, i]) => i < nextSkip + max).length, left: toCome.length } : null;
        assert.deepEqual(moreOf(got.rows), want, `${at}: the pager`);
        assert.equal(got.r.shown, page.length, `${at}: the turns on the page`);
      }
    }
    // following the pager from the first page, at each page size: every distinct turn once, none twice
    const distinct = (file, ta) => `${repOf.get(file) ?? file} ${ta}`;
    const every = new Set(all.map((h) => distinct(h.file, h.ta)));
    assert.equal(every.size, 5);
    for (let max = 1; max <= P; max++) {
      const seen = [];
      for (let skip = 0, n = 0; skip !== null; n++) {
        assert.ok(n <= P, `max ${max}: the pager ends`);
        const got = await run(engine, p, skip, max);
        for (const h of got.r.hits) seen.push(distinct(got.r.files.find((f) => f.f === h.f).file, h.ta));
        skip = moreOf(got.rows)?.skip ?? null;
      }
      assert.deepEqual([...seen].sort(), [...every].sort(), `max ${max}: each turn once`);
    }
  } finally { engine.dispose(); }
});
