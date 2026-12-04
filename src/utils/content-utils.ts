import { type CollectionEntry, getCollection } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { getCategoryUrl } from "@utils/url-utils.ts";

// // Retrieve posts and sort them by publication date
async function getRawSortedPosts() {
	const allBlogPosts = await getCollection("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});

	const sorted = allBlogPosts.sort((a, b) => {
		const dateA = new Date(a.data.published);
		const dateB = new Date(b.data.published);
		return dateB.getTime() - dateA.getTime() || a.slug.localeCompare(b.slug);
	});
	return sorted;
}

export async function getSortedPosts() {
	const sorted = await getRawSortedPosts();

	for (let i = 1; i < sorted.length; i++) {
		sorted[i].data.nextSlug = sorted[i - 1].slug;
		sorted[i].data.nextTitle = sorted[i - 1].data.title;
	}
	for (let i = 0; i < sorted.length - 1; i++) {
		sorted[i].data.prevSlug = sorted[i + 1].slug;
		sorted[i].data.prevTitle = sorted[i + 1].data.title;
	}

	return sorted;
}
export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
};
export async function getSortedPostsList(): Promise<PostForList[]> {
	const sortedFullPosts = await getRawSortedPosts();

	// delete post.body
	const sortedPostsList = sortedFullPosts.map((post) => ({
		slug: post.slug,
		data: post.data,
	}));

	return sortedPostsList;
}
export type Tag = {
	name: string;
	count: number;
};

export async function getTagList(): Promise<Tag[]> {
	const allBlogPosts = await getCollection<"posts">("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});

	const countMap: { [key: string]: number } = {};
	allBlogPosts.forEach((post: { data: { tags: string[] } }) => {
		post.data.tags.forEach((tag: string) => {
			if (!countMap[tag]) countMap[tag] = 0;
			countMap[tag]++;
		});
	});

	// sort tags
	const keys: string[] = Object.keys(countMap).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	return keys.map((key) => ({ name: key, count: countMap[key] }));
}

export type Category = {
	name: string;
	count: number;
	url: string;
};

export async function getCategoryList(): Promise<Category[]> {
	const allBlogPosts = await getCollection<"posts">("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});
	const count: { [key: string]: number } = {};
	allBlogPosts.forEach((post: { data: { category: string | null } }) => {
		if (!post.data.category) {
			const ucKey = i18n(I18nKey.uncategorized);
			count[ucKey] = count[ucKey] ? count[ucKey] + 1 : 1;
			return;
		}

		const categoryName =
			typeof post.data.category === "string"
				? post.data.category.trim()
				: String(post.data.category).trim();

		count[categoryName] = count[categoryName] ? count[categoryName] + 1 : 1;
	});

	const lst = Object.keys(count).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	const ret: Category[] = [];
	for (const c of lst) {
		ret.push({
			name: c,
			count: count[c],
			url: getCategoryUrl(c),
		});
	}
	return ret;
}

/**
 * Series key = the numbered top-level folder a post lives in, e.g. "01-基础篇-Python基础".
 * A hand-written table of contents (file named 目录.md / toc.md / index.md) lives in
 * the folder but is not a chapter, so it has no series key.
 */
export function getSeriesKey(entryId: string): string | null {
	const [first, ...rest] = entryId.split("/");
	if (!rest.length || !/^\d{2}-/.test(first)) return null;
	const file = rest[rest.length - 1].replace(/\.mdx?$/i, "").toLowerCase();
	return ["目录", "toc", "index"].includes(file) ? null : first;
}

export type Series = {
	key: string;
	order: string;
	posts: PostForList[];
	/** Earliest chapter, i.e. where a reader should start. */
	first: PostForList;
	updated: Date;
};

/** Series ordered by folder number, chapters ordered by file name (第01章, 第02章 …). */
let seriesCache: Promise<Series[]> | undefined;
export function getSeriesList(): Promise<Series[]> {
	// Every post page asks for its series; computing it once per build avoids
	// re-reading and re-sorting the whole collection ~70 times. Dev keeps it
	// fresh so edited posts show up without a restart.
	if (!import.meta.env.PROD) return buildSeriesList();
	seriesCache ??= buildSeriesList();
	return seriesCache;
}
async function buildSeriesList(): Promise<Series[]> {
	const all = await getCollection("posts", ({ data }) =>
		import.meta.env.PROD ? data.draft !== true : true,
	);
	const groups = new Map<string, typeof all>();
	for (const post of all) {
		const key = getSeriesKey(post.id);
		if (!key) continue;
		groups.set(key, [...(groups.get(key) ?? []), post]);
	}
	return [...groups.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, entries]) => {
			const posts = entries
				.sort((a, b) => a.id.localeCompare(b.id, "zh-CN", { numeric: true }))
				.map((p) => ({ slug: p.slug, data: p.data }));
			const updated = new Date(
				Math.max(
					...posts.map((p) =>
						new Date(p.data.updated ?? p.data.published).getTime(),
					),
				),
			);
			return { key, order: key.slice(0, 2), posts, first: posts[0], updated };
		});
}

/** Position of a post inside its series, or null for standalone posts. */
export async function getSeriesContext(entryId: string, slug: string) {
	const key = getSeriesKey(entryId);
	if (!key) return null;
	const series = (await getSeriesList()).find((s) => s.key === key);
	if (!series) return null;
	const index = series.posts.findIndex((p) => p.slug === slug);
	if (index < 0) return null;
	return {
		key,
		index,
		total: series.posts.length,
		prev: series.posts[index - 1] ?? null,
		next: series.posts[index + 1] ?? null,
	};
}

/** Newest activity first, using `updated` when present. */
export async function getRecentlyUpdatedPosts(limit: number) {
	const posts = await getSortedPostsList();
	const stamp = (p: PostForList) =>
		new Date(p.data.updated ?? p.data.published).getTime();
	return [...posts]
		.sort((a, b) => stamp(b) - stamp(a) || a.slug.localeCompare(b.slug))
		.slice(0, limit);
}
