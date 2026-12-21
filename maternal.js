// Reads the maternal EPDs from the angus.org page text in code.
//
// MkH and MkD (herds and daughters behind the Milk EPD) are blank on animals without
// daughters in production. The page text just skips the blank, so counting columns puts
// Teat under MkH, UDDR under Teat, and so on. Every real EPD here is a value, an accuracy
// and a percentile, and MkH/MkD aren't, so matching on that keeps the traits lined up.

const HEADINGS = [
  'Maternal',
  'HP', 'Acc', 'Daus', 'CEM', 'Acc', 'Daus', 'Milk', 'Acc', 'MkH', 'MkD',
  'Teat', 'Acc', 'Prog', 'UDDR', 'Acc', 'Prog',
].join('\n') + '\n';
const TRAITS = ['HP', 'CEM', 'Milk', 'Teat', 'UDDR'];
const EPD = /^([+-]?\d*\.?\d+)\n\d?\.\d+\n(\d+)%$/gm; // value, accuracy, percentile

// Returns { HP, HP_pct, CEM, ... }, or null if the page isn't laid out as expected
function parseMaternal(pageText) {
  const text = String(pageText || '');
  const headingsAt = text.indexOf(HEADINGS);
  if (headingsAt === -1) return null;
  const start = headingsAt + HEADINGS.length;
  const end = text.indexOf('\nFL\n', start);
  if (end === -1) return null;

  const section = text.slice(start, end);
  const found = [...section.matchAll(EPD)];
  if (found.length !== TRAITS.length) return null; // a trait has no EPD: don't guess which

  const epds = {};
  TRAITS.forEach((trait, i) => {
    epds[trait] = parseFloat(found[i][1]);
    epds[`${trait}_pct`] = parseInt(found[i][2], 10);
  });

  // MkH is the first of two counts between Milk and Teat
  const milkEnd = found[2].index + found[2][0].length;
  const counts = section.slice(milkEnd, found[3].index).trim().split('\n').filter(Boolean);
  epds.MKH = counts.length === 2 ? parseInt(counts[0], 10) : null;
  epds.MKH_pct = null; // it's a count, so it has no percentile
  return epds;
}

// Puts the page's own numbers in place of Claude's. If the page can't be read, blanks the
// three traits Claude is known to mix up: no number is better than a wrong one.
function correctMaternal(epds, pageText) {
  const maternal = parseMaternal(pageText);
  Object.assign(epds, maternal || {
    MKH: null, MKH_pct: null, Teat: null, Teat_pct: null, UDDR: null, UDDR_pct: null,
  });
  return maternal !== null;
}

module.exports = { parseMaternal, correctMaternal };
