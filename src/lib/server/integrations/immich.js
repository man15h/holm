// Immich integration.
//
// Surfaces:
//   - searchProviders.photos — POSTs to /api/search/smart, returns thumbnails
//   - details — the whole photo, when and where it was taken, its people, with Download
//   - proxy.thumbnail — the photos' thumbnails, fetched with the user's key
//   - proxy.original — the original file, as Download saves it (needs asset.download)

import { fileType, formatDay, formatSize } from './files.js';

// Immich asset ids are UUIDs.
const ASSET_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIZES = new Set(['thumbnail', 'preview', 'fullsize']);
const SCOPES = 'user.read, asset.read, asset.view and asset.download';

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image, download }) => ({
	contract: 1,
	id: 'immich',
	name: 'Immich',
	shortcut: 'photos',
	description: 'Photo library with smart search',
	auth: auth.header('x-api-key', 'apiKey'),

	configSchema: [
		fields.url('Immich'),
		fields.apiKey({
			help: '1. Open **Account Settings → API Keys**\n2. Click **New API Key** and give it a name\n3. Enable scopes: `user.read`, `asset.read`, `asset.view`, `asset.download`\n4. Copy the key and paste it here',
			helpUrl: { path: '/user-settings?isOpen=api-keys', label: 'Get your API key' }
		})
	],

	// /api/users/me confirms the key is valid AND has user.read. A key missing
	// a scope gets a 403 like "Missing required permission: user.read", shown
	// verbatim so users know which box to tick.
	test: {
		path: '/api/users/me',
		rejected: async (res) => {
			const detail = await readImmichError(res);
			if (res.status === 401) return detail || 'API key rejected by Immich';
			return detail
				? `${detail}. Re-create your API key in Immich with ${SCOPES} enabled.`
				: `API key is missing required permissions. Enable ${SCOPES} in Immich.`;
		},
		ok: (me) => `Connected as ${me?.email || me?.name || 'Immich user'}`
	},

	searchProviders: {
		photos: {
			label: 'Photos',
			kind: 'photo',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				const data = await api.post('/api/search/smart', { query: trimmed, size: Math.min(limit || 20, 50) });
				return {
					results: (data?.assets?.items || []).map((asset) => ({
						id: asset.id,
						title: asset.originalFileName || asset.id,
						// 256×256, ~20 KB: search results are small tiles.
						thumbnail: proxyUrl('thumbnail', asset.id, { size: 'thumbnail' }),
						href: `${api.base}/photos/${asset.id}`,
						openLabel: 'Open in Immich',
						...(ASSET_ID.test(asset.id || '') ? { detail: { id: asset.id } } : {}),
						meta: { takenAt: asset.fileCreatedAt || asset.localDateTime || null }
					})),
					more: `${api.base}/search?${new URLSearchParams({ query: JSON.stringify({ query: trimmed }) })}`
				};
			}
		}
	},

	/**
	 * A photo or video: the whole picture (the preview size, uncropped), when
	 * it was taken in its own local time, where, its type, size and pixels,
	 * and the people named in it. Faces would need person.read, so people
	 * show as initials. Download saves the original, which needs a key made
	 * with asset.download: keys made before Holm asked for it are refused,
	 * and the view says how to make a new one.
	 */
	async details({ api, proxyUrl, params }) {
		const id = params?.id;
		if (!ASSET_ID.test(id || '')) return null;
		const asset = await api.get(`/api/assets/${id}`);
		const exif = asset?.exifInfo || {};
		const [width, height] = [exif.exifImageWidth, exif.exifImageHeight];
		return {
			title: asset?.originalFileName || id,
			photo: proxyUrl('thumbnail', id, { size: 'preview' }),
			fields: [
				{ label: 'Taken', value: formatDay(asset?.localDateTime || asset?.fileCreatedAt, { time: true }) },
				{ label: 'Place', value: [exif.city, exif.country].filter(Boolean).join(', ') },
				{ label: 'Camera', value: [exif.make, exif.model].filter(Boolean).join(' ') },
				{
					label: 'File',
					value: [fileType(asset?.originalMimeType, asset?.originalFileName), formatSize(exif.fileSizeInByte), width && height ? `${width} × ${height}` : ''].filter(Boolean).join(' · ')
				}
			].filter((f) => f.value),
			people: (asset?.people || []).map((person) => person?.name).filter(Boolean),
			download: {
				href: proxyUrl('original', id),
				name: asset?.originalFileName || undefined,
				label: 'Download original',
				refused: 'Immich refused the download. Re-create the API key in Immich with asset.download turned on, then paste it in Holm’s Immich settings.'
			}
		};
	},

	proxy: {
		original: download({ match: ASSET_ID, path: (id) => `/api/assets/${encodeURIComponent(id)}/original` }),
		thumbnail: image({
			match: ASSET_ID,
			path: (id, query) => {
				const size = SIZES.has(query.get('size')) ? query.get('size') : 'preview';
				return `/api/assets/${encodeURIComponent(id)}/thumbnail?size=${size}`;
			}
		})
	}
});

// Immich returns { message, error, statusCode } JSON for API errors.
async function readImmichError(res) {
	try {
		const body = await res.json();
		return body?.message || body?.error || '';
	} catch {
		return '';
	}
}
