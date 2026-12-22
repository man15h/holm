// Unit tests for src/lib/server/integrations/outline.js: the search it sends,
// the rows it makes of the reply, and the connection test's messages. The
// replies follow Outline's OpenAPI spec, not a running server.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { prepare } from '../../src/lib/server/integrations/contract.js';
import outlineFile from '../../src/lib/server/integrations/outline.js';

const outline = prepare(outlineFile);

const config = { url: 'https://wiki.example.com/', apiKey: 'ol_api_key' };

function fakeFetch(body, status = 200) {
	const calls = [];
	const fetch = async (url, init) => {
		calls.push({ url: String(url), init });
		return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
	};
	return { fetch, calls };
}

const hit = {
	ranking: 1.18,
	context: 'Our <b>hiring</b> practices\nare inclusive',
	document: { id: '11111111-2222-3333-4444-555555555555', title: 'Hiring guide', path: '/doc/hiring-guide-hDYep1TPAM', url: '/doc/old', updatedAt: '2026-11-02T12:00:00.000Z' }
};

const search = (fetch, query = ' hiring ', limit = 24) => outline.searchProviders.documents.query({ config, fetch, query, limit });

test('a search posts the query with the user’s key, without archived documents', async () => {
	const { fetch, calls } = fakeFetch({ data: [] });
	assert.deepEqual((await search(fetch)).results, []);
	assert.equal(calls.length, 1);
	assert.equal(calls[0].url, 'https://wiki.example.com/api/documents.search');
	assert.equal(calls[0].init.method, 'POST');
	assert.equal(calls[0].init.headers.authorization, 'Bearer ol_api_key');
	assert.equal(calls[0].init.headers['content-type'], 'application/json');
	assert.deepEqual(JSON.parse(calls[0].init.body), { query: 'hiring', limit: 24, statusFilter: ['published', 'draft'] });
});

test('a document shows its date and the matching text, and opens in Outline', async () => {
	const { results, more } = await search(fakeFetch({ data: [hit] }).fetch);
	assert.deepEqual(results, [{
		id: hit.document.id,
		title: 'Hiring guide',
		subtitle: 'Nov 2, 2026 · Our hiring practices are inclusive',
		href: 'https://wiki.example.com/doc/hiring-guide-hDYep1TPAM',
		openLabel: 'Open in Outline'
	}]);
	assert.equal(more, 'https://wiki.example.com/search/hiring');
	assert.equal(outline.searchProviders.documents.kind, 'document');
});

test('an older version’s url, a missing title and a missing snippet still make a row', async () => {
	const { results } = await search(fakeFetch({ data: [{ document: { id: 'a', title: '', url: '/doc/untitled-x' } }] }).fetch);
	assert.equal(results[0].title, 'Untitled');
	assert.equal(results[0].subtitle, '');
	assert.equal(results[0].href, 'https://wiki.example.com/doc/untitled-x');
});

test('an empty query asks nothing', async () => {
	const { fetch, calls } = fakeFetch({ data: [hit] });
	assert.deepEqual(await search(fetch, '  '), { results: [] });
	assert.equal(calls.length, 0);
});

test('the connection test runs a search, and tells a bad key from a missing scope', async () => {
	const good = fakeFetch({ data: [] });
	assert.deepEqual(await outline.test({ config, fetch: good.fetch }), { ok: true, message: 'Connected' });
	assert.equal(good.calls[0].url, 'https://wiki.example.com/api/documents.search');
	assert.equal(good.calls[0].init.method, 'POST');
	assert.ok(JSON.parse(good.calls[0].init.body).query);

	const bad = await outline.test({ config, fetch: fakeFetch({ ok: false }, 401).fetch });
	assert.equal(bad.ok, false);
	assert.match(bad.message, /rejected/);
	const scoped = await outline.test({ config, fetch: fakeFetch({ ok: false }, 403).fetch });
	assert.equal(scoped.ok, false);
	assert.match(scoped.message, /documents\.search scope/);
});
