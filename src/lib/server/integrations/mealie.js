// Mealie integration.
//
// Surfaces:
//   - searchProviders.recipes — searches recipes by name, description and
//     ingredients
//
// Auth is a per-user API token sent as a bearer token.

const ITEM_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'mealie',
	name: 'Mealie',
	icon: 'di:mealie',
	shortcut: 'r',
	description: 'Recipe manager — search your recipes',
	auth: auth.bearer('apiKey'),

	configSchema: [
		fields.url('Mealie'),
		fields.secret('apiKey', 'API Token', {
			help: '1. Click your **profile** → **API Tokens**\n2. Name a token and click **Generate**\n3. Copy the token — it is shown once',
			helpUrl: { path: '/user/profile/api-tokens', label: 'Open Mealie API tokens' }
		})
	],

	test: {
		path: '/api/users/self',
		rejected: 'API token rejected — check that it is valid',
		ok: (me) => `Signed in as ${me?.username || 'Mealie user'}`
	},

	searchProviders: {
		recipes: {
			label: 'Recipes',
			async query({ api, proxyUrl, query, limit }) {
				const trimmed = (query || '').trim();
				if (!trimmed) return { results: [] };
				// Recipe links carry the user's group slug, which only /users/self has.
				const [data, me] = await Promise.all([
					api.get('/api/recipes', { query: { search: trimmed, page: 1, perPage: Math.min(limit || 10, 25) } }),
					api.get('/api/users/self').catch(() => null)
				]);
				const group = encodeURIComponent(me?.groupSlug || 'home');
				const items = (data?.items || []).filter((r) => r?.slug);
				return {
					results: items.map((recipe) => ({
						id: String(recipe.id || recipe.slug),
						title: recipe.name || 'Untitled',
						subtitle: (recipe.description || '').slice(0, 120),
						thumbnail: recipe.image && ITEM_ID.test(recipe.id || '') ? proxyUrl('image', recipe.id) : undefined,
						href: `${api.base}/g/${group}/r/${encodeURIComponent(recipe.slug)}`,
						meta: { kind: 'recipe' }
					})),
					more: `${api.base}/g/${group}?${new URLSearchParams({ search: trimmed })}`
				};
			}
		}
	},

	proxy: {
		image: image({
			match: ITEM_ID,
			path: (id) => `/api/media/recipes/${id}/images/min-original.webp`,
			cacheControl: 'private, max-age=86400'
		})
	}
});
