// test/address-prefix.test.mjs — a transcript's address prefix is the one ltms gives its file's name, for every name:
// ltms 0.3.1's addressPrefix, a name's first 8 characters counted in code points (so a character outside the Basic
// Multilingual Plane is never cut in two), and for agent-<id>.jsonl agent- and the 8 after it. So the session view's
// addresses and turn ids are the ones `ltms skeleton` prints for a name with such a character among its first 8, and so
// are the terminal's. Every string outside ASCII here is built from code points, never typed.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as ltms from 'long-term-memory-structure';
import { parseTranscript } from 'long-term-memory-structure';
import { readTranscript } from '../src/reading.mjs';
import { FileSource, errorClasses } from '../src/sources.mjs';
import { prefixOf, sessionView } from '../src/view.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(here, 'fixtures', 'ltms');
const require = createRequire(import.meta.url);
const CLI = require.resolve('long-term-memory-structure/dist/cli.js');
const VERSION = require('long-term-memory-structure/package.json').version;

const E = String.fromCodePoint(0x1f600);                                     // outside the BMP: two UTF-16 units
const HI = String.fromCharCode(0xd83d), LO = String.fromCharCode(0xde00);    // its two units, each alone
const ALEF = String.fromCodePoint(0x5d0), ACUTE_E = String.fromCodePoint(0xe9); // in the BMP: one unit each
/** A string's UTF-16 units in hex, so that a unit cut from its pair shows in a failure. */
const units = (s) => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join(' ');

// each name and its prefix, by the rule: 8 code points (after agent-, for an agent's), a lone surrogate counted as one
const ASTRAL = [
  [`abcdefg${E}.jsonl`, `abcdefg${E}`, 'the 8th character outside the BMP: whole, not its first unit'],
  [`${E}bcdefghij.jsonl`, `${E}bcdefgh`, 'the 1st: 8 characters, not 7'],
  [`abcdef${E}h-rest.jsonl`, `abcdef${E}h`, 'the 7th: 8 characters, not 7'],
  [`${E.repeat(9)}.jsonl`, E.repeat(8), 'eight of them'],
  [`ab${E}.jsonl`, `ab${E}.json`, 'a short name'],
  [`agent-abcdefg${E}x.jsonl`, `agent-abcdefg${E}`, "an agent's: agent- and 8 characters, the 8th whole"],
  [`agent-${E}bcdefghij.jsonl`, `agent-${E}bcdefgh`, "an agent's, the 1st"],
];
const PLAIN = [
  ['11111111-1111-4111-8111-111111111111.jsonl', '11111111', 'a session id'],
  ['agent-a0123456789abcdef.jsonl', 'agent-a0123456', "an agent's id"],
  ['demo.jsonl', 'demo.jso', 'a short name'],
  ['agent-ab.jsonl', 'agent-ab.jsonl', "an agent's short name"],
  ['agent-', 'agent-', 'agent- alone'],
  ['abc', 'abc', 'fewer than 8'],
  ['', '', 'empty'],
  [`${ALEF.repeat(5)}-${ACUTE_E.repeat(5)}.jsonl`, `${ALEF.repeat(5)}-${ACUTE_E.repeat(2)}`, 'letters of the BMP outside ASCII'],
  [`abc${HI}xyz12.jsonl`, `abc${HI}xyz1`, 'a lone high surrogate: one'],
  [`${LO}abcdefgh.jsonl`, `${LO}abcdefg`, 'a lone low surrogate: one'],
  [`abcdefg${HI}`, `abcdefg${HI}`, 'a high surrogate at the end, with no low one after it'],
];

test('the address prefix of a name with a character outside the BMP among its first 8: 8 characters, each whole, as ltms 0.3.1 gives it', () => {
  for (const [name, want, what] of ASTRAL) assert.equal(units(prefixOf(name)), units(want), `${JSON.stringify(name)} (${what}): ${JSON.stringify(prefixOf(name))}`);
});

test('the address prefix of the plain names, and of lone surrogates, is what it was: 8 UTF-16 units (agent- and 8)', () => {
  for (const [name, want, what] of PLAIN) assert.equal(units(prefixOf(name)), units(want), `${JSON.stringify(name)} (${what})`);
});

/** Names to try the rule on: a piece at each place of the first 10, in a name and in an agent's; and 4,000 names of 0
 *  to 16 pieces drawn from ASCII, the BMP outside it, characters past U+FFFF and lone surrogates, by a fixed seed. */
function corpus() {
  const pieces = ['a', 'Z', '0', '-', '.', ACUTE_E, ALEF, E, String.fromCodePoint(0x10000), String.fromCodePoint(0x10ffff), HI, LO, 'agent-'];
  const out = [];
  for (const head of ['', 'agent-']) for (let p = 0; p < 10; p++) for (const x of pieces) out.push(`${head}${'a'.repeat(p)}${x}${'b'.repeat(10)}.jsonl`);
  let x = 20261127;   // xorshift32
  const next = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; };
  for (let i = 0; i < 4000; i++) {
    let s = next() % 2 ? 'agent-' : '';
    for (let n = next() % 17; n > 0; n--) s += pieces[next() % pieces.length];
    out.push(s);
  }
  return out;
}

test("the address prefix is the installed ltms's addressPrefix for every name of the corpus", () => {
  assert.equal(typeof ltms.addressPrefix, 'function', `the installed ltms (${VERSION}) exports addressPrefix, as 0.3.1 and later do`);
  const names = corpus();
  assert.equal(names.length, 2 * 10 * 13 + 4000);
  assert.ok(names.filter((n) => [...prefixOf(n)].some((c) => c.codePointAt(0) > 0xffff)).length > 100, 'and many of them have a character outside the BMP in their prefix');
  for (const name of names) assert.equal(units(prefixOf(name)), units(ltms.addressPrefix(name)), JSON.stringify(name));
});

// the session view and the terminal, against the CLI of the installed core, run as a separate process
const top = mkdtempSync(path.join(tmpdir(), 'ltms-reader-prefix-'));
test.after(() => rmSync(top, { recursive: true, force: true }));
const skeleton = (file) => execFileSync(process.execPath, [CLI, 'skeleton', file], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => JSON.parse(l));

for (const [fixture, name] of [['demo.jsonl', `abcdefg${E}-demo.jsonl`], ['demo.jsonl', `${E}bcdefghij.jsonl`], ['agent-a0123456789abcdef.jsonl', `agent-abcdefg${E}x.jsonl`]]) {
  test(`the session view's addresses and turn ids are the ones ltms skeleton prints: ${fixture} named ${JSON.stringify(name)}`, () => {
    const file = path.join(top, name);
    copyFileSync(path.join(FX, fixture), file);
    const v = sessionView(parseTranscript(readFileSync(file, 'utf8')), { name });
    const sk = skeleton(file), turns = sk.filter((l) => l.k === 'turn'), calls = sk.filter((l) => l.k === 'call');
    assert.ok(turns.length > 0 && calls.length > 0, 'the CLI prints turns and calls');
    assert.equal(units(v.prefix), units(turns[0].ta.slice(0, turns[0].ta.lastIndexOf(':'))), "the view's prefix is the CLI's");
    assert.deepEqual(v.turns.map((t) => [t.ta, t.a]), turns.map((t) => [t.ta, t.a]), 'turn ids and addresses');
    const key = (ta, a, r) => JSON.stringify([ta, a, r]);
    assert.deepEqual(v.turns.flatMap((t) => t.items.filter((x) => x.kind === 'call').map((x) => key(t.ta, x.a, x.r))).sort(), calls.map((c) => key(c.ta, c.a, c.r)).sort(), 'calls and their results');
  });
}

test("the terminal's prefix for such a name is ltms's: the transcript read, the file given to the reader, and the failed calls' error classes from ltms skeleton", async () => {
  const name = `abcdefg${E}-terminal.jsonl`, file = path.join(top, name);
  copyFileSync(path.join(FX, 'demo.jsonl'), file);
  const want = `abcdefg${E}`;
  const doc = readTranscript(file);
  assert.equal(units(doc.prefix), units(want), 'readTranscript');
  assert.ok(doc.view.turns.every((t) => t.ta.startsWith(`${want}:T`)), 'its turn ids');
  const src = new FileSource({ file });
  try {
    assert.equal(units(src.prefix), units(want), 'FileSource');
    assert.deepEqual(await src.resolve(want), [{ project: null, file: name }], 'its address prefix opens it');
    // the error classes are matched to the view's calls by turn id and address: with another prefix, none matches
    const failed = doc.view.turns.flatMap((t) => t.items.filter((x) => x.kind === 'call' && x.ok === false));
    const classes = skeleton(file).filter((l) => l.k === 'call' && l.ok === false).map((l) => l.ek);
    assert.equal(failed.length, 5);
    assert.ok(classes.length === 5 && classes.every((c) => typeof c === 'string'), `ltms skeleton gives each failed call its class: ${JSON.stringify(classes)}`);
    const ek = await errorClasses(file, doc.view);
    assert.deepEqual(failed.map((x) => ek.get(x)), classes);
  } finally { src.dispose?.(); }
});
