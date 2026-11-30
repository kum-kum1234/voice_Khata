const DEVANAGARI_DIGITS = '०१२३४५६७८९';

const WORD_VALUES = {
  zero: 0, ek: 1, do: 2, teen: 3, chaar: 4, paanch: 5, panch: 5,
  chhe: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
  solah: 16, satrah: 17, atharah: 18, unnish: 19, bees: 20,
  tees: 30, chalis: 40, pachas: 50, saath: 60, sattar: 70,
  assi: 80, nabbe: 90,
  शून्य: 0, एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5,
  छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ग्यारह: 11, बारह: 12, तेरह: 13, चौदह: 14, पंद्रह: 15,
  सोलह: 16, सत्रह: 17, अठारह: 18, उन्नीस: 19, बीस: 20,
  तीस: 30, चालीस: 40, पचास: 50, साठ: 60, सत्तर: 70,
  अस्सी: 80, नब्बे: 90,
};

const MULTIPLIERS = {
  sau: 100, सौ: 100,
  hazaar: 1000, hazaaar: 1000, hazar: 1000, हजार: 1000, हज़ार: 1000,
  lakh: 100000, लाख: 100000,
  crore: 10000000, करोड़: 10000000,
};

const FRACTIONS = {
  adha: 0.5, aadha: 0.5, आधा: 0.5,
  dedh: 1.5, डेढ: 1.5, ढेढ: 1.5,
  dhai: 2.5, ढाई: 2.5,
  pauna: 1.25, पौना: 1.25,
  savva: 1.25, सवा: 1.25,
};

export function normalizeDigits(text) {
  return String(text).replace(/[०-९]/g, (digit) => String(DEVANAGARI_DIGITS.indexOf(digit)));
}

function parseNumberAt(tokens, start) {
  const first = tokens[start];
  if (/^\d+(?:\.\d+)?$/.test(first)) {
    return { value: Number(first), end: start + 1 };
  }
  if (Object.hasOwn(FRACTIONS, first)) {
    const multiplier = tokens[start + 1];
    if (multiplier === 'sau' || multiplier === 'सौ') {
      return { value: FRACTIONS[first] * 100, end: start + 2 };
    }
    return { value: FRACTIONS[first], end: start + 1 };
  }

  let current = 0;
  let total = 0;
  let found = false;
  let index = start;

  while (index < tokens.length) {
    const token = tokens[index];
    if (Object.hasOwn(WORD_VALUES, token)) {
      current += WORD_VALUES[token];
      found = true;
      index += 1;
      continue;
    }
    if (Object.hasOwn(MULTIPLIERS, token)) {
      current = (current || 1) * MULTIPLIERS[token];
      total += current;
      current = 0;
      found = true;
      index += 1;
      continue;
    }
    break;
  }

  if (!found) return null;
  return { value: total + current, end: index };
}

export function replaceNumberWords(text) {
  const tokens = String(text).trim().split(/\s+/).filter(Boolean);
  const output = [];

  for (let index = 0; index < tokens.length;) {
    const parsed = parseNumberAt(tokens, index);
    if (parsed) {
      output.push(String(parsed.value));
      index = parsed.end;
    } else {
      output.push(tokens[index]);
      index += 1;
    }
  }

  return output.join(' ');
}
