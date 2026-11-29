# Changelog

## 0.1.4 (2026-11-29)

One change to the engine that the LTMS Reader extension for VS Code shares (`src/engine.mjs`): how a search folds
identical copies of a transcript and counts the turns still to come, with the two places of the terminal's Search view
that take what it gives (`src/app.mjs`, the row of more turns; `src/views.mjs`, the page's count of turns), and its
tests. Besides it: a comment of `src/helper.mjs` made true, a test of the address prefix more, and one assertion
message, in two tests, in plain words. Every figure here was measured at this release's code unless it names another
commit (0.1.3's code is 895b381's). For a host that reads the engine's search result: `coverage` is ltms's own coverage
line, now for every matching turn; `shown` (the turns this page holds) and `more` are new: `more` is null when no turn
is left, and otherwise gives where the next page starts (`skip`), how many turns it holds (`turns`) and how many turns
are left without the repeats (`left`); a pager reads `more`.

- **Identical copies across the pages of a search.** A page of a search is the turns from `skip`, at most `max`, of
  ltms's order (the newest file first, each file's turns together), so that a page boundary can fall between a
  transcript's turns and those of its identical copy (the same name and the same bytes in one project, as in a mirror of
  pinned sessions kept inside it). The engine asked ltms for the page alone, and folded a copy into the copy shown only
  when each of the copy's turns on the page was one the copy shown had on the same page. Where a page boundary fell
  between a transcript's turns and its copy's, the copy's turns on the page were the transcript's turns of a page
  before: the copy was kept, and marked as one whose turns ltms read differently (the extension writes "it changed
  during the search"), though the two files held the same bytes, and the terminal listed its turns again. On a page that
  held the copy alone, nothing was compared, so a copy that had changed was not marked there. And the row of more turns
  took ltms's count of the turns after the page, a copy's among them, and the next page began right after the page: at
  0.1.3's code, a transcript of 55 matching turns and its copy, in pages of 50, gave "the next 50 of 60 more matching
  turns" after the first page, where 5 were to come, and the second page kept the copy's 45 turns, marked. Now the
  engine asks ltms for every matching turn (`--max 0`) and keeps, as it reads them, the page's turns and, for each file
  with a hit, where its turns begin in ltms's order, how many they are and a digest of them (each turn's id, channel and
  records, in order); the page is cut there: the very lines `ltms search --skip --max` prints, its files numbered as
  ltms numbers them. A copy whose turns are the ones ltms read in the copy Claude Code keeps, as many and with the same
  digest, is that transcript again: its turns are shown where they first come in ltms's order, and folded wherever they
  come again, but on a page that holds only turns that came before it (below). A copy whose turns are not is kept,
  marked, on any page, one without the copy shown too. On a page, the copy Claude Code keeps is the one shown where it
  holds the same turns as the copy in which they first come, as before; where the page splits the two, the turns are
  shown under the copy in which they first come, marked as a copy; a page that holds only turns that came before it
  keeps the copy first by place, as before, marked as a copy unless it is the one Claude Code keeps. The row of more
  turns counts only the turns to come that are not repeated ones, and the next page starts at the first of them, so that
  it never leads to a page of repeats alone, and following it shows each turn once, also where another file comes
  between a transcript's copies in ltms's order (a transcript as recent as theirs whose path sorts between them, or a
  copy that ltms read differently): the same project now gives "the next 5 of 5 more matching turns", and a second page
  of the transcript's last 5, the copy's 45 folded, with no row of more turns. For a host, the engine's search result
  (`searchFor`) has two fields more: `shown`, the turns on the page, and `more`, `{ skip, turns, left }` (the next
  page's start, its turns, and all the turns to come) or `null`; its `coverage` is now ltms's line for every matching
  turn, so that its `shown` and `left` are not the page's. A search of one file (the reader given a `.jsonl`) has no
  copies, and is as before. ltms now prints every matching turn: on its own synthetic transcripts, 228 to 299 bytes a
  turn on average for three words, the longest 924; and it holds the lines it prints until it has them all, so that a
  search of very many matching turns takes more of ltms's memory than one page did: on synthetic transcripts holding
  100,000 matching turns, its peak resident memory was 408,144 kB with `--max 0` and 374,728 kB with `--max 100` (ltms
  0.3.1's own search, one run of each).
- **The comment above each parse's reading (`src/helper.mjs`).** It said that a host reading a turn in pages sees the
  file change between two; it now says that the host sees a change of the file's size, mtime or inode, and not one that
  keeps all three, as 0.1.3's notes say: the reading is the same three, and while the parse made before the change is
  kept (the cache keys it by them), that parse answers. No code changed.
- Tests: 466 → 476, run on 2026-11-29 at this release's code (Node 26.13.1: 476 passing; Node 24.18.0, on a second
  machine: 476 passing; Node 24.22.3, 22.23.3 and 20.20.2 in docker: 468 passing, 0 failing, 8 skipped, as their images
  have no GNU FriBidi, no python3, which the five tests of FriBidi's library run, and no Electron; each line the same
  under `NODE_OPTIONS=--max-old-space-size=100` and `=500`, but Node 20.20.2 under `=100`, where the process of the
  record view's tests was ended by SIGABRT in some runs, Node's heap running out in its test of a record nested 990
  deep, the tests before it passing: in 0 of 5 runs of the whole suite and 7 of 20 runs of that file alone; 0.1.3's
  Tests line has one earlier set of such runs, 0.1.2's one and 0.1.1's three). Ten are new: seven for identical copies
  across the pages of a search and for a search of one file (`test/search-copies.test.mjs`), two for ltms's lines as the
  engine reads them (`test/engine.test.mjs`), and one for the address prefix of a name holding combining marks
  (`test/address-prefix.test.mjs`). Six of the seven fail on 0.1.3's code (895b381, with the new files), each on its
  defect: the copy split from its transcript by a page boundary marked as read differently; the row of more turns giving
  7 where 2 are to come; the copy changed between two pages, on a page without the copy shown, not marked, in each of
  the four ways it is changed, each also alone (a turn more, a turn no longer matching, as many matching turns with one
  in another record, and as many in the same records with one of another channel, its prompt sent by the SDK); over
  every page of a small project (9 matching turns, 5 distinct; a copy listed after its transcript, one before it), the
  row of more turns at the first page (8 where 4 are to come); following the pager where another file comes between a
  transcript's copies in ltms's order (a transcript as recent as theirs whose path sorts between them, or a copy that
  ltms reads with a turn more), the copy's turns shown again (8 turns where 5 are distinct, in pages of 1; the second
  project also alone); and, where the copy Claude Code keeps is read with no matching turn, its two copies folded into
  one, not marked. The seventh, the search of one file, passes on 0.1.3's code and on this release's: its row of more
  turns is ltms's own count. Each test over a project first checks its fixture's order in ltms's own listing of every
  matching turn; the figures of the test over every page and of the one that follows the pager across a file between
  copies are computed from that listing, and those of the search of one file from ltms's own count for each page, not by
  the engine; the other tests' figures are written out from their fixtures. The first test also reads the Search view's
  second line on its first two pages ("turns 1 to 3 of 10", then "turns 4 to 6 of 10"). The two of
  `test/engine.test.mjs` pass on 0.1.3's code and on this release's: among ltms's lines, an empty one is none, one that
  is not JSON refuses the search, and a file outside the root or in no project is left out, the log saying so; and a
  line that is JSON but not an object refuses the search, in time. The prefix test passes on 0.1.3's code and on this
  release's, the rule giving each mark its own character, and fails on copies of the code that normalise the name first:
  with NFC (a letter and its mark joined into one character) it alone of the file's 12 tests, with NFD (a letter parted
  from its mark) it and two more. The change was also checked on 23 copies of this release's code changed on purpose (21
  in `src/engine.mjs`, one each in `src/app.mjs` and `src/views.mjs`), the five files of the search's tests (69 tests)
  run on each after they ran with no failure on the unchanged copy: a copy taken for its transcript again by the count
  of its turns alone (1 test fails), or by a digest of their ids alone (1), both by the change to as many matching turns
  with one in another record, or by a digest without their channels (1, by the change of channel); the turns taken to
  first come in the copy Claude Code keeps (1); the copies compared with the first of them present, the copy Claude Code
  keeps or not (1); the turns to come counted with the repeated ones (3); the next page started right after the page
  (2); the copy Claude Code keeps not shown where it holds the same turns as the copy in which they first come (1); the
  copy first by place kept wherever the copy in which the turns first come is not on the page (2), or on every page that
  holds a repeated turn (2); no page taken for one of repeats alone, so that such a page shows no turn (5); the page's
  files keeping ltms's numbers for every turn (2), or given another file's prefix and last time (1); the page one turn
  late (15); an empty line among ltms's lines taken for one that is not JSON (1); a line that is not JSON let through
  (1); a file outside the root kept (1); an error of the line filter thrown in the stream's handler (1), or caught, the
  run not refused with it (1); the hash the filter digests with not imported (18); the row of more turns of a search of
  one file always shown (1); the Search view's count of the page's turns taken from ltms's coverage (1). One such copy
  passes them: the lines after an error of the line filter still read, which changes nothing a caller sees, the run
  refused with that error either way. Of the 466, the two tests of `test/escapes.test.mjs` in which a shell has taken
  the terminal back give their order check's message in plain words now, without the label it began with; no assertion
  changed, and no other test. With ltms 0.3.0 in place of 0.3.1 the whole suite passes, but for the two prefix tests
  that need 0.3.1's `addressPrefix` (the known answers past U+FFFF, and the corpus compared with it), which are skipped,
  saying why: 476 tests, 474 passed, 2 skipped (Node 26.13.1). Not run at this release's code: the runs by which 0.1.1's
  Tests line says what that abort needs, and those in which the record opened under `=114`.

## 0.1.3 (2026-11-29)

Two changes to the view layer that the LTMS Reader extension for VS Code shares (`src/view.mjs`, `src/helper.mjs`,
`src/engine.mjs`), each with its tests. No other file of `src/` or `bin/` changed: the terminal screens' code is as it
was, and of their tests only the two in which a shell has taken the terminal back check one thing more (below). Every
figure here was measured at this release's code unless it names another commit (0.1.2's code is 78e2090's).

- **A turn's items past its first 2,000.** A host of the reading process (the extension) that asked for a turn's items
  got the turn's first 2,000 and how many it holds, and could not ask for the rest: asked again, it got the same 2,000,
  although the comment above `CAPS` said that the rest comes when the reader asks for it. The turn request now takes
  `from`, the item to start at (the first is 0). Its answer is the turn's items from there, at most 2,000, with `from`,
  `more`, how many of the turn's items come after them, and `reading`, the file's size, mtime and inode as the reading
  process read it (`{ size, mtimeMs, ino }`, `ino` a string), so that a host reads a turn to its end by asking from 0,
  then again from `from` plus the number of items it got, until `more` is 0 (asked from past the end: no items, and
  `more` 0), and starts again from 0 where a page's `reading` is not the first page's: the file changed between them,
  the session rewound or gone on, which the totals need not show (a rewind can leave the turn as long as it was).
  `reading` cannot show a change that keeps the file's size, mtime and inode: the reading process keys its parse by
  those three, as 0.1.2's did, and answers from the parse it holds (a file rewritten in place as long as before, its
  mtime set back: the old text, with the same `reading`, where a fresh process gives the new text). A `from` that is not
  a safe whole number of 0 or more is refused as a bad request that names the value given, as JSON writes the value read
  (`1e400`, read as Infinity, is named `null`). A request without `from` gets the answer it got before,
  `{ ta, items, total }` with the turn's first 2,000 items: the reading process of 0.1.2 and of this release, asked the
  same 157 requests without it (the session and every turn of each of ltms's 52 synthetic transcripts and of one turn of
  4,007 tool calls), gave the same answers byte for byte (773,573 bytes), where the same comparison found 104 answers
  differing in a copy changed on purpose to read a missing `from` as 0. `turnItems` (`src/view.mjs`) takes the start the
  same way (without one, `{ items, total }` as before), and so does the engine's `turn(project, file, ta, from)`.
  `turnItems` now keeps, for each parse, the uncut session view of the name it was last asked of, so that the pages of a
  turn after the first, asked of the same parse under the same name, no longer build the uncut view of the whole
  transcript again: on a turn of 4,100 calls, read through the reading process after one request without `from`, each
  page took 0.7 to 6.6 ms, where it took 17.4 to 40.9 ms (at d2093d9, before the view was kept), and no view was built
  for the pages, where one was built for each; the view goes with its parse (there, 1.7 MiB of heap beside the parse's
  8.8 MiB). The terminal reader is not affected: its screens build their views uncut and show every item of a turn.
- **The address prefix of a name with a character outside the Basic Multilingual Plane.** ltms 0.3.1, which the
  dependency range `^0.3.0` installs, makes a transcript's address prefix from its file name's first 8 characters
  counted in code points (for an agent's, `agent-` and the 8 after it), and exports that rule as `addressPrefix`; this
  package took 8 UTF-16 code units, ltms 0.3.0's rule. The two differed exactly for a name with a character past U+FFFF
  among its first 8 (after `agent-`, for an agent's) that is longer than 8 UTF-16 units there; a name of 8 units or
  fewer there is whole under both rules, so that one of an emoji and `.jsonl`, or of `agent-` and those, kept its
  prefix. Where they differed, the reader's turn ids and addresses held the first 8 units there: 4 to 7 whole characters
  where ltms's have 8 (7 where one such character is among the first 8, 4 where seven or eight are), and, where such a
  character began at the 8th unit, its first unit alone after them (a name of `abcdefg` and an emoji gave `abcdefg` and
  a lone surrogate). Over 54,764 generated names, checked against ltms 0.3.1's own `addressPrefix`, the rules differ on
  exactly those; on the 42,219 of them a file can have (no lone surrogate), the old prefix held 4 to 7 whole characters
  so. The failed calls of such a transcript got no error class, which the reader takes from `ltms skeleton` by turn id
  and address (ltms's demo transcript under such a name: 0 of its 5 failed calls at 78e2090; now 5 of 5), and a search
  hit in it did not open its turn: the search's turn id is ltms's, no turn of the reader's had it, and the reader said
  the hit's turn "is not a turn of" the file (the demo transcript under two such names: none of their 4 hits opened at
  78e2090; now all 4 do). The prefix is now the installed ltms's own `addressPrefix` where ltms exports one, and
  otherwise (ltms 0.3.0, which the range still admits) that ltms's own rule, as before: either way, the prefix the
  installed ltms prints, in the terminal's screens, the session and record views, the reading process and the engine's
  lookup by prefix. A name whose first 8 characters (after `agent-`) are all in the Basic Multilingual Plane, as a
  session's id and an agent's are, keeps its prefix unit for unit. Measured against ltms's own `skeleton`, on a
  transcript copied under each of 12 names, 7 of them with a character past U+FFFF among their first 8: with ltms 0.3.1,
  the prefix, the turn ids and the turns' addresses agree for all 12 (with 0.1.2's code, for 5); with ltms 0.3.0 (its
  tarball from the registry, in place of 0.3.1), for all 12, as with 0.1.2's code. In the lists, whose columns of
  addresses are at most 26 columns wide, as before (`src/views.mjs`), such a prefix now takes more columns, and can be
  cut with …: a turn id of `agent-` and 8 emoji takes 27 (in 0.1.2, its prefix holding 4 of them, 19), as one of
  `agent-` and 8 CJK characters already did; the last line shows the selected row's address whole (both measured at 200
  x 60). Not changed: an address is typed (`:`) and looked up only with a prefix of ASCII letters, digits, `.`, `_` and
  `-`, so a transcript whose prefix holds any other character, one past U+FFFF or a letter outside ASCII, is not opened
  by its address, as before (`abcdefg` and an emoji, then `:L2`, is not an address there).
- Tests: 446 → 466, run on 2026-11-28 at this release's code (Node 26.13.1: 466 passing; Node 24.18.0, on a second
  machine: 466 passing; Node 24.22.3, 22.23.3 and 20.20.2 in docker: 458 passing, 0 failing, 8 skipped, as their images
  have no GNU FriBidi, no python3, which the five tests of FriBidi's library run, and no Electron; each line the same
  under `NODE_OPTIONS=--max-old-space-size=100` and `=500`, but Node 20.20.2 under `=100`, where the process of the
  record view's tests was ended by SIGABRT in some runs, Node's heap running out in its test of a record nested 990
  deep, the tests before it passing: in 3 of 5 runs of the whole suite and 5 of 20 runs of that file alone; 0.1.2's
  Tests line has one earlier set of such runs and 0.1.1's three). Twenty are new: nine for the turn's start
  (`test/turn-items.test.mjs`) and eleven for the prefix (`test/address-prefix.test.mjs`). Of the 446, the two of
  `test/escapes.test.mjs` in which the command's process is gone and a shell has taken the terminal back now also check
  that the leave sequence comes before SIGKILL, and before Node's own exit, as the test of the terminal still this
  process group's checks it; no other changed. Sixteen of the new ones fail on 0.1.2's code (78e2090, with the two new
  test files), each on the defect it is for: asked from 2,000, `turnItems`, the reading process and the engine each gave
  the turn's first 2,000 items again, a `from` of -1 was answered, an answer from a start said no reading, and each page
  built the uncut view again; the prefix of a name of `abcdefg` and an emoji was 8 UTF-16 units, the emoji's first
  alone, and neither the session view's prefix, a record's view's address, the terminal's prefix nor the session's title
  was the one `ltms skeleton` prints. The other four pass on 0.1.2's code and on this release's: the long turn as built,
  `turnItems` and the turn request without a start, and the plain names' prefixes, none of which changed. With ltms
  0.3.0 in place of 0.3.1 the whole suite passes, but for the two prefix tests that need 0.3.1's `addressPrefix` (the
  known answers past U+FFFF, and the corpus compared with it), which are skipped, saying why: 466 tests, 464 passed, 2
  skipped (Node 24.18.0). Each change was also checked on copies of this release's code changed on purpose, the whole
  suite run on each (Node 24.18.0, ltms 0.3.1) after it ran with no failure on the unchanged copy: the items taken from
  the turn's start whatever `from` says (4 tests fail), `more` counted without `from` (4), a negative `from` let through
  (1), the engine leaving `from` out (1); `reading` left out (2), given without `from` too (2), its size wrong, its
  mtime left out or its inode a number (1 each), another parse's (1), never recorded (2); the uncut view kept whatever
  the name (1), never kept (1), one for every parse alike (2), kept for a transcript given as text, which cannot key it
  (1), kept cut (8); the installed ltms's rule not taken, in two ways (10 each); 0.3.0's rule at a record's view's
  address (3), and at the session's title (1); and, where a shell has taken the terminal back, SIGKILL or Node's exit
  before the leave sequence (1 each). One such copy passes the whole suite: 0.3.0's rule with an agent's id cut at 7,
  which is not reached with ltms 0.3.1 installed; with ltms 0.3.0 in its place, the suite finds it (11 tests fail), and
  so does the comparison with `ltms skeleton` above, on the 4 agents' names of the 12; with ltms 0.3.0, the suite also
  finds 0.3.0's rule cut at 9 units (149 tests fail). Not run at this release's code: the runs by which 0.1.1's Tests
  line says what that abort needs, and those in which the record opened under `=114`.

## 0.1.2 (2026-11-28)

Comments, documents and two tests: no code changed. Every `.mjs` file of `src/` and `bin/` holds 0.1.1's code, token for
token (the first entry), so what 0.1.1's notes say was measured at its code holds at this release's, and so do its Known
limits.

- **The shipped comments in plain words.** The comments of `src/` named findings and decided items by labels from the
  project's own work, which a reader of the package cannot resolve (66 places, 32 labels), a reviewer by a letter
  (twice) and the second machine of the tests by its name in the maintainer's setup (once); and one label of a review
  round, its two words on two lines, had stayed after 0.1.1's own pass took the session and round labels out of the
  comments. Each is now the plain words of what it pointed to, or is gone where the comment already says it: 70 places
  in 13 files, nothing but comments. Kept, as they are no labels: V8, the JavaScript engine; V3, in the Unicode
  License's title; and the rules of UAX #9 and UAX #14 (W1 to W7, N0 to N2, LB9 and the rest). A comment of
  `src/view.mjs` named a transcript of the maintainer's by its id and lines, which a reader cannot look up either: it
  now says what was measured there. And the comments of `src/main.mjs` now also say what the code does when the
  command's process is gone and the screen's raw modes or the terminal's owner were not read. That no code changed was
  checked by two tokenizers, each over every `.mjs` file of `src/` and `bin/` at 0.1.1 and here, comments left out, file
  by file: acorn 8.19.0, the copy Node 26.13.1 ships, each token's type and value (53,510 tokens each side; 0 of 19
  files differ), and TypeScript 5.7.2's parser, every token of each file's syntax tree, its kind and its text (52,198
  tokens each side, 0 parse errors; 0 of 19 files differ). Each found, in its file alone, a number, a string, a
  semicolon, a regular expression, a template's text and a trailing comma changed on purpose in a copy of 0.1.1, and
  found nothing where a comment was changed. Neither sees where a line break falls between two tokens, which automatic
  semicolon insertion reads and a block comment's lines can move: acorn's tokens, each with whether a line break comes
  before it, give 0 of 19 files differing too (2,936 tokens after a line break each side), and found a `return /*` and
  `*/ out;` put on two lines on purpose, which both tokenizers pass. Three of the files are among those the VS Code
  extension takes from this package (`src/engine.mjs`, `src/helper.mjs`, `src/view.mjs`), their comments only.
- Tests: 444 → 446, run on 2026-11-27 at this release's code (Node 26.13.1: 446 passing; Node 24.18.0, on a second
  machine: 446 passing; Node 24.22.3, 22.23.3 and 20.20.2 in docker: 438 passing, 0 failing, 8 skipped, as their images
  have no GNU FriBidi, no python3, which the five tests of FriBidi's library run, and no Electron; each line the same
  under `NODE_OPTIONS=--max-old-space-size=100` and `=500`, but Node 20.20.2 under `=100`, where the process of the
  record view's tests was ended by SIGABRT in some runs, Node's heap running out in its test of a record nested 990
  deep, the tests before it passing: in 0 of 5 runs of the whole suite and 8 of 20 runs of that file alone; 0.1.1's
  Tests line has three earlier sets of such runs). Two are new, in `test/escapes.test.mjs`, the code they run unchanged,
  both of the screen's process when the command's process is gone. Where the terminal is read to be another process
  group's and the screen's raw modes could not be read when it opened, it writes the leave sequence, then ends by Node's
  own exit, 129, not by SIGKILL; where which process group has the terminal cannot be read, it writes the leave sequence
  and sets raw mode off, then ends by SIGKILL, not by that exit, whether the raw modes were read when the screen opened
  or not (the job-control shell's Known limit, below). The tests' stand-in for the process returns from its exit and its
  kill, and logs each in one order with what is written and each raw mode set, so that what comes before the end is
  checked; the test of the terminal still this process group's checks that order too. Each new test was shown to fail on
  copies of the code changed on purpose: the first with the case of the raw modes not read taken out, and with Node's
  exit called before the leave sequence; the second with a terminal whose process group cannot be read taken for another
  group's, with SIGKILL sent before the leave sequence, and with every case of the raw modes not read sent to Node's
  exit. Not run at this release's code: the runs by which 0.1.1's Tests line says what that abort needs, and those in
  which the record opened under `=114`.
- **Clarifications of 0.1.1's notes.** Its section below is as it was released. Where one of its sentences can be read
  otherwise than it means, the sentence, and what it means:
  - The bullet on `--help`, the keys screen and the refusal, "and that, for a line that begins with a right-to-left
    letter, this was measured only with Hebrew letters without points, in no line wider than 0.1.0's": "this" is what
    `--help` says before it, that a terminal that lays text out itself with a left-to-right base for each line keeps the
    reader's order; "in no line wider than 0.1.0's" is said of `--help`'s own lines (116 columns, 0.1.0's widest, which
    a test pins).
  - The Tests line, "Each of these but that test was found by changing the reader or the tests on purpose": "these" are
    the tests of the sentence before it (the LRM, LRO and PDF taken from the tests' own constants; where the LRM and LRO
    go in a styled segment and past U+FFFF; the check that they sit where a grapheme cluster ends; "that test", the path
    rule's) and the rows the walk requires; not the whole list of new tests: `--help`'s widths and the keys screen's
    sentence came with the check of 0.1.1's claims (the bullet before it).
  - The Tests line, "its abort needs the file's test of a right-to-left paragraph of 200,000 paths to have run before
    it": in the runs made, it came only where that test had run before it (0 of 70 runs without it, and 0 of 80 in an
    independent re-check's runs at 0.1.1's code, under the same conditions); "needs" is read from that, not measured.
    And "what of that test's run it needs was not measured": it was looked for and not found: 0 of 30 runs with three
    other paragraphs laid out between the two tests, 5 of 20 with a test there that lays nothing out. With that test
    right before it: 10 of 40, and 8 of 20 in the re-check's runs. And "a fresh process a run": each run in a new
    process of its own.
  - The Tests line, "in 2 of 5 runs of the whole suite and 9 of 20 runs of that file alone, in a second set of runs 3 of
    5 and 6 of 20, and in a third, at this release's code, 2 of 5 and 5 of 20": the first set was run for 0.1.1's
    release and the second by an independent re-check, both on 2026-11-22 at the code of 345fb01, which is 0.1.1's but
    for `--help`'s parenthetical (rewritten in 035be49, with its test) and comments; the third, run for 0.1.1's release,
    at 3f8de47, 0.1.1's code.
  - The transcript's Known limit, "and one over 480 MB at all": one over 480 MB is refused at every memory setting.
  - The screen's process's Known limit, "learns of it by an IPC channel between the two, which closes, restores the
    terminal and ends": the channel closes; the screen's process then restores the terminal and ends.
  - The job-control shell's Known limit, "it puts back the modes it started with only where they are still the screen's
    raw ones, as under a shell that sets none": where they are still the screen's raw ones, and also where the raw ones
    could not be read when the screen opened (`stty -g` failed or took more than 2 s), whatever the modes are then, a
    shell's own too; in both cases only where the terminal is read to be another process group's (in `/proc/self/stat`,
    on Linux), and by Node's own exit, 129. Where which process group has it cannot be read (another system, no
    terminal), the screen's process writes the leave sequence and sets the modes back itself, as where the terminal is
    still its own, and ends by SIGKILL; where a shell has in fact taken the terminal back, the kernel refuses it those
    modes, its process group then a background one, orphaned, so that the shell's modes stay, and under a shell that
    sets none the screen's raw ones (reasoned from the code, not run). Read in `src/main.mjs`; each case is run by one
    of the two new tests (the Tests line above), neither in a terminal.
  - The narrow screen's Known limit, "at 30 columns, 38 and 31": at 30 columns the line that says the sessions are being
    read is 38 columns wide and the search line 31; the line with a transcript's name (30 columns, the one measured)
    fits.
  - The end of the Known limits, "each measured again at this release's code or traced to the run that measured it": or
    read in the code, or reasoned; each entry says which (that both processes killed at once leave nothing to restore
    the terminal is reasoned, not run; the kept list of sessions is read in `src/engine.mjs` and `src/app.mjs`).
  - The README: its sentences of the same wording say what they mean (the narrow screen, the three sets of runs, the
    job-control shell), and its note on what the tests do with `NODE_OPTIONS` is said plainly.
- **Said by the README since 0.1.0, and not as a change before:** the reader's Unicode Bidirectional Algorithm
  (`src/bidi.mjs`) is checked against Unicode's conformance test, `BidiCharacterTest.txt` 17.0.0, in every case without
  an explicit formatting character (the reader shows such a character as an escape and never applies it): the test
  leaves out the 102 cases with one and asserts that count, as it did at 0.1.0 (read in `test/bidi.test.mjs`, at 0.1.0
  and here); at this release's code, 91,707 cases, 91,605 tested, 91,605 passed (on 2026-11-23, on Node 24.18.0 on a
  second machine). Not a limit: a note of since when it holds.

### Known limits

- Run through `npx`, npm writes files of its own: a log of each run under `~/.npm/_logs`, which names the folder or file
  given to the reader, and a compile cache under `$TMPDIR` (npm's own `cli.js` turns Node's compile cache on). npm
  12.2.2 wrote a UUID in a path as `***`, a transcript's name among them. Installed (`npm install -g ltms-reader`, then
  `ltms-reader`), the reader runs without npm, and without them. Found on 2026-11-16 in npm's log of a run through
  `npx`, and the `***` with npm 12.2.2 before 0.1.0's release; the README has said so since 0.1.0, and no entry of this
  file did; not run with a later npm.

0.1.1's Known limits (below) still hold: this release's code is 0.1.1's.

## 0.1.1 (2026-11-22)

- **Right to left on Konsole.** A line laid out by the reader that holds right-to-left text is now written with a
  left-to-right mark (U+200E, LRM) between its first grapheme cluster that takes a column and the LRO: that cluster,
  LRM, LRO, the rest, PDF. Konsole, at its default bidi settings, lays each line out with a left-to-right base, and drew
  a first cluster that is right to left, which stands outside the override, at the line's other end: 0.1.0's first Known
  limit, measured on 2026-11-20 in Konsole 26.08.3 (Liberation Mono 11) with 0.1.0 itself, whose record row of the
  prompt `שלום עולם ומלואו` showed its vav at the row's right end (in windows of 379 x 78, by 0.1.0's own frames, where
  their launch had asked for 80 x 24), and with the same bytes on a page, read from its pixels (a capture the size of
  the 210 x 59 windows the fix was run in that night): the vav at column 15 of 16, and a final nun at column 13 of 14 in
  a twin row. With the mark, the same page kept both at column 0. In the tests, GNU FriBidi 1.0.18 with a
  left-to-right base (`fribidi --ltr`), standing for such a terminal, keeps the reader's order on such rows, a pointed
  first cluster and an Arabic one among them; on 0.1.0's rows it moves a first cluster that is right to left to the
  row's other end. Measured again on 2026-11-21 with the reader itself, 0.1.1 against 0.1.0, on two transcripts, one of
  the prompt above and one of its twin, `שלום עולם ואבן`, each run with the same keys (Enter, Enter, q): the two
  versions' outputs differ only by the marks, each right before an LRO. Konsole 26.08.3 (its default bidi settings) drew
  the first letter at column 0, where 0.1.0's was at the row's right end, and so it did on 2026-11-22 with tmux 3.6
  inside it (tmux's status line off: the same pixels as without tmux); Alacritty 0.17.0 drew the same
  pixels for both; tmux 3.6, and the xterm.js of VS Code 1.146.0 and 1.147.0 (run in a headless browser, not in VS Code;
  with xterm.js's own Unicode 6 widths and with Unicode 11's), hold the mark in the first letter's cell; in all four the
  mark took no column. The first letters measured were two Hebrew letters without points, a vav and a final nun: a
  pointed first cluster or an Arabic one, and Konsole's other bidi settings, were not measured on a terminal. Konsole's
  own library names the setting ("force LTR line direction"; unchecked, a line takes its base from its first strong
  character), and with it unchecked the ICU that Konsole lays lines out with, and GNU FriBidi, lay 0.1.1's row out as
  they do 0.1.0's, a first cluster that is right to left at the line's other end (predicted, not run on Konsole).
- **Corrections to 0.1.0's notes.** Its entry below is as it was released; where it said more than holds (found
  2026-11-21 and 22), what it said, what holds, and where that was measured or read:
  - The terminals: "measured on Alacritty, Konsole, tmux and VS Code's terminal"; it was Alacritty 0.17.0, Konsole
    26.08.3, tmux 3.6 and the xterm.js of VS Code 1.146.0's terminal, run in a headless browser (2026-11-16, below).
  - The base: "a terminal that lays text out itself keeps that order"; one that lays each line out with a left-to-right
    base (Konsole, at its default settings) does, but for a first cluster that is right to left, its first Known limit
    (Konsole, above).
  - A path: "a path or a URL laid out as one left-to-right unit"; one that begins a line or follows a space, an opening
    bracket or quote, `=` or a hyphen, up to the next space; not right after Markdown's opening backtick or `**`, nor
    right after a colon or a comma (one that follows a space inside backticks or bold is one: a Known limit below); a
    path with a space is two (read in `pathUnits`, `src/text.mjs`, and run on it, 2026-11-22).
  - A paste: "text, never keys, but for a Ctrl-C character in it, which quits"; not right after an ESC, read with it as
    one key, and what follows an ESC [201~ in it acts as keys (2026-11-22, below).
  - Mode `terminal`: "an RLM at the end of each right-to-left paragraph"; at the end of each line of a right-to-left
    paragraph, before the whitespace that ends it (read in `displayOrder`, `src/text.mjs`, and its bytes, 2026-11-22).
  - The docker skips: "as their images have no GNU FriBidi and no Electron"; and no python3, which the five tests of
    FriBidi's library run (the three images' contents, read on 2026-11-22).
  - The first Known limit: "Konsole itself was not run (the README's Right to left says so too)"; that README is
    0.1.0's; Konsole has been run since (above).
- **Measured on terminals**, none of it a change of the code (each where it was run; none was run in VS Code's own
  window, and no terminal but those named was run):
  - On 2026-11-16, for 0.1.0, on Alacritty 0.17.0, Konsole 26.08.3, tmux 3.6 (in docker) and the xterm.js of VS Code
    1.146.0 (6.1.0-beta.304, in headless Chromium, with its own Unicode 6 widths), the four 0.1.0's notes name: LRO,
    PDF, LRM and RLM after a character took no column in any; at a line's first column an LRO was not applied by
    Konsole, dropped by tmux and given a column of its own by xterm.js; Konsole applied an override from a line's second
    column on; xterm.js gave an isolate a column anywhere; Alacritty and xterm.js drew text in the order it was written
    (for xterm.js's DOM renderer, see below).
  - xterm.js gives a zero-width control that follows an escape sequence a cell of its own, which moves what follows it
    one column: the PDF, an LRM, an LRO, an isolate; right after a character an LRM, an LRO or a PDF takes none
    (2026-11-22: xterm.js 6.1.0-beta.304, VS Code 1.146.0's, and beta.337, 1.147.0's, in headless Chromium 158, with
    xterm.js's own Unicode 6 widths and with Unicode 11's; `@xterm/headless` 6.1.0-beta.335, 1.147.0's, in Node). The
    reader writes its LRM and LRO right after a character, inside the style of a first cluster that ends a styled
    segment (a test pins it now); its PDF follows the ESC [0m of a row whose last segment is styled, and takes a cell
    after the row's text, so that no text moves, or, on the selected row, as wide as the screen, is written past the
    last column. tmux 3.6 (in docker) gave none of the three a column after an escape sequence; Konsole and Alacritty
    were not run so.
  - An isolate (LRI, RLI, FSI, PDI), which the reader does not write, takes no column after a character with Unicode
    11's widths, VS Code's default (`terminal.integrated.unicodeVersion`, read in 1.147.0's code), and one at a row's
    first column or after an escape sequence; with xterm.js's own Unicode 6 widths, one anywhere, as on 2026-11-16
    (2026-11-22, the same builds).
  - xterm.js's DOM renderer puts a run of cells of one style whose glyphs need the same spacing into one span, which the
    browser lays out itself, by UAX #9, a span a paragraph (read in its code, beta.304 and beta.337); its WebGL renderer
    draws each cell where it was written. VS Code 1.147.0 loads the WebGL renderer at its default
    (`terminal.integrated.gpuAcceleration` "auto"), and the DOM renderer with it "off" or where WebGL fails to load
    (read in its code). Measured on 2026-11-22 in headless Chromium 158, beta.304 and beta.337 alike, on the record rows
    of the 2026-11-21 measurement (the prompt above and its twin, 0.1.0's bytes and 0.1.1's), in the DOM renderer: with
    the font `monospace` (its Hebrew from a proportional font), a span for each letter, both versions in order; with
    Liberation Mono or Courier New (the Hebrew in the same font), one span for the row: 0.1.0 drew 14 of 14 and 12 of 12
    letters elsewhere, its first letter at the row's other end, and 0.1.1 drew both rows in order; with Noto Sans Mono
    and the Hebrew from Courier New, a span for each word: 0.1.0 drew 14 of 14 and 12 of 12 elsewhere, 0.1.1 8 of 14 and
    8 of 12, its words after the first reversed in place (a Known limit below). The WebGL renderer (beta.304) drew both
    versions' rows alike, each letter in the cell it was written to, with all four.
  - tmux 3.6 keeps a mark in the cell of the character before it, and redraws that cell to the terminal outside it: the
    record row, 0.1.0's and 0.1.1's, through tmux into xterm.js beta.337 came out cell for cell as without tmux, live
    and replayed, with Unicode 6's widths and 11's (2026-11-21, headless Chromium); with Konsole 26.08.3 outside, the
    same pixels as without tmux (above).
  - At the screen's edge, wrapping off (`@xterm/headless` 6.1.0-beta.335 in Node, Unicode 6 and 11, the reader's own
    bytes at 20 x 7, 2026-11-22): a cluster drawn wider than the reader counts it (an Indic conjunct, a family of emoji
    joined by ZWJ) moves the rest of its row right, and a row that then reaches past the edge stops there, each
    character past it written over the last column, which holds the last one written; so too the line that says what is
    being read, wider than a narrow screen; the row after it is whole (as a control, without ESC [?7l the rows wrap and
    the screen scrolls). On the other terminals: reasoned, not measured.
  - On leaving, nothing of the reader stays on the screen: a run's `script` log replayed into the same `@xterm/headless`
    showed its text on the alternate screen before the leave sequence and none on the normal screen after it
    (2026-11-22). Its frames go to the terminal that is its stdout, and a program that records that terminal records
    them: under util-linux `script` its log held them (2026-11-22, Node 24.18.0), and so did tmux's `pipe-pane`
    (2026-11-21); with stdout another terminal, the terminal of the keys got none of them.
  - A paste, in 0.1.1's code (2026-11-22, the keys through readline's decoding into the reader on Node 26.13.1, 24.18.0,
    22.23.3 and 20.20.2, and end to end in a pseudo-terminal on Node 26.13.1): a Ctrl-C in it quits (130), in a line
    being typed and outside one, but not right after an ESC, which is read with it as one key (in a line: the rest of
    the paste was typed); an ESC [201~ in it ends the paste there, what follows it acting as keys; a CR LF pasted into a
    line becomes two spaces, the line not run. What reaches the reader is the terminal's to say, by their sources (read,
    not run): Alacritty 0.17.0 takes ESC and Ctrl-C out of a bracketed paste; Konsole 26.08.3 asks before it pastes a
    control character, Ctrl-C among them (its first button pastes without them), and takes ESC out of a bracketed
    paste; the xterm.js of VS Code 1.147.0 (6.1.0-beta.337) writes ESC as U+241B (␛) and passes Ctrl-C.
  - Modelled, not run on such a terminal (xterm.js beta.304 with one of the three given a column, 2026-11-22): a
    terminal that gives an LRM or an LRO a column shifts the row by it from its second cluster on; one that gives a PDF
    a column shifts nothing, the column falling after the row's end, and on a row as wide as the screen in the place of
    its last character. And mode `terminal` on Konsole: after a Hebrew letter, the RLM at a right-to-left line's end
    puts the paragraph's end punctuation where it belongs, its brackets not mirrored (measured on 2026-11-16); after a
    left-to-right word or a path it would not, by a model of Konsole's layout (ICU 78, which it links, with a
    left-to-right base, and GNU FriBidi `--ltr`) that gives 10 of 10 lines measured on Konsole as they were drawn
    (2026-11-22).
- What `--help`, the keys screen and the refusal said more than holds, as a check of each of 0.1.1's claims against its
  code and its measurements found it (2026-11-21 and 22), is narrowed, and so is the README: `--help` says the first
  grapheme cluster, the left-to-right base, the xterm.js of VS Code's terminal, the RLM of mode `terminal`, and that,
  for a line that begins with a right-to-left letter, this was measured only with Hebrew letters without points, in no
  line wider than 0.1.0's; the keys screen and the refusal say where a transcript's text goes.
- Tests: 435 → 444 (Node 26.13.1: 444 passing; Node 24.18.0, on a second machine: 444 passing; Node 24.22.3, 22.23.3 and
  20.20.2 in docker: 436 passing, 0 failing, 8 skipped, as their images have no GNU FriBidi, no python3, which the five
  tests of FriBidi's library run, and no Electron; each line the same under `NODE_OPTIONS=--max-old-space-size=100` and
  `=500`, but Node 20.20.2 under `=100`, where the process of the record view's tests was ended by SIGABRT in some runs,
  Node's heap running out in its test of a record nested 990 deep, the tests before it passing: on 2026-11-22, in 2 of 5
  runs of the whole suite and 9 of 20 runs of that file alone, in a second set of runs 3 of 5 and 6 of 20, and in a
  third, at this release's code, 2 of 5 and 5 of 20. That test gives the record rule a memory limit of 256 MB in a
  process whose old space is 100 MB, and its abort needs the file's test of a right-to-left paragraph of 200,000 paths
  to have run before it in the same process: in docker node:20-slim under `=100`, a fresh process a run, it came in 0 of
  70 runs without that test (the record's test alone, after each of the other five tests before it, after all five), in
  10 of 40 with that test right before it and in 2 of 10 in the file's order; what of that test's run it needs was not
  measured. With the rule reading the process's own limit, the record is refused under `=100`, and under `=114`, the
  least at which the rule shows it, it opened in 10 of 10 runs after the same test. The new ones: the FriBidi test
  above; a transcript's own LRM in rows the reader lays out, in a
  frame's bytes and end to end in a pseudo-terminal, and the tests' own readers of a row (the one that takes the
  reader's LRM, LRO and PDF out of a row, the one that reads a pseudo-terminal's screen, and the one that writes what a
  terminal does not show as `<U+XXXX>`) on known answers (a check of 0.1.1's claims found no test holding such a row, so
  that the tests could find the reader's LRM by its character, and the reader could drop a transcript's, and every test
  passed); a walk of every row of the Hebrew fixture's views, and of a transcript whose lines begin with a letter and
  its mark, a test of its own, each row's text against that of `displayOrder` (`src/text.mjs`), which requires rows that
  begin with a Latin letter and its mark and rows that begin with a Hebrew one; `--help`'s widths; the keys screen's
  sentence on where the text goes; a step of the pseudo-terminal's tests whose text comes only in a wrong form fails
  once the terminal has gone quiet, no longer after its wait. The tests of where the reader writes its LRM, LRO and PDF
  take the three from the tests' own constants, not from the module under test (one of them passed with an RLM where the
  LRM goes); one of them pins where the LRM and LRO go when the first cluster that takes a column ends a styled segment
  (inside its style) and when it is past U+FFFF (an emoji, and one with a skin-tone modifier: after the whole cluster),
  and the tests' reader that takes them out of a row checks that they sit where a grapheme cluster of the row's text
  ends; a test of the path rule pins what a path in Markdown's backticks or bold gives (a Known limit below). Each of
  these but that test was found by changing the reader or the tests on purpose and running every test: with the LRM and
  LRO written after the escape sequences, every test passed; inside the first cluster, only the rows of the test of
  their place failed; between an emoji's two UTF-16 units, every test passed; and the walk passed with its right-to-left
  line taken out. The path test's case was found by running the path rule on such paths; then two changes of that rule,
  a closing backtick or asterisk trimmed off a path and a backtick or asterisk before a path taken as its start, each of
  which every test had passed, failed it.

### Known limits

- In xterm.js's DOM renderer (in VS Code 1.147.0's terminal, where WebGL fails to load or with
  `terminal.integrated.gpuAcceleration` "off"), with the Hebrew drawn from a second monospace font, a row's
  right-to-left words after its first come out reversed in place: the renderer puts each word into a span of its own,
  the browser lays each span out by itself, and the override, in the first span, reaches none of the others. Measured on
  2026-11-22 in headless Chromium 158 with xterm.js 6.1.0-beta.304 and beta.337 (VS Code 1.146.0's and 1.147.0's), the
  font Noto Sans Mono with the Hebrew from Courier New: 0.1.1's record row of `שלום עולם ומלואו` drew 8 of its 14
  letters elsewhere, and its twin 8 of 12 (0.1.0's rows: 14 of 14 and 12 of 12). With one monospace font for both
  scripts, or the Hebrew from a proportional font, and in the WebGL renderer, 0.1.1's rows were drawn in order. Not run
  in VS Code's own window.
- A path or a URL in Markdown's markers (backticks, bold, italics) is no unit where it comes right after an opening
  backtick, `**` or `*`. One right after an opening `_` or `__` is one, the markers in it (`_/home/x_`), laid out in a
  right-to-left line as written, where that marker begins the line or follows a space, an opening bracket or quote, `=`
  or a hyphen; inside bold (`**_/home/x_**`, `**__/home/x__**`) it is no unit. One that follows a space inside any of
  them is one, up to the next space, the closing marker with it when the marker follows the path directly (with a word
  between them, the path alone), so that in a right-to-left line that marker is laid out with the path, on its right
  (`ראה **קובץ /home/x** שם` is laid out, from the left: `שם`, then `/home/x**`, then `קובץ`, then `**`, then `ראה`; so
  with `*`, `_` and `__`). Right after an opening backtick, `**` or `*` the path is laid out as UAX #9 has it, its first
  slash at its right end: in a right-to-left line, `/home/user/x.txt` in backticks reads `home/user/x.txt/`, and so in
  `**`, in `*` and in italics inside bold. Read in `pathUnits` (`src/text.mjs`), and run on it and on the reader's
  layout at this release's code (Node 24.18.0, 2026-11-22: backticks and bold, then italics, then italics inside bold).
- A transcript is read into memory whole, in the reader's own process: one over a tenth of Node's memory limit is
  refused with its size (rounded up) and that limit (rounded down), so that the two differ, and the
  `NODE_OPTIONS=--max-old-space-size=...` that would let it be read, and one over 480 MB at all, by JavaScript's limit
  on a string's length (read in `src/reading.mjs`). That tenth is the rule ltms's commands follow, and the reader runs
  them without its own `NODE_OPTIONS` or flags, so that the lists and the reader agree on which files can be read while
  Node's memory limit is the same for both. Node's memory limit is the old space's where `--max-old-space-size` or
  `--max-old-space-size-percentage` sets it (in `NODE_OPTIONS` or on node's command line), else the heap's: a
  transcript's parse is kept in the old space, and the heap's limit holds beside it a reserve for new objects that the
  old space does not size (for Node 20 and 24 the same under docker's limits of 3 and 6 GB, and for Node 24 on machines
  of 16 and 25 GB): under `--max-old-space-size=16`, a heap limit of 64 MB on Node 20.20.2 and 22.23.3, 208 MB on
  24.22.3 and 112 MB on 26.13.1 (measured on 2026-11-17, and again on 2026-11-22: Node 20, 22 and 24 in docker with 3
  GB, Node 26 in a scope of 3 GB). By the heap's limit, under that old space, Node 24.22.3 took in a transcript of 12 MB
  and ran out of memory (2026-11-17, with the rule set to read the heap's limit).
- A record is shown when its view (up to 16 times the record's size) fits beside the transcript's parse (up to 8 times
  the file's) in nine tenths of Node's memory limit, and so does what writing the JSON its view writes takes, 1.5 times
  that JSON, with 12 MB beside it, the reader's own (read in `src/reading.mjs`). That JSON is measured by walking the
  record, before any of it is written; it is indented once more at each level a value is nested in, so that a record
  nested deep writes JSON hundreds of times its size: a list nested 990 deep of 400,000 ones, on a line of 0.8 MB,
  399,389,570 bytes (381 MB; a test asserts it, run on every Node line on 2026-11-22). The 1.5 and the 12 MB were
  measured against the old space on 2026-11-17, with the size rules set aside, on Node 20.20.2, 22.23.3, 24.22.3 and
  26.13.1 (130 records): the reader alone needed 7 to 9 MB, and writing a list nested deep up to 1.04 times its JSON on
  Node 22, 24 and 26 and up to 1.41 times on Node 20; the code that sizes and writes the record view (`src/view.mjs`,
  `src/app.mjs`, `src/views.mjs`, `src/reading.mjs`) has not changed since, but for a refusal's wording. A record that
  does not fit is refused before it is drawn, with its size and the `NODE_OPTIONS` that would show it; its lines are
  laid out a page at a time.
- The screen runs in a process of its own, which the command waits for. When that process ends without restoring the
  terminal (Node's memory running out aborts it), the command restores it, then prints what Node said and what happened.
  An error in the command's own process (a module loaded through `NODE_OPTIONS` or `--import` that throws, say) ends the
  screen by its own way out (SIGTERM; if it has not ended within 2 s, SIGKILL, and the command restores the terminal),
  is printed after the restore, and the command exits with 1. When the command's own process is killed (SIGKILL), the
  screen's process learns of it by an IPC channel between the two, which closes, restores the terminal and ends (read in
  `src/guard.mjs`; run in a pseudo-terminal: the next entry). When both are killed at once (a whole cgroup, as
  systemd-oomd does), nothing is left to restore the terminal (reasoned, not run).
- Under an interactive shell with job control, that shell takes the terminal back as soon as the command's process is
  killed, racing the screen's process, which then writes the leave sequence and leaves the terminal's modes to the shell
  (it puts back the modes it started with only where they are still the screen's raw ones, as under a shell that sets
  none). Measured on 2026-11-16 in a pseudo-terminal of 80 x 24, the shell at its prompt, the reader started from it,
  SIGKILL to the command's process once its frame was up, 10 runs each of bash 5.3.20, zsh 5.9.2 (`-f`, and `-f` with
  `ttyctl -f` typed first), fish 4.9.3 and a stand-in for a job-control shell that sets no modes: the modes 1.5 s after
  were the shell's own, as at its prompt, 10 of 10 for bash, zsh with `ttyctl -f`, fish and the stand-in; a line typed
  then came back once, 10 of 10, for bash, both zsh and the stand-in. Bash, both zsh and the stand-in wrote their prompt
  before the leave sequence, 10 of 10 each (fish 0 of 10), on the alternate screen, where it is not seen (bash 4.0 to
  4.9 ms after the kill, zsh 4.1 to 9.2, zsh with `ttyctl -f` 3.9 to 5.1, the stand-in 3.7 to 5.1): the shell waits at
  it, and the next line given to it brings a prompt back. Zsh without `ttyctl -f` took the modes the killed command left
  as its own (10 of 10: its iflag and lflag not those at its prompt), so that the commands it ran next had the
  keyboard's signals (Ctrl-C) and flow control off, `-isig -ixon`, 10 of 10; with `ttyctl -f` (in `.zshrc`) they had
  them on, 10 of 10. The code that leaves the screen and restores the terminal has not changed since.
- A list of sessions waits for `ltms index` to read every transcript of the project, and a search for `ltms search`; the
  screen says what is being read and for how long (`ltms index` took 39 s for a project folder of 385 sessions on one
  machine, by the README of ltms 0.3.1, the dependency). A list that took 3 s or more is kept: opened again after its
  files changed, it is shown as it was read, and says when that was and how many files changed since; `r` reads it
  again, as it reads Projects again, and so does `ltms-reader` started again (read in `src/engine.mjs` and
  `src/app.mjs`).
- Some clusters are drawn wider by some terminals than the reader counts them (an Indic conjunct, an emoji sequence a
  terminal does not join): the rest of the row is drawn that much further right, and a row that then reaches past the
  screen's edge stops there, each character past it written over the last column (measured on 2026-11-22 with the
  xterm.js of VS Code 1.147.0, its headless build: at the screen's edge, above; on the other terminals reasoned, not
  measured).
- On a narrow screen some rows are wider than it: the line that says what is being read
  (`reading the sessions with ltms index`, a transcript's name, `searching with ltms search`), which is not cut to the
  screen's width, and the search line where its prompt, which names what is searched, fills the screen (the text typed
  and the cursor go past it). Measured on 2026-11-22 at this release's code, in a pseudo-terminal, Node 26.13.1: at 25
  columns, the line that says what is being read 38 columns wide (the sessions) and 30 (a transcript's name), and the
  search line 26; at 30 columns, 38 and 31. The reader turns wrapping at the last column off, so a terminal stops such a
  row at its edge, the edge's cell holding the last character written to the row (measured with the xterm.js of VS Code
  1.147.0, its headless build, above; on the other terminals reasoned, not measured).
- A paragraph's levels are resolved once, when a line of it is first drawn, and kept for the last two drawn of 4,096
  UTF-16 code units or more (a character past U+FFFF counts two), so that the first frame drawn of a long paragraph
  costs more than the frames after it. Measured on 2026-11-22 at this release's code, one process a run, on Node
  26.13.1: for a record of one paragraph of 4,000,000 characters (`אבג ` 1,000,000 times), the first frame of a page in
  its middle took 157 to 190 ms (6 runs, at 200 x 60 and 80 x 24), and the 20 frames after it a median of 11.6 to 12.0
  ms at 200 x 60 and 6.9 to 7.0 at 80 x 24; its levels alone 141 to 149 ms (3 runs), and 144 to 148 on Node 20.20.2 (2
  runs). A line finds the paths in it by a binary search of its paragraph's: in a right-to-left paragraph of 200,000
  paths (3,200,004 characters), the first frame took 160 to 173 ms at 80 x 24 (3 runs), and a page at its start, its
  middle and its end 1.5 to 2.3 ms at 80 x 24 and 4.6 to 7.6 at 200 x 60.
- On Node 20, a long line of text that is not ASCII is laid out about three times slower than on Node 26: Node 20's
  grapheme segmenter is slower, and walked over one long string it costs more at each cluster the longer the string is
  (on 2026-11-22, Node 20.20.2: 4.7 to 4.9 us a cluster at 10,000 units and 118 to 121 at 80,000 for Hebrew, mixed or
  CJK text, 4.3 and 28 for ASCII; Node 26.13.1: 0.08 to 0.3 us at every length; one run each), so the reader walks a
  long line 256 units at a time. Measured at this release's code on the record of 4,000,000 characters above, at 80
  columns: its lines counted in 3.6 to 3.9 s on Node 20.20.2 (2 runs, in docker), against 1.15 to 1.23 s on Node 26.13.1
  (3 runs); a record of the same size in ASCII (`abc ` 1,000,000 times) in 15 to 16 ms on Node 20.20.2 and 16 to 20 on
  Node 26.13.1 (2 runs each).

Of 0.1.0's Known limits (below), the first, a first cluster that is right to left moved to the line's other end by a
terminal that lays each line out with a left-to-right base, no longer holds at Konsole's default bidi settings, where it
was measured with two Hebrew letters without points, nor under GNU FriBidi `--ltr`; with Konsole's "force LTR line
direction" unchecked, where a line takes its base from its first strong character, such a cluster is predicted to be
drawn at the line's other end still (the first bullet above). The others still hold; in the one of a letter followed by
WJ and a mark, 0.1.1 writes U+05DD, U+200E, U+202D, U+2060, U+05B7, the rest, U+202C. The last of them, which leaves
the rest to the README's Limits, is now carried by this release's Known limits above, each measured again at this
release's code or traced to the run that measured it.

## 0.1.0 (2026-11-18)

The first version: a full-screen terminal reader of Claude Code transcripts, on ltms 0.3 (`long-term-memory-structure`
`^0.3.0`, its one runtime dependency).

- Three ways in: no argument (the projects under `$CLAUDE_CONFIG_DIR/projects`, else `~/.claude/projects`), a folder of
  project folders (a project's own folder opens as that project), one `.jsonl` transcript. When stdin or stdout is not a
  terminal it reads nothing, exits 2, and names `ltms` as the command for lines. What it refuses before the screen
  opens (a path, `CLAUDE_CONFIG_DIR`, an option) is written with its control characters shown, as on the screen.
- The views: Projects; Sessions (`ltms index`); a session (its turns and compactions); a turn (its prompt, replies, tool
  calls with their error classes from `ltms skeleton`, results, notes); a record (its text a page at a time, or its JSON
  on `j`); Search (`ltms search`, with what was searched and what was not, on one line that a narrow screen cuts); Open
  (`:` and an address, as ltms prints it). Every row but Search's lines of coverage and of more turns starts with its
  address (cut with … on a screen narrower than it); the selected row's is on the last line.
- The keys: ↑ ↓ PgUp PgDn Home End move, Enter or → opens, Esc or ← goes back, `/` searches, `:` opens an address,
  `r` reads Projects or a project's Sessions again (the selection kept on its row), `j` shows a record's JSON, `?` the
  keys, `q` or Ctrl-C quits.
- The screen, with no library: raw mode, keypress events, the alternate screen, the cursor hidden, wrapping at the last
  column off, bracketed paste on (a paste is text, never keys, but for a Ctrl-C character in it, which quits); each
  frame drawn whole, each row erased first, again on a resize; from 20 x 5, the status line (the selected row's address,
  then `? keys` and `q quits` as far as they fit) or a message in its place always the last line drawn; under it, the
  size it needs, wrapped over the lines there are. The terminal is restored on every way out: `q` (exit 0), Ctrl-C and
  SIGINT (130), SIGHUP (129), SIGTERM (143), an uncaught error (1, printed after the restore by its kind and its place,
  not its message). `NO_COLOR` honoured.
- Text: every C0 and C1 control character and DEL shown as a visible escape (ESC as `␛`, the rest as `\xNN`), so a
  transcript's escape sequences (OSC 52 among them) never reach the terminal as such; and what reorders or hides text
  (bidirectional embeddings, overrides and isolates, the byte order mark, the line and paragraph separators, tag
  characters) as `\uXXXX` (past U+FFFF, as the tag characters are, `\u{XXXXX}`), while LRM, RLM and ALM are written as
  they are. Width by grapheme cluster, wide characters and emoji two columns, from a table generated from Unicode's
  `EastAsianWidth.txt` 17.0.0 (its sha256 in the table); lines cut by columns, never inside a cluster, a space where a
  line breaks staying at the end of the line before (UAX #14), so that no line but a paragraph's first begins with one,
  nor, where UAX #14 gives no break before one, with a no-break space or a non-breaking hyphen (the figure space among
  them, and after a Hebrew letter's hyphen-minus, what UAX #14's LB9 folds into the letter or the hyphen passed over,
  LRM, RLM, ALM and ZWNJ among it: LB21a), but where moving the character before it would leave a line empty or the next
  too wide, as in a run of them longer than the line; a message's space at a break hangs, and a message ends with its
  last word. Right to left, one layout for every terminal (measured on Alacritty, Konsole, tmux and VS Code's terminal):
  the reader lays out each line itself, by the Unicode Bidirectional Algorithm (UAX #9, written here from Unicode
  17.0.0's data, generated and pinned as the width table is; a letter's marks kept after it, a mark after a soft hyphen,
  ZWSP or WJ too; a path or a URL laid out as one left-to-right unit; a paragraph wrapped into lines, a record's text
  line or a message, resolved once and each line reordered from its levels, whole, its spaces at either end too), and
  writes a line that holds right-to-left text inside a left-to-right override (LRO after its first grapheme cluster that
  takes a column, never at the line's first column; PDF at its end), so that a terminal that lays text out itself keeps
  that order; `LTMS_READER_BIDI=terminal` writes the text as stored instead, with an RLM at the end of each
  right-to-left paragraph.
- A transcript is read in the reader's own process; one over a tenth of Node's memory limit (its heap's, or the old
  space's where `--max-old-space-size` or `--max-old-space-size-percentage` sets one) is refused with its size and the
  `NODE_OPTIONS` that would let it be read, in the command `npx ltms-reader` with the path given (so too when it was
  started as `ltms-reader`). A record is refused the same way when its view would not fit beside the transcript in
  Node's memory, by its size and by the JSON its view would write (measured by walking the record, before any is
  written: a record nested deep writes JSON hundreds of times its size), and its lines are laid out a page at a time.
  The screen runs in a process of its own: when it ends without restoring the terminal (Node's memory ran out), the
  command restores it, and exits with 128 and the signal's number; an error in the command's own process ends the screen
  by its own way out first, and is printed after the restore (exit 1); when the command's own process is killed, the
  screen's process learns of it, restores the terminal and ends.
- The view layer (`src/view.mjs`, `layout.mjs`, `engine.mjs`, `lines.mjs`, `helper.mjs`) moved here from the LTMS
  Reader extension, with its tests; the extension takes it from this package. Since the move, a prompt whose channel is
  an empty word reads `none`, as `ltms skeleton` prints it (the view layer gave an empty string; found by running the
  views over the core's own test transcripts, `test/fixtures/review/pb-labels.jsonl`); and a turn of more line numbers
  than a call takes arguments (about 31,000 tool calls in one turn, on Node 26) no longer stops its session's view with
  a RangeError; and a text the view layer clips (a prompt, an input, a result, a reply) is cut where a grapheme cluster
  begins, never between a letter and its marks, and its row ends with … when the clip cut its first line.
- Tests: 435 (Node 26.13.1: 435 passing; Node 24.22.3, 22.23.3 and 20.20.2 in docker: 428 passing, 0 failing,
  7 skipped, as their images have no GNU FriBidi and no Electron).

### Known limits

Each was run on 2026-11-17 with a synthetic input, on this release's code before its last fix (of the refusals before
the screen opens, which touches none of them). Most need characters a transcript seldom holds, records nested hundreds
deep, or an old space set small (`--max-old-space-size`, in `NODE_OPTIONS` or on node's command line); the first does
not.

- A line whose first cluster that takes a column is right to left keeps that cluster outside the left-to-right
  override, and a terminal that lays each line out with a left-to-right base would move that cluster to the line's
  other end: the record row of the prompt `שלום עולם ומלואו` is written ו, LRO, the rest, PDF (read back from a
  pseudo-terminal, Node 26.13.1, 80 x 24), and GNU FriBidi 1.0.18 with a left-to-right base (`fribidi --ltr`),
  standing for such a terminal, puts the ו at the right end. Konsole itself was not run (the README's Right to left
  says so too).
- A no-break space that does not fit after a hyphen of UAX #14's class HH (U+2010, U+2013, U+058A, U+05BE) or a
  character of class BA that is not a space (U+0F0B, U+1361, U+2027) takes that character with it to the next line,
  where UAX #14 (LB12a) breaks before the no-break space: 'ab', U+2013, U+00A0, 'x' at 3 columns is cut into 'ab' and
  U+2013 U+00A0 'x', where ICU 78.3's line breaker (Unicode 17.0) breaks at 0, 3 and 5; so for each of the seven, in a
  record's text and in a message (Node 26.13.1).
- After ZWSP or WJ before a no-break space, the line is cut before the ZWSP or WJ: 'אב-', U+200B, U+00A0, 'x' at 3
  columns is cut into 'אב-' and U+200B U+00A0 'x', where ICU 78.3 breaks only after the ZWSP (0, 4, 6); with U+2060,
  around which ICU gives no break (0, 6), the next line begins with the WJ and the no-break space; so too after a Latin
  letter's hyphen and after a space (Node 26.13.1).
- After a space of class BA that hangs at a break (U+3000), what UAX #14's LB9 folds into that space (ALM, LRM, RLM)
  begins the next line, before a no-break space: 'ab', U+3000, U+061C, U+00A0, 'x' at 3 columns is cut into 'ab' and
  U+061C U+00A0 'x', where ICU 78.3 breaks after the U+061C (0, 4, 6); with ZWNJ, which joins the space's grapheme
  cluster, the next line begins with the U+3000 itself (Node 26.13.1).
- Of UAX #14's class GL (41 code points in ICU 78.3) the reader keeps four with the character before them (U+00A0,
  U+2007, U+202F, U+2011); the class's Tibetan marks that take a column (U+0F08, U+0F0C, U+0F12, U+0FD9, U+0FDA) begin a
  line where UAX #14 gives no break: 'abc', U+0F08, 'def' at 3 columns is cut into 'abc', U+0F08 'de' and 'f', where
  ICU 78.3 gives no break in it (Node 26.13.1).
- In a line whose first cluster that takes a column is a letter followed by WJ and a mark, which the reader keeps with
  the letter, the LRO is written between the letter and the WJ: 'שלום', U+2060, U+05B7 in a cell is written U+05DD,
  U+202D, U+2060, U+05B7, the rest, U+202C (Node 26.13.1). Whether a terminal then draws the mark on the letter's cell
  was not measured.
- Under an old space set by `NODE_OPTIONS` or a flag, the Sessions list (`ltms index`, which the reader runs without
  its `NODE_OPTIONS`) lists transcripts the reader then refuses: with `NODE_OPTIONS=--max-old-space-size=16` on Node
  26.13.1, a project's transcript of 4,001,388 bytes was listed and, opened, refused ("it is 4 MB, and this process
  reads a transcript of up to 1 MB"); on Node 24.22.3 under `--max-old-space-size=16` the list read one of 10,001,388
  bytes, which `ltms index` under that flag does not survive.
- A transcript whose parse takes more than the 8 times its size the size rules allow for can be admitted and run Node's
  memory out, and so can a record of it that the record rule shows: under `--max-old-space-size=64`, where the
  transcript rule admits up to 6,710,886 bytes, a tool result of empty objects (3 bytes an object) of 1,000,000 objects
  (3,001,951 bytes) ended the screen's process by SIGABRT as the transcript was read, and one of 700,000 (2,101,951
  bytes) when its record was opened, on Node 26.13.1, 24.22.3 and 20.20.2 (400,000 objects: shown).
- A record of tabs that the record rule shows can run Node's memory out when it is opened: under
  `--max-old-space-size=64`, a tool result of 1,100,000 tabs (a line of 2,200,433 bytes) ended the screen's process by
  SIGABRT when its record was opened, on Node 26.13.1, 24.22.3 and 20.20.2 (600,000 tabs: shown); run as the command in
  a pseudo-terminal on Node 26, it restored the terminal, said Node's heap ran out, named
  `NODE_OPTIONS=--max-old-space-size=512`, and exited 134.
- The record rule is one rule for every Node line, writing a record's JSON taken to need 1.5 times its size (Node 20's
  measure), so that on Node 22 to 26 a record nested deep is refused at old spaces where it would open: a list nested
  200 deep of 1,000,000 ones (a file of 2,002,359 bytes, 613,124,378 bytes of JSON) is refused at `--max-old-space-size`
  600 to 1004 (as tried) and shown at 1005, and with the size rules set aside it opened as JSON at 640 on Node 26.13.1
  (at 600 Node's heap ran out).
- On Node 20 the old space a deep record's JSON view needs is not the same from run to run: with the size rules set
  aside, a list nested 600 deep of 60,000 four-letter Hebrew strings (663,159 bytes, 220,943,956 bytes of JSON) opened
  at `--max-old-space-size=240` once and ran out at 240 once, ran out at 242 (twice), 246 and 252, and opened at 300
  (Node 20.20.2). The record rule refuses it at 240 to 360 and shows it at 400, where it opened on Node 20.
- ltms's own commands (`long-term-memory-structure` 0.3.1, the dependency) read a file of up to a tenth of Node's heap
  limit, not of the old space set: `ltms index` under `--max-old-space-size=16` on Node 24.22.3 read a 4 MB transcript,
  ended by SIGABRT on 10 and 18 MB ones ("Reached heap limit"), and skipped one of 22 MB. The reader's own lists, under
  the same flag, read the 10 MB one.
- `src/helper.mjs`, the reading process the LTMS Reader extension takes from this package, reads a transcript of up to a
  tenth of Node's heap limit, not of the old space set: under `--max-old-space-size=16` on Node 24.22.3 it gave its
  limit as 21,810,380 bytes, and a transcript of 10,001,388 bytes ended it by SIGABRT ("Reached heap limit"), where the
  reader refuses it. Not run under the extension's own runtime.
- The rest are in the README's Limits, each run again on this code: the transcript rule (a tenth of Node's memory limit:
  under `--max-old-space-size=16` on Node 26.13.1, transcripts of 2 to 10 MB were refused that opened with the rule set
  aside), the first frame of a long right-to-left paragraph (158 to 188 ms on Node 26.13.1 for one of 200,000 paths),
  and the rows wider than a narrow screen (at 25 columns: the loading line, 38 columns, and the search line, 26).
