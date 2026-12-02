// Papra integration.
//
// Surfaces:
//   - searchProviders.documents — searches documents by name and content

// Papra organization IDs look like org_ followed by lowercase letters and digits.
const ORG_ID = /^org_[a-z0-9]+$/;

function formatDate(iso) {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return '';
	return d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields }) => ({
	contract: 1,
	id: 'papra',
	name: 'Papra',
	icon: 'di:papra',
	shortcut: 'papra',
	description: 'Document management with full-text search',
	auth: auth.bearer('token'),

	configSchema: [
		fields.url('Papra'),
		fields.secret('token', 'API Token', {
			help: '1. Open **your User Account → API Keys**\n2. Click **Create API Key** and select only read permissions\n3. Click **Create API Key** and copy the value',
			helpUrl: { path: '/api-keys', label: 'Open Papra settings' }
		}),
		fields.text('organization', 'Organization ID', { help: '1. In Papra URL copy the **org_ value**' })
	],

	test: {
		path: '/api/organizations/{organization}/documents/statistics',
		check: (config) => (ORG_ID.test(config.organization) ? null : 'Organization ID should look like org_… (copy it from the Papra URL)'),
		rejected: 'Token rejected — check that it is a valid API token',
		ok: (data) => {
			const count = data?.organizationStats?.documentsCount ?? 0;
			return `Connected — ${count} document${count !== 1 ? 's' : ''} in library`;
		}
	},

	searchProviders: {
		documents: {
			label: 'Documents',
			async query({ api, config, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed || !ORG_ID.test(config.organization || '')) return { results: [] };
				const org = encodeURIComponent(config.organization);
				const data = await api.get(`/api/organizations/${org}/documents`, {
					query: { pageIndex: 0, pageSize: Math.min(limit || 10, 25), searchQuery: trimmed }
				});
				return {
					results: (data?.documents || []).map((doc) => ({
						id: String(doc.id),
						title: doc.name || `Document #${doc.id}`,
						// The date on the document, else when it was added.
						subtitle: formatDate(doc.documentDate) || formatDate(doc.createdAt),
						href: `${api.base}/organizations/${org}/documents/${encodeURIComponent(doc.id)}`,
						meta: { kind: 'document' }
					})),
					more: `${api.base}/organizations/${org}/documents?${new URLSearchParams({ query: trimmed })}`
				};
			}
		}
	}
});
