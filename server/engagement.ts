import crypto from "node:crypto";
import {
  analyzeSeriesGaps,
  getDb,
  getEpisodes,
  getMovieByCode,
  getMovies,
  getMovieRequests,
  KNOWN_FRANCHISE_CHECKLIST,
  processAutoWatchConfirmations,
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

    CREATE TABLE IF NOT EXISTS watch_bookmarks (
      user_id INTEGER NOT NULL,
      movie_code TEXT NOT NULL,
      movie_title TEXT NOT NULL,
      season INTEGER NOT NULL DEFAULT 1,
      episode INTEGER NOT NULL DEFAULT 1,
      timestamp_text TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, movie_code)
    );
    CREATE INDEX IF NOT EXISTS idx_wb_user_time ON watch_bookmarks(user_id, updated_at DESC);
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

// ===== «Kino-Pasport» (Infinite Levels, Badges & Bi-Monthly Top 3 Premium Awards) =====
export interface KinoPassportInfo {
  userId: number;
  totalWatched: number;
  monthlyWatched: number;
  monthlyRank: number | null;
  biMonthlyWatched: number;
  biMonthlyRank: number | null;
  biMonthlyCycleKey: string;
  biMonthlyLabelUz: string;
  levelNumber: number;
  levelKey: string;
  levelTitleUz: string;
  levelBadge: string;
  nextLevelTarget: number;
  nextLevelTitleUz: string;
  progressPercent: number;
  monthKey: string;
}

export interface MonthlyViewerRankItem {
  rank: number;
  userId: number;
  displayName: string;
  watchedCount: number;
  levelBadge: string;
  levelTitleUz?: string;
  levelNumber?: number;
}

const KINO_LEVEL_TIERS: Array<{
  min: number;
  key: string;
  title: string;
  badge: string;
}> = [
  { min: 0, key: "tomoshachi", title: "Tomoşaçi", badge: "🎬" },
  { min: 10, key: "kinoman", title: "Kinoman", badge: "🍿" },
  { min: 50, key: "rejissyor", title: "Rejissyor", badge: "🎥" },
  { min: 100, key: "afsona", title: "Afsona", badge: "🏆" },
  { min: 200, key: "kino_ustasi", title: "Kino Ustasi", badge: "⭐" },
  { min: 350, key: "oltin_tomoshachi", title: "Oltin Tomoşaçi", badge: "👑" },
  { min: 500, key: "akademik", title: "Akademik", badge: "🎖" },
  { min: 750, key: "kino_qiroli", title: "Kino Qiroli", badge: "🔥" },
  { min: 1000, key: "super_yulduz", title: "Super Yulduz", badge: "🌟" },
  { min: 1500, key: "mutlaq_afsona", title: "Mutlaq Afsona", badge: "💎" },
];

const ROMAN_LEVELS = [
  "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
];

function toRomanPrestige(n: number): string {
  if (n >= 1 && n <= ROMAN_LEVELS.length) return ROMAN_LEVELS[n - 1];
  return `#${n}`;
}

export function resolveKinoLevel(totalWatched: number): {
  levelNumber: number;
  levelKey: string;
  levelTitleUz: string;
  levelBadge: string;
  nextLevelTarget: number;
  nextLevelTitleUz: string;
  progressPercent: number;
} {
  const n = Math.max(0, Math.floor(totalWatched));

  // Infinite prestige progression beyond 1500+ films (every +250 films = next prestige rank forever!)
  if (n >= 1500) {
    const step = 250;
    const prestigeIdx = Math.floor((n - 1500) / step) + 1;
    const curMin = 1500 + (prestigeIdx - 1) * step;
    const nextTarget = curMin + step;
    return {
      levelNumber: KINO_LEVEL_TIERS.length + prestigeIdx - 1,
      levelKey: `mutlaq_afsona_${prestigeIdx}`,
      levelTitleUz: `Mutlaq Afsona ${toRomanPrestige(prestigeIdx)}`,
      levelBadge: "💎",
      nextLevelTarget: nextTarget,
      nextLevelTitleUz: `Mutlaq Afsona ${toRomanPrestige(prestigeIdx + 1)}`,
      progressPercent: Math.min(99, Math.round(((n - curMin) / step) * 100)),
    };
  }

  let idx = 0;
  for (let i = 0; i < KINO_LEVEL_TIERS.length; i++) {
    if (n >= KINO_LEVEL_TIERS[i].min) idx = i;
  }
  const cur = KINO_LEVEL_TIERS[idx];
  const next = KINO_LEVEL_TIERS[idx + 1]!;
  const span = Math.max(1, next.min - cur.min);
  return {
    levelNumber: idx + 1,
    levelKey: cur.key,
    levelTitleUz: cur.title,
    levelBadge: cur.badge,
    nextLevelTarget: next.min,
    nextLevelTitleUz: next.title,
    progressPercent: Math.max(0, Math.min(99, Math.round(((n - cur.min) / span) * 100))),
  };
}

export function getTashkentMonthStartMs(dateMs: number = Date.now()): {
  monthKey: string;
  startMs: number;
} {
  const shifted = new Date(dateMs + 5 * 3600_000);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
  const startUtcMs = Date.UTC(y, m, 1, 0, 0, 0) - 5 * 3600_000;
  return { monthKey, startMs: startUtcMs };
}

const UZ_SHORT_MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyn", "Iyl", "Avg", "Sen", "Okt", "Noy", "Dek"];

export function getBiMonthlyCycleInfo(dateMs: number = Date.now()): {
  cycleKey: string;
  labelUz: string;
  startMs: number;
  endMs: number;
} {
  const shifted = new Date(dateMs + 5 * 3600_000);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth(); // 0..11
  const periodIdx = Math.floor(m / 2); // 0..5
  const startMonth = periodIdx * 2;
  const startMs = Date.UTC(y, startMonth, 1, 0, 0, 0) - 5 * 3600_000;
  const endMs = Date.UTC(y, startMonth + 2, 1, 0, 0, 0) - 5 * 3600_000;
  const cycleKey = `${y}-P${periodIdx + 1}`;
  const labelUz = `${UZ_SHORT_MONTHS[startMonth]}–${UZ_SHORT_MONTHS[startMonth + 1]} ${y}`;
  return { cycleKey, labelUz, startMs, endMs };
}

export function getPreviousBiMonthlyCycleInfo(dateMs: number = Date.now()): {
  cycleKey: string;
  labelUz: string;
  startMs: number;
  endMs: number;
} {
  const cur = getBiMonthlyCycleInfo(dateMs);
  return getBiMonthlyCycleInfo(cur.startMs - 86_400_000);
}

export function getKinoPassport(userId: number, dateMs: number = Date.now()): KinoPassportInfo {
  processAutoWatchConfirmations(dateMs);
  const db = getDb();
  const { monthKey, startMs } = getTashkentMonthStartMs(dateMs);
  const bi = getBiMonthlyCycleInfo(dateMs);

  let totalWatched = 0;
  let monthlyWatched = 0;
  let monthlyRank: number | null = null;
  let biMonthlyWatched = 0;
  let biMonthlyRank: number | null = null;
  try {
    const tRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM history WHERE user_id = ? AND confirmed_watch = 1")
      .get(userId) as { cnt?: number } | undefined;
    totalWatched = Number(tRow?.cnt || 0);

    const mRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM history WHERE user_id = ? AND confirmed_watch = 1 AND COALESCE(confirmed_at, watched_at) >= ?")
      .get(userId, startMs) as { cnt?: number } | undefined;
    monthlyWatched = Number(mRow?.cnt || 0);

    if (monthlyWatched > 0) {
      const rankRow = db
        .prepare(
          `SELECT COUNT(*) AS ahead FROM (
             SELECT user_id, COUNT(*) AS cnt
             FROM history
             WHERE confirmed_watch = 1 AND COALESCE(confirmed_at, watched_at) >= ?
             GROUP BY user_id
             HAVING cnt > ?
           )`
        )
        .get(startMs, monthlyWatched) as { ahead?: number } | undefined;
      monthlyRank = Number(rankRow?.ahead || 0) + 1;
    }

    const bRow = db
      .prepare(
        "SELECT COUNT(*) AS cnt FROM history WHERE user_id = ? AND confirmed_watch = 1 AND COALESCE(confirmed_at, watched_at) >= ? AND COALESCE(confirmed_at, watched_at) < ?"
      )
      .get(userId, bi.startMs, bi.endMs) as { cnt?: number } | undefined;
    biMonthlyWatched = Number(bRow?.cnt || 0);

    if (biMonthlyWatched > 0) {
      const bRankRow = db
        .prepare(
          `SELECT COUNT(*) AS ahead FROM (
             SELECT user_id, COUNT(*) AS cnt
             FROM history
             WHERE confirmed_watch = 1 AND COALESCE(confirmed_at, watched_at) >= ? AND COALESCE(confirmed_at, watched_at) < ?
             GROUP BY user_id
             HAVING cnt > ?
           )`
        )
        .get(bi.startMs, bi.endMs, biMonthlyWatched) as { ahead?: number } | undefined;
      biMonthlyRank = Number(bRankRow?.ahead || 0) + 1;
    }
  } catch {
    // Safe fallback if history table isn't initialized yet
  }

  const lvl = resolveKinoLevel(totalWatched);
  return {
    userId,
    totalWatched,
    monthlyWatched,
    monthlyRank,
    biMonthlyWatched,
    biMonthlyRank,
    biMonthlyCycleKey: bi.cycleKey,
    biMonthlyLabelUz: bi.labelUz,
    ...lvl,
    monthKey,
  };
}

export function getBiMonthlyViewerLeaderboard(
  limit = 10,
  startMs?: number,
  endMs?: number,
  dateMs: number = Date.now()
): MonthlyViewerRankItem[] {
  processAutoWatchConfirmations(dateMs);
  const db = getDb();
  const bi = startMs !== undefined && endMs !== undefined ? { startMs, endMs } : getBiMonthlyCycleInfo(dateMs);
  const safeLimit = Math.min(20, Math.max(1, Math.floor(limit)));
  try {
    const rows = db
      .prepare(
        `SELECT h.user_id, COUNT(*) AS cnt,
                (SELECT COUNT(*) FROM history h2 WHERE h2.user_id = h.user_id AND h2.confirmed_watch = 1) AS total_cnt,
                u.first_name, u.username
         FROM history h
         LEFT JOIN users u ON u.id = h.user_id
         WHERE h.confirmed_watch = 1
           AND COALESCE(h.confirmed_at, h.watched_at) >= ?
           AND COALESCE(h.confirmed_at, h.watched_at) < ?
         GROUP BY h.user_id
         ORDER BY cnt DESC, total_cnt DESC
         LIMIT ?`
      )
      .all(bi.startMs, bi.endMs, safeLimit) as Array<{
        user_id: number;
        cnt: number;
        total_cnt: number;
        first_name?: string | null;
        username?: string | null;
      }>;
    return rows.map((r, idx) => {
      const lvl = resolveKinoLevel(Number(r.total_cnt || 0));
      const cleanName = (r.first_name || "").trim() || (r.username ? `@${r.username}` : `A’zo #${r.user_id}`);
      return {
        rank: idx + 1,
        userId: Number(r.user_id),
        displayName: cleanName.slice(0, 32),
        watchedCount: Number(r.cnt || 0),
        levelBadge: lvl.levelBadge,
        levelTitleUz: lvl.levelTitleUz,
        levelNumber: lvl.levelNumber,
      };
    });
  } catch {
    return [];
  }
}

export function getMonthlyViewerLeaderboard(
  limit = 10,
  dateMs: number = Date.now()
): MonthlyViewerRankItem[] {
  processAutoWatchConfirmations(dateMs);
  const db = getDb();
  const { startMs } = getTashkentMonthStartMs(dateMs);
  const safeLimit = Math.min(20, Math.max(1, Math.floor(limit)));
  try {
    const rows = db
      .prepare(
        `SELECT h.user_id, COUNT(*) AS cnt,
                (SELECT COUNT(*) FROM history h2 WHERE h2.user_id = h.user_id AND h2.confirmed_watch = 1) AS total_cnt,
                u.first_name, u.username
         FROM history h
         LEFT JOIN users u ON u.id = h.user_id
         WHERE h.confirmed_watch = 1 AND COALESCE(h.confirmed_at, h.watched_at) >= ?
         GROUP BY h.user_id
         ORDER BY cnt DESC, total_cnt DESC
         LIMIT ?`
      )
      .all(startMs, safeLimit) as Array<{
        user_id: number;
        cnt: number;
        total_cnt: number;
        first_name?: string | null;
        username?: string | null;
      }>;
    return rows.map((r, idx) => {
      const lvl = resolveKinoLevel(Number(r.total_cnt || 0));
      const cleanName = (r.first_name || "").trim() || (r.username ? `@${r.username}` : `A’zo #${r.user_id}`);
      return {
        rank: idx + 1,
        userId: Number(r.user_id),
        displayName: cleanName.slice(0, 32),
        watchedCount: Number(r.cnt || 0),
        levelBadge: lvl.levelBadge,
        levelTitleUz: lvl.levelTitleUz,
        levelNumber: lvl.levelNumber,
      };
    });
  } catch {
    return [];
  }
}

export const BIMONTHLY_REWARD_DAYS = [30, 15, 10] as const; // 1st: 1 month, 2nd: 15 days, 3rd: 10 days
const BIMONTHLY_AWARDED_KEY = "kino_passport_bimonthly_awarded_v1";

export interface BiMonthlyAwardWinner {
  rank: 1 | 2 | 3;
  userId: number;
  displayName: string;
  watchedCount: number;
  days: number;
  expiresAt: number;
  cycleKey: string;
  labelUz: string;
}

function grantCustomPremiumDays(userId: number, days: number, grantedBy: string, nowMs: number): number {
  const db = getDb();
  const existing = db
    .prepare("SELECT expires_at, status FROM premium WHERE user_id = ?")
    .get(userId) as { expires_at?: number; status?: string } | undefined;
  const activeExp =
    existing && existing.status === "active" && Number(existing.expires_at || 0) > nowMs
      ? Number(existing.expires_at)
      : nowMs;
  const expiresAt = activeExp + days * 86_400_000;
  db.prepare(
    `INSERT OR IGNORE INTO users (id, first_name, role, joined_at, last_active_at)
     VALUES (?, ?, 'premium', ?, ?)`
  ).run(userId, `A’zo ${userId}`, nowMs, nowMs);
  db.prepare(
    `INSERT INTO premium (user_id, plan_id, status, granted_by, started_at, expires_at)
     VALUES (?, ?, 'active', ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       plan_id = excluded.plan_id,
       status = 'active',
       granted_by = excluded.granted_by,
       expires_at = excluded.expires_at`
  ).run(userId, `passport-${days}d`, grantedBy, nowMs, expiresAt);
  return expiresAt;
}

export function checkAndAwardBiMonthlyPassportRewards(
  dateMs: number = Date.now(),
  targetCycleOverride?: { cycleKey: string; labelUz: string; startMs: number; endMs: number }
): { cycleKey: string; labelUz: string; awarded: BiMonthlyAwardWinner[]; alreadyAwarded: boolean } {
  const db = getDb();
  const prevCycle = targetCycleOverride || getPreviousBiMonthlyCycleInfo(dateMs);

  let awardedMap: Record<string, BiMonthlyAwardWinner[]> = {};
  try {
    const row = db
      .prepare("SELECT value_json FROM settings WHERE key = ?")
      .get(BIMONTHLY_AWARDED_KEY) as { value_json?: string } | undefined;
    if (row?.value_json) awardedMap = JSON.parse(row.value_json);
  } catch {
    awardedMap = {};
  }

  if (awardedMap[prevCycle.cycleKey]) {
    return {
      cycleKey: prevCycle.cycleKey,
      labelUz: prevCycle.labelUz,
      awarded: awardedMap[prevCycle.cycleKey],
      alreadyAwarded: true,
    };
  }

  const top3 = getBiMonthlyViewerLeaderboard(3, prevCycle.startMs, prevCycle.endMs, dateMs);
  if (top3.length === 0) {
    return { cycleKey: prevCycle.cycleKey, labelUz: prevCycle.labelUz, awarded: [], alreadyAwarded: false };
  }

  const winners: BiMonthlyAwardWinner[] = [];
  top3.forEach((item, idx) => {
    const days = BIMONTHLY_REWARD_DAYS[idx];
    if (!days) return;
    const rank = (idx + 1) as 1 | 2 | 3;
    const expiresAt = grantCustomPremiumDays(
      item.userId,
      days,
      `Kino-Pasport (${prevCycle.labelUz} #${rank})`,
      dateMs
    );
    winners.push({
      rank,
      userId: item.userId,
      displayName: item.displayName,
      watchedCount: item.watchedCount,
      days,
      expiresAt,
      cycleKey: prevCycle.cycleKey,
      labelUz: prevCycle.labelUz,
    });
  });

  awardedMap[prevCycle.cycleKey] = winners;
  db.prepare(
    `INSERT INTO settings (key, value_json)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`
  ).run(BIMONTHLY_AWARDED_KEY, JSON.stringify(awardedMap));

  return { cycleKey: prevCycle.cycleKey, labelUz: prevCycle.labelUz, awarded: winners, alreadyAwarded: false };
}

// ===== «Qaysi daqiqada töxtadim?» (Watch Bookmarks) =====
export interface WatchBookmarkItem {
  userId: number;
  movieCode: string;
  movieTitle: string;
  season: number;
  episode: number;
  timestampText: string;
  updatedAt: number;
}

export function parseBookmarkInputText(raw: string): {
  season?: number;
  episode?: number;
  timestampText: string;
} | null {
  const s = String(raw || "").trim();
  if (!s) return null;

  let season: number | undefined;
  let episode: number | undefined;
  const sMatch = s.match(/(\d{1,2})\s*[- ]?\s*(?:fasl|mavsum|season|\bs\b)/i);
  if (sMatch?.[1]) season = Math.max(1, Number(sMatch[1]));
  const eMatch = s.match(/(\d{1,3})\s*[- ]?\s*(?:qism|seriya|ep(?:isode)?|\be\b)/i);
  if (eMatch?.[1]) episode = Math.max(1, Number(eMatch[1]));

  const timeMatch = s.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  if (timeMatch?.[1]) {
    return { season, episode, timestampText: timeMatch[1] };
  }
  const minMatch = s.match(/\b(\d{1,3})\s*(?:daq(?:iqa)?|min(?:ut)?|m)\b/i);
  if (minMatch?.[1]) {
    const totalMin = Math.max(0, Number(minMatch[1]));
    const hh = Math.floor(totalMin / 60);
    const mm = totalMin % 60;
    return {
      season,
      episode,
      timestampText: hh > 0 ? `${hh}:${String(mm).padStart(2, "0")}:00` : `${mm}:00`,
    };
  }
  if (/^\d{1,3}$/.test(s)) {
    const totalMin = Number(s);
    const hh = Math.floor(totalMin / 60);
    const mm = totalMin % 60;
    return {
      season,
      episode,
      timestampText: hh > 0 ? `${hh}:${String(mm).padStart(2, "0")}:00` : `${mm}:00`,
    };
  }
  return {
    season,
    episode,
    timestampText: s.slice(0, 40),
  };
}

export function saveWatchBookmark(input: {
  userId: number;
  movieCode: string;
  movieTitle: string;
  season?: number;
  episode?: number;
  timestampText: string;
}): WatchBookmarkItem {
  ensureEngagementSchema();
  const db = getDb();
  const code = String(input.movieCode || "").trim();
  const title = String(input.movieTitle || `Kod #${code}`).trim().slice(0, 120);
  const season = Math.max(1, Math.min(99, Math.floor(input.season || 1)));
  const episode = Math.max(1, Math.min(999, Math.floor(input.episode || 1)));
  const tsText = String(input.timestampText || "00:00").trim().slice(0, 40);
  const now = Date.now();
  db.prepare(`
    INSERT INTO watch_bookmarks (user_id, movie_code, movie_title, season, episode, timestamp_text, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, movie_code) DO UPDATE SET
      movie_title = excluded.movie_title,
      season = excluded.season,
      episode = excluded.episode,
      timestamp_text = excluded.timestamp_text,
      updated_at = excluded.updated_at
  `).run(input.userId, code, title, season, episode, tsText, now);
  return {
    userId: input.userId,
    movieCode: code,
    movieTitle: title,
    season,
    episode,
    timestampText: tsText,
    updatedAt: now,
  };
}

export function getWatchBookmark(userId: number, movieCode: string): WatchBookmarkItem | null {
  ensureEngagementSchema();
  const row = getDb()
    .prepare("SELECT * FROM watch_bookmarks WHERE user_id = ? AND LOWER(movie_code) = LOWER(?)")
    .get(userId, movieCode.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    userId: Number(row.user_id),
    movieCode: String(row.movie_code),
    movieTitle: String(row.movie_title),
    season: Number(row.season || 1),
    episode: Number(row.episode || 1),
    timestampText: String(row.timestamp_text || "00:00"),
    updatedAt: Number(row.updated_at || 0),
  };
}

export function listWatchBookmarks(userId: number, limit = 15): WatchBookmarkItem[] {
  ensureEngagementSchema();
  const safeLimit = Math.min(30, Math.max(1, Math.floor(limit)));
  const rows = getDb()
    .prepare("SELECT * FROM watch_bookmarks WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?")
    .all(userId, safeLimit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    userId: Number(row.user_id),
    movieCode: String(row.movie_code),
    movieTitle: String(row.movie_title),
    season: Number(row.season || 1),
    episode: Number(row.episode || 1),
    timestampText: String(row.timestamp_text || "00:00"),
    updatedAt: Number(row.updated_at || 0),
  }));
}

export function deleteWatchBookmark(userId: number, movieCode: string): boolean {
  ensureEngagementSchema();
  const res = getDb()
    .prepare("DELETE FROM watch_bookmarks WHERE user_id = ? AND LOWER(movie_code) = LOWER(?)")
    .run(userId, movieCode.trim());
  return Number(res.changes || 0) > 0;
}

export function normalizeDisplayUzbekSpelling(raw: string): string {
  return String(raw || "")
    .replace(/Françiza/g, "Franşiza")
    .replace(/françiza/g, "franşiza")
    .replace(/\bNoto['‘’`]?g['‘’`]?ri\b/g, "Notöğri")
    .replace(/\bnoto['‘’`]?g['‘’`]?ri\b/g, "notöğri")
    .replace(/\bO['‘’`]?rgimchak\b/g, "Örgimçak")
    .replace(/\bo['‘’`]?rgimchak\b/g, "örgimçak")
    .replace(/\bTaxtlar o['‘’`]?yini\b/g, "Taxtlar öyini")
    .replace(/\bo['‘’`]?yini\b/g, "öyini")
    .replace(/\bSo['‘’`]?nggi\b/g, "Sönggi")
    .replace(/\bso['‘’`]?nggi\b/g, "sönggi")
    .replace(/ch/g, "ç")
    .replace(/Ch/g, "Ç")
    .replace(/sh/g, "ş")
    .replace(/Sh/g, "Ş")
    .replace(/O['‘’`]/g, "Ö")
    .replace(/o['‘’`]/g, "ö")
    .replace(/G['‘’`]/g, "Ğ")
    .replace(/g['‘’`]/g, "ğ");
}

// ===== Staff-only Missing Movies & Franchise Gaps Report =====
export interface MissingMoviesReport {
  episodeGaps: Array<{ code: string; title: string; missingSummary: string }>;
  franchiseMissing: Array<{ franchiseTitle: string; missingParts: string[] }>;
  requestedMissing: Array<{ title: string; count: number }>;
}

export function buildMissingMoviesReport(): MissingMoviesReport {
  const allPub = getMovies(false);

  // 1. Episode / part number gaps in existing multi-part titles (filter corrupted season numbers > 20)
  const episodeGaps: Array<{ code: string; title: string; missingSummary: string }> = [];
  for (const m of allPub) {
    const eps = getEpisodes(m.id, true);
    if (eps.length < 2) continue;
    const gap = analyzeSeriesGaps(m.id);
    const validSeasons = gap.seasons.filter(
      (s) =>
        s.seasonNumber >= 1 &&
        s.seasonNumber <= 20 &&
        s.missingNumbers.length > 0 &&
        s.maxEpisodeNumber <= 200
    );
    if (validSeasons.length > 0) {
      const summary = validSeasons
        .map(
          (s) =>
            `${s.seasonNumber}-mavsum: ${s.missingNumbers.slice(0, 6).join(", ")}${s.missingNumbers.length > 6 ? `… (+${s.missingNumbers.length - 6})` : ""}`
        )
        .join(" | ");
      episodeGaps.push({
        code: m.code,
        title: normalizeDisplayUzbekSpelling(m.title),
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
    franchiseMissing: franchiseMissing
      .map((f) => ({
        franchiseTitle: normalizeDisplayUzbekSpelling(f.franchiseTitle),
        missingParts: f.missingParts.map((p) => normalizeDisplayUzbekSpelling(p)),
      }))
      .slice(0, 12),
    requestedMissing: Array.from(reqMap.values())
      .map((r) => ({ title: normalizeDisplayUzbekSpelling(r.title), count: r.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12),
  };
}
