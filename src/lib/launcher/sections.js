// Orders the search bar's per-provider sections, folds video results
// into one shelf and, in a search across every app, keeps what isn't the
// user's own small. Sections come from SearchBar: { id, label, layout,
// kind, shelf, loading, error, items, max, moreItems }, with every result the
// app sent in `items`; capSection cuts them to `max` once they're filtered.

import { resultType } from '../integrations/resultTypes.js';

// The words of a title or a query: lower case, letters and digits only, so
// "Rivian's" holds "rivian".
function words(text) {
	return (text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

// Every word typed starts a word of the title.
export function holdsEvery(query, title) {
	const t = words(title);
	return words(query).every((q) => t.some((w) => w.startsWith(q)));
}

// One word typed or more starts a word of the title.
function holdsSome(query, title) {
	const t = words(title);
	return words(query).some((q) => t.some((w) => w.startsWith(q)));
}

// The words typed, side by side and in order ("El Camino: A Breaking Bad
// Movie" for "breaking bad", not "Bad News Bears"). The last may be unfinished.
export function holdsPhrase(query, title) {
	const q = words(query);
	const t = words(title);
	if (!q.length) return false;
	for (let i = 0; i + q.length <= t.length; i++) {
		if (q.every((w, j) => (j === q.length - 1 ? t[i + j].startsWith(w) : t[i + j] === w))) return true;
	}
	return false;
}

// A result is the user's own unless its kind is shown small in plain search
// (YouTube, articles, photos) or it's a film they can only request.
function isOwn(section, item) {
	if (resultType(section.kind).plain) return false;
	return section.shelf !== 'video' || !!item.play || !item.showDetail;
}

// The top hit, Spotlight-style, only when one result clearly wins. From the
// user's own apps: the one title that holds every word typed; two or more
// and nothing is. From elsewhere (YouTube, Seerr, articles): only a title
// that is exactly the query, and only when nothing of the user's own came
// back. Null otherwise.
export function topHit(query, sections) {
	if ((query || '').trim().length < 3) return null;
	const own = [];
	const other = [];
	for (const s of sections) {
		for (const item of s.items) {
			if (item.more) continue;
			(isOwn(s, item) ? own : other).push({ item, section: s });
		}
	}
	const mine = own.filter((h) => holdsEvery(query, h.item.title));
	if (mine.length === 1) return mine[0];
	if (own.length) return null;
	const q = words(query).join(' ');
	return other.find((h) => words(h.item.title).join(' ') === q) || null;
}

// The first `max` items, then the section's "More in …" cards when some were
// cut. A section without `max` shows in full.
export function capSection(section) {
	if (!section.max || section.items.length <= section.max) return section;
	return { ...section, items: [...section.items.slice(0, section.max), ...(section.moreItems || [])] };
}

export function arrangeProviderSections(sections) {
	const provSections = [...sections];
	// Providers with shelf: 'video' (Jellyfin, Plex, Seerr) share one
	// "Movies & TV" shelf: what you can play, then what you can request,
	// then what's already requested. Only movies and shows move (they're
	// the ones with a detail view); albums and artists stay in their
	// provider's row.
	const mediaSections = provSections.filter((s) => s.shelf === 'video');
	if (mediaSections.length > 1) {
		const isTitle = (it) => it.showDetail;
		const seen = new Set();
		const titles = [
			...mediaSections.flatMap((s) => s.items.filter((it) => isTitle(it) && it.play)),
			...mediaSections.flatMap((s) => s.items.filter((it) => isTitle(it) && !it.play && !it.request?.done)),
			...mediaSections.flatMap((s) => s.items.filter((it) => isTitle(it) && !it.play && it.request?.done))
		].filter((it) => {
			// Seerr already folds its own duplicates; this catches the same
			// film on both Jellyfin and Plex. The playable copy comes first.
			if (!it.tmdb) return true;
			if (seen.has(it.tmdb)) return false;
			seen.add(it.tmdb);
			return true;
		});
		const shelf = {
			id: 'p-media',
			label: 'Movies & TV',
			shelf: 'video',
			layout: resultType('media').layout,
			kind: 'media',
			loading: mediaSections.some((s) => s.loading),
			// A rejected key already names its app, and keeps its Configure.
			error: mediaSections.filter((s) => s.error).map((s) => (s.configure ? s.error : `${s.label}: ${s.error}`)).join(' · '),
			configure: mediaSections.find((s) => s.error && s.configure)?.configure || null,
			items: titles,
			// As many as its apps showed apart, and the More card of each that
			// sent more than its share.
			max: mediaSections.reduce((n, s) => n + (s.max || 0), 0) || undefined,
			moreItems: mediaSections.filter((s) => s.max && s.items.length > s.max).flatMap((s) => s.moreItems || [])
		};
		provSections.splice(provSections.indexOf(mediaSections[0]), 0, shelf);
		for (const s of mediaSections) {
			const rest = s.items.filter((it) => !it.showDetail);
			// What's left is music (albums, artists, songs): same cards as Navidrome.
			if (rest.length) Object.assign(s, { layout: 'tracks', items: rest, max: 6, moreItems: [], loading: false, error: '' });
			else provSections.splice(provSections.indexOf(s), 1);
		}
	}
	// Each kind's place is its `order` in resultTypes.js.
	provSections.sort((a, b) => resultType(a.kind).order - resultType(b.kind).order);
	return provSections;
}

// A search across every app keeps the user's own results in full and the
// rest small (`plain` in resultTypes.js). Returns the sections to show, the
// `lines` that stand for what was cut, in the order the "More for …" block
// lists them, and the apps that `failed`, which leave the order for one line
// each at the bottom, and whether any app is still `loading`, since a section
// that is loading with nothing yet isn't in `sections`. A line is { section, kind, count, reason, integrationId }:
//   apart  films Seerr found without the words side by side
//   none   videos, none with a word typed in its title
//   more   articles past the first three title matches
//   text   articles that match only in their text
//   show   photos, offered in place (`shown` lists the sections opened)
export function arrangePlainSearch(query, sections, shown = new Set()) {
	const failed = sections.filter((s) => s.error);
	const loading = sections.some((s) => !s.error && s.loading);
	const kept = [];
	const lines = [];
	for (const s of arrangeProviderSections(sections.filter((s) => !s.error))) {
		const items = s.items;
		const plain = shown.has(s.id) ? null : resultType(s.kind).plain;
		const line = (count, reason, from = s) => lines.push({ section: s, kind: s.kind, count, reason, integrationId: from.integrationId });
		if (plain === 'line') {
			line(items.length, 'show');
		} else if (plain === 'row') {
			if (!items.length || items.some((i) => holdsSome(query, i.title))) kept.push(s);
			else line(items.length, 'none');
		} else if (plain === 'few') {
			const matches = items.filter((i) => holdsEvery(query, i.title));
			const inText = items.length - matches.length;
			if (matches.length) kept.push({ ...s, items: matches.slice(0, 3) });
			if (matches.length > 3) line(matches.length - 3 + inText, 'more');
			else if (inText) line(inText, 'text');
		} else if (s.shelf === 'video') {
			// Movies & TV: the user's library in full, then what Seerr found
			// with the words side by side.
			const cut = items.filter((i) => !isOwn(s, i) && !holdsPhrase(query, i.title));
			const rest = s.items.filter((i) => !cut.includes(i));
			if (rest.length) kept.push({ ...s, items: rest });
			if (cut.length) line(cut.length, 'apart', cut[0]);
		} else {
			kept.push(s);
		}
	}
	// The photos line goes last, next to the web search.
	lines.sort((a, b) => (a.reason === 'show') - (b.reason === 'show'));
	return { sections: kept, lines, failed, loading };
}
