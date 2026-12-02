// Mealie integration.
//
// Surfaces:
//   - searchProviders.recipes — searches recipes by name, description and
//     ingredients
//   - details — a recipe in full: its photo, ingredients and steps
//
// Auth is a per-user API token sent as a bearer token.

const ITEM_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

/** @type {import('./_types.js').IntegrationFile} */
export default ({ auth, fields, image }) => ({
	contract: 1,
	id: 'mealie',
	name: 'Mealie',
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
			kind: 'recipe',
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
						openLabel: 'Open in Mealie',
						detail: ITEM_ID.test(recipe.id || '') ? { id: recipe.id } : undefined
					})),
					more: `${api.base}/g/${group}?${new URLSearchParams({ search: trimmed })}`
				};
			}
		}
	},

	/**
	 * A recipe in full: the photo across the top, its times, source and
	 * rating, then the ingredients and steps, each with Mealie's section titles.
	 */
	async details({ api, proxyUrl, params }) {
		if (!ITEM_ID.test(params?.id || '')) return null;
		const recipe = await api.get(`/api/recipes/${params.id}`);
		return {
			title: recipe.name || 'Untitled',
			backdrop: recipe.image ? proxyUrl('photo', params.id) : undefined,
			facts: [
				'Mealie',
				recipe.totalTime || '',
				recipe.prepTime ? `Prep ${recipe.prepTime}` : '',
				recipe.performTime || recipe.cookTime ? `Cook ${recipe.performTime || recipe.cookTime}` : '',
				sourceOf(recipe.orgURL)
			].filter(Boolean),
			rating: recipe.rating || null,
			genres: [...(recipe.recipeCategory || []), ...(recipe.tags || [])].map((t) => t?.name).filter(Boolean),
			recipe: {
				servings: servingsOf(recipe),
				ingredients: (recipe.recipeIngredient || []).flatMap((ing) => {
					const text = ing.display || ing.note || ing.originalText || '';
					return [ing.title && { section: ing.title }, text && { text }].filter(Boolean);
				}),
				// Mealie's step title starts a section; its summary leads the step.
				steps: (recipe.recipeInstructions || []).flatMap((step) => [
					step.title && { section: step.title },
					step.text && { title: step.summary || '', text: step.text }
				]).filter(Boolean)
			}
		};
	},

	proxy: {
		image: image({
			match: ITEM_ID,
			path: (id) => `/api/media/recipes/${id}/images/min-original.webp`,
			cacheControl: 'private, max-age=86400'
		}),
		// The detail view's photo, at full size.
		photo: image({
			match: ITEM_ID,
			path: (id) => `/api/media/recipes/${id}/images/original.webp`,
			cacheControl: 'private, max-age=86400'
		})
	}
});

// "From vegrecipes.example.com", for a recipe imported from the web.
function sourceOf(url) {
	try {
		const u = new URL(url);
		return /^https?:$/.test(u.protocol) ? `From ${u.host.replace(/^www\./, '')}` : '';
	} catch {
		return '';
	}
}

// "for 4", or what it makes ("makes 6 cups") when it isn't counted in servings.
function servingsOf(recipe) {
	if (recipe.recipeServings > 0) return `for ${recipe.recipeServings}`;
	const makes = [recipe.recipeYieldQuantity > 0 ? recipe.recipeYieldQuantity : '', recipe.recipeYield || ''].join(' ').trim();
	return makes ? `makes ${makes}` : '';
}
