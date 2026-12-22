import { readFile } from 'node:fs/promises';

// Module hooks that let node:test import SvelteKit server routes: `$lib/`
// is src/lib, and `$app/environment` says dev, so a request can name its
// user with ?user=&groups= (session.js). Registered by the tests that need
// it: register('../helpers/kitAlias.js', import.meta.url) from tests/integrations/.
// It also loads what Vite does and Node doesn't: a file as text (`?raw`),
// and package.json by its named exports.

const PACKAGE = new URL('../../package.json', import.meta.url).href;
const LIB = new URL('../../src/lib/', import.meta.url);
const ENVIRONMENT = 'data:text/javascript,export const dev = true; export const browser = false; export const building = false;';

export async function resolve(specifier, context, next) {
	if (specifier.startsWith('$lib/')) return next(new URL(specifier.slice('$lib/'.length), LIB).href, context);
	if (specifier === '$app/environment') return { url: ENVIRONMENT, shortCircuit: true };
	return next(specifier, context);
}

export async function load(url, context, next) {
	if (url.endsWith('?raw')) {
		const text = await readFile(new URL(url.slice(0, -'?raw'.length)), 'utf8');
		return { format: 'module', source: `export default ${JSON.stringify(text)};`, shortCircuit: true };
	}
	if (url === PACKAGE && context.importAttributes?.type !== 'json') {
		const { version } = JSON.parse(await readFile(new URL(url), 'utf8'));
		return { format: 'module', source: `export const version = ${JSON.stringify(version)};`, shortCircuit: true };
	}
	return next(url, context);
}
