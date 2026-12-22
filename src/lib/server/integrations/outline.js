// Outline integration.
//
// Surfaces:
//   - searchProviders.documents — searches the wiki's documents by title and
//     text; a result opens in Outline
//
// No details: a `document` opens as a drawn page naming its file type, and a
// wiki page is text with no file behind it.
//
// Outline's API is RPC: every method is a POST to /api/<method>.

const SEARCH = '/api/documents.search';

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields }) => ({
	contract: 1,
	id: 'outline',
	name: 'Outline',
	shortcut: 'wiki',
	description: 'Team wiki, by title and text',
	auth: auth.bearer('apiKey'),

	configSchema: [
		fields.url('Outline'),
		fields.apiKey({
			help: '1. Open **Settings → API keys**\n2. Create a key; for search only, set its scope to `documents.search`\n3. Copy the key, which starts with `ol_api_`',
			helpUrl: { path: '/settings/api-keys', label: 'Open Outline API keys' }
		})
	],

	// A search rather than auth.info, which a key scoped to documents.search
	// can't call. Older versions refuse an empty query.
	test: {
		path: SEARCH,
		method: 'POST',
		body: { query: 'holm', limit: 1 },
		rejected: (res) =>
			res.status === 403
				? 'API key can’t search — give it the documents.search scope, or no scopes for full access'
				: 'API key rejected — check that it is valid and not expired'
	},

	searchProviders: {
		documents: {
			label: 'Documents',
			kind: 'document',
			async query({ api, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				const data = await api.post(SEARCH, {
					query: trimmed,
					limit: Math.min(limit || 10, 25),
					// Without it archived documents come back too. Deprecated for
					// `filters`, which older versions don't have.
					statusFilter: ['published', 'draft']
				});
				return {
					results: (data?.data || []).filter((hit) => hit?.document?.id).map(({ document: doc, context }) => ({
						id: doc.id,
						title: doc.title || 'Untitled',
						subtitle: [formatDate(doc.updatedAt), snippet(context)].filter(Boolean).join(' · ').slice(0, 120),
						// `path` replaced `url`; older versions send only `url`.
						href: `${api.base}${doc.path || doc.url || `/doc/${doc.id}`}`,
						openLabel: 'Open in Outline'
					})),
					more: `${api.base}/search/${encodeURIComponent(trimmed)}`
				};
			}
		}
	}
});

// The text around the match, which Outline marks with <b>.
function snippet(context) {
	return (context || '').replace(/<\/?b>/g, '').replace(/\s+/g, ' ').trim();
}

function formatDate(iso) {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return '';
	return d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}
