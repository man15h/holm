// Paperless-ngx integration.
//
// Surfaces:
//   - searchProviders.documents — searches documents via full-text query API

// Paperless document ids are integers.
const DOC_ID = /^\d+$/;

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'paperless',
	name: 'Paperless-ngx',
	icon: 'di:paperless-ngx',
	shortcut: 'd',
	description: 'Document management with full-text search',
	auth: auth.token('token'),

	configSchema: [
		fields.url('Paperless', { help: 'Base URL of your Paperless-ngx server' }),
		fields.secret('token', 'API Token', {
			help: '1. Open **Settings → Administration**\n2. Scroll to **Auth Tokens**\n3. Click **Add Token** and copy the value',
			helpUrl: { path: '/dashboard', label: 'Open Paperless settings' }
		})
	],

	test: {
		path: '/api/documents/?page=1&page_size=1',
		rejected: 'Token rejected — check that it is a valid API token',
		ok: (data) => {
			const count = data?.count ?? 0;
			return `Connected — ${count} document${count !== 1 ? 's' : ''} in library`;
		}
	},

	searchProviders: {
		documents: {
			label: 'Documents',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				const data = await api.get('/api/documents/', {
					query: { query: trimmed, page_size: Math.min(limit || 10, 25) }
				});
				return {
					results: (data?.results || []).map((doc) => ({
						id: String(doc.id),
						title: doc.title || `Document #${doc.id}`,
						subtitle: doc.__search_hit__?.highlights
							? stripHighlightTags(doc.__search_hit__.highlights)
							: doc.correspondent_name || '',
						thumbnail: proxyUrl('thumbnail', String(doc.id)),
						href: `${api.base}/documents/${doc.id}/details`,
						meta: { kind: 'document' }
					})),
					more: `${api.base}/documents?${new URLSearchParams({ query: trimmed })}`
				};
			}
		}
	},

	proxy: {
		thumbnail: image({ match: DOC_ID, path: (id) => `/api/documents/${id}/thumb/` })
	}
});

// Strip <span> highlight tags from Paperless search hit highlights
function stripHighlightTags(highlights) {
	if (!highlights) return '';
	return highlights.replace(/<\/?span[^>]*>/g, '').trim().slice(0, 120);
}
