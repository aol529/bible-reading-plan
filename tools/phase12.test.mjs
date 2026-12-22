// Phase 12: audio Bible helpers (audio.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../audio.js', import.meta.url), 'utf8') + '\nthis.A=BrpAudio;', ctx);
const A = ctx.A;
// Long verses split under ~220 characters at sentence ends; short ones stay whole.
assert.equal(JSON.stringify(A.pieces('In the beginning God created the heavens and the earth.')), '["In the beginning God created the heavens and the earth."]');
const long = Array(8).fill('And it was so, and God saw that it was good.').join(' ');
const parts = A.pieces(long);
assert.ok(parts.length > 1 && parts.every(p => p.length < 230)); assert.equal(parts.join(' '), long);
// End of chapter: the item before the next heading.
const items = [{head: true}, {ref: 'a'}, {ref: 'b'}, {head: true}, {ref: 'c'}];
assert.equal(A.chapterEnd(items, 0), 2); assert.equal(A.chapterEnd(items, 2), 2); assert.equal(A.chapterEnd(items, 3), 4);
// Resume only in the same passage and in range.
assert.equal(A.startAt({k: 'x', i: 3}, 'x', 5), 3);
assert.equal(A.startAt({k: 'x', i: 3}, 'y', 5), 0);
assert.equal(A.startAt({k: 'x', i: 9}, 'x', 5), 0);
assert.equal(A.startAt(null, 'x', 5), 0);
// Speed and sleep cycles.
assert.equal(A.nextOf(A.RATES, 2), 0.75); assert.equal(A.nextOf(A.RATES, 0.75), 1);
assert.equal(A.nextOf(A.SLEEPS, 60), 'chapter'); assert.equal(A.nextOf(A.SLEEPS, 'chapter'), 0);
assert.equal(A.sleepLabel(15, 1000 + 14.5 * 60000, 1000), '☾ 15 min');
assert.equal(A.sleepLabel('chapter', 0, 0), '☾ End of chapter');
assert.equal(A.sleepLabel(0, 0, 0), '☾ Sleep');
console.log('phase12 ok');
