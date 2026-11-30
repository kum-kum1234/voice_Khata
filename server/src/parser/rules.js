import { normalizeDigits, replaceNumberWords } from './numbers.js';

const UNIT_ALIASES = {
  kilo: 'kg', kilos: 'kg', kg: 'kg', kilogram: 'kg', kilograms: 'kg',
  gram: 'gram', grams: 'gram', gm: 'gram', g: 'gram',
  litre: 'litre', litres: 'litre', liter: 'litre', liters: 'litre', l: 'litre',
  dozen: 'dozen', dozens: 'dozen',
  piece: 'piece', pieces: 'piece', pcs: 'piece', pc: 'piece',
  packet: 'packet', packets: 'packet',
};

const STOP_WORDS = new Set([
  'aaj', 'aj', 'kal', 'abhi', 'hai', 'hui', 'hua', 'ki', 'ka', 'ke', 'ko', 'ne',
  'rupaye', 'rupees', 'rs', 'bike', 'becha', 'bech', 'sold', 'sale', 'sales', 'bikri',
  'udhaar', 'udhar', 'credit', 'diya', 'diye', 'de', 'wapas', 'jama', 'paid', 'chukaya',
  'kharcha', 'bill', 'expense', 'kharid', 'khareeda', 'kitna', 'kitni', 'kitne',
  'baaki', 'balance', 'dena', 'total', 'kamai', 'liye', 'wala', 'wali', 'aur', 'ka',
]);

export function normalizeText(input) {
  let text = String(input || '').normalize('NFKC').toLowerCase();
  text = normalizeDigits(text);
  text = text.replace(/रुपये|रूपये|रुपए|₹/g, ' rupaye ');
  text = text.replace(/उधार|उधार/g, ' udhaar ');
  text = text.replace(/बिक्री/g, ' bikri ').replace(/बिक/g, ' bike ').replace(/बेचा|बेच/g, ' bech ');
  text = text.replace(/चुकाया|चुकता/g, ' chukaya ');
  text = text.replace(/दिए|दिया|दी/g, ' diye ');
  text = text.replace(/खर्च/g, ' kharcha ').replace(/खरीद|खरीदा/g, ' kharid ');
  text = text.replace(/को/g, ' ko ').replace(/ने/g, ' ne ').replace(/का/g, ' ka ').replace(/की|के/g, ' ki ');
  text = text.replace(/बाकी|बाकि/g, ' baaki ').replace(/कितना|कितनी|कितने/g, ' kitna ');
  text = text.replace(/किलो/g, ' kilo ').replace(/लीटर/g, ' litre ').replace(/ग्राम/g, ' gram ');
  text = text.replace(/डज़न|डजन/g, ' dozen ');
  text = replaceNumberWords(text);
  text = text.replace(/[^\p{L}\p{M}\p{N}.\s]/gu, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

function detectIntent(text) {
  if (/\b(?:kitna|kitne)\s+(?:baaki|dena|balance)\b|\bbaaki\s+(?:kitna|kitne)\b|\bbalance\b|\bkitna\s+(?:udhaar|udhar)\b/.test(text)) {
    return 'QUERY_BALANCE';
  }
  if (/\b(?:bikri|sale|sales|kamai)\s+(?:kitna|kitni|kitne)\b|\b(?:kitna|kitni|kitne)\s+(?:bikri|sale|sales|kamai)\b|\btotal\s+(?:sale|sales|bikri)\b|\baaj\s+ki\s+(?:bikri|kamai)\b/.test(text)) {
    return 'QUERY_SALES';
  }
  if (/\budhaar\b|\budhar\b|\bbaaki\s+(?:likh|likha)\b|\bcredit\b/.test(text)) return 'CREDIT';
  if (/\bkharcha\b|\bbill\b|\bexpense\b|\bkharid\b|\bkhareeda\b/.test(text)) return 'EXPENSE';
  if (/\bwapas\b|\bjama\b|\bpaid\b|\bchukaya\b|\bchukta\b|\bne\b.*\b(?:diye|diya|de)\b/.test(text)) return 'PAYMENT';
  if (/\bbike\b|\bbecha\b|\bbech\b|\bsold\b|\bbikri\b|\bsale\b/.test(text)) return 'SALE';
  return 'UNKNOWN';
}

function extractAmount(text, quantity) {
  const patterns = [
    /(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs)\b/,
    /(?:rupaye|rupees|rs)\s*(\d+(?:\.\d+)?)/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return Number(match[1]);
  }

  const numbers = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
  if (quantity !== null && numbers.length === 1 && numbers[0] === quantity) return null;
  const candidates = numbers.filter((number) => number !== quantity);
  return candidates.length ? candidates[candidates.length - 1] : null;
}

function extractQuantity(text) {
  const units = Object.keys(UNIT_ALIASES).join('|');
  const match = text.match(new RegExp(`\\b(\\d+(?:\\.\\d+)?)\\s*(${units})\\b`));
  if (!match) return { quantity: null, unit: null, match };
  return {
    quantity: Number(match[1]),
    unit: UNIT_ALIASES[match[2]],
    match,
  };
}

function cleanItemWords(words) {
  const cleaned = [];
  for (const word of words) {
    if (STOP_WORDS.has(word) || /^\d+(?:\.\d+)?$/.test(word)) break;
    cleaned.push(word);
    if (cleaned.length === 2) break;
  }
  return cleaned.join(' ');
}

function extractItem(text, intent, quantityMatch) {
  if (intent === 'EXPENSE' && /\bbill\b/.test(text)) {
    const beforeBill = text.split(/\bbill\b/)[0].trim().split(/\s+/).filter(Boolean);
    const subject = beforeBill.filter((word) => !STOP_WORDS.has(word) && !/^\d/.test(word)).pop();
    return subject ? `${subject} bill` : 'bill';
  }

  if (quantityMatch) {
    const after = text.slice(quantityMatch.index + quantityMatch[0].length).trim();
    const item = cleanItemWords(after.split(/\s+/));
    if (item) return item;

    const before = text.slice(0, quantityMatch.index).trim().split(/\s+/).filter(Boolean);
    const usable = before.filter((word) => !STOP_WORDS.has(word) && !/^\d/.test(word));
    return usable.slice(-2).join(' ') || null;
  }

  const saleWord = text.match(/\b(?:bike|becha|bech|sold|bikri|sale)\b/);
  if (saleWord) {
    const before = text.slice(0, saleWord.index).trim().split(/\s+/).filter(Boolean);
    const usable = before.filter((word) => !STOP_WORDS.has(word) && !/^\d/.test(word));
    return usable.slice(-2).join(' ') || null;
  }
  return null;
}

function extractCustomer(text) {
  const withHonorific = text.match(/(?:^|\s)([^\s]+)\s+(?:ji|shri|sri|sahab)\s+(?:ko|ne|ka)(?=\s|$)/);
  const regular = text.match(/(?:^|\s)([^\s]+)\s+(?:ko|ne|ka)(?=\s|$)/);
  const name = (withHonorific || regular)?.[1];
  if (!name || STOP_WORDS.has(name) || /^\d/.test(name)) return null;
  return formatName(name);
}

function formatName(name) {
  if (/^[\u0900-\u097F\s]+$/.test(name)) return name;
  return name.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function levenshtein(left, right) {
  const a = String(left).toLowerCase();
  const b = String(right).toLowerCase();
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let row = 1; row <= a.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= b.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(
        previous[column] + 1,
        previous[column - 1] + 1,
        diagonal + (a[row - 1] === b[column - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[b.length];
}

function correctCustomer(name, customers) {
  if (!name) return { customer: null, corrected: false };
  const normalized = name.toLowerCase().replace(/\s+(?:ji|shri|sri|sahab)$/i, '');
  let best = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of customers) {
    const candidateNormalized = candidate.toLowerCase().replace(/\s+(?:ji|shri|sri|sahab)$/i, '');
    const distance = levenshtein(normalized, candidateNormalized);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }

  const threshold = Math.max(1, Math.min(2, Math.floor(normalized.length / 4)));
  if (best && normalized.length >= 4 && bestDistance <= threshold) {
    return { customer: best, corrected: normalized !== best.toLowerCase() };
  }
  return { customer: name, corrected: false };
}

function buildReply(intent, customer, item, amount) {
  const money = amount === null ? '' : `${amount} rupaye`;
  switch (intent) {
    case 'SALE': return `${item ? `${item} ki ` : ''}${money || 'entry'} ki sale`;
    case 'CREDIT': return `${customer || 'Customer'} ko ${money || 'udhaar'} likh diya`;
    case 'PAYMENT': return `${customer || 'Customer'} ka ${money || 'payment'} jama ho gaya`;
    case 'EXPENSE': return `${money || 'Kharcha'} ka kharcha likh diya`;
    case 'QUERY_BALANCE': return `${customer || 'Customer'} ka kitna baaki hai`;
    case 'QUERY_SALES': return 'Aaj ki bikri kitni hui';
    default: return 'Samajh nahi aaya, dobara boliye';
  }
}

export function parseText(input, { customers = [] } = {}) {
  const text = normalizeText(input);
  const intent = detectIntent(text);
  const quantityInfo = extractQuantity(text);
  const isQuery = intent === 'QUERY_BALANCE' || intent === 'QUERY_SALES';
  const amount = isQuery ? null : extractAmount(text, quantityInfo.quantity);
  const corrected = correctCustomer(extractCustomer(text), customers);
  const customer = corrected.customer;
  const item = intent === 'SALE' || intent === 'EXPENSE' ? extractItem(text, intent, quantityInfo.match) : null;

  let confidence = intent === 'UNKNOWN' ? 0.1 : 0.88;
  if (!isQuery && amount === null) confidence -= 0.3;
  if ((intent === 'CREDIT' || intent === 'PAYMENT' || intent === 'QUERY_BALANCE') && !customer) confidence -= 0.35;
  if (intent === 'SALE' && !item) confidence -= 0.05;
  if (intent === 'QUERY_SALES') confidence = 0.96;
  if (corrected.corrected) confidence += 0.04;

  return {
    intent,
    customer,
    item,
    quantity: quantityInfo.quantity,
    unit: quantityInfo.unit,
    amount,
    confidence: Number(Math.min(0.98, Math.max(0.05, confidence)).toFixed(2)),
    source: 'rules',
    reply_text: buildReply(intent, customer, item, amount),
  };
}
