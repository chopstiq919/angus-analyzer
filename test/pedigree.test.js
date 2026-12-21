const test = require('node:test');
const assert = require('node:assert');
const { parsePedigree, checkPedigree } = require('../pedigree');

// Builds page text in the angus.org layout from 14 [name, reg] pairs, top to bottom
const page = (list) =>
  `Reg: AAA +*1\nShare\nSire:\n${list[3][0]}\nAAA    +*${list[3][1]}\nDam:\n${list[10][0]}\nAAA *${list[10][1]}\n` +
  'Breeder:\n1281654 - A Ranch\nOwner(s):\n1281654\n' +
  list.map(([name, reg]) => `${name}\nAAA #*${reg}\n[RDF]`).join('\n') + '\n# Pathfinder\n';

const ST_INDY = [
  ['G A R Momentum', 17354145], ['G A R Transcendent', 19570738], ['G A R Prophet 2685', 18333228],
  ['B&B Preeminent', 20500166],
  ['GB Fireball 672', 18690054], ['B&B 0F04 of 6528XFireball', 20041132], ['2 Bar Partner 6528', 18705751],
  ['G A R Prophet K263', 17799492], ['Beal Breakthrough', 19829112], ['H P C A Sure Fire S6', 18424079],
  ['ST Breakthrough 926', 20602532],
  ['Connealy Clarity', 19555171], ['ST Clarity 96474', 20277868], ['OHC Ariel 9017', 19425035],
];
const COW_6056 = [
  ['G A R Prophet K263', 17799492], ['Beal Breakthrough', 19829112], ['H P C A Sure Fire S6', 18424079],
  ['4 Sons Breakaway', 20569806],
  ['Mill Brae Identified 4031', 17928462], ['Mill Brae I Karama 7237', 18923181], ['Mill Brae Stim Karama 3025', 17630354],
  ['A A R Ten X 7008 S A', 15719841], ['Gardens Cache', 17709960], ['Green Garden Rita K078', 16443735],
  ['Green Garden Lady T276', 19123914],
  ['Gardens Prime', 16970667], ['Green Garden Lady Q277', 18025603], ['Green Garden Lady N275', 17528376],
];

// Unrelated animals, with chosen spots replaced. Index = place on the page:
// 0 SSS, 1 SS, 2 SSD, 3 S, 4 SDS, 5 SD, 6 SDD, 7 DSS, 8 DS, 9 DSD, 10 D, 11 DDS, 12 DD, 13 DDD
const animal = (base, swaps = {}) =>
  Array.from({ length: 14 }, (_, i) => swaps[i] ? [`Shared ${swaps[i]}`, swaps[i]] : [`Animal ${base + i}`, base + i]);
const check = (bullSwaps, cowSwaps, bullReg = 11, cowReg = 22) => checkPedigree(
  { regNum: String(bullReg), data: page(animal(1000, bullSwaps)) },
  { regNum: String(cowReg), data: page(animal(2000, cowSwaps)) });

test('real mating: ST Indy x cow 21381577 shares only Beal Breakthrough', () => {
  const r = checkPedigree({ regNum: '21334095', data: page(ST_INDY) }, { regNum: '21381577', data: page(COW_6056) });
  assert.deepStrictEqual(r, {
    pass: true, percent: 3.13,
    shared: ["Beal Breakthrough is the bull's maternal grandsire and the cow's paternal grandsire"],
  });
});
test('unrelated', () => assert.deepStrictEqual(check({}, {}), { pass: true, percent: 0, shared: [] }));

for (const [name, bull, cow, percent, pass] of [
  ['same sire', { 3: 9 }, { 3: 9 }, 12.5, false],
  ['parent and grandparent', { 3: 9 }, { 8: 9 }, 6.25, false],
  ['parent and great-grandparent', { 3: 9 }, { 7: 9 }, 3.13, true],
  ['one shared grandparent', { 1: 9 }, { 8: 9 }, 3.13, true],
  ['two shared grandparents', { 1: 9, 8: 8 }, { 1: 9, 8: 8 }, 6.25, false],
  ['grandparent and great-grandparent', { 1: 9 }, { 7: 9 }, 1.56, true],
  ['two shared great-grandparents', { 0: 9, 7: 8 }, { 0: 9, 7: 8 }, 1.56, true],
  ['both 3.1% matches together', { 1: 9, 10: 8 }, { 1: 9, 13: 8 }, 6.25, false],
  ['one grandparent plus two 1.6% matches', { 1: 9, 8: 8, 12: 7 }, { 1: 9, 7: 8, 11: 7 }, 6.25, false],
  ['linebred: twice on one side', { 1: 9, 7: 9 }, { 1: 9 }, 4.69, true],
]) {
  test(`${name}: ${percent}% ${pass ? 'passes' : 'fails'}`, () => {
    const r = check(bull, cow);
    assert.strictEqual(r.percent, percent);
    assert.strictEqual(r.pass, pass);
  });
}
test('bull is the cow\'s own sire or grandsire', () => {
  assert.strictEqual(check({}, { 3: 11 }).percent, 25);
  assert.strictEqual(check({}, { 1: 11 }).percent, 12.5);
});
test('a missing ancestor anywhere means it refuses to guess', () => {
  for (const [name, reg] of ST_INDY) {
    const full = page(ST_INDY);
    const at = full.lastIndexOf(`${name}\nAAA #*${reg}\n`);
    assert.strictEqual(parsePedigree(full.slice(0, at) + full.slice(at + `${name}\nAAA #*${reg}\n`.length), '1'), null, name);
  }
  assert.strictEqual(parsePedigree('', '1'), null);
});
test('a pedigree printed twice still reads', () => {
  const full = page(ST_INDY);
  const twice = full + full.slice(full.indexOf('G A R Momentum'));
  assert.strictEqual(parsePedigree(twice, '1').DS.name, 'Beal Breakthrough');
});
