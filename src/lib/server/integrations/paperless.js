// Paperless-ngx integration.
//
// Surfaces:
//   - searchProviders.documents — searches documents via full-text query API
//   - details — a document's first page, facts and tags, with Download
//   - proxy.file — the document itself, as Download saves it

import { fileType, formatDay } from './files.js';

// Paperless document ids are integers.
const DOC_ID = /^\d+$/;

// Paperless gives a document's correspondent, type and tags as ids. Their
// names are looked up per token and kept for a few minutes, so opening one
// document after another asks for each name once.
const nameCache = new Map();
const NAME_CACHE_TTL_MS = 5 * 60_000; // 5 minutes
const NAME_CACHE_MAX = 2000;

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image, download }) => ({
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
			kind: 'document',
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
						openLabel: 'Open in Paperless',
						detail: { id: String(doc.id) }
					})),
					more: `${api.base}/documents?${new URLSearchParams({ query: trimmed })}`
				};
			}
		}
	},

	/**
	 * A document: its first page, who sent it, its type, date, pages and file
	 * type, and its tags. `page_count` is null before Paperless 2.13, so pages
	 * drop out there. Download saves the archived PDF when Paperless made one,
	 * else the original, the same file Paperless's own Download gives.
	 */
	async details({ api, config, proxyUrl, params }) {
		const id = String(params?.id ?? '');
		if (!DOC_ID.test(id)) return null;
		const doc = await api.get(`/api/documents/${id}/`);
		const [correspondent, type, ...tags] = await Promise.all([
			nameOf(api, config, 'correspondents', doc.correspondent),
			nameOf(api, config, 'document_types', doc.document_type),
			...(doc.tags || []).map((tag) => nameOf(api, config, 'tags', tag))
		]);
		const pages = doc.page_count;
		const file = doc.archived_file_name || doc.original_file_name || '';
		return {
			title: doc.title || `Document #${id}`,
			thumbnail: proxyUrl('thumbnail', id),
			fields: [
				{ label: 'From', value: correspondent },
				{ label: 'Type', value: type },
				{ label: 'Created', value: formatDay(doc.created) },
				{ label: 'Pages', value: pages ? String(pages) : '' },
				{ label: 'File', value: doc.archived_file_name ? 'PDF' : fileType(doc.mime_type, file) }
			].filter((f) => f.value),
			genres: tags.filter(Boolean),
			download: { href: proxyUrl('file', id), name: file || undefined }
		};
	},

	proxy: {
		thumbnail: image({ match: DOC_ID, path: (id) => `/api/documents/${id}/thumb/` }),
		file: download({ match: DOC_ID, path: (id) => `/api/documents/${id}/download/` })
	}
});

// The name of a correspondent, document type or tag, '' when it has none or
// this token can't read it: a missing name leaves the document's view whole.
async function nameOf(api, config, kind, id) {
	if (!Number.isInteger(id)) return '';
	const key = `${config.url}:${config.token}:${kind}:${id}`;
	const cached = nameCache.get(key);
	if (cached && Date.now() < cached.expiresAt) return cached.name;
	const item = await api.get(`/api/${kind}/${id}/`).catch(() => null);
	if (!item) return '';
	if (nameCache.size >= NAME_CACHE_MAX) nameCache.clear();
	nameCache.set(key, { name: item.name || '', expiresAt: Date.now() + NAME_CACHE_TTL_MS });
	return item.name || '';
}

// Strip <span> highlight tags from Paperless search hit highlights
function stripHighlightTags(highlights) {
	if (!highlights) return '';
	return highlights.replace(/<\/?span[^>]*>/g, '').trim().slice(0, 120);
}
