// Papra integration.
//
// Surfaces:
//   - searchProviders.documents — searches documents by name and content
//   - details — a document's facts and tags, with Download (Papra's API has
//     no thumbnail or preview, so the view shows the document icon)
//   - proxy.file — the document itself, as Download saves it

import { fileType, formatDay, formatSize } from './files.js';

// Papra organization IDs look like org_ followed by lowercase letters and digits.
const ORG_ID = /^org_[a-z0-9]+$/;
// Document IDs likewise, with doc_.
const DOC_ID = /^doc_[a-z0-9]+$/;

function formatDate(iso) {
	const d = iso ? new Date(iso) : null;
	if (!d || Number.isNaN(d.getTime())) return '';
	return d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, download }) => ({
	contract: 1,
	id: 'papra',
	name: 'Papra',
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
			kind: 'document',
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
						openLabel: 'Open in Papra',
						...(DOC_ID.test(doc.id || '') ? { detail: { id: doc.id } } : {})
					})),
					more: `${api.base}/organizations/${org}/documents?${new URLSearchParams({ query: trimmed })}`
				};
			}
		}
	},

	/** A document: when it was added, its type and size, and its tags. Papra has no pages or correspondent. */
	async details({ api, config, proxyUrl, params }) {
		const id = params?.id;
		if (!DOC_ID.test(id || '') || !ORG_ID.test(config.organization || '')) return null;
		const { document: doc } = await api.get(`/api/organizations/${config.organization}/documents/${id}`);
		return {
			title: doc?.name || `Document ${id}`,
			fields: [
				{ label: 'Added', value: doc?.createdAt ? formatDay(doc.createdAt) : '' },
				{ label: 'File', value: [fileType(doc?.mimeType, doc?.name), formatSize(doc?.originalSize)].filter(Boolean).join(' · ') }
			].filter((f) => f.value),
			genres: (doc?.tags || []).map((tag) => tag?.name).filter(Boolean),
			download: { href: proxyUrl('file', id), name: doc?.name || undefined }
		};
	},

	proxy: {
		// Papra sends every file as octet-stream, named, as an attachment.
		file: download({
			match: DOC_ID,
			path: (id, query, config) => `/api/organizations/${encodeURIComponent(config.organization || '')}/documents/${id}/file`
		})
	}
});
