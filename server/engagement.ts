import crypto from "node:crypto";
import {
  analyzeSeriesGaps,
  getDb,
  getEpisodes,
  getMovieByCode,
  getMovies,
  getMovieRequests,
  KNOWN_FRANCHISE_CHECKLIST,
} from "./database.ts";
import type { MovieItem } from "../src/types/kino.ts";

function normalizeUzbekForMatch(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[oö][‘'`’]/g, "o")
    .replace(/[gğ][‘'`’]/g, "g")
    .replace(/ö/g, "o")
    .replace(/ğ/g, "g")
    .replace(/ş/g, "sh")
    .replace(/ç/g, "ch")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
import { ensureArenaQuizSchema } from "./arenaFeatures.ts";
import { resolveDailyAtmosphere } from "../src/utils/atmosphere.ts";

let engagementReady = false;

export function ensureEngagementSchema(): void {
  if (engagementReady) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS daily_gift_claims (
      user_id INTEGER NOT NULL,
      claim_date TEXT NOT NULL,
      reward_type TEXT NOT NULL,
      reward_text TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, claim_date)
    );

    CREATE TABLE IF NOT EXISTS watch_polls (
      id TEXT PRIMARY KEY,
      creator_id INTEGER NOT NULL,
      creator_name TEXT NOT NULL,
      movie_codes_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS watch_poll_votes (
      poll_id TEXT NOT NULL,
      voter_id INTEGER NOT NULL,
      movie_code TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (poll_id, voter_id)
    );

    CREATE TABLE IF NOT EXISTS movie_subscriptions (
      user_id INTEGER NOT NULL,
      movie_code TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, movie_code)
    );

    CREATE TABLE IF NOT EXISTS genre_subscriptions (
      user_id INTEGER NOT NULL,
      genre_key TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, genre_key)
    );
  `);
  engagementReady = true;
}

export function getTashkentDateKey(dateMs: number = Date.now()): string {
  const d = new Date(dateMs + 5 * 3600_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getDailyGiftBoxTitle(dateMs: number = Date.now()): {
  emoji: string;
  labelUz: string;
  shortLabelUz: string;
} {
  const atm = resolveDailyAtmosphere(dateMs);
  if (atm.holiday?.id === "new_year") {
    return {
      emoji: "🎁",
      labelUz: "Yangi yil sirli sovğa qutisi",
      shortLabelUz: "🎁 Yangi yil sovğasi",
    };
  }
  if (atm.holiday?.id === "navruz") {
    return {
      emoji: "🌸",
      labelUz: "Navröz bayram sandig‘i",
      shortLabelUz: "🌸 Navröz sandig‘i",
    };
  }
  if (atm.holiday) {
    return {
      emoji: atm.holiday.emoji,
      labelUz: `${atm.holiday.nameUz} sovğa qutisi`,
      shortLabelUz: `${atm.holiday.emoji} Sirli sovğa`,
    };
  }
  if (atm.season === "winter") {
    return { emoji: "🎁", labelUz: "Qişki sirli sovğa qutisi", shortLabelUz: "🎁 Sirli sovğa" };
  }
  if (atm.season === "spring") {
    return { emoji: "🌷", labelUz: "Bahorgi sirli sovğa qutisi", shortLabelUz: "🌷 Sirli sovğa" };
  }
  if (atm.season === "summer") {
    return { emoji: "☀️", labelUz: "Yozgi sirli sovğa qutisi", shortLabelUz: "☀️ Sirli sovğa" };
  }
  return { emoji: "🍁", labelUz: "Kuzgi sirli xazina qutisi", shortLabelUz: "🍁 Sirli sovğa" };
}

export function hasClaimedDailyGift(userId: number, dateMs: number = Date.now()): boolean {
  ensureEngagementSchema();
  const dateKey = getTashkentDateKey(dateMs);
  const row = getDb()
    .prepare("SELECT 1 FROM daily_gift_claims WHERE user_id = ? AND claim_date = ?")
    .get(userId, dateKey);
  return Boolean(row);
}

export type GiftRewardType = "quiz_points" | "premium_day" | "hidden_quota" | "movie_pick";

export interface GiftClaimResult {
  alreadyClaimed: boolean;
  rewardType: GiftRewardType;
  rewardTitleUz: string;
  rewardBodyUz: string;
  recommendedMovie?: MovieItem;
  boxTitleUz: string;
}

export function claimDailyGiftBox(
  userId: number,
  displayName: string,
  dateMs: number = Date.now()
): GiftClaimResult {
  ensureEngagementSchema();
  const db = getDb();
  const dateKey = getTashkentDateKey(dateMs);
  const box = getDailyGiftBoxTitle(dateMs);

  const prev = db
    .prepare("SELECT reward_type, reward_text FROM daily_gift_claims WHERE user_id = ? AND claim_date = ?")
    .get(userId, dateKey) as { reward_type: GiftRewardType; reward_text: string } | undefined;

  if (prev) {
    return {
      alreadyClaimed: true,
      rewardType: prev.reward_type,
      rewardTitleUz: "Bugungi sovğa allaqaçon oçilgan!",
      rewardBodyUz: `${prev.reward_text}\n\nErtaga yana yangi sovğa kutib qoladi.`,
      boxTitleUz: box.labelUz,
    };
  }

  // Deterministic yet exciting reward roll per user+day
  const hash = crypto
    .createHash("sha256")
    .update(`${userId}:${dateKey}:cinerova-gift`)
    .digest()[0];
  const roll = hash % 100;

  let rewardType: GiftRewardType = "quiz_points";
  let rewardTitleUz = "";
  let rewardBodyUz = "";
  let recommendedMovie: MovieItem | undefined;

  if (roll < 20) {
    // 20%: 1-day free Premium!
    rewardType = "premium_day";
    const now = dateMs;
    const existingPrem = db
      .prepare("SELECT expires_at FROM premium WHERE user_id = ?")
      .get(userId) as { expires_at: number } | undefined;
    const baseMs = existingPrem && existingPrem.expires_at > now ? existingPrem.expires_at : now;
    const newExpiry = baseMs + 24 * 3600_000;
    db.prepare(
      `INSERT INTO premium (user_id, plan_id, status, granted_by, started_at, expires_at)
       VALUES (?, 'gift-1d', 'active', 'daily_gift', ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET status = 'active', expires_at = excluded.expires_at, granted_by = 'daily_gift'`
    ).run(userId, now, newExpiry);
    rewardTitleUz = "👑 Tabriklaymiz! 1 kunlik BEPUL Premium!";
    rewardBodyUz = "Bugungi sovğa qutisidan 24 soatlik Premium obuna çiqdi. Reklamasiz va barcha kontentlarga oçiq kirişdan bahramand böling!";
  } else if (roll < 55) {
    // 35%: +20 Kino viktorinasi points!
    rewardType = "quiz_points";
    ensureArenaQuizSchema();
    const safeName = (displayName || "A’zo").slice(0, 60);
    const existingQ = db
      .prepare("SELECT score FROM arena_quiz_stats WHERE user_id = ?")
      .get(userId) as { score: number } | undefined;
    if (existingQ) {
      db.prepare("UPDATE arena_quiz_stats SET score = score + 20, display_name = ?, updated_at = ? WHERE user_id = ?").run(
        safeName,
        dateMs,
        userId
      );
    } else {
      db.prepare(
        "INSERT INTO arena_quiz_stats (user_id, display_name, score, games_played, correct_total, best_streak, updated_at) VALUES (?, ?, 20, 0, 0, 0, ?)"
      ).run(userId, safeName, dateMs);
    }
    rewardTitleUz = "🏆 +20 Viktorina balli!";
    rewardBodyUz = "Hisobingizga +20 Kino viktorinasi balli qöşildi. Öyinlar va Çat bölimida reytingingiz oşdi!";
  } else if (roll < 78) {
    // 23%: +3 maxfiy qidiruv bonusi!
    rewardType = "hidden_quota";
    try {
      db.prepare(
        "UPDATE hidden_search_usage SET count = MAX(0, count - 3) WHERE user_id = ? AND day_key = ?"
      ).run(userId, dateKey);
    } catch {
      // Safe if user hasn't searched today
    }
    rewardTitleUz = "🔎 +3 Maxfiy qidiruv bonusi!";
    rewardBodyUz = "Bugungi /maxfiy bölimidagi qidiruv limitingizga +3 ta qöşimça imkoniyat qöşildi!";
  } else {
    // 22%: Curated surprise movie pick!
    rewardType = "movie_pick";
    const pubMovies = getMovies(false).filter((m) => !/^q\d+/i.test(m.code));
    if (pubMovies.length > 0) {
      recommendedMovie = pubMovies[hash % pubMovies.length];
      rewardTitleUz = `🎬 Bugungi maxsus film tavsiyasi: ${recommendedMovie.title}`;
      rewardBodyUz = `Kod: ${recommendedMovie.code} · ${recommendedMovie.year} · ${recommendedMovie.quality}\nQutidan sizga bugun oqşom tomoşa qiliş uçun ajoyib film çiqdi!`;
    } else {
      rewardType = "quiz_points";
      rewardTitleUz = "🎉 +20 Viktorina bonusi!";
      rewardBodyUz = "Bugungi sirli sovğangiz faollaştirildi. Kino oqşomingiz maroqli ötsin!";
    }
  }

  db.prepare(
    "INSERT OR REPLACE INTO daily_gift_claims (user_id, claim_date, reward_type, reward_text, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(userId, dateKey, rewardType, `${rewardTitleUz}\n${rewardBodyUz}`, dateMs);

  return {
    alreadyClaimed: false,
    rewardType,
    rewardTitleUz,
    rewardBodyUz,
    recommendedMovie,
    boxTitleUz: box.labelUz,
  };
}

// ===== Idea #3: Watch-Together Polls =====
export interface WatchPollOptionView {
  movieCode: string;
  title: string;
  year: number;
  votes: number;
}

export interface WatchPollView {
  id: string;
  creatorId: number;
  creatorName: string;
  options: WatchPollOptionView[];
  totalVotes: number;
}

export function createWatchPoll(params: {
  creatorId: number;
  creatorName: string;
  movieCodes: string[];
}): WatchPollView | null {
  ensureEngagementSchema();
  const db = getDb();
  const uniqueCodes: string[] = [];
  for (const raw of params.movieCodes) {
    const c = String(raw || "").trim().replace(/^#/, "");
    if (!c) continue;
    const mv = getMovieByCode(c, false);
    if (mv && !uniqueCodes.includes(mv.code)) {
      uniqueCodes.push(mv.code);
    }
    if (uniqueCodes.length >= 3) break;
  }

  if (uniqueCodes.length < 2) {
    // Auto-fill with popular/published movies so users always get a ready poll
    const pub = getMovies(false).filter((m) => !/^q\d+/i.test(m.code) && !uniqueCodes.includes(m.code));
    for (const mv of pub) {
      uniqueCodes.push(mv.code);
      if (uniqueCodes.length >= 3) break;
    }
  }
  if (uniqueCodes.length < 2) return null;

  const id = `p${crypto.randomBytes(4).toString("hex")}`;
  db.prepare(
    "INSERT INTO watch_polls (id, creator_id, creator_name, movie_codes_json, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, params.creatorId, (params.creatorName || "Foydalanuvchi").slice(0, 60), JSON.stringify(uniqueCodes), Date.now());

  return getWatchPollView(id);
}

export function castWatchPollVote(pollId: string, voterId: number, movieCode: string): WatchPollView | null {
  ensureEngagementSchema();
  const view = getWatchPollView(pollId);
  if (!view) return null;
  if (!view.options.some((o) => o.movieCode.toLowerCase() === movieCode.toLowerCase())) {
    return view;
  }
  getDb()
    .prepare(
      `INSERT INTO watch_poll_votes (poll_id, voter_id, movie_code, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(poll_id, voter_id) DO UPDATE SET movie_code = excluded.movie_code, created_at = excluded.created_at`
    )
    .run(pollId, voterId, movieCode, Date.now());
  return getWatchPollView(pollId);
}

export function getWatchPollView(pollId: string): WatchPollView | null {
  ensureEngagementSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT id, creator_id, creator_name, movie_codes_json FROM watch_polls WHERE id = ?")
    .get(pollId) as
    | { id: string; creator_id: number; creator_name: string; movie_codes_json: string }
    | undefined;
  if (!row) return null;

  let codes: string[] = [];
  try {
    const parsed = JSON.parse(row.movie_codes_json);
    if (Array.isArray(parsed)) codes = parsed.map(String);
  } catch {
    codes = [];
  }

  const voteRows = db
    .prepare("SELECT movie_code, COUNT(*) as cnt FROM watch_poll_votes WHERE poll_id = ? GROUP BY movie_code")
    .all(pollId) as Array<{ movie_code: string; cnt: number }>;
  const voteMap = new Map<string, number>();
  let totalVotes = 0;
  for (const vr of voteRows) {
    const c = Number(vr.cnt || 0);
    voteMap.set(vr.movie_code.toLowerCase(), c);
    totalVotes += c;
  }

  const options: WatchPollOptionView[] = codes.map((code) => {
    const mv = getMovieByCode(code, false);
    return {
      movieCode: code,
      title: mv?.title || `Kod #${code}`,
      year: mv?.year || 2026,
      votes: voteMap.get(code.toLowerCase()) || 0,
    };
  });

  return {
    id: row.id,
    creatorId: Number(row.creator_id),
    creatorName: row.creator_name,
    options,
    totalVotes,
  };
}

// ===== Idea #6: New Episode & Favorite Genre Subscriptions =====
export const SUBSCRIPTION_GENRES: ReadonlyArray<{ key: string; labelUz: string }> = [
  { key: "fantastika", labelUz: "Fantastika" },
  { key: "jangari", labelUz: "Jangari" },
  { key: "komediya", labelUz: "Komediya" },
  { key: "drama", labelUz: "Drama" },
  { key: "qorqinchli", labelUz: "Qörqinchli" },
  { key: "serial", labelUz: "Serial" },
  { key: "multfilm", labelUz: "Multfilm" },
];

export function isSubscribedToMovie(userId: number, movieCode: string): boolean {
  ensureEngagementSchema();
  const row = getDb()
    .prepare("SELECT 1 FROM movie_subscriptions WHERE user_id = ? AND LOWER(movie_code) = LOWER(?)")
    .get(userId, movieCode);
  return Boolean(row);
}

export function toggleMovieSubscription(userId: number, movieCode: string): boolean {
  ensureEngagementSchema();
  const db = getDb();
  const clean = movieCode.trim();
  const existing = db
    .prepare("SELECT 1 FROM movie_subscriptions WHERE user_id = ? AND LOWER(movie_code) = LOWER(?)")
    .get(userId, clean);
  if (existing) {
    db.prepare("DELETE FROM movie_subscriptions WHERE user_id = ? AND LOWER(movie_code) = LOWER(?)").run(
      userId,
      clean
    );
    return false;
  }
  db.prepare(
    "INSERT OR IGNORE INTO movie_subscriptions (user_id, movie_code, created_at) VALUES (?, ?, ?)"
  ).run(userId, clean, Date.now());
  return true;
}

export function toggleGenreSubscription(userId: number, genreKey: string): boolean {
  ensureEngagementSchema();
  const db = getDb();
  const clean = genreKey.trim().toLowerCase();
  const existing = db
    .prepare("SELECT 1 FROM genre_subscriptions WHERE user_id = ? AND genre_key = ?")
    .get(userId, clean);
  if (existing) {
    db.prepare("DELETE FROM genre_subscriptions WHERE user_id = ? AND genre_key = ?").run(userId, clean);
    return false;
  }
  db.prepare(
    "INSERT OR IGNORE INTO genre_subscriptions (user_id, genre_key, created_at) VALUES (?, ?, ?)"
  ).run(userId, clean, Date.now());
  return true;
}

export function getUserSubscriptions(userId: number): {
  movieCodes: string[];
  genreKeys: string[];
} {
  ensureEngagementSchema();
  const db = getDb();
  const mvRows = db
    .prepare("SELECT movie_code FROM movie_subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30")
    .all(userId) as Array<{ movie_code: string }>;
  const gnRows = db
    .prepare("SELECT genre_key FROM genre_subscriptions WHERE user_id = ?")
    .all(userId) as Array<{ genre_key: string }>;
  return {
    movieCodes: mvRows.map((r) => r.movie_code),
    genreKeys: gnRows.map((r) => r.genre_key),
  };
}

export function listSubscribersForNewMedia(movie: MovieItem, isNewEpisode: boolean): number[] {
  ensureEngagementSchema();
  const db = getDb();
  const recipients = new Set<number>();

  if (isNewEpisode) {
    const mvSubs = db
      .prepare("SELECT user_id FROM movie_subscriptions WHERE LOWER(movie_code) = LOWER(?)")
      .all(movie.code) as Array<{ user_id: number }>;
    for (const r of mvSubs) recipients.add(Number(r.user_id));
  }

  const hay = normalizeUzbekForMatch(`${movie.categoryId} ${movie.genre || ""}`);
  const matchedKeys = SUBSCRIPTION_GENRES.filter((g) => hay.includes(g.key)).map((g) => g.key);
  if (matchedKeys.length > 0) {
    const placeholders = matchedKeys.map(() => "?").join(",");
    const gnSubs = db
      .prepare(`SELECT DISTINCT user_id FROM genre_subscriptions WHERE genre_key IN (${placeholders})`)
      .all(...matchedKeys) as Array<{ user_id: number }>;
    for (const r of gnSubs) recipients.add(Number(r.user_id));
  }
  return Array.from(recipients).filter((id) => Number.isFinite(id) && id > 0);
}

// ===== Staff-only Missing Movies & Franchise Gaps Report =====
export interface MissingMoviesReport {
  episodeGaps: Array<{ code: string; title: string; missingSummary: string }>;
  franchiseMissing: Array<{ franchiseTitle: string; missingParts: string[] }>;
  requestedMissing: Array<{ title: string; count: number }>;
}

export function buildMissingMoviesReport(): MissingMoviesReport {
  const allPub = getMovies(false);

  // 1. Episode / part number gaps in existing multi-part titles
  const episodeGaps: Array<{ code: string; title: string; missingSummary: string }> = [];
  for (const m of allPub) {
    const eps = getEpisodes(m.id, true);
    if (eps.length < 2) continue;
    const gap = analyzeSeriesGaps(m.id);
    if (gap.allMissingCount > 0) {
      const summary = gap.seasons
        .filter((s) => s.missingNumbers.length > 0)
        .map((s) => `${s.title}: ${s.missingNumbers.slice(0, 8).join(", ")}${s.missingNumbers.length > 8 ? "…" : ""}`)
        .join(" | ");
      episodeGaps.push({
        code: m.code,
        title: m.title,
        missingSummary: summary,
      });
    }
  }

  // 2. Missing parts in major known movie franchises (e.g. Avatar, Qasoskorlar, Garri Potter)
  const franchiseMissing: Array<{ franchiseTitle: string; missingParts: string[] }> = [];
  for (const fr of KNOWN_FRANCHISE_CHECKLIST) {
    const matchedParent = allPub.find((m) => normalizeUzbekForMatch(m.title) === fr.baseKey);
    const parentEps = matchedParent ? getEpisodes(matchedParent.id, true) : [];
    const presentText = normalizeUzbekForMatch(
      [
        matchedParent?.title || "",
        ...parentEps.map((e) => `${e.title || ""} ${e.episodeNumber}`),
        ...allPub
          .filter((m) => normalizeUzbekForMatch(m.title).startsWith(fr.baseKey))
          .map((m) => m.title),
      ].join(" ")
    );
    const presentNums = new Set(parentEps.map((e) => e.episodeNumber));
    const missing: string[] = [];
    for (const part of fr.parts) {
      const hasByNum = presentNums.has(part.partNumber);
      const hasByKw =
        part.keywords.some((kw) => presentText.includes(normalizeUzbekForMatch(kw))) ||
        (part.partNumber === 1 && Boolean(matchedParent) && parentEps.length === 0);
      if (!hasByNum && !hasByKw) {
        missing.push(part.title);
      }
    }
    if (matchedParent && missing.length > 0) {
      franchiseMissing.push({
        franchiseTitle: fr.baseTitle,
        missingParts: missing,
      });
    }
  }

  // 3. Pending user movie requests not yet in catalog
  const reqMap = new Map<string, { title: string; count: number }>();
  try {
    const reqs = getMovieRequests();
    for (const r of reqs) {
      const raw = String((r as unknown as { query?: string; movie_title?: string }).query || (r as unknown as { movie_title?: string }).movie_title || "").trim();
      const status = String((r as unknown as { status?: string }).status || "pending");
      if (!raw || status === "resolved" || status === "added") continue;
      const key = normalizeUzbekForMatch(raw);
      if (!key) continue;
      const alreadyExists = allPub.some((m) => normalizeUzbekForMatch(m.title).includes(key));
      if (alreadyExists) continue;
      const prev = reqMap.get(key);
      if (prev) prev.count += 1;
      else reqMap.set(key, { title: raw, count: 1 });
    }
  } catch {
    // Safe fallback
  }

  return {
    episodeGaps: episodeGaps.slice(0, 15),
    franchiseMissing: franchiseMissing.slice(0, 12),
    requestedMissing: Array.from(reqMap.values()).sort((a, b) => b.count - a.count).slice(0, 12),
  };
}
