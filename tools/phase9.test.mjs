// Phase 9: the stats sums (stats.js summarize). Run: node tools/phase9.test.mjs
import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../stats.js', import.meta.url), 'utf8') + '\nthis.S=BrpStats;', ctx);
const books = ['Genesis', 'Ruth', 'Matthew', 'Jude'], chapters = {Genesis: 2, Ruth: 4, Matthew: 28, Jude: 1};
const units = [
  {key: 'p:1', label: 'Day 1', chapters: [{book: 'Genesis', chapter: 1}, {book: 'Genesis', chapter: 2}]},
  {key: 'p:2', label: 'Day 2', chapters: [{book: 'Ruth', chapter: 1}]},
  {key: 'p:3', label: 'Day 3', chapters: [{book: 'Jude', chapter: 1}]},
  {key: 'p:4', label: 'Day 4', chapters: [{book: 'Ruth', chapter: 2}]},
];
const s = ctx.S.summarize({
  plans: [{id: 'p', name: 'Plan', units}], books, chapters,
  words: {Genesis: [100, 200], Ruth: [50, 60, 70, 80], Jude: [30]},
  // Mon 21, Tue 22 (today) in a row; Sat 19 alone; p:4 undated (1); a future date ignored for days.
  progress: {'p:1': '2026-12-21', 'p:2': '2026-12-22', 'p:3': '2026-12-19', 'p:4': 1},
  time: {'2026-12-22|aa': 300, '2026-12-22|bb': 120, '2026-12-14|aa': 3600, 'junk': 5, '2026-12-21|aa': -4},
  today: '2026-12-22',
});
assert.equal(s.current, 2); assert.equal(s.best, 2); assert.equal(s.readToday, true);
assert.equal(s.readingDays, 3);
assert.equal(s.chapters, 5);               // Gen 1-2, Ruth 1-2, Jude 1
assert.equal(s.books, 2);                  // Genesis and Jude complete, Ruth not
assert.equal(s.words, 100 + 200 + 50 + 60 + 30);
assert.equal([s.ot, s.otTotal, s.nt, s.ntTotal].join(), '4,6,1,29');
assert.equal(s.last28, 3);
assert.equal(s.weeks.length, 8);
assert.equal(JSON.stringify(s.weeks.at(-1)), JSON.stringify({from: '2026-12-21', days: 2}));
assert.equal(JSON.stringify(s.weeks.at(-2)), JSON.stringify({from: '2026-12-14', days: 1}));
assert.equal(s.timeWeek, 420); assert.equal(s.timeTotal, 4020);
assert.equal(JSON.stringify(s.byDay.get('2026-12-21')), JSON.stringify(['Plan · Day 1']));
// Yesterday-only reading keeps the streak alive until today is over.
const y = ctx.S.summarize({plans: [{id: 'p', name: 'Plan', units}], books, chapters, words: {}, progress: {'p:1': '2026-12-20', 'p:2': '2026-12-21'}, today: '2026-12-22'});
assert.equal(y.current, 2); assert.equal(y.readToday, false);
console.log('phase9 ok');
