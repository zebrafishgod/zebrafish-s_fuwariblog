export type IndexPost = {
	url: string;
	title: string;
	description: string;
	tags: string[];
	category: string;
};

export type Hit = { url: string; title: string; excerpt: string; score: number };

const normalize = (value: string) => value.normalize("NFKC").toLocaleLowerCase();

export function splitTerms(query: string): string[] {
	return normalize(query).trim().split(/\s+/).filter(Boolean);
}

/**
 * Instant metadata search. Every term must match somewhere; a title hit
 * outranks category/tag, which outranks a description hit.
 */
export function searchIndex(
	index: IndexPost[],
	query: string,
	limit = 8,
): Hit[] {
	const terms = splitTerms(query);
	if (!terms.length) return [];
	const hits: Hit[] = [];
	for (const post of index) {
		const title = normalize(post.title);
		const meta = normalize([post.category, ...post.tags].join(" "));
		const description = normalize(post.description);
		let score = 0;
		let matched = true;
		for (const term of terms) {
			if (title.includes(term)) score += title.startsWith(term) ? 12 : 10;
			else if (meta.includes(term)) score += 5;
			else if (description.includes(term)) score += 2;
			else {
				matched = false;
				break;
			}
		}
		if (matched)
			hits.push({
				url: post.url,
				title: post.title,
				excerpt: post.description,
				score,
			});
	}
	return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Merge ranked lists, keeping the first occurrence of each URL. */
export function mergeHits(...lists: Hit[][]): Hit[] {
	const seen = new Set<string>();
	return lists.flat().filter((hit) => {
		const key = hit.url.replace(/\/$/, "");
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

export type Segment = { text: string; mark: boolean };

/** Split text into segments so matched terms can be highlighted without innerHTML. */
export function highlight(text: string, query: string): Segment[] {
	const terms = splitTerms(query);
	if (!terms.length || !text) return [{ text, mark: false }];
	const escaped = terms
		.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
		.join("|");
	const pattern = new RegExp(`(${escaped})`, "giu");
	return text
		.split(pattern)
		.filter(Boolean)
		.map((part) => ({ text: part, mark: terms.includes(normalize(part)) }));
}
