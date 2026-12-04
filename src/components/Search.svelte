<script lang="ts">
import { onMount, tick } from "svelte";
import {
	type Hit,
	type IndexPost,
	highlight,
	mergeHits,
	searchIndex,
} from "../utils/search";
import { url } from "../utils/url-utils";

type PagefindResult = { url: string; meta: { title: string }; excerpt: string };
type Pagefind = {
	search: (
		query: string,
	) => Promise<{ results: { data: () => Promise<PagefindResult> }[] }>;
};
const RECENT_KEY = "zebrafish:recent-searches";

export let label = "搜索文章";
let dialog: HTMLDialogElement;
let input: HTMLInputElement;
let query = "";
let results: Hit[] = [];
let active = -1;
let fullTextPending = false;
let error = "";
let recent: string[] = [];
let sequence = 0;
let timer: ReturnType<typeof setTimeout>;
let index: Promise<IndexPost[]> | undefined;
let engine: Promise<Pagefind | null> | undefined;
let previousFocus: HTMLElement | null = null;

function plainText(value: string) {
	return (
		new DOMParser().parseFromString(value, "text/html").body.textContent || ""
	);
}
function loadIndex() {
	index ??= fetch(url("/search-index.json"))
		.then((response) => {
			if (!response.ok) throw new Error("Index unavailable");
			return response.json() as Promise<IndexPost[]>;
		})
		.catch((failure) => {
			index = undefined;
			throw failure;
		});
	return index;
}
function loadEngine() {
	// Pagefind only exists after `pnpm build`; resolve to null where it is absent.
	engine ??= import.meta.env.DEV
		? Promise.resolve(null)
		: (import(/* @vite-ignore */ url("/pagefind/pagefind.js")) as Promise<Pagefind>).catch(
				() => null,
			);
	return engine;
}
function warm() {
	loadIndex().catch(() => {});
	void loadEngine();
}
function readRecent() {
	try {
		const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
		recent = Array.isArray(parsed)
			? parsed.filter((v): v is string => typeof v === "string").slice(0, 5)
			: [];
	} catch {
		recent = [];
	}
}
function remember(value: string) {
	const clean = value.trim();
	if (!clean) return;
	recent = [clean, ...recent.filter((item) => item !== clean)].slice(0, 5);
	try {
		localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
	} catch {}
}
function clearRecent() {
	recent = [];
	try {
		localStorage.removeItem(RECENT_KEY);
	} catch {}
}

async function open() {
	previousFocus = document.activeElement as HTMLElement;
	readRecent();
	dialog.showModal();
	warm();
	await tick();
	input.focus();
	if (query.trim()) run(query);
}
function close() {
	sequence++;
	clearTimeout(timer);
	fullTextPending = false;
	dialog?.close();
	previousFocus?.focus();
}
function choose() {
	remember(query);
	close();
}

/** Stage 1 answers from the in-memory index at once; stage 2 appends full-text hits. */
async function run(value: string) {
	const token = ++sequence;
	const text = value.trim();
	error = "";
	active = -1;
	if (!text) {
		results = [];
		fullTextPending = false;
		return;
	}
	let indexFailed = false;
	try {
		const quick = searchIndex(await loadIndex(), text);
		if (token !== sequence) return;
		results = quick;
		active = quick.length ? 0 : -1;
	} catch {
		indexFailed = true;
		results = [];
	}
	fullTextPending = true;
	try {
		const pagefind = await loadEngine();
		if (!pagefind || token !== sequence) return;
		const response = await pagefind.search(text);
		const found = await Promise.all(
			response.results.slice(0, 8).map((item) => item.data()),
		);
		if (token !== sequence) return;
		const deep: Hit[] = found.map((item) => ({
			url: item.url,
			title: item.meta.title,
			excerpt: plainText(item.excerpt),
			score: 0,
		}));
		const keep = results[active]?.url;
		results = mergeHits(results, deep).slice(0, 10);
		if (keep) active = Math.max(0, results.findIndex((r) => r.url === keep));
		else if (results.length) active = 0;
		indexFailed = false;
	} catch {
		// Full-text is a bonus; instant results already cover titles, tags and summaries.
	} finally {
		if (token === sequence) {
			fullTextPending = false;
			if (indexFailed && !results.length)
				error = "搜索暂时无法使用，请重试或前往文章探索。";
		}
	}
}
function schedule(value: string) {
	query = value;
	clearTimeout(timer);
	timer = setTimeout(() => run(value), 60);
}
function useRecent(value: string) {
	query = value;
	input.value = value;
	input.focus();
	run(value);
}
function onKeydown(event: KeyboardEvent) {
	if (!results.length) return;
	if (event.key === "ArrowDown" || event.key === "ArrowUp") {
		event.preventDefault();
		const step = event.key === "ArrowDown" ? 1 : -1;
		active = (active + step + results.length) % results.length;
		document
			.getElementById(`search-option-${active}`)
			?.scrollIntoView({ block: "nearest" });
	} else if (event.key === "Enter" && active >= 0) {
		event.preventDefault();
		document.getElementById(`search-option-${active}`)?.click();
	}
}

onMount(() => {
	const shortcut = (event: KeyboardEvent) => {
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
			event.preventDefault();
			if (dialog.open) close();
			else open();
		}
	};
	const navigating = () => {
		if (dialog.open) close();
	};
	window.addEventListener("keydown", shortcut);
	document.addEventListener("swup:visit:start", navigating);
	// Fetch the small metadata index once the browser is idle so the first keystroke is instant.
	const idle: (cb: () => void) => void =
		(window as any).requestIdleCallback ?? ((cb) => setTimeout(cb, 1500));
	idle(() => loadIndex().catch(() => {}));
	return () => {
		sequence++;
		clearTimeout(timer);
		window.removeEventListener("keydown", shortcut);
		document.removeEventListener("swup:visit:start", navigating);
	};
});
</script>

<button class="search-trigger btn-plain rounded-lg h-10" on:click={open} on:pointerenter={warm} on:focus={warm} aria-label={label} aria-haspopup="dialog">
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
  <span>搜索</span><kbd>⌘ / Ctrl K</kbd>
</button>
<dialog bind:this={dialog} class="search-dialog" aria-labelledby="search-title" on:cancel={() => close()}>
  <div class="search-dialog-heading"><h2 id="search-title">搜索文章</h2><button class="tool-button" on:click={close} aria-label="关闭搜索">Esc ×</button></div>
  <label class="search-input-label" for="site-search">输入关键词</label>
  <input bind:this={input} id="site-search" type="search" placeholder="搜索标题、标签与正文…" value={query} on:input={event => schedule(event.currentTarget.value)} on:keydown={onKeydown} autocomplete="off" role="combobox" aria-expanded={results.length > 0} aria-controls="search-listbox" aria-activedescendant={active >= 0 ? `search-option-${active}` : undefined}/>
  <div role="status" class="search-status">
    {#if error}{error}
    {:else if !query.trim()}输入关键词即时搜索。↑↓ 选择，Enter 打开。
    {:else if !results.length}{fullTextPending ? "正在搜索全文…" : `没有找到符合「${query}」的文章，试试其他关键词。`}
    {:else}共 {results.length} 篇结果{#if fullTextPending}，正在补充全文结果…{/if}{/if}
  </div>
  {#if !query.trim() && recent.length}
    <div class="search-recent"><span>最近搜索</span>
      {#each recent as item}<button class="filter-chip" on:click={() => useRecent(item)}>{item}</button>{/each}
      <button class="reset-filter" on:click={clearRecent}>清除</button>
    </div>
  {/if}
  <ul class="search-results" id="search-listbox" role="listbox">
    {#each results as item, i (item.url)}
      <li role="presentation"><a id={`search-option-${i}`} role="option" aria-selected={i === active} class:active={i === active} href={item.url} on:click={choose} on:mousemove={() => (active = i)}><strong><span>{#each highlight(item.title, query) as seg}{#if seg.mark}<mark>{seg.text}</mark>{:else}{seg.text}{/if}{/each}</span><span aria-hidden="true">↗</span></strong><p>{#each highlight(item.excerpt, query) as seg}{#if seg.mark}<mark>{seg.text}</mark>{:else}{seg.text}{/if}{/each}</p></a></li>
    {/each}
  </ul>
  <a class="search-all" href={url(`/explore/${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`)} on:click={close}>{query.trim() ? "在探索页查看全部结果" : "浏览全部文章"} →</a>
</dialog>
<style>
.search-trigger { display:flex; gap:.55rem; padding:0 .8rem; color:var(--ink-soft); border-radius:999px; border:1px solid var(--hairline); transition: color .25s, border-color .25s, background-color .25s; }
.search-trigger:hover { color:var(--primary); border-color: color-mix(in oklch, var(--primary) 45%, transparent); background: color-mix(in oklch, var(--card-bg) 55%, transparent); }
.search-trigger kbd { font-family:var(--font-mono); font-size:.6rem; letter-spacing:.04em; padding:.15rem .35rem; border-radius:.4rem; border:1px solid var(--hairline); color:var(--ink-soft); }
.search-trigger span { font-size:.8rem; }
kbd { font: .6rem monospace; border:1px solid var(--outline); border-radius:.25rem; padding:.2rem .3rem; }
.search-dialog { width:min(40rem, calc(100vw - 2rem)); max-height:80dvh; margin:12dvh auto auto; padding:1.5rem; border:1px solid var(--outline); border-radius:1rem; color:var(--text-strong); background:var(--card-bg); box-shadow:0 24px 80px #00152655; overflow:auto; }
.search-dialog::backdrop { background:#071c32a6; backdrop-filter:blur(5px); }
.search-dialog-heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; }
h2 { font-size:1.2rem; font-weight:700; }
.search-input-label { display:block; font-size:.75rem; margin-bottom:.4rem; color:var(--text-muted); }
input { width:100%; background:var(--page-bg); border:1px solid var(--outline); padding:.85rem 1rem; border-radius:.5rem; font-size:1rem; }
.search-status { color:var(--text-muted); font-size:.8rem; padding:1rem 0; line-height:1.7; }
.search-recent { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; padding-bottom:1rem; font-size:.75rem; color:var(--text-muted); }
.search-results a { display:block; border-top:1px solid var(--outline); padding:1rem .4rem; border-radius:.3rem; }
.search-results a:hover, .search-results a.active { background:var(--btn-regular-bg); }
.search-results strong { display:flex; justify-content:space-between; gap:1rem; }
.search-results strong span:last-child { color:var(--btn-content); }
.search-results p { color:var(--text-muted); font-size:.85rem; line-height:1.7; margin-top:.4rem; }
mark { background:color-mix(in oklch, var(--primary) 28%, transparent); color:inherit; border-radius:.2rem; padding:0 .1rem; }
.search-all { display:block; padding-top:1rem; border-top:1px solid var(--outline); color:var(--btn-content); font-size:.8rem; }
@media(max-width:1199px) { kbd {display:none;} }
@media(max-width:767px) { .search-trigger span {display:none;} .search-dialog {padding:1rem;} }
</style>
