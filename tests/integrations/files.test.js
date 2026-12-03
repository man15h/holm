// Unit tests for opening Paperless, Papra and Immich results in place: each
// detail reply, the download handlers, and how the proxy names a download.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { prepare } from '../../src/lib/server/integrations/contract.js';
import { attachment } from '../../src/lib/server/integrations/proxyMedia.js';
import { fileType, formatSize, formatDay } from '../../src/lib/server/integrations/files.js';
import paperlessFile from '../../src/lib/server/integrations/paperless.js';
import papraFile from '../../src/lib/server/integrations/papra.js';
import immichFile from '../../src/lib/server/integrations/immich.js';

const paperless = prepare(paperlessFile);
const papra = prepare(papraFile);
const immich = prepare(immichFile);

// A fake app: `routes` maps a path to its JSON; anything else 404s.
function fakeApp(routes) {
	const calls = [];
	const fetch = async (url, init = {}) => {
		const u = new URL(url);
		calls.push({ path: u.pathname, headers: init.headers || {} });
		const body = routes[u.pathname];
		if (body === undefined) return new Response('', { status: 404 });
		return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
	};
	return { fetch, calls };
}

test('a download keeps the app’s file name but is always an attachment', () => {
	assert.equal(attachment('inline; filename="a.pdf"'), 'attachment; filename="a.pdf"');
	assert.equal(attachment("attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf"), "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf");
	assert.equal(attachment(null), 'attachment');
	assert.equal(attachment('inline'), 'attachment');
	assert.equal(attachment('form-data; name="x"'), 'attachment');
});

test('file facts read like a file manager', () => {
	assert.equal(fileType('application/pdf'), 'PDF');
	assert.equal(fileType('image/jpeg'), 'JPEG');
	assert.equal(fileType('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Offer.docx'), 'DOCX');
	assert.equal(fileType('application/octet-stream', 'IMG_1.HEIC'), 'HEIC');
	assert.equal(formatSize(312_000), '312 KB');
	assert.equal(formatSize(4_100_000), '4.1 MB');
	assert.equal(formatSize(0), '');
	assert.equal(formatDay('2026-11-02'), 'Nov 2, 2026');
	assert.equal(formatDay('2026-11-02T00:00:00+01:00'), 'Nov 2, 2026');
	// Some ICU builds put a narrow no-break space before AM.
	assert.equal(formatDay('2025-07-14T07:42:10.000Z', { time: true }).replace(/\s/g, ' '), 'Jul 14, 2025, 7:42 AM');
});

test('paperless: a document opens with its names, pages and Download', async () => {
	const { fetch, calls } = fakeApp({
		'/api/documents/7/': { id: 7, title: 'Car insurance renewal 2027', correspondent: 3, document_type: 4, tags: [1, 2], created: '2026-11-02', page_count: 2, mime_type: 'application/pdf', archived_file_name: 'renewal.pdf' },
		'/api/correspondents/3/': { name: 'Northstar Insurance' },
		'/api/document_types/4/': { name: 'Invoice' },
		'/api/tags/1/': { name: 'insurance' },
		'/api/tags/2/': { name: 'car' }
	});
	const config = { url: 'https://paper.example', token: 'paperless-test-1' };
	const d = await paperless.details({ config, params: { id: '7' }, fetch });
	assert.equal(d.title, 'Car insurance renewal 2027');
	assert.deepEqual(d.fields, [
		{ label: 'From', value: 'Northstar Insurance' },
		{ label: 'Type', value: 'Invoice' },
		{ label: 'Created', value: 'Nov 2, 2026' },
		{ label: 'Pages', value: '2' },
		{ label: 'File', value: 'PDF' }
	]);
	assert.deepEqual(d.genres, ['insurance', 'car']);
	assert.equal(d.thumbnail, '/api/integrations/paperless/proxy/thumbnail/7');
	assert.deepEqual(d.download, { href: '/api/integrations/paperless/proxy/file/7', name: 'renewal.pdf' });

	// The names are cached for this token: a second open asks only for the document.
	calls.length = 0;
	await paperless.details({ config, params: { id: '7' }, fetch });
	assert.deepEqual(calls.map((c) => c.path), ['/api/documents/7/']);
});

test('paperless: no page count before 2.13, and a name it can’t read drops out', async () => {
	const { fetch } = fakeApp({ '/api/documents/8/': { id: 8, title: 'Scan', correspondent: 9, tags: [], created: '2026-01-05T00:00:00Z', page_count: null, mime_type: 'image/png', original_file_name: 'scan.png' } });
	const d = await paperless.details({ config: { url: 'https://paper.example', token: 'paperless-test-2' }, params: { id: '8' }, fetch });
	assert.deepEqual(d.fields, [{ label: 'Created', value: 'Jan 5, 2026' }, { label: 'File', value: 'PNG' }]);
});

test('paperless: anything but a numeric id is refused before a request', async () => {
	const { fetch, calls } = fakeApp({});
	assert.equal(await paperless.details({ config: { url: 'https://paper.example', token: 't' }, params: { id: '../users' }, fetch }), null);
	assert.equal(calls.length, 0);
});

test('papra: a document opens with when it was added, its type, size and tags', async () => {
	const { fetch } = fakeApp({
		'/api/organizations/org_abc/documents/doc_xyz': { document: { id: 'doc_xyz', name: 'Travel insurance — Lisbon trip.pdf', mimeType: 'application/pdf', originalSize: 312_000, createdAt: '2026-09-18T10:00:00.000Z', tags: [{ name: 'travel' }, { name: 'insurance' }] } }
	});
	const d = await papra.details({ config: { url: 'https://papra.example', token: 't', organization: 'org_abc' }, params: { id: 'doc_xyz' }, fetch });
	assert.deepEqual(d.fields, [{ label: 'Added', value: 'Sep 18, 2026' }, { label: 'File', value: 'PDF · 312 KB' }]);
	assert.deepEqual(d.genres, ['travel', 'insurance']);
	assert.equal(d.thumbnail, undefined);
	assert.equal(d.download.href, '/api/integrations/papra/proxy/file/doc_xyz');
});

test('papra: the file is fetched from the user’s own organization', async () => {
	const { fetch, calls } = fakeApp({});
	const ctx = (id) => ({ config: { url: 'https://papra.example', token: 't', organization: 'org_abc' }, params: { path: [id] }, request: new Request('https://holm.example/x'), fetch });
	await papra.proxy.file.fetch(ctx('doc_xyz'));
	assert.equal(calls[0].path, '/api/organizations/org_abc/documents/doc_xyz/file');
	assert.equal(calls[0].headers.authorization, 'Bearer t');
	const bad = await papra.proxy.file.fetch(ctx('doc_xyz%2F..'));
	assert.equal(bad.status, 400);
	assert.equal(calls.length, 1);
	assert.equal(papra.proxy.file.download, true);
});

test('immich: a photo opens whole, with place, people and Download original', async () => {
	const id = '11111111-2222-3333-4444-555555555555';
	const { fetch } = fakeApp({
		[`/api/assets/${id}`]: {
			id,
			originalFileName: 'IMG_4012.jpg',
			originalMimeType: 'image/jpeg',
			localDateTime: '2025-07-14T07:42:10.000Z',
			exifInfo: { city: 'Lauterbrunnen', country: 'Switzerland', fileSizeInByte: 4_100_000, exifImageWidth: 4032, exifImageHeight: 3024 },
			people: [{ name: 'Maya Rao' }, { name: '' }, { name: 'Leo Rao' }]
		}
	});
	const d = await immich.details({ config: { url: 'https://photos.example', apiKey: 'k' }, params: { id }, fetch });
	assert.equal(d.photo, `/api/integrations/immich/proxy/thumbnail/${id}?size=preview`);
	assert.deepEqual(d.fields.map((f) => [f.label, f.value.replace(/\s/g, ' ')]), [
		['Taken', 'Jul 14, 2025, 7:42 AM'],
		['Place', 'Lauterbrunnen, Switzerland'],
		['File', 'JPEG · 4.1 MB · 4032 × 3024']
	]);
	assert.deepEqual(d.people, ['Maya Rao', 'Leo Rao']);
	assert.equal(d.download.href, `/api/integrations/immich/proxy/original/${id}`);
	assert.equal(d.download.label, 'Download original');
	assert.match(d.download.refused, /asset\.download/);
});

test('immich: the setup guide asks for asset.download', () => {
	assert.match(immich.configSchema.find((f) => f.key === 'apiKey').help, /asset\.download/);
});
