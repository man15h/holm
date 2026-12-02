// Miniflux integration.
//
// Surfaces:
//   - searchProviders.articles — full-text search over the user's feed entries

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields }) => ({
	contract: 1,
	id: 'miniflux',
	name: 'Miniflux',
	icon: 'di:miniflux',
	shortcut: 'rss',
	description: 'Minimalist feed reader',
	auth: auth.header('X-Auth-Token', 'apiKey'),

	configSchema: [
		fields.url('Miniflux'),
		fields.apiKey({
			help: '1. Open **Settings** → **API Keys**\n2. Click **Create a new API key**, name it and save\n3. Copy the token',
			helpUrl: { path: '/keys', label: 'Open Miniflux API keys' }
		})
	],

	test: {
		path: '/v1/me',
		rejected: 'API key rejected — check that it is valid',
		ok: (data) => (data?.username ? `Connected as ${data.username}` : 'Connected')
	},

	searchProviders: {
		articles: {
			label: 'Articles',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				// The API sorts by date before rank, so the newest matches come first.
				const data = await api.get('/v1/entries', {
					query: { search: trimmed, limit: Math.min(limit || 10, 25), order: 'published_at', direction: 'desc' }
				});
				return {
					results: (data?.entries || []).map((entry) => {
						const iconId = entry.feed?.icon?.icon_id;
						const date = formatDate(entry.published_at);
						return {
							id: String(entry.id),
							title: entry.title || entry.url || 'Untitled',
							subtitle: [entry.feed?.title, date].filter(Boolean).join(' · ').slice(0, 120),
							thumbnail: iconId ? proxyUrl('icon', String(iconId)) : undefined,
							// Opening it in Miniflux marks it read and keeps the reader view.
							href: `${api.base}/search/entry/${entry.id}?${new URLSearchParams({ q: trimmed })}`,
							meta: { kind: 'article' }
						};
					}),
					more: `${api.base}/search?${new URLSearchParams({ q: trimmed })}`
				};
			}
		}
	},

	proxy: {
		// Not the toolkit's `image`: the API returns the icon as JSON with a
		// data URL, not as an image.
		icon: {
			defaultCacheControl: 'private, max-age=86400',
			async fetch({ api, params }) {
				const id = params.path?.[0];
				if (!id || !/^\d+$/.test(id)) {
					return new Response('Invalid icon id', { status: 400 });
				}
				const res = await api.fetch(`/v1/icons/${id}`, { accept: 'application/json' });
				if (!res.ok) return new Response(null, { status: res.status });
				const icon = await res.json();
				const match = /^(?:data:)?([\w.+-]+\/[\w.+-]+);base64,(.*)$/s.exec(icon?.data || '');
				if (!match) return new Response('Unexpected icon format', { status: 502 });
				return new Response(Buffer.from(match[2], 'base64'), {
					status: 200,
					headers: { 'content-type': match[1] }
				});
			}
		}
	}
});

function formatDate(iso) {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return '';
	return d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}
