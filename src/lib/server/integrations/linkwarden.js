// Linkwarden integration.
//
// Surfaces:
//   - searchProviders.links — searches links by name, URL, description and
//     tags (full text when the server runs Meilisearch)

const LINK_ID = /^\d+$/;

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'linkwarden',
	name: 'Linkwarden',
	// Dashboard Icons has Linkwarden only as PNG/WebP, and `di:` loads SVG.
	icon: null,
	shortcut: 'lw',
	description: 'Collaborative bookmark manager with page archives',
	auth: auth.bearer('apiKey'),

	configSchema: [
		fields.url('Linkwarden'),
		fields.secret('apiKey', 'Access Token', {
			help: '1. Open **Settings** → **Access Tokens**\n2. Click **New Access Token**, name it and pick an expiry (or **No Expiration**)\n3. Copy the token',
			helpUrl: { path: '/settings/access-tokens', label: 'Open Linkwarden settings' }
		})
	],

	test: {
		path: '/api/v1/users/me',
		rejected: 'Access token rejected — check that it is valid and not expired',
		ok: (data) => (data?.response?.username ? `Connected as ${data.response.username}` : 'Connected')
	},

	searchProviders: {
		links: {
			label: 'Links',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				const data = await api.get('/api/v1/search', { query: { searchQueryString: trimmed } });
				// The server pages at 50 and has no size parameter.
				const items = (data?.data?.links || []).slice(0, Math.min(limit || 10, 25));
				return {
					results: items.map((link) => {
						const tags = (link.tags || []).map((t) => t.name).filter(Boolean);
						const subtitle = [link.collection?.name, tags.join(', ')].filter(Boolean).join(' · ')
							|| link.description || '';
						const hasPreview = link.preview && link.preview !== 'unavailable';
						return {
							id: String(link.id),
							title: link.name || link.url || 'Untitled',
							subtitle: subtitle.slice(0, 120),
							thumbnail: hasPreview ? proxyUrl('preview', String(link.id)) : undefined,
							href: link.url || `${api.base}/links/${link.id}`,
							meta: { kind: 'bookmark' }
						};
					}),
					more: `${api.base}/search?${new URLSearchParams({ q: trimmed })}`
				};
			}
		}
	},

	proxy: {
		// format=1 is JPEG; preview=true asks for the small card image.
		preview: image({ match: LINK_ID, path: (id) => `/api/v1/archives/${id}?format=1&preview=true` })
	}
});
