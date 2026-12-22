// Unit tests for when a query is long enough to ask the connected apps.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLongEnough } from '../../src/lib/launcher/minQuery.js';

test('Latin needs three characters, spaces around it not counted', () => {
	for (const q of ['abc', 'été', ' abc ']) assert.equal(isLongEnough(q), true, q);
	for (const q of ['', '   ', 'a', 'ab', ' ab ', '12', 'é', undefined]) assert.equal(isLongEnough(q), false, String(q));
});

test('one character is enough in Chinese, Japanese, Korean, Thai, Lao, Khmer and Myanmar', () => {
	for (const q of ['山', '山顶', 'やま', 'ヤ', '산', 'ก', 'ກ', 'ក', 'က']) assert.equal(isLongEnough(q), true, q);
});

test('one such character is enough next to a Latin one', () => {
	assert.equal(isLongEnough('a山'), true);
});
