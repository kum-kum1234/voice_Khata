import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeDigits, normalizeText, parseText, replaceNumberWords } from '../src/parser/index.js';

const requiredCases = [
  ['aaj 5 kilo aloo bike 200 rupaye', 'SALE', 'aloo', 5, 200],
  ['Ramesh ko 500 rupaye udhaar diya', 'CREDIT', null, null, 500],
  ['Ramesh ne 300 rupaye diye', 'PAYMENT', null, null, 300],
  ['Sunita ko do sau rupaye udhaar', 'CREDIT', null, null, 200],
  ['bijli bill 1000 rupaye diya', 'EXPENSE', 'bijli bill', null, 1000],
  ['Ramesh ka kitna baaki hai', 'QUERY_BALANCE', null, null, null],
  ['aaj ki bikri kitni hui', 'QUERY_SALES', null, null, null],
];

for (const [input, intent, item, quantity, amount] of requiredCases) {
  test(`parses required example: ${input}`, () => {
    const result = parseText(input);
    assert.equal(result.intent, intent);
    assert.equal(result.item, item);
    assert.equal(result.quantity, quantity);
    assert.equal(result.amount, amount);
    assert.equal(result.source, 'rules');
  });
}

test('extracts customer names for credit, payment, and balance queries', () => {
  assert.equal(parseText('Ramesh ko 500 udhaar diya').customer, 'Ramesh');
  assert.equal(parseText('Ramesh ne 300 diye').customer, 'Ramesh');
  assert.equal(parseText('Ramesh ka kitna baaki hai').customer, 'Ramesh');
  assert.equal(parseText('Ramesh ji ko 200 rupaye udhaar').customer, 'Ramesh');
});

test('handles Devanagari digits, keywords, and names', () => {
  const result = parseText('रमेश को ५०० रुपये उधार दिया');
  assert.equal(result.intent, 'CREDIT');
  assert.equal(result.customer, 'रमेश');
  assert.equal(result.amount, 500);
  assert.equal(parseText('आज २ किलो आलू बिक १६० रुपये').intent, 'SALE');
  assert.equal(normalizeDigits('१२३'), '123');
});

test('normalizes compound Hindi numbers', () => {
  assert.equal(replaceNumberWords('do sau'), '200');
  assert.equal(replaceNumberWords('paanch sau pachas'), '550');
  assert.equal(replaceNumberWords('ek hazaar do sau'), '1200');
  assert.equal(parseText('Sunita ko dedh sau rupaye udhaar').amount, 150);
  assert.equal(parseText('do hazaar rupaye ka kharcha').amount, 2000);
});

test('supports common item units and quantity-before-item phrases', () => {
  const result = parseText('2 litre doodh bike 120 rupees');
  assert.equal(result.intent, 'SALE');
  assert.equal(result.item, 'doodh');
  assert.equal(result.quantity, 2);
  assert.equal(result.unit, 'litre');
  assert.equal(result.amount, 120);

  const reverse = parseText('aloo 3 kg becha 90 rs');
  assert.equal(reverse.item, 'aloo');
  assert.equal(reverse.quantity, 3);
  assert.equal(reverse.unit, 'kg');
});

test('fuzzy-corrects names against existing customers', () => {
  const result = parseText('Ramessh ko 500 udhaar diya', { customers: ['Ramesh', 'Sunita'] });
  assert.equal(result.customer, 'Ramesh');
  assert.ok(result.confidence > 0.9);
});

test('does not invent an amount from a lone quantity', () => {
  const result = parseText('5 kilo aloo bike');
  assert.equal(result.intent, 'SALE');
  assert.equal(result.quantity, 5);
  assert.equal(result.amount, null);
  assert.ok(result.confidence < 0.7);
});

test('returns UNKNOWN safely for unrelated or empty speech', () => {
  assert.equal(parseText('mausam kaisa hai').intent, 'UNKNOWN');
  assert.equal(parseText('').intent, 'UNKNOWN');
  assert.equal(normalizeText('  Aaj, 5 kilo aloo bike 200 rupaye! '), 'aaj 5 kilo aloo bike 200 rupaye');
});
