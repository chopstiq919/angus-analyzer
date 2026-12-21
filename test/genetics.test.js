const test = require('node:test');
const assert = require('node:assert');
const { parseCodes, checkGenetics } = require('../genetics');

// Same layout as the real angus.org text: codes printed twice, then the pedigree
const page = (codes) => 'Reg: AAA +*1\nCow\nShare\nShare\n' +
  (codes ? `[ ${codes} ]\n[ ${codes} ]\n` : '') +
  'Sire:\nSome Bull\nAAA 2\nDam:\nSome Cow\nG A R Momentum\nAAA #*17354145\n[AMC-RDC]\n';
const FREE = 'AMF-CAF-D2F-DDF-M1F-NHF-OHF-OSF-RDF';

test('reads own codes, not an ancestor\'s', () => {
  assert.deepStrictEqual(parseCodes(page('AMF-D2C')), { AM: 'F', D2: 'C' });
  assert.deepStrictEqual(parseCodes(page('')), {});
  assert.deepStrictEqual(parseCodes('[AMC] no pedigree here'), {});
});
test('unknown statuses count as not listed', () => {
  assert.deepStrictEqual(parseCodes(page('AMP-NHFU-CAF')), { CA: 'F' });
});
test('two carriers of the same defect are disqualified', () => {
  const r = checkGenetics(page(FREE.replace('DDF', 'DDC')), page(FREE.replace('DDF', 'DDC')));
  assert.strictEqual(r.disqualified.length, 1);
  assert.match(r.disqualified[0], /DD .*1 in 4/);
  assert.match(checkGenetics(page('DDA'), page('DDC')).disqualified[0], /at least half/);
});
test('carriers of different defects are not disqualified', () => {
  const r = checkGenetics(page(FREE.replace('DDF', 'DDC')), page(FREE.replace('AMF', 'AMC')));
  assert.strictEqual(r.disqualified.length, 0);
  assert.strictEqual(r.flags.length, 2);
});
test('carrier with an untested mate says to test', () => {
  assert.match(checkGenetics(page(FREE.replace('OSF', 'OSC')), page('')).flags[0], /Test the bull/);
});
test('a fully free cow needs no warning about an unlisted bull', () => {
  assert.deepStrictEqual(checkGenetics(page(FREE), page('')), { disqualified: [], flags: [] });
});
test('neither listed gets one grouped warning', () => {
  const r = checkGenetics(page(''), page(''));
  assert.strictEqual(r.flags.length, 1);
  assert.match(r.flags[0], /does not mean free/);
});
test('red is a flag, never a disqualifier', () => {
  const red = page(FREE.replace('RDF', 'RDC'));
  const r = checkGenetics(red, red);
  assert.strictEqual(r.disqualified.length, 0);
  assert.match(r.flags[0], /red/);
});
