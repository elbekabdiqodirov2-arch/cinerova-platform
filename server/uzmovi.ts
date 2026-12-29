import { getMovies } from "./database.ts";
import type { MovieItem } from "../src/types/kino.ts";

export const UZMOVI_ORIGIN = "https://uzmovi.me";
const UZMOVI_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const CATALOG_CACHE_TTL_MS = 5 * 60_000;
const DETAIL_CACHE_TTL_MS = 10 * 60_000;

export interface UzmoviCatalogItem {
  id: string;
  title: string;
  year: number;
  category: "kino" | "seriall" | "multfilm" | "other";
  url: string;
  posterUrl: string;
  inBot: boolean;
  botMovieCode?: string;
  botMovieId?: string;
}

export interface UzmoviStreamSource {
  label: string;
  url: string;
  proxyUrl: string;
  kind: "mp4" | "hls";
}

export interface UzmoviEmbedSource {
  label: string;
  url: string;
}

export interface UzmoviMovieDetail {
  id: string;
  title: string;
  year: number;
  description: string;
  posterUrl: string;
  sourceUrl: string;
  streams: UzmoviStreamSource[];
  embeds: UzmoviEmbedSource[];
  inBot: boolean;
  botMovieCode?: string;
  botMovieId?: string;
}

const catalogCache = new Map<string, { expiresAt: number; items: UzmoviCatalogItem[] }>();
const detailCache = new Map<string, { expiresAt: number; detail: UzmoviMovieDetail }>();

function decodeHtmlEntities(raw: string): string {
  return (raw || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 1_114_111 ? String.fromCodePoint(n) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitleKey(raw: string): string {
  return (raw || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function cleanSeoTitle(raw: string): string {
  let s = decodeHtmlEntities(raw).replace(/<[^>]+>/g, " ").trim();
  // Remove common SEO suffixes from uzmovi titles
  s = s
    .replace(
      /\s+(?:uzbek\s*tilida|o['’`‘]zbekcha(?:\s+tarjima)?|tarjima\s+kino|full\s*hd|tas-?ix|skachat|barcha\s+qismlar[ia]?|premyera|koreya\s+seriali|turk\s+seriali|korea\s+seriali|rossiya\s+filmi|xitoy\s+filmi|hind\s+filmi|mini\s+drama|drama\s+koreya|seriali?)\b.*$/i,
      ""
    )
    .replace(/\s+1(?:\s*-\s*\d+)+\s*qism.*$/i, "")
    .replace(/\s+\d+(?:-\d+)+\s*qism.*$/i, "")
    .replace(/\(\s*(?:19|20)\d{2}\s*\)\s*$/g, "")
    .replace(/\s+(?:19|20)\d{2}\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return s || decodeHtmlEntities(raw).slice(0, 90);
}

function extractYear(text: string): number {
  const m = (text || "").match(/\b(19[5-9]\d|20[0-3]\d)\b/);
  return m ? Number(m[1]) : 0;
}

function inferCategory(url: string): "kino" | "seriall" | "multfilm" | "other" {
  const u = url.toLowerCase();
  if (u.includes("/seriall/") || u.includes("/serial/")) return "seriall";
  if (u.includes("/multfilm/")) return "multfilm";
  if (u.includes("/kino/")) return "kino";
  return "other";
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (!h) return true;
  if (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "[::1]" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function hostMatchesAllowlist(hostname: string, allowlist: string[]): boolean {
  const h = hostname.toLowerCase().trim();
  if (!h || isPrivateOrLocalHost(h)) return false;
  return allowlist.some((suffix) => h === suffix || h.endsWith(`.${suffix}`));
}

const UZMOVI_PAGE_HOSTS = ["uzmovi.me"];
const UZMOVI_POSTER_HOSTS = ["uzmovi.me", "asilmedia.org", "asilmedia.net"];
const UZMOVI_STREAM_HOSTS = [
  "uzmovi.me",
  "sherlar.net",
  "premyera.net",
  "fayllar1.ru",
  "fayllar.com",
  "fayllar.org",
  "asilmedia.net",
  "asilmedia.org",
  "mover.uz",
  "uzcloud.net",
  "uzkino.net",
  "cdnupload.net",
  "cdnuz.net",
];
const UZMOVI_EMBED_HOSTS = [
  "ok.ru",
  "odnoklassniki.ru",
  "vk.com",
  "vkvideo.ru",
  "youtube.com",
  "www.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "my.mail.ru",
  "rutube.ru",
];

export function isAllowedUzmoviPageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    if (!hostMatchesAllowlist(u.hostname, UZMOVI_PAGE_HOSTS)) return false;
    return /\.html$/i.test(u.pathname);
  } catch {
    return false;
  }
}

export function isAllowedUzmoviPosterUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return hostMatchesAllowlist(u.hostname, UZMOVI_POSTER_HOSTS);
  } catch {
    return false;
  }
}

export function isAllowedUzmoviStreamUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (!hostMatchesAllowlist(u.hostname, UZMOVI_STREAM_HOSTS)) return false;
    return /\.(?:mp4|m3u8|mkv|webm)$/i.test(u.pathname);
  } catch {
    return false;
  }
}

function isAllowedEmbedUrl(raw: string): boolean {
  try {
    const normalized = raw.startsWith("//") ? `https:${raw}` : raw;
    const u = new URL(normalized);
    if (u.protocol !== "https:") return false;
    return hostMatchesAllowlist(u.hostname, UZMOVI_EMBED_HOSTS);
  } catch {
    return false;
  }
}

function resolveAbsUrl(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (s.startsWith("https://") || s.startsWith("http://")) return s;
  if (s.startsWith("//")) return `https:${s}`;
  if (s.startsWith("/")) return `${UZMOVI_ORIGIN}${s}`;
  return `${UZMOVI_ORIGIN}/${s}`;
}

function proxyPosterUrl(raw: string): string {
  const abs = resolveAbsUrl(raw);
  if (!abs || !isAllowedUzmoviPosterUrl(abs)) return "";
  return `/api/uzmovi/poster?url=${encodeURIComponent(abs)}`;
}

function buildBotTitleIndex(): Map<string, MovieItem> {
  const publicMovies = getMovies(true).filter((m) => !m.isHiddenSection);
  const byTitle = new Map<string, MovieItem>();
  for (const m of publicMovies) {
    const k1 = normalizeTitleKey(m.title);
    if (k1) byTitle.set(k1, m);
    const k2 = normalizeTitleKey(m.originalTitle || "");
    if (k2) byTitle.set(k2, m);
  }
  return byTitle;
}

function attachBotMatches(items: UzmoviCatalogItem[]): UzmoviCatalogItem[] {
  const byTitle = buildBotTitleIndex();
  return items.map((item) => {
    const hit = byTitle.get(normalizeTitleKey(item.title));
    if (hit) {
      return {
        ...item,
        inBot: true,
        botMovieCode: hit.code,
        botMovieId: hit.id,
      };
    }
    return { ...item, inBot: false, botMovieCode: undefined, botMovieId: undefined };
  });
}

function parseUzmoviIdFromUrl(url: string): string {
  const m = url.match(/\/(\d+)-[^/]+\.html$/i);
  if (m) return `uz_${m[1]}`;
  return `uz_${Math.abs(
    Array.from(url).reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
  )}`;
}

function parseCardsFromHtml(html: string): UzmoviCatalogItem[] {
  const seen = new Set<string>();
  const out: UzmoviCatalogItem[] = [];

  const articles = html.match(/<article\b[\s\S]*?<\/article>/gi) || [];
  for (const block of articles) {
    if (/class="[^"]*searchpage/i.test(block)) continue;
    const hrefMatch = block.match(/href="(https:\/\/uzmovi\.me\/[^"]*\.html|\/[^"]*\.html)"/i);
    if (!hrefMatch) continue;
    const url = resolveAbsUrl(hrefMatch[1]);
    if (!isAllowedUzmoviPageUrl(url) || seen.has(url)) continue;

    const imgMatch = block.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
    const altMatch = block.match(/<img[^>]+alt="([^"]*)"/i);
    const titleDivMatch =
      block.match(/class="[^"]*(?:tc-title|movie-title|short-title|title)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|h\d|a|span)>/i);
    const rawTitle = decodeHtmlEntities(
      (altMatch?.[1] || titleDivMatch?.[1] || "").replace(/<[^>]+>/g, " ")
    );
    if (!rawTitle || rawTitle.toLowerCase() === "uzmovi") continue;

    seen.add(url);
    const year = extractYear(rawTitle) || extractYear(url);
    const title = cleanSeoTitle(rawTitle);
    const rawImg = imgMatch?.[1] || "";

    out.push({
      id: parseUzmoviIdFromUrl(url),
      title,
      year,
      category: inferCategory(url),
      url,
      posterUrl: rawImg && !rawImg.includes("/logo") ? proxyPosterUrl(rawImg) : "",
      inBot: false,
    });
  }

  return out;
}

export async function fetchUzmoviCatalog(params?: {
  category?: "all" | "kino" | "seriall" | "multfilm";
  page?: number;
  q?: string;
}): Promise<{
  items: UzmoviCatalogItem[];
  source: "uzmovi.me";
  category: string;
  page: number;
  query: string;
}> {
  const category = params?.category || "all";
  const page = Math.max(1, Math.min(20, Math.floor(Number(params?.page) || 1)));
  const q = (params?.q || "").trim().slice(0, 100);
  const cacheKey = `${category}:${page}:${q.toLowerCase()}`;

  const cached = catalogCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      items: attachBotMatches(cached.items),
      source: "uzmovi.me",
      category,
      page,
      query: q,
    };
  }

  let html = "";
  try {
    if (q) {
      const res = await fetch(`${UZMOVI_ORIGIN}/index.php?do=search`, {
        method: "POST",
        headers: {
          "User-Agent": UZMOVI_UA,
          "Content-Type": "application/x-www-form-urlencoded",
          Referer: `${UZMOVI_ORIGIN}/`,
        },
        body: new URLSearchParams({
          do: "search",
          subaction: "search",
          search_start: String(page),
          story: q,
        }).toString(),
        signal: AbortSignal.timeout(9_000),
      });
      if (res.ok) html = await res.text();
    } else {
      const pathMap: Record<string, string> = {
        all: page > 1 ? `/page/${page}/` : "/",
        kino: page > 1 ? `/kino/page/${page}/` : "/kino/",
        seriall: page > 1 ? `/seriall/page/${page}/` : "/seriall/",
        multfilm: page > 1 ? `/multfilm/page/${page}/` : "/multfilm/",
      };
      const target = `${UZMOVI_ORIGIN}${pathMap[category] || "/"}`;
      const res = await fetch(target, {
        headers: {
          "User-Agent": UZMOVI_UA,
          Referer: `${UZMOVI_ORIGIN}/`,
        },
        signal: AbortSignal.timeout(9_000),
      });
      if (res.ok) html = await res.text();
    }
  } catch {
    html = "";
  }

  const parsed = html ? parseCardsFromHtml(html) : [];
  if (parsed.length > 0) {
    catalogCache.set(cacheKey, {
      expiresAt: Date.now() + CATALOG_CACHE_TTL_MS,
      items: parsed,
    });
    if (catalogCache.size > 80) {
      const oldest = catalogCache.keys().next().value;
      if (oldest) catalogCache.delete(oldest);
    }
  }

  return {
    items: attachBotMatches(parsed),
    source: "uzmovi.me",
    category,
    page,
    query: q,
  };
}

export async function fetchUzmoviDetail(movieUrl: string): Promise<UzmoviMovieDetail | null> {
  const cleanUrl = (movieUrl || "").trim();
  if (!isAllowedUzmoviPageUrl(cleanUrl)) return null;

  const cached = detailCache.get(cleanUrl);
  if (cached && cached.expiresAt > Date.now()) {
    const byTitle = buildBotTitleIndex();
    const hit = byTitle.get(normalizeTitleKey(cached.detail.title));
    return {
      ...cached.detail,
      inBot: Boolean(hit),
      botMovieCode: hit?.code,
      botMovieId: hit?.id,
    };
  }

  let html = "";
  try {
    const res = await fetch(cleanUrl, {
      headers: {
        "User-Agent": UZMOVI_UA,
        Referer: `${UZMOVI_ORIGIN}/`,
      },
      signal: AbortSignal.timeout(9_000),
    });
    if (!res.ok) return null;
    html = await res.text();
  } catch {
    return null;
  }

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const rawTitle = decodeHtmlEntities((h1Match?.[1] || "").replace(/<[^>]+>/g, " "));
  const title = cleanSeoTitle(rawTitle || "Kino");
  const year = extractYear(rawTitle) || extractYear(cleanUrl);

  const ogDesc = html.match(/<meta[^>]+(?:name="description"|property="og:description")[^>]+content="([^"]+)"/i);
  const description = decodeHtmlEntities(ogDesc?.[1] || "").slice(0, 600);

  const ogImg = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
  const bodyPoster = html.match(/<img[^>]+src="(\/uploads\/posts\/[^"]+)"/i);
  const posterRaw = ogImg?.[1] || bodyPoster?.[1] || "";
  const posterUrl = posterRaw ? proxyPosterUrl(posterRaw) : "";

  // Extract direct .mp4/.m3u8 streams (including inside playerjs.html?file=...)
  const streamSet = new Set<string>();
  const streams: UzmoviStreamSource[] = [];
  const addStream = (rawCandidate: string, customLabel?: string) => {
    const cleaned = decodeHtmlEntities(rawCandidate)
      .replace(/[,;)'"]+$/, "")
      .trim();
    if (!cleaned || !isAllowedUzmoviStreamUrl(cleaned) || streamSet.has(cleaned)) return;
    streamSet.add(cleaned);
    const isHls = /\.m3u8$/i.test(new URL(cleaned).pathname);
    const qualityMatch = cleaned.match(/\b(360p|480p|720p|1080p|4k)\b/i);
    const label =
      customLabel ||
      (qualityMatch
        ? `${qualityMatch[1].toUpperCase()} (${isHls ? "HLS" : "MP4"})`
        : `${streams.length + 1}-oqim (${isHls ? "HLS" : "MP4"})`);
    streams.push({
      label,
      url: cleaned,
      proxyUrl: `/api/uzmovi/stream?url=${encodeURIComponent(cleaned)}`,
      kind: isHls ? "hls" : "mp4",
    });
  };

  for (const m of html.matchAll(/https?:\/\/[^"'\s<>\\]+\.(?:mp4|m3u8)(?:\?[^"'\s<>\\]*)?/gi)) {
    addStream(m[0]);
  }

  // Extract iframe embeds (and playerjs file= params inside iframes)
  const embedSet = new Set<string>();
  const embeds: UzmoviEmbedSource[] = [];
  for (const m of html.matchAll(/<iframe[^>]+(?:src|data-src)="([^"]+)"/gi)) {
    const rawSrc = decodeHtmlEntities(m[1]);
    if (!rawSrc || /googletagmanager|doubleclick|yandex|mc\.yandex/i.test(rawSrc)) continue;
    const abs = resolveAbsUrl(rawSrc);
    try {
      const parsed = new URL(abs);
      if (parsed.pathname.includes("playerjs") && parsed.searchParams.get("file")) {
        const fileParam = parsed.searchParams.get("file") || "";
        for (const part of fileParam.split(",")) {
          const cleanPart = part.replace(/^\[[^\]]+\]/, "").trim();
          const qTag = part.match(/^\[([^\]]+)\]/)?.[1];
          addStream(cleanPart, qTag);
        }
        continue;
      }
    } catch {
      continue;
    }
    if (isAllowedEmbedUrl(abs) && !embedSet.has(abs)) {
      embedSet.add(abs);
      const host = new URL(abs).hostname.replace(/^www\./, "");
      embeds.push({
        label: embeds.length === 0 ? `Pleyer (${host})` : `Pleyer ${embeds.length + 1} (${host})`,
        url: abs,
      });
    }
  }

  const byTitle = buildBotTitleIndex();
  const hit = byTitle.get(normalizeTitleKey(title));

  const detail: UzmoviMovieDetail = {
    id: parseUzmoviIdFromUrl(cleanUrl),
    title,
    year,
    description,
    posterUrl,
    sourceUrl: cleanUrl,
    streams: streams.slice(0, 12),
    embeds: embeds.slice(0, 8),
    inBot: Boolean(hit),
    botMovieCode: hit?.code,
    botMovieId: hit?.id,
  };

  detailCache.set(cleanUrl, {
    expiresAt: Date.now() + DETAIL_CACHE_TTL_MS,
    detail,
  });
  if (detailCache.size > 120) {
    const oldest = detailCache.keys().next().value;
    if (oldest) detailCache.delete(oldest);
  }

  return detail;
}

export const UZMOVI_REQUEST_HEADERS = {
  "User-Agent": UZMOVI_UA,
  Referer: `${UZMOVI_ORIGIN}/`,
};
