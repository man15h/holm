// Unit tests for the contract check Holm runs on every integration at start:
// a key the contract doesn't name fails, with the key in the reason.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { prepare } from '../../src/lib/server/integrations/contract.js';

const minimal = () => ({
	contract: 1,
	id: 'example',
	name: 'Example',
	description: 'An example',
	configSchema: [{ key: 'url', type: 'url', label: 'URL' }],
	test: { path: '/api/me' },
	searchProviders: { items: { label: 'Items', async query() { return { results: [] }; } } }
});

test('a file that fits the contract is readied', () => {
	const ready = prepare(minimal);
	assert.equal(ready.id, 'example');
});

test('a top-level key outside the contract fails with the key named', () => {
	const { searchProviders, ...rest } = minimal();
	assert.throws(() => prepare({ ...rest, searchProvider: searchProviders }), /sets searchProvider, which is not part of the contract/);
});

test('a search option outside the list fails with the option named', () => {
	const a = minimal();
	a.searchProviders.items.kinds = 'document';
	assert.throws(() => prepare(a), /search section items sets kinds, which is not a search option/);
});

test('only takes scoped or plain, and the old scoped and plainOnly names fail', () => {
	for (const only of ['scoped', 'plain']) {
		const a = minimal();
		a.searchProviders.items.only = only;
		assert.equal(prepare(a).searchProviders.items.only, only);
	}
	const bad = minimal();
	bad.searchProviders.items.only = 'everywhere';
	assert.throws(() => prepare(bad), /search section items has only everywhere, which is not scoped or plain/);
	for (const old of ['scoped', 'plainOnly']) {
		const a = minimal();
		a.searchProviders.items[old] = true;
		assert.throws(() => prepare(a), new RegExp(`search section items sets ${old}, which is not a search option`));
	}
});

test('a result without meta.kind takes its section\'s kind, and one that sets it keeps it', async () => {
	const a = minimal();
	a.searchProviders.items.kind = 'document';
	a.searchProviders.items.query = async () => ({ results: [{ id: '1' }, { id: '2', meta: { status: 'Open' } }, { id: '3', meta: { kind: 'file' } }], more: 'm' });
	const out = await prepare(a).searchProviders.items.query({});
	assert.deepEqual(out.results.map((r) => r.meta), [{ kind: 'document' }, { status: 'Open', kind: 'document' }, { kind: 'file' }]);
	assert.equal(out.more, 'm');
	const bare = await prepare(minimal()).searchProviders.items.query({});
	assert.deepEqual(bare, { results: [] });
});

test('icon defaults to the Dashboard Icons entry named like the id; null stays none', () => {
	assert.equal(prepare(minimal()).icon, 'di:example');
	assert.equal(prepare({ ...minimal(), icon: null }).icon, null);
	assert.equal(prepare({ ...minimal(), icon: 'di:other' }).icon, 'di:other');
});

test('another contract version is refused', () => {
	assert.throws(() => prepare({ ...minimal(), contract: 2 }), /written for contract 2/);
});
