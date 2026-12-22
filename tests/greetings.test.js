// Unit tests for src/lib/greetings.js: every greeting reads right with a name
// behind it.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { GREETING_POOLS, addressGreeting } from '../src/lib/greetings.js';

test('no greeting has two punctuation marks in a row', () => {
	const greetings = GREETING_POOLS.flat();
	assert.ok(greetings.length > 0);
	for (const greeting of greetings) {
		for (const name of ['Sam', '']) {
			const line = addressGreeting(greeting, name);
			assert.doesNotMatch(line, /[?!.,;:]\s*[?!.,;:]/, line);
			assert.match(line, /[?!]$/, line);
		}
	}
});

test("a greeting's own end mark moves behind the name", () => {
	assert.equal(addressGreeting('Burning the midnight oil?', 'Sam'), 'Burning the midnight oil, Sam?');
	assert.equal(addressGreeting("You're up early!", 'Sam'), "You're up early, Sam!");
	assert.equal(addressGreeting('Good morning', 'Sam'), 'Good morning, Sam!');
	assert.equal(addressGreeting('Good morning', ''), 'Good morning, friend!');
});
