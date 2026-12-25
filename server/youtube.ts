export interface YouTubeVideoItem {
  id: string;
  title: string;
  channelTitle: string;
  channelHandle?: string;
  viewsText: string;
  publishedText: string;
  durationText: string;
  thumbnailUrl: string;
}

export interface YouTubeVideoDetail extends YouTubeVideoItem {
  description: string;
  streamAvailable: boolean;
  directStreamUrl?: string;
  related: YouTubeVideoItem[];
}

export const YOUTUBE_CATEGORIES = [
  { key: "trending", label: "Tavsiya", query: "uzbekistan trending 2026" },
  { key: "trailers", label: "Kino treyler", query: "yangi kino treyler uzbek tilida 2026" },
  { key: "music", label: "Musiqa", query: "uzbek music hit 2026" },
  { key: "podcast", label: "Podkast", query: "uzbek podkast intervyu" },
  { key: "tech", label: "Texnologiya", query: "texnologiya yangiliklari uzbek" },
  { key: "sport", label: "Sport", query: "futbol highlights 2026" },
  { key: "comedy", label: "Kulgi", query: "uzbek kulgili videolar" },
  { key: "history", label: "Tarix", query: "qiziqarli tarix hujjatli film uzbek" },
] as const;

const CACHE_TTL_MS = 5 * 60 * 1000;
const THUMB_TTL_MS = 60 * 60 * 1000;
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{6,15}$/;

const searchCache = new Map<string, { at: number; items: YouTubeVideoItem[] }>();
const thumbCache = new Map<string, { at: number; buffer: Buffer; contentType: string }>();
const streamUrlCache = new Map<string, { at: number; url: string; mimeType: string }>();

const WEB_CLIENT_CONTEXT = {
  client: {
    clientName: "WEB",
    clientVersion: "2.20250115.01.00",
    hl: "uz",
    gl: "UZ",
  },
};

const ANDROID_CLIENT_CONTEXT = {
  client: {
    clientName: "ANDROID",
    clientVersion: "19.44.38",
    androidSdkVersion: 34,
    hl: "uz",
    gl: "UZ",
  },
};

const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function extractText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as Record<string, unknown>;
  if (typeof obj.simpleText === "string") return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs
      .map((r) => (r && typeof r === "object" ? String((r as Record<string, unknown>).text || "") : ""))
      .join("");
  }
  return "";
}

function collectVideoRenderers(root: unknown, out: YouTubeVideoItem[], maxItems: number): void {
  if (!root || typeof root !== "object" || out.length >= maxItems) return;
  if (Array.isArray(root)) {
    for (const item of root) {
      collectVideoRenderers(item, out, maxItems);
      if (out.length >= maxItems) break;
    }
    return;
  }
  const obj = root as Record<string, unknown>;
  const vr = obj.videoRenderer || obj.compactVideoRenderer;
  if (vr && typeof vr === "object") {
    const v = vr as Record<string, unknown>;
    const videoId = String(v.videoId || "").trim();
    if (VIDEO_ID_RE.test(videoId) && !out.some((x) => x.id === videoId)) {
      const title = extractText(v.title).trim();
      if (title) {
        out.push({
          id: videoId,
          title,
          channelTitle: extractText(v.ownerText || v.longBylineText || v.shortBylineText) || "YouTube",
          viewsText: extractText(v.shortViewCountText || v.viewCountText) || "",
          publishedText: extractText(v.publishedTimeText) || "",
          durationText: extractText(v.lengthText) || "",
          thumbnailUrl: `/api/youtube/thumb/${videoId}`,
        });
      }
    }
  }
  for (const key of Object.keys(obj)) {
    if (key === "videoRenderer" || key === "compactVideoRenderer") continue;
    collectVideoRenderers(obj[key], out, maxItems);
    if (out.length >= maxItems) break;
  }
}

export function isValidYouTubeId(id: string): boolean {
  return VIDEO_ID_RE.test(String(id || "").trim());
}

export async function searchYouTubeVideos(
  query: string,
  limit = 18
): Promise<YouTubeVideoItem[]> {
  const cleanQuery = String(query || "").trim().slice(0, 120);
  if (!cleanQuery) return [];
  const safeLimit = Math.min(24, Math.max(1, limit));
  const cacheKey = `${cleanQuery.toLowerCase()}::${safeLimit}`;
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.items;
  }

  const items: YouTubeVideoItem[] = [];
  try {
    const resp = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": DESKTOP_UA,
        "Accept-Language": "uz,ru;q=0.9,en;q=0.8",
      },
      body: JSON.stringify({
        context: WEB_CLIENT_CONTEXT,
        query: cleanQuery,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (resp.ok) {
      const json = await resp.json();
      collectVideoRenderers(json, items, safeLimit);
    }
  } catch {
    // fallback below
  }

  // Fallback: scrape ytInitialData from public search HTML
  if (items.length === 0) {
    try {
      const htmlResp = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`,
        {
          headers: {
            "User-Agent": DESKTOP_UA,
            "Accept-Language": "uz,ru;q=0.9,en;q=0.8",
          },
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (htmlResp.ok) {
        const html = await htmlResp.text();
        const match = html.match(/var\s+ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s);
        if (match?.[1]) {
          const parsed = JSON.parse(match[1]);
          collectVideoRenderers(parsed, items, safeLimit);
        }
      }
    } catch {
      // return whatever we have
    }
  }

  if (items.length > 0) {
    searchCache.set(cacheKey, { at: Date.now(), items });
  }
  return items;
}

export async function getYouTubeTrending(categoryKey = "trending"): Promise<YouTubeVideoItem[]> {
  const cat =
    YOUTUBE_CATEGORIES.find((c) => c.key === categoryKey) || YOUTUBE_CATEGORIES[0];
  return searchYouTubeVideos(cat.query, 18);
}

async function resolveDirectStream(
  videoId: string
): Promise<{ url: string; mimeType: string } | null> {
  const cached = streamUrlCache.get(videoId);
  if (cached && Date.now() - cached.at < 20 * 60 * 1000) {
    return { url: cached.url, mimeType: cached.mimeType };
  }
  try {
    const resp = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "com.google.android.youtube/19.44.38 (Linux; U; Android 14) gzip",
      },
      body: JSON.stringify({
        context: ANDROID_CLIENT_CONTEXT,
        videoId,
        contentCheckOk: true,
        racyCheckOk: true,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      streamingData?: {
        formats?: Array<{ url?: string; mimeType?: string; itag?: number; height?: number }>;
      };
    };
    const formats = data.streamingData?.formats || [];
    const muxed = formats
      .filter((f) => typeof f.url === "string" && f.url.startsWith("https://"))
      .filter((f) => String(f.mimeType || "").includes("video/mp4"))
      .sort((a, b) => (b.height || 0) - (a.height || 0));
    const best = muxed.find((f) => (f.height || 0) <= 720) || muxed[0];
    if (!best?.url) return null;
    const out = {
      url: best.url,
      mimeType: String(best.mimeType || "video/mp4").split(";")[0],
    };
    streamUrlCache.set(videoId, { at: Date.now(), ...out });
    return out;
  } catch {
    return null;
  }
}

export async function getYouTubeVideoDetails(
  videoId: string
): Promise<YouTubeVideoDetail | null> {
  if (!isValidYouTubeId(videoId)) return null;

  let title = "";
  let channelTitle = "YouTube";
  let viewsText = "";
  let publishedText = "";
  let durationText = "";
  let description = "";
  const related: YouTubeVideoItem[] = [];

  try {
    const [playerResp, nextResp] = await Promise.all([
      fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": DESKTOP_UA,
          "Accept-Language": "uz,ru;q=0.9,en;q=0.8",
        },
        body: JSON.stringify({
          context: WEB_CLIENT_CONTEXT,
          videoId,
        }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null),
      fetch("https://www.youtube.com/youtubei/v1/next?prettyPrint=false", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": DESKTOP_UA,
          "Accept-Language": "uz,ru;q=0.9,en;q=0.8",
        },
        body: JSON.stringify({
          context: WEB_CLIENT_CONTEXT,
          videoId,
        }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => null),
    ]);

    if (playerResp?.ok) {
      const pJson = (await playerResp.json()) as {
        videoDetails?: {
          title?: string;
          author?: string;
          viewCount?: string;
          lengthSeconds?: string;
          shortDescription?: string;
        };
      };
      const vd = pJson.videoDetails;
      if (vd) {
        title = vd.title || "";
        channelTitle = vd.author || "YouTube";
        description = (vd.shortDescription || "").slice(0, 1500);
        const viewsNum = Number(vd.viewCount || 0);
        if (viewsNum > 0) {
          viewsText = `${viewsNum.toLocaleString("en-US")} marta körilgan`;
        }
        const sec = Number(vd.lengthSeconds || 0);
        if (sec > 0) {
          const m = Math.floor(sec / 60);
          const s = sec % 60;
          durationText = `${m}:${String(s).padStart(2, "0")}`;
        }
      }
    }

    if (nextResp?.ok) {
      const nJson = await nextResp.json();
      collectVideoRenderers(nJson, related, 12);
    }
  } catch {
    // ignore
  }

  const direct = await resolveDirectStream(videoId);
  return {
    id: videoId,
    title: title || "YouTube video",
    channelTitle,
    viewsText,
    publishedText,
    durationText,
    description,
    thumbnailUrl: `/api/youtube/thumb/${videoId}`,
    streamAvailable: Boolean(direct),
    directStreamUrl: direct ? `/api/youtube/stream/${videoId}` : undefined,
    related: related.filter((r) => r.id !== videoId).slice(0, 10),
  };
}

export async function getYouTubeThumbnailBuffer(
  videoId: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!isValidYouTubeId(videoId)) return null;
  const cached = thumbCache.get(videoId);
  if (cached && Date.now() - cached.at < THUMB_TTL_MS) {
    return { buffer: cached.buffer, contentType: cached.contentType };
  }
  const candidates = [
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  ];
  for (const url of candidates) {
    try {
      const resp = await fetch(url, {
        headers: { "User-Agent": DESKTOP_UA },
        signal: AbortSignal.timeout(8_000),
      });
      if (resp.ok) {
        const arr = await resp.arrayBuffer();
        const buffer = Buffer.from(arr);
        const contentType = resp.headers.get("content-type") || "image/jpeg";
        thumbCache.set(videoId, { at: Date.now(), buffer, contentType });
        return { buffer, contentType };
      }
    } catch {
      // try next quality
    }
  }
  return null;
}

export async function getResolvedYouTubeStream(
  videoId: string
): Promise<{ url: string; mimeType: string } | null> {
  if (!isValidYouTubeId(videoId)) return null;
  return resolveDirectStream(videoId);
}
