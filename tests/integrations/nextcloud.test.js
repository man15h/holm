// Unit tests for the detail view of src/lib/server/integrations/nextcloud.js:
// a search entry opens as an image or a document, a file opens with its
// WebDAV rows, and a bad path is refused before a request.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { prepare } from '../../src/lib/server/integrations/contract.js';
import nextcloudFile from '../../src/lib/server/integrations/nextcloud.js';

const nextcloud = prepare(nextcloudFile);
const config = { url: 'https://cloud.example.com', username: 'sam', appPassword: 'p' };

function fakeFetch(answer) {
	const calls = [];
	const fetch = async (url, init = {}) => {
		const u = new URL(url);
		calls.push({ path: u.pathname, method: init.method, depth: init.headers?.depth });
		return answer(u, init);
	};
	return { fetch, calls };
}

const entry = (over) => ({ title: 'x', subline: 'in /', resourceUrl: 'https://cloud.example.com/index.php/f/1', thumbnailUrl: '', icon: 'icon-folder', attributes: { fileId: '1', path: '/x' }, ...over });

test('an image opens whole, another file as a document, and a folder in Nextcloud', async () => {
	const entries = [
		entry({ title: 'Rajgad.jpg', thumbnailUrl: 'https://cloud.example.com/index.php/core/preview?x=32&y=32&fileId=412', icon: 'https://cloud.example.com/core/img/filetypes/image.svg', attributes: { fileId: '412', path: '/Photos/Rajgad.jpg' } }),
		entry({ title: 'List.pdf', icon: 'https://cloud.example.com/core/img/filetypes/application-pdf.svg', attributes: { fileId: '518', path: '/Documents/List.pdf' } }),
		entry({ title: 'Monsoon', attributes: { fileId: '520', path: '/Monsoon' } }),
		entry({ title: 'Odd', icon: 'x', attributes: { fileId: '521', path: '/a/../b' } })
	];
	const { fetch } = fakeFetch(() => new Response(JSON.stringify({ ocs: { data: { entries } } }), { headers: { 'content-type': 'application/json' } }));
	const { results } = await nextcloud.searchProviders.files.query({ config, query: 'monsoon', limit: 10, fetch });
	assert.deepEqual(results.map((r) => [r.detail ?? null, r.meta?.kind ?? null]), [
		[{ id: '412', path: '/Photos/Rajgad.jpg' }, 'file'],
		[{ id: '518', path: '/Documents/List.pdf' }, 'document'],
		[null, null],
		[null, null]
	]);
	assert.equal(results[0].openLabel, 'Open in Nextcloud');
});

const propfind = (props) => `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:nc="http://nextcloud.org/ns"><d:response><d:propstat><d:prop>${props}</d:prop></d:propstat></d:response></d:multistatus>`;

test('a file opens with its day, type, size and folder, and a download by its path', async () => {
	const { fetch, calls } = fakeFetch(() => new Response(propfind('<d:getlastmodified>Mon, 01 Jun 2026 09:00:00 GMT</d:getlastmodified><d:getcontentlength>248312</d:getcontentlength><d:getcontenttype>application/pdf</d:getcontenttype><nc:has-preview>false</nc:has-preview>'), { status: 207 }));
	const d = await nextcloud.details({ config, fetch, params: { id: '518', path: '/Documents/Trek list.pdf' } });
	assert.deepEqual(calls[0], { path: '/remote.php/dav/files/sam/Documents/Trek%20list.pdf', method: 'PROPFIND', depth: '0' });
	assert.equal(d.title, 'Trek list');
	assert.equal(d.photo, undefined);
	assert.deepEqual(d.fields, [
		{ icon: 'date', label: 'Modified', at: '2026-06-01T09:00:00.000Z' },
		{ icon: 'page', label: 'File', value: 'PDF', note: '248 KB' },
		{ icon: 'type', label: 'Folder', value: '/Documents' }
	]);
	const id = Buffer.from('/Documents/Trek list.pdf').toString('base64url');
	assert.equal(d.download.href, `/api/integrations/nextcloud/proxy/file/${id}`);
});

test('an image Nextcloud can preview shows whole', async () => {
	const { fetch } = fakeFetch(() => new Response(propfind('<d:getcontenttype>image/jpeg</d:getcontenttype><nc:has-preview>true</nc:has-preview>'), { status: 207 }));
	const d = await nextcloud.details({ config, fetch, params: { id: '412', path: '/Rajgad.jpg' } });
	assert.equal(d.title, 'Rajgad.jpg');
	assert.equal(d.photo, '/api/integrations/nextcloud/proxy/preview/412');
	assert.equal(d.fields.at(-1).value, 'Home');
});

test('a bad path or id is refused before a request', async () => {
	const { fetch, calls } = fakeFetch(() => new Response('', { status: 500 }));
	for (const params of [{ id: '1', path: '/a/../b' }, { id: '1', path: 'a' }, { id: '1', path: '/a//b' }, { id: 'x', path: '/a' }, { id: '1', path: '/a\u0000' }, {}]) {
		assert.equal(await nextcloud.details({ config, fetch, params }), null);
	}
	assert.equal(calls.length, 0);
});
