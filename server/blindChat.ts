import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import { getDb } from "./database.ts";

export const BLIND_CHAT_DURATION_MS = 5 * 60_000;
export const BLIND_CHAT_WARNING_BEFORE_MS = 60_000;
export const BLIND_CHAT_FREE_DAILY_LIMIT = 5;
export const BLIND_CHAT_BAN_MS = 24 * 60 * 60_000;
export const BLIND_CHAT_BAN_REPORT_THRESHOLD = 2;
export const BLIND_CHAT_AI_APPEAL_DELAY_MS = 35 * 60_000;

export type BlindChatGender = "male" | "female";
export type BlindChatPreferredGender = "male" | "female" | "any";
export type BlindChatAgeGroup = "15-25" | "25-30" | "30-35" | "35-40" | "40+";

export const BLIND_CHAT_GENDERS: ReadonlyArray<{ key: BlindChatGender; labelUz: string }> = [
  { key: "male", labelUz: "👨 Yigit" },
  { key: "female", labelUz: "👩 Qiz" },
];

export const BLIND_CHAT_PREFERRED_GENDERS: ReadonlyArray<{
  key: BlindChatPreferredGender;
  labelUz: string;
}> = [
  { key: "male", labelUz: "👨 Yigit" },
  { key: "female", labelUz: "👩 Qiz" },
  { key: "any", labelUz: "🌐 Farqi yöq" },
];

export const BLIND_CHAT_AGE_GROUPS: ReadonlyArray<{ key: BlindChatAgeGroup; labelUz: string }> = [
  { key: "15-25", labelUz: "15–25 yoş" },
  { key: "25-30", labelUz: "25–30 yoş" },
  { key: "30-35", labelUz: "30–35 yoş" },
  { key: "35-40", labelUz: "35–40 yoş" },
  { key: "40+", labelUz: "40+ yoş" },
];

export type BlindChatInterest =
  | "any"
  | "kino"
  | "music"
  | "sport"
  | "humor"
  | "love"
  | "tech"
  | "books"
  | "travel"
  | "food"
  | "games"
  | "life"
  | "business";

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
  { key: "love", labelUz: "❤️ Tanışuv" },
  { key: "tech", labelUz: "💻 Texno & AI" },
  { key: "books", labelUz: "📚 Kitoblar" },
  { key: "travel", labelUz: "✈️ Sayohat" },
  { key: "food", labelUz: "🍔 Taomlar" },
  { key: "games", labelUz: "🎮 Öyinlar" },
  { key: "life", labelUz: "🌙 Hayotiy" },
  { key: "business", labelUz: "💼 Biznes" },
];

export type BlindChatSessionStatus = "active" | "decision" | "revealed" | "closed";

export interface BlindChatProfile {
  userId: number;
  gender: BlindChatGender | null;
  ageGroup: BlindChatAgeGroup | null;
  preferredGender: BlindChatPreferredGender | null;
  updatedAt: number;
}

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

export interface BlindChatMessageRecord {
  id: string;
  sessionId: string;
  senderId: number;
  text: string;
  createdAt: number;
}

export type BlindChatReportStatus =
  | "open"
  | "appealed"
  | "upheld"
  | "reversed"
  | "ai_upheld"
  | "ai_reversed";

export interface BlindChatReportRecord {
  id: string;
  sessionId: string;
  reporterId: number;
  accusedId: number;
  reportedMsgId: string | null;
  reportedText: string;
  status: BlindChatReportStatus;
  appealText: string;
  appealedAt: number | null;
  aiDueAt: number | null;
  reviewedBy: string | null;
  reviewedNote: string;
  resolvedAt: number | null;
  createdAt: number;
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
const VALID_GENDERS = new Set<BlindChatGender>(["male", "female"]);
const VALID_PREF_GENDERS = new Set<BlindChatPreferredGender>(["male", "female", "any"]);
const VALID_AGE_GROUPS = new Set<BlindChatAgeGroup>(["15-25", "25-30", "30-35", "35-40", "40+"]);

export function normalizeBlindChatInterest(raw: string): BlindChatInterest {
  const clean = (raw || "").trim().toLowerCase() as BlindChatInterest;
  return VALID_INTERESTS.has(clean) ? clean : "any";
}

export function normalizeBlindChatGender(raw: string): BlindChatGender | null {
  const clean = (raw || "").trim().toLowerCase() as BlindChatGender;
  return VALID_GENDERS.has(clean) ? clean : null;
}

export function normalizeBlindChatPreferredGender(raw: string): BlindChatPreferredGender | null {
  const clean = (raw || "").trim().toLowerCase() as BlindChatPreferredGender;
  return VALID_PREF_GENDERS.has(clean) ? clean : null;
}

export function normalizeBlindChatAgeGroup(raw: string): BlindChatAgeGroup | null {
  const clean = (raw || "").trim() as BlindChatAgeGroup;
  return VALID_AGE_GROUPS.has(clean) ? clean : null;
}

export function getBlindChatInterestLabel(interest: BlindChatInterest): string {
  return BLIND_CHAT_INTERESTS.find((i) => i.key === interest)?.labelUz || "🌐 Farqi yöq";
}

export function getBlindChatGenderLabel(gender: BlindChatGender | BlindChatPreferredGender | null): string {
  if (gender === "male") return "👨 Yigit";
  if (gender === "female") return "👩 Qiz";
  if (gender === "any") return "🌐 Farqi yöq";
  return "Belgilanmagan";
}

export function getBlindChatAgeLabel(age: BlindChatAgeGroup | null): string {
  if (!age) return "Belgilanmagan";
  return BLIND_CHAT_AGE_GROUPS.find((a) => a.key === age)?.labelUz || age;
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
    CREATE TABLE IF NOT EXISTS blind_chat_profiles (
      user_id INTEGER PRIMARY KEY,
      gender TEXT,
      age_group TEXT,
      preferred_gender TEXT,
      updated_at INTEGER NOT NULL DEFAULT 0
    );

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

    CREATE TABLE IF NOT EXISTS blind_chat_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      sender_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_blind_chat_messages_session
      ON blind_chat_messages(session_id, created_at);

    CREATE TABLE IF NOT EXISTS blind_chat_reports (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      reporter_id INTEGER NOT NULL,
      accused_id INTEGER NOT NULL,
      reported_msg_id TEXT,
      reported_text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      appeal_text TEXT NOT NULL DEFAULT '',
      appealed_at INTEGER,
      ai_due_at INTEGER,
      reviewed_by TEXT,
      reviewed_note TEXT NOT NULL DEFAULT '',
      resolved_at INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_blind_chat_reports_status
      ON blind_chat_reports(status, ai_due_at);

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

function mapReportRow(row: Record<string, unknown>): BlindChatReportRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    reporterId: Number(row.reporter_id),
    accusedId: Number(row.accused_id),
    reportedMsgId: row.reported_msg_id ? String(row.reported_msg_id) : null,
    reportedText: String(row.reported_text || ""),
    status: String(row.status || "open") as BlindChatReportStatus,
    appealText: String(row.appeal_text || ""),
    appealedAt: row.appealed_at === null || row.appealed_at === undefined ? null : Number(row.appealed_at),
    aiDueAt: row.ai_due_at === null || row.ai_due_at === undefined ? null : Number(row.ai_due_at),
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewedNote: String(row.reviewed_note || ""),
    resolvedAt: row.resolved_at === null || row.resolved_at === undefined ? null : Number(row.resolved_at),
    createdAt: Number(row.created_at),
  };
}

function pairKey(a: number, b: number): [number, number] {
  return a < b ? [a, b] : [b, a];
}

// ===== Profile (Gender, Age Bracket, Preferred Partner Gender) =====
export function getBlindChatProfile(userId: number): BlindChatProfile {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT user_id, gender, age_group, preferred_gender, updated_at FROM blind_chat_profiles WHERE user_id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) {
    return {
      userId,
      gender: null,
      ageGroup: null,
      preferredGender: null,
      updatedAt: 0,
    };
  }
  return {
    userId: Number(row.user_id),
    gender: row.gender ? normalizeBlindChatGender(String(row.gender)) : null,
    ageGroup: row.age_group ? normalizeBlindChatAgeGroup(String(row.age_group)) : null,
    preferredGender: row.preferred_gender
      ? normalizeBlindChatPreferredGender(String(row.preferred_gender))
      : null,
    updatedAt: Number(row.updated_at || 0),
  };
}

export function isBlindChatProfileComplete(profile: BlindChatProfile): boolean {
  return Boolean(profile.gender && profile.ageGroup && profile.preferredGender);
}

export function upsertBlindChatProfile(
  userId: number,
  patch: {
    gender?: BlindChatGender | null;
    ageGroup?: BlindChatAgeGroup | null;
    preferredGender?: BlindChatPreferredGender | null;
  },
  nowMs = Date.now()
): BlindChatProfile {
  ensureBlindChatSchema();
  const db = getDb();
  const prev = getBlindChatProfile(userId);
  const gender = patch.gender !== undefined ? patch.gender : prev.gender;
  const ageGroup = patch.ageGroup !== undefined ? patch.ageGroup : prev.ageGroup;
  const preferredGender =
    patch.preferredGender !== undefined ? patch.preferredGender : prev.preferredGender;

  db.prepare(`
    INSERT INTO blind_chat_profiles (user_id, gender, age_group, preferred_gender, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      gender = excluded.gender,
      age_group = excluded.age_group,
      preferred_gender = excluded.preferred_gender,
      updated_at = excluded.updated_at
  `).run(userId, gender, ageGroup, preferredGender, nowMs);

  return getBlindChatProfile(userId);
}

function gendersAreCompatible(
  profileA: BlindChatProfile,
  profileB: BlindChatProfile
): boolean {
  // If either profile has not filled gender/preference (e.g. legacy tests), treat as compatible
  const aWantsB =
    !profileA.preferredGender ||
    profileA.preferredGender === "any" ||
    !profileB.gender ||
    profileA.preferredGender === profileB.gender;
  const bWantsA =
    !profileB.preferredGender ||
    profileB.preferredGender === "any" ||
    !profileA.gender ||
    profileB.preferredGender === profileA.gender;
  return aWantsB && bWantsA;
}

// ===== Live Online Counter =====
export function getBlindChatOnlineStats(nowMs = Date.now()): {
  waitingCount: number;
  activeSessions: number;
  activeUsers: number;
  totalOnline: number;
  byInterest: Record<BlindChatInterest, number>;
} {
  ensureBlindChatSchema();
  const db = getDb();
  const qRows = db
    .prepare("SELECT interest, COUNT(*) AS cnt FROM blind_chat_queue GROUP BY interest")
    .all() as Array<{ interest?: string; cnt?: number }>;

  const byInterest = {} as Record<BlindChatInterest, number>;
  for (const meta of BLIND_CHAT_INTERESTS) {
    byInterest[meta.key] = 0;
  }
  let waitingCount = 0;
  for (const row of qRows) {
    const key = normalizeBlindChatInterest(String(row.interest || "any"));
    const cnt = Number(row.cnt || 0);
    byInterest[key] = (byInterest[key] || 0) + cnt;
    waitingCount += cnt;
  }

  const activeRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM blind_chat_sessions WHERE status = 'active' AND ends_at > ?")
    .get(nowMs) as { cnt?: number } | undefined;
  const activeSessions = Number(activeRow?.cnt || 0);
  const activeUsers = activeSessions * 2;
  return {
    waitingCount,
    activeSessions,
    activeUsers,
    totalOnline: waitingCount + activeUsers,
    byInterest,
  };
}

// ===== Message History Logging =====
export function recordBlindChatMessage(params: {
  sessionId: string;
  senderId: number;
  text: string;
  createdAt?: number;
}): BlindChatMessageRecord {
  ensureBlindChatSchema();
  const db = getDb();
  const id = `bcm_${crypto.randomBytes(5).toString("hex")}`;
  const createdAt = params.createdAt ?? Date.now();
  const cleanText = String(params.text || "").slice(0, 2000);
  db.prepare(`
    INSERT INTO blind_chat_messages (id, session_id, sender_id, text, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, params.sessionId, params.senderId, cleanText, createdAt);
  return {
    id,
    sessionId: params.sessionId,
    senderId: params.senderId,
    text: cleanText,
    createdAt,
  };
}

export function getBlindChatMessageById(msgId: string): BlindChatMessageRecord | null {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT id, session_id, sender_id, text, created_at FROM blind_chat_messages WHERE id = ?")
    .get(msgId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    senderId: Number(row.sender_id),
    text: String(row.text || ""),
    createdAt: Number(row.created_at),
  };
}

export function getBlindChatMessages(sessionId: string, limit = 200): BlindChatMessageRecord[] {
  ensureBlindChatSchema();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, session_id, sender_id, text, created_at
       FROM blind_chat_messages
       WHERE session_id = ?
       ORDER BY created_at ASC
       LIMIT ?`
    )
    .all(sessionId, limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    sessionId: String(row.session_id),
    senderId: Number(row.sender_id),
    text: String(row.text || ""),
    createdAt: Number(row.created_at),
  }));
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

function addBlindChatStrike(userId: number, nowMs = Date.now(), forceBan = false): {
  reportsCount: number;
  banned: boolean;
  bannedUntil: number;
} {
  const db = getDb();
  const prev = getBlindChatBan(userId, nowMs);
  const reportsCount = prev.reportsCount + 1;
  const shouldBan = forceBan || reportsCount >= BLIND_CHAT_BAN_REPORT_THRESHOLD;
  const bannedUntil = shouldBan
    ? Math.max(prev.bannedUntil, nowMs + BLIND_CHAT_BAN_MS)
    : prev.bannedUntil;

  db.prepare(`
    INSERT INTO blind_chat_bans (user_id, reports_count, banned_until, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      reports_count = excluded.reports_count,
      banned_until = excluded.banned_until,
      updated_at = excluded.updated_at
  `).run(userId, reportsCount, bannedUntil, nowMs);

  return { reportsCount, banned: shouldBan, bannedUntil };
}

function liftBlindChatStrike(userId: number, nowMs = Date.now()): void {
  const db = getDb();
  const prev = getBlindChatBan(userId, nowMs);
  const reportsCount = Math.max(0, prev.reportsCount - 1);
  const bannedUntil = reportsCount >= BLIND_CHAT_BAN_REPORT_THRESHOLD ? prev.bannedUntil : 0;
  db.prepare(`
    INSERT INTO blind_chat_bans (user_id, reports_count, banned_until, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      reports_count = excluded.reports_count,
      banned_until = excluded.banned_until,
      updated_at = excluded.updated_at
  `).run(userId, reportsCount, bannedUntil, nowMs);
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

  const myProfile = getBlindChatProfile(params.userId);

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
    // Check mutual gender compatibility
    const candProfile = getBlindChatProfile(cand.userId);
    if (!gendersAreCompatible(myProfile, candProfile)) {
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

// ===== Complaints, Appeals & Penalty Reversal =====
export function getBlindChatReportById(reportId: string): BlindChatReportRecord | null {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM blind_chat_reports WHERE id = ?")
    .get(reportId) as Record<string, unknown> | undefined;
  return row ? mapReportRow(row) : null;
}

export function listBlindChatReports(params?: {
  status?: "all" | "pending" | "resolved";
  limit?: number;
}): BlindChatReportRecord[] {
  ensureBlindChatSchema();
  const db = getDb();
  const limit = Math.max(1, Math.min(100, params?.limit ?? 30));
  const mode = params?.status ?? "all";
  let rows: Array<Record<string, unknown>>;
  if (mode === "pending") {
    rows = db
      .prepare(
        `SELECT * FROM blind_chat_reports
         WHERE status IN ('open', 'appealed')
         ORDER BY created_at DESC LIMIT ?`
      )
      .all(limit) as Array<Record<string, unknown>>;
  } else if (mode === "resolved") {
    rows = db
      .prepare(
        `SELECT * FROM blind_chat_reports
         WHERE status IN ('upheld', 'reversed', 'ai_upheld', 'ai_reversed')
         ORDER BY resolved_at DESC, created_at DESC LIMIT ?`
      )
      .all(limit) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(`SELECT * FROM blind_chat_reports ORDER BY created_at DESC LIMIT ?`)
      .all(limit) as Array<Record<string, unknown>>;
  }
  return rows.map(mapReportRow);
}

export function countPendingBlindChatReports(): number {
  ensureBlindChatSchema();
  const db = getDb();
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM blind_chat_reports WHERE status IN ('open', 'appealed')`)
    .get() as { cnt?: number } | undefined;
  return Number(row?.cnt || 0);
}

export function getBlindChatModerationSummary(): {
  totalReports: number;
  openCount: number;
  appealedCount: number;
  upheldCount: number;
  reversedCount: number;
  topReporters: Array<{ userId: number; count: number; falseCount: number }>;
  topAccused: Array<{ userId: number; count: number; clearedCount: number }>;
} {
  ensureBlindChatSchema();
  const db = getDb();
  const all = db
    .prepare("SELECT reporter_id, accused_id, status FROM blind_chat_reports")
    .all() as Array<{ reporter_id: number; accused_id: number; status: string }>;

  let openCount = 0;
  let appealedCount = 0;
  let upheldCount = 0;
  let reversedCount = 0;
  const repMap = new Map<number, { count: number; falseCount: number }>();
  const accMap = new Map<number, { count: number; clearedCount: number }>();

  for (const r of all) {
    if (r.status === "open") openCount++;
    else if (r.status === "appealed") appealedCount++;
    else if (r.status === "upheld" || r.status === "ai_upheld") upheldCount++;
    else if (r.status === "reversed" || r.status === "ai_reversed") reversedCount++;

    const repEntry = repMap.get(r.reporter_id) || { count: 0, falseCount: 0 };
    repEntry.count++;
    if (r.status === "reversed" || r.status === "ai_reversed") repEntry.falseCount++;
    repMap.set(r.reporter_id, repEntry);

    const accEntry = accMap.get(r.accused_id) || { count: 0, clearedCount: 0 };
    accEntry.count++;
    if (r.status === "reversed" || r.status === "ai_reversed") accEntry.clearedCount++;
    accMap.set(r.accused_id, accEntry);
  }

  const topReporters = Array.from(repMap.entries())
    .map(([userId, st]) => ({ userId, ...st }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  const topAccused = Array.from(accMap.entries())
    .map(([userId, st]) => ({ userId, ...st }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    totalReports: all.length,
    openCount,
    appealedCount,
    upheldCount,
    reversedCount,
    topReporters,
    topAccused,
  };
}

export function reportBlindChatPartner(
  sessionId: string,
  reporterId: number,
  nowMs = Date.now(),
  reportedMsgId?: string | null
): {
  ok: boolean;
  partnerId?: number;
  reportsCount?: number;
  banned?: boolean;
  bannedUntil?: number;
  report?: BlindChatReportRecord;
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

  const strike = addBlindChatStrike(partnerId, nowMs, false);

  let targetMsg: BlindChatMessageRecord | null = null;
  if (reportedMsgId) {
    const candidate = getBlindChatMessageById(reportedMsgId);
    if (candidate && candidate.sessionId === sessionId) {
      targetMsg = candidate;
    }
  }
  if (!targetMsg) {
    // Fallback to the last message written by the reported partner
    const row = db
      .prepare(
        `SELECT id, session_id, sender_id, text, created_at
         FROM blind_chat_messages
         WHERE session_id = ? AND sender_id = ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(sessionId, partnerId) as Record<string, unknown> | undefined;
    if (row) {
      targetMsg = {
        id: String(row.id),
        sessionId: String(row.session_id),
        senderId: Number(row.sender_id),
        text: String(row.text || ""),
        createdAt: Number(row.created_at),
      };
    }
  }

  const reportId = `bcr_${crypto.randomBytes(5).toString("hex")}`;
  db.prepare(`
    INSERT INTO blind_chat_reports (
      id, session_id, reporter_id, accused_id, reported_msg_id, reported_text,
      status, appeal_text, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'open', '', ?)
  `).run(
    reportId,
    sessionId,
    reporterId,
    partnerId,
    targetMsg?.id || null,
    targetMsg?.text || "",
    nowMs
  );

  return {
    ok: true,
    partnerId,
    reportsCount: strike.reportsCount,
    banned: strike.banned,
    bannedUntil: strike.bannedUntil,
    report: getBlindChatReportById(reportId)!,
  };
}

export function submitBlindChatAppeal(
  reportId: string,
  userId: number,
  appealText: string,
  nowMs = Date.now()
): { ok: boolean; errorUz?: string; report?: BlindChatReportRecord } {
  ensureBlindChatSchema();
  const db = getDb();
  const report = getBlindChatReportById(reportId);
  if (!report) return { ok: false, errorUz: "Şikoyat yozuvi topilmadi." };
  if (report.accusedId !== userId) {
    return { ok: false, errorUz: "Bu şikoyat böyiça faqat jabrlangan şaxs ariza yubora oladi." };
  }
  if (report.status === "upheld" || report.status === "reversed" || report.status === "ai_upheld" || report.status === "ai_reversed") {
    return { ok: false, errorUz: "Bu şikoyat allaqaçon körib çiqilgan." };
  }
  if (report.status === "appealed") {
    return { ok: false, errorUz: "Arizangiz allaqaçon yuborilgan va körib çiqilmoqda." };
  }
  const cleanText = String(appealText || "").trim().slice(0, 700);
  const aiDueAt = nowMs + BLIND_CHAT_AI_APPEAL_DELAY_MS;
  db.prepare(
    `UPDATE blind_chat_reports
     SET status = 'appealed', appeal_text = ?, appealed_at = ?, ai_due_at = ?
     WHERE id = ?`
  ).run(cleanText || "Men qoidani buzmaganman — yozişuv tarixini tekşirişingizni sörayman.", nowMs, aiDueAt, reportId);
  return { ok: true, report: getBlindChatReportById(reportId)! };
}

export function resolveBlindChatReport(params: {
  reportId: string;
  verdict: "uphold" | "reverse";
  reviewerLabel: string;
  noteUz: string;
  isAi?: boolean;
  nowMs?: number;
}): {
  ok: boolean;
  report?: BlindChatReportRecord;
  reporterStrike?: { reportsCount: number; banned: boolean; bannedUntil: number };
} {
  ensureBlindChatSchema();
  const db = getDb();
  const now = params.nowMs ?? Date.now();
  const report = getBlindChatReportById(params.reportId);
  if (!report) return { ok: false };
  if (report.status !== "open" && report.status !== "appealed") {
    return { ok: false, report };
  }

  const nextStatus: BlindChatReportStatus =
    params.verdict === "reverse"
      ? params.isAi
        ? "ai_reversed"
        : "reversed"
      : params.isAi
        ? "ai_upheld"
        : "upheld";

  db.prepare(
    `UPDATE blind_chat_reports
     SET status = ?, reviewed_by = ?, reviewed_note = ?, resolved_at = ?
     WHERE id = ?`
  ).run(nextStatus, params.reviewerLabel.slice(0, 80), params.noteUz.slice(0, 500), now, report.id);

  let reporterStrike: { reportsCount: number; banned: boolean; bannedUntil: number } | undefined;
  if (params.verdict === "reverse") {
    // Unban / remove strike from falsely accused person AND immediately penalize the false reporter!
    liftBlindChatStrike(report.accusedId, now);
    reporterStrike = addBlindChatStrike(report.reporterId, now, true);
    db.prepare("DELETE FROM blind_chat_queue WHERE user_id = ?").run(report.reporterId);
  }

  return {
    ok: true,
    report: getBlindChatReportById(report.id)!,
    reporterStrike,
  };
}

export function listDueAiAppealReports(nowMs = Date.now()): BlindChatReportRecord[] {
  ensureBlindChatSchema();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM blind_chat_reports
       WHERE status = 'appealed' AND ai_due_at IS NOT NULL AND ai_due_at <= ?
       ORDER BY ai_due_at ASC LIMIT 10`
    )
    .all(nowMs) as Array<Record<string, unknown>>;
  return rows.map(mapReportRow);
}

// ===== 35-Minute Automatic Gemini AI Appeal Review =====
export async function reviewBlindChatAppealWithAi(params: {
  report: BlindChatReportRecord;
  messages: BlindChatMessageRecord[];
}): Promise<{ verdict: "uphold" | "reverse"; reasonUz: string; usedGemini: boolean }> {
  const accusedMsgs = params.messages.filter((m) => m.senderId === params.report.accusedId);
  const flaggedHit = accusedMsgs.some((m) => !checkBlindChatMessageSafety(m.text).allowed);
  const reportedCheck = params.report.reportedText
    ? checkBlindChatMessageSafety(params.report.reportedText)
    : { allowed: true };

  // Deterministic clear-cut fallback used if GEMINI_API_KEY is absent or times out
  const fallbackVerdict: "uphold" | "reverse" =
    flaggedHit || !reportedCheck.allowed ? "uphold" : "reverse";
  const fallbackReasonUz =
    fallbackVerdict === "uphold"
      ? "Yozişuv tarixida qoidabuzarlik (haqorat, 18+, link yoki telefon/kontakt) aniqlangani sababli jarima öz kuçida qoldirildi."
      : "Yozişuv tarixida heç qanday haqorat, 18+ yoki taqiqlangan mazmun topilmadi. Jarima olib taşlandi va asossiz şikoyat qilgan tomonga ötkazildi.";

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return { verdict: fallbackVerdict, reasonUz: fallbackReasonUz, usedGemini: false };
  }

  try {
    const transcript = params.messages
      .slice(-40)
      .map((m) => {
        const who = m.senderId === params.report.accusedId ? "AYBLANUVCHI" : "SHIKOYATCHI";
        return `${who}: ${m.text}`;
      })
      .join("\n");

    const prompt = [
      "Sen CINEROVA 5 daqiqalik anonim çatning odil AI hakamisan.",
      "Ariza 35 daqiqa davomida admin tomonidan körib çiqilmagani uçun uni sen tahlil qilib qaror çiqarishing kerak.",
      "Qoida: agar AYBLANUVCHI haqorat, sökiş, tahdid, 18+/intim, spam, telefon/link yuborgan bölsa — verdict: 'uphold'.",
      "Agar AYBLANUVCHI mutlaqo odobli va xavfsiz yozgan bölsa (heç qanday noqbul söz yöq) — verdict: 'reverse' (jarima yeçiladi va asossiz şikoyat qiluvçiga ötkaziladi).",
      "",
      `Şikoyat qilingan xabar: "${params.report.reportedText || "(aniq xabar belgilanmagan)"}"`,
      `Ayblanuvçining arizasi: "${params.report.appealText || "(izohsiz)"}"`,
      "Töliq yozişuv tarixi:",
      transcript || "(xabarlar yöq)",
      "",
      "Faqat JSON qaytar: verdict ('uphold' yoki 'reverse') va reasonUz (1-2 qisqa gap, yangi özbek alifbosida).",
    ].join("\n");

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const timerPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("AI timeout")), 6000)
    );
    const interaction = (await Promise.race([
      ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "object",
          properties: {
            verdict: { type: "string", enum: ["uphold", "reverse"] },
            reasonUz: { type: "string" },
          },
          required: ["verdict", "reasonUz"],
        },
      } as never),
      timerPromise,
    ])) as { outputs?: Array<{ text?: string }> };

    const rawText = interaction.outputs?.map((o) => o.text || "").join("").trim() || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { verdict: fallbackVerdict, reasonUz: fallbackReasonUz, usedGemini: false };
    }
    const parsed = JSON.parse(jsonMatch[0]) as { verdict?: string; reasonUz?: string };
    const verdict: "uphold" | "reverse" =
      parsed.verdict === "uphold" ? "uphold" : parsed.verdict === "reverse" ? "reverse" : fallbackVerdict;
    const reasonUz = String(parsed.reasonUz || fallbackReasonUz).trim().slice(0, 400);
    return { verdict, reasonUz, usedGemini: true };
  } catch {
    return { verdict: fallbackVerdict, reasonUz: fallbackReasonUz, usedGemini: false };
  }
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
