// `auth.guest`: what a visitor without a session gets from the page and from
// every /api route, with the key on and off, through the real routes.
// Run: npm test

import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

register('./helpers/kitAlias.js', import.meta.url);

const dir = mkdtempSync(join(tmpdir(), 'holm-guest-'));
mkdirSync(join(dir, 'walls'));
writeFileSync(join(dir, 'walls', 'a.jpg'), 'not really a photo');
writeFileSync(
	join(dir, 'config.yml'),
	`auth:
  enabled: true
  password_change_url: "https://id.example/password"
apps:
  - { id: wiki, name: Wiki, url: "https://wiki.example" }
  - { id: router, name: Router, url: "https://router.example", groups: ["admins"] }
integrations:
  paperless:
    default_url: "https://docs.example"
wallpapers:
  enabled: true
  path: ${JSON.stringify(join(dir, 'walls'))}
onboarding:
  enabled: true
  welcome_text: "Hello, family"
privacy:
  enabled: true
  groups: ["family"]
update_check:
  enabled: false
`
);
process.env.CONFIG_PATH = join(dir, 'config.yml');
process.env.DATABASE_PATH = join(dir, 'holm.db');
process.env.HOLM_SECRET_KEY = 'a'.repeat(64);

const API = fileURLToPath(new URL('../src/routes/api/', import.meta.url));
const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];

// Every route and method under /api, and the status a visitor gets with
// auth.guest on and off. A new route fails the first test until it is here.
const ROUTES = {
	'GET changelog': [200, 401],
	'POST changelog/seen': [401, 401],
	'GET health': [200, 401],
	// Public either way; the name here is refused before any request goes out.
	'GET icon/[source]/[name]': [404, 404],
	'GET integrations': [401, 401],
	'PUT integrations/[id]': [401, 401],
	'DELETE integrations/[id]': [401, 401],
	'POST integrations/[id]/action/[key]': [401, 401],
	'POST integrations/[id]/details': [401, 401],
	'GET integrations/[id]/proxy/[key]/[...path]': [401, 401],
	'HEAD integrations/[id]/proxy/[key]/[...path]': [401, 401],
	'POST integrations/[id]/queue': [401, 401],
	'POST integrations/[id]/signin': [401, 401],
	'POST integrations/[id]/test': [401, 401],
	'GET prefs': [401, 401],
	'PUT prefs': [401, 401],
	'PATCH prefs': [401, 401],
	'GET reminders': [401, 401],
	'POST search': [401, 401],
	'GET upcoming': [401, 401],
	'GET wallpaper/[id]': [200, 401],
	'GET wallpaper/[id]/original': [200, 401],
	'GET wallpaper/[id]/thumb': [200, 401]
};

let config, db, layout, page;
const handlers = {};
before(async () => {
	config = await import('../src/lib/server/config.js');
	db = await import('../src/lib/server/db.js');
	layout = await import('../src/routes/+layout.server.js');
	page = await import('../src/routes/+page.server.js');
	for (const file of readdirSync(API, { recursive: true })) {
		const path = String(file).split(sep).join('/');
		if (!path.endsWith('/+server.js')) continue;
		const route = await import(new URL(`../src/routes/api/${path}`, import.meta.url).href);
		for (const method of METHODS) {
			if (route[method]) handlers[`${method} ${path.slice(0, -'/+server.js'.length)}`] = route[method];
		}
	}
});

const guestMode = (on) => (config.getConfig().auth.guest = on);
beforeEach(() => guestMode(true));

let calls = [];
function visit(path = '/', { method = 'GET', params = {}, body } = {}) {
	calls = [];
	const url = new URL(`https://holm.test${path}`);
	return {
		url,
		params,
		cookies: { get: () => undefined, delete: () => {} },
		request: new Request(url, body === undefined ? { method } : { method, body: JSON.stringify(body) }),
		fetch: async (input) => {
			calls.push(String(input?.url || input));
			return new Response('nope', { status: 500 });
		}
	};
}

const PARAMS = { id: 'paperless', key: 'thumbnail', path: '1', source: 'nowhere', name: 'x' };
async function ask(key) {
	const [method, route] = key.split(' ');
	const params = route.startsWith('wallpaper/') ? { id: '1' } : PARAMS;
	const body = ['POST', 'PUT', 'PATCH'].includes(method) ? { theme: 'dark', provider: 'paperless:documents', query: 'tax', config: {} } : undefined;
	try {
		return await handlers[key](visit(`/api/${route}`, { method, params, body }));
	} catch (err) {
		// The proxy route throws SvelteKit's error() instead of answering.
		if (typeof err?.status !== 'number') throw err;
		return new Response(null, { status: err.status });
	}
}

test('the table names every /api route', () => {
	assert.deepEqual(Object.keys(handlers).sort(), Object.keys(ROUTES).sort());
});

for (const [on, column] of [[true, 0], [false, 1]]) {
	test(`auth.guest ${on ? 'on' : 'off'}: what each /api route answers a visitor`, async () => {
		guestMode(on);
		for (const [key, expected] of Object.entries(ROUTES)) {
			assert.equal((await ask(key)).status, expected[column], key);
			assert.deepEqual(calls, [], `${key} asked another server`);
		}
	});
}

test('nothing is saved for a guest', async () => {
	for (const key of Object.keys(ROUTES)) await ask(key);
	await layout.load(visit());
	await page.load(visit());
	assert.equal(await db.isKnownUser('guest'), false);
	assert.equal(await db.getChangelogSeen('guest'), null);
});

test('the browser keeps the version a guest last saw', async () => {
	const body = await (await ask('GET changelog')).json();
	assert.equal(body.store, 'local');
});

test('on: the page is the guest dashboard, without what is behind groups', async () => {
	const { config: site } = await layout.load(visit());
	assert.deepEqual(site.apps.map((a) => a.id), ['wiki']);
	assert.equal(site.auth.guest, true);
	assert.equal(site.auth.password_change_url, null);
	assert.equal(site.integrations.enabled, false);
	assert.deepEqual(site.onboarding, { enabled: false });
	assert.equal(site.privacy.enabled, false);
	assert.ok(!JSON.stringify(site).includes('router.example'));

	const data = await page.load(visit());
	assert.equal(data.authName, 'Guest');
	assert.equal(data.guest, true);
	assert.equal(data.prefs, null);
});

test('off: the page is the sign-in screen, with no apps in it', async () => {
	guestMode(undefined);
	const { config: site } = await layout.load(visit());
	assert.deepEqual(Object.keys(site).sort(), ['auth', 'branding', 'privacy', 'wallpapers']);
	const data = await page.load(visit());
	assert.equal(data.authName, null);
	assert.equal(data.guest, undefined);
});

test('a signed-in user is not a guest', async () => {
	const { config: site } = await layout.load(visit('/?user=alice&groups=admins'));
	assert.deepEqual(site.apps.map((a) => a.id), ['wiki', 'router']);
	assert.equal(site.auth.guest, false);
	assert.equal(site.integrations.enabled, true);
	const data = await page.load(visit('/?user=alice&groups=admins'));
	assert.equal(data.guest, false);
	assert.deepEqual(data.prefs, {});
});

// From when this Holm ran with sign-in off: the shared guest's saved row.
test('a guest neither reads nor changes the row sign-in off left behind', async () => {
	await db.upsertUserPrefs('guest', { theme: 'light' });
	assert.equal((await page.load(visit())).prefs, null);
	assert.equal((await ask('PATCH prefs')).status, 401);
	assert.equal((await ask('PUT prefs')).status, 401);
	assert.deepEqual(await db.getUserPrefs('guest'), { theme: 'light' });
});
