const test = require('node:test');
const assert = require('node:assert');
const { parseMaternal, correctMaternal } = require('../maternal');

const HEAD = 'Maternal\nHP\nAcc\nDaus\nCEM\nAcc\nDaus\nMilk\nAcc\nMkH\nMkD\nTeat\nAcc\nProg\nUDDR\nAcc\nProg\n';
const TAIL = '\nFL\nAcc\nDaus\nMW\nAcc\nProg\nMH\nAcc\nProg\n$EN\n+1.07\n.38\n50%\n';
// Copied from angus.org, 12/21/2026
const ST_INDY = HEAD + '+15.3\n.13\n10%\n+6\n.23\n75%\n+21\n.25\n85%\n+.59\n.26\n45%\n+.70\n.25\n15%' + TAIL;
const COW_6056 = HEAD + '+18.0\n.17\n1%\n+11\n.28\n25%\n+31\n.30\n20%\n+.81\n.30\n10%\n+.68\n.29\n20%' + TAIL;

test('blank MkH: ST Indy', () => assert.deepStrictEqual(parseMaternal(ST_INDY), {
  HP: 15.3, HP_pct: 10, CEM: 6, CEM_pct: 75, Milk: 21, Milk_pct: 85,
  Teat: 0.59, Teat_pct: 45, UDDR: 0.7, UDDR_pct: 15, MKH: null, MKH_pct: null,
}));
test('blank MkH: cow 21381577', () => assert.deepStrictEqual(parseMaternal(COW_6056), {
  HP: 18, HP_pct: 1, CEM: 11, CEM_pct: 25, Milk: 31, Milk_pct: 20,
  Teat: 0.81, Teat_pct: 10, UDDR: 0.68, UDDR_pct: 20, MKH: null, MKH_pct: null,
}));
test('proven bull with daughter, herd and progeny counts', () => {
  const r = parseMaternal(HEAD + '+15.3\n.63\n10%\n120\n-6\n.73\n75%\n340\n+21\n.85\n85%\n45\n210\n+.59\n.66\n45%\n88\n+.70\n.65\n15%\n90' + TAIL);
  assert.deepStrictEqual([r.HP, r.CEM, r.Milk, r.MKH, r.Teat, r.UDDR], [15.3, -6, 21, 45, 0.59, 0.7]);
});
test('a missing EPD blanks the mixed-up traits instead of guessing', () => {
  const epds = { HP: 15.3, MKH: 0.59, Teat: 0.7, Teat_pct: 15, UDDR: 1.07, UDDR_pct: 50 };
  assert.strictEqual(correctMaternal(epds, ST_INDY.replace('+.59\n.26\n45%\n', '')), false);
  assert.deepStrictEqual([epds.HP, epds.MKH, epds.Teat, epds.Teat_pct, epds.UDDR, epds.UDDR_pct], [15.3, null, null, null, null, null]);
  assert.strictEqual(parseMaternal(''), null);
});
