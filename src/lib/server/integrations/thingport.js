// Thingport integration.
//
// Surfaces:
//   - searchProviders.models      — 3D models, ranked by Thingport's own search
//   - searchProviders.collections — collections of models, from the same search; only under !tp
//   - searchProviders.tags        — tags with their model counts, from the same search; only under !tp
//
// All three providers read one GET /api/search response: holm queries each
// provider separately, so they share the in-flight request instead of
// searching three times. A read-only API token is all a search needs.

// holm shows six rows per section; one more says whether "More in Thingport"
// has anything to add. `limit` covers models and collections; Thingport
// returns at most five tags, so that section never offers "More".
const FETCH_LIMIT = 7;
// Long enough for the providers' requests for the same keystroke to land on
// one search; short enough that a model added in Thingport shows up next query.
const SHARED_SEARCH_TTL_MS = 5000;

// Image paths Thingport hands out for model thumbnails. The proxy only ever
// fetches these, so a crafted URL can't reach the rest of the API.
const IMAGE_PATH = /^(plate\/[A-Za-z0-9_-]+\/thumb\.jpg|preview-image\/[A-Za-z0-9_-]+\/file\.jpg)$/;

const searches = new Map(); // `${base}\n${token}\n${query}` → { promise, expiresAt }

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields }) => ({
	contract: 1,
	id: 'thingport',
	name: 'Thingport',
	icon: 'di:thingport',
	shortcut: 'tp',
	description: '3D model library — search models, collections and tags',
	auth: auth.bearer('token'),

	configSchema: [
		fields.url('Thingport'),
		fields.secret('token', 'API Token', {
			help: '1. Click your **avatar** (top right) → **Profile**\n2. Next to **API token**, click **Generate**\n3. Copy the token — it is only shown once',
			helpUrl: { path: '/profile', label: 'Open Thingport profile' }
		})
	],

	test: {
		path: '/api/dashboard/summary',
		rejected: 'Token rejected — generate a new one under Profile → API token',
		ok: (data) => {
			const count = data?.model_count ?? 0;
			return `Connected — ${count} model${count !== 1 ? 's' : ''} in library`;
		}
	},

	searchProviders: {
		models: {
			label: 'Models',
			async query(ctx) {
				const { query } = ctx;
				const found = await search(ctx);
				if (!found) return { results: [] };
				const { base, data } = found;
				return {
					results: (data.models || []).map((model) => ({
						id: String(model.id),
						title: model.title || model.name || 'Untitled model',
						subtitle: model.category_name || '',
						thumbnail: thumbnailUrl(model),
						href: `${base}/models/${encodeURIComponent(model.id)}`,
						meta: { kind: 'model' }
					})),
					more: moreUrl(base, query)
				};
			}
		},
		collections: {
			label: 'Collections',
			only: 'scoped',
			async query(ctx) {
				const { query } = ctx;
				const found = await search(ctx);
				if (!found) return { results: [] };
				const { base, data } = found;
				return {
					results: (data.collections || []).map((collection) => ({
						id: String(collection.id),
						title: collection.name || 'Untitled collection',
						subtitle: modelCount(collection.item_count),
						href: `${base}/models/collections/${encodeURIComponent(collection.id)}`,
						meta: { kind: 'collection' }
					})),
					more: moreUrl(base, query)
				};
			}
		},
		tags: {
			label: 'Tags',
			only: 'scoped',
			async query(ctx) {
				const found = await search(ctx);
				if (!found) return { results: [] };
				const { base, data } = found;
				return {
					results: (data.tags || []).filter((t) => t?.tag).map((t) => ({
						id: t.tag,
						title: t.tag,
						subtitle: modelCount(t.count),
						href: `${base}/models/tags/${encodeURIComponent(t.tag)}`,
						meta: { kind: 'tag' }
					}))
				};
			}
		}
	},

	proxy: {
		// Hand-written, not `image`: the id is a path of several segments.
		image: {
			defaultCacheControl: 'private, max-age=3600',
			async fetch({ api, params }) {
				const path = (params.path || []).join('/');
				if (!IMAGE_PATH.test(path)) return new Response('Invalid image path', { status: 400 });
				return api.fetch(`/api/${path}`);
			}
		}
	}
});

/** One GET /api/search per query, shared by all providers. Null for a blank query. */
async function search({ api, config, query }) {
	if (!config?.url || !config?.token) return null;
	const trimmed = (query || '').trim();
	if (!trimmed) return null;
	const base = api.base;

	const now = Date.now();
	for (const [key, entry] of searches) if (entry.expiresAt <= now) searches.delete(key);
	const key = `${base}\n${config.token}\n${trimmed}`;
	let entry = searches.get(key);
	if (!entry) {
		const promise = api.get('/api/search', { query: { q: trimmed, limit: FETCH_LIMIT } });
		entry = { promise, expiresAt: now + SHARED_SEARCH_TTL_MS };
		searches.set(key, entry);
		// A failure isn't worth sharing: the next keystroke should try again.
		promise.catch(() => searches.delete(key));
	}
	return { base, data: await entry.promise };
}

// Thingport's full search results page, which reads `?q=` itself.
function moreUrl(base, query) {
	return `${base}/search-results?${new URLSearchParams({ q: (query || '').trim() })}`;
}

function modelCount(n) {
	const count = Number(n) || 0;
	return `${count} model${count !== 1 ? 's' : ''}`;
}

// Thingport's list rows use the first plate's render, falling back to the
// first gallery image. Both come as `/plate/…?v=…` paths; the `v` stays on so
// the browser refetches a re-rendered thumbnail. Written out rather than
// `proxyUrl`, which encodes the id as one segment.
function thumbnailUrl(model) {
	const raw = model.thumb_url || model.preview_images?.[0]?.url;
	if (!raw) return undefined;
	const [path, search] = raw.replace(/^\/+/, '').split('?');
	if (!IMAGE_PATH.test(path)) return undefined;
	return `/api/integrations/thingport/proxy/image/${path}${search ? `?${search}` : ''}`;
}
