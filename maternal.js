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

// The second maternal row: FL, MW, MH and $EN. Claude can skip FL, which slides MW under
// FL, MH under MW, and $EN under MH. $EN has no accuracy, so it's matched on its own.
const ROW2_HEADINGS = [
  'FL', 'Acc', 'Daus', 'MW', 'Acc', 'Prog', 'MH', 'Acc', 'Prog', '$EN',
].join('\n') + '\n';
const ROW2_TRAITS = ['FL', 'MW', 'MH'];
const EN = /(?:^|\n)([+-]?\d*\.?\d+)\n(\d+)%\s*$/; // value, percentile, at the end of the row

// Returns { FL, FL_pct, MW, ... }, or null if the page isn't laid out as expected
function parseMaternalRow2(pageText) {
  const text = String(pageText || '');
  const headingsAt = text.indexOf(ROW2_HEADINGS);
  if (headingsAt === -1) return null;
  const start = headingsAt + ROW2_HEADINGS.length;
  const end = text.indexOf('\nClick', start); // "Click to show/hide Management..."
  if (end === -1) return null;

  const section = text.slice(start, end);
  const found = [...section.matchAll(EPD)];
  if (found.length !== ROW2_TRAITS.length) return null; // a trait has no EPD: don't guess which

  const epds = {};
  ROW2_TRAITS.forEach((trait, i) => {
    epds[trait] = parseFloat(found[i][1]);
    epds[`${trait}_pct`] = parseInt(found[i][2], 10);
  });

  const last = found[found.length - 1];
  const en = section.slice(last.index + last[0].length).match(EN);
  epds.EN = en ? parseFloat(en[1]) : null;
  epds.EN_pct = en ? parseInt(en[2], 10) : null;
  return epds;
}

// Puts the page's own numbers in place of Claude's. If a row can't be read, blanks the
// traits Claude is known to mix up in it: no number is better than a wrong one.
function correctMaternal(epds, pageText) {
  const row1 = parseMaternal(pageText);
  const row2 = parseMaternalRow2(pageText);
  Object.assign(epds, row1 || {
    MKH: null, MKH_pct: null, Teat: null, Teat_pct: null, UDDR: null, UDDR_pct: null,
  });
  Object.assign(epds, row2 || {
    FL: null, FL_pct: null, MW: null, MW_pct: null, MH: null, MH_pct: null, EN: null, EN_pct: null,
  });
  return row1 !== null && row2 !== null;
}

module.exports = { parseMaternal, parseMaternalRow2, correctMaternal };
