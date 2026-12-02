// What GitHub and Gitea rows share: the icon says repo, issue or PR, and its
// colour says the state, so the row reads at a glance without a type word.
// Also the one-search-per-query cache both put in front of their issue search.

// GitHub's own state colours: open green, merged purple, closed red.
export const STATE_COLORS = { Open: '#3fb950', Merged: '#a371f7', Closed: '#f85149' };

export function issueKind(pr, status) {
	if (!pr) return status === 'Closed' ? 'issue-closed' : 'issue';
	return status === 'Merged' ? 'pr-merged' : status === 'Closed' ? 'pr-closed' : 'pr';
}

export function repoRow(r, stars) {
	return {
		id: `repo:${r.id}`,
		title: r.full_name,
		subtitle: [r.description, r.language, stars ? `★ ${stars}` : '']
			.filter(Boolean)
			.join(' · ')
			.slice(0, 120),
		href: r.html_url,
		meta: { kind: 'repo', status: r.private ? 'Private' : r.archived ? 'Archived' : '' }
	};
}

export function issueRow(it, repo, merged) {
	const pr = it.pull_request;
	const status = merged ? 'Merged' : it.state === 'closed' ? 'Closed' : 'Open';
	return {
		id: `issue:${it.id}`,
		title: it.title,
		subtitle: [`${repo}#${it.number}`, `updated ${shortDate(it.updated_at)}`].join(' · '),
		href: it.html_url,
		meta: { kind: issueKind(!!pr, status), color: STATE_COLORS[status], status }
	};
}

/** The latest `n` of a list of issues, by `updated_at`. */
export function latest(items, n) {
	return [...items].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).slice(0, n);
}

const ISSUE_CACHE_TTL_MS = 60_000;
const MAX_ISSUE_CACHE_ENTRIES = 200;

/**
 * One issue search per key (token and query) for a minute, whichever
 * sections ask for it: sections that ask while the cache is cold join the
 * search already running.
 */
export function issueCache() {
	const cache = new Map(); // key → { items, expiresAt }
	const inFlight = new Map();
	return (key, load) => {
		const cached = cache.get(key);
		if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.items);
		let pending = inFlight.get(key);
		if (!pending) {
			pending = load()
				.then((items) => {
					if (cache.size >= MAX_ISSUE_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
					cache.set(key, { items, expiresAt: Date.now() + ISSUE_CACHE_TTL_MS });
					return items;
				})
				.finally(() => inFlight.delete(key));
			inFlight.set(key, pending);
		}
		return pending;
	};
}

function shortDate(iso) {
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
