import crypto from "crypto";
import { getDb } from "./database.ts";

export const BLIND_CHAT_DURATION_MS = 5 * 60_000;
export const BLIND_CHAT_WARNING_BEFORE_MS = 60_000;
export const BLIND_CHAT_FREE_DAILY_LIMIT = 5;
export const BLIND_CHAT_BAN_MS = 24 * 60 * 60_000;
export const BLIND_CHAT_BAN_REPORT_THRESHOLD = 2;

export type BlindChatInterest = "any" | "kino" | "music" | "sport" | "humor";

export interface BlindChatInterestMeta {
  key: BlindChatInterest;
  labelUz: string;
}

export const BLIND_CHAT_INTERESTS: BlindChatInterestMeta[] = [
  { key: "any", labelUz: "🌐 Farqi yöq" },
  { key: "kino", labelUz: "🎬 Kino" },
  { key: "music", labelUz: "🎧 Musiqa" },
  { key: "sport", labelUz: "⚽ Sport" },
  { key: "humor", labelUz: "😂 Kulgi" },
];

export type BlindChatSessionStatus = "active" | "decision" | "revealed" | "closed";

export interface BlindChatSessionRecord {
  id: string;
  userA: number;
  userB: number;
  interest: BlindChatInterest;
  status: BlindChatSessionStatus;
  startedAt: number;
  endsAt: number;
  oneMinWarned: boolean;
  likeA: number | null; // null = pending, 1 = like, 0 = skip
  likeB: number | null;
  endedAt: number | null;
  endReason: string | null;
}

export interface BlindChatSafetyCheck {
  allowed: boolean;
  reason?: "link" | "handle" | "phone" | "profanity" | "adult";
  warningUz?: string;
}

export interface BlindChatQueueEntry {
  userId: number;
  interest: BlindChatInterest;
  priority: number;
  joinedAt: number;
}

const VALID_INTERESTS = new Set<BlindChatInterest>(BLIND_CHAT_INTERESTS.map((i) => i.key));

export function normalizeBlindChatInterest(raw: string): BlindChatInterest {
  const clean = (raw || "").trim().toLowerCase() as BlindChatInterest;
  return VALID_INTERESTS.has(clean) ? clean : "any";
}

export function getBlindChatInterestLabel(interest: BlindChatInterest): string {
  return BLIND_CHAT_INTERESTS.find((i) => i.key === interest)?.labelUz || "🌐 Farqi yöq";
}

function getTashkentDayKeyLocal(nowMs = Date.now()): string {
  const shifted = new Date(nowMs + 5 * 60 * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ensureBlindChatSchema(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS blind_chat_queue (
      user_id INTEGER PRIMARY KEY,
      interest TEXT NOT NULL DEFAULT 'any',
      priority INTEGER NOT NULL DEFAULT 0,
      joined_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blind_chat_sessions (
      id TEXT PRIMARY KEY,
      user_a INTEGER NOT NULL,
      user_b INTEGER NOT NULL,
      interest TEXT NOT NULL DEFAULT 'any',
      status TEXT NOT NULL DEFAULT 'active',
      started_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL,
      one_min_warned INTEGER NOT NULL DEFAULT 0,
      like_a INTEGER,
      like_b INTEGER,
      ended_at INTEGER,
      end_reason TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_blind_chat_sessions_users
      ON blind_chat_sessions(user_a, user_b, status);

    CREATE TABLE IF NOT EXISTS blind_chat_usage (
      user_id INTEGER NOT NULL,
      day_key TEXT NOT NULL,
      used_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day_key)
    );

    CREATE TABLE IF NOT EXISTS blind_chat_bans (
      user_id INTEGER PRIMARY KEY,
      reports_count INTEGER NOT NULL DEFAULT 0,
      banned_until INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blind_chat_blocks (
      user_low INTEGER NOT NULL,
      user_high INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_low, user_high)
    );
  `);
}

function mapSessionRow(row: Record<string, unknown>): BlindChatSessionRecord {
  return {
    id: String(row.id),
    userA: Number(row.user_a),
    userB: Number(row.user_b),
    interest: normalizeBlindChatInterest(String(row.interest || "any")),
    status: String(row.status || "closed") as BlindChatSessionStatus,
    startedAt: Number(row.started_at),
    endsAt: Number(row.ends_at),
    oneMinWarned: Number(row.one_min_warned || 0) === 1,
    likeA: row.like_a === null || row.like_a === undefined ? null : Number(row.like_a),
    likeB: row.like_b === null || row.like_b === undefined ? null : Number(row.like_b),
    endedAt: row.ended_at === null || row.ended_at === undefined ? null : Number(row.ended_at),
    endReason: row.end_reason ? String(row.end_reason) : null,
  };
}

function pairKey(a: number, b: number): [number, number] {
  return a < b ? [a, b] : [b, a];
}

export function getBlindChatDailyUsage(userId: number, nowMs = Date.now()): {
  dayKey: string;
  used: number;
  limit: number;
  remaining: number;
} {
  ensureBlindChatSchema();
  const db = getDb();
  const dayKey = getTashkentDayKeyLocal(nowMs);
  const row = db
    .prepare("SELECT used_count FROM blind_chat_usage WHERE user_id = ? AND day_key = ?")
    .get(userId, dayKey) as { used_count?: number } | undefined;
  const used = Number(row?.used_count || 0);
  return {
    dayKey,
    used,
    limit: BLIND_CHAT_FREE_DAILY_LIMIT,
    remaining: Math.max(0, BLIND_CHAT_FREE_DAILY_LIMIT - used),
  };
}

function incrementBlindChatUsage(userId: number, nowMs = Date.now()): void {
  const db = getDb();
  const dayKey = getTashkentDayKeyLocal(nowMs);
  db.prepare(`
    INSERT INTO blind_chat_usage (user_id, day_key, used_count)
    VALUES (?, ?, 1)
    ON CONFLICT(user_id, day_key) DO UPDATE SET used_count = used_count + 1
  `).run(userId, dayKey);
}

export function getBlindChatBan(userId: number, nowMs = Date.now()): {
  banned: boolean;
  reportsCount: number;
  bannedUntil: number;
} {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT reports_count, banned_until FROM blind_chat_bans WHERE user_id = ?")
    .get(userId) as { reports_count?: number; banned_until?: number } | undefined;
  const reportsCount = Number(row?.reports_count || 0);
  const bannedUntil = Number(row?.banned_until || 0);
  return {
    banned: bannedUntil > nowMs,
    reportsCount,
    bannedUntil,
  };
}

export function isBlindChatPairBlocked(userA: number, userB: number): boolean {
  ensureBlindChatSchema();
  const db = getDb();
  const [low, high] = pairKey(userA, userB);
  const row = db
    .prepare("SELECT 1 AS ok FROM blind_chat_blocks WHERE user_low = ? AND user_high = ?")
    .get(low, high) as { ok?: number } | undefined;
  return Boolean(row?.ok);
}

export function getBlindChatQueueEntry(userId: number): BlindChatQueueEntry | null {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT user_id, interest, priority, joined_at FROM blind_chat_queue WHERE user_id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    userId: Number(row.user_id),
    interest: normalizeBlindChatInterest(String(row.interest || "any")),
    priority: Number(row.priority || 0),
    joinedAt: Number(row.joined_at),
  };
}

export function leaveBlindChatQueue(userId: number): boolean {
  ensureBlindChatSchema();
  const db = getDb();
  const info = db.prepare("DELETE FROM blind_chat_queue WHERE user_id = ?").run(userId);
  return Number(info.changes || 0) > 0;
}

export function getBlindChatSessionById(sessionId: string): BlindChatSessionRecord | null {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM blind_chat_sessions WHERE id = ?")
    .get(sessionId) as Record<string, unknown> | undefined;
  return row ? mapSessionRow(row) : null;
}

export function getActiveBlindChatForUser(userId: number): BlindChatSessionRecord | null {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare(
      `SELECT * FROM blind_chat_sessions
       WHERE status = 'active' AND (user_a = ? OR user_b = ?)
       ORDER BY started_at DESC LIMIT 1`
    )
    .get(userId, userId) as Record<string, unknown> | undefined;
  return row ? mapSessionRow(row) : null;
}

export function getBlindChatPartner(session: BlindChatSessionRecord, userId: number): number | null {
  if (session.userA === userId) return session.userB;
  if (session.userB === userId) return session.userA;
  return null;
}

export function checkBlindChatMessageSafety(rawText: string): BlindChatSafetyCheck {
  const text = (rawText || "").trim();
  if (!text) return { allowed: true };
  const lower = text.toLowerCase();

  // Links / Telegram invites
  if (
    /\bhttps?:\/\/\S+/i.test(text) ||
    /\bwww\.\S+/i.test(text) ||
    /\bt\.me\/\S+/i.test(text) ||
    /\btelegram\.(me|dog)\/\S+/i.test(text) ||
    /\b[a-z0-9-]+\.(uz|com|ru|net|org|io|me|gg|info|biz|tv)\b/i.test(lower)
  ) {
    return {
      allowed: false,
      reason: "link",
      warningUz: "🚫 5 daqiqalik anonim suhbatda havola (link) yuboriş taqiqlanadi. Bir-biringizga 👍 yoqsangizgina kontakt oçiladi.",
    };
  }

  // @username handles
  if (/(^|[\s,.;:!?()[\]])@[a-z0-9_]{4,32}\b/i.test(text)) {
    return {
      allowed: false,
      reason: "handle",
      warningUz: "🚫 Suhbat davomida @username yuboriş mumkin emas. Agar suhbat yoqsa, oxirida «👍 Yoqdi» tugmasini bosing.",
    };
  }

  // Phone numbers (+998..., 9-digit local, or 7+ digits ignoring separators)
  const digitRuns = text.match(/(?:\+?\d[\s\-().]*){7,}/g);
  if (digitRuns && digitRuns.some((seg) => seg.replace(/\D/g, "").length >= 7)) {
    return {
      allowed: false,
      reason: "phone",
      warningUz: "🚫 Telefon raqam yuboriş xavfsizlik sababli bloklandi. Kontakt faqat ikkingiz ham 👍 bossangiz oçiladi.",
    };
  }

  // Profanity / abuse (Uzbek, Russian, English common terms)
  const normalized = lower
    .replace(/[ʻʼ‘’`]/g, "'")
    .replace(/ş/g, "sh")
    .replace(/ç/g, "ch")
    .replace(/ö/g, "o")
    .replace(/ğ/g, "g");

  const profanityPatterns = [
    /\b(jalab|jalap|qotoq|qotag|sikiş|sikish|sikay|sikib|sikey|gandon|foxisha|fohisha|amq|koting|onangni\s+s|oneni\s+s|padar\s+l|itvachcha|haromi|harami)\b/i,
    /\b(блят|блять|сука|хуй|пизд|ебан|ебат|пидор|шлюх|гандон|нахуй|долбоеб|уебок|мразь)\b/i,
    /\b(fuck|fucking|bitch|asshole|motherfucker|dickhead|slut|whore)\b/i,
  ];
  if (profanityPatterns.some((re) => re.test(normalized) || re.test(lower))) {
    return {
      allowed: false,
      reason: "profanity",
      warningUz: "⚠️ Hurmatli foydalanuvçi, haqorat yoki sökiş xabarlari yuborilmaydi. Takroriy şikoyatda suhbat 24 soatga bloklanadi.",
    };
  }

  // 18+ explicit content terms
  const adultPatterns = [
    /\b(18\+|porn|porno|xxx|sex|seks|erotik|erotica|nudes?|intim|onlyfans|escort|eskort|prostit|fap|hentai|xhamster|pornhub)\b/i,
    /\b(порно|секс|эротик|интим|голы[йе]|обнажен|нюдс|эскорт|проститут)\b/i,
    /\b(yalangoç|yalang'och|yalangoch|jinsiy\s+aloqa|şahvoniy|shahvoniy)\b/i,
  ];
  if (adultPatterns.some((re) => re.test(normalized) || re.test(lower))) {
    return {
      allowed: false,
      reason: "adult",
      warningUz: "🔞 18+ mazmundagi xabarlar anonim suhbatda qat’iyan taqiqlanadi.",
    };
  }

  return { allowed: true };
}

export type EnqueueBlindChatResult =
  | { status: "banned"; bannedUntil: number; reportsCount: number }
  | { status: "limit_reached"; used: number; limit: number }
  | { status: "already_active"; session: BlindChatSessionRecord }
  | { status: "waiting"; interest: BlindChatInterest }
  | { status: "matched"; session: BlindChatSessionRecord; partnerId: number; interest: BlindChatInterest };

export function enqueueOrMatchBlindChat(params: {
  userId: number;
  interest: string;
  isUnlimited: boolean;
  nowMs?: number;
}): EnqueueBlindChatResult {
  ensureBlindChatSchema();
  const db = getDb();
  const now = params.nowMs ?? Date.now();
  const interest = normalizeBlindChatInterest(params.interest);

  const ban = getBlindChatBan(params.userId, now);
  if (ban.banned) {
    return { status: "banned", bannedUntil: ban.bannedUntil, reportsCount: ban.reportsCount };
  }

  const existing = getActiveBlindChatForUser(params.userId);
  if (existing) {
    return { status: "already_active", session: existing };
  }

  if (!params.isUnlimited) {
    const usage = getBlindChatDailyUsage(params.userId, now);
    if (usage.used >= usage.limit) {
      return { status: "limit_reached", used: usage.used, limit: usage.limit };
    }
  }

  // Pull candidate waiters excluding self, sorted by VIP priority then oldest wait
  const candidates = db
    .prepare(
      `SELECT user_id, interest, priority, joined_at
       FROM blind_chat_queue
       WHERE user_id != ?
       ORDER BY priority DESC, joined_at ASC`
    )
    .all(params.userId) as Array<Record<string, unknown>>;

  let exactMatch: BlindChatQueueEntry | null = null;
  let flexMatch: BlindChatQueueEntry | null = null;

  for (const row of candidates) {
    const cand: BlindChatQueueEntry = {
      userId: Number(row.user_id),
      interest: normalizeBlindChatInterest(String(row.interest || "any")),
      priority: Number(row.priority || 0),
      joinedAt: Number(row.joined_at),
    };
    if (getBlindChatBan(cand.userId, now).banned) {
      db.prepare("DELETE FROM blind_chat_queue WHERE user_id = ?").run(cand.userId);
      continue;
    }
    if (getActiveBlindChatForUser(cand.userId)) {
      db.prepare("DELETE FROM blind_chat_queue WHERE user_id = ?").run(cand.userId);
      continue;
    }
    if (isBlindChatPairBlocked(params.userId, cand.userId)) {
      continue;
    }
    if (interest !== "any" && cand.interest === interest) {
      exactMatch = cand;
      break;
    }
    if (interest === "any" || cand.interest === "any") {
      if (!flexMatch) flexMatch = cand;
    }
  }

  const chosen = exactMatch || flexMatch;
  if (!chosen) {
    db.prepare(`
      INSERT INTO blind_chat_queue (user_id, interest, priority, joined_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        interest = excluded.interest,
        priority = excluded.priority,
        joined_at = excluded.joined_at
    `).run(params.userId, interest, params.isUnlimited ? 1 : 0, now);
    return { status: "waiting", interest };
  }

  // Matched! Remove both from queue and create session
  db.prepare("DELETE FROM blind_chat_queue WHERE user_id IN (?, ?)").run(params.userId, chosen.userId);
  const resolvedInterest: BlindChatInterest =
    interest !== "any" ? interest : chosen.interest !== "any" ? chosen.interest : "any";
  const sessionId = `bc_${crypto.randomBytes(6).toString("hex")}`;
  const endsAt = now + BLIND_CHAT_DURATION_MS;
  db.prepare(`
    INSERT INTO blind_chat_sessions (
      id, user_a, user_b, interest, status, started_at, ends_at, one_min_warned
    ) VALUES (?, ?, ?, ?, 'active', ?, ?, 0)
  `).run(sessionId, chosen.userId, params.userId, resolvedInterest, now, endsAt);

  // Count usage for non-unlimited users on match (queued cancels never waste quota!)
  if (!params.isUnlimited) {
    incrementBlindChatUsage(params.userId, now);
  }
  if (chosen.priority === 0) {
    incrementBlindChatUsage(chosen.userId, now);
  }

  const session = getBlindChatSessionById(sessionId)!;
  return {
    status: "matched",
    session,
    partnerId: chosen.userId,
    interest: resolvedInterest,
  };
}

export function finishBlindChatSession(
  sessionId: string,
  reason: "timer" | "manual" = "manual",
  nowMs = Date.now()
): BlindChatSessionRecord | null {
  ensureBlindChatSchema();
  const db = getDb();
  const existing = getBlindChatSessionById(sessionId);
  if (!existing) return null;
  if (existing.status === "active") {
    db.prepare(
      `UPDATE blind_chat_sessions
       SET status = 'decision', ended_at = ?, end_reason = ?
       WHERE id = ? AND status = 'active'`
    ).run(nowMs, reason, sessionId);
  }
  return getBlindChatSessionById(sessionId);
}

export type BlindChatDecisionOutcome =
  | { state: "not_found" }
  | { state: "already_decided"; session: BlindChatSessionRecord }
  | { state: "waiting_partner"; session: BlindChatSessionRecord; partnerId: number }
  | { state: "revealed"; session: BlindChatSessionRecord; partnerId: number }
  | { state: "closed"; session: BlindChatSessionRecord; partnerId: number };

export function recordBlindChatDecision(
  sessionId: string,
  userId: number,
  liked: boolean,
  nowMs = Date.now()
): BlindChatDecisionOutcome {
  ensureBlindChatSchema();
  const db = getDb();
  const session = getBlindChatSessionById(sessionId);
  if (!session) return { state: "not_found" };
  const partnerId = getBlindChatPartner(session, userId);
  if (!partnerId) return { state: "not_found" };

  if (session.status === "revealed" || session.status === "closed") {
    return { state: "already_decided", session };
  }

  const isA = session.userA === userId;
  const currentMine = isA ? session.likeA : session.likeB;
  if (currentMine !== null) {
    return { state: "already_decided", session };
  }

  const val = liked ? 1 : 0;
  if (isA) {
    db.prepare("UPDATE blind_chat_sessions SET like_a = ? WHERE id = ?").run(val, sessionId);
  } else {
    db.prepare("UPDATE blind_chat_sessions SET like_b = ? WHERE id = ?").run(val, sessionId);
  }

  const updated = getBlindChatSessionById(sessionId)!;
  if (!liked) {
    db.prepare(
      `UPDATE blind_chat_sessions
       SET status = 'closed', ended_at = COALESCE(ended_at, ?), end_reason = COALESCE(end_reason, 'skip')
       WHERE id = ?`
    ).run(nowMs, sessionId);
    return { state: "closed", session: getBlindChatSessionById(sessionId)!, partnerId };
  }

  const partnerDecision = isA ? updated.likeB : updated.likeA;
  if (partnerDecision === 1) {
    db.prepare(
      `UPDATE blind_chat_sessions
       SET status = 'revealed', ended_at = COALESCE(ended_at, ?)
       WHERE id = ?`
    ).run(nowMs, sessionId);
    return { state: "revealed", session: getBlindChatSessionById(sessionId)!, partnerId };
  }
  if (partnerDecision === 0) {
    db.prepare(
      `UPDATE blind_chat_sessions
       SET status = 'closed', ended_at = COALESCE(ended_at, ?)
       WHERE id = ?`
    ).run(nowMs, sessionId);
    return { state: "closed", session: getBlindChatSessionById(sessionId)!, partnerId };
  }

  return { state: "waiting_partner", session: updated, partnerId };
}

export function reportBlindChatPartner(
  sessionId: string,
  reporterId: number,
  nowMs = Date.now()
): {
  ok: boolean;
  partnerId?: number;
  reportsCount?: number;
  banned?: boolean;
  bannedUntil?: number;
} {
  ensureBlindChatSchema();
  const db = getDb();
  const session = getBlindChatSessionById(sessionId);
  if (!session) return { ok: false };
  const partnerId = getBlindChatPartner(session, reporterId);
  if (!partnerId) return { ok: false };

  // Close session immediately so no further messages relay
  db.prepare(
    `UPDATE blind_chat_sessions
     SET status = 'closed', ended_at = COALESCE(ended_at, ?), end_reason = 'report'
     WHERE id = ?`
  ).run(nowMs, sessionId);

  // Permanently prevent rematching this pair
  const [low, high] = pairKey(reporterId, partnerId);
  db.prepare(
    "INSERT OR IGNORE INTO blind_chat_blocks (user_low, user_high, created_at) VALUES (?, ?, ?)"
  ).run(low, high, nowMs);

  // Remove reported user from queue if waiting
  db.prepare("DELETE FROM blind_chat_queue WHERE user_id = ?").run(partnerId);

  const prev = getBlindChatBan(partnerId, nowMs);
  const reportsCount = prev.reportsCount + 1;
  const shouldBan = reportsCount >= BLIND_CHAT_BAN_REPORT_THRESHOLD;
  const bannedUntil = shouldBan ? Math.max(prev.bannedUntil, nowMs + BLIND_CHAT_BAN_MS) : prev.bannedUntil;

  db.prepare(`
    INSERT INTO blind_chat_bans (user_id, reports_count, banned_until, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      reports_count = excluded.reports_count,
      banned_until = excluded.banned_until,
      updated_at = excluded.updated_at
  `).run(partnerId, reportsCount, bannedUntil, nowMs);

  return {
    ok: true,
    partnerId,
    reportsCount,
    banned: shouldBan,
    bannedUntil,
  };
}

export function sweepExpiredBlindChatSessions(nowMs = Date.now()): {
  oneMinWarnings: BlindChatSessionRecord[];
  expiredSessions: BlindChatSessionRecord[];
} {
  ensureBlindChatSchema();
  const db = getDb();

  const warnRows = db
    .prepare(
      `SELECT * FROM blind_chat_sessions
       WHERE status = 'active' AND one_min_warned = 0
         AND ends_at > ? AND ends_at <= ?`
    )
    .all(nowMs, nowMs + BLIND_CHAT_WARNING_BEFORE_MS) as Array<Record<string, unknown>>;

  const oneMinWarnings: BlindChatSessionRecord[] = [];
  for (const row of warnRows) {
    const id = String(row.id);
    db.prepare("UPDATE blind_chat_sessions SET one_min_warned = 1 WHERE id = ? AND one_min_warned = 0").run(id);
    oneMinWarnings.push({ ...mapSessionRow(row), oneMinWarned: true });
  }

  const expiredRows = db
    .prepare(
      `SELECT * FROM blind_chat_sessions
       WHERE status = 'active' AND ends_at <= ?`
    )
    .all(nowMs) as Array<Record<string, unknown>>;

  const expiredSessions: BlindChatSessionRecord[] = [];
  for (const row of expiredRows) {
    const id = String(row.id);
    db.prepare(
      `UPDATE blind_chat_sessions
       SET status = 'decision', ended_at = ?, end_reason = 'timer'
       WHERE id = ? AND status = 'active'`
    ).run(nowMs, id);
    const updated = getBlindChatSessionById(id);
    if (updated) expiredSessions.push(updated);
  }

  return { oneMinWarnings, expiredSessions };
}
