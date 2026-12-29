import {
  addMovieRequest,
  getEpisodes,
  getMovies,
} from "./database.ts";
import type { EpisodeItem, MovieItem } from "../src/types/kino.ts";

export interface PublicCinemaItem {
  id: string;
  code: string;
  title: string;
  originalTitle?: string;
  year: number;
  genre: string;
  categoryId: string;
  quality: string;
  language: string;
  description: string;
  rating: number;
  accessTier: "free" | "vip";
  views: number;
  hasPoster: boolean;
  posterUrl: string;
  episodeCount: number;
  seasonCount: number;
  createdAt: number;
}

export interface GlobalMovieMatch {
  externalId: string;
  source: "tmdb" | "itunes";
  title: string;
  originalTitle?: string;
  year: number;
  genre: string;
  description: string;
  rating?: number;
  posterUrl: string;
  trailerUrl?: string;
  inBot: boolean;
  botMovieCode?: string;
  botMovieId?: string;
}

const globalSearchCache = new Map<string, { expiresAt: number; items: GlobalMovieMatch[] }>();
const GLOBAL_CACHE_TTL_MS = 10 * 60_000;

function normalizeTitleKey(raw: string): string {
  return (raw || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function listPublicCinemaCatalog(params?: {
  q?: string;
  category?: string;
  genre?: string;
  sort?: "newest" | "popular" | "rating";
}): {
  items: PublicCinemaItem[];
  categories: Array<{ id: string; label: string; count: number }>;
  genres: string[];
  featured: PublicCinemaItem | null;
} {
  const allPublic = getMovies(true).filter((m) => !m.isHiddenSection);

  const mapped: PublicCinemaItem[] = allPublic.map((m) => {
    const eps = getEpisodes(m.id, false);
    const seasons = new Set(eps.map((e) => e.season || 1));
    const hasPoster = Boolean(m.posterFileId || m.posterUrl);
    return {
      id: m.id,
      code: m.code,
      title: m.title,
      originalTitle: m.originalTitle,
      year: m.year || 2024,
      genre: m.genre || "Drama",
      categoryId: m.categoryId || "kino",
      quality: m.quality || "HD",
      language: m.language || "Özbekça",
      description: m.description || "",
      rating: Number((m as unknown as { rating?: number }).rating) || 0,
      accessTier: m.accessTier === "vip" ? "vip" : "free",
      views: m.views || 0,
      hasPoster,
      posterUrl: hasPoster ? `/api/cinema/poster/${encodeURIComponent(m.id)}` : "",
      episodeCount: eps.length,
      seasonCount: seasons.size,
      createdAt: Number((m as unknown as { createdAt?: number }).createdAt || 0),
    };
  });

  const catCounts = new Map<string, number>();
  const genreSet = new Set<string>();
  for (const item of mapped) {
    catCounts.set(item.categoryId, (catCounts.get(item.categoryId) || 0) + 1);
    for (const part of item.genre.split(/[,/·]+/)) {
      const cleaned = part.trim();
      if (cleaned && cleaned.length <= 28) genreSet.add(cleaned);
    }
  }

  const labelMap: Record<string, string> = {
    kino: "Kinolar",
    serial: "Seriallar",
    multfilm: "Multfilmlar",
    anime: "Anime",
    other: "Boşqa",
  };
  const categories = Array.from(catCounts.entries()).map(([id, count]) => ({
    id,
    label: labelMap[id] || id.charAt(0).toUpperCase() + id.slice(1),
    count,
  }));

  let filtered = mapped;
  const q = normalizeTitleKey(params?.q || "");
  if (q) {
    const rawLower = (params?.q || "").trim().toLowerCase();
    filtered = filtered.filter((m) => {
      return (
        normalizeTitleKey(m.title).includes(q) ||
        normalizeTitleKey(m.originalTitle || "").includes(q) ||
        normalizeTitleKey(m.genre).includes(q) ||
        normalizeTitleKey(m.description).includes(q) ||
        m.code.toLowerCase().includes(rawLower) ||
        String(m.year).includes(rawLower)
      );
    });
  }
  if (params?.category && params.category !== "all") {
    if (params.category === "free") {
      filtered = filtered.filter((m) => m.accessTier === "free");
    } else if (params.category === "vip") {
      filtered = filtered.filter((m) => m.accessTier === "vip");
    } else {
      filtered = filtered.filter((m) => m.categoryId === params.category);
    }
  }
  if (params?.genre && params.genre !== "all") {
    const g = params.genre.trim().toLowerCase();
    filtered = filtered.filter((m) => m.genre.toLowerCase().includes(g));
  }

  const sort = params?.sort || "popular";
  filtered = [...filtered].sort((a, b) => {
    if (sort === "rating") return (b.rating || 0) - (a.rating || 0) || b.views - a.views;
    if (sort === "newest") return (b.year || 0) - (a.year || 0) || b.createdAt - a.createdAt;
    return b.views - a.views || (b.rating || 0) - (a.rating || 0);
  });

  const featuredPool = mapped.filter((m) => m.hasPoster);
  const featured =
    (featuredPool.length > 0 ? featuredPool : mapped).sort(
      (a, b) => b.views - a.views || (b.rating || 0) - (a.rating || 0)
    )[0] || null;

  return {
    items: filtered,
    categories,
    genres: Array.from(genreSet).slice(0, 18),
    featured,
  };
}

export function getPublicCinemaMovieDetail(movieId: string): {
  movie: PublicCinemaItem;
  episodes: Array<{
    id: string;
    code: string;
    season: number;
    episodeNumber: number;
    title: string;
    duration?: string;
  }>;
} | null {
  const found: MovieItem | undefined = getMovies(true).find(
    (m) => !m.isHiddenSection && (m.id === movieId || m.code === movieId)
  );
  if (!found) return null;
  const eps: EpisodeItem[] = getEpisodes(found.id, false).sort(
    (a, b) => (a.season || 1) - (b.season || 1) || (a.episodeNumber || 1) - (b.episodeNumber || 1)
  );
  const seasons = new Set(eps.map((e) => e.season || 1));
  const hasPoster = Boolean(found.posterFileId || found.posterUrl);
  return {
    movie: {
      id: found.id,
      code: found.code,
      title: found.title,
      originalTitle: found.originalTitle,
      year: found.year || 2024,
      genre: found.genre || "Drama",
      categoryId: found.categoryId || "kino",
      quality: found.quality || "HD",
      language: found.language || "Özbekça",
      description: found.description || "",
      rating: Number((found as unknown as { rating?: number }).rating) || 0,
      accessTier: found.accessTier === "vip" ? "vip" : "free",
      views: found.views || 0,
      hasPoster,
      posterUrl: hasPoster ? `/api/cinema/poster/${encodeURIComponent(found.id)}` : "",
      episodeCount: eps.length,
      seasonCount: seasons.size,
      createdAt: Number((found as unknown as { createdAt?: number }).createdAt || 0),
    },
    episodes: eps.map((e) => ({
      id: e.id,
      code: e.code,
      season: e.season || 1,
      episodeNumber: e.episodeNumber || 1,
      title: e.title || `${e.episodeNumber || 1}-qism`,
      duration: (e as unknown as { duration?: string }).duration,
    })),
  };
}

function attachBotMatches(items: GlobalMovieMatch[]): GlobalMovieMatch[] {
  const publicMovies = getMovies(true).filter((m) => !m.isHiddenSection);
  const byTitle = new Map<string, MovieItem>();
  for (const m of publicMovies) {
    const k1 = normalizeTitleKey(m.title);
    if (k1) byTitle.set(k1, m);
    const k2 = normalizeTitleKey(m.originalTitle || "");
    if (k2) byTitle.set(k2, m);
  }
  return items.map((item) => {
    const hit =
      byTitle.get(normalizeTitleKey(item.title)) ||
      (item.originalTitle ? byTitle.get(normalizeTitleKey(item.originalTitle)) : undefined);
    if (hit) {
      return {
        ...item,
        inBot: true,
        botMovieCode: hit.code,
        botMovieId: hit.id,
      };
    }
    return item;
  });
}

async function searchViaTmdb(query: string, apiKey: string): Promise<GlobalMovieMatch[]> {
  const endpoint = query
    ? `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(query)}&language=en-US&include_adult=false`
    : `https://api.themoviedb.org/3/trending/all/week?api_key=${encodeURIComponent(apiKey)}&language=en-US`;
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(7_000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{
      id: number;
      media_type?: string;
      title?: string;
      name?: string;
      original_title?: string;
      original_name?: string;
      release_date?: string;
      first_air_date?: string;
      overview?: string;
      vote_average?: number;
      poster_path?: string | null;
    }>;
  };
  return (data.results || [])
    .filter((r) => r.media_type === "movie" || r.media_type === "tv" || !r.media_type)
    .slice(0, 18)
    .map((r) => {
      const title = r.title || r.name || "Untitled";
      const dateStr = r.release_date || r.first_air_date || "";
      const year = Number(dateStr.slice(0, 4)) || 0;
      return {
        externalId: `tmdb_${r.media_type || "movie"}_${r.id}`,
        source: "tmdb" as const,
        title,
        originalTitle: r.original_title || r.original_name || undefined,
        year,
        genre: r.media_type === "tv" ? "Serial" : "Kino",
        description: (r.overview || "").trim(),
        rating: typeof r.vote_average === "number" ? Number(r.vote_average.toFixed(1)) : undefined,
        posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : "",
        inBot: false,
      };
    });
}

async function searchViaItunes(query: string): Promise<GlobalMovieMatch[]> {
  const term = query.trim() || "inception";
  const endpoint = `https://itunes.apple.com/search?media=movie&entity=movie&limit=18&term=${encodeURIComponent(term)}`;
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(7_000) });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{
      trackId?: number;
      trackName?: string;
      releaseDate?: string;
      primaryGenreName?: string;
      longDescription?: string;
      shortDescription?: string;
      artworkUrl100?: string;
      previewUrl?: string;
    }>;
  };
  return (data.results || [])
    .filter((r) => r.trackId && r.trackName)
    .slice(0, 18)
    .map((r) => {
      const year = Number((r.releaseDate || "").slice(0, 4)) || 0;
      const poster = (r.artworkUrl100 || "").replace(/100x100bb/i, "600x600bb");
      return {
        externalId: `itunes_${r.trackId}`,
        source: "itunes" as const,
        title: String(r.trackName || ""),
        year,
        genre: r.primaryGenreName || "Kino",
        description: (r.longDescription || r.shortDescription || "").trim(),
        posterUrl: poster,
        trailerUrl: r.previewUrl || undefined,
        inBot: false,
      };
    });
}

export async function searchGlobalMovies(query: string): Promise<{
  items: GlobalMovieMatch[];
  provider: "tmdb" | "itunes" | "none";
  tmdbConfigured: boolean;
}> {
  const clean = query.trim();
  const tmdbKey = process.env.TMDB_API_KEY?.trim() || "";
  const cacheKey = `${tmdbKey ? "tmdb" : "itunes"}:${clean.toLowerCase()}`;
  const cached = globalSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      items: attachBotMatches(cached.items),
      provider: tmdbKey ? "tmdb" : "itunes",
      tmdbConfigured: Boolean(tmdbKey),
    };
  }

  let raw: GlobalMovieMatch[] = [];
  let provider: "tmdb" | "itunes" | "none" = "none";

  try {
    if (tmdbKey) {
      raw = await searchViaTmdb(clean, tmdbKey);
      provider = "tmdb";
    } else if (clean) {
      raw = await searchViaItunes(clean);
      provider = "itunes";
    } else {
      raw = await searchViaItunes("2024");
      provider = "itunes";
    }
  } catch {
    raw = [];
  }

  globalSearchCache.set(cacheKey, { expiresAt: Date.now() + GLOBAL_CACHE_TTL_MS, items: raw });
  if (globalSearchCache.size > 120) {
    const firstKey = globalSearchCache.keys().next().value;
    if (firstKey) globalSearchCache.delete(firstKey);
  }

  return {
    items: attachBotMatches(raw),
    provider,
    tmdbConfigured: Boolean(tmdbKey),
  };
}

export function submitMissingMovieFromApp(params: {
  userId: number;
  userName: string;
  title: string;
  year?: number;
}) {
  const cleanTitle = params.title.trim().slice(0, 180);
  const label = params.year && params.year > 1900 ? `${cleanTitle} (${params.year})` : cleanTitle;
  return addMovieRequest(
    Math.max(1, Math.floor(params.userId || 0)),
    (params.userName || "Foydalanuvçi").trim().slice(0, 80),
    label
  );
}
