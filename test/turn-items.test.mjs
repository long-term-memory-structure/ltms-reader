// test/turn-items.test.mjs — one turn's items read to the turn's end, at most CAPS.oneTurn at a time: turnItems from a
// start, the reading process's turn request with `from`, and the engine's turn(project, file, ta, from). Asked without
// a start, each answers as it did before it took one: the turn's first CAPS.oneTurn items and its total. An answer of
// the reading process from a start says which reading of the file it came from, so that a host sees the turn change
// between two of its pages.
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTranscript } from 'long-term-memory-structure';
import { Engine, Refusal, childEnv } from '../src/engine.mjs';
import { CAPS, sessionView, turnItems } from '../src/view.mjs';

const base = (sid) => ({ isSidechain: false, userType: 'external', cwd: '/work/x', sessionId: sid, version: '2.0.0', gitBranch: 'main', entrypoint: 'cli' });
const uuid = (n) => `e0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** One turn of n Bash calls, each answered: the prompt on line 1, call k on line 2 + 2k (its command `echo k`), its
 *  result on line 3 + 2k. */
function manyCalls(n, sid) {
  const recs = [{ ...base(sid), parentUuid: null, type: 'user', message: { role: 'user', content: 'run them all' }, uuid: uuid(1), timestamp: '2026-01-08T10:00:00.000Z', promptSource: 'typed' }];
  let parent = uuid(1), k = 2;
  for (let i = 0; i < n; i++) {
    const a = uuid(k++), r = uuid(k++), id = `toolu_${i}`;
    recs.push({ ...base(sid), parentUuid: parent, type: 'assistant', message: { id: `msg_${i}`, type: 'message', role: 'assistant', model: 'm', content: [{ type: 'tool_use', id, name: 'Bash', input: { command: `echo ${i}` } }], stop_reason: 'tool_use', usage: { input_tokens: 1, output_tokens: 1 } }, requestId: `req_${i}`, uuid: a, timestamp: '2026-01-08T10:00:01.000Z' });
    recs.push({ ...base(sid), parentUuid: a, type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: String(i), is_error: false }] }, uuid: r, timestamp: '2026-01-08T10:00:02.000Z' });
    parent = r;
  }
  return `${recs.map((x) => JSON.stringify(x)).join('\n')}\n`;
}
/** n more Bash calls, each answered, the first after the record `parent`: a rewind's branch (Claude Code appends it to
 *  the file, its first record's parent an earlier record), or the turn going on. Call k's command is `echo <tag>k`; the
 *  uuids begin with `tag` (one hex digit). Returns their lines and the last record's uuid. */
function callsAfter(parent, n, tag, sid) {
  const recs = [], id = (k) => `${tag}0000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
  for (let i = 0; i < n; i++) {
    const a = id(2 * i), r = id(2 * i + 1), tu = `toolu_${tag}${i}`;
    recs.push({ ...base(sid), parentUuid: parent, type: 'assistant', message: { id: `msg_${tag}${i}`, type: 'message', role: 'assistant', model: 'm', content: [{ type: 'tool_use', id: tu, name: 'Bash', input: { command: `echo ${tag}${i}` } }], stop_reason: 'tool_use', usage: { input_tokens: 1, output_tokens: 1 } }, requestId: `req_${tag}${i}`, uuid: a, timestamp: '2026-01-08T11:00:01.000Z' });
    recs.push({ ...base(sid), parentUuid: a, type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: tu, content: `${tag}${i}`, is_error: false }] }, uuid: r, timestamp: '2026-01-08T11:00:02.000Z' });
    parent = r;
  }
  return { text: `${recs.map((x) => JSON.stringify(x)).join('\n')}\n`, last: parent };
}

// a turn of two whole pages and 7 items more: three answers read it to its end
const N = 2 * CAPS.oneTurn + 7, NAME = 'ffffffff-long-turn.jsonl', TA = 'ffffffff:T001';
const TEXT = manyCalls(N, 'f'), t = parseTranscript(TEXT);
const whole = sessionView(t, { name: NAME, caps: false }).turns[0].items;

/** The answers to the turn asked from 0, then from where each answer's items end, until one says none come after them;
 *  `ask(from)` gives one answer. Each answer's fields are checked against the turn as built. */
async function readToTheEnd(ask) {
  const pages = [];
  for (let from = 0; ;) {
    assert.ok(pages.length <= Math.ceil(N / CAPS.oneTurn), `the answers end: ${pages.length} so far, for ${N} items`);
    const r = await ask(from);
    assert.equal(r.from, from, 'the answer says where its items start');
    assert.equal(r.total, N, "and how many items the turn holds");
    assert.equal(r.items.length, Math.min(CAPS.oneTurn, N - from), `at most CAPS.oneTurn items, from ${from}`);
    assert.equal(r.more, N - from - r.items.length, `and how many come after them, from ${from}`);
    pages.push(r);
    if (r.more === 0) return pages;
    from += r.items.length;
  }
}

test('the built turn: one item per call, call k on line 2 + 2k, in line order', () => {
  assert.equal(whole.length, N);
  whole.forEach((x, k) => {
    assert.deepEqual([x.kind, x.line, x.input.text], ['call', 2 + 2 * k, `echo ${k}`], `item ${k}`);
  });
});

test('turnItems from a start gives the items from there, at most CAPS.oneTurn, where they start and how many come after them; read so to its end, the turn gives every item once, in line order', async () => {
  const first = turnItems(t, { name: NAME, ta: TA, from: 0 });
  const second = turnItems(t, { name: NAME, ta: TA, from: first.items.length });
  assert.equal(second.items[0]?.line, whole[CAPS.oneTurn].line, `the items from ${CAPS.oneTurn} begin with the turn's item ${CAPS.oneTurn} (line ${whole[CAPS.oneTurn].line}), not with line ${first.items[0].line} again`);
  const pages = await readToTheEnd((from) => turnItems(t, { name: NAME, ta: TA, from }));
  assert.equal(pages.length, 3);
  for (const r of pages) assert.deepEqual(Object.keys(r).sort(), ['from', 'items', 'more', 'total']);
  const read = pages.flatMap((r) => r.items);
  assert.deepEqual(read.map((x) => x.line), whole.map((_, k) => 2 + 2 * k), 'every item once, in line order');
  assert.deepEqual(read, whole, 'each item as the uncut session view gives it');
  // past the end: no items, and none after them
  for (const from of [N, N + 5]) assert.deepEqual(turnItems(t, { name: NAME, ta: TA, from }), { items: [], from, total: N, more: 0 }, `from ${from}`);
  assert.equal(turnItems(t, { name: NAME, ta: 'ffffffff:T002', from: 0 }), null, 'no such turn');
});

test('turnItems without a start answers as before: the first CAPS.oneTurn items and the total, and nothing else', () => {
  const r = turnItems(t, { name: NAME, ta: TA });
  assert.deepEqual(Object.keys(r), ['items', 'total']);
  assert.equal(r.total, N);
  assert.deepEqual(r.items, whole.slice(0, CAPS.oneTurn));
  assert.equal(turnItems(t, { name: NAME, ta: 'ffffffff:T002' }), null);
});

test("turnItems keeps the uncut view of the parse and name it was last asked of: asked again, a page's items are the very ones of the pages before (the view built once); under another name, that name's own; of another parse, its own", () => {
  const own = parseTranscript(TEXT);   // a parse of this test's own, asked of nowhere else
  const first = turnItems(own, { name: NAME, ta: TA, from: 0 }), again = turnItems(own, { name: NAME, ta: TA });
  const second = turnItems(own, { name: NAME, ta: TA, from: CAPS.oneTurn }), secondAgain = turnItems(own, { name: NAME, ta: TA, from: CAPS.oneTurn });
  assert.deepEqual(first.items, whole.slice(0, CAPS.oneTurn), 'the items as the uncut session view gives them');
  assert.ok(first.items.every((x, k) => x === again.items[k]) && second.items.every((x, k) => x === secondAgain.items[k]), 'the same objects, page after page: the uncut view was built once');
  const other = 'eeeeeeee-other.jsonl';
  assert.equal(turnItems(own, { name: other, ta: 'eeeeeeee:T001', from: 0 })?.items[0].a, 'eeeeeeee:L2', "another name: that name's addresses");
  assert.equal(turnItems(own, { name: other, ta: TA, from: 0 }), null, "and its turn ids, not the first name's");
  assert.equal(turnItems(own, { name: NAME, ta: TA, from: 0 }).items[0].a, 'ffffffff:L2', 'the first name again: its own');
  assert.equal(turnItems(parseTranscript(manyCalls(5, 'g')), { name: NAME, ta: TA, from: 0 }).total, 5, 'another parse: its own turn');
});

// the reading process and the engine, on the same turn in a folder of this test's own
const top = mkdtempSync(path.join(tmpdir(), 'ltms-reader-turn-items-'));
const root = path.join(top, 'root'), APP = '-home-me-app', abs = path.join(root, APP, NAME);
mkdirSync(path.join(root, APP), { recursive: true });
writeFileSync(abs, TEXT);
const engine = new Engine({ root, env: childEnv(process.env), idleMs: 60_000 });
test.after(() => { engine.dispose(); rmSync(top, { recursive: true, force: true }); });
const asked = { file: abs, dir: path.dirname(abs), name: NAME, ta: TA };
/** An answer as it comes over the reading process's stdout: JSON. */
const overJson = (v) => JSON.parse(JSON.stringify(v));

test("the reading process's turn request with from: the items from there, the start and how many come after them, to the turn's end", async () => {
  const second = await engine.helper.request('turn', { ...asked, from: CAPS.oneTurn });
  assert.equal(second.items[0]?.line, whole[CAPS.oneTurn].line, `the items from ${CAPS.oneTurn} begin with line ${whole[CAPS.oneTurn].line}, not with line ${second.items[0]?.line}`);
  const pages = await readToTheEnd((from) => engine.helper.request('turn', { ...asked, from }));
  for (const r of pages) assert.deepEqual(Object.keys(r), ['ta', 'items', 'from', 'total', 'more', 'reading']);
  assert.ok(pages.every((r) => r.ta === TA));
  assert.deepEqual(pages.flatMap((r) => r.items), overJson(whole), 'every item once, in line order');
});

test("the reading process's answers from a start say which reading of the file they came from, so that a host reading a turn in pages sees it change between two: rewound (a branch from an earlier call, the turn as long as before), then gone on (more calls)", async () => {
  const name = 'dddddddd-changed.jsonl', file = path.join(root, APP, name), q = { file, dir: path.dirname(file), name, ta: 'dddddddd:T001' };
  writeFileSync(file, manyCalls(N, 'd'));
  const now = () => { const st = statSync(file); return { size: st.size, mtimeMs: st.mtimeMs, ino: String(st.ino) }; };
  const page = (from) => engine.helper.request('turn', { ...q, from });
  const first = now();
  const [p1, p2] = [await page(0), await page(CAPS.oneTurn)];
  assert.deepEqual(p1.reading, first, "an answer from a start says which reading of the file it came from: the file's size, mtime and inode as read");
  assert.deepEqual(p2.reading, p1.reading, 'two pages of one reading say the same');
  // rewound: a branch from the 1,000th call's result (uuid 2001, on line 2001), with as many calls as came after it
  const branch = callsAfter(uuid(2001), N - 1000, 'b', 'd');
  appendFileSync(file, branch.text);
  const p3 = await page(CAPS.oneTurn);
  assert.equal(p3.total, N, 'the rewound turn holds as many items as before: its total does not show the change');
  assert.equal(p3.items[0]?.input.text, `echo b${CAPS.oneTurn - 1000}`, "the items from 2,000 are now the branch's");
  assert.notDeepEqual(p3.reading, p1.reading, 'its reading does');
  assert.deepEqual(p3.reading, now(), 'the file as it is now');
  // gone on: three more calls after the branch's last
  appendFileSync(file, callsAfter(branch.last, 3, 'c', 'd').text);
  const p4 = await page(2 * CAPS.oneTurn);
  assert.deepEqual([p4.total, p4.items.length, p4.more, p4.items.at(-1)?.input.text], [N + 3, N + 3 - 2 * CAPS.oneTurn, 0, 'echo c2']);
  assert.notDeepEqual(p4.reading, p3.reading, 'another reading again');
  assert.deepEqual(p4.reading, now());
});

test("the reading process's turn request without from gets the answer it got before from took a start: { ta, items, total }, the first CAPS.oneTurn items", async () => {
  const r = await engine.helper.request('turn', asked);
  assert.deepEqual(Object.keys(r), ['ta', 'items', 'total']);
  assert.deepEqual(r, overJson({ ta: TA, items: whole.slice(0, CAPS.oneTurn), total: N }));
});

test("the reading process refuses a from that is not a whole number of 0 or more, naming what was given", async () => {
  for (const bad of [-1, 1.5, '2000', null, true, [], {}, 2 ** 53]) {
    await assert.rejects(engine.helper.request('turn', { ...asked, from: bad }), (e) => e instanceof Refusal && e.kind === 'bad-request' && e.message.endsWith(`given ${JSON.stringify(bad)}`), `from ${JSON.stringify(bad)}`);
  }
});

test("the engine's turn(project, file, ta, from) reads a turn to its end; turn(project, file, ta) answers as before", async () => {
  const second = await engine.turn(APP, NAME, TA, CAPS.oneTurn);
  assert.equal(second.items[0]?.line, whole[CAPS.oneTurn].line, `the items from ${CAPS.oneTurn} begin with line ${whole[CAPS.oneTurn].line}, not with line ${second.items[0]?.line}`);
  const pages = await readToTheEnd((from) => engine.turn(APP, NAME, TA, from));
  assert.deepEqual(pages.flatMap((r) => r.items), overJson(whole));
  const r = await engine.turn(APP, NAME, TA);
  assert.deepEqual(r, overJson({ ta: TA, items: whole.slice(0, CAPS.oneTurn), total: N }));
  assert.deepEqual(Object.keys(r), ['ta', 'items', 'total']);
});
