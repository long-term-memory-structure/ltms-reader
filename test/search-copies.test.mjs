// test/search-copies.test.mjs — identical copies of a transcript (one name, the same bytes, in one project) across the
// pages of a search. ltms prints a search's matching turns newest file first, each file's turns in order, and a page is
// the turns from `skip`, at most `max`: a boundary of pages can fall between a transcript's turns and its copy's, and
// another file can come between two copies.
// The copy's turns are its transcript's turns again: shown where they first come in ltms's order and folded where they
// come again, but on a page of such repeats alone (one the pager never leads to), which keeps one copy; never said to
// have been read differently because a page shows only some of them; the pager counts the turns still to come without
// them; and a copy that ltms did read with other turns than the copy Claude Code keeps is still kept and marked.
// Each test over a project first checks its fixture's order in ltms's own listing of every matching turn (`ltms search
// --max 0`). The sweeps' expected figures (every page of a small project, and the pager followed where another file
// comes between copies) are computed from that listing, and those of a search of one file from ltms's own count for
// each page, not by the engine; the other tests' figures are written out from their fixtures.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, childEnv, CLI } from '../src/engine.mjs';
import { App, searchRows } from '../src/app.mjs';
import { FileSource, RootSource } from '../src/sources.mjs';
import { top as topView } from '../src/views.mjs';

const top = mkdtempSync(path.join(tmpdir(), 'ltms-reader-copies-'));
const root = path.join(top, 'projects');
mkdirSync(root);
test.after(() => rmSync(top, { recursive: true, force: true }));

const Q = 'pagewords';
/** A session of n turns, each prompt holding the query's word unless `plain(k)`, a reply holding it where `inReply(k)`,
 *  a prompt sent by the SDK where `bySdk(k)` (its channel), typed elsewhere; every record at the given time. */
const session = (name, n, time, plain = () => false, inReply = () => false, bySdk = () => false) => {
  const sid = name.slice(0, 36), base = { isSidechain: false, userType: 'external', cwd: '/work/pages', sessionId: sid, version: '2.1.300', gitBranch: 'main', entrypoint: 'cli' };
  const usage = { input_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 5 };
  const lines = [];
  let parent = null;
  const rec = (r) => { const uuid = `${sid.slice(0, 8)}-0000-4000-8000-${String(lines.length + 1).padStart(12, '0')}`; lines.push(JSON.stringify({ ...base, parentUuid: parent, uuid, timestamp: time, ...r })); parent = uuid; };
  for (let k = 1; k <= n; k++) {
    rec({ type: 'user', message: { role: 'user', content: `question ${k} about ${plain(k) ? 'something else' : Q}` }, promptSource: bySdk(k) ? 'sdk' : 'typed' });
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
/** Every matching turn in ltms's order: its file (its path in the project) with the file's prefix and last time as ltms
 *  prints them, its turn id, and its key (the turn's id, channel and records, as ltms prints them). */
function order(project) {
  const lines = ltms(project, '--max', '0');
  const fileOf = new Map(lines.filter((l) => l.k === 'file').map((l) => [l.f, { file: path.relative(path.join(root, project), l.path).split(path.sep).join('/'), p: l.p, last: l.last }]));
  return lines.filter((l) => l.k === 'hit').map((l) => ({ ...fileOf.get(l.f), ta: l.ta, key: JSON.stringify([l.ta, l.ch, l.at]) }));
}
/** A frame's lines as text. */
const textOf = (lines) => lines.map((l) => l.map((s) => s.text).join(''));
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
    // the Search view's second line counts the page's turns from the engine's `shown` (ltms's coverage is now of every
    // matching turn): in pages of 3, the first, then the second as its row of more turns leads there
    const app = new App({ source: new RootSource({ root, engine }), cols: 80, rows: 24, timeZone: 'UTC' });
    try {
      app.start({ project: p }); await app.idle();
      app.pushSearch(Q); await app.idle();
      const v = topView(app.state);
      v.max = 3; app.runSearch(v); await app.idle();
      const second = () => textOf(app.lines())[1];
      assert.match(second(), /^turns 1 to 3 of 10 {2}/, 'the first page: its 3 turns, of the 10 ltms lists');
      v.sel = v.rows.findIndex((x) => x.kind === 'more'); app.open(v); await app.idle();
      assert.equal(v.skip, 3, 'the row of more turns leads to the second page');
      assert.match(second(), /^turns 4 to 6 of 10 {2}/, "the second page: its 3 turns, the copy's one among them, folded");
    } finally { app.dispose(); }
  } finally { engine.dispose(); }
});

test("the pager counts the turns still to come without a copy's: a split transcript, and a transcript none of whose turns is on the page", async () => {
  const engine = new Engine({ root, env: childEnv(process.env) });
  try {
    // a transcript split from its copy: after its first 3 turns, 2 remain; the copy's 5 are not to come
    const s = split('-split-pager');
    assert.deepEqual(order(s).map((h) => h.file), [...Array(5).fill(A), ...Array(5).fill(`mirror/${A}`)]);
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
    ['as many matching turns in the same records, one of another channel (its prompt sent by the SDK, not typed)', session(A, 3, DAY(1), () => false, () => false, (k) => k === 2), ['abababab:T001', 'abababab:T002', 'abababab:T003'], null],
  ].entries()) {
    const p = `-changed-${n}`, text = session(A, 3, DAY(1));
    const live = put(p, A, text), mirror = put(p, `mirror/${A}`, text);
    assert.deepEqual(order(p).map((h) => h.file), [...Array(3).fill(A), ...Array(3).fill(`mirror/${A}`)], `${what}: before the change, ltms lists the transcript's 3 turns, then the copy's`);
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
  const lineOf = new Map(all.map((h) => [h.file, { p: h.p, last: h.last }]));
  const engine = new Engine({ root, env: childEnv(process.env) });
  try {
    for (let skip = 0; skip <= P; skip++) {
      for (let max = 1; max <= Math.max(1, P - skip + 1); max++) {
        const at = `skip ${skip} max ${max}`;
        const got = await run(engine, p, skip, max);
        // expected, from ltms's order: the page [skip, end); its repeats folded, but on a page of repeats alone, which
        // keeps each group's copy first by place
        const end = Math.min(P, skip + max), page = all.slice(Math.min(skip, P), end);
        const filesHere = [...new Set(page.map((h) => h.file))], onlyRepeats = page.every((h) => repeats.has(h.file));
        const folded = new Set(), marked = new Map();
        for (const rep of new Set(filesHere.filter((f) => repOf.has(f)).map((f) => repOf.get(f)))) {
          const here = filesHere.filter((f) => repOf.get(f) === rep), turnsOf = (f) => page.filter((h) => h.file === f).map((h) => h.ta).join(' ');
          const first = shownFirst.get(rep);
          let keep = null;
          if (here.includes(first)) keep = here.includes(rep) && turnsOf(rep) === turnsOf(first) ? rep : first;
          else if (onlyRepeats) keep = [...here].sort((x, y) => places(x) - places(y) || (x < y ? -1 : 1))[0];
          for (const f of here) if (f !== keep) folded.add(f);
          if (keep !== null && keep !== rep) marked.set(keep, rep);
        }
        assert.deepEqual(got.files, filesHere.filter((f) => !folded.has(f)).map((f) => [f, marked.get(f) ?? null, null]), `${at}: the files`);
        // each file kept with its number on the page (its place among the page's files, in the order of their first
        // turn: ltms's numbering, which the first test compares with `ltms search --skip --max`'s own lines), and its
        // prefix and last time as ltms lists them
        assert.deepEqual(got.r.files.map((f) => [f.f, f.p, f.last]), filesHere.filter((f) => !folded.has(f)).map((f) => [filesHere.indexOf(f) + 1, lineOf.get(f).p, lineOf.get(f).last]), `${at}: the files' lines`);
        assert.deepEqual(got.hits, page.filter((h) => !folded.has(h.file)).map((h) => `${h.file} ${h.ta}`), `${at}: the turns`);
        assert.deepEqual(got.r.folded, { files: folded.size, turns: page.filter((h) => folded.has(h.file)).length }, `${at}: folded`);
        const toCome = all.map((h, i) => [h, i]).filter(([h, i]) => i >= end && !repeats.has(h.file));
        const nextSkip = toCome.length ? toCome[0][1] : null;
        const want = toCome.length ? { skip: nextSkip, next: toCome.filter(([, i]) => i < nextSkip + max).length, left: toCome.length } : null;
        assert.deepEqual(moreOf(got.rows), want, `${at}: the pager`);
        assert.equal(got.r.shown, page.length, `${at}: the turns on the page`);
      }
    }
    // following the pager from the first page, at each page size: every distinct turn once, none twice, and each page
    // after the first shows the turns its row of more turns said
    const distinct = (file, ta) => `${repOf.get(file) ?? file} ${ta}`;
    const every = new Set(all.map((h) => distinct(h.file, h.ta)));
    assert.equal(every.size, 5);
    for (let max = 1; max <= P; max++) {
      const seen = [];
      for (let skip = 0, n = 0, said = null; skip !== null; n++) {
        assert.ok(n <= P, `max ${max}: the pager ends`);
        const got = await run(engine, p, skip, max);
        if (said !== null) assert.equal(got.r.hits.length, said, `max ${max} skip ${skip}: the turns the row of more turns said`);
        for (const h of got.r.hits) seen.push(distinct(got.r.files.find((f) => f.f === h.f).file, h.ta));
        const m = moreOf(got.rows);
        skip = m?.skip ?? null; said = m?.next ?? null;
      }
      assert.deepEqual([...seen].sort(), [...every].sort(), `max ${max}: each turn once`);
    }
  } finally { engine.dispose(); }
});

test("another file between a transcript's identical copies in ltms's order: following the pager shows each turn once, each page the turns its row of more turns said; a page of repeats alone keeps one copy", async () => {
  // In -between, A of 3 turns, C of 2 in c/ and A's copy in mirror/, all of one time: ltms ties them in the order it
  // read them (their paths, sorted), so C comes between A and its copy. In -between-read, A of 3 turns and its copies
  // in m/ and z/: ltms reads m/A with a turn more (it changes while ltms reads it, and holds A's bytes again when they
  // are compared), so a copy that ltms read differently comes between A and z/A.
  const p = '-between', a = session(A, 3, DAY(1));
  put(p, A, a); put(p, `c/${C}`, session(C, 2, DAY(1))); put(p, `mirror/${A}`, a);
  const q = '-between-read', b = session(A, 3, DAY(1)), longer = session(A, 4, DAY(1));
  const live = put(q, A, b), m = put(q, `m/${A}`, b); put(q, `z/${A}`, b);
  const engines = [new Engine({ root, env: childEnv(process.env) }), new Engine({ root, runtime: racing(live, m), env: childEnv(process.env) })];
  try {
    for (const [project, engine, before, between, copy, n] of [
      [p, engines[0], () => {}, `c/${C}`, `mirror/${A}`, 2],
      [q, engines[1], () => writeFileSync(m, longer), `m/${A}`, `z/${A}`, 4],
    ]) {
      before();
      const all = order(project), P = all.length, files = all.map((h) => h.file);
      assert.deepEqual(files, [...Array(3).fill(A), ...Array(n).fill(between), ...Array(3).fill(copy)], `${project}: ${between} between A and ${copy} in ltms's order`);
      // from ltms's listing: the files of A's name are one group (their bytes the same when compared); those whose
      // turns as listed (ids, channels, records) are A's, the copy Claude Code keeps, hold the transcript again, shown
      // in the first of them in ltms's order and repeated by the others; one whose turns are not is kept, marked
      const turnsOf = (f) => all.filter((h) => h.file === f).map((h) => h.key).join('\n');
      const ofA = [...new Set(files)].filter((f) => path.basename(f) === A);
      const same = ofA.filter((f) => turnsOf(f) === turnsOf(A)).sort((x, y) => files.indexOf(x) - files.indexOf(y));
      const repeats = new Set(same.slice(1)), differs = new Set(ofA.filter((f) => !same.includes(f)));
      assert.deepEqual([[...repeats], [...differs]], [[copy], project === q ? [between] : []], `${project}: the repeats, and the copy ltms read differently, from ltms's listing`);
      const identity = (f, ta) => `${same.includes(f) ? A : f} ${ta}`;
      const every = new Set(all.filter((h) => !repeats.has(h.file)).map((h) => identity(h.file, h.ta)));
      for (let max = 1; max <= P; max++) {
        const seen = [];
        for (let skip = 0, k = 0, said = null; skip !== null; k++) {
          assert.ok(k <= P, `${project} max ${max}: the pager ends`);
          before();
          const got = await run(engine, project, skip, max), at = `${project} max ${max} skip ${skip}`;
          if (said !== null) assert.equal(got.r.hits.length, said, `${at}: the turns the row of more turns said`);
          for (const [f, copyOf, d] of got.files) assert.deepEqual([copyOf, d], differs.has(f) ? [A, true] : [f === A || !same.includes(f) ? null : A, null], `${at}: ${f} as it is marked`);
          for (const h of got.r.hits) seen.push(identity(got.r.files.find((f) => f.f === h.f).file, h.ta));
          const mr = moreOf(got.rows);
          skip = mr?.skip ?? null; said = mr?.next ?? null;
        }
        assert.deepEqual([...seen].sort(), [...every].sort(), `${project} max ${max}: each turn once`);
      }
      // pages asked for by their skip, in pages of 2: from the last turn of the file between, that turn and the copy's
      // first, the copy's folded; and the copy's last two turns, repeats alone, the copy kept, marked as a copy
      const mixedAt = files.lastIndexOf(between), aloneAt = files.lastIndexOf(copy) - 1;
      before();
      const mixed = await run(engine, project, mixedAt, 2);
      assert.deepEqual(mixed.files, [[between, differs.has(between) ? A : null, differs.has(between) ? true : null]], `${project}: a page that holds a turn that is not a repeat folds the copy's`);
      assert.deepEqual([mixed.hits, mixed.r.folded, moreOf(mixed.rows)], [[`${between} ${all[mixedAt].ta}`], { files: 1, turns: 1 }, null]);
      before();
      const alone = await run(engine, project, aloneAt, 2);
      assert.deepEqual(alone.files, [[copy, A, null]], `${project}: a page of repeats alone keeps the copy, marked as one`);
      assert.deepEqual([alone.hits, alone.r.folded, moreOf(alone.rows)], [all.slice(aloneAt, aloneAt + 2).map((h) => `${copy} ${h.ta}`), { files: 0, turns: 0 }, null]);
    }
  } finally { for (const e of engines) e.dispose(); }
});

test('the copy Claude Code keeps read by ltms with no matching turn, its copies with theirs: each copy kept and marked as read differently, its turns counted as turns to come', async () => {
  // A at the project's top (the copy Claude Code keeps: the fewest folders) and its copies in backup/ and mirror/; ltms
  // reads A while none of its turns matches (it changes while ltms reads it, and holds its copies' bytes again when
  // they are compared)
  const p = '-kept-read', text = session(A, 3, DAY(1)), none = session(A, 3, DAY(1), () => true);
  const live = put(p, A, none), mirror = put(p, `mirror/${A}`, text); put(p, `backup/${A}`, text);
  assert.deepEqual(order(p).map((h) => h.file), [...Array(3).fill(`backup/${A}`), ...Array(3).fill(`mirror/${A}`)], 'ltms lists the two copies, and nothing of A');
  const e = new Engine({ root, runtime: racing(mirror, live), env: childEnv(process.env) });
  try {
    for (const [skip, max, files, more] of [
      [0, 6, [[`backup/${A}`, A, true], [`mirror/${A}`, A, true]], null],
      [0, 3, [[`backup/${A}`, A, true]], { skip: 3, next: 3, left: 3 }],
      [3, 3, [[`mirror/${A}`, A, true]], null],
    ]) {
      writeFileSync(live, none);
      const got = await run(e, p, skip, max);
      assert.deepEqual(got.files, files, `skip ${skip} max ${max}: each copy on the page kept, marked as read differently`);
      assert.deepEqual([got.r.folded, moreOf(got.rows)], [{ files: 0, turns: 0 }, more], `skip ${skip} max ${max}: none folded; the turns to come`);
    }
  } finally { e.dispose(); }
});

test("a search of one file (the reader given a .jsonl) has no copies: its row of more turns is ltms's own count, as before", async () => {
  const file = path.join(top, 'one', A);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, session(A, 5, DAY(1)));
  const source = new FileSource({ file, env: childEnv(process.env) });
  try {
    const wants = [];
    for (const [skip, max] of [[0, 2], [2, 2], [4, 2], [0, 5]]) {
      const r = await source.search({ q: Q, skip, max });
      const cov = execFileSync(process.execPath, [CLI, 'search', '--no-cache', '--skip', String(skip), '--max', String(max), '--', Q, file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((l) => l.k === 'coverage');
      const want = cov.left > 0 ? { skip: skip + cov.shown.turns, next: Math.min(cov.left, max), left: cov.left } : null;
      assert.deepEqual(moreOf(searchRows(r)), want, `skip ${skip} max ${max}: ltms's count`);
      wants.push(want);
    }
    assert.deepEqual(wants.map((w) => w === null), [false, false, true, true], 'pages with turns to come and pages without');
  } finally { source.dispose(); }
});
