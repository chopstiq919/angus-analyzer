// Pedigree check: reads the 3-generation pedigree from an angus.org page and adds up
// the inbreeding a planned mating would put in the calf.

// 6.25% = two shared grandparents, or a parent of one that is a grandparent of the other
const MAX_INBREEDING = 0.0625;

// angus.org lists the 14 ancestors top to bottom, so the sire is 4th and the dam 11th.
// Each position is the path back from the animal: S = sire, D = dam, so "DS" is the
// dam's sire (maternal grandsire).
const PAGE_ORDER = [
  'SSS', 'SS', 'SSD', 'S', 'SDS', 'SD', 'SDD',
  'DSS', 'DS', 'DSD', 'D', 'DDS', 'DD', 'DDD',
];

// Returns { position: { reg, name } } including the animal itself at '',
// or null if the page doesn't match the expected layout.
function parsePedigree(pageText, regNum) {
  const text = String(pageText || '');

  // The page header names the sire and dam separately from the pedigree
  const header = text.match(
    /^Sire:\s*\n.*\n\s*AAA\s+[^\w\n]*(\d+)[^]*?^Dam:\s*\n.*\n\s*AAA\s+[^\w\n]*(\d+)/m
  );
  if (!header) return null;
  const [, sire, dam] = header;

  const entries = [...text.slice(header.index + header[0].length)
    .matchAll(/^(.*)\n\s*AAA\s+[^\w\n]*(\d+)/gm)]
    .map(([, name, reg]) => ({ name: name.trim(), reg }));

  // One missing ancestor would shift every animal after it into the wrong spot. So all 14
  // must be there, with the header's sire and dam where they belong. (More than 14 is fine
  // only if the page repeats the same pedigree.)
  const size = PAGE_ORDER.length;
  const linedUp = entries.length >= size && entries.length % size === 0 &&
    entries.every((e, n) => e.reg === entries[n % size].reg) &&
    entries[3].reg === sire && entries[10].reg === dam;
  if (!linedUp) return null;

  const pedigree = { '': { reg: String(regNum), name: '' } };
  PAGE_ORDER.forEach((position, n) => { pedigree[position] = entries[n]; });
  return pedigree;
}

function describePosition(position, animal) {
  if (position === '') return `the ${animal} itself`;
  const isMale = position.endsWith('S');
  if (position.length === 1) return `the ${animal}'s ${isMale ? 'sire' : 'dam'}`;
  if (position.length === 2) {
    return `the ${animal}'s ${position[0] === 'S' ? 'paternal' : 'maternal'} ${isMale ? 'grandsire' : 'granddam'}`;
  }
  return `the ${animal}'s ${isMale ? 'great-grandsire' : 'great-granddam'}`;
}

// Animals between the bull or cow and the ancestor at this position
function animalsBetween(pedigree, position) {
  const regs = [];
  for (let n = 0; n < position.length; n++) regs.push(pedigree[position.slice(0, n)].reg);
  return regs;
}

// Wright's formula. Every way of tracing from the bull to a shared ancestor and back
// down to the cow adds (1/2)^(generations on both sides + 1).
//
// If a bull is shared, his own parents are shared too, but only through him. Those don't
// count again, which is why a trace that meets the same animal on both sides is skipped.
function calculateInbreeding(bullPedigree, cowPedigree) {
  let total = 0;
  const shared = [];
  for (const [bullPos, bullAnimal] of Object.entries(bullPedigree)) {
    for (const [cowPos, cowAnimal] of Object.entries(cowPedigree)) {
      if (bullAnimal.reg !== cowAnimal.reg) continue;
      const cowSide = animalsBetween(cowPedigree, cowPos);
      if (animalsBetween(bullPedigree, bullPos).some(reg => cowSide.includes(reg))) continue;

      const amount = 0.5 ** (bullPos.length + cowPos.length + 1);
      total += amount;
      const name = bullAnimal.name || cowAnimal.name;
      const where = `${describePosition(bullPos, 'bull')} and ${describePosition(cowPos, 'cow')}`;
      shared.push({ amount, text: name ? `${name} is ${where}` : `Same animal: ${where}` });
    }
  }
  shared.sort((a, b) => b.amount - a.amount);
  return { total, shared: shared.map(s => s.text) };
}

// Returns null if either pedigree couldn't be read
function checkPedigree(bull, cow) {
  const bullPedigree = parsePedigree(bull.data, bull.regNum);
  const cowPedigree = parsePedigree(cow.data, cow.regNum);
  if (!bullPedigree || !cowPedigree) return null;
  const { total, shared } = calculateInbreeding(bullPedigree, cowPedigree);
  return {
    pass: total < MAX_INBREEDING,
    percent: Math.round(total * 10000) / 100,
    shared,
  };
}

module.exports = { parsePedigree, calculateInbreeding, checkPedigree };
