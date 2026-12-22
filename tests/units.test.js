// Unit tests for the clock and temperature units chosen under
// Configure → Widgets, with config.yml's defaults block as the default.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uses12Hour, usesFahrenheit, temperature, formatClock, timeFormat, tempUnit, unitDefaultsError } from '../src/lib/units.js';

const evening = new Date(2026, 9, 14, 16, 5);
const morning = new Date(2026, 9, 14, 9, 5);

test('the clock is 24-hour unless the user picks otherwise', () => {
	assert.equal(formatClock(evening, undefined, 'en-US'), '16:05');
	assert.equal(formatClock(morning, '24h', 'en-US'), '09:05');
	assert.equal(formatClock(evening, '12h', 'en-GB').replace(/\s/g, ' ').toUpperCase(), '4:05 PM');
});

test('auto follows the locale', () => {
	assert.equal(uses12Hour('auto', 'en-US'), true);
	assert.equal(uses12Hour('auto', 'de-DE'), false);
	assert.equal(formatClock(evening, 'auto', 'de-DE'), '16:05');
});

test('temperatures are Celsius unless the user picks otherwise', () => {
	assert.equal(temperature(21.4, undefined, 'en-US'), 21);
	assert.equal(temperature(21.4, 'f', 'de-DE'), 71);
	assert.equal(temperature(-40, 'f'), -40);
});

test('auto uses Fahrenheit only where it is the everyday unit', () => {
	assert.equal(usesFahrenheit('auto', 'en-US'), true);
	assert.equal(usesFahrenheit('auto', 'en'), true);
	assert.equal(usesFahrenheit('auto', 'en-GB'), false);
	assert.equal(usesFahrenheit('auto', 'en-IN'), false);
	assert.equal(usesFahrenheit('auto', 'not a locale'), false);
});

test("a person's pick wins over the config default", () => {
	assert.equal(timeFormat('24h', '12h'), '24h');
	assert.equal(timeFormat('auto', '12h'), 'auto');
	assert.equal(tempUnit('c', 'f'), 'c');
	assert.equal(tempUnit('auto', 'f'), 'auto');
});

test('with no pick, the config default applies, else 24h and Celsius', () => {
	assert.equal(timeFormat(undefined, '12h'), '12h');
	assert.equal(tempUnit(undefined, 'f'), 'f');
	assert.equal(timeFormat(undefined, undefined), '24h');
	assert.equal(tempUnit(undefined, undefined), 'c');
});

test('an unknown saved pick falls back to the config default', () => {
	assert.equal(timeFormat('36h', '12h'), '12h');
	assert.equal(tempUnit('k', 'f'), 'f');
});

test('valid, missing or empty defaults are accepted', () => {
	assert.equal(unitDefaultsError(undefined), null);
	assert.equal(unitDefaultsError(null), null);
	assert.equal(unitDefaultsError({}), null);
	for (const time_format of ['24h', '12h', 'auto']) assert.equal(unitDefaultsError({ time_format }), null);
	for (const temp_unit of ['c', 'f', 'auto']) assert.equal(unitDefaultsError({ temp_unit }), null);
});

test('any other default is rejected with the reason', () => {
	assert.equal(unitDefaultsError({ time_format: '12' }), 'defaults.time_format must be 24h or 12h or auto, not "12"');
	assert.equal(unitDefaultsError({ time_format: '12h', temp_unit: 'F' }), 'defaults.temp_unit must be c or f or auto, not "F"');
	for (const value of [12, '', null, true]) {
		assert.match(unitDefaultsError({ time_format: value }), /^defaults\.time_format must be /);
		assert.match(unitDefaultsError({ temp_unit: value }), /^defaults\.temp_unit must be /);
	}
	assert.equal(unitDefaultsError('12h'), 'defaults must be a mapping with time_format and temp_unit, not "12h"');
	assert.match(unitDefaultsError(['12h']), /^defaults must be a mapping/);
});
