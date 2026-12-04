import type { AUTO_MODE, DARK_MODE, LIGHT_MODE } from "@constants/constants";

export type SiteConfig = {
	title: string;
	subtitle: string;
	description: string;
	url: string;

	lang:
		| "en"
		| "zh_CN"
		| "zh_TW"
		| "ja"
		| "ko"
		| "es"
		| "th"
		| "vi"
		| "tr"
		| "id";

	themeColor: {
		hue: number;
		fixed: boolean;
	};
	banner: {
		enable: boolean;
		src: string;
		position?: "top" | "center" | "bottom";
		credit: {
			enable: boolean;
			text: string;
			url?: string;
		};
	};
	toc: {
		enable: boolean;
		depth: 1 | 2 | 3;
	};

	favicon: Favicon[];
};

export type Favicon = {
	src: string;
	theme?: "light" | "dark";
	sizes?: string;
};

export enum LinkPreset {
	Home = 0,
	Explore = 1,
	About = 2,
}

export type NavBarLink = {
	name: string;
	url: string;
	external?: boolean;
};

export type NavBarConfig = {
	links: (NavBarLink | LinkPreset)[];
};

export type ProfileConfig = {
	avatar?: string;
	name: string;
	bio?: string;
	links: {
		name: string;
		url: string;
		icon: string;
	}[];
};

export type MusicConfig = {
	enable: boolean;
	/** Display name of the playlist, e.g. "Blog BGM" */
	name: string;
	/** Cover art, relative to /public. Falls back to the site avatar when empty. */
	cover?: string;
	/** Mute when playback starts. Playback always waits for a user action. */
	muteByDefault?: boolean;
	tracks: {
		name: string;
		artist?: string;
		/** Relative to /public, e.g. "/music/song.mp3" */
		url: string;
		cover?: string;
	}[];
};

export type HomeConfig = {
	/** One-line pitch shown under the hero title. */
	intro: string;
	/** Post slugs to feature on the home page, in display order. */
	featured: string[];
	/** Extra featured slugs, revealed by the "more" button under the featured list. */
	moreFeatured: string[];
	/** Display name and blurb for each numbered series folder, keyed by its two-digit prefix. */
	series: Record<
		string,
		{
			name: string;
			description: string;
			/** Slug of the hand-written table-of-contents post for this series. Falls back to chapter 1 when unset or unknown. */
			toc?: string;
		}
	>;
	recentCount: number;
};

export type LicenseConfig = {
	enable: boolean;
	name: string;
	url: string;
};

export type LIGHT_DARK_MODE =
	| typeof LIGHT_MODE
	| typeof DARK_MODE
	| typeof AUTO_MODE;

export type BlogPostData = {
	body: string;
	title: string;
	published: Date;
	description: string;
	tags: string[];
	draft?: boolean;
	image?: string;
	category?: string;
	prevTitle?: string;
	prevSlug?: string;
	nextTitle?: string;
	nextSlug?: string;
};

export type ExpressiveCodeConfig = {
	theme: string;
};
