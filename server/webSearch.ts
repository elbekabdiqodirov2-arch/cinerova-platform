import { searchYouTubeVideos } from "./youtube.ts";

const SEARCH_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const WIKI_UA = "CinerovaMiniApp/1.0 (https://t.me/CINEROVA_Bot)";

export type WebSearchTab = "web" | "images" | "videos" | "news";

export interface WebSearchResult {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  isDirectFile?: boolean;
  downloadUrl: string;
}

export interface ImageSearchResult {
  title: string;
  imageUrl: string;
  proxyUrl: string;
  thumbProxyUrl: string;
  sourceUrl: string;
  width?: number;
  height?: number;
  downloadUrl: string;
}

export interface VideoSearchResult {
  title: string;
  url: string;
  domain: string;
  duration?: string;
  thumbProxyUrl?: string;
  youtubeId?: string;
  downloadUrl: string;
}

export interface NewsSearchResult {
  title: string;
  url: string;
  source: string;
  age?: string;
  snippet: string;
  downloadUrl: string;
}

function decodeHtml(raw: string): string {
  return (raw || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code < 1_114_111 ? String.fromCodePoint(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(raw: string): string {
  return decodeHtml((raw || "").replace(/<[^>]+>/g, " "));
}

export function isSafePublicHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase().trim();
    if (!h) return false;
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h === "[::1]" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      h === "metadata.google.internal"
    ) {
      return false;
    }
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (a === 10 || a === 127 || a === 0) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
    }
    if (h.startsWith("[fe80:") || h.startsWith("[fc") || h.startsWith("[fd")) return false;
    return true;
  } catch {
    return false;
  }
}

function decodeBingRedirectUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.endsWith("bing.com") && u.pathname.includes("apiclick.aspx")) {
      const direct = u.searchParams.get("url");
      if (direct && isSafePublicHttpUrl(direct)) return direct;
    }
    if (u.hostname.endsWith("bing.com") && u.pathname.startsWith("/ck/a")) {
      const enc = u.searchParams.get("u");
      if (enc && enc.startsWith("a1")) {
        const b64 = enc.slice(2).replace(/-/g, "+").replace(/_/g, "/");
        const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
        const decoded = Buffer.from(padded, "base64").toString("utf8");
        if (isSafePublicHttpUrl(decoded)) return decoded;
      }
    }
  } catch {
    // ignore
  }
  return rawUrl;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function safeFileNameFromTitle(title: string, fallback = "fayl"): string {
  const clean = (title || "")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 60);
  return clean || fallback;
}

function isDirectDownloadExt(url: string): boolean {
  try {
    return /\.(?:pdf|mp3|mp4|m4a|webm|mkv|jpg|jpeg|png|webp|gif|zip|rar|apk|docx?|xlsx?|pptx?|txt)$/i.test(
      new URL(url).pathname
    );
  } catch {
    return false;
  }
}

const HEADERS = {
  "User-Agent": SEARCH_UA,
  "Accept-Language": "en-US,en;q=0.9,uz;q=0.8,ru;q=0.7",
};

interface ParsedBingImageMeta {
  murl?: string;
  turl?: string;
  purl?: string;
  t?: string;
  desc?: string;
  mw?: number;
  mh?: number;
}

function extractBingImageMetas(html: string): ParsedBingImageMeta[] {
  const metas: ParsedBingImageMeta[] = [];
  for (const m of html.matchAll(/m="(\{&quot;[^"]*\})"/gi)) {
    const jsonStr = decodeHtml(m[1]);
    if (!jsonStr.includes('"murl"') && !jsonStr.includes('"purl"')) continue;
    try {
      const parsed = JSON.parse(jsonStr) as ParsedBingImageMeta;
      metas.push(parsed);
    } catch {
      // skip malformed metadata
    }
  }
  return metas;
}

async function fetchBingImageAsyncHtml(query: string, first: number, count = 35): Promise<string> {
  const url = `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=${Math.max(0, first)}&count=${count}&adlt=off&mkt=en-US&setlang=en`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(9_000) });
  return res.ok ? await res.text() : "";
}

function parseImageResults(html: string): ImageSearchResult[] {
  const out: ImageSearchResult[] = [];
  const seen = new Set<string>();

  for (const parsed of extractBingImageMetas(html)) {
    const imageUrl = (parsed.murl || "").trim();
    if (!isSafePublicHttpUrl(imageUrl) || seen.has(imageUrl)) continue;
    seen.add(imageUrl);
    const thumbUrl = parsed.turl && isSafePublicHttpUrl(parsed.turl) ? parsed.turl : imageUrl;
    const title = decodeHtml(parsed.t || parsed.desc || "Rasm").slice(0, 120);
    const name = safeFileNameFromTitle(title, "rasm");
    out.push({
      title,
      imageUrl,
      proxyUrl: `/api/google/image?url=${encodeURIComponent(imageUrl)}`,
      thumbProxyUrl: `/api/google/image?url=${encodeURIComponent(thumbUrl)}`,
      sourceUrl: parsed.purl && isSafePublicHttpUrl(parsed.purl) ? parsed.purl : imageUrl,
      width: typeof parsed.mw === "number" ? parsed.mw : undefined,
      height: typeof parsed.mh === "number" ? parsed.mh : undefined,
      downloadUrl: `/api/google/download?url=${encodeURIComponent(imageUrl)}&name=${encodeURIComponent(name)}`,
    });
    if (out.length >= 30) break;
  }
  return out;
}

function parseNewsRss(xml: string): NewsSearchResult[] {
  const out: NewsSearchResult[] = [];
  const seen = new Set<string>();
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

  for (const item of items) {
    const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = item.match(/<link>([\s\S]*?)<\/link>/i);
    if (!titleMatch || !linkMatch) continue;
    const title = stripTags(titleMatch[1]).slice(0, 180);
    const realUrl = decodeBingRedirectUrl(decodeHtml(linkMatch[1]));
    if (!title || !isSafePublicHttpUrl(realUrl) || seen.has(realUrl)) continue;
    seen.add(realUrl);

    const descMatch = item.match(/<description>([\s\S]*?)<\/description>/i);
    const srcMatch = item.match(/<News:Source>([\s\S]*?)<\/News:Source>/i);
    const dateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const snippet = stripTags(descMatch?.[1] || "").slice(0, 260);
    const source = stripTags(srcMatch?.[1] || "") || extractDomain(realUrl);
    let age: string | undefined;
    if (dateMatch?.[1]) {
      const dt = new Date(decodeHtml(dateMatch[1]));
      if (!Number.isNaN(dt.getTime())) {
        age = dt.toLocaleDateString("uz-UZ", { day: "2-digit", month: "short", year: "numeric" });
      }
    }
    const name = safeFileNameFromTitle(title, "yangilik");
    out.push({
      title,
      url: realUrl,
      source,
      age,
      snippet,
      downloadUrl: `/api/google/download?url=${encodeURIComponent(realUrl)}&name=${encodeURIComponent(name)}`,
    });
    if (out.length >= 20) break;
  }
  return out;
}

function parseNewsHtmlFallback(html: string): NewsSearchResult[] {
  const out: NewsSearchResult[] = [];
  const seen = new Set<string>();
  const cards = html.match(/<div[^>]*class="[^"]*news-card\b[^"]*"[\s\S]{0,2800}?(?=<div[^>]*class="[^"]*news-card\b|$)/gi) || [];

  for (const card of cards) {
    const linkMatch = card.match(/<a[^>]*class="[^"]*title[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const realUrl = decodeBingRedirectUrl(decodeHtml(linkMatch[1]));
    if (!isSafePublicHttpUrl(realUrl) || seen.has(realUrl)) continue;
    seen.add(realUrl);
    const title = stripTags(linkMatch[2]);
    if (!title) continue;
    const sourceMatch = card.match(/data-author="([^"]+)"/i);
    const snipMatch = card.match(/<div[^>]*class="[^"]*snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const ageMatch = card.match(/class="[^"]*ns_sc_tm[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const name = safeFileNameFromTitle(title, "yangilik");

    out.push({
      title,
      url: realUrl,
      source: decodeHtml(sourceMatch?.[1] || extractDomain(realUrl)),
      age: stripTags(ageMatch?.[1] || "") || undefined,
      snippet: stripTags(snipMatch?.[1] || "").slice(0, 260),
      downloadUrl: `/api/google/download?url=${encodeURIComponent(realUrl)}&name=${encodeURIComponent(name)}`,
    });
    if (out.length >= 20) break;
  }
  return out;
}

async function fetchNewsResults(query: string, page: number): Promise<NewsSearchResult[]> {
  try {
    const rssUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&adlt=off&mkt=en-US`;
    const res = await fetch(rssUrl, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
    if (res.ok) {
      const xml = await res.text();
      const parsed = parseNewsRss(xml);
      if (parsed.length > 0) return parsed;
    }
  } catch {
    // fallback to HTML
  }
  try {
    const first = (page - 1) * 10 + 1;
    const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&adlt=off&first=${first}&mkt=en-US&setlang=en`;
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
    const html = res.ok ? await res.text() : "";
    return parseNewsHtmlFallback(html);
  } catch {
    return [];
  }
}

async function fetchWikipediaResults(query: string, lang: "uz" | "en", limit = 4): Promise<WebSearchResult[]> {
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${limit}&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": WIKI_UA },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const items = data.query?.search || [];
    return items
      .filter((x) => x.title)
      .map((x) => {
        const title = decodeHtml(x.title || "");
        const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
        const pageUrl = `https://${lang}.wikipedia.org/wiki/${slug}`;
        const snippet = stripTags(x.snippet || "").slice(0, 260);
        const name = safeFileNameFromTitle(title, "wiki");
        return {
          title: `${title} — Vikipediya`,
          url: pageUrl,
          domain: `${lang}.wikipedia.org`,
          snippet,
          isDirectFile: false,
          downloadUrl: `/api/google/download?url=${encodeURIComponent(pageUrl)}&name=${encodeURIComponent(name)}`,
        };
      });
  } catch {
    return [];
  }
}

async function fetchUnrestrictedVideoResults(query: string, page: number): Promise<VideoSearchResult[]> {
  try {
    const limit = Math.min(28, 16 + (page - 1) * 8);
    const items = await searchYouTubeVideos(page > 1 ? `${query} ${page}` : query, limit, false);
    const out: VideoSearchResult[] = [];
    const seen = new Set<string>();
    for (const v of items) {
      if (!v.id || seen.has(v.id)) continue;
      seen.add(v.id);
      const url = `https://www.youtube.com/watch?v=${v.id}`;
      const name = safeFileNameFromTitle(v.title, "video");
      out.push({
        title: v.title,
        url,
        domain: v.channelTitle || "youtube.com",
        duration: v.durationText || undefined,
        thumbProxyUrl: v.thumbnailUrl
          ? v.thumbnailUrl.startsWith("/")
            ? v.thumbnailUrl
            : `/api/google/image?url=${encodeURIComponent(v.thumbnailUrl)}`
          : undefined,
        youtubeId: v.id,
        downloadUrl: `/api/youtube/stream/${v.id}?download=1&filename=${encodeURIComponent(`${name}.mp4`)}`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchUnrestrictedWebResults(query: string, page: number): Promise<WebSearchResult[]> {
  const first = (page - 1) * 24;
  const [wikiUzSettled, asyncHtmlSettled, newsSettled, ytSettled] = await Promise.allSettled([
    page === 1 ? fetchWikipediaResults(query, "uz", 3) : Promise.resolve([]),
    fetchBingImageAsyncHtml(query, first, 35),
    page === 1 ? fetchNewsResults(query, 1) : Promise.resolve([]),
    page === 1 ? searchYouTubeVideos(query, 4, false) : Promise.resolve([]),
  ]);

  const out: WebSearchResult[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: WebSearchResult) => {
    if (!item.url || !item.title || !isSafePublicHttpUrl(item.url)) return;
    if (seen.has(item.url)) return;
    seen.add(item.url);
    out.push(item);
  };

  if (wikiUzSettled.status === "fulfilled") {
    for (const r of wikiUzSettled.value) pushUnique(r);
  }

  if (asyncHtmlSettled.status === "fulfilled" && asyncHtmlSettled.value) {
    for (const meta of extractBingImageMetas(asyncHtmlSettled.value)) {
      const pageUrl = (meta.purl || "").trim();
      if (!isSafePublicHttpUrl(pageUrl)) continue;
      const title = decodeHtml(meta.t || meta.desc || extractDomain(pageUrl)).slice(0, 140);
      const snippet = decodeHtml(meta.desc || meta.t || `${extractDomain(pageUrl)} — qidiruv natijasi`).slice(0, 260);
      const name = safeFileNameFromTitle(title, "sahifa");
      pushUnique({
        title,
        url: pageUrl,
        domain: extractDomain(pageUrl),
        snippet,
        isDirectFile: isDirectDownloadExt(pageUrl),
        downloadUrl: `/api/google/download?url=${encodeURIComponent(pageUrl)}&name=${encodeURIComponent(name)}`,
      });
      if (out.length >= 22) break;
    }
  }

  if (newsSettled.status === "fulfilled") {
    for (const n of newsSettled.value.slice(0, 4)) {
      pushUnique({
        title: n.title,
        url: n.url,
        domain: n.source || extractDomain(n.url),
        snippet: n.snippet || `${n.source} yangiligi`,
        isDirectFile: false,
        downloadUrl: n.downloadUrl,
      });
    }
  }

  if (ytSettled.status === "fulfilled") {
    for (const v of ytSettled.value.slice(0, 3)) {
      const url = `https://www.youtube.com/watch?v=${v.id}`;
      const name = safeFileNameFromTitle(v.title, "video");
      pushUnique({
        title: v.title,
        url,
        domain: v.channelTitle || "youtube.com",
        snippet: `${v.channelTitle || "YouTube"}${v.durationText ? ` • ${v.durationText}` : ""} — video`,
        isDirectFile: false,
        downloadUrl: `/api/youtube/stream/${v.id}?download=1&filename=${encodeURIComponent(`${name}.mp4`)}`,
      });
    }
  }

  return out;
}

/**
 * Performs unrestricted live search (adlt=off) with zero history persistence.
 */
export async function performUnrestrictedSearch(params: {
  q: string;
  tab: WebSearchTab;
  page?: number;
}): Promise<{
  tab: WebSearchTab;
  query: string;
  page: number;
  web: WebSearchResult[];
  images: ImageSearchResult[];
  videos: VideoSearchResult[];
  news: NewsSearchResult[];
}> {
  const query = (params.q || "").trim().slice(0, 160);
  const page = Math.max(1, Math.min(10, Math.floor(Number(params.page) || 1)));
  const tab: WebSearchTab =
    params.tab === "images" || params.tab === "videos" || params.tab === "news"
      ? params.tab
      : "web";

  if (!query) {
    return { tab, query, page, web: [], images: [], videos: [], news: [] };
  }

  try {
    if (tab === "images") {
      const html = await fetchBingImageAsyncHtml(query, (page - 1) * 24, 35);
      return { tab, query, page, web: [], images: parseImageResults(html), videos: [], news: [] };
    }
    if (tab === "videos") {
      const videos = await fetchUnrestrictedVideoResults(query, page);
      return { tab, query, page, web: [], images: [], videos, news: [] };
    }
    if (tab === "news") {
      const news = await fetchNewsResults(query, page);
      return { tab, query, page, web: [], images: [], videos: [], news };
    }
    const web = await fetchUnrestrictedWebResults(query, page);
    return { tab, query, page, web, images: [], videos: [], news: [] };
  } catch {
    return { tab, query, page, web: [], images: [], videos: [], news: [] };
  }
}

export const SEARCH_REQUEST_HEADERS = HEADERS;
