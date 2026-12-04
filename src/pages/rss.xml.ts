import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { siteConfig } from "../config";
import { getRecentlyUpdatedPosts } from "../utils/content-utils";
import { getPostUrlBySlug } from "../utils/url-utils";

export const GET: APIRoute = async (context) => {
	const posts = await getRecentlyUpdatedPosts(50);
	return rss({
		title: siteConfig.title,
		description: siteConfig.description,
		site: context.site ?? siteConfig.url,
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.updated ?? post.data.published,
			link: getPostUrlBySlug(post.slug),
			categories: post.data.category ? [post.data.category] : [],
		})),
		customData: `<language>${siteConfig.lang.replace("_", "-")}</language>`,
	});
};
