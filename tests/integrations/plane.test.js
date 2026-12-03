// Unit tests for src/lib/server/integrations/plane.js: a work item opens
// with its facts on one line under the title and chips under that.
// Run: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepare } from '../../src/lib/server/integrations/contract.js';

// The adapter reads `integrations.plane` (the cache ttl) from config.yml,
// which CONFIG_PATH points at: here a fixture with none.
const dir = mkdtempSync(join(tmpdir(), 'plane-'));
writeFileSync(join(dir, 'config.yml'), 'apps: []\n', 'utf8');
process.env.CONFIG_PATH = join(dir, 'config.yml');

const plane = prepare((await import('../../src/lib/server/integrations/plane.js')).default);

const PROJECT = '11111111-1111-4111-8111-111111111111';
const ITEM = '22222222-2222-4222-8222-222222222222';
const PARENT = '33333333-3333-4333-8333-333333333333';
const config = { url: 'https://plane.example.com/', workspace: 'home', apiKey: 'k' };

// A date `offset` days from today, as Plane's target_date.
function dateIn(offset) {
	const d = new Date();
	d.setDate(d.getDate() + offset);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function shortDate(date) {
	const d = new Date(`${date}T00:00:00`);
	const year = d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
	return d.toLocaleDateString('en', { day: 'numeric', month: 'short', ...year });
}

// A fake Plane answering the work item and, when it has one, its parent.
function fakePlane(item, parent = null) {
	const calls = [];
	const fetch = async (url) => {
		const u = new URL(url);
		calls.push(u.pathname);
		const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
		if (u.pathname.endsWith(`/work-items/${ITEM}/`)) return json(item);
		if (parent && u.pathname.endsWith(`/work-items/${PARENT}/`)) return json(parent);
		return new Response('', { status: 404 });
	};
	return { fetch, calls };
}

const item = (extra = {}) => ({
	id: ITEM,
	name: 'Redesign the pricing page',
	sequence_id: 42,
	project: { name: 'Website', identifier: 'WEB' },
	state: { name: 'In Progress', color: '#f59e0b' },
	priority: 'high',
	target_date: dateIn(5),
	updated_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
	labels: [{ name: 'Design', color: '#a855f7' }, { name: 'Odd', color: 'red' }],
	assignees: [{ first_name: 'Maya', last_name: 'Rao' }, { display_name: 'leo' }],
	description_html: '<p>Split it into three cards.</p>',
	...extra
});

test('a work item opens with its facts on one line and chips under it', async () => {
	const p = fakePlane(item({ parent: { id: PARENT, project_id: PROJECT } }), { id: PARENT, name: 'Site relaunch', sequence_id: 40, project: { identifier: 'WEB' } });
	const d = await plane.details({ config, params: { project: PROJECT, item: ITEM }, fetch: p.fetch });
	assert.equal(d.title, 'Redesign the pricing page');
	assert.deepEqual(d.facts, [
		'WEB-42',
		'Website',
		{ text: 'In Progress', color: '#f59e0b' },
		{ text: 'High', color: '#f97316' },
		{ text: `Due ${shortDate(dateIn(5))}`, warn: false },
		'Updated 3 h ago'
	]);
	assert.deepEqual(d.chips, [
		{ text: 'Design', color: '#a855f7' },
		{ text: 'Odd', color: null },
		{ text: 'Maya Rao', initials: 'MR' },
		{ text: 'leo', initials: 'L' },
		{ label: 'Parent', text: 'WEB-40 Site relaunch' }
	]);
	assert.equal(d.fields, undefined);
	assert.equal(d.html, '<p>Split it into three cards.</p>');
});

test('an overdue date reads in red with how late it is; an item with nothing optional has no chips', async () => {
	const late = fakePlane(item({ target_date: dateIn(-3) }));
	const d = await plane.details({ config, params: { project: PROJECT, item: ITEM }, fetch: late.fetch });
	assert.deepEqual(d.facts[4], { text: `Due ${shortDate(dateIn(-3))}, 3 days late`, warn: true });

	const bare = fakePlane({ id: ITEM, name: 'x', project: {}, description_html: '<p></p>' });
	const d2 = await plane.details({ config, params: { project: PROJECT, item: ITEM }, fetch: bare.fetch });
	assert.deepEqual(d2.facts, []);
	assert.deepEqual(d2.chips, []);
	assert.equal(d2.html, '');
});

test('a detail request with anything but ids reads as nothing', async () => {
	const p = fakePlane(item());
	assert.equal(await plane.details({ config, params: { project: 'x', item: ITEM }, fetch: p.fetch }), null);
	assert.equal(await plane.details({ config: {}, params: { project: PROJECT, item: ITEM }, fetch: p.fetch }), null);
	assert.deepEqual(p.calls, []);
});
