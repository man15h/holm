// Karakeep integration.
//
// Surfaces:
//   - searchProviders.bookmarks — searches bookmarks via full-text search API;
//     a tag or list filter is sent as Karakeep's own `#"tag"` / `list:"name"`
//   - searchProviders.tags, .lists — only under !b: picking one searches
//     inside it

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'karakeep',
	name: 'Karakeep',
	icon: 'di:karakeep',
	shortcut: 'b',
	description: 'Bookmark manager with full-text search',
	auth: auth.bearer('apiKey'),

	configSchema: [
		fields.url('Karakeep'),
		fields.apiKey({
			help: '1. Click your **user icon** (top right) → **Settings**\n2. Scroll to **API Keys**\n3. Click **New API Key**, name it, and copy the value',
			helpUrl: { path: '/settings/api-keys', label: 'Open Karakeep settings' }
		})
	],

	test: {
		path: '/api/v1/bookmarks?limit=1',
		rejected: 'API key rejected — check that it is valid',
		// Karakeep doesn't return a total count in list responses, so this
		// only confirms the connection works.
		ok: (data) => ((data?.bookmarks || []).length > 0 ? 'Connected — bookmarks found' : 'Connected — no bookmarks yet')
	},

	searchProviders: {
		bookmarks: {
			label: 'Bookmarks',
			filters: true,
			async query({ api, proxyUrl, query, limit, filter }) {
				const scope = filterQuery(filter);
				if (scope === null) return { results: [] };
				const trimmed = [scope, (query || '').trim()].filter(Boolean).join(' ');
				if (!trimmed) return { results: [] };

				const base = api.base;
				const data = await api.get('/api/v1/bookmarks/search', { query: { q: trimmed, limit: Math.min(limit || 10, 25) } });
				const items = data?.bookmarks || [];
				return {
					results: items.map((bm) => {
						const content = bm.content || {};
						const isLink = content.type === 'link';
						const title = (isLink ? content.title : null) || bm.title || 'Untitled';
						const tags = (bm.tags || []).map((t) => t.name).filter(Boolean);
						const subtitle = tags.length
							? tags.join(', ')
							: (isLink ? content.description : null) || '';
						return {
							id: String(bm.id),
							title,
							subtitle: subtitle.slice(0, 120),
							thumbnail: proxyUrl('screenshot', String(bm.id)),
							href: isLink ? content.url : `${base}/dashboard/preview/${bm.id}`,
							meta: { kind: 'bookmark' }
						};
					}),
					more: `${base}/dashboard/search?${new URLSearchParams({ q: trimmed })}`
				};
			}
		},
		tags: {
			label: 'Tags',
			only: 'scoped',
			async query({ api, query, limit }) {
				const needle = (query || '').trim().toLowerCase();
				if (!needle) return { results: [] };
				const base = api.base;
				// Older Karakeeps ignore nameContains and send every tag, so
				// the match is checked here too.
				const data = await api.get('/api/v1/tags', { query: { nameContains: needle, sort: 'usage' } });
				return {
					results: (data?.tags || [])
						.filter((t) => filterable(t?.name) && t.name.toLowerCase().includes(needle))
						.sort((a, b) => (b.numBookmarks || 0) - (a.numBookmarks || 0))
						.slice(0, Math.min(limit || 10, 25))
						.map((t) => ({
							id: String(t.id),
							title: `#${t.name}`,
							subtitle: bookmarkCount(t.numBookmarks),
							href: `${base}/dashboard/tags/${encodeURIComponent(t.id)}`,
							filter: { label: `#${t.name}`, params: { tag: t.name } },
							meta: { kind: 'tag' }
						}))
				};
			}
		},
		lists: {
			label: 'Lists',
			only: 'scoped',
			async query({ api, query, limit }) {
				const needle = (query || '').trim().toLowerCase();
				if (!needle) return { results: [] };
				const base = api.base;
				const data = await api.get('/api/v1/lists');
				return {
					results: (data?.lists || [])
						// list:"name" only finds the user's own lists, not ones shared with them.
						.filter((l) => filterable(l?.name) && (!l.userRole || l.userRole === 'owner') && l.name.toLowerCase().includes(needle))
						.slice(0, Math.min(limit || 10, 25))
						.map((l) => ({
							id: String(l.id),
							title: l.icon ? `${l.icon} ${l.name}` : l.name,
							subtitle: l.type === 'smart' ? 'Smart list' : 'List',
							href: `${base}/dashboard/lists/${encodeURIComponent(l.id)}`,
							filter: { label: l.name, params: { list: l.name } },
							meta: { kind: 'collection' }
						}))
				};
			}
		}
	},

	proxy: {
		screenshot: image({ match: /^[a-zA-Z0-9_-]+$/, path: (id) => `/api/v1/bookmarks/${id}/assets/screenshot` })
	}
});

// Karakeep's query language quotes a name but can't escape a quote in it,
// so those tags and lists aren't offered as filters.
function filterable(name) {
	return typeof name === 'string' && name.length > 0 && name.length <= 200 && !name.includes('"');
}

// The filter from a picked tag or list as Karakeep search syntax: '' for
// none, null when it isn't one this adapter made.
function filterQuery(filter) {
	if (!filter) return '';
	if (filterable(filter.tag)) return `#"${filter.tag}"`;
	if (filterable(filter.list)) return `list:"${filter.list}"`;
	return null;
}

function bookmarkCount(n) {
	const count = Number(n) || 0;
	return `${count} bookmark${count === 1 ? '' : 's'}`;
}
