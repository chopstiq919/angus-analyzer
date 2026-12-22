// Genetic condition check: compares the cow's and bull's own test codes.
//
// AAA codes are two characters for the condition plus one for the status:
//   AMF = free, AMC = carrier (one copy), AMA = affected (two copies)
// All of these are recessive, so a calf is only affected if BOTH parents pass a copy.

const DEFECTS = {
  AM: 'arthrogryposis multiplex',
  NH: 'neuropathic hydrocephalus',
  CA: 'contractural arachnodactyly',
  DD: 'developmental duplication',
  D2: 'dwarfism',
  M1: 'myostatin mutation',
  OH: 'oculocutaneous hypopigmentation',
  OS: 'osteopetrosis',
};

// Returns the animal's own codes, e.g. { AM: 'F', DD: 'C' }.
// The pedigree lower on the page has brackets too ("[RDF]" under a grandsire), so
// only read what comes before "Sire:".
function parseCodes(pageText) {
  const sireAt = String(pageText || '').search(/^Sire:/m);
  if (sireAt === -1) return {};
  const codes = {};
  for (const [, list] of pageText.slice(0, sireAt).matchAll(/\[([^\]]+)\]/g)) {
    for (const code of list.split('-')) {
      const match = code.trim().match(/^([A-Z][A-Z0-9])([FCA])$/);
      if (match) codes[match[1]] = match[2];
    }
  }
  return codes;
}

const hasCopy = (status) => status === 'C' || status === 'A';

// Returns { disqualified: [reasons], flags: [warnings] }
function checkGenetics(cowText, bullText) {
  const cow = parseCodes(cowText);
  const bull = parseCodes(bullText);
  const disqualified = [];
  const flags = [];
  const untested = [];

  for (const [code, name] of Object.entries(DEFECTS)) {
    const c = cow[code];
    const b = bull[code];

    if (hasCopy(c) && hasCopy(b)) {
      const odds = c === 'C' && b === 'C' ? 'about 1 in 4 calves' : 'at least half of the calves';
      disqualified.push(`Cow and bull both carry ${code} (${name}). Expect ${odds} to be affected.`);
    } else if (hasCopy(c) || hasCopy(b)) {
      const carrier = hasCopy(c) ? 'Cow' : 'Bull';
      const other = hasCopy(c) ? 'bull' : 'cow';
      const otherIsFree = (hasCopy(c) ? b : c) === 'F';
      flags.push(otherIsFree
        ? `⚠️ ${code}: ${carrier.toLowerCase()} is a carrier (${name}). No affected calves, but some will be carriers`
        : `⚠️ ${code}: ${carrier.toLowerCase()} is a carrier (${name}) and the ${other} has no ${code} result listed. Test the ${other} before making this mating`);
    } else if (!c && !b) {
      untested.push(code);
    }
    // If either one is tested free, no calf can be affected: nothing to say.
  }

  if (untested.length > 0) {
    flags.push(`⚠️ No ${untested.join(', ')} result listed for the cow or the bull. Not listed does not mean free`);
  }

  // Red is a color, not a defect, so it never disqualifies
  if (hasCopy(cow.RD) && hasCopy(bull.RD)) {
    flags.push(cow.RD === 'C' && bull.RD === 'C'
      ? '⚠️ RD: cow and bull both carry red. Expect about 1 in 4 calves to be red'
      : '⚠️ RD: cow and bull both carry red. Expect at least half of the calves to be red');
  }

  return { disqualified, flags };
}

module.exports = { parseCodes, checkGenetics };
