// test/address-prefix.test.mjs — a transcript's address prefix is the one ltms gives its file's name, for every name:
// ltms 0.3.1's addressPrefix, a name's first 8 characters counted in code points (so a character outside the Basic
// Multilingual Plane is never cut in two), and for agent-<id>.jsonl agent- and the 8 after it. So the session view's
// addresses and turn ids are the ones `ltms skeleton` prints for a name with such a character among its first 8, and so
// are a record's view's and the terminal's. Every string outside ASCII here is built from code points, never typed.
// With an ltms that exports no addressPrefix (0.3.0, which package.json's range admits), the prefix is that ltms's own
// rule: the tests that compare with ltms's CLI hold there too, and the two that need addressPrefix are skipped.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as ltms from 'long-term-memory-structure';
import { parseTranscript } from 'long-term-memory-structure';
import { App } from '../src/app.mjs';
import { readTranscript } from '../src/reading.mjs';
import { FileSource, errorClasses } from '../src/sources.mjs';
import { prefixOf, recordView, sessionView } from '../src/view.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FX = path.join(here, 'fixtures', 'ltms');
const require = createRequire(import.meta.url);
const CLI = require.resolve('long-term-memory-structure/dist/cli.js');
const VERSION = require('long-term-memory-structure/package.json').version;
/** Whether the installed ltms exports its rule (0.3.1 on); where it does not, why a test that needs it is skipped. */
const RULE = typeof ltms.addressPrefix === 'function';
const NO_RULE = `the installed ltms (${VERSION}) exports no addressPrefix, as 0.3.0 does not: the prefix follows that ltms's own rule, which the tests against its CLI check`;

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

test('the address prefix of a name with a character outside the BMP among its first 8: 8 characters, each whole, as ltms 0.3.1 gives it', { skip: RULE ? false : NO_RULE }, () => {
  for (const [name, want, what] of ASTRAL) {
    assert.equal(units(ltms.addressPrefix(name)), units(want), `the installed ltms's own rule: ${JSON.stringify(name)} (${what})`);
    assert.equal(units(prefixOf(name)), units(want), `${JSON.stringify(name)} (${what}): ${JSON.stringify(prefixOf(name))}`);
  }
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

test("the address prefix is the installed ltms's addressPrefix for every name of the corpus", { skip: RULE ? false : NO_RULE }, () => {
  const names = corpus();
  assert.equal(names.length, 2 * 10 * 13 + 4000);
  assert.ok(names.filter((n) => [...prefixOf(n)].some((c) => c.codePointAt(0) > 0xffff)).length > 100, 'and many of them have a character outside the BMP in their prefix');
  for (const name of names) assert.equal(units(prefixOf(name)), units(ltms.addressPrefix(name)), JSON.stringify(name));
});

// the session view and the terminal, against the CLI of the installed core, run as a separate process
const top = mkdtempSync(path.join(tmpdir(), 'ltms-reader-prefix-'));
test.after(() => rmSync(top, { recursive: true, force: true }));
const skeleton = (file) => execFileSync(process.execPath, [CLI, 'skeleton', file], { encoding: 'utf8' }).split('\n').filter(Boolean).map((l) => JSON.parse(l));
/** The prefix the installed ltms's CLI gives a file, from the first turn id `ltms skeleton` prints for it. */
const cliPrefix = (sk) => { const ta = sk.find((l) => l.k === 'turn').ta; return ta.slice(0, ta.lastIndexOf(':')); };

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
  test(`a record's view gives the address ltms skeleton prints for its line, each call's and each result's: ${fixture} named ${JSON.stringify(name)}`, () => {
    const file = path.join(top, 'record', name);   // a folder of its own, the same name
    mkdirSync(path.dirname(file), { recursive: true });
    copyFileSync(path.join(FX, fixture), file);
    const t = parseTranscript(readFileSync(file, 'utf8'));
    const addresses = skeleton(file).filter((l) => l.k === 'call').flatMap((c) => (c.r ? [c.a, c.r] : [c.a]));
    assert.ok(addresses.length > 0, 'the CLI prints calls');
    for (const a of addresses) assert.equal(units(recordView(t, Number(a.slice(a.lastIndexOf(':L') + 2)), { name }).a), units(a), a);
  });
}

test("the terminal's prefix for such a name is ltms's: the transcript read, the file given to the reader, and the failed calls' error classes from ltms skeleton", async () => {
  const name = `abcdefg${E}-terminal.jsonl`, file = path.join(top, name);
  copyFileSync(path.join(FX, 'demo.jsonl'), file);
  const sk = skeleton(file), want = cliPrefix(sk);   // the installed ltms's own prefix for this name, as its CLI prints it
  if (RULE) assert.equal(units(want), units(`abcdefg${E}`), 'with ltms 0.3.1 on: 8 characters, the emoji whole');
  const doc = readTranscript(file);
  assert.equal(units(doc.prefix), units(want), 'readTranscript');
  assert.ok(doc.view.turns.every((t) => t.ta.startsWith(`${want}:T`)), 'its turn ids');
  const src = new FileSource({ file });
  try {
    assert.equal(units(src.prefix), units(want), 'FileSource');
    assert.deepEqual(await src.resolve(want), [{ project: null, file: name }], 'its address prefix opens it');
    // the error classes are matched to the view's calls by turn id and address: with another prefix, none matches
    const failed = doc.view.turns.flatMap((t) => t.items.filter((x) => x.kind === 'call' && x.ok === false));
    const classes = sk.filter((l) => l.k === 'call' && l.ok === false).map((l) => l.ek);
    assert.equal(failed.length, 5);
    assert.ok(classes.length === 5 && classes.every((c) => typeof c === 'string'), `ltms skeleton gives each failed call its class: ${JSON.stringify(classes)}`);
    const ek = await errorClasses(file, doc.view);
    assert.deepEqual(failed.map((x) => ek.get(x)), classes);
  } finally { src.dispose?.(); }
});

test("the session's title in the terminal shows the prefix ltms skeleton prints, for such a name", async () => {
  const name = `abcdefg${E}-title.jsonl`, file = path.join(top, name);
  copyFileSync(path.join(FX, 'demo.jsonl'), file);
  const want = cliPrefix(skeleton(file));
  const source = new FileSource({ file });
  const app = new App({ source, cols: 120, rows: 24, timeZone: 'UTC' });
  try {
    app.start(); await app.idle();
    const title = app.lines()[0].map((x) => x.text).join('');
    assert.ok(title.startsWith(`ltms-reader  Session ${want}  `), `the title: ${JSON.stringify(title)}, its prefix the CLI's (${units(want)})`);
  } finally { app.dispose(); source.dispose?.(); }
});

// A combining mark (an accent, a Hebrew point) is a character of its own: the rule counts each as one, where it is
// written, and never normalises the name. NFC would join a letter and the mark after it into one character, NFD would
// part a letter that holds its mark in two, and both put a letter's marks in their canonical order: any of them gives
// another prefix than ltms's for the file's name as it is on the disk.
const MARK = String.fromCodePoint(0x301);                                                          // COMBINING ACUTE ACCENT
const SHIN = String.fromCodePoint(0x5e9), SHIN_DOT = String.fromCodePoint(0x5c1), QAMATS = String.fromCodePoint(0x5b8);
const MARKED = [
  [`abcde${MARK}fghij.jsonl`, `abcde${MARK}fg`, 'a mark after its letter: one character, not joined to the letter'],
  [`abcd${ACUTE_E}fghij.jsonl`, `abcd${ACUTE_E}fgh`, 'a letter that holds its mark: one character, not parted'],
  [`abcdefge${MARK}x.jsonl`, 'abcdefge', 'a mark 9th: left out, its letter 8th'],
  [`${SHIN}${SHIN_DOT}${QAMATS}${SHIN}${QAMATS}${SHIN_DOT}xyz.jsonl`, `${SHIN}${SHIN_DOT}${QAMATS}${SHIN}${QAMATS}${SHIN_DOT}xy`, "a letter's two points in either order, as written"],
  [`agent-abcde${MARK}fghij.jsonl`, `agent-abcde${MARK}fg`, "an agent's: agent- and 8 characters, a mark one of them"],
];

test('the address prefix of a name holding combining marks: each mark one character, where it is written; the name never normalised (NFC or NFD)', () => {
  for (const [name, want, what] of MARKED) {
    if (RULE) assert.equal(units(ltms.addressPrefix(name)), units(want), `the installed ltms's own rule: ${JSON.stringify(name)} (${what})`);
    assert.equal(units(prefixOf(name)), units(want), `${JSON.stringify(name)} (${what}): ${JSON.stringify(prefixOf(name))}`);
  }
  // and for a file of such a name on the disk, the prefix ltms skeleton prints is the reader's
  const name = MARKED[0][0], file = path.join(top, name);
  copyFileSync(path.join(FX, 'demo.jsonl'), file);
  assert.equal(units(readTranscript(file).prefix), units(cliPrefix(skeleton(file))), `${JSON.stringify(name)}: readTranscript`);
});
