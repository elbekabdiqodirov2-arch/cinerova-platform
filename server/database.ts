import crypto from "crypto";
import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { normalizeUzbekForMatch } from "./uzbek.ts";
import {
  DEFAULT_UZBEK_BANK_METHODS,
  INITIAL_BOT_BLUEPRINTS,
  INITIAL_BOT_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_ROLE_PERMISSIONS,
  INITIAL_VIP_PLANS,
} from "../src/data/kinoSeed.ts";
import type {
  ActivityLogEntry,
  AdUnit,
  AdminPermissions,
  AiActionLogItem,
  AiKillSwitchState,
  AiRolePermissionRule,
  BotAdminChannel,
  BotBehaviorModule,
  BotBehaviorsConfig,
  BotBlueprint,
  BotErrorItem,
  BotExtensionPlan,
  BotPageButton,
  BotPageItem,
  BotReferralTier,
  BotSettings,
  BroadcastCampaign,
  BroadcastScope,
  CatalogCategory,
  ConfigSnapshotItem,
  CustomButtonItem,
  DailyReportRecord,
  EpisodeItem,
  FounderDirectiveItem,
  ImportChannel,
  ModerationItem,
  MovieItem,
  MovieRequestItem,
  PaymentRecord,
  PaymentStatus,
  PersonalBotStatusState,
  PlatformStats,
  PremiumSubscriptionRecord,
  RolePermissionMap,
  SeriesGapReport,
  SeriesSeason,
  SeriesSeasonGapSummary,
  SponsorChannel,
  SupportRouteRecord,
  TeamMember,
  TeamRole,
  TelegramUserRecord,
  TitleAnalysisResult,
  UserReportItem,
  UzbekBankMethod,
  VipPlan,
  WatchHistoryEntry,
} from "../src/types/kino.ts";

const WORKSPACE_ROOT = process.cwd();
const DB_DIR = path.resolve(WORKSPACE_ROOT, "database");
const KEY_FILE = path.join(DB_DIR, ".bot_key");
const LOGS_DIR = path.resolve(WORKSPACE_ROOT, "logs");
const LOG_FILE = path.join(LOGS_DIR, "bot.log");
const LEGACY_JSON_FILE = path.resolve(WORKSPACE_ROOT, "data", "kinobot-store.json");

export const MAX_ADMIN_MEMBERS = 5;
export const PERSONAL_BOT_DEFAULT_DAYS = 90;

export const BOT_EXTENSION_PLANS: BotExtensionPlan[] = [
  { id: "botext_30", name: "+30 kun (1 oy)", days: 30, priceUzs: 25000 },
  { id: "botext_90", name: "+90 kun (3 oy)", days: 90, priceUzs: 65000 },
  { id: "botext_180", name: "+180 kun (6 oy)", days: 180, priceUzs: 120000 },
];

export const BOT_REFERRAL_TIERS: BotReferralTier[] = [
  { id: "ref_15", requiredReferrals: 3, days: 15, label: "3 ta referal → +15 kun" },
  { id: "ref_30", requiredReferrals: 5, days: 30, label: "5 ta referal → +30 kun" },
  { id: "ref_90", requiredReferrals: 10, days: 90, label: "10 ta referal → +90 kun" },
];

function resolveDatabaseFilePath(): string {
  const envPath = process.env.DATABASE_PATH?.trim();
  if (!envPath) return path.join(DB_DIR, "cinerova.db");
  const resolved = path.resolve(WORKSPACE_ROOT, envPath);
  if (
    resolved !== WORKSPACE_ROOT &&
    !resolved.startsWith(WORKSPACE_ROOT + path.sep)
  ) {
    return path.join(DB_DIR, "cinerova.db");
  }
  return resolved;
}

export const DEFAULT_AUTHORIZED_FOUNDER_ID = 8744954482;

export function getFounderEnvId(): number | null {
  const raw =
    process.env.FOUNDER_ID?.trim() || process.env.OWNER_ID?.trim();
  if (!raw) return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function getTrueFounderUserId(): number | null {
  try {
    const db = getDb();
    const customId = getSettingJson<number | null>(db, "customFounderUserId", null);
    if (typeof customId === "number" && Number.isInteger(customId) && customId > 0) {
      return customId;
    }
  } catch {
    // Fallback to env before DB initialized
  }
  return getFounderEnvId();
}

export function getAuthorizedFounderIds(): number[] {
  const result = new Set<number>();
  const envId = getFounderEnvId();
  if (envId) result.add(envId);
  try {
    const db = getDb();
    const customId = getSettingJson<number | null>(db, "customFounderUserId", null);
    if (typeof customId === "number" && Number.isInteger(customId) && customId > 0) {
      result.add(customId);
    }
    const stored = getSettingJson<number[] | null>(db, "authorizedFounderIds", null);
    if (Array.isArray(stored) && stored.length > 0) {
      for (const id of stored) {
        if (typeof id === "number" && Number.isInteger(id) && id > 0) {
          result.add(id);
        }
      }
    } else {
      result.add(DEFAULT_AUTHORIZED_FOUNDER_ID);
    }
  } catch {
    result.add(DEFAULT_AUTHORIZED_FOUNDER_ID);
  }
  return Array.from(result);
}

export function isAuthorizedFounderId(userId: number): boolean {
  if (!Number.isInteger(userId) || userId <= 0) return false;
  return getAuthorizedFounderIds().includes(userId);
}

export function addAuthorizedFounderId(actorId: number, targetId: number): number[] {
  if (!isAuthorizedFounderId(actorId) && !isTrueFounder(actorId)) {
    throw new Error("Bu buyruq mavjud emas.");
  }
  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw new Error("Noto‘ğri Telegram ID.");
  }
  const db = getDb();
  const next = Array.from(new Set([...getAuthorizedFounderIds(), targetId]));
  setSettingJson(db, "authorizedFounderIds", next);
  return next;
}

export function removeAuthorizedFounderId(actorId: number, targetId: number): number[] {
  if (!isAuthorizedFounderId(actorId) && !isTrueFounder(actorId)) {
    throw new Error("Bu buyruq mavjud emas.");
  }
  const trueId = getTrueFounderUserId();
  if (trueId && targetId === trueId) {
    throw new Error("Asosiy Founder ID sini ruxsatlar röyxatidan öçirib bölmaydi.");
  }
  const current = getAuthorizedFounderIds();
  const next = current.filter((id) => id !== targetId);
  if (next.length === 0) {
    throw new Error("Kamida bitta Founder ID qolişi şart.");
  }
  const db = getDb();
  setSettingJson(db, "authorizedFounderIds", next);
  const elevated = getSettingJson<number[]>(db, "founderElevatedIds", []).filter(
    (id) => id !== targetId
  );
  setSettingJson(db, "founderElevatedIds", elevated);
  return next;
}

export function isTrueFounder(userId: number): boolean {
  const trueId = getTrueFounderUserId();
  return Boolean(trueId && userId === trueId);
}

function isFounderStealthDemoted(db: DatabaseSync): boolean {
  return getSettingJson<boolean>(db, "founderStealthDemoted", false);
}

interface FounderPrevSnapshot {
  role: "owner" | "admin" | "vip" | "user";
  name: string;
  username: string | null;
  permissions: AdminPermissions;
}

export function isFounderElevationActive(userId: number): boolean {
  if (!isTrueFounder(userId) && !isAuthorizedFounderId(userId)) return false;
  const db = getDb();
  const elevatedIds = getSettingJson<number[]>(db, "founderElevatedIds", []);
  if (elevatedIds.includes(userId)) return true;
  if (isTrueFounder(userId)) {
    if (!isFounderStealthDemoted(db)) return true;
    return getSettingJson<boolean>(db, "founderElevationActive", false);
  }
  return false;
}

export function setFounderElevation(userId: number, active: boolean): boolean {
  const eligible = isTrueFounder(userId) || isAuthorizedFounderId(userId);
  if (!eligible) return false;
  const db = getDb();
  const elevatedIds = new Set(getSettingJson<number[]>(db, "founderElevatedIds", []));
  const prevSnapshots = getSettingJson<Record<string, FounderPrevSnapshot>>(
    db,
    "founderPrevRoles",
    {}
  );

  if (active) {
    // Capture current exact role & permissions before elevating so deactivation restores cleanly
    if (!elevatedIds.has(userId)) {
      const existingAdm = db
        .prepare("SELECT * FROM admins WHERE telegram_user_id = ?")
        .get(userId) as Record<string, unknown> | undefined;
      const uRow = db
        .prepare("SELECT first_name, username, role FROM users WHERE id = ?")
        .get(userId) as { first_name?: string; username?: string; role?: string } | undefined;

      let prevRole: "owner" | "admin" | "vip" | "user" = "user";
      let perms: AdminPermissions = {
        can_movies: false,
        can_import: false,
        can_broadcast: false,
        can_ads: false,
      };
      if (existingAdm) {
        const rawRole = String(existingAdm.role || "admin");
        if (rawRole === "founder" || rawRole === "owner") {
          prevRole = "owner";
          perms = { can_movies: true, can_import: true, can_broadcast: true, can_ads: true };
        } else {
          prevRole = "admin";
          perms = {
            can_movies: Boolean(existingAdm.can_movies),
            can_import: Boolean(existingAdm.can_import),
            can_broadcast: Boolean(existingAdm.can_broadcast),
            can_ads: Boolean(existingAdm.can_ads),
          };
        }
      } else if (
        prevSnapshots[String(userId)]?.role === "vip" ||
        uRow?.role === "premium" ||
        Boolean(getActivePremiumForUser(userId))
      ) {
        prevRole = "vip";
      }
      prevSnapshots[String(userId)] = {
        role: prevRole,
        name:
          (existingAdm?.name && String(existingAdm.name) !== "Asoschi (Founder)"
            ? String(existingAdm.name)
            : uRow?.first_name) || "Admin",
        username: existingAdm?.username
          ? String(existingAdm.username)
          : uRow?.username
            ? `@${String(uRow.username).replace(/^@/, "")}`
            : null,
        permissions: perms,
      };
      setSettingJson(db, "founderPrevRoles", prevSnapshots);
    }

    elevatedIds.add(userId);
    setSettingJson(db, "founderElevatedIds", Array.from(elevatedIds));
    if (isTrueFounder(userId)) {
      setSettingJson(db, "founderElevationActive", true);
    }
    return true;
  }

  // Deactivate Founder authority & restore exact previous role/permissions
  elevatedIds.delete(userId);
  setSettingJson(db, "founderElevatedIds", Array.from(elevatedIds));
  if (isTrueFounder(userId)) {
    setSettingJson(db, "founderElevationActive", false);
    if (!isFounderStealthDemoted(db)) {
      setSettingJson(db, "founderStealthDemoted", true);
    }
  }

  const prev = prevSnapshots[String(userId)];
  if (prev) {
    if (prev.role === "user") {
      db.prepare("DELETE FROM admins WHERE telegram_user_id = ?").run(userId);
      db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(userId);
    } else if (prev.role === "vip") {
      db.prepare("DELETE FROM admins WHERE telegram_user_id = ?").run(userId);
      db.prepare("UPDATE users SET role = 'premium' WHERE id = ?").run(userId);
    } else {
      const existingAdm = db
        .prepare("SELECT id, added_at FROM admins WHERE telegram_user_id = ?")
        .get(userId) as { id?: string; added_at?: number } | undefined;
      const now = Date.now();
      db.prepare(`
        INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Tizim', ?)
        ON CONFLICT(telegram_user_id) DO UPDATE SET
          name = excluded.name,
          username = COALESCE(excluded.username, admins.username),
          role = excluded.role,
          can_movies = excluded.can_movies,
          can_import = excluded.can_import,
          can_broadcast = excluded.can_broadcast,
          can_ads = excluded.can_ads
      `).run(
        existingAdm?.id || `tm-${now}-${Math.floor(Math.random() * 1000)}`,
        prev.name,
        userId,
        prev.username,
        prev.role,
        prev.permissions.can_movies ? 1 : 0,
        prev.permissions.can_import ? 1 : 0,
        prev.permissions.can_broadcast ? 1 : 0,
        prev.permissions.can_ads ? 1 : 0,
        existingAdm?.added_at || now
      );
      db.prepare("UPDATE users SET role = ? WHERE id = ?").run(prev.role, userId);
    }
  } else {
    db.prepare("UPDATE admins SET role = 'owner' WHERE telegram_user_id = ? AND role = 'founder'").run(
      userId
    );
    db.prepare("UPDATE users SET role = 'owner' WHERE id = ? AND role = 'founder'").run(userId);
  }
  return false;
}

export function redactSecrets(text: string): string {
  return text
    .replace(/\b\d{6,14}:[A-Za-z0-9_-]{20,}\b/g, "[REDACTED_TOKEN]")
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_API_KEY]")
    .replace(/\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi, "Bearer [REDACTED]");
}

export function logToFile(level: "INFO" | "WARN" | "ERROR", message: string): void {
  try {
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }
    const sanitized = redactSecrets(message);
    const line = `[${new Date().toISOString()}] [${level}] ${sanitized}\n`;
    fs.appendFileSync(LOG_FILE, line, "utf-8");
  } catch {
    // Ignore logging errors
  }
}

function getEncryptionKey(): Buffer {
  const envKey =
    process.env.ENCRYPTION_KEY?.trim() || process.env.BOT_ENCRYPTION_KEY?.trim();
  if (envKey) {
    return crypto.createHash("sha256").update(envKey).digest();
  }
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (fs.existsSync(KEY_FILE)) {
    const hex = fs.readFileSync(KEY_FILE, "utf-8").trim();
    if (hex.length === 64) {
      return Buffer.from(hex, "hex");
    }
  }
  const fresh = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, fresh.toString("hex"), { mode: 0o600 });
  return fresh;
}

export function hashBotToken(token: string): string {
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}

export function encryptSecret(plain: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(cipherText: string): string | null {
  try {
    const [ivHex, tagHex, dataHex] = cipherText.split(":");
    if (!ivHex || !tagHex || !dataHex) return null;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

export function maskBotToken(token: string): string {
  const clean = token.trim();
  if (clean.length <= 10) return "****";
  return `${clean.slice(0, 4)}...${clean.slice(-4)}`;
}

export function sanitizeHttpUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const dbPath = resolveDatabaseFilePath();
  const parent = path.dirname(dbPath);
  if (!fs.existsSync(parent)) {
    fs.mkdirSync(parent, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = DELETE;");
  db.exec("PRAGMA synchronous = FULL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec("PRAGMA foreign_keys = ON;");
  initSchema(db);
  dbInstance = db;
  try {
    runMigrations(db);
    seedDatabaseIfEmpty(db);
    ensureFounderFromEnv(db);
    return db;
  } catch (err) {
    dbInstance = null;
    try {
      db.close();
    } catch {
      // Ignore close error
    }
    throw err;
  }
}

export function resetDbInstanceForTest(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignore close errors
    }
    dbInstance = null;
  }
}

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  columnDef: string
): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
    name: string;
  }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${columnDef};`);
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      first_name TEXT NOT NULL,
      username TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      is_blocked INTEGER NOT NULL DEFAULT 0,
      joined_at INTEGER NOT NULL,
      last_active_at INTEGER NOT NULL,
      requests_count INTEGER NOT NULL DEFAULT 0,
      referrals_count INTEGER NOT NULL DEFAULT 0,
      referral_credits_used INTEGER NOT NULL DEFAULT 0,
      daily_searches INTEGER NOT NULL DEFAULT 0,
      search_date TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      telegram_user_id INTEGER NOT NULL UNIQUE,
      username TEXT,
      role TEXT NOT NULL CHECK(role IN ('founder', 'owner', 'admin')),
      can_movies INTEGER NOT NULL DEFAULT 1,
      can_import INTEGER NOT NULL DEFAULT 1,
      can_broadcast INTEGER NOT NULL DEFAULT 0,
      can_ads INTEGER NOT NULL DEFAULT 0,
      added_by TEXT DEFAULT 'Founder',
      added_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      parent_id TEXT,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS hidden_access_usage (
      user_id INTEGER PRIMARY KEY,
      used_count INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hidden_search_usage (
      user_id INTEGER NOT NULL,
      day_key TEXT NOT NULL,
      used_count INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, day_key)
    );

    CREATE TABLE IF NOT EXISTS contests (
      id TEXT PRIMARY KEY,
      month_key TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      min_referrals INTEGER NOT NULL DEFAULT 5,
      draw_day INTEGER NOT NULL DEFAULT 15,
      prize_days INTEGER NOT NULL DEFAULT 30,
      winner_user_id INTEGER,
      winner_name TEXT,
      winner_username TEXT,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      auto_drawn INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS contest_enrollments (
      contest_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      enrolled_at INTEGER NOT NULL,
      PRIMARY KEY (contest_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS contest_referrals (
      contest_id TEXT NOT NULL,
      invited_user_id INTEGER NOT NULL,
      inviter_user_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (contest_id, invited_user_id)
    );

    CREATE TABLE IF NOT EXISTS contest_pending_referrals (
      contest_id TEXT NOT NULL,
      invited_user_id INTEGER NOT NULL,
      inviter_user_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (contest_id, invited_user_id)
    );

    CREATE TABLE IF NOT EXISTS movies (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      original_title TEXT,
      category_id TEXT NOT NULL DEFAULT 'kino',
      genre TEXT NOT NULL DEFAULT 'Drama',
      description TEXT NOT NULL DEFAULT '',
      poster_url TEXT,
      poster_file_id TEXT,
      video_url TEXT,
      video_file_id TEXT,
      file_unique_id TEXT,
      file_type TEXT,
      file_size INTEGER,
      file_name TEXT,
      caption TEXT,
      season INTEGER,
      episode INTEGER,
      episodes_count INTEGER,
      is_completed INTEGER NOT NULL DEFAULT 0,
      year INTEGER NOT NULL DEFAULT 2026,
      duration_min INTEGER NOT NULL DEFAULT 110,
      quality TEXT NOT NULL DEFAULT '1080p HD',
      language TEXT NOT NULL DEFAULT 'O‘zbekcha dublyaj',
      access_tier TEXT NOT NULL DEFAULT 'free',
      is_premiere INTEGER NOT NULL DEFAULT 0,
      premiere_expires_at INTEGER,
      is_published INTEGER NOT NULL DEFAULT 1,
      is_hidden_section INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      searches_count INTEGER NOT NULL DEFAULT 0,
      added_by TEXT DEFAULT 'Admin',
      added_by_id INTEGER,
      source_bot_id TEXT NOT NULL DEFAULT 'main',
      created_at INTEGER NOT NULL,
      updated_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS series_seasons (
      id TEXT PRIMARY KEY,
      series_id TEXT NOT NULL,
      season_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE(series_id, season_number),
      FOREIGN KEY (series_id) REFERENCES movies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS episodes (
      id TEXT PRIMARY KEY,
      movie_id TEXT NOT NULL,
      season_id TEXT,
      season INTEGER NOT NULL DEFAULT 1,
      episode_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      video_file_id TEXT,
      file_unique_id TEXT,
      video_url TEXT,
      file_type TEXT,
      file_size INTEGER,
      file_name TEXT,
      caption TEXT,
      duration_min INTEGER NOT NULL DEFAULT 45,
      access_tier TEXT NOT NULL DEFAULT 'free',
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      UNIQUE(movie_id, season, episode_number),
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS code_redirects (
      old_code TEXT PRIMARY KEY,
      target_movie_id TEXT,
      target_episode_code TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS movie_monthly_views (
      movie_id TEXT NOT NULL,
      month_key TEXT NOT NULL,
      views_count INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (movie_id, month_key),
      FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_movie_monthly_views_rank ON movie_monthly_views(month_key, views_count DESC);

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL,
      movie_code TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, movie_code)
    );

    CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      movie_code TEXT NOT NULL,
      movie_title TEXT NOT NULL,
      category_id TEXT NOT NULL DEFAULT 'kino',
      episode_code TEXT,
      watched_at INTEGER NOT NULL,
      confirmed_watch INTEGER NOT NULL DEFAULT 0,
      confirmed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS watch_sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      movie_code TEXT NOT NULL,
      movie_title TEXT NOT NULL,
      category_id TEXT NOT NULL DEFAULT 'kino',
      episode_code TEXT,
      started_at INTEGER NOT NULL,
      expected_dwell_ms INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      confirmed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS premium_plans (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'premium',
      duration_days INTEGER NOT NULL,
      price_uzs INTEGER NOT NULL,
      duration_label TEXT NOT NULL,
      active_subscribers INTEGER NOT NULL DEFAULT 0,
      perks_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS premium (
      user_id INTEGER PRIMARY KEY,
      plan_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      granted_by TEXT,
      started_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      amount_uzs INTEGER NOT NULL,
      payment_method TEXT DEFAULT 'Karta',
      transaction_id TEXT,
      receipt_note TEXT NOT NULL,
      receipt_image_url TEXT,
      receipt_file_id TEXT,
      status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'rejected', 'expired')),
      reviewed_by TEXT,
      created_at INTEGER NOT NULL,
      reviewed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS ads (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      ad_type TEXT NOT NULL CHECK(ad_type IN ('text_only', 'image_text', 'text_link', 'button_ad', 'channel_ad')),
      text TEXT NOT NULL,
      image_url TEXT,
      photo_file_id TEXT,
      link_url TEXT,
      button_text TEXT,
      target_channel TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      starts_at INTEGER,
      expires_at INTEGER,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_by TEXT DEFAULT 'Founder',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS channels (
      id TEXT PRIMARY KEY,
      chat_id TEXT,
      name TEXT NOT NULL,
      username TEXT NOT NULL,
      invite_link TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      monthly_price_uzs INTEGER NOT NULL DEFAULT 1000000,
      subscribers_gained INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS import_channels (
      id TEXT PRIMARY KEY,
      chat_id TEXT,
      name TEXT NOT NULL,
      username TEXT NOT NULL,
      default_category_id TEXT NOT NULL DEFAULT 'kino',
      is_active INTEGER NOT NULL DEFAULT 1,
      import_status TEXT NOT NULL DEFAULT 'approved',
      total_imported INTEGER NOT NULL DEFAULT 0,
      last_imported_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS referrals (
      id TEXT PRIMARY KEY,
      referrer_id INTEGER NOT NULL,
      referred_user_id INTEGER NOT NULL UNIQUE,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS logs (
      id TEXT PRIMARY KEY,
      action_type TEXT NOT NULL,
      actor_id INTEGER,
      actor_name TEXT NOT NULL,
      actor_username TEXT,
      actor_role TEXT NOT NULL,
      command TEXT,
      target_module TEXT,
      result_status TEXT,
      previous_value TEXT,
      new_value TEXT,
      error_code TEXT,
      via_ai INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_bots (
      id TEXT PRIMARY KEY,
      owner_user_id INTEGER NOT NULL,
      owner_name TEXT NOT NULL,
      bot_name TEXT NOT NULL,
      bot_username TEXT NOT NULL UNIQUE,
      bot_token_enc TEXT NOT NULL DEFAULT '',
      token_hash TEXT DEFAULT '',
      token_masked TEXT NOT NULL DEFAULT '',
      welcome_message TEXT NOT NULL,
      start_banner_url TEXT NOT NULL,
      payment_card_info TEXT NOT NULL,
      support_username TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      status_state TEXT NOT NULL DEFAULT 'running',
      last_error TEXT,
      users_count INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL,
      last_started_at INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bot_team_members (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL,
      name TEXT NOT NULL,
      username TEXT,
      telegram_user_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'admin')),
      can_movies INTEGER NOT NULL DEFAULT 1,
      can_import INTEGER NOT NULL DEFAULT 1,
      can_broadcast INTEGER NOT NULL DEFAULT 1,
      can_ads INTEGER NOT NULL DEFAULT 0,
      added_by TEXT NOT NULL,
      added_at INTEGER NOT NULL,
      UNIQUE(bot_id, telegram_user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_bot_team_bot ON bot_team_members(bot_id);

    CREATE TABLE IF NOT EXISTS custom_buttons (
      id TEXT PRIMARY KEY,
      bot_id TEXT DEFAULT 'bot-cinerova',
      label TEXT NOT NULL,
      action_type TEXT NOT NULL,
      action_value TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS bulk_queue (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'text',
      media_url TEXT,
      button_text TEXT,
      button_url TEXT,
      movie_code TEXT,
      audience TEXT NOT NULL DEFAULT 'all',
      status TEXT NOT NULL DEFAULT 'sent',
      sent_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      blocked_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS movie_requests (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      query_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bot_errors (
      id TEXT PRIMARY KEY,
      bot_id TEXT NOT NULL DEFAULT 'primary',
      module TEXT NOT NULL,
      error_code TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'open',
      ai_diagnosis TEXT,
      suggested_fix TEXT,
      resolved_by TEXT,
      created_at INTEGER NOT NULL,
      resolved_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      movie_id TEXT,
      movie_code TEXT,
      episode_code TEXT,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      resolved_by TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      notif_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      ref_key TEXT UNIQUE,
      sent_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS moderation_queue (
      id TEXT PRIMARY KEY,
      action_type TEXT NOT NULL,
      title TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      requested_by_id INTEGER NOT NULL,
      requested_by_name TEXT NOT NULL,
      target_module TEXT NOT NULL,
      risk_level TEXT NOT NULL DEFAULT 'high',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL,
      resolved_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS ai_sessions (
      user_id INTEGER PRIMARY KEY,
      messages_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_action_logs (
      id TEXT PRIMARY KEY,
      actor_id INTEGER NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      prompt TEXT NOT NULL,
      tool_name TEXT,
      args_json TEXT,
      result_status TEXT NOT NULL,
      summary TEXT NOT NULL,
      requires_confirm INTEGER NOT NULL DEFAULT 0,
      confirmed INTEGER NOT NULL DEFAULT 0,
      timestamp INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_permissions (
      role TEXT PRIMARY KEY,
      allow_search INTEGER NOT NULL DEFAULT 1,
      allow_catalog_suggest INTEGER NOT NULL DEFAULT 1,
      allow_movie_write INTEGER NOT NULL DEFAULT 0,
      allow_team_manage INTEGER NOT NULL DEFAULT 0,
      allow_settings INTEGER NOT NULL DEFAULT 0,
      allow_diagnostics INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS config_snapshots (
      id TEXT PRIMARY KEY,
      actor_name TEXT NOT NULL,
      reason TEXT NOT NULL,
      settings_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_reports (
      report_date TEXT PRIMARY KEY,
      summary_text TEXT NOT NULL,
      stats_json TEXT NOT NULL,
      sent_to_founder INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS founder_directives (
      id TEXT PRIMARY KEY,
      scope_key TEXT NOT NULL UNIQUE,
      directive_text TEXT NOT NULL,
      locked_value_json TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bot_pages (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      button_label TEXT NOT NULL,
      command TEXT,
      menu_placement TEXT NOT NULL DEFAULT 'reply_keyboard',
      content_html TEXT NOT NULL,
      media_url TEXT,
      buttons_json TEXT NOT NULL DEFAULT '[]',
      position INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by_role TEXT DEFAULT 'owner',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_routes (
      token TEXT PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      bot_message_id INTEGER,
      staff_user_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      direction TEXT NOT NULL DEFAULT 'staff_to_user',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bot_subscribers (
      bot_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      first_name TEXT,
      username TEXT,
      last_active_at INTEGER NOT NULL,
      PRIMARY KEY (bot_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_gates (
      chat_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      username TEXT,
      chat_type TEXT NOT NULL DEFAULT 'supergroup',
      is_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_verified_members (
      chat_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      verified_at INTEGER NOT NULL,
      PRIMARY KEY (chat_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS backup_exported_items (
      item_key TEXT PRIMARY KEY,
      movie_id TEXT NOT NULL,
      episode_id TEXT,
      channel_id TEXT NOT NULL,
      telegram_message_id INTEGER,
      exported_at INTEGER NOT NULL
    );
  `);
}

function runMigrations(db: DatabaseSync): void {
  // Add new columns safely to existing tables
  ensureColumn(db, "users", "role", "TEXT NOT NULL DEFAULT 'user'");
  ensureColumn(db, "users", "referral_credits_used", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "users", "has_started_bot", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "admins", "added_by", "TEXT DEFAULT 'Founder'");
  ensureColumn(db, "categories", "parent_id", "TEXT");
  ensureColumn(db, "categories", "is_hidden", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "categories", "sort_order", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "movies", "original_title", "TEXT");
  ensureColumn(db, "movies", "file_unique_id", "TEXT");
  ensureColumn(db, "movies", "file_type", "TEXT");
  ensureColumn(db, "movies", "file_size", "INTEGER");
  ensureColumn(db, "movies", "file_name", "TEXT");
  ensureColumn(db, "movies", "caption", "TEXT");
  ensureColumn(db, "movies", "is_completed", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "movies", "added_by_id", "INTEGER");
  ensureColumn(db, "movies", "updated_at", "INTEGER");
  ensureColumn(db, "movies", "premiere_expires_at", "INTEGER");
  ensureColumn(db, "movies", "is_hidden_section", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "movies", "source_bot_id", "TEXT NOT NULL DEFAULT 'main'");
  ensureColumn(db, "episodes", "season_id", "TEXT");
  ensureColumn(db, "episodes", "file_unique_id", "TEXT");
  ensureColumn(db, "episodes", "file_type", "TEXT");
  ensureColumn(db, "episodes", "file_size", "INTEGER");
  ensureColumn(db, "episodes", "file_name", "TEXT");
  ensureColumn(db, "episodes", "caption", "TEXT");
  ensureColumn(db, "episodes", "access_tier", "TEXT NOT NULL DEFAULT 'free'");
  ensureColumn(db, "episodes", "is_published", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "history", "category_id", "TEXT NOT NULL DEFAULT 'kino'");
  ensureColumn(db, "premium_plans", "tier", "TEXT NOT NULL DEFAULT 'premium'");
  ensureColumn(db, "payments", "payment_method", "TEXT DEFAULT 'Karta'");
  ensureColumn(db, "payments", "transaction_id", "TEXT");
  ensureColumn(db, "payments", "receipt_image_url", "TEXT");
  ensureColumn(db, "payments", "receipt_file_id", "TEXT");
  ensureColumn(db, "channels", "chat_id", "TEXT");
  ensureColumn(db, "channels", "invite_link", "TEXT");
  ensureColumn(db, "import_channels", "chat_id", "TEXT");
  ensureColumn(db, "import_channels", "is_active", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "import_channels", "import_status", "TEXT NOT NULL DEFAULT 'approved'");
  ensureColumn(db, "platform_bots", "token_hash", "TEXT DEFAULT ''");
  ensureColumn(db, "platform_bots", "last_started_at", "INTEGER");
  ensureColumn(db, "platform_bots", "status_state", "TEXT NOT NULL DEFAULT 'running'");
  ensureColumn(db, "platform_bots", "last_error", "TEXT");
  ensureColumn(db, "logs", "actor_id", "INTEGER");
  ensureColumn(db, "logs", "actor_username", "TEXT");
  ensureColumn(db, "logs", "command", "TEXT");
  ensureColumn(db, "logs", "target_module", "TEXT");
  ensureColumn(db, "logs", "result_status", "TEXT");
  ensureColumn(db, "logs", "previous_value", "TEXT");
  ensureColumn(db, "logs", "new_value", "TEXT");
  ensureColumn(db, "logs", "error_code", "TEXT");
  ensureColumn(db, "logs", "via_ai", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "custom_buttons", "bot_id", "TEXT DEFAULT 'bot-cinerova'");
  ensureColumn(db, "custom_buttons", "position", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "bulk_queue", "message_type", "TEXT NOT NULL DEFAULT 'text'");
  ensureColumn(db, "bulk_queue", "media_url", "TEXT");
  ensureColumn(db, "bulk_queue", "button_text", "TEXT");
  ensureColumn(db, "bulk_queue", "button_url", "TEXT");
  ensureColumn(db, "bulk_queue", "failed_count", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bulk_queue", "blocked_count", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "bulk_queue", "scope", "TEXT NOT NULL DEFAULT 'main_bot'");
  ensureColumn(db, "bulk_queue", "target_channel_id", "TEXT");

  // Upgrade ads table CHECK constraint to allow 'text_only' if older 4-type constraint exists
  const adsMeta = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'ads'")
    .get() as { sql?: string } | undefined;
  if (adsMeta?.sql && !adsMeta.sql.includes("text_only")) {
    withTransaction(db, () => {
      db.exec(`
        CREATE TABLE ads_new (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          ad_type TEXT NOT NULL CHECK(ad_type IN ('text_only', 'image_text', 'text_link', 'button_ad', 'channel_ad')),
          text TEXT NOT NULL,
          image_url TEXT,
          photo_file_id TEXT,
          link_url TEXT,
          button_text TEXT,
          target_channel TEXT,
          is_active INTEGER NOT NULL DEFAULT 1,
          starts_at INTEGER,
          expires_at INTEGER,
          impressions INTEGER NOT NULL DEFAULT 0,
          clicks INTEGER NOT NULL DEFAULT 0,
          created_by TEXT DEFAULT 'Founder',
          created_at INTEGER NOT NULL
        );
        INSERT INTO ads_new (
          id, title, ad_type, text, image_url, link_url, button_text, target_channel,
          is_active, expires_at, impressions, clicks, created_at
        )
        SELECT id, title, ad_type, text, image_url, link_url, button_text, target_channel,
               is_active, expires_at, impressions, clicks, created_at
        FROM ads;
        DROP TABLE ads;
        ALTER TABLE ads_new RENAME TO ads;
      `);
    });
  } else {
    ensureColumn(db, "ads", "photo_file_id", "TEXT");
    ensureColumn(db, "ads", "starts_at", "INTEGER");
    ensureColumn(db, "ads", "created_by", "TEXT DEFAULT 'Founder'");
  }

  // Deduplicate any accidental duplicate episode slots before creating unique index
  db.exec(`
    DELETE FROM episodes
    WHERE rowid NOT IN (
      SELECT MIN(rowid) FROM episodes GROUP BY movie_id, season, episode_number
    );
  `);

  // Create indexes for query performance & data integrity
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_movies_code ON movies(code);
    CREATE INDEX IF NOT EXISTS idx_movies_category ON movies(category_id);
    CREATE INDEX IF NOT EXISTS idx_movies_file_unique ON movies(file_unique_id);
    CREATE INDEX IF NOT EXISTS idx_episodes_movie ON episodes(movie_id);
    CREATE INDEX IF NOT EXISTS idx_episodes_code ON episodes(code);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_episodes_unique_slot ON episodes(movie_id, season, episode_number);
    CREATE INDEX IF NOT EXISTS idx_support_routes_msg ON support_routes(chat_id, bot_message_id);
    CREATE INDEX IF NOT EXISTS idx_history_user_time ON history(user_id, watched_at);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
    CREATE INDEX IF NOT EXISTS idx_bots_owner ON platform_bots(owner_user_id);
    CREATE INDEX IF NOT EXISTS idx_bot_errors_status ON bot_errors(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, created_at);
  `);

  // Seed default AI role permissions if empty
  const aiPermCnt = (
    db.prepare("SELECT COUNT(*) as cnt FROM ai_permissions").get() as { cnt: number }
  ).cnt;
  if (aiPermCnt === 0) {
    const stmt = db.prepare(
      `INSERT OR IGNORE INTO ai_permissions (role, allow_search, allow_catalog_suggest, allow_movie_write, allow_team_manage, allow_settings, allow_diagnostics)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run("founder", 1, 1, 1, 1, 1, 1);
    stmt.run("owner", 1, 1, 1, 1, 1, 1);
    stmt.run("admin", 1, 1, 1, 0, 0, 0);
    stmt.run("premium", 1, 1, 0, 0, 0, 0);
    stmt.run("user", 1, 1, 0, 0, 0, 0);
  }
  const killRow = db
    .prepare("SELECT key FROM settings WHERE key = 'aiKillSwitch'")
    .get();
  if (!killRow) {
    setSettingJson(db, "aiKillSwitch", {
      enabled: true,
      updatedAt: Date.now(),
    });
  }

  // Seed default seasons for existing serials if empty
  const seasonCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM series_seasons").get() as {
      cnt: number;
    }
  ).cnt;
  if (seasonCount === 0) {
    const serialRows = db
      .prepare("SELECT id FROM movies WHERE category_id = 'serial'")
      .all() as { id: string }[];
    const stmt = db.prepare(
      "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (const s of serialRows) {
      stmt.run(`sea-${s.id}-1`, s.id, 1, "1-fasl", Date.now());
    }
  }

  // Migrate untouched legacy 1995-Uzbek seed texts to New-Edition Uzbek (Ö ö, Ğ ğ, Ş ş, Ç ç, ’)
  const storedBehaviors = getSettingJson<Partial<BotBehaviorsConfig> | null>(
    db,
    "bot_behaviors",
    null
  );
  if (storedBehaviors) {
    let changed = false;
    const nextBehaviors: Partial<BotBehaviorsConfig> = { ...storedBehaviors };
    if (storedBehaviors.startButtonText === "🚀 Boshlash") {
      nextBehaviors.startButtonText = "🚀 Boşlaş";
      changed = true;
    }
    if (
      storedBehaviors.mainMenuHeader ===
        "🎬 <b>CINEROVA Asosiy Menyusi</b>\nQuyidagi bo‘limlardan birini tanlang yoki to‘g‘ridan-to‘g‘ri kino kodi yuboring:" ||
      storedBehaviors.mainMenuHeader ===
        "🎬 <b>CINEROVA Asosiy Menyusi</b>\nQuyidagi bölimlardan birini tanlang yoki töğridan-töğri kino kodi yuboring:"
    ) {
      nextBehaviors.mainMenuHeader =
        "🎬 <b>CINEROVA Asosiy Menyusi</b>\nFilm kodi (masalan: <code>101</code>) yoki nomini yozing yoxud pastdagi bölimlardan birini tanlang:";
      changed = true;
    }
    if (changed) {
      setSettingJson(db, "bot_behaviors", nextBehaviors);
    }
  }

  // One-time migration: group split known-series entries (e.g., "Taxtlar O'yini - Oltin toj") into one series in 'serial'
  const groupedDone = getSettingJson<boolean>(db, "migration_group_split_series_v1", false);
  if (!groupedDone) {
    try {
      reorganizeSplitSeriesEntries(db);
    } catch {
      // Never block DB startup on cleanup migration
    }
    setSettingJson(db, "migration_group_split_series_v1", true);
  }

  // One-time cleanup: remove leftover test personal bot (@test_maxsus_uchun_bot), its error alerts, and any "negodin" movie entry
  const cleanupDone = getSettingJson<boolean>(db, "cleanup_negodin_and_test_bot_v1", false);
  if (!cleanupDone) {
    try {
      db.prepare(
        "DELETE FROM platform_bots WHERE lower(bot_username) LIKE '%test_maxsus_uchun_bot%' OR id = 'bot-1796284523693-145'"
      ).run();
      db.prepare(
        "DELETE FROM bot_errors WHERE bot_id = 'bot-1796284523693-145' OR lower(message) LIKE '%test_maxsus_uchun_bot%'"
      ).run();
      db.prepare("DELETE FROM movies WHERE lower(title) LIKE '%negod%'").run();
    } catch {
      // Never block DB startup on cleanup migration
    }
    setSettingJson(db, "cleanup_negodin_and_test_bot_v1", true);
  }

  // One-time migration: remove the /start welcome banner card ("Bu bot nimalar qila oladi?" + "🚀 Boşlaş")
  const bannerRemovedMigrated = getSettingJson<boolean>(
    db,
    "migration_welcome_banner_removed_v1",
    false
  );
  if (!bannerRemovedMigrated) {
    const curBehaviors = getSettingJson<Partial<BotBehaviorsConfig>>(
      db,
      "bot_behaviors",
      {}
    );
    setSettingJson(db, "bot_behaviors", {
      ...curBehaviors,
      skipWelcomeBanner: true,
    });
    setSettingJson(db, "migration_welcome_banner_removed_v1", true);
  }

  const storedSettings = getSettingJson<Partial<BotSettings> | null>(
    db,
    "botSettings",
    null
  );
  if (storedSettings) {
    let changed = false;
    const nextSettings: Partial<BotSettings> = { ...storedSettings };
    if (
      typeof storedSettings.welcomeMessage === "string" &&
      storedSettings.welcomeMessage.includes("Saralangan filmlar, Premium imkoniyatlar va shaxsiy bot yaratish platformasi.")
    ) {
      nextSettings.welcomeMessage = INITIAL_BOT_SETTINGS.welcomeMessage;
      changed = true;
    }
    if (
      storedSettings.adContactMessage ===
      "Reklama joylashtirish, majburiy obuna va hamkorlik masalalarida administrator bilan bog‘laning."
    ) {
      nextSettings.adContactMessage = INITIAL_BOT_SETTINGS.adContactMessage;
      changed = true;
    }
    if (changed) {
      setSettingJson(db, "botSettings", nextSettings);
    }
  }

  db.prepare(
    "UPDATE categories SET name = 'Boşqa', description = 'Hujjatli filmlar, konsertlar va maxsus loyihalar' WHERE id = 'boshqa' AND name = 'Boshqa'"
  ).run();
  db.prepare(
    "UPDATE categories SET description = 'Töliq metrajli badiiy filmlar va premyeralar' WHERE id = 'kino' AND description LIKE 'To%liq metrajli%'"
  ).run();
  db.prepare(
    "UPDATE categories SET description = 'Oilaviy va bolalar uçun animatsion filmlar' WHERE id = 'multfilm' AND description LIKE '%uchun%'"
  ).run();
  db.prepare(
    "UPDATE categories SET description = 'Fasl va qismlarga bölingan seriallar' WHERE id = 'serial' AND description LIKE '%bo%lingan%'"
  ).run();

  // One-time safe cleanup: purge untouched sample/demo rows while preserving real user-uploaded data
  const demoPurged = getSettingJson<boolean>(db, "migration_purge_demo_data_v1", false);
  if (!demoPurged) {
    withTransaction(db, () => {
      db.prepare("DELETE FROM episodes WHERE id IN ('ep-301-1','ep-301-2','ep-301-3','ep-302-1','ep-302-2')").run();
      db.prepare("DELETE FROM series_seasons WHERE id IN ('sea-301-1','sea-302-1')").run();
      db.prepare("DELETE FROM movies WHERE id IN ('m-101','m-102','m-103','m-104','m-105','m-106')").run();
      db.prepare("DELETE FROM channels WHERE id IN ('ch-1','ch-2','ch-3')").run();
      db.prepare("DELETE FROM import_channels WHERE id IN ('imp-1')").run();
      db.prepare("DELETE FROM payments WHERE id IN ('pay-1','pay-2','pay-3')").run();
      db.prepare("DELETE FROM ads WHERE id IN ('ad-1','ad-2')").run();
      db.prepare("DELETE FROM custom_buttons WHERE id IN ('btn-1')").run();
      db.prepare("DELETE FROM bulk_queue WHERE id IN ('camp-1','camp-2')").run();
      db.prepare("DELETE FROM logs WHERE id IN ('log-1','log-2')").run();
      db.prepare("DELETE FROM admins WHERE telegram_user_id IN (100000001, 100000002)").run();
      db.prepare("UPDATE premium_plans SET active_subscribers = 0").run();

      // Clean any existing movies whose title was saved as a raw multi-field Telegram caption
      const messyMovies = db
        .prepare("SELECT id, title, genre, language, description, caption FROM movies")
        .all() as Array<{
        id: string;
        title: string;
        genre: string;
        language: string;
        description: string;
        caption: string | null;
      }>;
      const updStmt = db.prepare(
        "UPDATE movies SET title = ?, genre = ?, language = ?, description = ? WHERE id = ?"
      );
      for (const m of messyMovies) {
        if (/(?:nomi|janr[i]?|yosh\s*chegarasi)\s*[:=-]|@\w+/i.test(m.title)) {
          const parsed = parseStructuredMovieCaption(m.caption || m.title);
          if (parsed.title && parsed.title !== m.title) {
            updStmt.run(
              parsed.title,
              parsed.genre || m.genre,
              parsed.language || m.language,
              parsed.description || m.description || `${parsed.title} — sifatli film.`,
              m.id
            );
          }
        }
      }

      const envFounder = getFounderEnvId();
      db.prepare(
        "UPDATE platform_bots SET owner_user_id = ?, owner_name = 'Tizim', users_count = 0 WHERE id = 'bot-cinerova' AND owner_user_id = 100000001"
      ).run(envFounder || 0);
      setSettingJson(db, "migration_purge_demo_data_v1", true);
    });
  }

  // One-time safe cleanup & smart reorganization v2:
  // - strips inline PREMYERA; / 🎞 Sifat: / 🎬 Janri: / O'zbek tilida / [720p] / stray quotes from titles
  // - merges fragmented multi-part rows sharing clean base title (e.g. Jodugar)
  // - enforces category rules: multfilm->multfilm, <=10 parts->kino, >10 parts->serial
  // - clears fake @admin placeholder supportUsername
  const catReorgDone = getSettingJson<boolean>(
    db,
    "migration_catalog_smart_reorganize_v2",
    false
  );
  if (!catReorgDone) {
    withTransaction(db, () => {
      const curSet = getSettingJson<Partial<BotSettings>>(db, "botSettings", {});
      if (
        typeof curSet.supportUsername === "string" &&
        /^@?(?:admin|cinerova_admin|cinerova_support)$/i.test(curSet.supportUsername.trim())
      ) {
        setSettingJson(db, "botSettings", { ...curSet, supportUsername: "" });
      }
      db.prepare(
        "UPDATE platform_bots SET support_username = '' WHERE id = 'bot-cinerova' AND LOWER(TRIM(support_username)) IN ('@admin','admin','@cinerova_support')"
      ).run();

      const rawMovies = db
        .prepare("SELECT * FROM movies ORDER BY CAST(code AS INTEGER) ASC, created_at ASC")
        .all() as Record<string, unknown>[];
      const epCounts = new Map<string, number>();
      const epCountRows = db
        .prepare("SELECT movie_id, COUNT(*) as cnt FROM episodes GROUP BY movie_id")
        .all() as Array<{ movie_id: string; cnt: number }>;
      for (const r of epCountRows) {
        epCounts.set(String(r.movie_id), Number(r.cnt));
      }

      const updMovieStmt = db.prepare(
        "UPDATE movies SET title = ?, category_id = ?, genre = ?, language = ?, quality = ?, year = ?, description = ? WHERE id = ?"
      );

      interface CleanedEntry {
        row: Record<string, unknown>;
        baseTitle: string;
        baseKey: string;
        hasPart: boolean;
        season: number;
        epNum: number;
        epCount: number;
        categoryId: string;
      }

      const cleanedList: CleanedEntry[] = [];
      for (const m of rawMovies) {
        const rawSource = String(m.caption || m.title || "");
        const hint = extractTitleAndEpisodeHint(rawSource, true);
        const titleHint = extractTitleAndEpisodeHint(String(m.title || ""), true);
        const cleanTitle =
          hint.baseTitle && hint.baseTitle.length >= 2
            ? hint.baseTitle
            : titleHint.baseTitle || String(m.title || "");
        const epCount = epCounts.get(String(m.id)) ?? 0;
        const smartCat = resolveSmartCategoryId({
          rawText: `${rawSource} ${String(m.genre || "")}`,
          title: cleanTitle,
          genre: hint.parsedCaption.genre || String(m.genre || "Drama"),
          requestedCategoryId: String(m.category_id || "kino"),
          episodesCount: epCount,
        });
        const nextGenre =
          hint.parsedCaption.genre || String(m.genre || "Drama");
        const nextLang =
          hint.parsedCaption.language || String(m.language || "O‘zbekcha dublyaj");
        const nextQuality =
          hint.parsedCaption.quality || String(m.quality || "1080p HD");
        const nextYear = hint.year || Number(m.year) || 2026;
        const nextDesc =
          hint.parsedCaption.description ||
          (/^\s*[«"]/.test(String(m.description || "")) || String(m.description || "").includes("kutilmoqda")
            ? `${cleanTitle} — sifatli kontent.`
            : String(m.description || `${cleanTitle} — sifatli kontent.`));

        updMovieStmt.run(
          cleanTitle,
          smartCat,
          nextGenre,
          nextLang,
          nextQuality,
          nextYear,
          nextDesc,
          String(m.id)
        );

        cleanedList.push({
          row: m,
          baseTitle: cleanTitle,
          baseKey: normalizeTitleKey(cleanTitle),
          hasPart: hint.hasExplicitPart || titleHint.hasExplicitPart || epCount > 0,
          season: hint.season || titleHint.season || 1,
          epNum: hint.episodeNumber || titleHint.episodeNumber || 1,
          epCount,
          categoryId: smartCat,
        });
      }

      // Merge duplicate multi-part rows sharing the same clean baseKey
      const byKey = new Map<string, CleanedEntry[]>();
      for (const entry of cleanedList) {
        if (!entry.baseKey) continue;
        const arr = byKey.get(entry.baseKey) ?? [];
        arr.push(entry);
        byKey.set(entry.baseKey, arr);
      }

      for (const [, group] of byKey.entries()) {
        if (group.length < 2) continue;
        const partGroup = group.filter((g) => g.hasPart);
        if (partGroup.length === 0) continue;

        const target = group[0];
        const targetId = String(target.row.id);

        // If target has a standalone video file and 0 episodes, promote it to its slot
        const targetEpCnt = (
          db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(targetId) as { cnt: number }
        ).cnt;
        if (targetEpCnt === 0 && (target.row.telegram_file_id || target.row.video_url)) {
          const epCode = `${Number(target.row.code) + 9000}`;
          const existingCode = db
            .prepare("SELECT 1 FROM movies WHERE code = ? UNION SELECT 1 FROM episodes WHERE code = ?")
            .get(epCode, epCode);
          const safeEpCode = existingCode ? `${Date.now().toString().slice(-5)}` : epCode;
          const sNum = target.season || 1;
          const eNum = target.epNum || 1;
          const seaId = `sea-${targetId}-${sNum}`;
          db.prepare(
            "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
          ).run(seaId, targetId, sNum, `${sNum}-fasl`, Date.now());
          db.prepare(`
            INSERT OR IGNORE INTO episodes (
              id, movie_id, season_id, season, episode_number, title, code,
              video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
              duration_min, access_tier, is_published, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `).run(
            `ep-mig-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            targetId,
            seaId,
            sNum,
            eNum,
            `${eNum}-qism`,
            safeEpCode,
            typeof target.row.telegram_file_id === "string" ? target.row.telegram_file_id : null,
            typeof target.row.file_unique_id === "string" ? target.row.file_unique_id : null,
            typeof target.row.video_url === "string" ? target.row.video_url : null,
            typeof target.row.file_type === "string" ? target.row.file_type : null,
            typeof target.row.file_size === "number" ? target.row.file_size : null,
            typeof target.row.file_name === "string" ? target.row.file_name : null,
            typeof target.row.caption === "string" ? target.row.caption : null,
            Number(target.row.duration_min) || 45,
            target.row.access_tier === "vip" ? "vip" : "free",
            Date.now()
          );
          db.prepare("UPDATE movies SET video_file_id = NULL, file_unique_id = NULL, video_url = NULL WHERE id = ?").run(
            targetId
          );
        }

        for (const dup of group.slice(1)) {
          const dupId = String(dup.row.id);
          if (!dup.hasPart && dup.epCount === 0) continue;

          // Move any episodes belonging to dup into target
          const dupEps = db
            .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC")
            .all(dupId) as Record<string, unknown>[];
          for (const dep of dupEps) {
            const sNum = Number(dep.season) || 1;
            let eNum = Number(dep.episode_number) || 1;
            while (
              db
                .prepare("SELECT 1 FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?")
                .get(targetId, sNum, eNum)
            ) {
              eNum++;
            }
            const seaId = `sea-${targetId}-${sNum}`;
            db.prepare(
              "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
            ).run(seaId, targetId, sNum, `${sNum}-fasl`, Date.now());
            db.prepare(
              "UPDATE episodes SET movie_id = ?, season_id = ?, episode_number = ?, title = ? WHERE id = ?"
            ).run(targetId, seaId, eNum, `${eNum}-qism`, String(dep.id));
          }

          // If dup had a standalone video, attach it as an episode
          if (dup.row.telegram_file_id || dup.row.video_url) {
            const sNum = dup.season || 1;
            let eNum = dup.epNum || 1;
            while (
              db
                .prepare("SELECT 1 FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?")
                .get(targetId, sNum, eNum)
            ) {
              eNum++;
            }
            const seaId = `sea-${targetId}-${sNum}`;
            db.prepare(
              "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
            ).run(seaId, targetId, sNum, `${sNum}-fasl`, Date.now());
            db.prepare(`
              INSERT OR IGNORE INTO episodes (
                id, movie_id, season_id, season, episode_number, title, code,
                video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
                duration_min, access_tier, is_published, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            `).run(
              `ep-mig-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              targetId,
              seaId,
              sNum,
              eNum,
              `${eNum}-qism`,
              String(dup.row.code),
              typeof dup.row.telegram_file_id === "string" ? dup.row.telegram_file_id : null,
              typeof dup.row.file_unique_id === "string" ? dup.row.file_unique_id : null,
              typeof dup.row.video_url === "string" ? dup.row.video_url : null,
              typeof dup.row.file_type === "string" ? dup.row.file_type : null,
              typeof dup.row.file_size === "number" ? dup.row.file_size : null,
              typeof dup.row.file_name === "string" ? dup.row.file_name : null,
              typeof dup.row.caption === "string" ? dup.row.caption : null,
              Number(dup.row.duration_min) || 45,
              dup.row.access_tier === "vip" ? "vip" : "free",
              Date.now()
            );
          }

          db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(dup.row.code));
          db.prepare("DELETE FROM history WHERE movie_code = ?").run(String(dup.row.code));
          db.prepare("DELETE FROM movies WHERE id = ?").run(dupId);
        }

        const totalAfter = (
          db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(targetId) as { cnt: number }
        ).cnt;
        const finalCat = resolveSmartCategoryId({
          rawText: `${target.baseTitle} ${String(target.row.genre || "")}`,
          title: target.baseTitle,
          genre: String(target.row.genre || ""),
          requestedCategoryId: String(target.row.category_id || "kino"),
          episodesCount: totalAfter,
        });
        db.prepare(
          "UPDATE movies SET episodes_count = ?, category_id = ?, updated_at = ? WHERE id = ?"
        ).run(totalAfter, finalCat, Date.now(), targetId);
      }

      setSettingJson(db, "migration_catalog_smart_reorganize_v2", true);
    });
  }

  const cleanedTitlesV3 = getSettingJson<boolean>(db, "migration_clean_catalog_titles_v3", false);
  if (!cleanedTitlesV3) {
    withTransaction(db, () => {
      const rows = db
        .prepare("SELECT id, title, original_title, year FROM movies")
        .all() as Array<{ id: string; title: string; original_title: string | null; year: number }>;
      for (const r of rows) {
        const currentTitle = String(r.title || "").trim();
        if (!currentTitle) continue;
        const parsedTitle = splitPrimaryAndParentheticalOriginalTitle(currentTitle, Number(r.year) || undefined);
        const nextOrig = r.original_title || parsedTitle.originalTitle || null;
        if (parsedTitle.title !== currentTitle || nextOrig !== (r.original_title || null)) {
          db.prepare(
            "UPDATE movies SET title = ?, original_title = COALESCE(?, original_title), updated_at = ? WHERE id = ?"
          ).run(parsedTitle.title, nextOrig, Date.now(), String(r.id));
        }
      }
      setSettingJson(db, "migration_clean_catalog_titles_v3", true);
    });
  }

  const rewroteBotHandlesV4 = getSettingJson<boolean>(
    db,
    "migration_rewrite_bot_handles_v4",
    false
  );
  if (!rewroteBotHandlesV4) {
    withTransaction(db, () => {
      const canonicalHandle = getCanonicalBotHandle(db);
      const movieRows = db
        .prepare("SELECT id, title, description, caption FROM movies")
        .all() as Array<{
        id: string;
        title: string;
        description: string | null;
        caption: string | null;
      }>;
      for (const m of movieRows) {
        const nextDesc = rewriteBotMentionsAndLinks(
          m.description || `${m.title} — sifatli film.`,
          canonicalHandle,
          true
        );
        const nextCap = m.caption
          ? rewriteBotMentionsAndLinks(m.caption, canonicalHandle, true)
          : null;
        if (nextDesc !== (m.description || "") || nextCap !== (m.caption ?? null)) {
          db.prepare(
            "UPDATE movies SET description = ?, caption = ?, updated_at = ? WHERE id = ?"
          ).run(nextDesc, nextCap, Date.now(), String(m.id));
        }
      }
      const epRows = db
        .prepare("SELECT id, caption FROM episodes WHERE caption IS NOT NULL")
        .all() as Array<{ id: string; caption: string | null }>;
      for (const ep of epRows) {
        if (!ep.caption) continue;
        const nextEpCap = rewriteBotMentionsAndLinks(ep.caption, canonicalHandle, true);
        if (nextEpCap !== ep.caption) {
          db.prepare("UPDATE episodes SET caption = ? WHERE id = ?").run(
            nextEpCap,
            String(ep.id)
          );
        }
      }
      setSettingJson(db, "migration_rewrite_bot_handles_v4", true);
    });
  }

  // Automatic catalog cleanup, Uzbek title normalization, multi-part franchise grouping (incl. Avatar), import-spam description, SEO genre cleanup & accurate genre inference
  const cleanGroupV8 = getSettingJson<boolean>(db, "migration_catalog_clean_group_v8", false);
  if (!cleanGroupV8) {
    try {
      reorganizeAndCleanCatalog(db);
      setSettingJson(db, "migration_catalog_clean_group_v8", true);
    } catch {
      // Never block DB startup on cleanup migration
    }
  }

  const dedupeHistV1 = getSettingJson<boolean>(db, "migration_history_dedupe_v1", false);
  if (!dedupeHistV1) {
    try {
      dedupeWatchHistoryRows();
      setSettingJson(db, "migration_history_dedupe_v1", true);
    } catch {
      // Safe fallback
    }
  }

  // Ensure confirmed_watch columns exist on legacy DBs & reset unverified preview rows once
  try {
    db.exec("ALTER TABLE history ADD COLUMN confirmed_watch INTEGER NOT NULL DEFAULT 0;");
  } catch {
    // Column already exists
  }
  try {
    db.exec("ALTER TABLE history ADD COLUMN confirmed_at INTEGER;");
  } catch {
    // Column already exists
  }
  const confirmedWatchV1 = getSettingJson<boolean>(db, "migration_confirmed_watch_v1", false);
  if (!confirmedWatchV1) {
    try {
      db.prepare("UPDATE history SET confirmed_watch = 0, confirmed_at = NULL").run();
      setSettingJson(db, "migration_confirmed_watch_v1", true);
    } catch {
      // Safe fallback
    }
  }
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS watch_sessions (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        movie_code TEXT NOT NULL,
        movie_title TEXT NOT NULL,
        category_id TEXT NOT NULL DEFAULT 'kino',
        episode_code TEXT,
        started_at INTEGER NOT NULL,
        expected_dwell_ms INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        confirmed_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_watch_sessions_status ON watch_sessions(status, started_at);
      CREATE INDEX IF NOT EXISTS idx_watch_sessions_user ON watch_sessions(user_id, status);
    `);
  } catch {
    // Safe fallback
  }

  // Migration: re-classify animated movies (e.g. Hayvonlar şahri/Zootopia) into 'multfilm', clean 'Premyera' genres & dedupe repeated episode prefixes
  const recatAnimV1 = getSettingJson<boolean>(db, "migration_recategorize_animated_v1", false);
  if (!recatAnimV1) {
    try {
      reorganizeAndCleanCatalog(db);
      const epRows = db
        .prepare("SELECT e.id, e.title, m.title AS mtitle FROM episodes e JOIN movies m ON m.id = e.movie_id")
        .all() as Array<{ id: string; title: string; mtitle: string }>;
      for (const ep of epRows) {
        const cleaned = dedupeRepeatedTitlePrefix(String(ep.title || ""), String(ep.mtitle || ""));
        if (cleaned && cleaned !== ep.title) {
          db.prepare("UPDATE episodes SET title = ? WHERE id = ?").run(cleaned, String(ep.id));
        }
      }
      setSettingJson(db, "migration_recategorize_animated_v1", true);
    } catch {
      // Safe fallback
    }
  }

  const seededMonthlyViewsV5 = getSettingJson<boolean>(
    db,
    "migration_monthly_views_v5",
    false
  );
  if (!seededMonthlyViewsV5) {
    withTransaction(db, () => {
      const now = Date.now();
      const monthKey = getMonthKey(now);
      const rows = db
        .prepare("SELECT id, views FROM movies WHERE is_published = 1 AND views > 0")
        .all() as Array<{ id: string; views: number }>;
      const stmt = db.prepare(
        `INSERT INTO movie_monthly_views (movie_id, month_key, views_count, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(movie_id, month_key) DO NOTHING`
      );
      for (const row of rows) {
        stmt.run(String(row.id), monthKey, Number(row.views || 0), now);
      }
      setSettingJson(db, "migration_monthly_views_v5", true);
    });
  }

  // Migration v6: strip stray '@' and trailing punctuation from existing titles & merge clean multi-part works (e.g. Muzyurak)
  const cleanedPartsV6 = getSettingJson<boolean>(
    db,
    "migration_clean_titles_parts_v6",
    false
  );
  if (!cleanedPartsV6) {
    withTransaction(db, () => {
      const rows = db
        .prepare("SELECT * FROM movies ORDER BY CAST(code AS INTEGER) ASC, created_at ASC")
        .all() as Record<string, unknown>[];
      for (const r of rows) {
        const rawT = String(r.title || "");
        const strippedT = rawT
          .replace(/@[A-Za-z0-9_.]*/g, " ")
          .replace(/^[\s\-–—:|.,;@]+|[\s\-–—:|.,;@]+$/g, "")
          .replace(/\s+/g, " ")
          .trim();
        if (strippedT && strippedT !== rawT) {
          db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
            strippedT,
            Date.now(),
            String(r.id)
          );
        }
      }

      // If both unnumbered "X" and "X 2" exist where "X 2" originally had @ or part phrasing, merge them
      const refreshed = db
        .prepare("SELECT * FROM movies ORDER BY CAST(code AS INTEGER) ASC, created_at ASC")
        .all() as Record<string, unknown>[];
      const byNorm = new Map<string, Record<string, unknown>>();
      for (const m of refreshed) {
        byNorm.set(normalizeTitleKey(String(m.title || "")), m);
      }
      for (const m of refreshed) {
        const titleStr = String(m.title || "").trim();
        const trailMatch = titleStr.match(/^(.+?)\s+(\d{1,2})$/);
        if (!trailMatch) continue;
        const baseName = trailMatch[1].trim();
        const epNum = Number(trailMatch[2]);
        if (epNum < 2 || epNum > 10) continue;
        const parent = byNorm.get(normalizeTitleKey(baseName));
        if (!parent || String(parent.id) === String(m.id)) continue;
        const hadNoiseOrPart = /@|\b\d+\s*(?:ta\s*)?qism\b/i.test(
          `${String(m.caption || "")} ${String(m.description || "")}`
        );
        if (!hadNoiseOrPart && String(m.category_id) !== String(parent.category_id)) continue;
        // Only merge if parent didn't already have numbered sequel "X 1"
        if (byNorm.has(normalizeTitleKey(`${baseName} 1`))) continue;

        const parentId = String(parent.id);
        const dupId = String(m.id);
        const parentEps = (
          db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(parentId) as { cnt: number }
        ).cnt;
        if (parentEps === 0 && (parent.telegram_file_id || parent.video_url)) {
          const seaId1 = `sea-${parentId}-1`;
          db.prepare(
            "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, 1, '1-fasl', ?)"
          ).run(seaId1, parentId, Date.now());
          db.prepare(`
            INSERT OR IGNORE INTO episodes (
              id, movie_id, season_id, season, episode_number, title, code,
              video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
              duration_min, access_tier, is_published, created_at
            ) VALUES (?, ?, ?, 1, 1, '1-qism', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `).run(
            `ep-mig-${Date.now()}-1`,
            parentId,
            seaId1,
            generateNextUniqueMovieCode(),
            parent.telegram_file_id ? String(parent.telegram_file_id) : null,
            parent.file_unique_id ? String(parent.file_unique_id) : null,
            parent.video_url ? String(parent.video_url) : null,
            parent.file_type ? String(parent.file_type) : null,
            parent.file_size != null ? Number(parent.file_size) : null,
            parent.file_name ? String(parent.file_name) : null,
            parent.caption ? String(parent.caption) : null,
            Number(parent.duration_min) || 60,
            parent.access_tier === "vip" ? "vip" : "free",
            Date.now()
          );
          db.prepare(
            "UPDATE movies SET video_file_id = NULL, file_unique_id = NULL, video_url = NULL WHERE id = ?"
          ).run(parentId);
        }

        const seaId2 = `sea-${parentId}-1`;
        db.prepare(
          "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, 1, '1-fasl', ?)"
        ).run(seaId2, parentId, Date.now());
        if (m.telegram_file_id || m.video_url) {
          db.prepare(`
            INSERT OR IGNORE INTO episodes (
              id, movie_id, season_id, season, episode_number, title, code,
              video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
              duration_min, access_tier, is_published, created_at
            ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `).run(
            `ep-mig-${Date.now()}-${epNum}`,
            parentId,
            seaId2,
            epNum,
            `${epNum}-qism`,
            String(m.code),
            m.telegram_file_id ? String(m.telegram_file_id) : null,
            m.file_unique_id ? String(m.file_unique_id) : null,
            m.video_url ? String(m.video_url) : null,
            m.file_type ? String(m.file_type) : null,
            m.file_size != null ? Number(m.file_size) : null,
            m.file_name ? String(m.file_name) : null,
            m.caption ? String(m.caption) : null,
            Number(m.duration_min) || 60,
            m.access_tier === "vip" ? "vip" : "free",
            Date.now()
          );
        }
        db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(m.code));
        db.prepare("DELETE FROM history WHERE movie_code = ?").run(String(m.code));
        db.prepare("DELETE FROM movies WHERE id = ?").run(dupId);

        const cnt = (
          db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(parentId) as { cnt: number }
        ).cnt;
        db.prepare("UPDATE movies SET episodes_count = ?, updated_at = ? WHERE id = ?").run(
          cnt,
          Date.now(),
          parentId
        );
      }
      setSettingJson(db, "migration_clean_titles_parts_v6", true);
    });
  }

  // Migration v7: separate VIP (zero limits) vs Premium (tiered limits) plans
  const vipTiersMigratedV7 = getSettingJson<boolean>(
    db,
    "migration_vip_premium_tiers_v7",
    false
  );
  if (!vipTiersMigratedV7) {
    withTransaction(db, () => {
      db.prepare("UPDATE premium_plans SET tier = 'premium' WHERE id IN ('vip-30', 'vip-90')").run();
      db.prepare("UPDATE premium_plans SET tier = 'vip' WHERE id IN ('vip-180', 'vip-365')").run();
      db.prepare(
        "UPDATE premium_plans SET name = 'VIP Cheksiz 180' WHERE id = 'vip-180' AND name = 'Premium 180'"
      ).run();
      db.prepare(
        "UPDATE premium_plans SET name = 'VIP Cheksiz 365' WHERE id = 'vip-365' AND name = 'Premium 365'"
      ).run();
      db.prepare(`
        INSERT OR IGNORE INTO premium_plans (id, name, tier, duration_days, price_uzs, duration_label, active_subscribers, perks_json)
        VALUES ('vip-vip-30', 'VIP Cheksiz 30', 'vip', 30, 49000, '30 kun', 0, ?)
      `).run(
        JSON.stringify([
          "Mutlaqo çeklovsiz qidiriş (∞) va çeklovsiz sevimlilar (∞)",
          "Heç qanday majburiy obuna va reklamali to‘siqlarsiz",
          "Barcha VIP va Premium filmlarga 4K sifatda tezkor kiriş",
        ])
      );
      setSettingJson(db, "migration_vip_premium_tiers_v7", true);
    });
  }

  // Migration v8: strip #, sanitize all @ mentions in titles, clean bot-creation ad in welcome, & group ALL multi-part/sequel works under one parent
  const groupedSequelsV8 = getSettingJson<boolean>(
    db,
    "migration_universal_sequels_and_codes_v8",
    false
  );
  if (!groupedSequelsV8) {
    withTransaction(db, () => {
      // 1. Strip '#' from any stored codes
      const moviesWithHash = db
        .prepare("SELECT id, code FROM movies WHERE code LIKE '#%'")
        .all() as { id: string; code: string }[];
      for (const r of moviesWithHash) {
        const clean = r.code.replace(/^#+/, "").trim();
        if (clean) {
          const dup = db
            .prepare("SELECT id FROM movies WHERE code = ? AND id != ?")
            .get(clean, r.id);
          if (!dup) {
            db.prepare("UPDATE movies SET code = ? WHERE id = ?").run(clean, r.id);
          }
        }
      }
      const epsWithHash = db
        .prepare("SELECT id, code FROM episodes WHERE code LIKE '#%'")
        .all() as { id: string; code: string }[];
      for (const r of epsWithHash) {
        const clean = r.code.replace(/^#+/, "").trim();
        if (clean) {
          const dup = db
            .prepare("SELECT id FROM episodes WHERE code = ? AND id != ?")
            .get(clean, r.id);
          if (!dup) {
            db.prepare("UPDATE episodes SET code = ? WHERE id = ?").run(clean, r.id);
          }
        }
      }

      // 2. Strip any @handle or bare @ and trailing noise from all movie & episode titles
      const allMoviesRaw = db
        .prepare("SELECT * FROM movies ORDER BY CAST(code AS INTEGER) ASC, created_at ASC")
        .all() as Record<string, unknown>[];
      for (const r of allMoviesRaw) {
        const rawT = String(r.title || "");
        const strippedT = rawT
          .replace(/@[A-Za-z0-9_.]*/g, " ")
          .replace(/^[\s\-–—:|.,;@]+|[\s\-–—:|.,;@]+$/g, "")
          .replace(/\s+/g, " ")
          .trim();
        if (strippedT && strippedT !== rawT) {
          db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
            strippedT,
            Date.now(),
            String(r.id)
          );
        }
      }

      // 3. Universal sequel grouping across all categories (e.g. Muzyurak + Muzyurak 2, Kung Fu Panda 1..4, Ajdar makoni 1..2, Shahzoda va bo'ri 4..6)
      const allClean = db
        .prepare("SELECT * FROM movies ORDER BY CAST(code AS INTEGER) ASC, created_at ASC")
        .all() as Record<string, unknown>[];

      type SequelGroupEntry = {
        row: Record<string, unknown>;
        partNum: number | null;
        baseTitle: string;
      };
      const groups = new Map<string, SequelGroupEntry[]>();

      for (const r of allClean) {
        const titleStr = String(r.title || "").trim();
        const trailMatch = titleStr.match(/^(.+?)\s+(\d{1,2})$/);
        const candidateNum = trailMatch ? Number(trailMatch[2]) : null;
        const hasValidPart =
          trailMatch &&
          candidateNum !== null &&
          candidateNum >= 1 &&
          candidateNum <= 15 &&
          trailMatch[1].trim().length >= 3;
        const baseTitle = hasValidPart ? trailMatch![1].trim() : titleStr;
        const groupKey = `${String(r.category_id)}::${normalizeTitleKey(baseTitle)}`;
        const arr = groups.get(groupKey) ?? [];
        arr.push({ row: r, partNum: hasValidPart ? candidateNum : null, baseTitle });
        groups.set(groupKey, arr);
      }

      for (const entries of groups.values()) {
        if (entries.length < 2) continue;
        // Pick canonical parent: prefer unnumbered entry (partNum === null), else lowest partNum or oldest row
        const sorted = [...entries].sort((a, b) => {
          if (a.partNum === null && b.partNum !== null) return -1;
          if (a.partNum !== null && b.partNum === null) return 1;
          return (a.partNum ?? 0) - (b.partNum ?? 0);
        });
        const parentEntry = sorted[0];
        const parent = parentEntry.row;
        const parentId = String(parent.id);
        const canonicalBaseTitle = parentEntry.baseTitle;
        const now = Date.now();
        const seaId = `sea-${parentId}-1`;

        if (String(parent.title) !== canonicalBaseTitle) {
          db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
            canonicalBaseTitle,
            now,
            parentId
          );
        }

        const ensureParentSeason = () => {
          db.prepare(
            "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, 1, '1-fasl', ?)"
          ).run(seaId, parentId, now);
        };

        // Promote parent standalone video into its episode slot (partNum || 1)
        const existingParentEps = db
          .prepare("SELECT * FROM episodes WHERE movie_id = ?")
          .all(parentId) as Record<string, unknown>[];
        if (
          existingParentEps.length === 0 &&
          (parent.telegram_file_id || parent.video_url)
        ) {
          ensureParentSeason();
          const pNum = parentEntry.partNum ?? 1;
          db.prepare(`
            INSERT OR IGNORE INTO episodes (
              id, movie_id, season_id, season, episode_number, title, code,
              video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
              duration_min, access_tier, is_published, created_at
            ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `).run(
            `ep-v8-${now}-${parentId.slice(-6)}-${pNum}`,
            parentId,
            seaId,
            pNum,
            `${pNum}-qism`,
            generateNextUniqueMovieCode(),
            parent.telegram_file_id ? String(parent.telegram_file_id) : null,
            parent.file_unique_id ? String(parent.file_unique_id) : null,
            parent.video_url ? String(parent.video_url) : null,
            parent.file_type ? String(parent.file_type) : null,
            parent.file_size != null ? Number(parent.file_size) : null,
            parent.file_name ? String(parent.file_name) : null,
            parent.caption ? String(parent.caption) : null,
            Number(parent.duration_min) || 60,
            parent.access_tier === "vip" ? "vip" : "free",
            now
          );
          db.prepare(
            "UPDATE movies SET video_file_id = NULL, file_unique_id = NULL, video_url = NULL WHERE id = ?"
          ).run(parentId);
        }

        // Merge every other sequel into parent
        for (const childEntry of sorted.slice(1)) {
          const child = childEntry.row;
          const childId = String(child.id);
          if (childId === parentId) continue;

          ensureParentSeason();
          const usedNums = new Set(
            (
              db
                .prepare("SELECT episode_number FROM episodes WHERE movie_id = ? AND season = 1")
                .all(parentId) as { episode_number: number }[]
            ).map((x) => x.episode_number)
          );
          let targetNum = childEntry.partNum ?? 2;
          while (usedNums.has(targetNum)) targetNum += 1;

          const childEps = db
            .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC")
            .all(childId) as Record<string, unknown>[];
          if (childEps.length > 0) {
            for (const cep of childEps) {
              let cepNum = Number(cep.episode_number) || targetNum;
              while (usedNums.has(cepNum)) cepNum += 1;
              usedNums.add(cepNum);
              db.prepare(
                "UPDATE episodes SET movie_id = ?, season_id = ?, season = 1, episode_number = ?, title = ? WHERE id = ?"
              ).run(parentId, seaId, cepNum, `${cepNum}-qism`, String(cep.id));
            }
          } else if (child.telegram_file_id || child.video_url) {
            db.prepare(`
              INSERT OR IGNORE INTO episodes (
                id, movie_id, season_id, season, episode_number, title, code,
                video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
                duration_min, access_tier, is_published, created_at
              ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            `).run(
              `ep-v8-${now}-${childId.slice(-6)}-${targetNum}`,
              parentId,
              seaId,
              targetNum,
              `${targetNum}-qism`,
              String(child.code),
              child.telegram_file_id ? String(child.telegram_file_id) : null,
              child.file_unique_id ? String(child.file_unique_id) : null,
              child.video_url ? String(child.video_url) : null,
              child.file_type ? String(child.file_type) : null,
              child.file_size != null ? Number(child.file_size) : null,
              child.file_name ? String(child.file_name) : null,
              child.caption ? String(child.caption) : null,
              Number(child.duration_min) || 60,
              child.access_tier === "vip" ? "vip" : "free",
              now
            );
          }

          db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(child.code));
          db.prepare("DELETE FROM history WHERE movie_code = ?").run(String(child.code));
          db.prepare("DELETE FROM movies WHERE id = ?").run(childId);
        }

        const finalCnt = (
          db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(parentId) as {
            cnt: number;
          }
        ).cnt;
        db.prepare("UPDATE movies SET episodes_count = ?, updated_at = ? WHERE id = ?").run(
          finalCnt,
          now,
          parentId
        );
      }

      // 4. Clean personal bot creation advertisement from stored welcomeMessage if unchanged seed text
      const storedSettings = getSettingJson<Record<string, unknown> | null>(db, "botSettings", null);
      if (
        storedSettings &&
        typeof storedSettings.welcomeMessage === "string" &&
        /şaxsiy\s*bot|shaxsiy\s*bot/i.test(storedSettings.welcomeMessage)
      ) {
        storedSettings.welcomeMessage = storedSettings.welcomeMessage
          .replace(/va\s*şaxsiy\s*bot\s*yaratiş\s*platformasi/gi, "va sara seriallar olami")
          .replace(/.*şaxsiy\s*bot\s*yaratiş.*\n?/gi, "")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        setSettingJson(db, "botSettings", storedSettings);
      }

      setSettingJson(db, "migration_universal_sequels_and_codes_v8", true);
    });
  }

  // Migration v9: clean sticker/prefix/tag junk from existing movie titles & compact legacy 1000+ codes starting from 1
  const cleanedV9 = getSettingJson<boolean>(db, "migration_clean_titles_and_seq_codes_v9", false);
  if (!cleanedV9) {
    withTransaction(db, () => {
      const mRows = db
        .prepare("SELECT id, code, title FROM movies ORDER BY created_at ASC, id ASC")
        .all() as { id: string; code: string; title: string }[];
      const eRows = db
        .prepare("SELECT id, code FROM episodes ORDER BY created_at ASC, id ASC")
        .all() as { id: string; code: string }[];

      for (const m of mRows) {
        const cleaned = stripMovieTitleNoise(m.title);
        if (cleaned && cleaned !== m.title) {
          db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
            cleaned,
            Date.now(),
            m.id
          );
        }
      }

      const hasLegacy1000 =
        mRows.length + eRows.length < 900 &&
        ([...mRows, ...eRows].some((r) => {
          const n = Number(String(r.code || "").replace(/^#+/, ""));
          return Number.isInteger(n) && n >= 1000;
        }) ||
          [...mRows, ...eRows].some((r) => String(r.code || "").startsWith("#")));

      if (hasLegacy1000) {
        let nextSeq = 1;
        for (const m of mRows) {
          const codeStr = String(nextSeq++);
          if (String(m.code) !== codeStr) {
            db.prepare("UPDATE favorites SET movie_code = ? WHERE movie_code = ?").run(
              codeStr,
              String(m.code)
            );
            db.prepare("UPDATE history SET movie_code = ? WHERE movie_code = ?").run(
              codeStr,
              String(m.code)
            );
            db.prepare("UPDATE movies SET code = ? WHERE id = ?").run(codeStr, m.id);
          }
        }
        for (const e of eRows) {
          const codeStr = String(nextSeq++);
          if (String(e.code) !== codeStr) {
            db.prepare("UPDATE history SET episode_code = ? WHERE episode_code = ?").run(
              codeStr,
              String(e.code)
            );
            db.prepare("UPDATE episodes SET code = ? WHERE id = ?").run(codeStr, e.id);
          }
        }
      }

      setSettingJson(db, "migration_clean_titles_and_seq_codes_v9", true);
    });
  }
}

function ensureFounderFromEnv(db: DatabaseSync): void {
  if (isFounderStealthDemoted(db)) return;
  const customId = getSettingJson<number | null>(db, "customFounderUserId", null);
  const founderId =
    typeof customId === "number" && Number.isInteger(customId) && customId > 0
      ? customId
      : getFounderEnvId();
  if (!founderId) return;
  const now = Date.now();
  db.prepare(
    `INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
     VALUES (?, 'Asoschi (Founder)', ?, NULL, 'founder', 1, 1, 1, 1, 'ENV', ?)
     ON CONFLICT(telegram_user_id) DO UPDATE SET
       role = 'founder',
       can_movies = 1,
       can_import = 1,
       can_broadcast = 1,
       can_ads = 1`
  ).run(`tm-founder-${founderId}`, founderId, now);

  db.prepare(
    `INSERT INTO users (id, first_name, role, is_blocked, joined_at, last_active_at)
     VALUES (?, 'Asoschi (Founder)', 'founder', 0, ?, ?)
     ON CONFLICT(id) DO UPDATE SET role = 'founder'`
  ).run(founderId, now, now);
}

const txDepthMap = new WeakMap<DatabaseSync, number>();

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  const depth = txDepthMap.get(db) || 0;
  if (depth > 0) {
    const sp = `sp_${depth}`;
    db.exec(`SAVEPOINT ${sp};`);
    txDepthMap.set(db, depth + 1);
    try {
      const result = fn();
      db.exec(`RELEASE SAVEPOINT ${sp};`);
      return result;
    } catch (err) {
      db.exec(`ROLLBACK TO SAVEPOINT ${sp}; RELEASE SAVEPOINT ${sp};`);
      throw err;
    } finally {
      txDepthMap.set(db, depth);
    }
  }

  db.exec("BEGIN IMMEDIATE;");
  txDepthMap.set(db, 1);
  try {
    const result = fn();
    db.exec("COMMIT;");
    return result;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  } finally {
    txDepthMap.set(db, 0);
  }
}

function getSettingJson<T>(db: DatabaseSync, key: string, fallback: T): T {
  const row = db
    .prepare("SELECT value_json FROM settings WHERE key = ?")
    .get(key) as { value_json: string } | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json) as T;
  } catch {
    return fallback;
  }
}

function setSettingJson(db: DatabaseSync, key: string, value: unknown): void {
  db.prepare(
    `INSERT INTO settings (key, value_json) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`
  ).run(key, JSON.stringify(value));
}

function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const catCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM categories").get() as { cnt: number }
  ).cnt;
  if (catCount > 0) return;

  withTransaction(db, () => {
    const insertCat = db.prepare(
      "INSERT OR IGNORE INTO categories (id, name, description) VALUES (?, ?, ?)"
    );
    for (const cat of INITIAL_CATEGORIES) {
      insertCat.run(cat.id, cat.name, cat.description);
    }

    const insertPlan = db.prepare(`
      INSERT OR IGNORE INTO premium_plans (id, name, tier, duration_days, price_uzs, duration_label, active_subscribers, perks_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of INITIAL_VIP_PLANS) {
      insertPlan.run(
        p.id,
        p.name,
        p.tier || "premium",
        p.durationDays,
        p.priceUzs,
        p.durationLabel,
        0,
        JSON.stringify(p.perks)
      );
    }

    const envFounderId = getFounderEnvId();
    const insertBot = db.prepare(`
      INSERT OR IGNORE INTO platform_bots (
        id, owner_user_id, owner_name, bot_name, bot_username, bot_token_enc, token_hash, token_masked,
        welcome_message, start_banner_url, payment_card_info, support_username,
        is_active, users_count, expires_at, last_started_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const b of INITIAL_BOT_BLUEPRINTS) {
      insertBot.run(
        b.id,
        envFounderId || 0,
        "Tizim",
        b.botName,
        b.botUsername,
        "",
        "",
        b.tokenMasked ?? "",
        b.welcomeMessage,
        b.startBannerUrl,
        b.paymentCardInfo,
        b.supportUsername,
        b.isActive ? 1 : 0,
        0,
        b.expiresAt,
        b.lastStartedAt ?? b.createdAt,
        b.createdAt
      );
    }

    setSettingJson(db, "botSettings", INITIAL_BOT_SETTINGS);
    setSettingJson(db, "rolePermissions", INITIAL_ROLE_PERMISSIONS);
    setSettingJson(db, "lookupsToday", 0);
    setSettingJson(db, "pollingEnabled", true);
    setSettingJson(db, "migration_purge_demo_data_v1", true);
    setSettingJson(db, "migration_catalog_smart_reorganize_v2", true);
  });
}

// ---------- Mapping helpers ----------

function rowToMovie(row: Record<string, unknown>): MovieItem {
  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title),
    originalTitle: row.original_title ? String(row.original_title) : undefined,
    categoryId: String(row.category_id || "kino"),
    genre: String(row.genre || "Drama"),
    description: String(row.description || ""),
    posterUrl: row.poster_url ? String(row.poster_url) : undefined,
    posterFileId: row.poster_file_id ? String(row.poster_file_id) : undefined,
    videoUrl: row.video_url ? String(row.video_url) : undefined,
    telegramFileId: row.video_file_id ? String(row.video_file_id) : undefined,
    fileUniqueId: row.file_unique_id ? String(row.file_unique_id) : undefined,
    fileType: row.file_type ? String(row.file_type) : undefined,
    fileSize: typeof row.file_size === "number" ? row.file_size : undefined,
    fileName: row.file_name ? String(row.file_name) : undefined,
    caption: row.caption ? String(row.caption) : undefined,
    season: typeof row.season === "number" ? row.season : undefined,
    episode: typeof row.episode === "number" ? row.episode : undefined,
    episodesCount: typeof row.episodes_count === "number" ? row.episodes_count : undefined,
    isCompleted: Boolean(row.is_completed),
    year: Number(row.year) || 2026,
    durationMin: Number(row.duration_min) || 110,
    quality: String(row.quality || "1080p HD") as MovieItem["quality"],
    language: String(row.language || "O‘zbekcha dublyaj"),
    accessTier: row.access_tier === "vip" ? "vip" : "free",
    isPremiere: Boolean(row.is_premiere),
    premiereExpiresAt:
      typeof row.premiere_expires_at === "number" ? row.premiere_expires_at : undefined,
    isPublished: row.is_published === undefined ? true : Boolean(row.is_published),
    isHiddenSection: Boolean(row.is_hidden_section),
    views: Number(row.views) || 0,
    searchesCount: Number(row.searches_count) || 0,
    addedBy: row.added_by ? String(row.added_by) : undefined,
    addedById: typeof row.added_by_id === "number" ? row.added_by_id : undefined,
    sourceBotId: row.source_bot_id ? String(row.source_bot_id) : "main",
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: typeof row.updated_at === "number" ? row.updated_at : undefined,
  };
}

function rowToSeason(row: Record<string, unknown>): SeriesSeason {
  return {
    id: String(row.id),
    seriesId: String(row.series_id),
    seasonNumber: Number(row.season_number) || 1,
    title: String(row.title),
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function rowToEpisode(row: Record<string, unknown>): EpisodeItem {
  return {
    id: String(row.id),
    movieId: String(row.movie_id),
    seasonId: row.season_id ? String(row.season_id) : undefined,
    season: Number(row.season) || 1,
    episodeNumber: Number(row.episode_number) || 1,
    title: String(row.title),
    code: String(row.code),
    videoFileId: row.video_file_id ? String(row.video_file_id) : undefined,
    fileUniqueId: row.file_unique_id ? String(row.file_unique_id) : undefined,
    videoUrl: row.video_url ? String(row.video_url) : undefined,
    fileType: row.file_type ? String(row.file_type) : undefined,
    fileSize: typeof row.file_size === "number" ? row.file_size : undefined,
    fileName: row.file_name ? String(row.file_name) : undefined,
    caption: row.caption ? String(row.caption) : undefined,
    durationMin: Number(row.duration_min) || 45,
    accessTier: row.access_tier === "vip" ? "vip" : "free",
    isPublished: row.is_published === undefined ? true : Boolean(row.is_published),
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function rowToTeamMember(row: Record<string, unknown>): TeamMember {
  return {
    id: String(row.id),
    name: String(row.name),
    telegramUserId: Number(row.telegram_user_id),
    username: row.username ? String(row.username) : undefined,
    role: String(row.role) as TeamRole,
    permissions: {
      can_movies: Boolean(row.can_movies),
      can_import: Boolean(row.can_import),
      can_broadcast: Boolean(row.can_broadcast),
      can_ads: Boolean(row.can_ads),
    },
    addedBy: row.added_by ? String(row.added_by) : undefined,
    addedAt: Number(row.added_at),
  };
}

function rowToBotBlueprint(row: Record<string, unknown>): BotBlueprint {
  const tokenEnc = row.bot_token_enc ? String(row.bot_token_enc) : "";
  const isActive = Boolean(row.is_active);
  const expiresAt = Number(row.expires_at);
  let computedStatus: PersonalBotStatusState = (
    row.status_state ? String(row.status_state) : isActive ? "running" : "stopped"
  ) as PersonalBotStatusState;
  if (expiresAt <= Date.now()) {
    computedStatus = "expired";
  } else if (!isActive && computedStatus === "running") {
    computedStatus = "stopped";
  }
  return {
    id: String(row.id),
    ownerUserId: Number(row.owner_user_id),
    ownerName: String(row.owner_name),
    botName: String(row.bot_name),
    botUsername: String(row.bot_username),
    tokenMasked: row.token_masked ? String(row.token_masked) : undefined,
    hasToken: Boolean(tokenEnc),
    welcomeMessage: String(row.welcome_message),
    startBannerUrl: String(row.start_banner_url),
    paymentCardInfo: String(row.payment_card_info),
    supportUsername: String(row.support_username),
    isActive,
    statusState: computedStatus,
    lastError: row.last_error ? String(row.last_error) : undefined,
    usersCount: Number(row.users_count) || 0,
    expiresAt,
    lastStartedAt:
      typeof row.last_started_at === "number" ? row.last_started_at : undefined,
    createdAt: Number(row.created_at),
  };
}

// ---------- Repository Functions ----------

export function appendLog(entry: Omit<ActivityLogEntry, "id" | "timestamp">): void {
  const db = getDb();
  const id = `log-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const summarySafe = redactSecrets(entry.summary);
  db.prepare(
    `INSERT INTO logs (
      id, action_type, actor_id, actor_name, actor_username, actor_role,
      command, target_module, result_status, previous_value, new_value, error_code, via_ai, summary, timestamp
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    entry.actionType,
    entry.actorId ?? null,
    entry.actorName,
    entry.actorUsername ?? null,
    entry.actorRole,
    entry.command ?? null,
    entry.targetModule ?? null,
    entry.resultStatus ?? "ok",
    entry.previousValue ? redactSecrets(entry.previousValue) : null,
    entry.newValue ? redactSecrets(entry.newValue) : null,
    entry.errorCode ?? null,
    entry.viaAi ? 1 : 0,
    summarySafe,
    Date.now()
  );
  logToFile("INFO", `[${entry.actorName}] ${summarySafe}`);
}

function rowToCategory(row: Record<string, unknown>): CatalogCategory {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description || ""),
    parentId: row.parent_id ? String(row.parent_id) : null,
    isHidden: Boolean(row.is_hidden),
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 0,
  };
}

export function getCategories(): CatalogCategory[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, name, description, parent_id, is_hidden, sort_order FROM categories ORDER BY sort_order ASC, rowid ASC"
    )
    .all() as Record<string, unknown>[];
  return rows.map(rowToCategory);
}

export function getVisibleTopLevelCategories(): CatalogCategory[] {
  return getCategories().filter((c) => !c.isHidden && !c.parentId);
}

export function getChildCategories(
  parentId: string,
  includeHidden = false
): CatalogCategory[] {
  const target = parentId.trim().toLowerCase();
  return getCategories().filter(
    (c) =>
      (c.parentId || "").toLowerCase() === target &&
      (includeHidden ? true : !c.isHidden)
  );
}

export function getHiddenCategories(): CatalogCategory[] {
  return getCategories().filter((c) => Boolean(c.isHidden));
}

function getHiddenCategoryIdSet(dbInstance?: DatabaseSync): Set<string> {
  const db = dbInstance ?? getDb();
  const rows = db
    .prepare("SELECT id FROM categories WHERE is_hidden = 1")
    .all() as { id: string }[];
  return new Set(rows.map((r) => String(r.id).toLowerCase()));
}

export function isScopedHiddenCode(code: string): boolean {
  return /^q\d+$/i.test((code || "").replace(/^#/, "").trim());
}

export function isMovieInHiddenSection(
  movie: Pick<MovieItem, "code" | "categoryId" | "isHiddenSection">,
  hiddenCatIds?: Set<string>
): boolean {
  if (movie.isHiddenSection) return true;
  if (isScopedHiddenCode(movie.code)) return true;
  const set = hiddenCatIds ?? getHiddenCategoryIdSet();
  return set.has((movie.categoryId || "").toLowerCase());
}

export const HIDDEN_FREE_TRIAL_LIMIT = 5;
export const HIDDEN_SESSION_TIMEOUT_MS = 25 * 60 * 1000;
export const HIDDEN_DAILY_SEARCH_LIMITS: Record<"free" | "premium" | "vip", number> = {
  free: 5,
  premium: 50,
  vip: 250,
};

function getTashkentDayKey(dateMs: number = Date.now()): string {
  const d = new Date(dateMs + 5 * 3600_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getHiddenSearchUsage(
  userId: number,
  tier: "free" | "premium" | "vip" = "free"
): { used: number; limit: number; remaining: number; dayKey: string } {
  const db = getDb();
  const dayKey = getTashkentDayKey();
  const limit = HIDDEN_DAILY_SEARCH_LIMITS[tier] ?? HIDDEN_DAILY_SEARCH_LIMITS.free;
  const row = db
    .prepare("SELECT used_count FROM hidden_search_usage WHERE user_id = ? AND day_key = ?")
    .get(userId, dayKey) as { used_count: number } | undefined;
  const used = Math.max(0, Number(row?.used_count || 0));
  return { used, limit, remaining: Math.max(0, limit - used), dayKey };
}

export function consumeHiddenSearchUse(
  userId: number,
  tier: "free" | "premium" | "vip",
  isStaff = false
): { allowed: boolean; used: number; limit: number; remaining: number; bypassed: boolean } {
  const current = getHiddenSearchUsage(userId, tier);
  if (isStaff) {
    return {
      allowed: true,
      used: current.used,
      limit: current.limit,
      remaining: current.limit,
      bypassed: true,
    };
  }
  if (current.used >= current.limit) {
    return {
      allowed: false,
      used: current.used,
      limit: current.limit,
      remaining: 0,
      bypassed: false,
    };
  }
  const db = getDb();
  const nextUsed = current.used + 1;
  db.prepare(
    `INSERT INTO hidden_search_usage (user_id, day_key, used_count, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, day_key) DO UPDATE SET used_count = excluded.used_count, updated_at = excluded.updated_at`
  ).run(userId, current.dayKey, nextUsed, Date.now());
  return {
    allowed: true,
    used: nextUsed,
    limit: current.limit,
    remaining: Math.max(0, current.limit - nextUsed),
    bypassed: false,
  };
}

export function setMoviePosterFileId(movieId: string, posterFileId: string): boolean {
  const db = getDb();
  const res = db
    .prepare("UPDATE movies SET poster_file_id = ? WHERE id = ?")
    .run(posterFileId.trim(), movieId);
  return res.changes > 0;
}

export function getHiddenSectionUsage(userId: number): {
  used: number;
  limit: number;
  remaining: number;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT used_count FROM hidden_access_usage WHERE user_id = ?")
    .get(userId) as { used_count: number } | undefined;
  const used = Math.max(0, Number(row?.used_count || 0));
  return {
    used,
    limit: HIDDEN_FREE_TRIAL_LIMIT,
    remaining: Math.max(0, HIDDEN_FREE_TRIAL_LIMIT - used),
  };
}

export function consumeHiddenSectionUse(
  userId: number,
  hasUnlimitedAccess: boolean
): {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  bypassed: boolean;
} {
  const current = getHiddenSectionUsage(userId);
  if (hasUnlimitedAccess) {
    return {
      allowed: true,
      used: current.used,
      limit: HIDDEN_FREE_TRIAL_LIMIT,
      remaining: HIDDEN_FREE_TRIAL_LIMIT,
      bypassed: true,
    };
  }
  if (current.used >= HIDDEN_FREE_TRIAL_LIMIT) {
    return {
      allowed: false,
      used: current.used,
      limit: HIDDEN_FREE_TRIAL_LIMIT,
      remaining: 0,
      bypassed: false,
    };
  }
  const db = getDb();
  const nextUsed = current.used + 1;
  db.prepare(
    `INSERT INTO hidden_access_usage (user_id, used_count, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET used_count = excluded.used_count, updated_at = excluded.updated_at`
  ).run(userId, nextUsed, Date.now());
  return {
    allowed: true,
    used: nextUsed,
    limit: HIDDEN_FREE_TRIAL_LIMIT,
    remaining: Math.max(0, HIDDEN_FREE_TRIAL_LIMIT - nextUsed),
    bypassed: false,
  };
}

export function generateNextHiddenCode(): string {
  const db = getDb();
  const mRows = db
    .prepare("SELECT code FROM movies WHERE LOWER(code) LIKE 'q%'")
    .all() as { code: string }[];
  const used = new Set<number>();
  for (const r of mRows) {
    const m = String(r.code || "").trim().match(/^q(\d+)$/i);
    if (m?.[1]) used.add(Number(m[1]));
  }
  let candidate = 1;
  while (used.has(candidate)) candidate++;
  return `q${candidate}`;
}

export function getHiddenSectionMovies(categoryId?: string): MovieItem[] {
  const db = getDb();
  const hiddenSet = getHiddenCategoryIdSet(db);
  const rows = db
    .prepare("SELECT * FROM movies WHERE is_published = 1 ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows
    .map(rowToMovie)
    .filter((m) => isMovieInHiddenSection(m, hiddenSet))
    .filter((m) =>
      categoryId ? m.categoryId.toLowerCase() === categoryId.toLowerCase() : true
    );
}

export function getHiddenMovieByCode(code: string): MovieItem | null {
  const clean = (code || "").replace(/^#/, "").trim();
  if (!clean) return null;
  const db = getDb();
  const hiddenSet = getHiddenCategoryIdSet(db);
  const row = db
    .prepare("SELECT * FROM movies WHERE LOWER(code) = LOWER(?) AND is_published = 1")
    .get(clean) as Record<string, unknown> | undefined;
  if (!row) return null;
  const movie = rowToMovie(row);
  return isMovieInHiddenSection(movie, hiddenSet) ? movie : null;
}

export function getMovies(includeUnpublished = true): MovieItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      includeUnpublished
        ? "SELECT * FROM movies WHERE COALESCE(source_bot_id, 'main') = 'main' ORDER BY created_at DESC"
        : "SELECT * FROM movies WHERE is_published = 1 AND COALESCE(is_hidden_section, 0) = 0 AND COALESCE(source_bot_id, 'main') = 'main' ORDER BY created_at DESC"
    )
    .all() as Record<string, unknown>[];
  const mapped = rows.map(rowToMovie);
  if (includeUnpublished) return mapped;
  const hiddenSet = getHiddenCategoryIdSet(db);
  return mapped.filter((m) => !isMovieInHiddenSection(m, hiddenSet));
}

export function getMoviesForBot(
  botId: string | null | undefined,
  includeUnpublished = false
): MovieItem[] {
  const scope = (botId || "main").trim() || "main";
  if (scope === "main") return getMovies(includeUnpublished);
  const db = getDb();
  const rows = db
    .prepare(
      includeUnpublished
        ? "SELECT * FROM movies WHERE source_bot_id = ? ORDER BY created_at DESC"
        : "SELECT * FROM movies WHERE is_published = 1 AND COALESCE(is_hidden_section, 0) = 0 AND source_bot_id = ? ORDER BY created_at DESC"
    )
    .all(scope) as Record<string, unknown>[];
  return rows.map(rowToMovie);
}

export function getActivePremieres(): MovieItem[] {
  const now = Date.now();
  return getMovies(false).filter(
    (m) => m.isPremiere && (!m.premiereExpiresAt || m.premiereExpiresAt > now)
  );
}

export function recordCodeRedirect(
  db: DatabaseSync,
  oldCode: string,
  targetMovieId?: string | null,
  targetEpisodeCode?: string | null
): void {
  const cleanOld = String(oldCode || "").replace(/^#/, "").trim();
  if (!cleanOld) return;
  const cleanTargetEp = targetEpisodeCode ? String(targetEpisodeCode).replace(/^#/, "").trim() : null;
  if (!targetMovieId && (!cleanTargetEp || cleanTargetEp.toLowerCase() === cleanOld.toLowerCase())) return;
  db.prepare(
    "INSERT OR REPLACE INTO code_redirects (old_code, target_movie_id, target_episode_code, created_at) VALUES (?, ?, ?, ?)"
  ).run(cleanOld.toLowerCase(), targetMovieId ?? null, cleanTargetEp, Date.now());
}

function resolveCodeRedirect(
  db: DatabaseSync,
  code: string
): { targetMovieId: string | null; targetEpisodeCode: string | null } | null {
  let cur = String(code || "").replace(/^#/, "").trim().toLowerCase();
  if (!cur) return null;
  const visited = new Set<string>();
  let lastMovieId: string | null = null;
  let lastEpCode: string | null = null;
  for (let hop = 0; hop < 5; hop++) {
    if (visited.has(cur)) break;
    visited.add(cur);
    const r = db
      .prepare("SELECT target_movie_id, target_episode_code FROM code_redirects WHERE old_code = ?")
      .get(cur) as { target_movie_id: string | null; target_episode_code: string | null } | undefined;
    if (!r) break;
    lastMovieId = r.target_movie_id || lastMovieId;
    lastEpCode = r.target_episode_code || lastEpCode;
    if (r.target_episode_code && r.target_episode_code.toLowerCase() !== cur) {
      cur = r.target_episode_code.toLowerCase();
    } else {
      break;
    }
  }
  if (!lastMovieId && !lastEpCode) return null;
  return { targetMovieId: lastMovieId, targetEpisodeCode: lastEpCode };
}

export function getMovieByCode(code: string, includeUnpublished = false): MovieItem | null {
  const clean = code.replace(/^#/, "").trim();
  if (!includeUnpublished && isScopedHiddenCode(clean)) {
    return null;
  }
  const db = getDb();
  let row = db
    .prepare(
      includeUnpublished
        ? "SELECT * FROM movies WHERE LOWER(code) = LOWER(?)"
        : "SELECT * FROM movies WHERE LOWER(code) = LOWER(?) AND is_published = 1 AND COALESCE(is_hidden_section, 0) = 0"
    )
    .get(clean) as Record<string, unknown> | undefined;
  if (!row) {
    // Follow persistent redirect if an old movie code was merged into a franchise/series
    const redir = resolveCodeRedirect(db, clean);
    if (redir?.targetMovieId) {
      row = db
        .prepare(
          includeUnpublished
            ? "SELECT * FROM movies WHERE id = ?"
            : "SELECT * FROM movies WHERE id = ? AND is_published = 1 AND COALESCE(is_hidden_section, 0) = 0"
        )
        .get(redir.targetMovieId) as Record<string, unknown> | undefined;
    }
  }
  if (!row) return null;
  const movie = rowToMovie(row);
  if (!includeUnpublished && isMovieInHiddenSection(movie, getHiddenCategoryIdSet(db))) {
    return null;
  }
  return movie;
}

export function findContentByFileUniqueId(fileUniqueId: string): {
  kind: "movie" | "episode";
  movie: MovieItem;
  episode?: EpisodeItem;
} | null {
  if (!fileUniqueId) return null;
  const db = getDb();
  const mRow = db
    .prepare("SELECT * FROM movies WHERE file_unique_id = ?")
    .get(fileUniqueId) as Record<string, unknown> | undefined;
  if (mRow) {
    return { kind: "movie", movie: rowToMovie(mRow) };
  }
  const epRow = db
    .prepare("SELECT * FROM episodes WHERE file_unique_id = ?")
    .get(fileUniqueId) as Record<string, unknown> | undefined;
  if (epRow) {
    const ep = rowToEpisode(epRow);
    const parentRow = db
      .prepare("SELECT * FROM movies WHERE id = ?")
      .get(ep.movieId) as Record<string, unknown> | undefined;
    if (parentRow) {
      return { kind: "episode", movie: rowToMovie(parentRow), episode: ep };
    }
  }
  return null;
}

export function hasMovieFileUniqueId(fileUniqueId: string): MovieItem | null {
  return findContentByFileUniqueId(fileUniqueId)?.movie ?? null;
}

export function searchCatalogMovies(
  query: string,
  includeUnpublished = false
): MovieItem[] {
  const clean = query.replace(/^#/, "").trim();
  const qNorm = normalizeUzbekForMatch(clean);
  const qKey = normalizeTitleKey(clean);
  if (!qNorm && !qKey) return [];

  const allMovies = getMovies(includeUnpublished);
  const allEpisodes = getEpisodes(undefined, includeUnpublished);
  const epsByMovie = new Map<string, EpisodeItem[]>();
  for (const ep of allEpisodes) {
    const arr = epsByMovie.get(ep.movieId) ?? [];
    arr.push(ep);
    epsByMovie.set(ep.movieId, arr);
  }

  const tokens = qNorm.split(/\s+/).filter((t) => t.length >= 2);
  const scored: Array<{ movie: MovieItem; score: number }> = [];

  for (const m of allMovies) {
    let score = 0;
    const codeNorm = m.code.toLowerCase();
    if (codeNorm === clean.toLowerCase()) {
      score += 1000;
    }

    const titleNorm = normalizeUzbekForMatch(m.title);
    const titleKey = normalizeTitleKey(m.title);
    const origNorm = m.originalTitle ? normalizeUzbekForMatch(m.originalTitle) : "";
    const genreNorm = normalizeUzbekForMatch(m.genre);
    const descNorm = normalizeUzbekForMatch(m.description);
    const capNorm = m.caption ? normalizeUzbekForMatch(m.caption) : "";
    const epList = epsByMovie.get(m.id) ?? [];

    if (titleKey === qKey || titleNorm === qNorm || (origNorm && origNorm === qNorm)) {
      score += 500;
    } else if (titleNorm.startsWith(qNorm) || (origNorm && origNorm.startsWith(qNorm))) {
      score += 320;
    } else if (titleNorm.includes(qNorm) || titleKey.includes(qKey) || (origNorm && origNorm.includes(qNorm))) {
      score += 220;
    }

    if (genreNorm.includes(qNorm)) {
      score += 120;
    }
    if (descNorm.includes(qNorm) || capNorm.includes(qNorm)) {
      score += 90;
    }

    for (const ep of epList) {
      if (ep.code.toLowerCase() === clean.toLowerCase()) {
        score += 450;
      } else if (normalizeUzbekForMatch(ep.title).includes(qNorm)) {
        score += 110;
      }
    }

    const combined = `${titleNorm} ${origNorm} ${genreNorm} ${descNorm} ${capNorm}`;
    if (tokens.length > 0 && tokens.every((t) => combined.includes(t))) {
      score += 80;
    }

    // Typo-tolerant fallback against movie title or title words
    if (score === 0 && qKey.length >= 4) {
      const dist = levenshteinDistance(qKey, titleKey);
      const maxLen = Math.max(qKey.length, titleKey.length, 1);
      const titleWords = `${titleKey} ${normalizeTitleKey(origNorm)}`
        .split(" ")
        .filter((w) => w.length >= 3);
      if (dist <= 2 || dist / maxLen <= 0.25) {
        score += 65;
      } else if (titleWords.some((w) => levenshteinDistance(qKey, w) <= 2)) {
        score += 60;
      } else if (tokens.length > 0) {
        const fuzzyTokensMatched = tokens.filter((t) => {
          const tk = normalizeTitleKey(t);
          if (!tk) return false;
          if (combined.includes(t)) return true;
          if (tk.length >= 4) {
            return titleWords.some((w) => levenshteinDistance(tk, w) <= 2);
          }
          return false;
        });
        if (fuzzyTokensMatched.length === tokens.length) {
          score += 55;
        }
      }
    }

    if (score > 0) {
      scored.push({ movie: m, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || (b.movie.views || 0) - (a.movie.views || 0))
    .map((s) => s.movie);
}

export function getPaginatedEpisodes(
  movieId: string,
  seasonFilter?: number,
  page = 1,
  pageSize = 10,
  includeUnpublished = false
): {
  seasons: number[];
  seasonNumber: number;
  items: EpisodeItem[];
  totalInSeason: number;
  totalAllSeasons: number;
  page: number;
  totalPages: number;
} {
  const allEps = getEpisodes(movieId, includeUnpublished).sort(
    (a, b) => a.season - b.season || a.episodeNumber - b.episodeNumber
  );
  const seasonSet = Array.from(new Set(allEps.map((e) => e.season))).sort((a, b) => a - b);
  const targetSeason =
    seasonFilter && seasonSet.includes(seasonFilter)
      ? seasonFilter
      : seasonSet[0] || 1;
  const seasonEps = allEps
    .filter((e) => e.season === targetSeason)
    .sort((a, b) => a.episodeNumber - b.episodeNumber);
  const safeSize = Math.max(1, Math.min(50, pageSize));
  const totalPages = Math.max(1, Math.ceil(seasonEps.length / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page) || 1));
  const startIdx = (safePage - 1) * safeSize;
  return {
    seasons: seasonSet,
    seasonNumber: targetSeason,
    items: seasonEps.slice(startIdx, startIdx + safeSize),
    totalInSeason: seasonEps.length,
    totalAllSeasons: allEps.length,
    page: safePage,
    totalPages,
  };
}

export function getSeasons(seriesId?: string): SeriesSeason[] {
  const db = getDb();
  const rows = seriesId
    ? (db
        .prepare("SELECT * FROM series_seasons WHERE series_id = ? ORDER BY season_number ASC")
        .all(seriesId) as Record<string, unknown>[])
    : (db
        .prepare("SELECT * FROM series_seasons ORDER BY series_id, season_number ASC")
        .all() as Record<string, unknown>[]);
  return rows.map(rowToSeason);
}

export function addSeriesSeason(
  seriesId: string,
  seasonNumber: number,
  title?: string,
  actorName = "Admin"
): SeriesSeason {
  const db = getDb();
  const id = `sea-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  const cleanTitle = title?.trim() || `${seasonNumber}-fasl`;
  db.prepare(`
    INSERT INTO series_seasons (id, series_id, season_number, title, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(series_id, season_number) DO UPDATE SET title = excluded.title
  `).run(id, seriesId, seasonNumber, cleanTitle, now);
  appendLog({
    actionType: "catalog",
    actorName,
    actorRole: "admin",
    summary: `Serialga fasl qo‘shildi: ${cleanTitle}`,
  });
  const saved = db
    .prepare("SELECT * FROM series_seasons WHERE series_id = ? AND season_number = ?")
    .get(seriesId, seasonNumber) as Record<string, unknown>;
  return rowToSeason(saved);
}

export function deleteSeriesSeason(seasonId: string): void {
  const db = getDb();
  withTransaction(db, () => {
    db.prepare("DELETE FROM episodes WHERE season_id = ?").run(seasonId);
    db.prepare("DELETE FROM series_seasons WHERE id = ?").run(seasonId);
  });
}

export function getEpisodes(movieId?: string, includeUnpublished = true): EpisodeItem[] {
  const db = getDb();
  let rows: Record<string, unknown>[];
  if (movieId) {
    rows = db
      .prepare(
        includeUnpublished
          ? "SELECT * FROM episodes WHERE movie_id = ? ORDER BY CAST(season AS INTEGER) ASC, CAST(episode_number AS INTEGER) ASC"
          : "SELECT * FROM episodes WHERE movie_id = ? AND is_published = 1 ORDER BY CAST(season AS INTEGER) ASC, CAST(episode_number AS INTEGER) ASC"
      )
      .all(movieId) as Record<string, unknown>[];
  } else {
    rows = db
      .prepare(
        includeUnpublished
          ? "SELECT * FROM episodes ORDER BY movie_id, CAST(season AS INTEGER) ASC, CAST(episode_number AS INTEGER) ASC"
          : "SELECT * FROM episodes WHERE is_published = 1 ORDER BY movie_id, CAST(season AS INTEGER) ASC, CAST(episode_number AS INTEGER) ASC"
      )
      .all() as Record<string, unknown>[];
  }
  return rows
    .map(rowToEpisode)
    .sort((a, b) => a.season - b.season || a.episodeNumber - b.episodeNumber);
}

export function getEpisodeByCode(
  code: string
): { episode: EpisodeItem; movie: MovieItem } | null {
  const clean = code.replace(/^#/, "").trim();
  if (isScopedHiddenCode(clean)) return null;
  const db = getDb();
  let epRow = db
    .prepare("SELECT * FROM episodes WHERE LOWER(code) = LOWER(?) AND is_published = 1")
    .get(clean) as Record<string, unknown> | undefined;
  if (!epRow) {
    // Follow persistent redirect if an old merged code now maps to an episode
    const redir = resolveCodeRedirect(db, clean);
    if (redir?.targetEpisodeCode) {
      epRow = db
        .prepare("SELECT * FROM episodes WHERE LOWER(code) = LOWER(?) AND is_published = 1")
        .get(redir.targetEpisodeCode) as Record<string, unknown> | undefined;
    }
  }
  if (!epRow) return null;
  const ep = rowToEpisode(epRow);
  const movieRow = db
    .prepare("SELECT * FROM movies WHERE id = ? AND is_published = 1 AND COALESCE(is_hidden_section, 0) = 0")
    .get(ep.movieId) as Record<string, unknown> | undefined;
  if (!movieRow) return null;
  const movie = rowToMovie(movieRow);
  if (isMovieInHiddenSection(movie, getHiddenCategoryIdSet(db))) return null;
  return { episode: ep, movie };
}

export function generateNextUniqueMovieCode(): string {
  const db = getDb();
  const mRows = db.prepare("SELECT code FROM movies").all() as { code: string }[];
  const eRows = db.prepare("SELECT code FROM episodes").all() as { code: string }[];
  const used = new Set(
    [
      ...mRows.map((r) => String(r.code || "").replace(/^#+/, "").trim()),
      ...eRows.map((r) => String(r.code || "").replace(/^#+/, "").trim()),
    ].filter(Boolean)
  );
  let candidate = 1;
  while (used.has(String(candidate))) {
    candidate++;
  }
  return String(candidate);
}

export function upsertMovie(
  movie: Omit<MovieItem, "id" | "views"> & { id?: string; views?: number },
  actorName = "Admin"
): MovieItem {
  const db = getDb();
  const id = movie.id || `m-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const code = (movie.code || "").trim() || generateNextUniqueMovieCode();
  const now = Date.now();
  const created = movie.createdAt || now;
  const existing = db
    .prepare("SELECT id, views FROM movies WHERE id = ?")
    .get(id) as { id: string; views: number } | undefined;

  const conflictMovie = db
    .prepare("SELECT id FROM movies WHERE LOWER(code) = LOWER(?) AND id != ?")
    .get(code, id) as { id: string } | undefined;
  const conflictEp = db
    .prepare("SELECT id FROM episodes WHERE LOWER(code) = LOWER(?)")
    .get(code) as { id: string } | undefined;
  if (conflictMovie || conflictEp) {
    throw new Error(`"${code}" kino kodi allaqachon band.`);
  }

  const canonicalHandle = getCanonicalBotHandle(db);
  const sanitizedDesc = rewriteBotMentionsAndLinks(
    movie.description || `${movie.title} — sifatli film.`,
    canonicalHandle,
    true
  );
  const sanitizedCaption = movie.caption
    ? rewriteBotMentionsAndLinks(movie.caption, canonicalHandle, true)
    : null;

  const hiddenCatIds = getHiddenCategoryIdSet(db);
  const hiddenFlag =
    movie.isHiddenSection ||
    isScopedHiddenCode(code) ||
    hiddenCatIds.has((movie.categoryId || "kino").toLowerCase())
      ? 1
      : 0;
  const views = typeof movie.views === "number" ? movie.views : existing?.views ?? 0;
  db.prepare(`
    INSERT INTO movies (
      id, code, title, original_title, category_id, genre, description, poster_url, poster_file_id,
      video_url, video_file_id, file_unique_id, file_type, file_size, file_name, caption,
      season, episode, episodes_count, is_completed, year, duration_min,
      quality, language, access_tier, is_premiere, premiere_expires_at, is_published, is_hidden_section, views, searches_count,
      added_by, added_by_id, source_bot_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      code = excluded.code,
      title = excluded.title,
      original_title = excluded.original_title,
      category_id = excluded.category_id,
      genre = excluded.genre,
      description = excluded.description,
      poster_url = excluded.poster_url,
      poster_file_id = excluded.poster_file_id,
      video_url = excluded.video_url,
      video_file_id = excluded.video_file_id,
      file_unique_id = excluded.file_unique_id,
      file_type = excluded.file_type,
      file_size = excluded.file_size,
      file_name = excluded.file_name,
      caption = excluded.caption,
      season = excluded.season,
      episode = excluded.episode,
      episodes_count = excluded.episodes_count,
      is_completed = excluded.is_completed,
      year = excluded.year,
      duration_min = excluded.duration_min,
      quality = excluded.quality,
      language = excluded.language,
      access_tier = excluded.access_tier,
      is_premiere = excluded.is_premiere,
      premiere_expires_at = excluded.premiere_expires_at,
      is_published = excluded.is_published,
      is_hidden_section = excluded.is_hidden_section,
      views = excluded.views,
      updated_at = excluded.updated_at
  `).run(
    id,
    code,
    movie.title.trim(),
    movie.originalTitle?.trim() || null,
    movie.categoryId || "kino",
    movie.genre || "Drama",
    sanitizedDesc,
    movie.posterUrl ?? null,
    movie.posterFileId ?? null,
    sanitizeHttpUrl(movie.videoUrl) ?? null,
    movie.telegramFileId ?? null,
    movie.fileUniqueId ?? null,
    movie.fileType ?? null,
    movie.fileSize ?? null,
    movie.fileName ?? null,
    sanitizedCaption,
    movie.season ?? null,
    movie.episode ?? null,
    movie.episodesCount ?? null,
    movie.isCompleted ? 1 : 0,
    movie.year || 2026,
    movie.durationMin || 110,
    movie.quality || "1080p HD",
    movie.language || "O‘zbekcha dublyaj",
    movie.accessTier === "vip" ? "vip" : "free",
    movie.isPremiere ? 1 : 0,
    movie.premiereExpiresAt ?? null,
    movie.isPublished === false ? 0 : 1,
    hiddenFlag,
    views,
    movie.searchesCount ?? 0,
    movie.addedBy || actorName,
    movie.addedById ?? null,
    (movie.sourceBotId || "main").trim() || "main",
    created,
    now
  );

  // Auto-create default season 1 for serials if none exists
  if ((movie.categoryId || "kino") === "serial") {
    const sea = db
      .prepare("SELECT id FROM series_seasons WHERE series_id = ? LIMIT 1")
      .get(id);
    if (!sea) {
      db.prepare(
        "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, 1, '1-fasl', ?)"
      ).run(`sea-${id}-1`, id, now);
    }
  }

  appendLog({
    actionType: "catalog",
    actorId: movie.addedById,
    actorName,
    actorRole: "admin",
    targetModule: "movies",
    summary: existing
      ? `Kino yangilandi: ${code} — ${movie.title}`
      : `Yangi kino qo‘shildi: ${code} — ${movie.title}`,
  });

  const saved = db.prepare("SELECT * FROM movies WHERE id = ?").get(id) as Record<
    string,
    unknown
  >;
  return rowToMovie(saved);
}

export function deleteMovieById(id: string, actorName = "Admin"): void {
  const db = getDb();
  const row = db.prepare("SELECT code, title FROM movies WHERE id = ?").get(id) as
    | { code: string; title: string }
    | undefined;
  if (!row) return;
  withTransaction(db, () => {
    const eps = db
      .prepare("SELECT code FROM episodes WHERE movie_id = ?")
      .all(id) as { code: string }[];
    db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(row.code);
    for (const ep of eps) {
      db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(ep.code);
    }
    db.prepare("DELETE FROM history WHERE movie_code = ?").run(row.code);
    db.prepare("DELETE FROM movies WHERE id = ?").run(id);
  });
  appendLog({
    actionType: "catalog",
    actorName,
    actorRole: "admin",
    summary: `Kino o‘chirildi (yaxlitlik bilan): ${row.code} — ${row.title}`,
  });
}

export function addSeriesEpisode(
  input: Omit<EpisodeItem, "id" | "code" | "createdAt"> & { code?: string },
  actorName = "Admin"
): EpisodeItem {
  const db = getDb();
  const seasonNum = Math.max(1, Math.floor(Number(input.season) || 1));
  const episodeNum = Math.max(1, Math.floor(Number(input.episodeNumber) || 1));

  // §4.6 Duplicate episode slot guard (movie_id, season, episode_number)
  const slotTaken = db
    .prepare(
      "SELECT id, code, title FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?"
    )
    .get(input.movieId, seasonNum, episodeNum) as
    | { id: string; code: string; title: string }
    | undefined;
  if (slotTaken) {
    throw new Error(
      `DUPLICATE_EPISODE_SLOT:${seasonNum}-fasl ${episodeNum}-qism (${slotTaken.code}) allaqachon mavjud. Almashtirish yoki raqamni o‘zgartirish funksiyasidan foydalaning.`
    );
  }

  const code = input.code?.trim() || generateNextUniqueMovieCode();
  const conflictM = db
    .prepare("SELECT id FROM movies WHERE LOWER(code) = LOWER(?)")
    .get(code);
  const conflictE = db
    .prepare("SELECT id FROM episodes WHERE LOWER(code) = LOWER(?)")
    .get(code);
  if (conflictM || conflictE) {
    throw new Error(`"${code}" kodi allaqachon band.`);
  }

  const id = `ep-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const now = Date.now();

  return withTransaction(db, () => {
    let seasonId = input.seasonId;
    if (!seasonId) {
      const seaRow = db
        .prepare("SELECT id FROM series_seasons WHERE series_id = ? AND season_number = ?")
        .get(input.movieId, seasonNum) as { id: string } | undefined;
      if (seaRow) {
        seasonId = seaRow.id;
      } else {
        seasonId = `sea-${input.movieId}-${seasonNum}-${now}`;
        db.prepare(
          "INSERT INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
        ).run(seasonId, input.movieId, seasonNum, `${seasonNum}-fasl`, now);
      }
    }

    db.prepare(`
      INSERT INTO episodes (
        id, movie_id, season_id, season, episode_number, title, code,
        video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
        duration_min, access_tier, is_published, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.movieId,
      seasonId,
      seasonNum,
      episodeNum,
      input.title.trim(),
      code,
      input.videoFileId ?? null,
      input.fileUniqueId ?? null,
      sanitizeHttpUrl(input.videoUrl) ?? null,
      input.fileType ?? null,
      input.fileSize ?? null,
      input.fileName ?? null,
      input.caption
        ? rewriteBotMentionsAndLinks(input.caption, getCanonicalBotHandle(db), true)
        : null,
      input.durationMin || 45,
      input.accessTier === "vip" ? "vip" : "free",
      input.isPublished === false ? 0 : 1,
      now
    );

    const countRow = db
      .prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?")
      .get(input.movieId) as { cnt: number };
    const parentRow = db
      .prepare("SELECT title, genre, category_id FROM movies WHERE id = ?")
      .get(input.movieId) as { title: string; genre: string; category_id: string } | undefined;
    const nextCat = parentRow
      ? resolveSmartCategoryId({
          title: parentRow.title,
          genre: parentRow.genre,
          requestedCategoryId: parentRow.category_id,
          episodesCount: countRow.cnt,
          isSeries: parentRow.category_id === "serial" || seasonNum > 1,
        })
      : "kino";
    db.prepare(
      "UPDATE movies SET episodes_count = ?, category_id = ?, updated_at = ? WHERE id = ?"
    ).run(countRow.cnt, nextCat, now, input.movieId);
    appendLog({
      actionType: "catalog",
      actorName,
      actorRole: "admin",
      targetModule: "episodes",
      summary: `Serial qismi qo‘shildi: ${seasonNum}-fasl ${episodeNum}-qism (${code})`,
    });
    const saved = db.prepare("SELECT * FROM episodes WHERE id = ?").get(id) as Record<
      string,
      unknown
    >;
    return rowToEpisode(saved);
  });
}

export function deleteEpisodeById(episodeId: string): void {
  const db = getDb();
  const ep = db.prepare("SELECT movie_id, code FROM episodes WHERE id = ?").get(episodeId) as
    | { movie_id: string; code: string }
    | undefined;
  if (!ep) return;
  withTransaction(db, () => {
    db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(ep.code);
    db.prepare("DELETE FROM episodes WHERE id = ?").run(episodeId);
    const countRow = db
      .prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?")
      .get(ep.movie_id) as { cnt: number };
    db.prepare("UPDATE movies SET episodes_count = ? WHERE id = ?").run(
      countRow.cnt,
      ep.movie_id
    );
  });
}

export interface BulkImportLineInput {
  title: string;
  genre?: string;
  year?: number;
  videoUrl?: string;
  telegramFileId?: string;
  fileUniqueId?: string;
  accessTier?: "free" | "vip";
  isPremiere?: boolean;
  description?: string;
}

export function bulkImportMovies(
  items: BulkImportLineInput[],
  categoryId: string,
  channelId: string | undefined,
  actorName = "Admin"
): MovieItem[] {
  const db = getDb();
  const limited = items;
  return withTransaction(db, () => {
    const inserted: MovieItem[] = [];
    const stmt = db.prepare(`
      INSERT INTO movies (
        id, code, title, category_id, genre, description, poster_url, poster_file_id,
        video_url, video_file_id, file_unique_id, year, duration_min, quality, language,
        access_tier, is_premiere, is_published, views, searches_count, added_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, 110, '1080p HD', 'O‘zbekcha dublyaj', ?, ?, 1, 0, 0, ?, ?, ?)
    `);

    for (const item of limited) {
      const cleanTitle = item.title.trim();
      if (!cleanTitle) continue;
      if (item.fileUniqueId && hasMovieFileUniqueId(item.fileUniqueId)) {
        continue; // Skip duplicate file_unique_id per spec 4.7
      }
      const code = generateNextUniqueMovieCode();
      const id = `m-imp-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
      const now = Date.now();
      const smartCat = resolveSmartCategoryId({
        rawText: `${cleanTitle} ${item.genre || ""} ${item.description || ""}`,
        title: cleanTitle,
        genre: item.genre || "Premyera",
        requestedCategoryId: categoryId || "kino",
        episodesCount: 0,
      });
      stmt.run(
        id,
        code,
        cleanTitle,
        smartCat,
        item.genre?.trim() || "Premyera",
        item.description?.trim() || `${cleanTitle} — kanaldan import qilingan film.`,
        sanitizeHttpUrl(item.videoUrl) ?? null,
        item.telegramFileId?.trim() || null,
        item.fileUniqueId?.trim() || null,
        item.year || 2026,
        item.accessTier === "vip" ? "vip" : "free",
        item.isPremiere ? 1 : 0,
        actorName,
        now,
        now
      );
      const saved = db.prepare("SELECT * FROM movies WHERE id = ?").get(id) as Record<
        string,
        unknown
      >;
      inserted.push(rowToMovie(saved));
    }

    if (channelId && inserted.length > 0) {
      db.prepare(
        "UPDATE import_channels SET total_imported = total_imported + ?, last_imported_at = ? WHERE id = ?"
      ).run(inserted.length, Date.now(), channelId);
    }

    if (inserted.length > 0) {
      appendLog({
        actionType: "catalog",
        actorName,
        actorRole: "admin",
        summary: `Ommaviy import: ${inserted.length} ta kino «${categoryId}» kategoriyasiga qo‘shildi`,
      });
    }
    return inserted;
  });
}

export function getMonthKey(ts = Date.now()): string {
  // Tashkent local calendar month (UTC+5) so monthly rankings roll over cleanly at month start
  const tashkent = new Date(ts + 5 * 60 * 60 * 1000);
  const year = tashkent.getUTCFullYear();
  const month = String(tashkent.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function incrementMovieView(code: string, monthKeyOverride?: string): void {
  const db = getDb();
  const cleanCode = code.trim();
  const row = db
    .prepare("SELECT id FROM movies WHERE LOWER(code) = LOWER(?)")
    .get(cleanCode) as { id: string } | undefined;
  if (!row?.id) return;

  const now = Date.now();
  const monthKey = monthKeyOverride || getMonthKey(now);
  withTransaction(db, () => {
    db.prepare("UPDATE movies SET views = views + 1 WHERE id = ?").run(String(row.id));
    db.prepare(
      `INSERT INTO movie_monthly_views (movie_id, month_key, views_count, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(movie_id, month_key) DO UPDATE SET
         views_count = views_count + 1,
         updated_at = excluded.updated_at`
    ).run(String(row.id), monthKey, now);
  });
}

export function getRecentMoviesLastDays(days = 3, nowTs = Date.now()): MovieItem[] {
  const safeDays = Math.max(1, Math.floor(days));
  const cutoff = nowTs - safeDays * 86_400_000;
  const db = getDb();
  const hiddenSet = getHiddenCategoryIdSet(db);
  const rows = db
    .prepare(
      `SELECT * FROM movies
       WHERE is_published = 1 AND COALESCE(is_hidden_section, 0) = 0 AND created_at >= ?
       ORDER BY created_at DESC`
    )
    .all(cutoff) as Record<string, unknown>[];
  return rows.map(rowToMovie).filter((m) => !isMovieInHiddenSection(m, hiddenSet));
}

export function getMonthlyPopularMovies(
  monthKey?: string,
  limit = 100
): Array<{ movie: MovieItem; monthlyViews: number }> {
  const targetMonth = monthKey || getMonthKey();
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  const db = getDb();
  const hiddenSet = getHiddenCategoryIdSet(db);
  const rows = db
    .prepare(
      `SELECT m.*, mv.views_count AS monthly_views
       FROM movie_monthly_views mv
       INNER JOIN movies m ON m.id = mv.movie_id
       WHERE mv.month_key = ? AND mv.views_count > 0 AND m.is_published = 1 AND COALESCE(m.is_hidden_section, 0) = 0
       ORDER BY mv.views_count DESC, m.views DESC, m.created_at DESC
       LIMIT ?`
    )
    .all(targetMonth, safeLimit) as Array<Record<string, unknown>>;
  return rows
    .map((row) => ({
      movie: rowToMovie(row),
      monthlyViews: Number(row.monthly_views ?? 0),
    }))
    .filter((entry) => !isMovieInHiddenSection(entry.movie, hiddenSet));
}

export function incrementMovieSearch(code: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE movies SET searches_count = searches_count + 1 WHERE LOWER(code) = LOWER(?)"
  ).run(code);
}

// ---------- Users, Favorites, Watch History ----------

export function upsertUser(
  userId: number,
  firstName: string,
  username?: string,
  referrerId?: number
): TelegramUserRecord {
  const db = getDb();
  const now = Date.now();
  const cleanUser = username ? `@${username.replace(/^@/, "")}` : null;

  withTransaction(db, () => {
    const existing = db.prepare("SELECT id FROM users WHERE id = ?").get(userId) as
      | { id: number }
      | undefined;

    if (!existing) {
      db.prepare(`
        INSERT INTO users (id, first_name, username, role, is_blocked, joined_at, last_active_at, requests_count, referrals_count)
        VALUES (?, ?, ?, 'user', 0, ?, ?, 0, 0)
      `).run(userId, firstName || "Foydalanuvchi", cleanUser, now, now);

      if (referrerId && referrerId !== userId) {
        const refExists = db
          .prepare("SELECT id FROM users WHERE id = ?")
          .get(referrerId) as { id: number } | undefined;
        if (refExists) {
          const refInsert = db
            .prepare(
              `INSERT OR IGNORE INTO referrals (id, referrer_id, referred_user_id, created_at) VALUES (?, ?, ?, ?)`
            )
            .run(`ref-${now}-${userId}`, referrerId, userId, now);
          if (refInsert.changes > 0) {
            db.prepare(
              "UPDATE users SET referrals_count = referrals_count + 1 WHERE id = ?"
            ).run(referrerId);
          }
        }
      }
    } else {
      db.prepare(`
        UPDATE users SET first_name = ?, username = COALESCE(?, username), last_active_at = ?
        WHERE id = ?
      `).run(firstName || "Foydalanuvchi", cleanUser, now, userId);
    }

    if (cleanUser) {
      db.prepare(
        "UPDATE bot_team_members SET username = ? WHERE telegram_user_id = ?"
      ).run(cleanUser, userId);
      db.prepare(
        "UPDATE admins SET username = ? WHERE telegram_user_id = ?"
      ).run(cleanUser, userId);
    }
  });

  return getUserById(userId)!;
}

export function getUserById(userId: number): TelegramUserRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const favRows = db
    .prepare("SELECT movie_code FROM favorites WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as { movie_code: string }[];
  const prem = getActivePremiumForUser(userId);
  const referralsCount = Number(row.referrals_count);
  const referralCreditsUsed = Number(row.referral_credits_used ?? 0);
  return {
    id: Number(row.id),
    firstName: String(row.first_name),
    username: row.username ? String(row.username) : undefined,
    role: (row.role ? String(row.role) : "user") as TelegramUserRecord["role"],
    isBlocked: Boolean(row.is_blocked),
    joinedAt: Number(row.joined_at),
    lastActiveAt: Number(row.last_active_at),
    requestsCount: Number(row.requests_count),
    referralsCount,
    referralCreditsUsed,
    availableReferrals: Math.max(0, referralsCount - referralCreditsUsed),
    favoriteCodes: favRows.map((f) => f.movie_code),
    premiumExpiresAt: prem?.expiresAt,
    premiumPlanId: prem?.planId,
  };
}

export function getAllUsers(): TelegramUserRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM users ORDER BY last_active_at DESC")
    .all() as Record<string, unknown>[];
  const favRows = db
    .prepare("SELECT user_id, movie_code FROM favorites ORDER BY created_at DESC")
    .all() as { user_id: number; movie_code: string }[];
  const favMap = new Map<number, string[]>();
  for (const f of favRows) {
    const arr = favMap.get(f.user_id) ?? [];
    arr.push(f.movie_code);
    favMap.set(f.user_id, arr);
  }
  const now = Date.now();
  const premRows = db
    .prepare("SELECT user_id, plan_id, expires_at FROM premium WHERE status = 'active' AND expires_at > ?")
    .all(now) as { user_id: number; plan_id: string; expires_at: number }[];
  const premMap = new Map<number, { planId: string; expiresAt: number }>();
  for (const p of premRows) {
    premMap.set(p.user_id, { planId: p.plan_id, expiresAt: p.expires_at });
  }

  return rows.map((row) => {
    const uid = Number(row.id);
    const prem = premMap.get(uid);
    const referralsCount = Number(row.referrals_count);
    const referralCreditsUsed = Number(row.referral_credits_used ?? 0);
    return {
      id: uid,
      firstName: String(row.first_name),
      username: row.username ? String(row.username) : undefined,
      role: (row.role ? String(row.role) : "user") as TelegramUserRecord["role"],
      isBlocked: Boolean(row.is_blocked),
      joinedAt: Number(row.joined_at),
      lastActiveAt: Number(row.last_active_at),
      requestsCount: Number(row.requests_count),
      referralsCount,
      referralCreditsUsed,
      availableReferrals: Math.max(0, referralsCount - referralCreditsUsed),
      favoriteCodes: favMap.get(uid) ?? [],
      premiumExpiresAt: prem?.expiresAt,
      premiumPlanId: prem?.planId,
    };
  });
}

export function toggleUserBlock(userId: number, blocked: boolean): void {
  const db = getDb();
  db.prepare("UPDATE users SET is_blocked = ? WHERE id = ?").run(blocked ? 1 : 0, userId);
}

export function consumeDailySearchQuota(userId: number): {
  allowed: boolean;
  used: number;
  limit: number;
  unlimited?: boolean;
} {
  const db = getDb();
  const settings = getBotSettings();
  const tier = getUserSubscriptionTier(userId);
  const today = new Date().toISOString().slice(0, 10);

  const row = db
    .prepare("SELECT daily_searches, search_date FROM users WHERE id = ?")
    .get(userId) as { daily_searches: number; search_date: string } | undefined;

  const currentCount = row && row.search_date === today ? row.daily_searches : 0;

  // VIP tier has zero limits!
  if (tier === "vip") {
    const nextCount = currentCount + 1;
    db.prepare(
      "UPDATE users SET daily_searches = ?, search_date = ?, requests_count = requests_count + 1, last_active_at = ? WHERE id = ?"
    ).run(nextCount, today, Date.now(), userId);
    const lookups = getLookupsToday();
    setSettingJson(db, "lookupsToday", lookups + 1);
    return { allowed: true, used: nextCount, limit: 999999, unlimited: true };
  }

  const limit =
    tier === "premium"
      ? settings.premiumDailySearchLimit || 250
      : settings.freeDailySearchLimit || 15;

  if (currentCount >= limit) {
    return { allowed: false, used: currentCount, limit };
  }
  const nextCount = currentCount + 1;
  db.prepare(
    "UPDATE users SET daily_searches = ?, search_date = ?, requests_count = requests_count + 1, last_active_at = ? WHERE id = ?"
  ).run(nextCount, today, Date.now(), userId);

  const lookups = getLookupsToday();
  setSettingJson(db, "lookupsToday", lookups + 1);

  return { allowed: true, used: nextCount, limit };
}

export function toggleFavorite(
  userId: number,
  movieCode: string
): { saved: boolean; limitReached?: boolean; limit?: number } {
  const db = getDb();
  const existing = db
    .prepare("SELECT 1 FROM favorites WHERE user_id = ? AND movie_code = ?")
    .get(userId, movieCode);

  if (existing) {
    db.prepare("DELETE FROM favorites WHERE user_id = ? AND movie_code = ?").run(
      userId,
      movieCode
    );
    return { saved: false };
  }

  const tier = getUserSubscriptionTier(userId);
  if (tier !== "vip") {
    const settings = getBotSettings();
    const limit =
      tier === "premium"
        ? settings.premiumFavoritesLimit || 100
        : settings.freeFavoritesLimit || 10;
    const countRow = db
      .prepare("SELECT COUNT(*) as cnt FROM favorites WHERE user_id = ?")
      .get(userId) as { cnt: number };

    if (countRow.cnt >= limit) {
      return { saved: false, limitReached: true, limit };
    }
  }

  db.prepare(
    "INSERT INTO favorites (user_id, movie_code, created_at) VALUES (?, ?, ?)"
  ).run(userId, movieCode, Date.now());
  return { saved: true };
}

export function recordWatchHistory(
  userId: number,
  movieCode: string,
  movieTitle: string,
  categoryId = "kino",
  episodeCode?: string,
  confirmed = false
): void {
  const db = getDb();
  const now = Date.now();
  // Preserve real confirmed_watch flag if user already confirmed watching this movie!
  const prev = db
    .prepare("SELECT confirmed_watch, confirmed_at FROM history WHERE user_id = ? AND movie_code = ? ORDER BY watched_at DESC LIMIT 1")
    .get(userId, movieCode) as { confirmed_watch?: number; confirmed_at?: number | null } | undefined;
  const keepConfirmed = confirmed || Number(prev?.confirmed_watch || 0) === 1 ? 1 : 0;
  const keepConfirmedAt = confirmed
    ? now
    : keepConfirmed === 1
      ? prev?.confirmed_at ?? now
      : null;

  // Keep strictly ONE latest entry per (user_id, movie_code) so multiple parts never clutter history!
  db.prepare("DELETE FROM history WHERE user_id = ? AND movie_code = ?").run(userId, movieCode);

  db.prepare(`
    INSERT INTO history (id, user_id, movie_code, movie_title, category_id, episode_code, watched_at, confirmed_watch, confirmed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `hist-${now}-${Math.floor(Math.random() * 1000)}`,
    userId,
    movieCode,
    movieTitle,
    categoryId,
    episodeCode ?? null,
    now,
    keepConfirmed,
    keepConfirmedAt
  );
}

export function confirmWatchHistory(
  userId: number,
  movieCode: string,
  movieTitle: string,
  categoryId = "kino",
  episodeCode?: string
): { alreadyConfirmed: boolean } {
  const db = getDb();
  const prev = db
    .prepare("SELECT id, confirmed_watch FROM history WHERE user_id = ? AND movie_code = ? ORDER BY watched_at DESC LIMIT 1")
    .get(userId, movieCode) as { id?: string; confirmed_watch?: number } | undefined;
  if (prev && Number(prev.confirmed_watch || 0) === 1) {
    return { alreadyConfirmed: true };
  }
  recordWatchHistory(userId, movieCode, movieTitle, categoryId, episodeCode, true);
  return { alreadyConfirmed: false };
}

export const AUTO_WATCH_BOUNCE_MS = 3 * 60_000; // <3 min switch to another movie = just browsing
export const AUTO_WATCH_NEXT_EP_MS = 8 * 60_000; // >=8 min then next episode = real watch

export function computeAutoWatchDwellMs(durationMinutes?: number | null): number {
  const mins = Number(durationMinutes || 0);
  if (!Number.isFinite(mins) || mins <= 0) {
    return 15 * 60_000; // default 15 minutes when duration unknown
  }
  const targetMins = Math.min(40, Math.max(10, Math.round(mins * 0.25)));
  return targetMins * 60_000;
}

export function startAutoWatchSession(
  userId: number,
  movieCode: string,
  movieTitle: string,
  categoryId = "kino",
  episodeCode?: string,
  durationMinutes?: number | null,
  nowMs = Date.now()
): { sessionId: string; expectedDwellMs: number; autoConfirmedPrev: number; bouncedPrev: number } {
  const db = getDb();
  let autoConfirmedPrev = 0;
  let bouncedPrev = 0;

  try {
    const pendingRows = db
      .prepare(
        "SELECT id, movie_code, movie_title, category_id, episode_code, started_at, expected_dwell_ms FROM watch_sessions WHERE user_id = ? AND status = 'pending'"
      )
      .all(userId) as Array<{
      id: string;
      movie_code: string;
      movie_title: string;
      category_id: string;
      episode_code: string | null;
      started_at: number;
      expected_dwell_ms: number;
    }>;

    for (const row of pendingRows) {
      const elapsed = Math.max(0, nowMs - Number(row.started_at || 0));
      const sameMovie = row.movie_code === movieCode;
      const nextEp = sameMovie && (row.episode_code || "") !== (episodeCode || "");
      if (elapsed >= Number(row.expected_dwell_ms || 900_000) || (nextEp && elapsed >= AUTO_WATCH_NEXT_EP_MS)) {
        db.prepare("UPDATE watch_sessions SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(
          nowMs,
          row.id
        );
        confirmWatchHistory(
          userId,
          row.movie_code,
          row.movie_title,
          row.category_id || "kino",
          row.episode_code || undefined
        );
        autoConfirmedPrev++;
      } else if (!sameMovie && elapsed < AUTO_WATCH_BOUNCE_MS) {
        db.prepare("UPDATE watch_sessions SET status = 'bounced' WHERE id = ?").run(row.id);
        bouncedPrev++;
      } else if (sameMovie && !nextEp) {
        // Re-opened exact same video — refresh timer cleanly
        db.prepare("UPDATE watch_sessions SET status = 'bounced' WHERE id = ?").run(row.id);
      }
    }
  } catch {
    // Safe fallback if table isn't ready
  }

  const expectedDwellMs = computeAutoWatchDwellMs(durationMinutes);
  const sessionId = `ws-${nowMs}-${Math.floor(Math.random() * 100000)}`;
  try {
    const alreadyConfirmed = db
      .prepare(
        "SELECT confirmed_watch FROM history WHERE user_id = ? AND movie_code = ? ORDER BY watched_at DESC LIMIT 1"
      )
      .get(userId, movieCode) as { confirmed_watch?: number } | undefined;
    if (Number(alreadyConfirmed?.confirmed_watch || 0) !== 1) {
      db.prepare(
        `INSERT INTO watch_sessions
          (id, user_id, movie_code, movie_title, category_id, episode_code, started_at, expected_dwell_ms, status, confirmed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL)`
      ).run(sessionId, userId, movieCode, movieTitle, categoryId, episodeCode ?? null, nowMs, expectedDwellMs);
    }
  } catch {
    // Safe fallback
  }
  return { sessionId, expectedDwellMs, autoConfirmedPrev, bouncedPrev };
}

export function processAutoWatchConfirmations(nowMs = Date.now()): {
  confirmed: number;
  sessionsCleaned: number;
} {
  const db = getDb();
  let confirmed = 0;
  let sessionsCleaned = 0;
  try {
    const dueRows = db
      .prepare(
        `SELECT id, user_id, movie_code, movie_title, category_id, episode_code
         FROM watch_sessions
         WHERE status = 'pending' AND (? - started_at) >= expected_dwell_ms`
      )
      .all(nowMs) as Array<{
      id: string;
      user_id: number;
      movie_code: string;
      movie_title: string;
      category_id: string;
      episode_code: string | null;
    }>;

    for (const row of dueRows) {
      db.prepare("UPDATE watch_sessions SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(
        nowMs,
        row.id
      );
      const res = confirmWatchHistory(
        Number(row.user_id),
        row.movie_code,
        row.movie_title,
        row.category_id || "kino",
        row.episode_code || undefined
      );
      if (!res.alreadyConfirmed) {
        confirmed++;
      }
    }

    // Prune old settled sessions (> 14 days) so DB stays tiny
    const pruneRes = db
      .prepare("DELETE FROM watch_sessions WHERE status IN ('confirmed', 'bounced') AND started_at < ?")
      .run(nowMs - 14 * 86_400_000);
    sessionsCleaned = Number(pruneRes.changes || 0);
  } catch {
    // Safe fallback
  }
  return { confirmed, sessionsCleaned };
}

export function getPendingWatchSessionCount(userId?: number): number {
  const db = getDb();
  try {
    const row = userId
      ? (db
          .prepare("SELECT COUNT(*) AS cnt FROM watch_sessions WHERE user_id = ? AND status = 'pending'")
          .get(userId) as { cnt?: number } | undefined)
      : (db
          .prepare("SELECT COUNT(*) AS cnt FROM watch_sessions WHERE status = 'pending'")
          .get() as { cnt?: number } | undefined);
    return Number(row?.cnt || 0);
  } catch {
    return 0;
  }
}

export function dedupeWatchHistoryRows(): number {
  const db = getDb();
  const res = db
    .prepare(
      `DELETE FROM history
       WHERE id NOT IN (
         SELECT id FROM (
           SELECT id,
                  ROW_NUMBER() OVER (PARTITION BY user_id, movie_code ORDER BY watched_at DESC, rowid DESC) AS rn
           FROM history
         ) WHERE rn = 1
       )`
    )
    .run();
  return Number(res.changes || 0);
}

export function getWatchHistory(userId: number, limit = 15): WatchHistoryEntry[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, user_id, movie_code, movie_title, category_id, episode_code, watched_at FROM history WHERE user_id = ? ORDER BY watched_at DESC LIMIT ?"
    )
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: Number(r.user_id),
    movieCode: String(r.movie_code),
    movieTitle: String(r.movie_title),
    categoryId: r.category_id ? String(r.category_id) : "kino",
    episodeCode: r.episode_code ? String(r.episode_code) : undefined,
    watchedAt: Number(r.watched_at),
  }));
}

export function clearWatchHistory(userId: number): void {
  getDb().prepare("DELETE FROM history WHERE user_id = ?").run(userId);
}

export interface EnrichedWatchHistoryItem {
  entry: WatchHistoryEntry;
  movie: MovieItem | null;
  watchedEpisode: EpisodeItem | null;
  totalEpisodes: number;
  watchedEpisodesCount: number;
  nextEpisode: EpisodeItem | null;
  continueCallbackData: string;
  continueLabel: string;
  progressLabel: string;
}

export function getEnrichedWatchHistory(
  userId: number,
  page = 1,
  pageSize = 8
): {
  items: EnrichedWatchHistoryItem[];
  total: number;
  page: number;
  totalPages: number;
} {
  const all = getWatchHistory(userId, 200);
  // Keep latest entry per movieCode for clean table view
  const byMovie = new Map<string, WatchHistoryEntry>();
  const watchedEpsByMovie = new Map<string, Set<string>>();

  for (const h of all) {
    if (h.episodeCode) {
      const set = watchedEpsByMovie.get(h.movieCode) ?? new Set<string>();
      set.add(h.episodeCode);
      watchedEpsByMovie.set(h.movieCode, set);
    }
    if (!byMovie.has(h.movieCode)) {
      byMovie.set(h.movieCode, h);
    }
  }

  const deduped = Array.from(byMovie.values());
  const safeSize = Math.max(1, Math.min(20, pageSize));
  const totalPages = Math.max(1, Math.ceil(deduped.length / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page) || 1));
  const slice = deduped.slice((safePage - 1) * safeSize, safePage * safeSize);

  const items: EnrichedWatchHistoryItem[] = slice.map((entry) => {
    const movie = getMovieByCode(entry.movieCode, false);
    const allEps = movie
      ? getEpisodes(movie.id, false).sort(
          (a, b) => a.season - b.season || a.episodeNumber - b.episodeNumber
        )
      : [];
    const watchedEp = entry.episodeCode
      ? allEps.find((e) => e.code.toLowerCase() === entry.episodeCode!.toLowerCase()) ?? null
      : null;

    let nextEpisode: EpisodeItem | null = null;
    if (allEps.length > 0) {
      if (watchedEp) {
        const idx = allEps.findIndex((e) => e.id === watchedEp.id);
        if (idx >= 0 && idx + 1 < allEps.length) {
          nextEpisode = allEps[idx + 1];
        }
      } else {
        nextEpisode = allEps[0];
      }
    }

    const watchedCount = watchedEpsByMovie.get(entry.movieCode)?.size || (watchedEp ? 1 : 0);
    const totalEpisodes = allEps.length;

    let continueCallbackData = `movie:${entry.movieCode}`;
    let continueLabel = `▶️ Davom ettiriş: ${entry.movieTitle}`;
    let progressLabel = "Töliq film";

    if (nextEpisode) {
      continueCallbackData = `watch:${nextEpisode.code}`;
      continueLabel = `▶️ Davom ettiriş: ${entry.movieTitle} (${nextEpisode.episodeNumber}-qism)`;
      progressLabel = watchedEp
        ? `${watchedEp.episodeNumber}/${totalEpisodes} qism · keyingisi ${nextEpisode.episodeNumber}-qism`
        : `${totalEpisodes} qismli`;
    } else if (watchedEp) {
      continueCallbackData = `watch:${watchedEp.code}`;
      continueLabel = `🔁 Qayta köriş: ${entry.movieTitle} (${watchedEp.episodeNumber}-qism)`;
      progressLabel = `${watchedCount}/${totalEpisodes} qism (tugallangan)`;
    } else if (movie) {
      continueCallbackData = `watch:${movie.code}`;
    }

    return {
      entry,
      movie,
      watchedEpisode: watchedEp,
      totalEpisodes,
      watchedEpisodesCount: watchedCount,
      nextEpisode,
      continueCallbackData,
      continueLabel,
      progressLabel,
    };
  });

  return {
    items,
    total: deduped.length,
    page: safePage,
    totalPages,
  };
}

export function findUserByIdOrUsername(input: string): {
  id: number;
  name: string;
  username?: string;
  foundInDb?: boolean;
} | null {
  const clean = input.trim();
  if (!clean) return null;
  const db = getDb();
  if (/^\d{4,20}$/.test(clean)) {
    const uid = Number(clean);
    const uRow = db
      .prepare("SELECT id, first_name, username FROM users WHERE id = ?")
      .get(uid) as { id: number; first_name: string; username: string | null } | undefined;
    if (uRow) {
      return {
        id: Number(uRow.id),
        name: String(uRow.first_name),
        username: uRow.username ? String(uRow.username) : undefined,
        foundInDb: true,
      };
    }
    const aRow = db
      .prepare("SELECT telegram_user_id, name, username FROM admins WHERE telegram_user_id = ?")
      .get(uid) as { telegram_user_id: number; name: string; username: string | null } | undefined;
    if (aRow) {
      return {
        id: Number(aRow.telegram_user_id),
        name: String(aRow.name),
        username: aRow.username ? String(aRow.username) : undefined,
        foundInDb: true,
      };
    }
    return { id: uid, name: `Foydalanuvchi ${uid}`, foundInDb: false };
  }

  const handle = `@${clean.replace(/^@/, "").toLowerCase()}`;
  const uByHandle = db
    .prepare("SELECT id, first_name, username FROM users WHERE LOWER(username) = ?")
    .get(handle) as { id: number; first_name: string; username: string | null } | undefined;
  if (uByHandle) {
    return {
      id: Number(uByHandle.id),
      name: String(uByHandle.first_name),
      username: uByHandle.username ? String(uByHandle.username) : undefined,
      foundInDb: true,
    };
  }
  const aByHandle = db
    .prepare("SELECT telegram_user_id, name, username FROM admins WHERE LOWER(username) = ?")
    .get(handle) as { telegram_user_id: number; name: string; username: string | null } | undefined;
  if (aByHandle) {
    return {
      id: Number(aByHandle.telegram_user_id),
      name: String(aByHandle.name),
      username: aByHandle.username ? String(aByHandle.username) : undefined,
      foundInDb: true,
    };
  }
  return null;
}

// ---------- Premium & Payments ----------

export function getVipPlans(): VipPlan[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM premium_plans ORDER BY duration_days ASC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => {
    const id = String(r.id);
    const name = String(r.name);
    const inferredTier: "vip" | "premium" =
      r.tier === "vip" || r.tier === "premium"
        ? (String(r.tier) as "vip" | "premium")
        : /\bvip\b/i.test(name) && !/premium/i.test(name)
          ? "vip"
          : id === "vip-180" || id === "vip-365" || id.includes("vip-vip")
            ? "vip"
            : "premium";
    return {
      id,
      name,
      tier: inferredTier,
      durationDays: Number(r.duration_days),
      priceUzs: Number(r.price_uzs),
      durationLabel: String(r.duration_label),
      activeSubscribers: Number(r.active_subscribers),
      perks: JSON.parse(String(r.perks_json || "[]")) as string[],
    };
  });
}

export function updateVipPlanPrice(id: string, priceUzs: number): void {
  getDb()
    .prepare("UPDATE premium_plans SET price_uzs = ? WHERE id = ?")
    .run(priceUzs, id);
}

export function updateVipPlanDetails(
  id: string,
  patch: Partial<Pick<VipPlan, "name" | "tier" | "durationDays" | "priceUzs" | "durationLabel" | "perks">>
): VipPlan | null {
  const db = getDb();
  const existing = getVipPlans().find((p) => p.id === id);
  if (!existing) return null;
  const nextDays =
    typeof patch.durationDays === "number" && patch.durationDays > 0
      ? Math.floor(patch.durationDays)
      : existing.durationDays;
  const nextPrice =
    typeof patch.priceUzs === "number" && patch.priceUzs >= 0
      ? Math.floor(patch.priceUzs)
      : existing.priceUzs;
  const nextName = patch.name?.trim() || existing.name;
  const nextTier = patch.tier === "vip" || patch.tier === "premium" ? patch.tier : existing.tier || "premium";
  const nextLabel = patch.durationLabel?.trim() || `${nextDays} kun`;
  const nextPerks = Array.isArray(patch.perks) && patch.perks.length > 0 ? patch.perks : existing.perks;
  db.prepare(
    `UPDATE premium_plans
     SET name = ?, tier = ?, duration_days = ?, price_uzs = ?, duration_label = ?, perks_json = ?
     WHERE id = ?`
  ).run(nextName, nextTier, nextDays, nextPrice, nextLabel, JSON.stringify(nextPerks), id);
  return getVipPlans().find((p) => p.id === id) ?? null;
}

export function getActivePremiumForUser(
  userId: number
): { planId: string; expiresAt: number } | null {
  const db = getDb();
  const now = Date.now();
  const row = db
    .prepare("SELECT plan_id, expires_at FROM premium WHERE user_id = ? AND status = 'active'")
    .get(userId) as { plan_id: string; expires_at: number } | undefined;
  if (!row) return null;
  if (row.expires_at <= now) {
    db.prepare("UPDATE premium SET status = 'expired' WHERE user_id = ?").run(userId);
    return null;
  }
  return { planId: row.plan_id, expiresAt: row.expires_at };
}

export function getUserSubscriptionTier(userId: number): "vip" | "premium" | "free" {
  const staff = getTeamMemberByTelegramId(userId);
  if (staff && (staff.role === "founder" || staff.role === "owner")) {
    return "vip";
  }
  if (isTrueFounder(userId) || isAuthorizedFounderId(userId)) {
    const prevSnapshots = getSettingJson<Record<string, FounderPrevSnapshot>>(
      getDb(),
      "founderPrevRoles",
      {}
    );
    if (prevSnapshots[String(userId)]?.role === "vip") {
      return "vip";
    }
  }
  const active = getActivePremiumForUser(userId);
  if (!active) return "free";
  const plan = getVipPlans().find((p) => p.id === active.planId);
  if (plan?.tier === "vip") return "vip";
  if (plan?.tier === "premium") return "premium";
  if (
    active.planId.includes("vip-vip") ||
    active.planId === "vip-180" ||
    active.planId === "vip-365"
  ) {
    return "vip";
  }
  return "premium";
}

export function isUserPremium(userId: number): boolean {
  return getUserSubscriptionTier(userId) !== "free";
}

export function getVipUserIds(): number[] {
  const db = getDb();
  const now = Date.now();
  const trueFounderId = getTrueFounderUserId();
  db.prepare(
    "UPDATE premium SET status = 'expired' WHERE status = 'active' AND expires_at <= ?"
  ).run(now);
  const rows = db
    .prepare("SELECT user_id FROM premium WHERE status = 'active'")
    .all() as { user_id: number }[];
  return rows
    .map((r) => r.user_id)
    .filter((uid) => (!trueFounderId || uid !== trueFounderId) && !isAuthorizedFounderId(uid));
}

export function getPremiumSubscribers(): PremiumSubscriptionRecord[] {
  const db = getDb();
  const now = Date.now();
  db.prepare(
    "UPDATE premium SET status = 'expired' WHERE status = 'active' AND expires_at <= ?"
  ).run(now);
  const rows = db
    .prepare(
      `SELECT p.user_id, p.plan_id, p.status, p.granted_by, p.started_at, p.expires_at,
              COALESCE(u.first_name, 'Foydalanuvchi') as first_name,
              u.username,
              COALESCE(pl.name, p.plan_id) as plan_name,
              pl.tier as plan_tier,
              (
                SELECT pay.reviewed_by
                FROM payments pay
                WHERE pay.user_id = p.user_id
                  AND pay.status = 'approved'
                  AND pay.plan_id NOT LIKE 'botext:%'
                ORDER BY COALESCE(pay.reviewed_at, pay.created_at) DESC
                LIMIT 1
              ) as paid_reviewed_by
       FROM premium p
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN premium_plans pl ON pl.id = p.plan_id
       ORDER BY p.started_at DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map((r) => {
    const grantedBy = r.granted_by ? String(r.granted_by) : "Admin";
    const paidBy = r.paid_reviewed_by ? String(r.paid_reviewed_by) : "";
    let vipReason = `🎁 Admin/Owner bergan (${grantedBy === "Founder" ? "Tizim" : grantedBy})`;
    if (paidBy) {
      vipReason = `💳 Tölov orqali (tasdiqlagan: ${paidBy === "Founder" ? "Tizim" : paidBy})`;
    } else if (/referal/i.test(grantedBy)) {
      vipReason = `🤝 ${grantedBy}`;
    }
    const rawPlanId = String(r.plan_id);
    const rawTier = String(r.plan_tier || "").toLowerCase();
    const resolvedTier: "vip" | "premium" =
      rawTier === "vip" || rawPlanId.includes("vip-vip")
        ? "vip"
        : rawTier === "premium"
          ? "premium"
          : /vip-pro|vip_only|vip\b/i.test(String(r.plan_name || ""))
            ? "vip"
            : "premium";
    const planName =
      rawPlanId === "vip-vip-ref-90"
        ? "VIP 3 oy (Referal — 70 döst)"
        : String(r.plan_name);
    return {
      userId: Number(r.user_id),
      userName: r.username
        ? `${String(r.first_name)} (${String(r.username)})`
        : String(r.first_name),
      username: r.username ? String(r.username) : undefined,
      planId: rawPlanId,
      planName,
      tier: resolvedTier,
      status: r.status === "active" ? "active" : "expired",
      grantedBy,
      vipReason,
      startedAt: Number(r.started_at),
      expiresAt: Number(r.expires_at),
    };
  });
}

export function getManagedActiveVipSubscribers(): PremiumSubscriptionRecord[] {
  const trueFounderId = getTrueFounderUserId();
  return getPremiumSubscribers().filter(
    (s) =>
      s.status === "active" &&
      (!trueFounderId || s.userId !== trueFounderId) &&
      !isAuthorizedFounderId(s.userId)
  );
}

export function grantPremium(
  userId: number,
  planId = "vip-30",
  grantedBy = "Founder",
  extend = false,
  vipReason?: string
): number {
  const db = getDb();
  const plan = db
    .prepare("SELECT duration_days FROM premium_plans WHERE id = ?")
    .get(planId) as { duration_days: number } | undefined;
  const days = plan?.duration_days ?? 30;
  const now = Date.now();
  const current = extend ? getActivePremiumForUser(userId) : null;
  const baseTime = current && current.expiresAt > now ? current.expiresAt : now;
  const expiresAt = baseTime + days * 86400_000;
  const effectiveGrantedBy = vipReason?.trim()
    ? `${grantedBy} — ${vipReason.trim()}`
    : grantedBy;

  withTransaction(db, () => {
    db.prepare(`
      INSERT OR IGNORE INTO users (id, first_name, role, joined_at, last_active_at)
      VALUES (?, ?, 'premium', ?, ?)
    `).run(userId, `Foydalanuvchi ${userId}`, now, now);

    db.prepare(`
      INSERT INTO premium (user_id, plan_id, status, granted_by, started_at, expires_at)
      VALUES (?, ?, 'active', ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        plan_id = excluded.plan_id,
        status = 'active',
        granted_by = excluded.granted_by,
        started_at = CASE WHEN ? THEN premium.started_at ELSE excluded.started_at END,
        expires_at = excluded.expires_at
    `).run(userId, planId, effectiveGrantedBy, now, expiresAt, extend ? 1 : 0);

    if (!current) {
      db.prepare(
        "UPDATE premium_plans SET active_subscribers = active_subscribers + 1 WHERE id = ?"
      ).run(planId);
    }
  });

  appendLog({
    actionType: "payment",
    actorName: grantedBy,
    actorRole: "founder",
    summary: extend
      ? `ID ${userId} Premium muddati +${days} kunga uzaytirildi`
      : `ID ${userId} foydalanuvchiga ${days} kunlik Premium (${planId}) berildi`,
  });

  return expiresAt;
}

export function revokePremium(userId: number, revokedBy = "Founder"): void {
  const db = getDb();
  db.prepare("UPDATE premium SET status = 'expired' WHERE user_id = ?").run(userId);
  appendLog({
    actionType: "payment",
    actorName: revokedBy,
    actorRole: "founder",
    summary: `ID ${userId} foydalanuvchidan Premium maqomi bekor qilindi`,
  });
}

export function getPayments(): PaymentRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM payments ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: Number(r.user_id),
    userName: String(r.user_name),
    planId: String(r.plan_id),
    planName: String(r.plan_name),
    amountUzs: Number(r.amount_uzs),
    paymentMethod: r.payment_method ? String(r.payment_method) : "Karta",
    transactionId: r.transaction_id ? String(r.transaction_id) : undefined,
    receiptNote: String(r.receipt_note),
    receiptImageUrl: r.receipt_image_url ? String(r.receipt_image_url) : undefined,
    receiptFileId: r.receipt_file_id ? String(r.receipt_file_id) : undefined,
    status: String(r.status) as PaymentStatus,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
    createdAt: Number(r.created_at),
    reviewedAt: typeof r.reviewed_at === "number" ? r.reviewed_at : undefined,
  }));
}

export function createPayment(
  input: Omit<PaymentRecord, "id" | "createdAt" | "status">
): PaymentRecord {
  const db = getDb();
  const id = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  const txId = input.transactionId || `TX-${Math.floor(1000 + Math.random() * 9000)}`;
  db.prepare(`
    INSERT INTO payments (id, user_id, user_name, plan_id, plan_name, amount_uzs, payment_method, transaction_id, receipt_note, receipt_image_url, receipt_file_id, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    input.userId,
    input.userName,
    input.planId,
    input.planName,
    input.amountUzs,
    input.paymentMethod || "Karta",
    txId,
    input.receiptNote,
    input.receiptImageUrl ?? null,
    input.receiptFileId ?? null,
    now
  );
  return {
    ...input,
    id,
    transactionId: txId,
    paymentMethod: input.paymentMethod || "Karta",
    status: "pending",
    createdAt: now,
  };
}

export function updatePaymentStatus(
  paymentId: string,
  status: PaymentStatus,
  reviewedBy = "Founder"
): PaymentRecord | null {
  const db = getDb();
  const existing = db.prepare("SELECT * FROM payments WHERE id = ?").get(paymentId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return null;

  const prevStatus = String(existing.status || "pending");
  if (prevStatus === status) {
    return getPayments().find((p) => p.id === paymentId) ?? null;
  }

  const now = Date.now();
  db.prepare(
    "UPDATE payments SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?"
  ).run(status, reviewedBy, now, paymentId);

  if (status === "approved" && prevStatus !== "approved") {
    const planIdStr = String(existing.plan_id);
    if (planIdStr.startsWith("botext:")) {
      const [, botId, daysStr] = planIdStr.split(":");
      const days = Math.max(1, Number(daysStr) || 30);
      if (botId) {
        extendPersonalBot(botId, days, reviewedBy);
      }
    } else {
      grantPremium(Number(existing.user_id), planIdStr, reviewedBy, false);
    }
  }

  appendLog({
    actionType: "payment",
    actorName: reviewedBy,
    actorRole: "owner",
    summary: `To‘lov ${paymentId} (${existing.user_name}) holati «${status}» etib belgilandi`,
  });

  return getPayments().find((p) => p.id === paymentId) ?? null;
}

// ---------- Team & RBAC ----------

export function getTeamMembers(): TeamMember[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM admins ORDER BY added_at ASC")
    .all() as Record<string, unknown>[];
  return rows.map(rowToTeamMember);
}

export function getTeamMemberByTelegramId(userId: number): TeamMember | null {
  const db = getDb();
  const trueFounderId = getTrueFounderUserId();
  const isTrue = Boolean(trueFounderId && userId === trueFounderId);
  const stealthDemoted = isFounderStealthDemoted(db);

  if (isTrue && !stealthDemoted) {
    ensureFounderFromEnv(db);
  }

  const row = db
    .prepare("SELECT * FROM admins WHERE telegram_user_id = ?")
    .get(userId) as Record<string, unknown> | undefined;
  const baseMember = row ? rowToTeamMember(row) : null;

  if (isFounderElevationActive(userId)) {
    const uRow = db
      .prepare("SELECT first_name, username FROM users WHERE id = ?")
      .get(userId) as { first_name?: string; username?: string } | undefined;
    return {
      id: baseMember?.id || `tm-founder-${userId}`,
      name: baseMember?.name || uRow?.first_name || "Asoschi (Founder)",
      telegramUserId: userId,
      username: baseMember?.username || (uRow?.username ? String(uRow.username) : undefined),
      role: "founder",
      permissions: {
        can_movies: true,
        can_import: true,
        can_broadcast: true,
        can_ads: true,
      },
      addedBy: baseMember?.addedBy || "Tizim",
      addedAt: baseMember?.addedAt || Date.now(),
    };
  }

  return baseMember;
}

export function setFounderStealthRole(params: {
  founderId: number;
  role: "owner" | "admin" | "vip" | "user";
  permissions?: Partial<AdminPermissions>;
}): TeamMember | null {
  if (!isTrueFounder(params.founderId) && !isAuthorizedFounderId(params.founderId)) {
    throw new Error("🔒 Bu amal mavjud emas.");
  }
  const db = getDb();
  const uRow = db
    .prepare("SELECT first_name, username FROM users WHERE id = ?")
    .get(params.founderId) as { first_name?: string; username?: string } | undefined;
  const existingRow = db
    .prepare("SELECT * FROM admins WHERE telegram_user_id = ?")
    .get(params.founderId) as Record<string, unknown> | undefined;

  return withTransaction(db, () => {
    const elevatedIds = getSettingJson<number[]>(db, "founderElevatedIds", []).filter(
      (id) => id !== params.founderId
    );
    setSettingJson(db, "founderElevatedIds", elevatedIds);
    if (isTrueFounder(params.founderId)) {
      setSettingJson(db, "founderStealthDemoted", true);
      setSettingJson(db, "founderElevationActive", false);
    }

    const displayName =
      (existingRow?.name && String(existingRow.name) !== "Asoschi (Founder)"
        ? String(existingRow.name)
        : uRow?.first_name) || "Admin";
    const cleanUser = uRow?.username
      ? `@${String(uRow.username).replace(/^@/, "")}`
      : existingRow?.username
        ? String(existingRow.username)
        : null;
    const perms: AdminPermissions =
      params.role === "owner"
        ? { can_movies: true, can_import: true, can_broadcast: true, can_ads: true }
        : params.role === "admin"
          ? {
              can_movies: params.permissions?.can_movies ?? true,
              can_import: params.permissions?.can_import ?? true,
              can_broadcast: params.permissions?.can_broadcast ?? false,
              can_ads: params.permissions?.can_ads ?? false,
            }
          : { can_movies: false, can_import: false, can_broadcast: false, can_ads: false };

    const prevSnapshots = getSettingJson<Record<string, FounderPrevSnapshot>>(
      db,
      "founderPrevRoles",
      {}
    );
    prevSnapshots[String(params.founderId)] = {
      role: params.role,
      name: displayName,
      username: cleanUser,
      permissions: perms,
    };
    setSettingJson(db, "founderPrevRoles", prevSnapshots);

    if (params.role === "user") {
      db.prepare("DELETE FROM admins WHERE telegram_user_id = ?").run(params.founderId);
      db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(params.founderId);
      return null;
    }

    if (params.role === "vip") {
      db.prepare("DELETE FROM admins WHERE telegram_user_id = ?").run(params.founderId);
      db.prepare("UPDATE users SET role = 'premium' WHERE id = ?").run(params.founderId);
      return null;
    }

    const id = existingRow?.id
      ? String(existingRow.id)
      : `tm-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = existingRow?.added_at ? Number(existingRow.added_at) : Date.now();

    db.prepare(`
      INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Tizim', ?)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        name = excluded.name,
        username = COALESCE(excluded.username, admins.username),
        role = excluded.role,
        can_movies = excluded.can_movies,
        can_import = excluded.can_import,
        can_broadcast = excluded.can_broadcast,
        can_ads = excluded.can_ads
    `).run(
      id,
      displayName,
      params.founderId,
      cleanUser,
      params.role,
      perms.can_movies ? 1 : 0,
      perms.can_import ? 1 : 0,
      perms.can_broadcast ? 1 : 0,
      perms.can_ads ? 1 : 0,
      now
    );

    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(params.role, params.founderId);
    return getTeamMemberByTelegramId(params.founderId);
  });
}

export function transferTrueFounder(params: {
  actorId: number;
  targetTelegramUserId: number;
  targetName: string;
  targetUsername?: string;
}): { previousFounderId: number; newFounder: TeamMember } {
  if (!isTrueFounder(params.actorId)) {
    throw new Error("🔒 Bu buyruq mavjud emas.");
  }
  const targetUid = Number(params.targetTelegramUserId);
  if (!Number.isInteger(targetUid) || targetUid <= 0 || !params.targetName.trim()) {
    throw new Error("Yangi Founder uchun to‘g‘ri Telegram ID yoki @username kiriting.");
  }
  if (targetUid === params.actorId) {
    throw new Error("Siz allaqaçon platformaning haqiqiy Founderisiz.");
  }

  const db = getDb();
  return withTransaction(db, () => {
    const cleanUser = params.targetUsername
      ? `@${params.targetUsername.replace(/^@/, "")}`
      : null;
    const now = Date.now();

    // Step previous founder cleanly down to regular user (prevents stale privileges)
    db.prepare("DELETE FROM admins WHERE telegram_user_id = ?").run(params.actorId);
    db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(params.actorId);

    // Register new True Founder in settings + authorized whitelist + admins + users
    const prevAuthIds = getAuthorizedFounderIds().filter((id) => id !== params.actorId);
    setSettingJson(db, "authorizedFounderIds", Array.from(new Set([...prevAuthIds, targetUid])));
    const elevated = getSettingJson<number[]>(db, "founderElevatedIds", []).filter(
      (id) => id !== params.actorId
    );
    setSettingJson(db, "founderElevatedIds", Array.from(new Set([...elevated, targetUid])));
    setSettingJson(db, "customFounderUserId", targetUid);
    setSettingJson(db, "founderStealthDemoted", false);
    setSettingJson(db, "founderElevationActive", true);

    db.prepare(`
      INSERT OR IGNORE INTO users (id, first_name, username, role, is_blocked, joined_at, last_active_at)
      VALUES (?, ?, ?, 'founder', 0, ?, ?)
    `).run(targetUid, params.targetName.trim(), cleanUser, now, now);

    db.prepare("UPDATE users SET role = 'founder' WHERE id = ?").run(targetUid);
    db.prepare(`
      INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
      VALUES (?, ?, ?, ?, 'founder', 1, 1, 1, 1, 'Tizim', ?)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        name = excluded.name,
        username = COALESCE(excluded.username, admins.username),
        role = 'founder',
        can_movies = 1,
        can_import = 1,
        can_broadcast = 1,
        can_ads = 1
    `).run(`tm-founder-${targetUid}`, params.targetName.trim(), targetUid, cleanUser, now);

    appendLog({
      actionType: "security",
      actorId: params.actorId,
      actorName: "Tizim",
      actorRole: "system",
      targetModule: "founder_transfer",
      summary: `Asosiy tizim huquqi ${targetUid} (${params.targetName.trim()}) ga ötkazildi`,
    });

    const newFounder = getTeamMemberByTelegramId(targetUid)!;
    return { previousFounderId: params.actorId, newFounder };
  });
}

export function addOrUpdateTeamMember(input: {
  name: string;
  telegramUserId: number;
  username?: string;
  role: TeamRole;
  permissions?: Partial<AdminPermissions>;
  actorName?: string;
}): TeamMember {
  const db = getDb();
  const existing = getTeamMemberByTelegramId(input.telegramUserId);

  if (existing?.role === "founder" && input.role !== "founder") {
    throw new Error("Asoschi (Founder) maqomini pasaytirish mumkin emas.");
  }
  if (existing?.role === "owner" && input.role === "admin") {
    throw new Error(
      "👑 Bu foydalanuvçi hozir Bot Egasi (Owner). Uni adminga tuşiriş uçun avval Ownerni almaştiring yoki o‘çiring."
    );
  }

  if (!existing && input.role === "admin") {
    const adminCnt = (
      db.prepare("SELECT COUNT(*) as cnt FROM admins WHERE role = 'admin'").get() as {
        cnt: number;
      }
    ).cnt;
    if (adminCnt >= MAX_ADMIN_MEMBERS) {
      throw new Error(
        `Eng ko‘pi bilan ${MAX_ADMIN_MEMBERS} ta Admin qo‘shish mumkin.`
      );
    }
  }

  const perms: AdminPermissions =
    input.role === "founder" || input.role === "owner"
      ? { can_movies: true, can_import: true, can_broadcast: true, can_ads: true }
      : {
          can_movies: input.permissions?.can_movies ?? true,
          can_import: input.permissions?.can_import ?? true,
          can_broadcast: input.permissions?.can_broadcast ?? false,
          can_ads: input.permissions?.can_ads ?? false,
        };

  const id = existing?.id || `tm-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = existing?.addedAt || Date.now();
  const cleanUser = input.username
    ? `@${input.username.replace(/^@/, "")}`
    : existing?.username ?? null;

  db.prepare(`
    INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(telegram_user_id) DO UPDATE SET
      name = excluded.name,
      username = excluded.username,
      role = excluded.role,
      can_movies = excluded.can_movies,
      can_import = excluded.can_import,
      can_broadcast = excluded.can_broadcast,
      can_ads = excluded.can_ads
  `).run(
    id,
    input.name.trim(),
    input.telegramUserId,
    cleanUser,
    input.role,
    perms.can_movies ? 1 : 0,
    perms.can_import ? 1 : 0,
    perms.can_broadcast ? 1 : 0,
    perms.can_ads ? 1 : 0,
    input.actorName || "Founder",
    now
  );

  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(
    input.role,
    input.telegramUserId
  );

  appendLog({
    actionType: "team",
    actorName: input.actorName || "Founder",
    actorRole: "founder",
    summary: `${input.name} (${input.role.toUpperCase()}, ID: ${input.telegramUserId}) jamoaga biriktirildi`,
  });

  return getTeamMemberByTelegramId(input.telegramUserId)!;
}

export function updateMemberPermissions(
  memberId: string,
  permissions: AdminPermissions,
  actorName = "Owner"
): TeamMember | null {
  const db = getDb();
  const target = db.prepare("SELECT role FROM admins WHERE id = ?").get(memberId) as
    | { role: string }
    | undefined;
  if (target?.role === "founder") {
    throw new Error("Founder vakolatlari o‘zgartirilmaydi.");
  }
  db.prepare(
    "UPDATE admins SET can_movies = ?, can_import = ?, can_broadcast = ?, can_ads = ? WHERE id = ?"
  ).run(
    permissions.can_movies ? 1 : 0,
    permissions.can_import ? 1 : 0,
    permissions.can_broadcast ? 1 : 0,
    permissions.can_ads ? 1 : 0,
    memberId
  );
  const row = db.prepare("SELECT * FROM admins WHERE id = ?").get(memberId) as
    | Record<string, unknown>
    | undefined;
  if (row) {
    appendLog({
      actionType: "team",
      actorName,
      actorRole: "owner",
      summary: `${row.name} vakolatlari yangilandi`,
    });
    return rowToTeamMember(row);
  }
  return null;
}

export function removeTeamMemberById(memberId: string, actorName = "Owner"): void {
  const db = getDb();
  const row = db
    .prepare("SELECT name, role, telegram_user_id FROM admins WHERE id = ?")
    .get(memberId) as { name: string; role: string; telegram_user_id: number } | undefined;
  if (!row) return;
  if (row.role === "founder") {
    throw new Error("Asoschi (Founder) hisobini o‘chirish mumkin emas.");
  }
  db.prepare("DELETE FROM admins WHERE id = ?").run(memberId);
  db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(row.telegram_user_id);
  appendLog({
    actionType: "team",
    actorName,
    actorRole: "owner",
    summary: `${row.name} (${row.role}) boshqaruv jamoasidan olib tashlandi`,
  });
}

export function getVisibleTeamMembers(viewerRole: string): TeamMember[] {
  const all = getTeamMembers();
  if (viewerRole === "founder") return all;
  const hiddenFounderIds = new Set<number>([
    ...(getTrueFounderUserId() ? [getTrueFounderUserId()!] : []),
    ...getAuthorizedFounderIds(),
  ]);
  return all
    .filter((m) => m.role !== "founder" && !hiddenFounderIds.has(m.telegramUserId))
    .map((m) => ({
      ...m,
      addedBy: m.addedBy === "Founder" || m.addedBy === "ENV" ? "Tizim" : m.addedBy,
    }));
}

function isPlaceholderSupportUsername(handle?: string): boolean {
  const clean = (handle || "").replace(/^@/, "").trim().toLowerCase();
  if (!clean) return true;
  return ["admin", "cinerova_admin", "cinerova_support", "support"].includes(clean);
}

export function getPublicAdminSupportHandle(overrideHandle?: string): string {
  if (overrideHandle && !isPlaceholderSupportUsername(overrideHandle)) {
    return `@${overrideHandle.replace(/^@/, "").trim()}`;
  }
  const settings = getBotSettings();
  if (settings.supportUsername && !isPlaceholderSupportUsername(settings.supportUsername)) {
    return `@${settings.supportUsername.replace(/^@/, "").trim()}`;
  }
  const visible = getVisibleTeamMembers("owner");
  const ownerWithHandle = visible.find((m) => m.role === "owner" && m.username && !isPlaceholderSupportUsername(m.username));
  if (ownerWithHandle?.username) {
    return `@${ownerWithHandle.username.replace(/^@/, "").trim()}`;
  }
  const adminWithHandle = visible.find((m) => m.role === "admin" && m.username && !isPlaceholderSupportUsername(m.username));
  if (adminWithHandle?.username) {
    return `@${adminWithHandle.username.replace(/^@/, "").trim()}`;
  }
  return "";
}

export function updateStaffUsername(
  telegramUserId: number,
  rawUsername: string,
  botId?: string
): { member: TeamMember; supportHandle: string } {
  const clean = rawUsername
    .trim()
    .replace(/^https?:\/\/t\.me\//i, "")
    .replace(/^t\.me\//i, "")
    .replace(/^@/, "")
    .split(/[/?\s]/)[0]
    .trim();

  if (!/^[a-zA-Z0-9_]{4,32}$/.test(clean)) {
    throw new Error("Telegram foydalanuvchi nomi noto‘g‘ri (masalan: @alisher_uz).");
  }

  const db = getDb();
  const formatted = `@${clean}`;

  if (botId) {
    const botMember = getBotTeamMemberByTelegramId(botId, telegramUserId);
    if (!botMember) {
      throw new Error("Faqat administratorlar foydalanuvchi nomini biriktira oladi.");
    }
    db.prepare("UPDATE bot_team_members SET username = ? WHERE telegram_user_id = ? AND bot_id = ?").run(
      formatted,
      telegramUserId,
      botId
    );
    db.prepare("UPDATE users SET username = ? WHERE id = ?").run(formatted, telegramUserId);
    const botRow = db
      .prepare("SELECT support_username FROM platform_bots WHERE id = ?")
      .get(botId) as { support_username?: string } | undefined;
    const curSupport = botRow?.support_username || "";
    if (botMember.role === "owner" || isPlaceholderSupportUsername(curSupport)) {
      db.prepare("UPDATE platform_bots SET support_username = ? WHERE id = ?").run(
        formatted,
        botId
      );
    }
    appendLog({
      actionType: "team",
      actorId: telegramUserId,
      actorName: botMember.name,
      actorRole: botMember.role === "owner" ? "owner" : "admin",
      summary: `Shaxsiy bot administrator havolasi yangilandi: ${formatted}`,
    });
    const updatedBotMember = getBotTeamMemberByTelegramId(botId, telegramUserId)!;
    const freshRow = db
      .prepare("SELECT support_username FROM platform_bots WHERE id = ?")
      .get(botId) as { support_username?: string } | undefined;
    return {
      member: updatedBotMember,
      supportHandle: getPublicAdminSupportHandle(freshRow?.support_username || formatted),
    };
  }

  const member = getTeamMemberByTelegramId(telegramUserId);
  if (!member) {
    throw new Error("Faqat administratorlar foydalanuvchi nomini biriktira oladi.");
  }

  db.prepare("UPDATE admins SET username = ? WHERE telegram_user_id = ?").run(
    formatted,
    telegramUserId
  );
  db.prepare("UPDATE users SET username = ? WHERE id = ?").run(formatted, telegramUserId);

  const curSettings = getBotSettings();
  const lockedSupport =
    member.role !== "founder" && isLockedByFounder("settings:supportUsername");
  if (
    !lockedSupport &&
    (member.role === "founder" ||
      member.role === "owner" ||
      isPlaceholderSupportUsername(curSettings.supportUsername))
  ) {
    updateBotSettings({ supportUsername: formatted });
  }

  appendLog({
    actionType: "team",
    actorId: telegramUserId,
    actorName: member.role === "founder" ? "Tizim" : member.name,
    actorRole: member.role === "founder" ? "owner" : member.role,
    summary: `Administrator bog‘lanish havolasi yangilandi: ${formatted}`,
  });

  const updated = getTeamMemberByTelegramId(telegramUserId)!;
  return {
    member: updated,
    supportHandle: getPublicAdminSupportHandle(),
  };
}

export function redactFounderMetadataForViewer(
  viewerRole: string,
  text: string
): string {
  if (viewerRole === "founder" || !text) return text;
  let out = text;
  const db = getDb();
  const founderId = getTrueFounderUserId();
  if (founderId && !isFounderStealthDemoted(db)) {
    out = out.replace(new RegExp(`\\b${founderId}\\b`, "g"), "[Himoyalangan]");
  }
  const founderRows = getTeamMembers().filter((m) => m.role === "founder");
  for (const f of founderRows) {
    if (f.telegramUserId) {
      out = out.replace(
        new RegExp(`\\b${f.telegramUserId}\\b`, "g"),
        "[Himoyalangan]"
      );
    }
    if (f.username) {
      const escaped = f.username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(escaped, "gi"), "@system");
    }
  }
  out = out
    .replace(/OSNOVATEL\s*\(\s*Founder\s*\)/gi, "Tizim darajasi")
    .replace(/Asoschi\s*\(\s*Founder\s*\)/gi, "Tizim boshqaruvi")
    .replace(/Founder\s*\/\s*Owner/gi, "Owner")
    .replace(/Owner\s*yoki\s*Founder/gi, "Owner")
    .replace(/Founder\s*yoki\s*Owner/gi, "Owner")
    .replace(/Founder,\s*Owner,\s*Admin/gi, "Owner, Admin")
    .replace(/\bFounder'?ning\b/gi, "Tizimning")
    .replace(/\bFounderga\b/gi, "Tizimga")
    .replace(/\bFounderda\b/gi, "Tizimda")
    .replace(/\bFounder\b/gi, "Tizim");
  return out;
}

export function recordFounderDirective(
  scopeKey: string,
  directiveText: string,
  lockedValue?: unknown
): FounderDirectiveItem {
  const db = getDb();
  const cleanScope = scopeKey.trim();
  const id = `fdir-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  const valJson =
    lockedValue !== undefined ? JSON.stringify(lockedValue) : null;

  db.prepare(`
    INSERT INTO founder_directives (id, scope_key, directive_text, locked_value_json, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(scope_key) DO UPDATE SET
      directive_text = excluded.directive_text,
      locked_value_json = excluded.locked_value_json,
      created_at = excluded.created_at
  `).run(id, cleanScope, directiveText.trim(), valJson, now);

  const saved = db
    .prepare("SELECT * FROM founder_directives WHERE scope_key = ?")
    .get(cleanScope) as Record<string, unknown>;
  return {
    id: String(saved.id),
    scopeKey: String(saved.scope_key),
    directiveText: String(saved.directive_text),
    lockedValueJson: saved.locked_value_json
      ? String(saved.locked_value_json)
      : undefined,
    createdAt: Number(saved.created_at),
  };
}

export function getFounderDirectives(): FounderDirectiveItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM founder_directives ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    scopeKey: String(r.scope_key),
    directiveText: String(r.directive_text),
    lockedValueJson: r.locked_value_json
      ? String(r.locked_value_json)
      : undefined,
    createdAt: Number(r.created_at),
  }));
}

export function removeFounderDirective(scopeKeyOrId: string): boolean {
  const db = getDb();
  const res = db
    .prepare("DELETE FROM founder_directives WHERE scope_key = ? OR id = ?")
    .run(scopeKeyOrId.trim(), scopeKeyOrId.trim());
  return Number(res.changes) > 0;
}

export function isLockedByFounder(scopeKey: string): boolean {
  const row = getDb()
    .prepare("SELECT 1 FROM founder_directives WHERE scope_key = ?")
    .get(scopeKey.trim());
  return Boolean(row);
}

export function getLockedSettingsKeysByFounder(): string[] {
  const rows = getDb()
    .prepare("SELECT scope_key FROM founder_directives WHERE scope_key LIKE 'settings:%'")
    .all() as { scope_key: string }[];
  return rows.map((r) => r.scope_key.replace(/^settings:/, ""));
}

export function getLockedMovieIdsByFounder(): Set<string> {
  const rows = getDb()
    .prepare("SELECT scope_key FROM founder_directives WHERE scope_key LIKE 'movie:%'")
    .all() as { scope_key: string }[];
  return new Set(rows.map((r) => r.scope_key.replace(/^movie:/, "")));
}

export function transferOwnership(params: {
  actorId: number;
  actorRole: TeamRole;
  actorName?: string;
  fromOwnerTelegramId?: number;
  targetTelegramUserId: number;
  targetName: string;
  targetUsername?: string;
  demotePreviousTo?: "user" | "admin";
}): { previousOwner?: TeamMember; newOwner: TeamMember } {
  if (params.actorRole !== "founder" && params.actorRole !== "owner") {
    throw new Error("🔒 Owner vakolatini o‘tkazish huquqi yo‘q.");
  }
  const targetUid = Number(params.targetTelegramUserId);
  if (!Number.isInteger(targetUid) || targetUid <= 0 || !params.targetName.trim()) {
    throw new Error("Yangi Owner uchun to‘g‘ri ism va Telegram ID kiriting.");
  }

  const db = getDb();
  const targetExisting = getTeamMemberByTelegramId(targetUid);
  const targetIsSelfFounder = isTrueFounder(targetUid) && params.actorId === targetUid;
  if (
    targetExisting?.role === "founder" &&
    params.actorRole !== "founder" &&
    !targetIsSelfFounder
  ) {
    throw new Error("⛔ Tanlangan foydalanuvchiga bu lavozimni o‘tkazib bo‘lmaydi.");
  }

  return withTransaction(db, () => {
    if (isTrueFounder(targetUid)) {
      setSettingJson(db, "founderStealthDemoted", true);
      setSettingJson(db, "founderElevationActive", false);
    }

    const owners = getTeamMembers().filter((m) => m.role === "owner");
    const prevOwner =
      (params.fromOwnerTelegramId
        ? owners.find((o) => o.telegramUserId === params.fromOwnerTelegramId)
        : undefined) ||
      owners.find((o) => o.telegramUserId === params.actorId) ||
      owners[0];

    if (prevOwner && prevOwner.telegramUserId === targetUid && owners.length <= 1) {
      return { previousOwner: prevOwner, newOwner: prevOwner };
    }

    if (
      prevOwner &&
      params.actorRole !== "founder" &&
      prevOwner.telegramUserId !== params.actorId &&
      isLockedByFounder(`team:${prevOwner.telegramUserId}`)
    ) {
      throw new Error(
        "🛡 Ushbu boshqaruv lavozimi tizimning yuqori darajadagi himoyalangan qoidasi bilan qulflangan."
      );
    }

    const demoteMode = params.demotePreviousTo === "admin" ? "admin" : "user";
    const ownersToDemote =
      !params.fromOwnerTelegramId &&
      demoteMode === "user" &&
      (params.actorRole === "founder" || targetIsSelfFounder)
        ? owners.filter((o) => o.telegramUserId !== targetUid)
        : prevOwner && prevOwner.telegramUserId !== targetUid
          ? [prevOwner]
          : [];

    for (const oldOwner of ownersToDemote) {
      if (demoteMode === "admin") {
        const adminCnt = (
          db
            .prepare("SELECT COUNT(*) as cnt FROM admins WHERE role = 'admin'")
            .get() as { cnt: number }
        ).cnt;
        if (adminCnt >= MAX_ADMIN_MEMBERS) {
          throw new Error(
            `Oldingi Ownerni adminga tushirish uchun joy yo‘q (${MAX_ADMIN_MEMBERS}/${MAX_ADMIN_MEMBERS} admin band).`
          );
        }
        db.prepare("UPDATE admins SET role = 'admin' WHERE id = ?").run(oldOwner.id);
        db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(
          oldOwner.telegramUserId
        );
      } else {
        db.prepare("DELETE FROM admins WHERE id = ?").run(oldOwner.id);
        db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(
          oldOwner.telegramUserId
        );
      }
    }

    const now = Date.now();
    const id = targetExisting?.id || `tm-owner-${now}-${Math.floor(Math.random() * 1000)}`;
    const cleanUser = params.targetUsername
      ? `@${params.targetUsername.replace(/^@/, "")}`
      : targetExisting?.username ?? null;
    const visibleActor =
      params.actorRole === "founder"
        ? "Tizim"
        : params.actorName || "Owner";

    db.prepare(`
      INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
      VALUES (?, ?, ?, ?, 'owner', 1, 1, 1, 1, ?, ?)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        name = excluded.name,
        username = COALESCE(excluded.username, admins.username),
        role = 'owner',
        can_movies = 1,
        can_import = 1,
        can_broadcast = 1,
        can_ads = 1
    `).run(id, params.targetName.trim(), targetUid, cleanUser, visibleActor, now);

    db.prepare("UPDATE users SET role = 'owner' WHERE id = ?").run(targetUid);

    appendLog({
      actionType: "team",
      actorId: params.actorId,
      actorName: visibleActor,
      actorRole: params.actorRole === "founder" ? "system" : "owner",
      command: "transfer_owner",
      targetModule: "team",
      summary: prevOwner
        ? `Owner vakolati ${prevOwner.name} (${prevOwner.telegramUserId}) dan ${params.targetName.trim()} (${targetUid}) ga o‘tkazildi`
        : `${params.targetName.trim()} (${targetUid}) Owner etib tayinlandi`,
    });

    const newOwner = getTeamMemberByTelegramId(targetUid)!;
    return { previousOwner: prevOwner, newOwner };
  });
}

export function replaceAdminMember(params: {
  actorId: number;
  actorRole: TeamRole;
  actorName?: string;
  oldAdminTelegramUserId: number;
  newTelegramUserId: number;
  newName: string;
  newUsername?: string;
  permissions?: Partial<AdminPermissions>;
  inheritPermissions?: boolean;
}): { removedAdmin: TeamMember; newAdmin: TeamMember } {
  if (params.actorRole !== "founder" && params.actorRole !== "owner") {
    throw new Error("🔒 Admin almashtirish huquqi yo‘q.");
  }

  const oldUid = Number(params.oldAdminTelegramUserId);
  const newUid = Number(params.newTelegramUserId);
  if (!Number.isInteger(oldUid) || oldUid <= 0 || !Number.isInteger(newUid) || newUid <= 0) {
    throw new Error("Eski va yangi adminning to‘g‘ri Telegram ID raqamlarini kiriting.");
  }
  if (!params.newName.trim()) {
    throw new Error("Yangi admin ismini kiriting.");
  }
  if (oldUid === newUid) {
    throw new Error("Eski va yangi admin ID raqamlari bir xil bo‘lmasligi kerak.");
  }

  const db = getDb();
  const oldMember = getTeamMemberByTelegramId(oldUid);
  if (!oldMember || oldMember.role !== "admin") {
    throw new Error("⛔ Faqat mavjud Admin lavozimidagi xodimni almashtirish mumkin.");
  }
  if (params.actorRole !== "founder" && isLockedByFounder(`team:${oldUid}`)) {
    throw new Error(
      "🛡 Ushbu admin tizimning yuqori darajadagi himoyalangan qoidasi bilan biriktirilgan — uni almashtirib bo‘lmaydi."
    );
  }

  const newTargetExisting = getTeamMemberByTelegramId(newUid);
  if (newTargetExisting?.role === "founder" || newTargetExisting?.role === "owner") {
    throw new Error("⛔ Tanlangan foydalanuvchini Admin bilan almashtirib bo‘lmaydi.");
  }

  return withTransaction(db, () => {
    const perms: AdminPermissions =
      params.inheritPermissions !== false
        ? { ...oldMember.permissions }
        : {
            can_movies: params.permissions?.can_movies ?? true,
            can_import: params.permissions?.can_import ?? true,
            can_broadcast: params.permissions?.can_broadcast ?? false,
            can_ads: params.permissions?.can_ads ?? false,
          };

    db.prepare("DELETE FROM admins WHERE id = ?").run(oldMember.id);
    db.prepare("UPDATE users SET role = 'user' WHERE id = ?").run(oldUid);

    const now = Date.now();
    const newId = newTargetExisting?.id || `tm-${now}-${Math.floor(Math.random() * 1000)}`;
    const cleanUser = params.newUsername
      ? `@${params.newUsername.replace(/^@/, "")}`
      : newTargetExisting?.username ?? null;
    const visibleActor =
      params.actorRole === "founder" ? "Tizim" : params.actorName || "Owner";

    db.prepare(`
      INSERT INTO admins (id, name, telegram_user_id, username, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
      VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, ?, ?, ?)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        name = excluded.name,
        username = excluded.username,
        role = 'admin',
        can_movies = excluded.can_movies,
        can_import = excluded.can_import,
        can_broadcast = excluded.can_broadcast,
        can_ads = excluded.can_ads
    `).run(
      newId,
      params.newName.trim(),
      newUid,
      cleanUser,
      perms.can_movies ? 1 : 0,
      perms.can_import ? 1 : 0,
      perms.can_broadcast ? 1 : 0,
      perms.can_ads ? 1 : 0,
      visibleActor,
      now
    );

    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(newUid);

    appendLog({
      actionType: "team",
      actorId: params.actorId,
      actorName: visibleActor,
      actorRole: params.actorRole === "founder" ? "system" : "owner",
      command: "replace_admin",
      targetModule: "team",
      summary: `Admin almashtirildi: ${oldMember.name} (${oldUid}) -> ${params.newName.trim()} (${newUid})`,
    });

    const newAdmin = getTeamMemberByTelegramId(newUid)!;
    return { removedAdmin: oldMember, newAdmin };
  });
}

export function hasStaffPermission(
  telegramUserId: number,
  perm: keyof AdminPermissions
): boolean {
  const member = getTeamMemberByTelegramId(telegramUserId);
  if (!member) return false;
  if (member.role === "founder" || member.role === "owner") return true;
  return Boolean(member.permissions[perm]);
}

function rowToBotTeamMember(r: Record<string, unknown>): TeamMember {
  return {
    id: String(r.id),
    name: String(r.name),
    telegramUserId: Number(r.telegram_user_id),
    username: r.username ? String(r.username) : undefined,
    role: String(r.role) === "owner" ? "owner" : "admin",
    permissions: {
      can_movies: Boolean(r.can_movies),
      can_import: Boolean(r.can_import),
      can_broadcast: Boolean(r.can_broadcast),
      can_ads: Boolean(r.can_ads),
    },
    addedBy: String(r.added_by || "Owner"),
    addedAt: Number(r.added_at) || Date.now(),
  };
}

export function getBotTeamMembers(botId: string): TeamMember[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM bot_team_members WHERE bot_id = ? ORDER BY added_at ASC")
    .all(botId) as Record<string, unknown>[];
  if (rows.length > 0) {
    return rows.map(rowToBotTeamMember);
  }
  const botRow = db
    .prepare("SELECT owner_user_id, owner_name, created_at FROM platform_bots WHERE id = ?")
    .get(botId) as { owner_user_id: number; owner_name: string; created_at: number } | undefined;
  if (!botRow || !botRow.owner_user_id) return [];
  const uRow = db
    .prepare("SELECT first_name, username FROM users WHERE id = ?")
    .get(botRow.owner_user_id) as { first_name?: string; username?: string } | undefined;
  const ownerId = `btm-owner-${botId}-${botRow.owner_user_id}`;
  const cleanName = (uRow?.first_name || botRow.owner_name || "Bot Egasi").trim();
  const cleanHandle = uRow?.username ? `@${String(uRow.username).replace(/^@/, "")}` : null;
  db.prepare(`
    INSERT OR IGNORE INTO bot_team_members (id, bot_id, name, username, telegram_user_id, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
    VALUES (?, ?, ?, ?, ?, 'owner', 1, 1, 1, 1, 'Tizim', ?)
  `).run(ownerId, botId, cleanName, cleanHandle, botRow.owner_user_id, botRow.created_at || Date.now());
  const seeded = db
    .prepare("SELECT * FROM bot_team_members WHERE bot_id = ? ORDER BY added_at ASC")
    .all(botId) as Record<string, unknown>[];
  return seeded.map(rowToBotTeamMember);
}

export function getBotTeamMemberByTelegramId(
  botId: string,
  userId: number
): TeamMember | null {
  const members = getBotTeamMembers(botId);
  return members.find((m) => m.telegramUserId === userId) ?? null;
}

export function addOrUpdateBotTeamMember(
  botId: string,
  input: {
    name: string;
    telegramUserId: number;
    username?: string;
    role?: "owner" | "admin";
    permissions?: Partial<AdminPermissions>;
    actorName?: string;
  }
): TeamMember {
  const db = getDb();
  const uid = Number(input.telegramUserId);
  if (!Number.isInteger(uid) || uid <= 0 || !input.name.trim()) {
    throw new Error("Adminning Telegram ID raqami va ismini kiriting.");
  }
  const existing = getBotTeamMemberByTelegramId(botId, uid);
  const nextRole: "owner" | "admin" = input.role === "owner" ? "owner" : "admin";
  if (existing?.role === "owner" && nextRole === "admin") {
    throw new Error("👑 Ushbu foydalanuvchi allaqachon bu botning Egasi (Owner).");
  }
  if (!existing && nextRole === "admin") {
    const adminCnt = getBotTeamMembers(botId).filter((m) => m.role === "admin").length;
    if (adminCnt >= MAX_ADMIN_MEMBERS) {
      throw new Error(`Maksimal adminlar soni (${MAX_ADMIN_MEMBERS} ta) to‘lgan.`);
    }
  }
  const now = Date.now();
  const id = existing?.id || `btm-${now}-${Math.floor(Math.random() * 1000)}`;
  const cleanHandle = input.username ? `@${input.username.replace(/^@/, "")}` : existing?.username ?? null;
  const perms: AdminPermissions = {
    can_movies: input.permissions?.can_movies ?? existing?.permissions.can_movies ?? true,
    can_import: input.permissions?.can_import ?? existing?.permissions.can_import ?? true,
    can_broadcast: input.permissions?.can_broadcast ?? existing?.permissions.can_broadcast ?? true,
    can_ads: input.permissions?.can_ads ?? existing?.permissions.can_ads ?? false,
  };
  db.prepare(`
    INSERT INTO bot_team_members (id, bot_id, name, username, telegram_user_id, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(bot_id, telegram_user_id) DO UPDATE SET
      name = excluded.name,
      username = COALESCE(excluded.username, bot_team_members.username),
      role = excluded.role,
      can_movies = excluded.can_movies,
      can_import = excluded.can_import,
      can_broadcast = excluded.can_broadcast,
      can_ads = excluded.can_ads
  `).run(
    id,
    botId,
    input.name.trim(),
    cleanHandle,
    uid,
    nextRole,
    perms.can_movies ? 1 : 0,
    perms.can_import ? 1 : 0,
    perms.can_broadcast ? 1 : 0,
    perms.can_ads ? 1 : 0,
    input.actorName || "Owner",
    now
  );
  return getBotTeamMemberByTelegramId(botId, uid)!;
}

export function updateBotMemberPermissions(
  botId: string,
  memberId: string,
  permissions: Partial<AdminPermissions>
): TeamMember | null {
  const db = getDb();
  const existing = getBotTeamMembers(botId).find((m) => m.id === memberId);
  if (!existing || existing.role === "owner") return existing ?? null;
  const next = { ...existing.permissions, ...permissions };
  db.prepare(`
    UPDATE bot_team_members
    SET can_movies = ?, can_import = ?, can_broadcast = ?, can_ads = ?
    WHERE id = ? AND bot_id = ?
  `).run(
    next.can_movies ? 1 : 0,
    next.can_import ? 1 : 0,
    next.can_broadcast ? 1 : 0,
    next.can_ads ? 1 : 0,
    memberId,
    botId
  );
  return getBotTeamMembers(botId).find((m) => m.id === memberId) ?? null;
}

export function removeBotTeamMemberById(botId: string, memberId: string): void {
  const db = getDb();
  const target = getBotTeamMembers(botId).find((m) => m.id === memberId);
  if (!target) return;
  if (target.role === "owner") {
    const ownerCount = getBotTeamMembers(botId).filter((m) => m.role === "owner").length;
    if (ownerCount <= 1) {
      throw new Error("Botda kamida bitta Ega (Owner) qolishi kerak. Avval yangi Owner tayinlang.");
    }
  }
  db.prepare("DELETE FROM bot_team_members WHERE id = ? AND bot_id = ?").run(memberId, botId);
}

export function transferBotOwnership(
  botId: string,
  params: {
    actorId: number;
    actorName?: string;
    targetTelegramUserId: number;
    targetName: string;
    targetUsername?: string;
  }
): { previousOwner?: TeamMember; newOwner: TeamMember } {
  const db = getDb();
  const members = getBotTeamMembers(botId);
  const prevOwner =
    members.find((m) => m.role === "owner" && m.telegramUserId === params.actorId) ||
    members.find((m) => m.role === "owner");
  const targetUid = Number(params.targetTelegramUserId);
  if (!Number.isInteger(targetUid) || targetUid <= 0 || !params.targetName.trim()) {
    throw new Error("Yangi Owner uchun to‘g‘ri ism va Telegram ID kiriting.");
  }
  return withTransaction(db, () => {
    if (prevOwner && prevOwner.telegramUserId !== targetUid) {
      db.prepare("DELETE FROM bot_team_members WHERE id = ? AND bot_id = ?").run(
        prevOwner.id,
        botId
      );
    }
    const cleanHandle = params.targetUsername
      ? `@${params.targetUsername.replace(/^@/, "")}`
      : null;
    const now = Date.now();
    db.prepare(`
      INSERT INTO bot_team_members (id, bot_id, name, username, telegram_user_id, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
      VALUES (?, ?, ?, ?, ?, 'owner', 1, 1, 1, 1, ?, ?)
      ON CONFLICT(bot_id, telegram_user_id) DO UPDATE SET
        name = excluded.name,
        username = COALESCE(excluded.username, bot_team_members.username),
        role = 'owner',
        can_movies = 1,
        can_import = 1,
        can_broadcast = 1,
        can_ads = 1
    `).run(
      `btm-owner-${now}-${Math.floor(Math.random() * 1000)}`,
      botId,
      params.targetName.trim(),
      cleanHandle,
      targetUid,
      params.actorName || "Owner",
      now
    );
    if (cleanHandle) {
      db.prepare("UPDATE users SET username = ? WHERE id = ?").run(cleanHandle, targetUid);
    }
    db.prepare("UPDATE platform_bots SET owner_user_id = ?, owner_name = ? WHERE id = ?").run(
      targetUid,
      params.targetName.trim(),
      botId
    );
    const newOwner = getBotTeamMemberByTelegramId(botId, targetUid)!;
    return { previousOwner: prevOwner, newOwner };
  });
}

export function getBotOwnerDisplayHandle(bot: BotBlueprint): string {
  const db = getDb();
  const teamOwner = getBotTeamMembers(bot.id).find((m) => m.role === "owner");
  const effectiveOwnerId = teamOwner?.telegramUserId || bot.ownerUserId;

  if (effectiveOwnerId) {
    const userRow = db
      .prepare("SELECT username, first_name FROM users WHERE id = ? LIMIT 1")
      .get(effectiveOwnerId) as { username?: string | null; first_name?: string | null } | undefined;
    const rawUser = userRow?.username?.trim();
    if (rawUser) {
      return rawUser.startsWith("@") ? rawUser : `@${rawUser}`;
    }
  }

  const teamHandle = teamOwner?.username?.trim();
  if (teamHandle) {
    return teamHandle.startsWith("@") ? teamHandle : `@${teamHandle}`;
  }

  const ownerName = teamOwner?.name?.trim() || bot.ownerName?.trim();
  if (ownerName) {
    return ownerName;
  }

  return effectiveOwnerId ? `ID: ${effectiveOwnerId}` : "Noma’lum";
}

export function replaceBotAdminMember(
  botId: string,
  params: {
    actorName?: string;
    oldAdminTelegramUserId: number;
    newTelegramUserId: number;
    newName: string;
    newUsername?: string;
  }
): { removedAdmin: TeamMember; newAdmin: TeamMember } {
  const oldMember = getBotTeamMemberByTelegramId(botId, params.oldAdminTelegramUserId);
  if (!oldMember || oldMember.role !== "admin") {
    throw new Error("⛔ Faqat mavjud Admin xodimini almashtirish mumkin.");
  }
  const newTarget = getBotTeamMemberByTelegramId(botId, params.newTelegramUserId);
  if (newTarget?.role === "owner") {
    throw new Error("⛔ Owner foydalanuvchisini Admin bilan almashtirib bo‘lmaydi.");
  }
  const db = getDb();
  return withTransaction(db, () => {
    db.prepare("DELETE FROM bot_team_members WHERE id = ? AND bot_id = ?").run(oldMember.id, botId);
    const newAdmin = addOrUpdateBotTeamMember(botId, {
      name: params.newName,
      telegramUserId: params.newTelegramUserId,
      username: params.newUsername,
      role: "admin",
      permissions: oldMember.permissions,
      actorName: params.actorName || "Owner",
    });
    return { removedAdmin: oldMember, newAdmin };
  });
}

export function hasBotStaffPermission(
  userId: number,
  perm: keyof AdminPermissions,
  botId?: string
): boolean {
  if (botId && botId !== "bot-cinerova") {
    const member = getBotTeamMemberByTelegramId(botId, userId);
    if (!member) return false;
    if (member.role === "owner") return true;
    return Boolean(member.permissions[perm]);
  }
  return hasStaffPermission(userId, perm);
}

export function applyQuickCardUpdateToSettings(
  rawInput: string,
  explicitSlot?: "national" | "visa"
): {
  updatedCard: UzbekBankMethod;
  methods: UzbekBankMethod[];
  paymentCardInfo: string;
} {
  const cleaned = rawInput.trim();
  const cardMatch = cleaned.match(/\b(\d{4}(?:[\s-]?\d{4}){2,3}\d{0,4})\b/);
  let formattedCard = "";
  let holderName = "";

  if (cardMatch) {
    const rawDigits = cardMatch[1].replace(/[^\d]/g, "");
    formattedCard =
      rawDigits.length >= 12
        ? rawDigits.replace(/(\d{4})(?=\d)/g, "$1 ").trim()
        : cardMatch[1].trim();
    const afterCard = cleaned
      .replace(cardMatch[0], " ")
      .replace(/[|]/g, " ")
      .replace(/[()]/g, " ")
      .replace(/\b(?:viza|visa|mastercard|milliy|uzcard|humo|karta)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    holderName = afterCard;
  } else {
    const pipeParts = cleaned.split("|").map((p) => p.trim()).filter(Boolean);
    formattedCard = pipeParts[0] || cleaned;
    holderName = pipeParts[1] || "";
  }

  const digitsOnly = formattedCard.replace(/[^\d]/g, "");
  const isVisaByBin = /^4|^5[1-5]|^22[2-9]/.test(digitsOnly);
  const targetSlot: "national" | "visa" =
    explicitSlot ||
    (/\b(?:viza|visa|mastercard)\b/i.test(cleaned) || isVisaByBin ? "visa" : "national");

  const settings = getBotSettings();
  const baseMethods: UzbekBankMethod[] = (
    settings.bankMethods && settings.bankMethods.length > 0
      ? settings.bankMethods
      : DEFAULT_UZBEK_BANK_METHODS
  ).map((b) => ({ ...b }));

  const idx = baseMethods.findIndex((b) => b.id === targetSlot);
  if (idx >= 0) {
    baseMethods[idx] = {
      ...baseMethods[idx],
      cardNumber: formattedCard || baseMethods[idx].cardNumber,
      holderName: holderName || baseMethods[idx].holderName || "CINEROVA",
      isActive: true,
    };
  } else {
    baseMethods.push({
      id: targetSlot,
      label:
        targetSlot === "visa"
          ? "Viza karta (Visa / Mastercard)"
          : "Milliy karta (Uzcard / Humo)",
      cardNumber: formattedCard,
      holderName: holderName || "CINEROVA",
      isActive: true,
    });
  }

  const activeSummary = baseMethods
    .filter((b) => b.isActive && b.cardNumber)
    .map((b) => `${b.cardNumber}${b.holderName ? ` (${b.holderName})` : ""}`)
    .join(" | ");

  const savedInfo = activeSummary || cleaned;
  updateBotSettings({
    bankMethods: baseMethods,
    paymentCardInfo: savedInfo,
  });

  const updatedCard = baseMethods.find((b) => b.id === targetSlot) || baseMethods[0];
  return { updatedCard, methods: baseMethods, paymentCardInfo: savedInfo };
}

// ---------- Ads & Broadcasts ----------

export function getAds(): AdUnit[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM ads ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    adType: String(r.ad_type) as AdUnit["adType"],
    text: String(r.text),
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    photoFileId: r.photo_file_id ? String(r.photo_file_id) : undefined,
    linkUrl: r.link_url ? String(r.link_url) : undefined,
    buttonText: r.button_text ? String(r.button_text) : undefined,
    targetChannel: r.target_channel ? String(r.target_channel) : undefined,
    isActive: Boolean(r.is_active),
    startsAt: typeof r.starts_at === "number" ? r.starts_at : undefined,
    expiresAt: typeof r.expires_at === "number" ? r.expires_at : undefined,
    impressions: Number(r.impressions) || 0,
    clicks: Number(r.clicks) || 0,
    createdBy: r.created_by ? String(r.created_by) : undefined,
    createdAt: Number(r.created_at),
  }));
}

export function upsertAd(
  ad: Omit<AdUnit, "id" | "impressions" | "clicks" | "createdAt"> & { id?: string },
  actorName = "Admin"
): AdUnit {
  const db = getDb();
  const id = ad.id || `ad-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO ads (
      id, title, ad_type, text, image_url, photo_file_id, link_url, button_text, target_channel,
      is_active, starts_at, expires_at, impressions, clicks, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      ad_type = excluded.ad_type,
      text = excluded.text,
      image_url = excluded.image_url,
      photo_file_id = excluded.photo_file_id,
      link_url = excluded.link_url,
      button_text = excluded.button_text,
      target_channel = excluded.target_channel,
      is_active = excluded.is_active,
      starts_at = excluded.starts_at,
      expires_at = excluded.expires_at
  `).run(
    id,
    ad.title.trim(),
    ad.adType,
    ad.text.trim(),
    sanitizeHttpUrl(ad.imageUrl) ?? null,
    ad.photoFileId ?? null,
    sanitizeHttpUrl(ad.linkUrl) ?? null,
    ad.buttonText?.trim() || null,
    ad.targetChannel?.trim() || null,
    ad.isActive ? 1 : 0,
    ad.startsAt ?? now,
    ad.expiresAt ?? null,
    ad.createdBy || actorName,
    now
  );

  appendLog({
    actionType: "ad",
    actorName,
    actorRole: "admin",
    summary: `Reklama saqlandi: «${ad.title}» (${ad.adType})`,
  });

  return getAds().find((a) => a.id === id)!;
}

export function deleteAdById(id: string, actorName = "Admin"): void {
  const db = getDb();
  const row = db.prepare("SELECT title FROM ads WHERE id = ?").get(id) as
    | { title: string }
    | undefined;
  db.prepare("DELETE FROM ads WHERE id = ?").run(id);
  if (row) {
    appendLog({
      actionType: "ad",
      actorName,
      actorRole: "admin",
      summary: `Reklama o‘chirildi: «${row.title}»`,
    });
  }
}

export function pickActiveAdAndTrack(): AdUnit | null {
  const db = getDb();
  const now = Date.now();
  const ads = getAds().filter(
    (a) =>
      a.isActive &&
      (!a.startsAt || a.startsAt <= now) &&
      (!a.expiresAt || a.expiresAt > now)
  );
  if (ads.length === 0) return null;
  const pick = ads[Math.floor(Math.random() * ads.length)];
  db.prepare("UPDATE ads SET impressions = impressions + 1 WHERE id = ?").run(pick.id);
  return { ...pick, impressions: pick.impressions + 1 };
}

export function trackAdClick(adId: string): AdUnit | null {
  const db = getDb();
  db.prepare("UPDATE ads SET clicks = clicks + 1 WHERE id = ?").run(adId);
  return getAds().find((a) => a.id === adId) ?? null;
}

// ---------- Channels, Import Channels, Campaigns, Requests ----------

export function getChannels(): SponsorChannel[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM channels").all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    chatId: r.chat_id ? String(r.chat_id) : undefined,
    name: String(r.name),
    username: String(r.username),
    inviteLink: r.invite_link
      ? String(r.invite_link)
      : `https://t.me/${String(r.username).replace(/^@/, "")}`,
    isActive: Boolean(r.is_active),
    monthlyPriceUzs: Number(r.monthly_price_uzs),
    subscribersGained: Number(r.subscribers_gained),
  }));
}

export function upsertSponsorChannel(input: {
  id?: string;
  name: string;
  username: string;
  chatId?: string;
  inviteLink?: string;
  isActive?: boolean;
  monthlyPriceUzs?: number;
  actorName?: string;
}): SponsorChannel {
  const db = getDb();
  const cleanUser = input.username.startsWith("@")
    ? input.username.trim()
    : `@${input.username.trim()}`;
  const id = input.id || `ch-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const invite =
    sanitizeHttpUrl(input.inviteLink) ??
    `https://t.me/${cleanUser.replace(/^@/, "")}`;

  db.prepare(`
    INSERT INTO channels (id, chat_id, name, username, invite_link, is_active, monthly_price_uzs, subscribers_gained)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    ON CONFLICT(id) DO UPDATE SET
      chat_id = excluded.chat_id,
      name = excluded.name,
      username = excluded.username,
      invite_link = excluded.invite_link,
      is_active = excluded.is_active,
      monthly_price_uzs = excluded.monthly_price_uzs
  `).run(
    id,
    input.chatId?.trim() || null,
    input.name.trim(),
    cleanUser,
    invite,
    input.isActive === false ? 0 : 1,
    input.monthlyPriceUzs ?? 1000000
  );

  appendLog({
    actionType: "channel",
    actorName: input.actorName || "Founder",
    actorRole: "founder",
    targetModule: "channels",
    summary: `Majburiy obuna kanali saqlandi: ${input.name} (${cleanUser})`,
  });

  return getChannels().find((c) => c.id === id)!;
}

export function deleteSponsorChannel(id: string, actorName = "Founder"): void {
  const db = getDb();
  const row = db
    .prepare("SELECT name, username FROM channels WHERE id = ?")
    .get(id) as { name: string; username: string } | undefined;
  db.prepare("DELETE FROM channels WHERE id = ?").run(id);
  if (row) {
    appendLog({
      actionType: "channel",
      actorName,
      actorRole: "founder",
      targetModule: "channels",
      summary: `Majburiy obuna kanali o‘chirildi: ${row.name} (${row.username})`,
    });
  }
}

export function getImportChannels(): ImportChannel[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM import_channels").all() as Record<
    string,
    unknown
  >[];
  return rows.map((r) => {
    const rawStatus = r.import_status ? String(r.import_status) : "";
    const importStatus: ImportChannel["importStatus"] =
      rawStatus === "pending" || rawStatus === "rejected" || rawStatus === "approved"
        ? rawStatus
        : r.is_active === 0
          ? "rejected"
          : "approved";
    return {
      id: String(r.id),
      chatId: r.chat_id ? String(r.chat_id) : undefined,
      name: String(r.name),
      username: String(r.username),
      defaultCategoryId: String(r.default_category_id || "kino"),
      isActive: r.is_active === undefined ? true : Boolean(r.is_active),
      importStatus,
      totalImported: Number(r.total_imported) || 0,
      lastImportedAt:
        typeof r.last_imported_at === "number" ? r.last_imported_at : undefined,
    };
  });
}

export function addImportChannel(input: {
  name: string;
  username: string;
  chatId?: string;
  defaultCategoryId: string;
  isActive?: boolean;
  importStatus?: "pending" | "approved" | "rejected";
}): ImportChannel {
  const db = getDb();
  const id = `imp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const cleanUser = input.username.startsWith("@")
    ? input.username.trim()
    : `@${input.username.trim()}`;
  const status: "pending" | "approved" | "rejected" = input.importStatus || "approved";
  const activeFlag = input.isActive !== undefined ? (input.isActive ? 1 : 0) : status === "approved" ? 1 : 0;
  db.prepare(`
    INSERT INTO import_channels (id, chat_id, name, username, default_category_id, is_active, import_status, total_imported)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0)
  `).run(
    id,
    input.chatId?.trim() || null,
    input.name.trim(),
    cleanUser,
    input.defaultCategoryId || "kino",
    activeFlag,
    status
  );
  return getImportChannels().find((c) => c.id === id)!;
}

export function deleteImportChannel(id: string): void {
  getDb().prepare("DELETE FROM import_channels WHERE id = ?").run(id);
}

export function upsertImportChannel(input: {
  chatId: string | number;
  name: string;
  username?: string;
  defaultCategoryId?: string;
}): ImportChannel {
  const db = getDb();
  const chatIdStr = String(input.chatId);
  const rawUser = (input.username || "").trim();
  const cleanUser = rawUser
    ? rawUser.startsWith("@")
      ? rawUser
      : `@${rawUser}`
    : `@channel_${chatIdStr.replace(/[^0-9]/g, "")}`;
  const cleanName = (input.name || cleanUser).trim();
  const existing = db
    .prepare(
      "SELECT * FROM import_channels WHERE chat_id = ? OR LOWER(username) = LOWER(?)"
    )
    .get(chatIdStr, cleanUser) as Record<string, unknown> | undefined;

  if (existing) {
    db.prepare(
      `UPDATE import_channels
       SET chat_id = ?, name = ?, username = ?, is_active = 1, import_status = 'approved'
       WHERE id = ?`
    ).run(chatIdStr, cleanName, cleanUser, String(existing.id));
    return getImportChannels().find((c) => c.id === String(existing.id))!;
  }

  return addImportChannel({
    name: cleanName,
    username: cleanUser,
    chatId: chatIdStr,
    defaultCategoryId: input.defaultCategoryId || "kino",
    isActive: true,
    importStatus: "approved",
  });
}

export function upsertPendingImportChannel(input: {
  chatId: string | number;
  name: string;
  username?: string;
  defaultCategoryId?: string;
}): { channel: ImportChannel; alreadyApproved: boolean } {
  const db = getDb();
  const chatIdStr = String(input.chatId);
  const rawUser = (input.username || "").trim();
  const cleanUser = rawUser
    ? rawUser.startsWith("@")
      ? rawUser
      : `@${rawUser}`
    : `@channel_${chatIdStr.replace(/[^0-9]/g, "")}`;
  const cleanName = (input.name || cleanUser).trim();
  const existing = db
    .prepare(
      "SELECT * FROM import_channels WHERE chat_id = ? OR LOWER(username) = LOWER(?)"
    )
    .get(chatIdStr, cleanUser) as Record<string, unknown> | undefined;

  if (existing) {
    const existingStatus = String(existing.import_status || "approved");
    if (existingStatus === "approved" && Boolean(existing.is_active)) {
      db.prepare(
        "UPDATE import_channels SET chat_id = ?, name = ?, username = ? WHERE id = ?"
      ).run(chatIdStr, cleanName, cleanUser, String(existing.id));
      return {
        channel: getImportChannels().find((c) => c.id === String(existing.id))!,
        alreadyApproved: true,
      };
    }
    db.prepare(
      `UPDATE import_channels
       SET chat_id = ?, name = ?, username = ?, is_active = 0, import_status = 'pending'
       WHERE id = ?`
    ).run(chatIdStr, cleanName, cleanUser, String(existing.id));
    return {
      channel: getImportChannels().find((c) => c.id === String(existing.id))!,
      alreadyApproved: false,
    };
  }

  const created = addImportChannel({
    name: cleanName,
    username: cleanUser,
    chatId: chatIdStr,
    defaultCategoryId: input.defaultCategoryId || "kino",
    isActive: false,
    importStatus: "pending",
  });
  return { channel: created, alreadyApproved: false };
}

export function listBotAdminChannels(): BotAdminChannel[] {
  const imp = getImportChannels();
  const mandatory = getChannels();
  const byKey = new Map<string, BotAdminChannel>();

  const makeNorm = (chatId?: string, username?: string, fallback?: string) => {
    const cid = (chatId || "").trim();
    if (cid) return `cid:${cid}`;
    const u = (username || "").trim().replace(/^@+/, "").toLowerCase();
    if (u) return `u:${u}`;
    return `id:${fallback || ""}`;
  };

  for (const ic of imp) {
    const norm = makeNorm(ic.chatId, ic.username, ic.id);
    byKey.set(norm, {
      key: (ic.chatId || ic.id).trim(),
      id: ic.id,
      chatId: ic.chatId,
      name: ic.name,
      username: ic.username,
      defaultCategoryId: ic.defaultCategoryId || "kino",
      importStatus: ic.importStatus || (ic.isActive === false ? "rejected" : "approved"),
      isActive: ic.isActive !== false,
      isMandatory: false,
      totalImported: ic.totalImported || 0,
      lastImportedAt: ic.lastImportedAt,
    });
  }

  for (const ch of mandatory) {
    const norm = makeNorm(ch.chatId, ch.username, ch.id);
    const existing = byKey.get(norm);
    if (existing) {
      existing.isMandatory = ch.isActive;
      if (!existing.chatId && ch.chatId) {
        existing.chatId = ch.chatId;
        existing.key = ch.chatId;
      }
      if (!existing.name && ch.name) existing.name = ch.name;
      continue;
    }
    byKey.set(norm, {
      key: (ch.chatId || ch.id).trim(),
      id: ch.id,
      chatId: ch.chatId,
      name: ch.name,
      username: ch.username,
      defaultCategoryId: "kino",
      importStatus: "pending",
      isActive: false,
      isMandatory: ch.isActive,
      totalImported: 0,
    });
  }

  return Array.from(byKey.values());
}

export function setImportChannelApproval(
  chatIdOrId: string | number,
  status: "approved" | "rejected"
): ImportChannel | null {
  const db = getDb();
  const key = String(chatIdOrId).trim();
  const existing = db
    .prepare("SELECT * FROM import_channels WHERE chat_id = ? OR id = ? OR LOWER(username) = LOWER(?) LIMIT 1")
    .get(key, key, key) as Record<string, unknown> | undefined;
  if (!existing) {
    // Fallback: promote a mandatory sponsor channel into import_channels on approval/rejection
    const sponsor = getChannels().find(
      (c) =>
        (c.chatId && String(c.chatId) === key) ||
        c.id === key ||
        c.username.toLowerCase() === key.toLowerCase()
    );
    if (!sponsor) return null;
    return addImportChannel({
      name: sponsor.name,
      username: sponsor.username,
      chatId: sponsor.chatId,
      defaultCategoryId: "kino",
      isActive: status === "approved",
      importStatus: status,
    });
  }
  const activeFlag = status === "approved" ? 1 : 0;
  db.prepare(
    "UPDATE import_channels SET is_active = ?, import_status = ? WHERE id = ?"
  ).run(activeFlag, status, String(existing.id));
  return getImportChannels().find((c) => c.id === String(existing.id)) ?? null;
}

export function bumpImportChannelStats(
  channelId: string,
  importedDelta: number
): void {
  if (importedDelta <= 0) return;
  getDb()
    .prepare(
      "UPDATE import_channels SET total_imported = total_imported + ?, last_imported_at = ? WHERE id = ?"
    )
    .run(importedDelta, Date.now(), channelId);
}

export function getChannelScanCheckpoint(chatId: string | number): number {
  const db = getDb();
  const map = getSettingJson<Record<string, number>>(db, "channelScanCheckpoints", {});
  return Number(map[String(chatId)]) || 0;
}

export function setChannelScanCheckpoint(
  chatId: string | number,
  lastMessageId: number
): void {
  const db = getDb();
  const map = getSettingJson<Record<string, number>>(db, "channelScanCheckpoints", {});
  map[String(chatId)] = Math.max(Number(map[String(chatId)]) || 0, Math.floor(lastMessageId));
  setSettingJson(db, "channelScanCheckpoints", map);
}

function normalizeBroadcastScope(raw: unknown): BroadcastScope {
  if (raw === "channels" || raw === "bots" || raw === "all_platform") {
    return raw;
  }
  return "main_bot";
}

export function getCampaigns(): BroadcastCampaign[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM bulk_queue ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    message: String(r.message),
    messageType: (r.message_type ? String(r.message_type) : "text") as BroadcastCampaign["messageType"],
    mediaUrl: r.media_url ? String(r.media_url) : undefined,
    buttonText: r.button_text ? String(r.button_text) : undefined,
    buttonUrl: r.button_url ? String(r.button_url) : undefined,
    movieCode: r.movie_code ? String(r.movie_code) : undefined,
    audience: String(r.audience) as BroadcastCampaign["audience"],
    scope: normalizeBroadcastScope(r.scope),
    targetChannelId: r.target_channel_id ? String(r.target_channel_id) : undefined,
    status: String(r.status || "sent") as "queued" | "sent",
    sentCount: Number(r.sent_count) || 0,
    failedCount: Number(r.failed_count) || 0,
    blockedCount: Number(r.blocked_count) || 0,
    createdAt: Number(r.created_at),
  }));
}

export function addCampaign(
  camp: Omit<BroadcastCampaign, "id" | "createdAt">
): BroadcastCampaign {
  const db = getDb();
  const now = Date.now();
  const id = `camp-${now}-${Math.random().toString(36).slice(2, 8)}`;
  const scope = normalizeBroadcastScope(camp.scope);
  const targetChannelId = camp.targetChannelId?.trim() || undefined;
  db.prepare(`
    INSERT INTO bulk_queue (
      id, title, message, message_type, media_url, button_text, button_url,
      movie_code, audience, scope, target_channel_id, status, sent_count, failed_count, blocked_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    camp.title,
    camp.message,
    camp.messageType || "text",
    sanitizeHttpUrl(camp.mediaUrl) ?? null,
    camp.buttonText?.trim() || null,
    sanitizeHttpUrl(camp.buttonUrl) ?? null,
    camp.movieCode ?? null,
    camp.audience,
    scope,
    targetChannelId ?? null,
    camp.status ?? "sent",
    camp.sentCount,
    camp.failedCount ?? 0,
    camp.blockedCount ?? 0,
    now
  );
  return { ...camp, scope, targetChannelId, id, createdAt: now };
}

export function getMovieRequests(): MovieRequestItem[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM movie_requests ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: Number(r.user_id),
    userName: String(r.user_name),
    queryText: String(r.query_text),
    status:
      r.status === "fulfilled"
        ? "fulfilled"
        : r.status === "rejected"
          ? "rejected"
          : "pending",
    createdAt: Number(r.created_at),
  }));
}

export function getMovieRequestById(id: string): MovieRequestItem | null {
  const db = getDb();
  const r = db
    .prepare("SELECT * FROM movie_requests WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    userId: Number(r.user_id),
    userName: String(r.user_name),
    queryText: String(r.query_text),
    status:
      r.status === "fulfilled"
        ? "fulfilled"
        : r.status === "rejected"
          ? "rejected"
          : "pending",
    createdAt: Number(r.created_at),
  };
}

export function addMovieRequest(
  userId: number,
  userName: string,
  queryText: string
): MovieRequestItem {
  const db = getDb();
  const id = `req-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO movie_requests (id, user_id, user_name, query_text, status, created_at)
    VALUES (?, ?, ?, ?, 'pending', ?)
  `).run(id, userId, userName, queryText.trim(), now);
  return { id, userId, userName, queryText: queryText.trim(), status: "pending", createdAt: now };
}

export function updateMovieRequestStatus(
  id: string,
  status: "pending" | "fulfilled" | "rejected"
): MovieRequestItem[] {
  getDb()
    .prepare("UPDATE movie_requests SET status = ? WHERE id = ?")
    .run(status, id);
  return getMovieRequests();
}

// ---------- Personal Platform Bots ----------

export function getPersonalBots(): BotBlueprint[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM platform_bots ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map(rowToBotBlueprint);
}

/**
 * Returns ONLY user-created personal bots, strictly excluding the primary @CINEROVA_Bot.
 */
export function getCreatedUserBots(): BotBlueprint[] {
  const primaryHandle = getCanonicalBotHandle().replace(/^@/, "").toLowerCase();
  return getPersonalBots().filter((b) => {
    if (b.id === "bot-cinerova") return false;
    const h = (b.botUsername || "").replace(/^@/, "").toLowerCase();
    if (primaryHandle && h === primaryHandle) return false;
    if (h === "cinerova_bot") return false;
    return true;
  });
}

export function createPersonalBotRecord(input: {
  ownerUserId: number;
  ownerName: string;
  botName: string;
  botUsername: string;
  rawToken?: string;
  welcomeMessage?: string;
  supportUsername?: string;
  paymentCardInfo?: string;
}): BotBlueprint {
  const db = getDb();
  const cleanUsername = input.botUsername.startsWith("@")
    ? input.botUsername.trim()
    : `@${input.botUsername.trim()}`;

  const dup = db
    .prepare("SELECT id FROM platform_bots WHERE LOWER(bot_username) = LOWER(?)")
    .get(cleanUsername) as { id: string } | undefined;
  if (dup) {
    throw new Error(`${cleanUsername} boti tizimda allaqachon ro‘yxatdan o‘tgan.`);
  }

  let tokenHash = "";
  let tokenEnc = "";
  let tokenMasked = "";
  if (input.rawToken?.trim()) {
    tokenHash = hashBotToken(input.rawToken);
    const dupTok = db
      .prepare("SELECT id FROM platform_bots WHERE token_hash = ?")
      .get(tokenHash) as { id: string } | undefined;
    if (dupTok) {
      throw new Error("Ushbu bot tokeni allaqachon boshqa botga biriktirilgan.");
    }
    tokenEnc = encryptSecret(input.rawToken.trim());
    tokenMasked = maskBotToken(input.rawToken);
  }

  const now = Date.now();
  const expiresAt = now + PERSONAL_BOT_DEFAULT_DAYS * 86400_000;
  const id = `bot-${now}-${Math.floor(Math.random() * 1000)}`;
  const settings = getBotSettings();

  db.prepare(`
    INSERT INTO platform_bots (
      id, owner_user_id, owner_name, bot_name, bot_username, bot_token_enc, token_hash, token_masked,
      welcome_message, start_banner_url, payment_card_info, support_username,
      is_active, users_count, expires_at, last_started_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)
  `).run(
    id,
    input.ownerUserId,
    input.ownerName,
    input.botName.trim(),
    cleanUsername,
    tokenEnc,
    tokenHash,
    tokenMasked,
    input.welcomeMessage?.trim() || settings.welcomeMessage,
    settings.startBannerUrl,
    input.paymentCardInfo?.trim() || settings.paymentCardInfo,
    input.supportUsername?.trim() || settings.supportUsername,
    expiresAt,
    now,
    now
  );

  db.prepare(`
    INSERT OR IGNORE INTO bot_team_members (id, bot_id, name, username, telegram_user_id, role, can_movies, can_import, can_broadcast, can_ads, added_by, added_at)
    VALUES (?, ?, ?, NULL, ?, 'owner', 1, 1, 1, 1, 'Tizim', ?)
  `).run(`btm-owner-${id}-${input.ownerUserId}`, id, input.ownerName.trim() || "Bot Egasi", input.ownerUserId, now);

  appendLog({
    actionType: "bot",
    actorName: input.ownerName,
    actorRole: "system",
    summary: `Yangi shaxsiy kino bot yaratildi: ${cleanUsername} (90 kunlik muddat)`,
  });

  return getPersonalBots().find((b) => b.id === id)!;
}

export function getPersonalBotTokenById(botId: string): string | null {
  const db = getDb();
  const row = db
    .prepare("SELECT bot_token_enc FROM platform_bots WHERE id = ?")
    .get(botId) as { bot_token_enc: string } | undefined;
  if (!row || !row.bot_token_enc) return null;
  return decryptSecret(row.bot_token_enc);
}

export function touchPersonalBotStarted(botId: string): void {
  getDb()
    .prepare(
      "UPDATE platform_bots SET last_started_at = ?, status_state = 'running', last_error = NULL WHERE id = ?"
    )
    .run(Date.now(), botId);
}

export function updatePersonalBotRuntimeStatus(
  botId: string,
  statusState: PersonalBotStatusState,
  lastError?: string | null
): void {
  const activeFlag = statusState === "running" ? 1 : 0;
  getDb()
    .prepare(
      "UPDATE platform_bots SET status_state = ?, is_active = ?, last_error = ? WHERE id = ?"
    )
    .run(
      statusState,
      activeFlag,
      lastError ? redactSecrets(lastError) : null,
      botId
    );
}

export function extendPersonalBot(
  botId: string,
  days = PERSONAL_BOT_DEFAULT_DAYS,
  actorName = "Founder"
): BotBlueprint | null {
  const db = getDb();
  const row = db
    .prepare("SELECT expires_at, bot_username FROM platform_bots WHERE id = ?")
    .get(botId) as { expires_at: number; bot_username: string } | undefined;
  if (!row) return null;
  const base = Math.max(Date.now(), row.expires_at);
  const nextExpiry = base + days * 86400_000;
  db.prepare(
    "UPDATE platform_bots SET expires_at = ?, is_active = 1, status_state = 'running', last_error = NULL WHERE id = ?"
  ).run(nextExpiry, botId);
  appendLog({
    actionType: "bot",
    actorName,
    actorRole: "owner",
    summary: `${row.bot_username} amal qilish muddati +${days} kunga uzaytirildi`,
  });
  return getPersonalBots().find((b) => b.id === botId) ?? null;
}

export function getUserReferralBalance(userId: number): {
  totalReferrals: number;
  usedReferrals: number;
  availableReferrals: number;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT referrals_count, referral_credits_used FROM users WHERE id = ?")
    .get(userId) as { referrals_count: number; referral_credits_used?: number } | undefined;
  if (!row) {
    return { totalReferrals: 0, usedReferrals: 0, availableReferrals: 0 };
  }
  const totalReferrals = Number(row.referrals_count || 0);
  const usedReferrals = Number(row.referral_credits_used || 0);
  return {
    totalReferrals,
    usedReferrals,
    availableReferrals: Math.max(0, totalReferrals - usedReferrals),
  };
}

export function redeemReferralsForBotExtension(params: {
  userId: number;
  botId: string;
  tierId: string;
}): {
  ok: boolean;
  reason?: string;
  bot?: BotBlueprint;
  tier?: BotReferralTier;
  remainingReferrals: number;
} {
  const db = getDb();
  const tier = BOT_REFERRAL_TIERS.find((t) => t.id === params.tierId);
  if (!tier) {
    return {
      ok: false,
      reason: "Noto‘g‘ri referal paketi tanlandi.",
      remainingReferrals: getUserReferralBalance(params.userId).availableReferrals,
    };
  }

  let outcome: {
    ok: boolean;
    reason?: string;
    remainingReferrals: number;
    botUsername?: string;
  } = { ok: false, reason: "Noma’lum xatolik.", remainingReferrals: 0 };

  withTransaction(db, () => {
    const uRow = db
      .prepare("SELECT referrals_count, referral_credits_used FROM users WHERE id = ?")
      .get(params.userId) as
      | { referrals_count: number; referral_credits_used?: number }
      | undefined;
    if (!uRow) {
      outcome = { ok: false, reason: "Foydalanuvchi topilmadi.", remainingReferrals: 0 };
      return;
    }
    const available = Math.max(
      0,
      Number(uRow.referrals_count || 0) - Number(uRow.referral_credits_used || 0)
    );
    if (available < tier.requiredReferrals) {
      outcome = {
        ok: false,
        reason: `Referal balansingiz yetarli emas (${available}/${tier.requiredReferrals}).`,
        remainingReferrals: available,
      };
      return;
    }

    const botRow = db
      .prepare("SELECT id, owner_user_id, bot_username, expires_at FROM platform_bots WHERE id = ?")
      .get(params.botId) as
      | { id: string; owner_user_id: number; bot_username: string; expires_at: number }
      | undefined;
    if (!botRow) {
      outcome = { ok: false, reason: "Shaxsiy bot topilmadi.", remainingReferrals: available };
      return;
    }
    if (Number(botRow.owner_user_id) !== params.userId) {
      outcome = {
        ok: false,
        reason: "Faqat o‘zingiz yaratgan bot muddatini uzaytirishingiz mumkin.",
        remainingReferrals: available,
      };
      return;
    }

    const debit = db
      .prepare(
        "UPDATE users SET referral_credits_used = referral_credits_used + ? WHERE id = ? AND (referrals_count - referral_credits_used) >= ?"
      )
      .run(tier.requiredReferrals, params.userId, tier.requiredReferrals);
    if (debit.changes === 0) {
      outcome = {
        ok: false,
        reason: "Referal balansingiz yetarli emas.",
        remainingReferrals: available,
      };
      return;
    }

    const base = Math.max(Date.now(), Number(botRow.expires_at));
    const nextExpiry = base + tier.days * 86400_000;
    db.prepare(
      "UPDATE platform_bots SET expires_at = ?, is_active = 1, status_state = 'running', last_error = NULL WHERE id = ?"
    ).run(nextExpiry, params.botId);

    outcome = {
      ok: true,
      remainingReferrals: available - tier.requiredReferrals,
      botUsername: botRow.bot_username,
    };
  });

  if (!outcome.ok) {
    return {
      ok: false,
      reason: outcome.reason,
      remainingReferrals: outcome.remainingReferrals,
    };
  }

  appendLog({
    actionType: "bot",
    actorId: params.userId,
    actorName: `User ${params.userId}`,
    actorRole: "system",
    summary: `${outcome.botUsername || params.botId} referal orqali +${tier.days} kunga uzaytirildi (${tier.requiredReferrals} referal sarflandi)`,
  });

  return {
    ok: true,
    bot: getPersonalBots().find((b) => b.id === params.botId) ?? undefined,
    tier,
    remainingReferrals: outcome.remainingReferrals,
  };
}

export const VIP_REFERRAL_REQUIRED = 70;
export const VIP_REFERRAL_REWARD_DAYS = 90;
export const VIP_REFERRAL_PLAN_ID = "vip-vip-ref-90";

export function getTopReferrers(limit = 10): Array<{
  userId: number;
  firstName: string;
  username?: string;
  referralsCount: number;
  availableReferrals: number;
}> {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT id, first_name, username, referrals_count, referral_credits_used
       FROM users
       WHERE referrals_count > 0
       ORDER BY referrals_count DESC, id ASC
       LIMIT ?`
    )
    .all(safeLimit) as Array<{
    id: number;
    first_name: string;
    username?: string | null;
    referrals_count: number;
    referral_credits_used?: number;
  }>;
  return rows.map((r) => {
    const total = Number(r.referrals_count || 0);
    const used = Number(r.referral_credits_used || 0);
    return {
      userId: Number(r.id),
      firstName: String(r.first_name || "Foydalanuvchi"),
      username: r.username ? String(r.username) : undefined,
      referralsCount: total,
      availableReferrals: Math.max(0, total - used),
    };
  });
}

export function redeemReferralsForVipReward(userId: number): {
  ok: boolean;
  reason?: string;
  expiresAt?: number;
  days: number;
  requiredReferrals: number;
  remainingReferrals: number;
} {
  const db = getDb();
  const now = Date.now();
  let outcome: {
    ok: boolean;
    reason?: string;
    expiresAt?: number;
    remainingReferrals: number;
  } = { ok: false, reason: "Noma’lum xatolik.", remainingReferrals: 0 };

  withTransaction(db, () => {
    const uRow = db
      .prepare("SELECT referrals_count, referral_credits_used FROM users WHERE id = ?")
      .get(userId) as
      | { referrals_count: number; referral_credits_used?: number }
      | undefined;
    if (!uRow) {
      outcome = { ok: false, reason: "Foydalanuvchi topilmadi.", remainingReferrals: 0 };
      return;
    }
    const total = Number(uRow.referrals_count || 0);
    const used = Number(uRow.referral_credits_used || 0);
    const available = Math.max(0, total - used);
    if (available < VIP_REFERRAL_REQUIRED) {
      outcome = {
        ok: false,
        reason: `3 oylik bepul VIP uçun kamida ${VIP_REFERRAL_REQUIRED} ta referal kerak (hozir: ${available}/${VIP_REFERRAL_REQUIRED}, yana ${VIP_REFERRAL_REQUIRED - available} ta qoldi).`,
        remainingReferrals: available,
      };
      return;
    }

    const debit = db
      .prepare(
        "UPDATE users SET referral_credits_used = referral_credits_used + ? WHERE id = ? AND (referrals_count - referral_credits_used) >= ?"
      )
      .run(VIP_REFERRAL_REQUIRED, userId, VIP_REFERRAL_REQUIRED);
    if (debit.changes === 0) {
      outcome = {
        ok: false,
        reason: `Referal balansingiz yetarli emas (${available}/${VIP_REFERRAL_REQUIRED}).`,
        remainingReferrals: available,
      };
      return;
    }

    const current = getActivePremiumForUser(userId);
    const baseTime = current && current.expiresAt > now ? current.expiresAt : now;
    const expiresAt = baseTime + VIP_REFERRAL_REWARD_DAYS * 86400_000;
    const grantedBy = `Referal tizimi (${VIP_REFERRAL_REQUIRED} döst → 3 oy VIP)`;

    db.prepare(`
      INSERT INTO premium (user_id, plan_id, status, granted_by, started_at, expires_at)
      VALUES (?, ?, 'active', ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        plan_id = excluded.plan_id,
        status = 'active',
        granted_by = excluded.granted_by,
        started_at = CASE WHEN ? THEN premium.started_at ELSE excluded.started_at END,
        expires_at = excluded.expires_at
    `).run(userId, VIP_REFERRAL_PLAN_ID, grantedBy, now, expiresAt, current ? 1 : 0);

    outcome = {
      ok: true,
      expiresAt,
      remainingReferrals: available - VIP_REFERRAL_REQUIRED,
    };
  });

  if (outcome.ok) {
    appendLog({
      actionType: "payment",
      actorId: userId,
      actorName: `User ${userId}`,
      actorRole: "system",
      summary: `ID ${userId} foydalanuvchi ${VIP_REFERRAL_REQUIRED} ta referal evaziga 3 oylik (90 kun) bepul VIP tarifini faollaştirdi`,
    });
  }

  return {
    ...outcome,
    days: VIP_REFERRAL_REWARD_DAYS,
    requiredReferrals: VIP_REFERRAL_REQUIRED,
  };
}

export function getExpiredActivePersonalBots(): BotBlueprint[] {
  const db = getDb();
  const now = Date.now();
  const rows = db
    .prepare("SELECT * FROM platform_bots WHERE is_active = 1 AND expires_at <= ?")
    .all(now) as Record<string, unknown>[];
  return rows.map(rowToBotBlueprint);
}

export function getAllRunnablePersonalBots(): Array<{
  blueprint: BotBlueprint;
  token: string;
}> {
  const db = getDb();
  const now = Date.now();
  const rows = db
    .prepare(
      "SELECT * FROM platform_bots WHERE is_active = 1 AND bot_token_enc != '' AND expires_at > ?"
    )
    .all(now) as Record<string, unknown>[];
  const out: Array<{ blueprint: BotBlueprint; token: string }> = [];
  for (const r of rows) {
    const token = decryptSecret(String(r.bot_token_enc));
    if (token) {
      out.push({ blueprint: rowToBotBlueprint(r), token });
    }
  }
  return out;
}

export function setPersonalBotActive(
  botId: string,
  ownerUserId: number | null,
  isStaff: boolean,
  isActive: boolean
): BotBlueprint | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM platform_bots WHERE id = ?")
    .get(botId) as Record<string, unknown> | undefined;
  if (!row) return null;
  if (!isStaff && ownerUserId !== null && Number(row.owner_user_id) !== ownerUserId) {
    throw new Error("Siz faqat o‘zingiz yaratgan botni boshqarishingiz mumkin.");
  }
  db.prepare("UPDATE platform_bots SET is_active = ? WHERE id = ?").run(
    isActive ? 1 : 0,
    botId
  );
  return getPersonalBots().find((b) => b.id === botId) ?? null;
}

export function deletePersonalBotRecord(
  botId: string,
  ownerUserId: number | null,
  isStaff: boolean
): void {
  const db = getDb();
  if (botId === "bot-cinerova") {
    throw new Error("Asosiy platforma botini o‘chirish mumkin emas.");
  }
  const row = db
    .prepare("SELECT owner_user_id, bot_username FROM platform_bots WHERE id = ?")
    .get(botId) as { owner_user_id: number; bot_username: string } | undefined;
  if (!row) return;
  if (!isStaff && ownerUserId !== null && row.owner_user_id !== ownerUserId) {
    throw new Error("Siz faqat o‘zingiz yaratgan botni o‘chirishingiz mumkin.");
  }
  db.prepare("DELETE FROM platform_bots WHERE id = ?").run(botId);
  appendLog({
    actionType: "bot",
    actorName: isStaff ? "Owner" : `ID ${ownerUserId}`,
    actorRole: isStaff ? "owner" : "system",
    summary: `Shaxsiy bot o‘chirildi: ${row.bot_username}`,
  });
}

export function upsertBotSubscriber(
  botId: string,
  userId: number,
  firstName?: string,
  username?: string
): void {
  const db = getDb();
  const cleanBotId = botId.trim() || "bot-cinerova";
  const now = Date.now();
  db.prepare(`
    INSERT INTO bot_subscribers (bot_id, user_id, first_name, username, last_active_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(bot_id, user_id) DO UPDATE SET
      first_name = COALESCE(excluded.first_name, bot_subscribers.first_name),
      username = COALESCE(excluded.username, bot_subscribers.username),
      last_active_at = excluded.last_active_at
  `).run(cleanBotId, userId, firstName || null, username || null, now);

  if (cleanBotId !== "bot-cinerova") {
    const cnt = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM bot_subscribers WHERE bot_id = ?")
        .get(cleanBotId) as { cnt: number }
    ).cnt;
    db.prepare("UPDATE platform_bots SET users_count = ? WHERE id = ?").run(cnt, cleanBotId);
  }
}

export function getBotSubscriberUserIds(botId: string): number[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT user_id FROM bot_subscribers WHERE bot_id = ? ORDER BY last_active_at DESC")
    .all(botId) as { user_id: number }[];
  return rows.map((r) => Number(r.user_id));
}

// ---------- Settings, Custom Buttons, Logs, Statistics ----------

export function getCustomButtons(botId?: string): CustomButtonItem[] {
  const db = getDb();
  const rows = (botId
    ? db
        .prepare("SELECT * FROM custom_buttons WHERE bot_id = ? ORDER BY position ASC")
        .all(botId)
    : db
        .prepare("SELECT * FROM custom_buttons ORDER BY position ASC")
        .all()) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    botId: r.bot_id ? String(r.bot_id) : "bot-cinerova",
    label: String(r.label),
    actionType: r.action_type === "message" ? "message" : "url",
    actionValue: String(r.action_value),
    position: Number(r.position) || 1,
    isActive: Boolean(r.is_active),
  }));
}

export function upsertCustomButton(input: {
  id?: string;
  botId?: string;
  label: string;
  actionType: "url" | "message";
  actionValue: string;
  position?: number;
  isActive?: boolean;
}): CustomButtonItem[] {
  const db = getDb();
  const id = input.id || `btn-${Date.now()}`;
  const cleanVal =
    input.actionType === "url"
      ? sanitizeHttpUrl(input.actionValue) || "https://t.me/CINEROVA_Bot"
      : input.actionValue.trim();
  db.prepare(`
    INSERT INTO custom_buttons (id, bot_id, label, action_type, action_value, position, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      label = excluded.label,
      action_type = excluded.action_type,
      action_value = excluded.action_value,
      position = excluded.position,
      is_active = excluded.is_active
  `).run(
    id,
    input.botId || "bot-cinerova",
    input.label.trim(),
    input.actionType,
    cleanVal,
    input.position ?? 1,
    input.isActive === false ? 0 : 1
  );
  return getCustomButtons();
}

export function deleteCustomButton(id: string): CustomButtonItem[] {
  getDb().prepare("DELETE FROM custom_buttons WHERE id = ?").run(id);
  return getCustomButtons();
}

export function getActivityLogs(limit = 100): ActivityLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM logs ORDER BY timestamp DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    actionType: String(r.action_type) as ActivityLogEntry["actionType"],
    actorId: typeof r.actor_id === "number" ? r.actor_id : undefined,
    actorName: String(r.actor_name),
    actorUsername: r.actor_username ? String(r.actor_username) : undefined,
    actorRole: String(r.actor_role) as ActivityLogEntry["actorRole"],
    command: r.command ? String(r.command) : undefined,
    targetModule: r.target_module ? String(r.target_module) : undefined,
    resultStatus: r.result_status ? String(r.result_status) : undefined,
    previousValue: r.previous_value ? String(r.previous_value) : undefined,
    newValue: r.new_value ? String(r.new_value) : undefined,
    errorCode: r.error_code ? String(r.error_code) : undefined,
    viaAi: Boolean(r.via_ai),
    summary: String(r.summary),
    timestamp: Number(r.timestamp),
  }));
}

export function normalizeTwoCardBankMethods(
  storedMethods?: UzbekBankMethod[],
  fallbackCardInfo?: string
): UzbekBankMethod[] {
  const existingNat = storedMethods?.find((b) => b.id === "national");
  const existingVisa = storedMethods?.find((b) => b.id === "visa");
  if (existingNat && existingVisa) {
    return [existingNat, existingVisa];
  }
  const legacyCustomNat = storedMethods?.find(
    (b) =>
      (b.id === "uzcard" || b.id === "humo" || b.id === "click" || b.id === "payme" || b.id === "uzum") &&
      b.cardNumber &&
      !["8600 0000 1234 5678", "9860 0000 1234 5678"].includes(b.cardNumber.trim())
  );
  const cleanedFallback =
    fallbackCardInfo && !fallbackCardInfo.includes("8600 0000 1234 5678")
      ? fallbackCardInfo.split("·")[0]?.split("(")[0]?.trim()
      : undefined;

  return [
    {
      ...DEFAULT_UZBEK_BANK_METHODS[0],
      ...(existingNat ?? {}),
      cardNumber:
        existingNat?.cardNumber ||
        legacyCustomNat?.cardNumber ||
        cleanedFallback ||
        DEFAULT_UZBEK_BANK_METHODS[0].cardNumber,
      holderName:
        existingNat?.holderName ||
        legacyCustomNat?.holderName ||
        DEFAULT_UZBEK_BANK_METHODS[0].holderName,
    },
    {
      ...DEFAULT_UZBEK_BANK_METHODS[1],
      ...(existingVisa ?? {}),
    },
  ];
}

export function getBotSettings(): BotSettings {
  const stored = getSettingJson<BotSettings>(getDb(), "botSettings", INITIAL_BOT_SETTINGS);
  const mergedCard = stored.paymentCardInfo || INITIAL_BOT_SETTINGS.paymentCardInfo;
  return {
    ...INITIAL_BOT_SETTINGS,
    ...stored,
    bankMethods: normalizeTwoCardBankMethods(stored.bankMethods, mergedCard),
  };
}

export function updateBotSettings(patch: Partial<BotSettings>): BotSettings {
  const db = getDb();
  const next: BotSettings = {
    ...getBotSettings(),
    ...patch,
  };
  setSettingJson(db, "botSettings", next);
  return next;
}

export function getRolePermissions(): RolePermissionMap {
  return getSettingJson(getDb(), "rolePermissions", INITIAL_ROLE_PERMISSIONS);
}

export function updateRolePermissions(
  role: TeamRole,
  patch: Partial<RolePermissionMap[TeamRole]>
): RolePermissionMap {
  const db = getDb();
  const current = getRolePermissions();
  const next: RolePermissionMap = {
    ...current,
    [role]: { ...current[role], ...patch },
  };
  setSettingJson(db, "rolePermissions", next);
  return next;
}

export function getLookupsToday(): number {
  return getSettingJson(getDb(), "lookupsToday", 1240);
}

export function getPollingEnabled(): boolean {
  return getSettingJson(getDb(), "pollingEnabled", true);
}

export function setPollingEnabled(enabled: boolean): void {
  setSettingJson(getDb(), "pollingEnabled", enabled);
}

export function computePlatformStats(): PlatformStats {
  const db = getDb();
  const now = Date.now();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const dayStartMs = startOfDay.getTime();
  const weekThreshold = now - 7 * 86400_000;
  const monthThreshold = now - 30 * 86400_000;

  const totalUsers = (
    db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number }
  ).cnt;
  const joinedToday = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE joined_at >= ?")
      .get(dayStartMs) as { cnt: number }
  ).cnt;
  const joinedWeek = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE joined_at >= ?")
      .get(weekThreshold) as { cnt: number }
  ).cnt;
  const joinedMonth = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE joined_at >= ?")
      .get(monthThreshold) as { cnt: number }
  ).cnt;
  const activeUsers = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE last_active_at >= ?")
      .get(weekThreshold) as { cnt: number }
  ).cnt;
  const trueFounderId = getTrueFounderUserId();
  const premiumUsers = trueFounderId
    ? (
        db
          .prepare(
            "SELECT COUNT(*) as cnt FROM premium WHERE status = 'active' AND expires_at > ? AND user_id != ?"
          )
          .get(now, trueFounderId) as { cnt: number }
      ).cnt
    : (
        db
          .prepare(
            "SELECT COUNT(*) as cnt FROM premium WHERE status = 'active' AND expires_at > ?"
          )
          .get(now) as { cnt: number }
      ).cnt;

  const totalMovies = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM movies WHERE category_id = 'kino'")
      .get() as { cnt: number }
  ).cnt;
  const totalSeries = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM movies WHERE category_id = 'serial'")
      .get() as { cnt: number }
  ).cnt;
  const totalCartoons = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM movies WHERE category_id = 'multfilm'")
      .get() as { cnt: number }
  ).cnt;
  const totalOther = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM movies WHERE category_id = 'boshqa'")
      .get() as { cnt: number }
  ).cnt;
  const totalEpisodes = (
    db.prepare("SELECT COUNT(*) as cnt FROM episodes").get() as { cnt: number }
  ).cnt;
  const totalMovieViews =
    (
      db.prepare("SELECT COALESCE(SUM(views), 0) as sum FROM movies").get() as {
        sum: number;
      }
    ).sum || 0;

  const personalBotsCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM platform_bots").get() as { cnt: number }
  ).cnt;
  const activePersonalBotsCount = (
    db
      .prepare(
        "SELECT COUNT(*) as cnt FROM platform_bots WHERE is_active = 1 AND expires_at > ?"
      )
      .get(now) as { cnt: number }
  ).cnt;
  const expiredPersonalBotsCount = (
    db
      .prepare(
        "SELECT COUNT(*) as cnt FROM platform_bots WHERE is_active = 0 OR expires_at <= ?"
      )
      .get(now) as { cnt: number }
  ).cnt;

  const adAgg = db
    .prepare(
      "SELECT COALESCE(SUM(impressions), 0) as imp, COALESCE(SUM(clicks), 0) as clk FROM ads"
    )
    .get() as { imp: number; clk: number };
  const totalPaymentsCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM payments").get() as { cnt: number }
  ).cnt;
  const approvedPaymentsRevenue =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(amount_uzs), 0) as sum FROM payments WHERE status = 'approved'"
        )
        .get() as { sum: number }
    ).sum || 0;
  const pendingPaymentsCount = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM payments WHERE status = 'pending'")
      .get() as { cnt: number }
  ).cnt;

  return {
    totalUsers,
    joinedToday,
    joinedWeek,
    joinedMonth,
    activeUsers,
    premiumUsers,
    totalMovies,
    totalSeries,
    totalCartoons,
    totalOther,
    totalEpisodes,
    totalMovieViews,
    personalBotsCount,
    activePersonalBotsCount,
    expiredPersonalBotsCount,
    totalAdImpressions: adAgg.imp || 0,
    totalAdClicks: adAgg.clk || 0,
    totalPaymentsCount,
    approvedPaymentsRevenue,
    pendingPaymentsCount,
  };
}

// ---------- Categories, Smart Title Engine & Series Gap / Batch Tools ----------

export function addCategory(input: {
  id?: string;
  name: string;
  description?: string;
  parentId?: string | null;
  isHidden?: boolean;
  sortOrder?: number;
}): CatalogCategory {
  const db = getDb();
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error("Kategoriya nomi majburiy.");
  }
  const slug =
    input.id?.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") ||
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") ||
    `cat_${Date.now()}`;
  const desc =
    input.description?.trim() || `${cleanName} bo‘limi uchun filmlar va videolar`;
  let parentId: string | null = null;
  if (input.parentId !== undefined && input.parentId !== null && input.parentId.trim()) {
    const targetParent = getCategories().find(
      (c) =>
        c.id.toLowerCase() === input.parentId!.trim().toLowerCase() ||
        c.name.toLowerCase() === input.parentId!.trim().toLowerCase()
    );
    parentId = targetParent && targetParent.id !== slug ? targetParent.id : null;
  }
  const isHidden = input.isHidden ? 1 : 0;
  const sortOrder = typeof input.sortOrder === "number" ? Math.floor(input.sortOrder) : 0;
  db.prepare(
    `INSERT INTO categories (id, name, description, parent_id, is_hidden, sort_order) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       parent_id = COALESCE(excluded.parent_id, categories.parent_id),
       is_hidden = excluded.is_hidden,
       sort_order = excluded.sort_order`
  ).run(slug, cleanName, desc, parentId, isHidden, sortOrder);
  if (isHidden) {
    db.prepare("UPDATE movies SET is_hidden_section = 1 WHERE category_id = ?").run(slug);
  }
  appendLog({
    actionType: "catalog",
    actorName: "Tizim",
    actorRole: "owner",
    targetModule: "categories",
    summary: `Kategoriya qo‘shildi/yangilandi: ${cleanName} (${slug})${parentId ? ` → ${parentId}` : ""}${isHidden ? " [yashirin]" : ""}`,
  });
  return {
    id: slug,
    name: cleanName,
    description: desc,
    parentId,
    isHidden: Boolean(isHidden),
    sortOrder,
  };
}

const KNOWN_TITLE_TYPOS: Record<string, string> = {
  interstelar: "Interstellar",
  interstellr: "Interstellar",
  "garri poter": "Garri Potter",
  "gari poter": "Garri Potter",
  "harry poter": "Garri Potter",
  "harry potter": "Garri Potter",
  qasoskorla: "Qasoskorlar",
  qasaskorlar: "Qasoskorlar",
  qasoskirlor: "Qasoskorlar",
  qasoskorlo: "Qasoskorlar",
  qasoskorlar: "Qasoskorlar",
  avngers: "Qasoskorlar",
  avengers: "Qasoskorlar",
  doktrkim: "Doktor Kim",
  "doktr kim": "Doktor Kim",
  "doktor km": "Doktor Kim",
  openheimer: "Oppenxeymer",
  oppenheymer: "Oppenxeymer",
  oppenheimer: "Oppenxeymer",
  avatar2: "Avatar 2",
  spaydermen: "O‘rgimchak odam",
  "spider man": "O‘rgimchak odam",
  spiderman: "O‘rgimchak odam",
  "orgimchak odam": "O‘rgimchak odam",
  "qora pantera": "Qora pantera",
  "black panther": "Qora pantera",
  "temir odam": "Temir odam",
  "iron man": "Temir odam",
  "jon uik": "Jon Uik",
  "john wick": "Jon Uik",
  "ajdarho yuragi": "Ajdarho yuragi",
  dragonheart: "Ajdarho yuragi",
  "notogri burilish": "Noto‘g‘ri burilish",
  "wrong turn": "Noto‘g‘ri burilish",
  "el camino": "El Kamino",
  "el kamino": "El Kamino",
  "egrilik sari": "Egrilik sari",
  "breaking bad": "Egrilik sari",
  "kalmarlar oyini": "Kalmar o‘yini",
  "kalmar oyini": "Kalmar o‘yini",
  "squid game": "Kalmar o‘yini",
  "uenzdey wednesday": "Uenzdey",
  uenzdey: "Uenzdey",
  wednesday: "Uenzdey",
  "ajdar uyi": "Ajdar uyi",
  "house of the dragon": "Ajdar uyi",
  "taxtlar oyini": "Taxtlar o‘yini",
  "game of thrones": "Taxtlar o‘yini",
  "iztopar afsonasi": "Iztopar afsonasi",
  "uzuklar hukmdori qudrat uzuklari": "Uzuklar hukmdori: Qudrat uzuklari",
  "shelock holmes": "Sherlok Xolms",
  "sherlock holmes": "Sherlok Xolms",
  "sherlok holmes": "Sherlok Xolms",
  sherlock: "Sherlok Xolms",
  sherlok: "Sherlok Xolms",
  "spartak": "Spartak",
  spartacus: "Spartak",
  vikinglar: "Vikinglar",
  vikings: "Vikinglar",
  "borsa kelmas": "Borsa kelmas",
  betmen: "Betmen",
  batman: "Betmen",
  supermen: "Supermen",
  superman: "Supermen",
  djoker: "Joker",
  matrisa: "Matrisa",
  matrix: "Matrisa",
  titanik: "Titanik",
  titanic: "Titanik",
  forsaj: "Forsaj",
  "fast and furious": "Forsaj",
  samarqandufqlari: "Samarqand Ufqlari",
  jodugar: "Jodugar",
  "the witcher": "Jodugar",
  witcher: "Jodugar",
  loki: "Loki",
  merlin: "Merlin",
  "doctor strange": "Doktor Strenj",
  "dr strange": "Doktor Strenj",
  "doktor strenj": "Doktor Strenj",
  "doktor strendj": "Doktor Strenj",
  "doktor stranj": "Doktor Strenj",
  "doktor strenge": "Doktor Strenj",
  "adolat ligasi": "Adolat ligasi",
  "justice league": "Adolat ligasi",
  akvamen: "Akvamen",
  aquaman: "Akvamen",
  "qora beva": "Qora beva",
  "black widow": "Qora beva",
  "kapitan amerika": "Kapitan Amerika",
  "captain america": "Kapitan Amerika",
  "chumoli odam": "Çumoli odam",
  "ant man": "Çumoli odam",
  antman: "Çumoli odam",
  xalk: "Xalk",
  hulk: "Xalk",
  venom: "Venom",
  deadpool: "Dedpul",
  dedpul: "Dedpul",
  shazam: "Shazam",
  "yashil fonus": "Yashil fonus",
  "green lantern": "Yashil fonus",
  "mojizakor ayol": "Möjizakor ayol",
  "wonder woman": "Möjizakor ayol",
  "yirtqich qushlar": "Yirtqich qushlar",
  "birds of prey": "Yirtqich qushlar",
  tor: "Tor",
  thor: "Tor",
  abadiylar: "Abadiylar",
  eternals: "Abadiylar",
  "afsonaning tugilishi": "Afsonaning tug‘ilishi",
  "oz joniga qasd qiluvchilar": "O‘z joniga qasd qiluvchilar",
  "suicide squad": "O‘z joniga qasd qiluvchilar",
  venzdey: "Uenzdey",
  "venzdey adamslar oilasi": "Uenzdey",
  "venzdey addamslar oilasi": "Uenzdey",
  "uenzdey adamslar oilasi": "Uenzdey",
  "wednesday addams": "Uenzdey",
  "vanda vijin": "Vanda Vijin",
  "vanda vijn": "Vanda Vijin",
  "vanda va vijin": "Vanda Vijin",
  wandavision: "Vanda Vijin",
  "wanda vision": "Vanda Vijin",
};

export function normalizeTitleKey(raw: string): string {
  return normalizeUzbekForMatch(raw)
    .replace(/['‘’`"]/g, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = Math.min(prev, dp[j - 1], dp[j]) + 1;
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function suggestNormalizedMovieTitle(
  rawTitle: string,
  year?: number
): TitleAnalysisResult {
  const cleanedWhitespace = rawTitle.trim().replace(/\s+/g, " ");
  const normKey = normalizeTitleKey(cleanedWhitespace);
  const compactKey = normKey.replace(/\s+/g, "");

  let suggested = cleanedWhitespace;
  let wasCorrected = false;

  if (KNOWN_TITLE_TYPOS[normKey]) {
    suggested = KNOWN_TITLE_TYPOS[normKey];
    wasCorrected = suggested.toLowerCase() !== cleanedWhitespace.toLowerCase();
  } else if (KNOWN_TITLE_TYPOS[compactKey]) {
    suggested = KNOWN_TITLE_TYPOS[compactKey];
    wasCorrected = suggested.toLowerCase() !== cleanedWhitespace.toLowerCase();
  } else if (cleanedWhitespace === cleanedWhitespace.toLowerCase() && cleanedWhitespace.length > 0) {
    // Title-case normalization for all-lowercase user input
    suggested = cleanedWhitespace
      .split(" ")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
      .join(" ");
  }

  const allMovies = getMovies(true);
  const exactMatches: MovieItem[] = [];
  const similarMovies: MovieItem[] = [];

  const targetKey = normalizeTitleKey(suggested);
  for (const m of allMovies) {
    const mKey = normalizeTitleKey(m.title);
    const origKey = m.originalTitle ? normalizeTitleKey(m.originalTitle) : "";
    if (mKey === normKey || mKey === targetKey || (origKey && (origKey === normKey || origKey === targetKey))) {
      exactMatches.push(m);
      continue;
    }
    const dist = Math.min(
      levenshteinDistance(normKey, mKey),
      levenshteinDistance(targetKey, mKey)
    );
    const maxLen = Math.max(normKey.length, mKey.length, 1);
    if (dist <= 2 || dist / maxLen <= 0.28 || (mKey.length >= 4 && (mKey.includes(normKey) || normKey.includes(mKey)))) {
      similarMovies.push(m);
    }
  }

  // Duplicate check respects distinct release years (§4.3)
  const exactDuplicate =
    exactMatches.find((m) => (year ? m.year === year : true)) ?? null;
  const sameTitleDifferentYear = exactMatches.filter((m) =>
    year ? m.year !== year : false
  );

  // If fuzzy match found an obvious typo against an existing catalog title (never merge distinct sequel numbers!)
  if (!wasCorrected && !exactDuplicate && similarMovies.length > 0) {
    const top = similarMovies[0];
    const topKey = normalizeTitleKey(top.title);
    const digitsA = (normKey.match(/\d+/g) || []).join(",");
    const digitsB = (topKey.match(/\d+/g) || []).join(",");
    if (digitsA === digitsB && levenshteinDistance(normKey, topKey) <= 2) {
      suggested = top.title;
      wasCorrected = true;
    }
  }

  return {
    rawTitle,
    normalizedTitle: cleanedWhitespace,
    suggestedTitle: suggested,
    wasCorrected,
    exactDuplicate,
    similarMovies: similarMovies.slice(0, 5),
    sameTitleDifferentYear,
    needsConfirmation:
      wasCorrected || Boolean(exactDuplicate) || similarMovies.length > 0,
  };
}

function formatNumberRanges(nums: number[]): string {
  if (nums.length === 0) return "—";
  const sorted = [...new Set(nums)].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return ranges.join(", ");
}

export function analyzeSeriesGaps(
  seriesId: string,
  seasonFilter?: number
): SeriesGapReport {
  const movie = getMovies(true).find((m) => m.id === seriesId);
  if (!movie) {
    throw new Error("Serial yoki ko‘p qismli film topilmadi.");
  }
  const seasonsList = getSeasons(seriesId);
  const eps = getEpisodes(seriesId, true);

  const seasonNumbers = Array.from(
    new Set([
      ...seasonsList.map((s) => s.seasonNumber),
      ...eps.map((e) => e.season),
    ])
  )
    .filter((n) => (seasonFilter ? n === seasonFilter : true))
    .sort((a, b) => a - b);

  if (seasonNumbers.length === 0 && !seasonFilter) {
    seasonNumbers.push(1);
  }

  let allMissingCount = 0;
  const summaries: SeriesSeasonGapSummary[] = seasonNumbers.map((sNum) => {
    const seasonObj = seasonsList.find((s) => s.seasonNumber === sNum);
    const sEps = eps
      .filter((e) => e.season === sNum)
      .sort((a, b) => a.episodeNumber - b.episodeNumber);
    const nums = sEps.map((e) => e.episodeNumber);
    const maxEp = nums.length > 0 ? Math.max(...nums) : 0;
    const presentSet = new Set(nums);
    const missing: number[] = [];
    for (let i = 1; i <= maxEp; i++) {
      if (!presentSet.has(i)) missing.push(i);
    }
    allMissingCount += missing.length;
    return {
      seasonNumber: sNum,
      title: seasonObj?.title || `${sNum}-fasl`,
      uploadedCount: sEps.length,
      maxEpisodeNumber: maxEp,
      presentRanges: formatNumberRanges(nums),
      missingNumbers: missing,
    };
  });

  return {
    seriesId,
    seriesTitle: movie.title,
    totalEpisodes: eps.length,
    isCompleted: Boolean(movie.isCompleted),
    seasons: summaries,
    allMissingCount,
  };
}

export function replaceEpisodeVideo(input: {
  episodeId?: string;
  movieId?: string;
  season?: number;
  episodeNumber?: number;
  videoFileId?: string;
  fileUniqueId?: string;
  videoUrl?: string;
  fileType?: string;
  fileSize?: number;
  fileName?: string;
  caption?: string;
  title?: string;
  actorName?: string;
}): EpisodeItem {
  const db = getDb();
  let row: Record<string, unknown> | undefined;
  if (input.episodeId) {
    row = db
      .prepare("SELECT * FROM episodes WHERE id = ?")
      .get(input.episodeId) as Record<string, unknown> | undefined;
  } else if (input.movieId) {
    row = db
      .prepare(
        "SELECT * FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?"
      )
      .get(
        input.movieId,
        Number(input.season) || 1,
        Number(input.episodeNumber) || 1
      ) as Record<string, unknown> | undefined;
  }
  if (!row) {
    throw new Error("Almashtirish uchun qism topilmadi.");
  }

  const cleanUrl = sanitizeHttpUrl(input.videoUrl) ?? null;
  db.prepare(`
    UPDATE episodes SET
      video_file_id = COALESCE(?, video_file_id),
      file_unique_id = COALESCE(?, file_unique_id),
      video_url = COALESCE(?, video_url),
      file_type = COALESCE(?, file_type),
      file_size = COALESCE(?, file_size),
      file_name = COALESCE(?, file_name),
      caption = COALESCE(?, caption),
      title = COALESCE(?, title)
    WHERE id = ?
  `).run(
    input.videoFileId?.trim() || null,
    input.fileUniqueId?.trim() || null,
    cleanUrl,
    input.fileType ?? null,
    input.fileSize ?? null,
    input.fileName ?? null,
    input.caption ?? null,
    input.title?.trim() || null,
    String(row.id)
  );

  appendLog({
    actionType: "catalog",
    actorName: input.actorName || "Admin",
    actorRole: "admin",
    targetModule: "episodes",
    summary: `Qism videosi almashtirildi: ${row.season}-fasl ${row.episode_number}-qism (${row.code})`,
  });

  const updated = db
    .prepare("SELECT * FROM episodes WHERE id = ?")
    .get(String(row.id)) as Record<string, unknown>;
  return rowToEpisode(updated);
}

export function renumberEpisode(
  episodeId: string,
  newSeason: number,
  newEpisodeNumber: number,
  actorName = "Admin"
): EpisodeItem {
  const db = getDb();
  const sNum = Math.max(1, Math.floor(newSeason));
  const epNum = Math.max(1, Math.floor(newEpisodeNumber));

  return withTransaction(db, () => {
    const current = db
      .prepare("SELECT * FROM episodes WHERE id = ?")
      .get(episodeId) as Record<string, unknown> | undefined;
    if (!current) {
      throw new Error("Qism topilmadi.");
    }
    const movieId = String(current.movie_id);
    const conflict = db
      .prepare(
        "SELECT id, code FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ? AND id != ?"
      )
      .get(movieId, sNum, epNum, episodeId) as
      | { id: string; code: string }
      | undefined;
    if (conflict) {
      throw new Error(
        `Maqsadli o‘rin band: ${sNum}-fasl ${epNum}-qism (${conflict.code}) allaqachon mavjud.`
      );
    }

    let seasonRow = db
      .prepare("SELECT id FROM series_seasons WHERE series_id = ? AND season_number = ?")
      .get(movieId, sNum) as { id: string } | undefined;
    if (!seasonRow) {
      const seaId = `sea-${movieId}-${sNum}-${Date.now()}`;
      db.prepare(
        "INSERT INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
      ).run(seaId, movieId, sNum, `${sNum}-fasl`, Date.now());
      seasonRow = { id: seaId };
    }

    const oldTitle = String(current.title);
    const nextTitle = oldTitle.replace(/^\d+\s*-\s*qism/i, `${epNum}-qism`);
    db.prepare(
      "UPDATE episodes SET season = ?, season_id = ?, episode_number = ?, title = ? WHERE id = ?"
    ).run(sNum, seasonRow.id, epNum, nextTitle, episodeId);

    appendLog({
      actionType: "catalog",
      actorName,
      actorRole: "admin",
      targetModule: "episodes",
      previousValue: `${current.season}-fasl ${current.episode_number}-qism`,
      newValue: `${sNum}-fasl ${epNum}-qism`,
      summary: `Qism raqami o‘zgartirildi: ${current.code} (${current.season}x${current.episode_number} -> ${sNum}x${epNum})`,
    });

    const updated = db
      .prepare("SELECT * FROM episodes WHERE id = ?")
      .get(episodeId) as Record<string, unknown>;
    return rowToEpisode(updated);
  });
}

export function parseEpisodeHint(
  text?: string,
  fallbackEpisode = 1,
  fallbackSeason = 1
): { season: number; episodeNumber: number } {
  const src = (text || "").trim();
  if (!src) return { season: fallbackSeason, episodeNumber: fallbackEpisode };

  // Pattern: S01E05, s-2 e-1, s2_e1, or 1x05
  const sxe = src.match(
    /(?:s\s*[-_.]?\s*(\d{1,2})\s*[.\-_ ]*e\s*[-_.]?\s*(\d{1,3})|(\d{1,2})x(\d{1,3}))/i
  );
  if (sxe) {
    const s = Number(sxe[1] || sxe[3]) || fallbackSeason;
    const e = Number(sxe[2] || sxe[4]) || fallbackEpisode;
    return { season: s, episodeNumber: e };
  }

  // Uzbek/Russian/English season patterns: "2-fasl", "3-sezon", "2-mavsum", "season 2", "sezon 3", "3 сезон"
  const faslMatch =
    src.match(/(\d{1,2})\s*[-–—._:/ ]?\s*(?:fasl|mavsum|sezon|season|сезон)/i) ||
    src.match(/(?:^|[\s([{-])(?:fasl|mavsum|sezon|season|сезон)\s*[:#._\- ]?\s*(\d{1,2})\b/i);
  const season = faslMatch ? Number(faslMatch[1]) || fallbackSeason : fallbackSeason;

  // Episode patterns: "12-qism", "3.Qism", "qism 12", "ep 12", "e-12", "12-seriya", "12-part", "12-q", "5 серия"
  const qismMatch = src.match(
    /(?:(\d{1,3})\s*[-–—._:/ ]?\s*(?:qism|seriya|part|q|серия)\b|(?:^|[\s([{-])(?:qism|seriya|ep|episode|серия|e)\s*[:#._\- ]?\s*(\d{1,3})\b)/i
  );
  if (qismMatch) {
    const ep = Number(qismMatch[1] || qismMatch[2]) || fallbackEpisode;
    return { season, episodeNumber: ep };
  }

  // Channel shorthand: "Egrilik sari serial 7. MB" or "Iztopar Afsonasi 1- lar"
  const dotMbEp = src.match(/\b(?:serial|seriali|sezon|mavsum|fasl)\b[^\n]{0,40}?\b(\d{1,3})\s*\.\s*(?:MB|GB|KB)\b/i);
  if (dotMbEp) {
    const ep = Number(dotMbEp[1]);
    if (ep > 0 && ep < 500) {
      return { season, episodeNumber: ep };
    }
  }
  const dashLarEp = src.match(/\b(\d{1,3})\s*[-–—]\s*lar\b/i);
  if (dashLarEp) {
    const ep = Number(dashLarEp[1]);
    if (ep > 0 && ep < 500) {
      return { season, episodeNumber: ep };
    }
  }

  return { season, episodeNumber: fallbackEpisode };
}

export interface BatchEpisodeInputItem {
  season?: number;
  episodeNumber?: number;
  title?: string;
  videoFileId?: string;
  fileUniqueId?: string;
  videoUrl?: string;
  fileType?: string;
  fileSize?: number;
  fileName?: string;
  caption?: string;
  durationMin?: number;
  accessTier?: "free" | "vip";
}

export function batchAddEpisodes(params: {
  movieId: string;
  defaultSeason?: number;
  items: BatchEpisodeInputItem[];
  replaceExisting?: boolean;
  actorName?: string;
}): {
  added: EpisodeItem[];
  replaced: EpisodeItem[];
  conflicts: Array<{ season: number; episodeNumber: number; existingCode: string }>;
} {
  const db = getDb();
  const movie = getMovies(true).find((m) => m.id === params.movieId);
  if (!movie) {
    throw new Error("Serial yoki ko‘p qismli film topilmadi.");
  }
  const actor = params.actorName || "Admin";
  const defaultSeason = Math.max(1, Math.floor(params.defaultSeason || 1));

  return withTransaction(db, () => {
    const existingEps = getEpisodes(params.movieId, true);
    let nextCursor =
      existingEps
        .filter((e) => e.season === defaultSeason)
        .reduce((max, e) => Math.max(max, e.episodeNumber), 0) + 1;

    const added: EpisodeItem[] = [];
    const replaced: EpisodeItem[] = [];
    const conflicts: Array<{
      season: number;
      episodeNumber: number;
      existingCode: string;
    }> = [];

    for (const rawItem of params.items.slice(0, 200)) {
      const hint = parseEpisodeHint(
        rawItem.title || rawItem.caption || rawItem.fileName,
        nextCursor,
        rawItem.season || defaultSeason
      );
      const sNum = Math.max(1, Math.floor(rawItem.season || hint.season));
      const epNum = Math.max(
        1,
        Math.floor(rawItem.episodeNumber || hint.episodeNumber)
      );
      if (!rawItem.episodeNumber && epNum >= nextCursor) {
        nextCursor = epNum + 1;
      }

      const existingSlot = db
        .prepare(
          "SELECT * FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?"
        )
        .get(params.movieId, sNum, epNum) as Record<string, unknown> | undefined;

      if (existingSlot) {
        if (params.replaceExisting) {
          const upd = replaceEpisodeVideo({
            episodeId: String(existingSlot.id),
            videoFileId: rawItem.videoFileId,
            fileUniqueId: rawItem.fileUniqueId,
            videoUrl: rawItem.videoUrl,
            fileType: rawItem.fileType,
            fileSize: rawItem.fileSize,
            fileName: rawItem.fileName,
            caption: rawItem.caption,
            title: rawItem.title,
            actorName: actor,
          });
          replaced.push(upd);
        } else {
          conflicts.push({
            season: sNum,
            episodeNumber: epNum,
            existingCode: String(existingSlot.code),
          });
        }
        continue;
      }

      const now = Date.now();
      let seaRow = db
        .prepare(
          "SELECT id FROM series_seasons WHERE series_id = ? AND season_number = ?"
        )
        .get(params.movieId, sNum) as { id: string } | undefined;
      if (!seaRow) {
        const seaId = `sea-${params.movieId}-${sNum}-${now}`;
        db.prepare(
          "INSERT INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
        ).run(seaId, params.movieId, sNum, `${sNum}-fasl`, now);
        seaRow = { id: seaId };
      }

      const code = generateNextUniqueMovieCode();
      const id = `ep-${now}-${Math.floor(Math.random() * 100000)}`;
      const cleanTitle = rawItem.title?.trim() || `${epNum}-qism`;

      db.prepare(`
        INSERT INTO episodes (
          id, movie_id, season_id, season, episode_number, title, code,
          video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
          duration_min, access_tier, is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        id,
        params.movieId,
        seaRow.id,
        sNum,
        epNum,
        cleanTitle,
        code,
        rawItem.videoFileId ?? null,
        rawItem.fileUniqueId ?? null,
        sanitizeHttpUrl(rawItem.videoUrl) ?? null,
        rawItem.fileType ?? null,
        rawItem.fileSize ?? null,
        rawItem.fileName ?? null,
        rawItem.caption ?? null,
        rawItem.durationMin || movie.durationMin || 45,
        rawItem.accessTier || movie.accessTier || "free",
        now
      );

      const saved = db
        .prepare("SELECT * FROM episodes WHERE id = ?")
        .get(id) as Record<string, unknown>;
      added.push(rowToEpisode(saved));
    }

    const totalCnt = (
      db
        .prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?")
        .get(params.movieId) as { cnt: number }
    ).cnt;
    const nextCategoryId = resolveSmartCategoryId({
      title: movie.title,
      genre: movie.genre,
      requestedCategoryId: movie.categoryId,
      episodesCount: totalCnt,
    });
    db.prepare(
      "UPDATE movies SET episodes_count = ?, category_id = ?, updated_at = ? WHERE id = ?"
    ).run(totalCnt, nextCategoryId, Date.now(), params.movieId);

    if (added.length > 0 || replaced.length > 0) {
      appendLog({
        actionType: "catalog",
        actorName: actor,
        actorRole: "admin",
        targetModule: "episodes",
        summary: `${movie.title}: ketma-ket ${added.length} ta qo‘shildi, ${replaced.length} ta almashtirildi`,
      });
    }

    return { added, replaced, conflicts };
  });
}

export function organizeMoviesIntoSeries(params: {
  sourceMovies: MovieItem[];
  seriesTitle?: string;
  seasonNumber?: number;
  actorName?: string;
}): {
  series: MovieItem;
  episodes: EpisodeItem[];
  removedCodes: string[];
} {
  const db = getDb();
  const sources = [...params.sourceMovies].sort(
    (a, b) => (Number(a.code) || 0) - (Number(b.code) || 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0)
  );
  if (sources.length === 0) {
    throw new Error("Tartibga solish uchun birorta film topilmadi.");
  }

  const actor = params.actorName || "Founder";
  const seasonNum = Math.max(1, Math.floor(params.seasonNumber || 1));
  const cleanTitle =
    params.seriesTitle?.trim() ||
    sources[0].title
      .replace(/^\s*🎬\s*/u, "")
      .replace(/\s*\n+[\s\S]*$/u, "")
      .replace(/\b\d+\s*[- ]?\s*fasl\b/gi, "")
      .replace(/\b\d+\s*[- ]?\s*(?:qism|seriya)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim() ||
    sources[0].title;

  return withTransaction(db, () => {
    const existingSerial = sources.find((m) => m.categoryId === "serial") || sources[0];
    const now = Date.now();
    db.prepare(
      `UPDATE movies SET title = ?, category_id = 'serial', is_published = 1, updated_at = ? WHERE id = ?`
    ).run(cleanTitle, now, existingSerial.id);

    let seaRow = db
      .prepare("SELECT id FROM series_seasons WHERE series_id = ? AND season_number = ?")
      .get(existingSerial.id, seasonNum) as { id: string } | undefined;
    if (!seaRow) {
      const seaId = `sea-${existingSerial.id}-${seasonNum}-${now}`;
      db.prepare(
        "INSERT INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
      ).run(seaId, existingSerial.id, seasonNum, `${seasonNum}-fasl`, now);
      seaRow = { id: seaId };
    }

    const existingEps = getEpisodes(existingSerial.id, true);
    let nextEpNum =
      existingEps
        .filter((e) => e.season === seasonNum)
        .reduce((max, e) => Math.max(max, e.episodeNumber), 0) + 1;

    const addedEps: EpisodeItem[] = [];
    const removedCodes: string[] = [];

    for (const src of sources) {
      if (src.id === existingSerial.id && !src.telegramFileId && !src.videoUrl) {
        continue;
      }
      // If source movie was a duplicate standalone upload with a video, convert it into an episode
      const hint = parseEpisodeHint(`${src.title}\n${src.caption || ""}`, nextEpNum, seasonNum);
      let epNum = nextEpNum;
      const hintFree = !db
        .prepare("SELECT 1 FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?")
        .get(existingSerial.id, seasonNum, hint.episodeNumber);
      if (
        (/\b\d+\s*[- ]?\s*(?:qism|seriya|part)\b/i.test(`${src.title} ${src.caption || ""}`) ||
          /s\d{1,2}e\d{1,3}/i.test(`${src.title} ${src.caption || ""}`)) &&
        hintFree
      ) {
        epNum = hint.episodeNumber;
      } else {
        while (
          db
            .prepare("SELECT 1 FROM episodes WHERE movie_id = ? AND season = ? AND episode_number = ?")
            .get(existingSerial.id, seasonNum, epNum)
        ) {
          epNum++;
        }
      }
      nextEpNum = Math.max(nextEpNum, epNum + 1);

      // Clear video from master movie if it becomes ep 1 so serial uses episode slots cleanly
      const epCode =
        src.id === existingSerial.id ? generateNextUniqueMovieCode() : src.code;
      const epId = `ep-${now}-${Math.floor(Math.random() * 100000)}`;

      if (src.id !== existingSerial.id) {
        recordCodeRedirect(db, src.code, existingSerial.id, epCode);
        db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(src.code);
        db.prepare("DELETE FROM history WHERE movie_code = ?").run(src.code);
        db.prepare("DELETE FROM movies WHERE id = ?").run(src.id);
        removedCodes.push(src.code);
      } else {
        db.prepare("UPDATE movies SET video_file_id = NULL, file_unique_id = NULL, video_url = NULL WHERE id = ?").run(
          existingSerial.id
        );
      }

      db.prepare(`
        INSERT INTO episodes (
          id, movie_id, season_id, season, episode_number, title, code,
          video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
          duration_min, access_tier, is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        epId,
        existingSerial.id,
        seaRow.id,
        seasonNum,
        epNum,
        `${epNum}-qism`,
        epCode,
        src.telegramFileId ?? null,
        src.fileUniqueId ?? null,
        sanitizeHttpUrl(src.videoUrl) ?? null,
        src.fileType ?? null,
        src.fileSize ?? null,
        src.fileName ?? null,
        src.caption ?? null,
        src.durationMin || 45,
        src.accessTier || "free",
        now
      );

      const epRow = db.prepare("SELECT * FROM episodes WHERE id = ?").get(epId) as Record<
        string,
        unknown
      >;
      addedEps.push(rowToEpisode(epRow));
    }

    const totalCnt = (
      db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(existingSerial.id) as {
        cnt: number;
      }
    ).cnt;
    const smartCatAfter = resolveSmartCategoryId({
      title: cleanTitle,
      genre: existingSerial.genre,
      requestedCategoryId: existingSerial.categoryId,
      episodesCount: totalCnt,
    });
    db.prepare("UPDATE movies SET episodes_count = ?, category_id = ?, updated_at = ? WHERE id = ?").run(
      totalCnt,
      smartCatAfter,
      Date.now(),
      existingSerial.id
    );

    appendLog({
      actionType: "catalog",
      actorName: actor,
      actorRole: "founder",
      targetModule: "episodes",
      summary: `«${cleanTitle}» serial qismlari tartibga solindi: ${addedEps.length} ta qism biriktirildi`,
    });

    const savedRow = db
      .prepare("SELECT * FROM movies WHERE id = ?")
      .get(existingSerial.id) as Record<string, unknown>;
    return {
      series: rowToMovie(savedRow),
      episodes: getEpisodes(existingSerial.id, true),
      removedCodes,
    };
  });
}

// ---------- User Reports (Movie/Video Complaints) ----------

export function createUserReport(input: {
  userId: number;
  userName: string;
  movieId?: string;
  movieCode?: string;
  episodeCode?: string;
  reason: string;
}): UserReportItem {
  const db = getDb();
  const id = `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  db.prepare(`
    INSERT INTO reports (id, user_id, user_name, movie_id, movie_code, episode_code, reason, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(
    id,
    input.userId,
    input.userName,
    input.movieId ?? null,
    input.movieCode ?? null,
    input.episodeCode ?? null,
    input.reason.trim(),
    now
  );
  return {
    id,
    userId: input.userId,
    userName: input.userName,
    movieId: input.movieId,
    movieCode: input.movieCode,
    episodeCode: input.episodeCode,
    reason: input.reason.trim(),
    status: "open",
    createdAt: now,
  };
}

export function getUserReports(limit = 100): UserReportItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM reports ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: Number(r.user_id),
    userName: String(r.user_name),
    movieId: r.movie_id ? String(r.movie_id) : undefined,
    movieCode: r.movie_code ? String(r.movie_code) : undefined,
    episodeCode: r.episode_code ? String(r.episode_code) : undefined,
    reason: String(r.reason),
    status: (String(r.status || "open") as UserReportItem["status"]),
    resolvedBy: r.resolved_by ? String(r.resolved_by) : undefined,
    createdAt: Number(r.created_at),
  }));
}

export function resolveUserReport(
  reportId: string,
  status: "resolved" | "dismissed",
  resolvedBy = "Admin"
): UserReportItem[] {
  getDb()
    .prepare("UPDATE reports SET status = ?, resolved_by = ? WHERE id = ?")
    .run(status, resolvedBy, reportId);
  return getUserReports();
}

// ---------- Bot Errors & AI Diagnostics ----------

export function recordBotError(input: {
  botId?: string;
  module: string;
  errorCode: string;
  message: string;
  severity?: BotErrorItem["severity"];
}): BotErrorItem {
  const db = getDb();
  const id = `err-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  const safeMsg = redactSecrets(input.message);
  const botId = input.botId || "primary";
  const sev = input.severity || "medium";
  db.prepare(`
    INSERT INTO bot_errors (id, bot_id, module, error_code, message, severity, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(id, botId, input.module, input.errorCode, safeMsg, sev, now);
  logToFile("ERROR", `[${input.module}:${input.errorCode}] ${safeMsg}`);
  return {
    id,
    botId,
    module: input.module,
    errorCode: input.errorCode,
    message: safeMsg,
    severity: sev,
    status: "open",
    createdAt: now,
  };
}

export function getBotErrors(limit = 80): BotErrorItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM bot_errors ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    botId: String(r.bot_id || "primary"),
    module: String(r.module),
    errorCode: String(r.error_code),
    message: String(r.message),
    severity: String(r.severity || "medium") as BotErrorItem["severity"],
    status: String(r.status || "open") as BotErrorItem["status"],
    aiDiagnosis: r.ai_diagnosis ? String(r.ai_diagnosis) : undefined,
    suggestedFix: r.suggested_fix ? String(r.suggested_fix) : undefined,
    resolvedBy: r.resolved_by ? String(r.resolved_by) : undefined,
    createdAt: Number(r.created_at),
    resolvedAt: typeof r.resolved_at === "number" ? r.resolved_at : undefined,
  }));
}

export function markBotErrorDiagnosis(
  errorId: string,
  diagnosis: string,
  suggestedFix: string
): BotErrorItem | null {
  getDb()
    .prepare(
      "UPDATE bot_errors SET ai_diagnosis = ?, suggested_fix = ?, status = CASE WHEN status = 'open' THEN 'diagnosed' ELSE status END WHERE id = ?"
    )
    .run(redactSecrets(diagnosis), redactSecrets(suggestedFix), errorId);
  return getBotErrors().find((e) => e.id === errorId) ?? null;
}

export function resolveBotError(
  errorId: string,
  resolvedBy = "Founder"
): BotErrorItem[] {
  getDb()
    .prepare(
      "UPDATE bot_errors SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE id = ?"
    )
    .run(resolvedBy, Date.now(), errorId);
  return getBotErrors();
}

export function resolveBotErrorsByBotId(
  botId: string,
  resolvedBy = "Founder",
  botUsername?: string
): void {
  const db = getDb();
  const now = Date.now();
  db.prepare(
    "UPDATE bot_errors SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE bot_id = ? AND status != 'resolved'"
  ).run(resolvedBy, now, botId);
  if (botUsername && botUsername.trim()) {
    const cleanHandle = `@${botUsername.trim().replace(/^@/, "")}`;
    db.prepare(
      "UPDATE bot_errors SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE status != 'resolved' AND LOWER(message) LIKE ?"
    ).run(resolvedBy, now, `%${cleanHandle.toLowerCase()}%`);
  }
}

export function findPersonalBotForError(err: BotErrorItem): {
  bot: BotBlueprint | null;
  ownerUser: TelegramUserRecord | null;
} {
  const allBots = getPersonalBots();
  let bot: BotBlueprint | null = null;
  if (err.botId && err.botId !== "primary") {
    bot = allBots.find((b) => b.id === err.botId) ?? null;
  }
  if (!bot && err.message) {
    const handleMatch = err.message.match(/@[A-Za-z0-9_]{3,64}/g);
    if (handleMatch) {
      for (const h of handleMatch) {
        const found = allBots.find(
          (b) => b.botUsername.toLowerCase() === h.toLowerCase()
        );
        if (found) {
          bot = found;
          break;
        }
      }
    }
  }
  const ownerUser = bot ? getUserById(bot.ownerUserId) : null;
  return { bot, ownerUser };
}

export function saveSupportRoute(input: {
  chatId: number;
  botMessageId?: number;
  staffUserId: number;
  userId: number;
  direction: "staff_to_user" | "user_to_staff";
}): SupportRouteRecord {
  const db = getDb();
  const token = `sr_${crypto.randomBytes(6).toString("hex")}`;
  const createdAt = Date.now();
  db.prepare(`
    INSERT INTO support_routes (token, chat_id, bot_message_id, staff_user_id, user_id, direction, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    token,
    input.chatId,
    input.botMessageId ?? null,
    input.staffUserId,
    input.userId,
    input.direction,
    createdAt
  );
  return {
    token,
    chatId: input.chatId,
    botMessageId: input.botMessageId,
    staffUserId: input.staffUserId,
    userId: input.userId,
    direction: input.direction,
    createdAt,
  };
}

export function getSupportRouteByToken(token: string): SupportRouteRecord | null {
  const row = getDb()
    .prepare("SELECT * FROM support_routes WHERE token = ?")
    .get(token) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    token: String(row.token),
    chatId: Number(row.chat_id),
    botMessageId: typeof row.bot_message_id === "number" ? row.bot_message_id : undefined,
    staffUserId: Number(row.staff_user_id),
    userId: Number(row.user_id),
    direction: String(row.direction) as SupportRouteRecord["direction"],
    createdAt: Number(row.created_at),
  };
}

export function findSupportRouteByMessage(
  chatId: number,
  botMessageId: number
): SupportRouteRecord | null {
  const row = getDb()
    .prepare(
      "SELECT * FROM support_routes WHERE chat_id = ? AND bot_message_id = ? ORDER BY created_at DESC LIMIT 1"
    )
    .get(chatId, botMessageId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    token: String(row.token),
    chatId: Number(row.chat_id),
    botMessageId: typeof row.bot_message_id === "number" ? row.bot_message_id : undefined,
    staffUserId: Number(row.staff_user_id),
    userId: Number(row.user_id),
    direction: String(row.direction) as SupportRouteRecord["direction"],
    createdAt: Number(row.created_at),
  };
}

// ---------- AI Permissions, Kill Switch, Sessions, Audit Logs ----------

export function getAiPermissions(): AiRolePermissionRule[] {
  const rows = getDb()
    .prepare("SELECT * FROM ai_permissions")
    .all() as Record<string, unknown>[];
  const order: Record<string, number> = {
    founder: 1,
    owner: 2,
    admin: 3,
    premium: 4,
    user: 5,
  };
  return rows
    .map((r) => ({
      role: String(r.role) as AiRolePermissionRule["role"],
      allowSearch: Boolean(r.allow_search),
      allowCatalogSuggest: Boolean(r.allow_catalog_suggest),
      allowMovieWrite: Boolean(r.allow_movie_write),
      allowTeamManage: Boolean(r.allow_team_manage),
      allowSettings: Boolean(r.allow_settings),
      allowDiagnostics: Boolean(r.allow_diagnostics),
    }))
    .sort((a, b) => (order[a.role] || 9) - (order[b.role] || 9));
}

export function updateAiPermissions(
  role: AiRolePermissionRule["role"],
  patch: Partial<Omit<AiRolePermissionRule, "role">>
): AiRolePermissionRule[] {
  const db = getDb();
  const current = getAiPermissions().find((p) => p.role === role);
  if (!current) return getAiPermissions();
  // Founder always keeps full AI control
  if (role === "founder") {
    return getAiPermissions();
  }
  const next = { ...current, ...patch };
  db.prepare(
    `UPDATE ai_permissions SET
      allow_search = ?, allow_catalog_suggest = ?, allow_movie_write = ?,
      allow_team_manage = ?, allow_settings = ?, allow_diagnostics = ?
     WHERE role = ?`
  ).run(
    next.allowSearch ? 1 : 0,
    next.allowCatalogSuggest ? 1 : 0,
    next.allowMovieWrite ? 1 : 0,
    next.allowTeamManage ? 1 : 0,
    next.allowSettings ? 1 : 0,
    next.allowDiagnostics ? 1 : 0,
    role
  );
  return getAiPermissions();
}

export function getAiKillSwitch(): AiKillSwitchState {
  return getSettingJson<AiKillSwitchState>(getDb(), "aiKillSwitch", {
    enabled: true,
    updatedAt: Date.now(),
  });
}

export function setAiKillSwitch(
  enabled: boolean,
  pausedReason?: string,
  actorName = "Founder"
): AiKillSwitchState {
  const state: AiKillSwitchState = {
    enabled,
    pausedReason: enabled ? undefined : pausedReason?.trim() || "Founder tomonidan vaqtincha to‘xtatildi",
    updatedAt: Date.now(),
  };
  setSettingJson(getDb(), "aiKillSwitch", state);
  appendLog({
    actionType: "security",
    actorName,
    actorRole: "founder",
    targetModule: "ai",
    summary: enabled
      ? "AI tizimi qayta faollashtirildi"
      : `AI tizimi vaqtincha to‘xtatildi (${state.pausedReason})`,
  });
  return state;
}

export function appendAiActionLog(
  entry: Omit<AiActionLogItem, "id" | "timestamp">
): AiActionLogItem {
  const db = getDb();
  const id = `ailog-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const now = Date.now();
  const safePrompt = redactSecrets(entry.prompt);
  const safeArgs = entry.argsJson ? redactSecrets(entry.argsJson) : null;
  const safeSummary = redactSecrets(entry.summary);

  db.prepare(`
    INSERT INTO ai_action_logs (
      id, actor_id, actor_name, actor_role, prompt, tool_name, args_json, result_status, summary, requires_confirm, confirmed, timestamp
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.actorId,
    entry.actorName,
    entry.actorRole,
    safePrompt,
    entry.toolName ?? null,
    safeArgs,
    entry.resultStatus,
    safeSummary,
    entry.requiresConfirm ? 1 : 0,
    entry.confirmed ? 1 : 0,
    now
  );

  return {
    id,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    prompt: safePrompt,
    toolName: entry.toolName,
    argsJson: safeArgs ?? undefined,
    resultStatus: entry.resultStatus,
    summary: safeSummary,
    requiresConfirm: entry.requiresConfirm,
    confirmed: entry.confirmed,
    timestamp: now,
  };
}

export function getAiActionLogs(limit = 80): AiActionLogItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM ai_action_logs ORDER BY timestamp DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    actorId: Number(r.actor_id),
    actorName: String(r.actor_name),
    actorRole: String(r.actor_role),
    prompt: String(r.prompt),
    toolName: r.tool_name ? String(r.tool_name) : undefined,
    argsJson: r.args_json ? String(r.args_json) : undefined,
    resultStatus: String(r.result_status) as AiActionLogItem["resultStatus"],
    summary: String(r.summary),
    requiresConfirm: Boolean(r.requires_confirm),
    confirmed: Boolean(r.confirmed),
    timestamp: Number(r.timestamp),
  }));
}

export interface AiSessionTurn {
  role: "user" | "assistant";
  text: string;
  ts: number;
  messageId?: number;
  menuContext?: string;
}

export function getAiSessionMessages(userId: number): AiSessionTurn[] {
  const row = getDb()
    .prepare("SELECT messages_json FROM ai_sessions WHERE user_id = ?")
    .get(userId) as { messages_json: string } | undefined;
  if (!row) return [];
  try {
    const arr = JSON.parse(row.messages_json);
    return Array.isArray(arr) ? (arr as AiSessionTurn[]) : [];
  } catch {
    return [];
  }
}

export function saveAiSessionMessages(
  userId: number,
  turns: AiSessionTurn[]
): void {
  const trimmed = turns
    .filter((t) => t && typeof t.text === "string" && t.text.trim().length > 0)
    .slice(-60);
  getDb()
    .prepare(
      `INSERT INTO ai_sessions (user_id, messages_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET messages_json = excluded.messages_json, updated_at = excluded.updated_at`
    )
    .run(userId, JSON.stringify(trimmed), Date.now());
}

export function appendAiSessionTurn(
  userId: number,
  role: "user" | "assistant",
  text: string,
  meta?: { messageId?: number; menuContext?: string }
): void {
  const clean = text.trim();
  if (!userId || !clean) return;
  const existing = getAiSessionMessages(userId);
  const clipped = clean.length > 700 ? `${clean.slice(0, 697)}...` : clean;
  const last = existing[existing.length - 1];
  if (last && last.role === role && last.text === clipped && !meta?.messageId) return;
  saveAiSessionMessages(userId, [
    ...existing,
    {
      role,
      text: clipped,
      ts: Date.now(),
      ...(meta?.messageId ? { messageId: meta.messageId } : {}),
      ...(meta?.menuContext ? { menuContext: meta.menuContext.slice(0, 140) } : {}),
    },
  ]);
}

export function attachMessageIdToLastAssistantTurn(
  userId: number,
  messageId: number
): void {
  if (!userId || !messageId) return;
  const existing = getAiSessionMessages(userId);
  for (let i = existing.length - 1; i >= 0; i--) {
    if (existing[i].role === "assistant") {
      existing[i] = { ...existing[i], messageId };
      saveAiSessionMessages(userId, existing);
      return;
    }
  }
}

export function getAiSessionTurnByMessageId(
  userId: number,
  messageId: number
): AiSessionTurn | null {
  if (!userId || !messageId) return null;
  const turns = getAiSessionMessages(userId);
  return turns.find((t) => t.messageId === messageId) ?? null;
}

export function renameMovieOrEpisode(params: {
  movieId?: string;
  episodeId?: string;
  newTitle: string;
  actorName?: string;
}): { movie: MovieItem | null; episode?: EpisodeItem | null } {
  const cleanTitle = params.newTitle.replace(/\s+/g, " ").trim();
  if (!cleanTitle) return { movie: null };
  const db = getDb();
  const now = Date.now();
  if (params.episodeId) {
    const epRow = db
      .prepare("SELECT * FROM episodes WHERE id = ?")
      .get(params.episodeId) as Record<string, unknown> | undefined;
    if (epRow) {
      db.prepare("UPDATE episodes SET title = ? WHERE id = ?").run(cleanTitle, params.episodeId);
      const movieRow = db
        .prepare("SELECT * FROM movies WHERE id = ?")
        .get(String(epRow.movie_id)) as Record<string, unknown> | undefined;
      const updatedEp = db
        .prepare("SELECT * FROM episodes WHERE id = ?")
        .get(params.episodeId) as Record<string, unknown> | undefined;
      return {
        movie: movieRow ? rowToMovie(movieRow) : null,
        episode: updatedEp ? rowToEpisode(updatedEp) : null,
      };
    }
  }
  if (params.movieId) {
    const mvRow = db
      .prepare("SELECT * FROM movies WHERE id = ?")
      .get(params.movieId) as Record<string, unknown> | undefined;
    if (!mvRow) return { movie: null };
    db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
      cleanTitle,
      now,
      params.movieId
    );
    const updatedRow = db
      .prepare("SELECT * FROM movies WHERE id = ?")
      .get(params.movieId) as Record<string, unknown>;
    return { movie: rowToMovie(updatedRow) };
  }
  return { movie: null };
}

export function clearAiSession(userId: number): void {
  getDb().prepare("DELETE FROM ai_sessions WHERE user_id = ?").run(userId);
}

// ---------- Config Snapshots & Rollback (§8.5) ----------

export function saveConfigSnapshot(
  actorName: string,
  reason: string
): ConfigSnapshotItem {
  const db = getDb();
  const id = `snap-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const now = Date.now();
  const settings = getBotSettings();
  const payload = JSON.stringify(settings);
  db.prepare(`
    INSERT INTO config_snapshots (id, actor_name, reason, settings_json, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, actorName, reason.trim(), payload, now);
  return {
    id,
    actorName,
    reason: reason.trim(),
    settingsJson: payload,
    createdAt: now,
  };
}

export function getConfigSnapshots(limit = 20): ConfigSnapshotItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM config_snapshots ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    actorName: String(r.actor_name),
    reason: String(r.reason),
    settingsJson: String(r.settings_json),
    createdAt: Number(r.created_at),
  }));
}

export function rollbackConfigSnapshot(
  snapshotId: string,
  actorName = "Founder"
): BotSettings {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM config_snapshots WHERE id = ?")
    .get(snapshotId) as Record<string, unknown> | undefined;
  if (!row) {
    throw new Error("Tiklash nuqtasi (snapshot) topilmadi.");
  }
  const parsed = JSON.parse(String(row.settings_json)) as BotSettings;
  saveConfigSnapshot(actorName, `Rollback dan oldingi holat (${snapshotId})`);
  const restored = updateBotSettings(parsed);
  appendLog({
    actionType: "security",
    actorName,
    actorRole: "founder",
    targetModule: "settings",
    summary: `Sozlamalar ${snapshotId} zaxira holatiga qaytarildi`,
  });
  return restored;
}

// ---------- Moderation Queue (Confirmations for High-Risk & AI Feature Proposals) ----------

export function enqueueModeration(input: {
  actionType: string;
  title: string;
  payload: Record<string, unknown>;
  requestedById: number;
  requestedByName: string;
  targetModule: string;
  riskLevel?: ModerationItem["riskLevel"];
}): ModerationItem {
  const db = getDb();
  const id = `mod-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = Date.now();
  const payloadJson = redactSecrets(JSON.stringify(input.payload));
  const risk = input.riskLevel || "high";
  db.prepare(`
    INSERT INTO moderation_queue (
      id, action_type, title, payload_json, requested_by_id, requested_by_name, target_module, risk_level, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    input.actionType,
    input.title,
    payloadJson,
    input.requestedById,
    input.requestedByName,
    input.targetModule,
    risk,
    now
  );
  return {
    id,
    actionType: input.actionType,
    title: input.title,
    payloadJson,
    requestedById: input.requestedById,
    requestedByName: input.requestedByName,
    targetModule: input.targetModule,
    riskLevel: risk,
    status: "pending",
    createdAt: now,
  };
}

export function getModerationQueue(limit = 50): ModerationItem[] {
  const rows = getDb()
    .prepare("SELECT * FROM moderation_queue ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    actionType: String(r.action_type),
    title: String(r.title),
    payloadJson: String(r.payload_json),
    requestedById: Number(r.requested_by_id),
    requestedByName: String(r.requested_by_name),
    targetModule: String(r.target_module),
    riskLevel: String(r.risk_level || "high") as ModerationItem["riskLevel"],
    status: String(r.status || "pending") as ModerationItem["status"],
    createdAt: Number(r.created_at),
    resolvedAt: typeof r.resolved_at === "number" ? r.resolved_at : undefined,
  }));
}

export function resolveModerationItem(
  modId: string,
  decision: "approved" | "rejected",
  actorName = "Founder"
): { item: ModerationItem; executionResult: string } {
  const db = getDb();
  const item = getModerationQueue().find((m) => m.id === modId);
  if (!item) {
    throw new Error("Tasdiqlash so‘rovi topilmadi.");
  }
  if (item.status !== "pending") {
    return {
      item,
      executionResult: `So‘rov allaqachon «${item.status}» holatida.`,
    };
  }

  let executionResult = "Rad etildi.";
  if (decision === "approved") {
    const payload = JSON.parse(item.payloadJson) as Record<string, unknown>;
    if (item.actionType === "team_assign") {
      const targetId = Number(payload.telegramUserId);
      const role = String(payload.role || "admin") as TeamRole;
      const name = String(payload.name || `Xodim ${targetId}`);
      const scopedBotId = typeof payload.botId === "string" && payload.botId ? payload.botId : undefined;
      if (scopedBotId) {
        addOrUpdateBotTeamMember(scopedBotId, {
          telegramUserId: targetId,
          name,
          role: role === "owner" ? "owner" : "admin",
          permissions: payload.permissions as Partial<AdminPermissions>,
          actorName,
        });
      } else {
        addOrUpdateTeamMember({
          telegramUserId: targetId,
          name,
          role,
          permissions: payload.permissions as Partial<AdminPermissions>,
          actorName,
        });
      }
      executionResult = `${name} (${role.toUpperCase()}, ID: ${targetId}) tayinlandi.`;
    } else if (item.actionType === "team_remove") {
      const memberId = String(payload.memberId);
      const scopedBotId = typeof payload.botId === "string" && payload.botId ? payload.botId : undefined;
      if (scopedBotId) {
        removeBotTeamMemberById(scopedBotId, memberId);
      } else {
        removeTeamMemberById(memberId, actorName);
      }
      executionResult = `Jamoa a’zosi lavozimidan olindi.`;
    } else if (item.actionType === "update_bot_settings") {
      saveConfigSnapshot(actorName, `AI tasdiqlangan sozlama: ${item.title}`);
      updateBotSettings((payload.patch || {}) as Partial<BotSettings>);
      executionResult = "Bot sozlamalari yangilandi (oldingi holat snapshotga saqlandi).";
    } else if (item.actionType === "bulk_delete_movies") {
      const ids = Array.isArray(payload.movieIds) ? payload.movieIds.map(String) : [];
      for (const id of ids) deleteMovieById(id, actorName);
      executionResult = `${ids.length} ta film katalogdan o‘chirildi.`;
    } else if (item.actionType === "feature_proposal") {
      saveConfigSnapshot(actorName, `AI funksiya taklifi: ${item.title}`);
      if (payload.settingKey) {
        setSettingJson(db, String(payload.settingKey), payload.settingValue ?? true);
      }
      if (payload.botSettingsPatch) {
        updateBotSettings(payload.botSettingsPatch as Partial<BotSettings>);
      }
      executionResult = `Funksiya faollashtirildi: ${item.title}`;
    } else {
      executionResult = `Tasdiqlandi: ${item.title}`;
    }
  }

  const now = Date.now();
  db.prepare(
    "UPDATE moderation_queue SET status = ?, resolved_at = ? WHERE id = ?"
  ).run(decision, now, modId);

  appendLog({
    actionType: "ai",
    actorName,
    actorRole: "founder",
    targetModule: item.targetModule,
    viaAi: true,
    resultStatus: decision,
    summary: `Moderation ${modId} (${item.title}) -> ${decision}: ${executionResult}`,
  });

  return {
    item: { ...item, status: decision, resolvedAt: now },
    executionResult,
  };
}

// ---------- Daily Reports & Notifications (§9, §12) ----------

export function buildAndSaveDailyReport(reportDate?: string): DailyReportRecord {
  const db = getDb();
  const dateKey = reportDate || new Date().toISOString().slice(0, 10);
  const startMs = new Date(`${dateKey}T00:00:00.000Z`).getTime();
  const endMs = startMs + 86400_000;

  const stats = computePlatformStats();
  const dayLogs = db
    .prepare(
      "SELECT action_type, actor_name, actor_role, via_ai, summary, timestamp FROM logs WHERE timestamp >= ? AND timestamp < ? ORDER BY timestamp DESC LIMIT 40"
    )
    .all(startMs, endMs) as Array<{
    action_type: string;
    actor_name: string;
    actor_role: string;
    via_ai: number;
    summary: string;
    timestamp: number;
  }>;

  const moviesAdded = dayLogs.filter(
    (l) => l.action_type === "catalog" && l.summary.includes("qo‘shildi")
  ).length;
  const moviesDeleted = dayLogs.filter(
    (l) => l.action_type === "catalog" && l.summary.includes("o‘chirildi")
  ).length;
  const aiOps = dayLogs.filter((l) => Boolean(l.via_ai)).length;
  const openErrors = getBotErrors().filter((e) => e.status !== "resolved").length;
  const openReports = getUserReports().filter((r) => r.status === "open").length;

  const lines = [
    `📊 CINEROVA — KUNLIK BOSHQARUV HISOBOTI (${dateKey})`,
    "",
    `👥 Foydalanuvchilar: ${stats.totalUsers} (Bugun: +${stats.joinedToday})`,
    `👑 Premium obunachilar: ${stats.premiumUsers}`,
    `🎬 Katalog: ${stats.totalMovies} kino, ${stats.totalSeries} serial (${stats.totalEpisodes} qism)`,
    `💳 Kutilayotgan to‘lovlar: ${stats.pendingPaymentsCount} | Tushum: ${stats.approvedPaymentsRevenue.toLocaleString("ru-RU")} so‘m`,
    `🤖 Shaxsiy botlar: ${stats.activePersonalBotsCount} faol / ${stats.expiredPersonalBotsCount} muddati tugagan`,
    "",
    `🛡 Bugungi boshqaruv faoliyati (${dayLogs.length} amal):`,
    `• Kino qo‘shish: ${moviesAdded} | O‘chirish: ${moviesDeleted} | AI orqali: ${aiOps}`,
    `• Ochiq tizim xatolari: ${openErrors} | Foydalanuvchi shikoyatlari: ${openReports}`,
  ];

  if (dayLogs.length > 0) {
    lines.push("", "📌 Oxirgi muhim amallar:");
    for (const l of dayLogs.slice(0, 6)) {
      lines.push(`• [${l.actor_name}] ${l.summary}`);
    }
  }

  const summaryText = lines.join("\n");
  const statsJson = JSON.stringify({
    ...stats,
    dayLogsCount: dayLogs.length,
    moviesAdded,
    moviesDeleted,
    aiOps,
    openErrors,
    openReports,
  });
  const now = Date.now();
  const existing = db
    .prepare("SELECT sent_to_founder FROM daily_reports WHERE report_date = ?")
    .get(dateKey) as { sent_to_founder: number } | undefined;

  db.prepare(`
    INSERT INTO daily_reports (report_date, summary_text, stats_json, sent_to_founder, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(report_date) DO UPDATE SET
      summary_text = excluded.summary_text,
      stats_json = excluded.stats_json
  `).run(dateKey, summaryText, statsJson, existing?.sent_to_founder ?? 0, now);

  return {
    reportDate: dateKey,
    summaryText,
    statsJson,
    sentToFounder: Boolean(existing?.sent_to_founder),
    createdAt: now,
  };
}

export function getDailyReports(limit = 14): DailyReportRecord[] {
  const rows = getDb()
    .prepare("SELECT * FROM daily_reports ORDER BY report_date DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    reportDate: String(r.report_date),
    summaryText: String(r.summary_text),
    statsJson: String(r.stats_json),
    sentToFounder: Boolean(r.sent_to_founder),
    createdAt: Number(r.created_at),
  }));
}

export function markDailyReportSent(reportDate: string): void {
  getDb()
    .prepare("UPDATE daily_reports SET sent_to_founder = 1 WHERE report_date = ?")
    .run(reportDate);
}

export function markNotificationOnce(params: {
  userId: number;
  notifType: string;
  title: string;
  message: string;
  refKey: string;
}): boolean {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM notifications WHERE ref_key = ?")
    .get(params.refKey);
  if (existing) return false;
  db.prepare(`
    INSERT INTO notifications (id, user_id, notif_type, title, message, ref_key, sent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    params.userId,
    params.notifType,
    params.title,
    params.message,
    params.refKey,
    Date.now()
  );
  return true;
}

export function expireOverduePremiums(): number[] {
  const db = getDb();
  const now = Date.now();
  const overdue = db
    .prepare(
      "SELECT user_id FROM premium WHERE status = 'active' AND expires_at <= ?"
    )
    .all(now) as { user_id: number }[];
  if (overdue.length > 0) {
    db.prepare(
      "UPDATE premium SET status = 'expired' WHERE status = 'active' AND expires_at <= ?"
    ).run(now);
  }
  return overdue.map((r) => r.user_id);
}

export function getExpiringPremiumUsersForReminder(
  daysAhead: 3 | 1
): Array<{ userId: number; planId: string; expiresAt: number }> {
  const now = Date.now();
  const upperBound = now + daysAhead * 86400_000;
  const lowerBound =
    daysAhead === 3 ? now + 1 * 86400_000 : now;
  const rows = getDb()
    .prepare(
      "SELECT user_id, plan_id, expires_at FROM premium WHERE status = 'active' AND expires_at > ? AND expires_at <= ?"
    )
    .all(lowerBound, upperBound) as Array<{
    user_id: number;
    plan_id: string;
    expires_at: number;
  }>;
  return rows.map((r) => ({
    userId: Number(r.user_id),
    planId: String(r.plan_id),
    expiresAt: Number(r.expires_at),
  }));
}

// ---------- /sozlash AI Bot Architect & Full Rebuild Engine ----------

export function isSozlashSessionActive(userId: number): boolean {
  if (!Number.isInteger(userId) || userId <= 0) return false;
  return getSettingJson<boolean>(getDb(), `sozlash_mode:${userId}`, false);
}

export function setSozlashSessionActive(userId: number, active: boolean): void {
  if (!Number.isInteger(userId) || userId <= 0) return;
  const db = getDb();
  if (active) {
    setSettingJson(db, `sozlash_mode:${userId}`, true);
  } else {
    db.prepare("DELETE FROM settings WHERE key = ?").run(`sozlash_mode:${userId}`);
  }
}

export interface SozlashBotSummary {
  botSettings: BotSettings;
  categories: CatalogCategory[];
  customButtons: CustomButtonItem[];
  channels: SponsorChannel[];
  vipPlans: VipPlan[];
  botPages: BotPageItem[];
  botBehaviors: BotBehaviorsConfig;
  moviesCount: number;
  episodesCount: number;
  adsCount: number;
}

export function getSozlashBotSummary(): SozlashBotSummary {
  const movies = getMovies(true);
  const episodesCount = (
    getDb().prepare("SELECT COUNT(*) as cnt FROM episodes").get() as { cnt: number }
  ).cnt;
  return {
    botSettings: getBotSettings(),
    categories: getCategories(),
    customButtons: getCustomButtons("bot-cinerova"),
    channels: getChannels(),
    vipPlans: getVipPlans(),
    botPages: getBotPages(false),
    botBehaviors: getBotBehaviors(),
    moviesCount: movies.length,
    episodesCount,
    adsCount: getAds().length,
  };
}

export interface SozlashRebuildInput {
  actorId: number;
  actorRole: TeamRole;
  actorName?: string;
  resetScope?: "none" | "config_only" | "buttons_and_categories" | "full_zero";
  clearCatalog?: boolean;
  clearChannels?: boolean;
  clearAds?: boolean;
  clearPages?: boolean;
  botSettingsPatch?: Partial<BotSettings>;
  replaceCategories?: boolean;
  categories?: Array<{ id?: string; name: string; description?: string }>;
  replaceButtons?: boolean;
  customButtons?: Array<{
    label: string;
    actionType?: "url" | "message";
    actionValue?: string;
  }>;
  replaceChannels?: boolean;
  channels?: Array<{ username: string; name?: string; inviteLink?: string }>;
  replaceVipPlans?: boolean;
  vipPlans?: Array<{
    id?: string;
    name: string;
    tier?: "vip" | "premium";
    durationDays?: number;
    priceUzs: number;
    durationLabel?: string;
    perks?: string[];
  }>;
  lockArchitecture?: boolean;
  summaryNote?: string;
}

export interface SozlashRebuildResult {
  snapshotId: string;
  resetScope: NonNullable<SozlashRebuildInput["resetScope"]>;
  updatedSettingsKeys: string[];
  skippedLockedKeys: string[];
  categoriesCount: number;
  customButtonsCount: number;
  channelsCount: number;
  vipPlansCount: number;
  removedMoviesCount: number;
  preservedLockedMoviesCount: number;
  preservedLockedChannelsCount: number;
  preservedLockedAdsCount: number;
  architectureLocked: boolean;
  botSettings: BotSettings;
  botPages: BotPageItem[];
  botBehaviors: BotBehaviorsConfig;
}

export function rebuildBotFromZero(input: SozlashRebuildInput): SozlashRebuildResult {
  if (input.actorRole !== "founder" && input.actorRole !== "owner") {
    throw new Error("🔒 /sozlash buyrug‘i faqat Owner vakolati bilan AI orqali ishlaydi.");
  }

  const isFounder = input.actorRole === "founder";
  const visibleActor = isFounder ? "Tizim" : input.actorName?.trim() || "Owner";
  const resetScope = input.resetScope || "config_only";
  const db = getDb();

  // Enforce Founder directives for non-Founder callers BEFORE mutating anything
  if (!isFounder) {
    if (isLockedByFounder("sozlash:bot_architecture")) {
      throw new Error(
        "🛡 Bot arxitekturasi yuqori darajadagi himoyalangan direktiva bilan qulflangan — uni 0 dan qayta tuzish yoki o‘zgartirish mumkin emas."
      );
    }
    if (
      (resetScope === "full_zero" ||
        resetScope === "config_only" ||
        (input.botSettingsPatch && Object.keys(input.botSettingsPatch).length > 0)) &&
      isLockedByFounder("settings:global")
    ) {
      throw new Error(
        "🛡 Botning umumiy sozlamalari tizimning o‘zgarmas direktivasi bilan qulflangan."
      );
    }
    if (input.clearCatalog && isLockedByFounder("catalog:global")) {
      throw new Error(
        "🛡 Katalog yuqori darajadagi himoyalangan direktiva bilan qulflangan — tozalash mumkin emas."
      );
    }
  }

  const snapshot = saveConfigSnapshot(
    visibleActor,
    input.summaryNote || `AI /sozlash (${resetScope})`
  );

  const skippedLockedKeys: string[] = [];
  const updatedSettingsKeys: string[] = [];
  let removedMoviesCount = 0;
  let preservedLockedMoviesCount = 0;
  let preservedLockedChannelsCount = 0;
  let preservedLockedAdsCount = 0;
  let architectureLocked = isLockedByFounder("sozlash:bot_architecture");

  withTransaction(db, () => {
    const currentSettings = getBotSettings();
    const baseSettings: BotSettings =
      resetScope === "full_zero"
        ? { ...INITIAL_BOT_SETTINGS }
        : { ...currentSettings };

    const rawPatch = input.botSettingsPatch || {};
    for (const [k, rawVal] of Object.entries(rawPatch)) {
      if (rawVal === undefined) continue;
      if (!isFounder && isLockedByFounder(`settings:${k}`)) {
        skippedLockedKeys.push(k);
        continue;
      }
      (baseSettings as unknown as Record<string, unknown>)[k] = rawVal;
      updatedSettingsKeys.push(k);
    }

    // Preserve Founder-locked settings keys during full_zero for Owner
    if (resetScope === "full_zero" && !isFounder) {
      for (const k of Object.keys(currentSettings) as Array<keyof BotSettings>) {
        if (isLockedByFounder(`settings:${String(k)}`)) {
          (baseSettings as unknown as Record<string, unknown>)[String(k)] =
            currentSettings[k];
          if (!skippedLockedKeys.includes(String(k))) {
            skippedLockedKeys.push(String(k));
          }
        }
      }
    }

    if (
      !isFounder &&
      Object.keys(rawPatch).length > 0 &&
      updatedSettingsKeys.length === 0 &&
      skippedLockedKeys.length > 0 &&
      !input.categories?.length &&
      !input.customButtons?.length &&
      !input.channels?.length &&
      !input.vipPlans?.length &&
      resetScope !== "full_zero"
    ) {
      throw new Error(
        `🛡 Tanlangan sozlamalar (${skippedLockedKeys.join(", ")}) himoyalangan direktiva bilan qulflangan.`
      );
    }

    if (resetScope === "full_zero" || updatedSettingsKeys.length > 0) {
      setSettingJson(db, "botSettings", baseSettings);
      db.prepare(
        `UPDATE platform_bots
         SET bot_name = ?, bot_username = ?, welcome_message = ?, payment_card_info = ?, support_username = ?
         WHERE id = 'bot-cinerova'`
      ).run(
        baseSettings.botName,
        baseSettings.botUsername,
        baseSettings.welcomeMessage,
        baseSettings.paymentCardInfo,
        baseSettings.supportUsername
      );
    }

    // Categories
    const shouldReplaceCats =
      Boolean(input.replaceCategories) ||
      resetScope === "full_zero" ||
      resetScope === "buttons_and_categories";
    if (shouldReplaceCats) {
      const nextCats =
        Array.isArray(input.categories) && input.categories.length > 0
          ? input.categories
          : resetScope === "full_zero"
            ? INITIAL_CATEGORIES
            : null;
      if (nextCats) {
        db.prepare("DELETE FROM categories").run();
        const catStmt = db.prepare(
          "INSERT OR REPLACE INTO categories (id, name, description) VALUES (?, ?, ?)"
        );
        for (const c of nextCats) {
          const cleanName = String(c.name || "").trim();
          if (!cleanName) continue;
          const slug =
            c.id?.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") ||
            cleanName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "_")
              .replace(/^_+|_+$/g, "") ||
            `cat_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          const desc =
            c.description?.trim() || `${cleanName} bo‘limi uchun filmlar va videolar`;
          catStmt.run(slug, cleanName, desc);
        }
      }
    } else if (Array.isArray(input.categories) && input.categories.length > 0) {
      const catStmt = db.prepare(
        `INSERT INTO categories (id, name, description) VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description`
      );
      for (const c of input.categories) {
        const cleanName = String(c.name || "").trim();
        if (!cleanName) continue;
        const slug =
          c.id?.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") ||
          cleanName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "") ||
          `cat_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const desc =
          c.description?.trim() || `${cleanName} bo‘limi uchun filmlar va videolar`;
        catStmt.run(slug, cleanName, desc);
      }
    }

    // Custom Buttons for primary bot
    const shouldReplaceBtns =
      Boolean(input.replaceButtons) ||
      resetScope === "full_zero" ||
      resetScope === "buttons_and_categories";
    if (shouldReplaceBtns) {
      db.prepare("DELETE FROM custom_buttons WHERE bot_id = 'bot-cinerova'").run();
    }
    if (Array.isArray(input.customButtons) && input.customButtons.length > 0) {
      const existingBtnsCount = (
        db
          .prepare("SELECT COUNT(*) as cnt FROM custom_buttons WHERE bot_id = 'bot-cinerova'")
          .get() as { cnt: number }
      ).cnt;
      const btnStmt = db.prepare(`
        INSERT INTO custom_buttons (id, bot_id, label, action_type, action_value, position, is_active)
        VALUES (?, 'bot-cinerova', ?, ?, ?, ?, 1)
      `);
      input.customButtons.forEach((btn, idx) => {
        const label = String(btn.label || "").trim();
        if (!label) return;
        const rawVal = String(btn.actionValue || label).trim();
        const isUrl =
          btn.actionType === "url" ||
          /^https?:\/\//i.test(rawVal) ||
          rawVal.startsWith("@");
        const cleanType = isUrl ? "url" : "message";
        const cleanVal =
          cleanType === "url"
            ? rawVal.startsWith("@")
              ? `https://t.me/${rawVal.slice(1)}`
              : sanitizeHttpUrl(rawVal) || "https://t.me/CINEROVA_Bot"
            : rawVal;
        btnStmt.run(
          `btn-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
          label,
          cleanType,
          cleanVal,
          existingBtnsCount + idx + 1
        );
      });
    }

    // Channels
    if (input.clearChannels || input.replaceChannels) {
      const allCh = getChannels();
      for (const ch of allCh) {
        const chLocked =
          !isFounder &&
          (isLockedByFounder(`channel:${ch.id}`) ||
            isLockedByFounder(`channel:${ch.username.toLowerCase()}`));
        if (chLocked) {
          preservedLockedChannelsCount += 1;
          continue;
        }
        db.prepare("DELETE FROM channels WHERE id = ?").run(ch.id);
      }
    }
    if (Array.isArray(input.channels) && input.channels.length > 0) {
      const chStmt = db.prepare(`
        INSERT INTO channels (id, name, username, invite_link, is_active, monthly_price_uzs, subscribers_gained)
        VALUES (?, ?, ?, ?, 1, 1000000, 0)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          username = excluded.username,
          invite_link = excluded.invite_link,
          is_active = 1
      `);
      input.channels.forEach((ch, idx) => {
        const rawUser = String(ch.username || "").trim();
        if (!rawUser) return;
        const cleanUser = rawUser.startsWith("@") ? rawUser : `@${rawUser}`;
        const cleanName = String(ch.name || cleanUser.replace(/^@/, "")).trim();
        const existing = getChannels().find(
          (c) => c.username.toLowerCase() === cleanUser.toLowerCase()
        );
        const chId = existing?.id || `ch-${Date.now()}-${idx}`;
        const invite =
          sanitizeHttpUrl(ch.inviteLink) ||
          `https://t.me/${cleanUser.replace(/^@/, "")}`;
        chStmt.run(chId, cleanName, cleanUser, invite);
      });
    }

    // VIP Plans
    if (input.replaceVipPlans || resetScope === "full_zero") {
      const plansToApply =
        Array.isArray(input.vipPlans) && input.vipPlans.length > 0
          ? input.vipPlans
          : resetScope === "full_zero"
            ? INITIAL_VIP_PLANS
            : null;
      if (plansToApply) {
        db.prepare("DELETE FROM premium_plans").run();
        const planStmt = db.prepare(`
          INSERT INTO premium_plans (id, name, tier, duration_days, price_uzs, duration_label, active_subscribers, perks_json)
          VALUES (?, ?, ?, ?, ?, ?, 0, ?)
        `);
        plansToApply.forEach((p, idx) => {
          const days = Math.max(1, Number(p.durationDays) || 30);
          const price = Math.max(1000, Number(p.priceUzs) || 29000);
          const id =
            p.id?.trim() ||
            `vip-${days}-${idx + 1}`;
          const tier = p.tier === "vip" || p.tier === "premium" ? p.tier : "premium";
          const label = p.durationLabel?.trim() || `${days} kun`;
          const perks = Array.isArray(p.perks) && p.perks.length > 0
            ? p.perks
            : [
                "Cheksiz kengaytirilgan qidiruv",
                "100 tagacha sevimli filmlar",
                "Premium katalog va maxsus belgi",
              ];
          planStmt.run(id, p.name.trim(), tier, days, price, label, JSON.stringify(perks));
        });
      }
    } else if (Array.isArray(input.vipPlans) && input.vipPlans.length > 0) {
      const planStmt = db.prepare(`
        INSERT INTO premium_plans (id, name, tier, duration_days, price_uzs, duration_label, active_subscribers, perks_json)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          tier = excluded.tier,
          duration_days = excluded.duration_days,
          price_uzs = excluded.price_uzs,
          duration_label = excluded.duration_label,
          perks_json = excluded.perks_json
      `);
      input.vipPlans.forEach((p, idx) => {
        const days = Math.max(1, Number(p.durationDays) || 30);
        const price = Math.max(1000, Number(p.priceUzs) || 29000);
        const id = p.id?.trim() || `vip-${days}`;
        const tier = p.tier === "vip" || p.tier === "premium" ? p.tier : "premium";
        const label = p.durationLabel?.trim() || `${days} kun`;
        const perks =
          Array.isArray(p.perks) && p.perks.length > 0
            ? p.perks
            : ["Premium katalog va kengaytirilgan qidiruv"];
        planStmt.run(
          id || `vip-${Date.now()}-${idx}`,
          p.name.trim(),
          tier,
          days,
          price,
          label,
          JSON.stringify(perks)
        );
      });
    }

    // Optional Catalog Wipe (respects Founder-locked movies for Owner; never deletes Founder)
    if (input.clearCatalog) {
      const allMovies = getMovies(true);
      const lockedIds = getLockedMovieIdsByFounder();
      for (const mv of allMovies) {
        if (!isFounder && lockedIds.has(mv.id)) {
          preservedLockedMoviesCount += 1;
          continue;
        }
        db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(mv.code);
        db.prepare("DELETE FROM history WHERE movie_code = ?").run(mv.code);
        db.prepare("DELETE FROM movies WHERE id = ?").run(mv.id);
        removedMoviesCount += 1;
      }
    }

    // Optional Ads Wipe (respects Founder-locked ads for Owner)
    if (input.clearAds) {
      const allAds = getAds();
      for (const ad of allAds) {
        if (!isFounder && isLockedByFounder(`ad:${ad.id}`)) {
          preservedLockedAdsCount += 1;
          continue;
        }
        db.prepare("DELETE FROM ads WHERE id = ?").run(ad.id);
      }
    }

    // Founder auto-locks for settings keys & optional global architecture lock
    if (isFounder) {
      for (const k of updatedSettingsKeys) {
        recordFounderDirective(
          `settings:${k}`,
          `Sozlama «${k}» = ${JSON.stringify((baseSettings as unknown as Record<string, unknown>)[k])} (/sozlash orqali himoyalangan)`,
          (baseSettings as unknown as Record<string, unknown>)[k]
        );
      }
      if (input.lockArchitecture) {
        recordFounderDirective(
          "sozlash:bot_architecture",
          input.summaryNote || "Bot arxitekturasi va 0 dan tuzilgan sozlamalar himoyalangan"
        );
        architectureLocked = true;
      }
    }

    appendLog({
      actionType: "bot",
      actorId: input.actorId,
      actorName: visibleActor,
      actorRole: isFounder ? "system" : "owner",
      command: "/sozlash",
      targetModule: "bot_architecture",
      viaAi: true,
      resultStatus: "ok",
      summary: `AI /sozlash (${resetScope}): ${updatedSettingsKeys.length} sozlama, ${getCategories().length} kategoriya, ${getCustomButtons("bot-cinerova").length} tugma yangilandi (snapshot: ${snapshot.id})`,
    });
  });

  return {
    snapshotId: snapshot.id,
    resetScope,
    updatedSettingsKeys,
    skippedLockedKeys,
    categoriesCount: getCategories().length,
    customButtonsCount: getCustomButtons("bot-cinerova").length,
    channelsCount: getChannels().length,
    vipPlansCount: getVipPlans().length,
    removedMoviesCount,
    preservedLockedMoviesCount,
    preservedLockedChannelsCount,
    preservedLockedAdsCount,
    architectureLocked,
    botSettings: getBotSettings(),
    botPages: getBotPages(false),
    botBehaviors: getBotBehaviors(),
  };
}

// ---------- Dynamic Bot Pages, Custom Behaviors & Smart Part Auto-Grouping ----------

export const INITIAL_BOT_BEHAVIORS: BotBehaviorsConfig = {
  movieAddFlow: "category_buttons",
  autoGroupPartsByTitle: true,
  skipWelcomeBanner: true,
  hiddenReplyButtons: [],
  startButtonText: "🚀 Boşlaş",
  mainMenuHeader:
    "🎬 <b>CINEROVA Asosiy Menyusi</b>\nFilm kodi (masalan: <code>101</code>) yoki nomini yozing yoxud pastdagi bölimlardan birini tanlang:",
  buttonOverrides: {},
  customModules: [],
  aiDirectivesNote: "",
};

export function getBotBehaviors(): BotBehaviorsConfig {
  const stored = getSettingJson<Partial<BotBehaviorsConfig>>(
    getDb(),
    "bot_behaviors",
    {}
  );
  return {
    ...INITIAL_BOT_BEHAVIORS,
    ...stored,
    skipWelcomeBanner:
      typeof stored.skipWelcomeBanner === "boolean"
        ? stored.skipWelcomeBanner
        : INITIAL_BOT_BEHAVIORS.skipWelcomeBanner,
    hiddenReplyButtons: Array.isArray(stored.hiddenReplyButtons)
      ? stored.hiddenReplyButtons.map((s) => String(s).trim()).filter(Boolean)
      : [],
    buttonOverrides: {
      ...INITIAL_BOT_BEHAVIORS.buttonOverrides,
      ...(stored.buttonOverrides || {}),
    },
    customModules: Array.isArray(stored.customModules)
      ? stored.customModules
      : [],
  };
}

export function updateBotBehaviors(
  patch: Partial<BotBehaviorsConfig>,
  actorRole: TeamRole = "owner",
  actorName = "Owner"
): BotBehaviorsConfig {
  const isFounder = actorRole === "founder";
  if (!isFounder && isLockedByFounder("behavior:global")) {
    throw new Error(
      "🛡 Botning içki xatti-harakat qoidalari tizim direktivasi bilan himoyalangan."
    );
  }
  const db = getDb();
  const current = getBotBehaviors();
  const next: BotBehaviorsConfig = {
    ...current,
    ...patch,
    skipWelcomeBanner:
      typeof patch.skipWelcomeBanner === "boolean"
        ? patch.skipWelcomeBanner
        : Boolean(current.skipWelcomeBanner),
    hiddenReplyButtons: Array.isArray(patch.hiddenReplyButtons)
      ? Array.from(
          new Set(patch.hiddenReplyButtons.map((s) => String(s).trim()).filter(Boolean))
        )
      : current.hiddenReplyButtons || [],
    buttonOverrides: {
      ...current.buttonOverrides,
      ...(patch.buttonOverrides || {}),
    },
    customModules: Array.isArray(patch.customModules)
      ? patch.customModules
      : current.customModules,
  };
  setSettingJson(db, "bot_behaviors", next);
  if (isFounder) {
    recordFounderDirective(
      "behavior:global",
      `Bot xatti-harakati yangilangan (${patch.movieAddFlow || "custom"})`,
      next
    );
  }
  appendLog({
    actionType: "bot",
    actorName: isFounder ? "Tizim" : actorName,
    actorRole: isFounder ? "system" : actorRole,
    command: "manage_bot_behavior",
    targetModule: "bot_behaviors",
    viaAi: true,
    resultStatus: "ok",
    summary: `Bot xatti-harakati yangilandi (oqim: ${next.movieAddFlow}, avto-guruhlash: ${next.autoGroupPartsByTitle ? "yoqilgan" : "öçirilgan"}, banner öçirilgan: ${next.skipWelcomeBanner ? "ha" : "yöq"})`,
  });
  return next;
}

function rowToBotPage(r: Record<string, unknown>): BotPageItem {
  let buttons: BotPageButton[] = [];
  try {
    const parsed = JSON.parse(String(r.buttons_json || "[]"));
    if (Array.isArray(parsed)) buttons = parsed;
  } catch {
    buttons = [];
  }
  const placementRaw = String(r.menu_placement || "reply_keyboard");
  const menuPlacement: BotPageItem["menuPlacement"] =
    placementRaw === "inline_start" ||
    placementRaw === "both" ||
    placementRaw === "hidden"
      ? placementRaw
      : "reply_keyboard";

  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    buttonLabel: String(r.button_label),
    command: r.command ? String(r.command) : undefined,
    menuPlacement,
    contentHtml: String(r.content_html),
    mediaUrl: r.media_url ? String(r.media_url) : undefined,
    buttons,
    position: Number(r.position) || 1,
    isActive: Boolean(r.is_active),
    createdByRole: r.created_by_role ? String(r.created_by_role) : undefined,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

export function getBotPages(activeOnly = false): BotPageItem[] {
  const db = getDb();
  const rows = (activeOnly
    ? db
        .prepare("SELECT * FROM bot_pages WHERE is_active = 1 ORDER BY position ASC, created_at ASC")
        .all()
    : db
        .prepare("SELECT * FROM bot_pages ORDER BY position ASC, created_at ASC")
        .all()) as Record<string, unknown>[];
  return rows.map(rowToBotPage);
}

export function getBotPageBySlugOrCommand(query: string): BotPageItem | null {
  const q = query.trim();
  if (!q) return null;
  const qNorm = normalizeUzbekForMatch(q);
  const cleanSlug = qNorm
    .replace(/^\//, "")
    .replace(/@\w+$/, "")
    .replace(/[^a-z0-9_-]/g, "");
  const all = getBotPages(true);
  return (
    all.find(
      (p) =>
        p.slug.toLowerCase() === q.toLowerCase() ||
        p.slug.toLowerCase() === cleanSlug ||
        (p.command && p.command.toLowerCase() === q.toLowerCase()) ||
        p.buttonLabel.toLowerCase() === q.toLowerCase() ||
        p.title.toLowerCase() === q.toLowerCase() ||
        normalizeUzbekForMatch(p.buttonLabel) === qNorm ||
        normalizeUzbekForMatch(p.title) === qNorm
    ) || null
  );
}

export function upsertBotPage(
  input: {
    id?: string;
    slug?: string;
    title: string;
    buttonLabel?: string;
    command?: string;
    menuPlacement?: BotPageItem["menuPlacement"];
    contentHtml: string;
    mediaUrl?: string;
    buttons?: BotPageButton[];
    position?: number;
    isActive?: boolean;
  },
  actorRole: TeamRole = "owner",
  actorName = "Owner"
): BotPageItem {
  const db = getDb();
  const title = input.title.trim();
  if (!title) throw new Error("Sahifa sarlavhasi majburiy.");
  const slug =
    (input.slug || title)
      .toLowerCase()
      .replace(/^\//, "")
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || `page_${Date.now()}`;

  const isFounder = actorRole === "founder";
  if (!isFounder && (isLockedByFounder(`page:${slug}`) || isLockedByFounder("pages:global"))) {
    throw new Error(
      `🛡 «${title}» sahifasi tizimning himoyalangan direktivasi bilan qulflangan — uni o‘zgartirish mumkin emas.`
    );
  }

  const existing = db
    .prepare("SELECT * FROM bot_pages WHERE slug = ?")
    .get(slug) as Record<string, unknown> | undefined;
  const now = Date.now();
  const id = existing ? String(existing.id) : input.id || `page-${slug}-${now}`;
  const buttonLabel = (input.buttonLabel || title).trim().slice(0, 48);
  const rawCmd = input.command?.trim();
  const command = rawCmd
    ? rawCmd.startsWith("/")
      ? rawCmd.split(/\s+/)[0].toLowerCase()
      : `/${rawCmd.split(/\s+/)[0].toLowerCase()}`
    : `/${slug}`;
  const placement: BotPageItem["menuPlacement"] =
    input.menuPlacement === "inline_start" ||
    input.menuPlacement === "both" ||
    input.menuPlacement === "hidden"
      ? input.menuPlacement
      : "reply_keyboard";
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM bot_pages").get() as {
    cnt: number;
  };
  const position =
    typeof input.position === "number"
      ? input.position
      : existing
        ? Number(existing.position)
        : countRow.cnt + 1;
  const buttons = Array.isArray(input.buttons) ? input.buttons : [];

  db.prepare(`
    INSERT INTO bot_pages (
      id, slug, title, button_label, command, menu_placement, content_html,
      media_url, buttons_json, position, is_active, created_by_role, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      button_label = excluded.button_label,
      command = excluded.command,
      menu_placement = excluded.menu_placement,
      content_html = excluded.content_html,
      media_url = excluded.media_url,
      buttons_json = excluded.buttons_json,
      position = excluded.position,
      is_active = excluded.is_active,
      updated_at = excluded.updated_at
  `).run(
    id,
    slug,
    title,
    buttonLabel,
    command,
    placement,
    input.contentHtml.trim(),
    sanitizeHttpUrl(input.mediaUrl) ?? null,
    JSON.stringify(buttons),
    position,
    input.isActive === false ? 0 : 1,
    actorRole,
    existing ? Number(existing.created_at) : now,
    now
  );

  if (isFounder) {
    recordFounderDirective(
      `page:${slug}`,
      `Bot sahifasi «${title}» (${command}) himoyalangan`
    );
  }
  appendLog({
    actionType: "bot",
    actorName: isFounder ? "Tizim" : actorName,
    actorRole: isFounder ? "system" : actorRole,
    command: "manage_bot_page",
    targetModule: "bot_pages",
    viaAi: true,
    resultStatus: "ok",
    summary: `Bot sahifasi ${existing ? "yangilandi" : "yaratildi"}: ${title} (${command})`,
  });

  const saved = db.prepare("SELECT * FROM bot_pages WHERE slug = ?").get(slug) as Record<
    string,
    unknown
  >;
  return rowToBotPage(saved);
}

export function deleteBotPage(
  slugOrId: string,
  actorRole: TeamRole = "owner",
  actorName = "Owner"
): BotPageItem | null {
  const db = getDb();
  const clean = slugOrId.trim().replace(/^\//, "");
  const row = db
    .prepare("SELECT * FROM bot_pages WHERE slug = ? OR id = ? OR LOWER(title) = LOWER(?)")
    .get(clean, slugOrId.trim(), slugOrId.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  const page = rowToBotPage(row);
  const isFounder = actorRole === "founder";
  if (!isFounder && (isLockedByFounder(`page:${page.slug}`) || isLockedByFounder("pages:global"))) {
    throw new Error(
      `🛡 «${page.title}» sahifasi tizimning himoyalangan direktivasi bilan qulflangan — o‘chirib bo‘lmaydi.`
    );
  }
  db.prepare("DELETE FROM bot_pages WHERE id = ?").run(page.id);
  appendLog({
    actionType: "bot",
    actorName: isFounder ? "Tizim" : actorName,
    actorRole: isFounder ? "system" : actorRole,
    command: "manage_bot_page",
    targetModule: "bot_pages",
    viaAi: true,
    resultStatus: "ok",
    summary: `Bot sahifasi o‘chirildi: ${page.title} (${page.command || page.slug})`,
  });
  return page;
}

export function findCategoryByIdOrName(idOrName: string): CatalogCategory | null {
  const clean = normalizeUzbekForMatch(idOrName || "");
  if (!clean) return null;
  const all = getCategories();
  return (
    all.find((c) => c.id.toLowerCase() === idOrName.trim().toLowerCase()) ||
    all.find((c) => normalizeUzbekForMatch(c.name) === clean) ||
    all.find((c) => normalizeUzbekForMatch(c.name).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim() === clean) ||
    null
  );
}

export function updateCategory(
  idOrName: string,
  patch: {
    name?: string;
    description?: string;
    parentId?: string | null;
    isHidden?: boolean;
    sortOrder?: number;
  }
): CatalogCategory | null {
  const db = getDb();
  const existing = findCategoryByIdOrName(idOrName);
  if (!existing) return null;
  const nextName = patch.name?.trim() || existing.name;
  const nextDesc = patch.description?.trim() || existing.description;
  let nextParentId: string | null = existing.parentId ?? null;
  if (patch.parentId !== undefined) {
    if (patch.parentId === null || patch.parentId.trim() === "") {
      nextParentId = null;
    } else {
      const parentCat = findCategoryByIdOrName(patch.parentId);
      nextParentId = parentCat && parentCat.id !== existing.id ? parentCat.id : null;
    }
  }
  const nextHidden =
    patch.isHidden !== undefined ? Boolean(patch.isHidden) : Boolean(existing.isHidden);
  const nextSortOrder =
    patch.sortOrder !== undefined ? Math.floor(patch.sortOrder) : existing.sortOrder ?? 0;

  db.prepare(
    "UPDATE categories SET name = ?, description = ?, parent_id = ?, is_hidden = ?, sort_order = ? WHERE id = ?"
  ).run(nextName, nextDesc, nextParentId, nextHidden ? 1 : 0, nextSortOrder, existing.id);

  if (patch.isHidden !== undefined) {
    db.prepare("UPDATE movies SET is_hidden_section = ? WHERE category_id = ?").run(
      nextHidden ? 1 : 0,
      existing.id
    );
  }
  return {
    id: existing.id,
    name: nextName,
    description: nextDesc,
    parentId: nextParentId,
    isHidden: nextHidden,
    sortOrder: nextSortOrder,
  };
}

export function setCategoryHidden(
  idOrName: string,
  isHidden: boolean
): CatalogCategory | null {
  return updateCategory(idOrName, { isHidden });
}

export function renameCategory(
  idOrName: string,
  newName: string,
  newDescription?: string
): CatalogCategory | null {
  return updateCategory(idOrName, { name: newName, description: newDescription });
}

export function deleteCategory(idOrName: string): CatalogCategory | null {
  const db = getDb();
  const all = getCategories();
  const existing = findCategoryByIdOrName(idOrName);
  if (!existing) return null;
  if (all.length <= 1) {
    throw new Error("Katalogda kamida bitta kategoriya qolishi kerak.");
  }
  const fallbackCat = all.find((c) => c.id !== existing.id)!;
  withTransaction(db, () => {
    db.prepare("UPDATE categories SET parent_id = NULL WHERE parent_id = ?").run(
      existing.id
    );
    db.prepare("UPDATE movies SET category_id = ? WHERE category_id = ?").run(
      fallbackCat.id,
      existing.id
    );
    db.prepare("DELETE FROM categories WHERE id = ?").run(existing.id);
  });
  return existing;
}

export function upsertVipPlan(input: {
  id?: string;
  name: string;
  tier?: "vip" | "premium";
  durationDays?: number;
  priceUzs: number;
  durationLabel?: string;
  perks?: string[];
}): VipPlan {
  const db = getDb();
  const days = Math.max(1, Number(input.durationDays) || 30);
  const price = Math.max(1000, Number(input.priceUzs) || 29000);
  const id = input.id?.trim() || `vip-${days}-${Date.now().toString().slice(-4)}`;
  const tier = input.tier === "vip" || input.tier === "premium" ? input.tier : "premium";
  const label = input.durationLabel?.trim() || `${days} kun`;
  const perks =
    Array.isArray(input.perks) && input.perks.length > 0
      ? input.perks
      : [
          "Cheksiz kengaytirilgan qidiruv",
          "100 tagacha sevimli filmlar",
          "Premium katalog va maxsus belgi",
        ];
  db.prepare(`
    INSERT INTO premium_plans (id, name, tier, duration_days, price_uzs, duration_label, active_subscribers, perks_json)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      tier = excluded.tier,
      duration_days = excluded.duration_days,
      price_uzs = excluded.price_uzs,
      duration_label = excluded.duration_label,
      perks_json = excluded.perks_json
  `).run(id, input.name.trim(), tier, days, price, label, JSON.stringify(perks));
  return getVipPlans().find((p) => p.id === id)!;
}

export function deleteVipPlan(idOrName: string): VipPlan | null {
  const existing = getVipPlans().find(
    (p) =>
      p.id.toLowerCase() === idOrName.trim().toLowerCase() ||
      p.name.toLowerCase() === idOrName.trim().toLowerCase()
  );
  if (!existing) return null;
  getDb().prepare("DELETE FROM premium_plans WHERE id = ?").run(existing.id);
  return existing;
}

const KNOWN_ANIMATED_TITLES_RE =
  /\b(?:hayvonlar\s+shahri|hayvonlar\s+şahri|zootopia|zootropolis|zveropolis|shrek|şrek|muzlik\s+davri|ice\s+age|madagaskar|madagascar|kung[\s-]*fu\s+panda|moana|ratatuy|ratatouille|enkanto|encanto|boshqotirma|boşqotirma|inside\s+out|qizil\s+panda|turning\s+red|luka|luca|koko|coco|valli|wall[\s-]*e|ralf|wreck[\s-]*it\s+ralph|rio|nemo|finding\s+nemo|finding\s+dory|yaxshi\s+bolaman|yaxşi\s+bölaman|despicable\s+me|minionlar|minions|bola\s+boss|boss\s+baby|muz\s+yurak|muzyurak|frozen|ajdahoni\s+orgatish|ajdahoni\s+örgatiş|how\s+to\s+train\s+your\s+dragon|qirol\s+sher|qirol\s+şer|lion\s+king|aladdin|mulan|bambi|tarzan|zoluska|zoluşka|cinderella|rapunzel|tangled|avtomobillar|oyinchoqlar\s+tarixi|öyinçoqlar\s+tarixi|toy\s+story|maxluqlar\s+korporatsiyasi|maxluqlar\s+universiteti|monsters\s+inc|uchan\s+uy|uçan\s+uy|garfield|garfild|trolls|trollar|elementar|elemental|yomon\s+bolalar|the\s+bad\s+guys|nimona|etik\s+kiygan\s+mushuk|etik\s+kiygan\s+muşuk|puss\s+in\s+boots|big\s+hero\s+6|qahramonlar\s+shahri|qahramonlar\s+şahri|megamind|krudslar|croods|smurfs|smurflar|spongebob|tom\s+va\s+jerri|tom\s+and\s+jerry|masha\s+va\s+ayiq|maşa\s+va\s+ayiq|fiksiklar|smeshariki|uch\s+bahodir|uç\s+bahodir|qor\s+malikasi|alvin\s+va\s+burunduqlar|monstrlar\s+kanikuli|hotel\s+transilvaniya|hotel\s+transylvania|grinch|grinç|garoyib\s+oila|super\s+oila|incredibles|spider[\s-]*verse|olamlar\s+orqali|migration|soul|onward|pinokkio|pinocchio|dumbo|simba|merida|koralina|coraline|happy\s+feet|angry\s+birds|barboskinlar|nu\s+pogodi|mavzular|barbi|barbie|kuzgun|malika\s+va\s+qurbaqa|sultan\s+va\s+zoluşka|delfin|baliqcha|bo\s+va\s+pufak|pingvinlar|hayot\s+sirlari|uy\s+hayvonlari|sing\s+2|qoshiq\s+2|qöşiq\s+2|luca|wish|istak\s+2023|elementarlar|qora\s+mushuk\s+va\s+xonqizi|ledi\s+bag|super\s+kot|chayqa|boʻri|mavjudot)\b/i;

export function dedupeRepeatedTitlePrefix(rawTitle: string, baseTitle?: string): string {
  let out = String(rawTitle || "").trim();
  if (!out) return "";
  // Collapse exact repeated colon segments: "Hayvonlar şahri: Hayvonlar şahri: Hayvonlar şahri 2" -> "Hayvonlar şahri 2"
  const parts = out
    .split(/\s*:\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const deduped: string[] = [];
    for (const part of parts) {
      const pNorm = normalizeUzbekForMatch(part);
      const prevNorm = deduped.length > 0 ? normalizeUzbekForMatch(deduped[deduped.length - 1]) : "";
      if (prevNorm && (pNorm === prevNorm || pNorm.startsWith(`${prevNorm} `))) {
        if (pNorm.length > prevNorm.length) {
          deduped[deduped.length - 1] = part;
        }
        continue;
      }
      deduped.push(part);
    }
    out = deduped.join(": ");
  }
  if (baseTitle) {
    const bEsc = baseTitle.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const dupRe = new RegExp(`^(${bEsc})\\s*[:\\-]\\s*(${bEsc}(?:\\s|$))`, "i");
    while (dupRe.test(out)) {
      out = out.replace(dupRe, "$2").trim();
    }
  }
  return out;
}

export function isCartoonOrMultfilmText(text: string): boolean {
  const norm = normalizeUzbekForMatch(text || "");
  if (
    /\b(?:multfilm|multfilmlar|multik|multserial|animatsi[ya]?|animation|animated|cartoon|pixar|disney|dreamworks|illumination|soyuzmultfilm)\b/i.test(
      norm
    )
  ) {
    return true;
  }
  return KNOWN_ANIMATED_TITLES_RE.test(norm);
}

const KNOWN_SERIES_PREFIX_MAP: Array<{ keys: string[]; canonical: string }> = [
  { keys: ["taxtlar oyini", "game of thrones"], canonical: "Taxtlar o‘yini" },
  { keys: ["ajdar uyi", "house of the dragon"], canonical: "Ajdar uyi" },
  { keys: ["kurtlar vadisi", "qashqirlar makoni", "qasqirlar makoni"], canonical: "Qashqirlar makoni" },
  { keys: ["qora niyat", "yasak elma"], canonical: "Qora niyat" },
  { keys: ["muhtasham yuz yil", "muhtasam yuz yil"], canonical: "Muhtasham yuz yil" },
  { keys: ["ertugrul", "tirilish ertugrul"], canonical: "Tirilish: Ertuğrul" },
  { keys: ["kurulus osman", "hukmdor usmon"], canonical: "Hukmdor Usmon" },
  { keys: ["breaking bad", "ogir jinoyatlar", "egrilik sari"], canonical: "Egrilik sari" },
  {
    keys: [
      "wednesday",
      "uenzdey",
      "uenzdey wednesday",
      "venzdey",
      "venzdey adamslar oilasi",
      "venzdey addamslar oilasi",
      "uenzdey adamslar oilasi",
      "wednesday addams",
    ],
    canonical: "Uenzdey",
  },
  { keys: ["stranger things", "galati narsalar"], canonical: "G‘alati narsalar" },
  { keys: ["squid game", "kalmar oyini", "kalmarlar oyini"], canonical: "Kalmar o‘yini" },
  { keys: ["money heist", "qogoz bino"], canonical: "Qog‘oz bino" },
  { keys: ["prison break", "panjara ortida"], canonical: "Panjara ortida" },
  { keys: ["sherlock", "sherlok", "shelock holmes", "sherlock holmes", "sherlok holmes", "sherlok xolms"], canonical: "Sherlok Xolms" },
  { keys: ["peaky blinders", "otkir soyabonlilar"], canonical: "O‘tkir soyabonlilar" },
  { keys: ["the last of us", "bizdan songgilar"], canonical: "Bizdan so‘nggilar" },
  { keys: ["iztopar afsonasi"], canonical: "Iztopar afsonasi" },
  { keys: ["uzuklar hukmdori qudrat uzuklari", "uzuklar hukmdori"], canonical: "Uzuklar hukmdori: Qudrat uzuklari" },
  { keys: ["spartak", "spartacus"], canonical: "Spartak" },
  { keys: ["vikinglar", "vikings"], canonical: "Vikinglar" },
  { keys: ["borsa kelmas"], canonical: "Borsa kelmas" },
  { keys: ["merlin"], canonical: "Merlin" },
  { keys: ["loki"], canonical: "Loki" },
  { keys: ["jodugar", "the witcher", "witcher"], canonical: "Jodugar" },
  { keys: ["vanda vijin", "vanda vijn", "vanda va vijin", "wandavision", "wanda vision"], canonical: "Vanda Vijin" },
];

export function isKnownSeriesTitle(title: string): boolean {
  const norm = normalizeTitleKey(title || "");
  if (!norm) return false;
  return KNOWN_SERIES_PREFIX_MAP.some((entry) =>
    entry.keys.some((k) => norm === k || norm.startsWith(`${k} `))
  );
}

export function extractSeriesPrefixIfSubtitle(
  rawTitle: string,
  existingMovies?: MovieItem[]
): { prefixTitle: string; episodeSubtitle?: string; matchedKnown: boolean; matchedExistingSeries: boolean } {
  const cleaned = (rawTitle || "").trim();
  const pool = existingMovies ?? [];

  // Handle parenthetical subtitles on known or existing series: e.g. "Iztopar Afsonasi (Malika...)"
  const parenMatch = cleaned.match(/^(.{3,}?)\s*\(([^()]{2,80})\)\s*$/);
  if (parenMatch?.[1] && parenMatch?.[2]) {
    const outer = parenMatch[1].trim();
    const inner = parenMatch[2].trim();
    const outerNorm = normalizeTitleKey(outer);
    const knownOuter = KNOWN_SERIES_PREFIX_MAP.find((entry) =>
      entry.keys.some((k) => outerNorm === k)
    );
    if (knownOuter) {
      return {
        prefixTitle: knownOuter.canonical,
        episodeSubtitle: inner,
        matchedKnown: true,
        matchedExistingSeries: false,
      };
    }
    const existingOuter = pool.find(
      (m) => m.categoryId === "serial" && normalizeTitleKey(m.title) === outerNorm
    );
    if (existingOuter) {
      return {
        prefixTitle: existingOuter.title,
        episodeSubtitle: inner,
        matchedKnown: false,
        matchedExistingSeries: true,
      };
    }
  }

  // Handle exact known series match or known series prefix separated by space (e.g. "Uzuklar hukmdori Qudrat uzuklari")
  const fullNorm = normalizeTitleKey(cleaned);
  const exactKnown = KNOWN_SERIES_PREFIX_MAP.find((entry) =>
    entry.keys.some((k) => fullNorm === k)
  );
  if (exactKnown) {
    return {
      prefixTitle: exactKnown.canonical,
      matchedKnown: true,
      matchedExistingSeries: false,
    };
  }

  const sepMatch = cleaned.match(/^(.{3,}?)\s*[-–—:]\s*(.{2,})$/);
  if (!sepMatch?.[1] || !sepMatch?.[2]) {
    const knownPrefixEntry = KNOWN_SERIES_PREFIX_MAP.find((entry) =>
      entry.keys.some((k) => fullNorm.startsWith(`${k} `))
    );
    if (knownPrefixEntry) {
      return {
        prefixTitle: knownPrefixEntry.canonical,
        matchedKnown: true,
        matchedExistingSeries: false,
      };
    }
    return {
      prefixTitle: cleaned,
      matchedKnown: false,
      matchedExistingSeries: false,
    };
  }
  const candidatePrefix = sepMatch[1].trim();
  const candidateSubtitle = sepMatch[2].trim();
  // Do not treat numbered movie sequels like "Kingsman 2: Oltin halqa" as series unless known or already in 'serial'
  const prefixNorm = normalizeTitleKey(candidatePrefix);

  const knownMatch = KNOWN_SERIES_PREFIX_MAP.find((entry) =>
    entry.keys.some((k) => prefixNorm === k)
  );
  if (knownMatch) {
    return {
      prefixTitle: knownMatch.canonical,
      episodeSubtitle: candidateSubtitle,
      matchedKnown: true,
      matchedExistingSeries: false,
    };
  }

  const existingSeries = pool.find(
    (m) => m.categoryId === "serial" && normalizeTitleKey(m.title) === prefixNorm
  );
  if (existingSeries) {
    return {
      prefixTitle: existingSeries.title,
      episodeSubtitle: candidateSubtitle,
      matchedKnown: false,
      matchedExistingSeries: true,
    };
  }

  return {
    prefixTitle: cleaned,
    matchedKnown: false,
    matchedExistingSeries: false,
  };
}

function reorganizeSplitSeriesEntries(db: DatabaseSync): void {
  const rows = db
    .prepare("SELECT * FROM movies WHERE COALESCE(is_hidden_section, 0) = 0 ORDER BY created_at ASC")
    .all() as Record<string, unknown>[];
  const movies = rows.map(rowToMovie);

  const groups = new Map<
    string,
    { canonicalTitle: string; entries: Array<{ movie: MovieItem; subtitle?: string }> }
  >();

  for (const m of movies) {
    const split = extractSeriesPrefixIfSubtitle(m.title, movies);
    if (!split.matchedKnown) continue;
    const key = normalizeTitleKey(split.prefixTitle);
    const list = groups.get(key) ?? { canonicalTitle: split.prefixTitle, entries: [] };
    if (m.categoryId === "serial" && !split.episodeSubtitle) {
      list.canonicalTitle = m.title;
    }
    list.entries.push({ movie: m, subtitle: split.episodeSubtitle });
    groups.set(key, list);
  }

  for (const [, group] of groups) {
    if (group.entries.length < 2) {
      const only = group.entries[0];
      if (only && only.movie.categoryId !== "serial") {
        db.prepare("UPDATE movies SET category_id = 'serial', updated_at = ? WHERE id = ?").run(
          Date.now(),
          only.movie.id
        );
      }
      continue;
    }

    // Choose existing 'serial' entry or earliest created entry as the parent series
    const sorted = [...group.entries].sort(
      (a, b) =>
        (a.movie.categoryId === "serial" ? 0 : 1) - (b.movie.categoryId === "serial" ? 0 : 1) ||
        (a.movie.createdAt || 0) - (b.movie.createdAt || 0)
    );
    const parent = sorted[0].movie;
    const parentSub = sorted[0].subtitle;
    const now = Date.now();

    withTransaction(db, () => {
      db.prepare(
        "UPDATE movies SET title = ?, category_id = 'serial', updated_at = ? WHERE id = ?"
      ).run(group.canonicalTitle, now, parent.id);

      db.prepare(
        "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, 1, '1-fasl', ?)"
      ).run(`sea-${parent.id}-1`, parent.id, now);
      const seaRow = db
        .prepare("SELECT id FROM series_seasons WHERE series_id = ? AND season_number = 1")
        .get(parent.id) as { id: string } | undefined;
      const seasonId = seaRow?.id ?? `sea-${parent.id}-1`;

      let epNum = 1;
      const existingEps = getEpisodes(parent.id, true);
      if (existingEps.length > 0) {
        epNum = existingEps.reduce((mx, e) => Math.max(mx, e.episodeNumber), 0) + 1;
      } else if (parent.telegramFileId || parent.videoUrl) {
        const epCode = generateNextUniqueMovieCode();
        db.prepare(
          `INSERT INTO episodes (id, movie_id, season_id, season, episode_number, title, code, video_file_id, file_unique_id, video_url, file_name, caption, duration_min, access_tier, is_published, created_at)
           VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          `ep-${parent.id}-1-${epNum}-${now}`,
          parent.id,
          seasonId,
          epNum,
          parentSub || `${epNum}-qism`,
          epCode,
          parent.telegramFileId ?? null,
          parent.fileUniqueId ?? null,
          parent.videoUrl ?? null,
          parent.fileName ?? null,
          parent.caption ?? null,
          parent.durationMin || 50,
          parent.accessTier || "free",
          parent.isPublished === false ? 0 : 1,
          parent.createdAt || now
        );
        epNum++;
      }

      for (let i = 1; i < sorted.length; i++) {
        const item = sorted[i];
        const m = item.movie;
        const childEps = getEpisodes(m.id, true);
        if (childEps.length > 0) {
          for (const cep of childEps) {
            db.prepare(
              "UPDATE episodes SET movie_id = ?, season_id = ?, episode_number = ?, title = ? WHERE id = ?"
            ).run(
              parent.id,
              seasonId,
              epNum,
              item.subtitle || cep.title || `${epNum}-qism`,
              cep.id
            );
            epNum++;
          }
        } else if (m.telegramFileId || m.videoUrl) {
          const epCode = generateNextUniqueMovieCode();
          db.prepare(
            `INSERT INTO episodes (id, movie_id, season_id, season, episode_number, title, code, video_file_id, file_unique_id, video_url, file_name, caption, duration_min, access_tier, is_published, created_at)
             VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            `ep-${parent.id}-1-${epNum}-${now}-${i}`,
            parent.id,
            seasonId,
            epNum,
            item.subtitle || `${epNum}-qism`,
            epCode,
            m.telegramFileId ?? null,
            m.fileUniqueId ?? null,
            m.videoUrl ?? null,
            m.fileName ?? null,
            m.caption ?? null,
            m.durationMin || 50,
            m.accessTier || "free",
            m.isPublished === false ? 0 : 1,
            m.createdAt || now
          );
          epNum++;
        }
        db.prepare("DELETE FROM movies WHERE id = ?").run(m.id);
      }

      const finalCount = (
        db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(parent.id) as {
          cnt: number;
        }
      ).cnt;
      db.prepare("UPDATE movies SET episodes_count = ?, updated_at = ? WHERE id = ?").run(
        finalCount,
        now,
        parent.id
      );
    });
  }
}

export function resolveSmartCategoryId(params: {
  rawText?: string;
  title?: string;
  genre?: string;
  requestedCategoryId?: string;
  episodesCount?: number;
  isSeries?: boolean;
}): string {
  const combined = `${params.rawText || ""} ${params.title || ""} ${params.genre || ""}`;
  if (params.requestedCategoryId && params.requestedCategoryId !== "auto") {
    const reqCat = findCategoryByIdOrName(params.requestedCategoryId);
    if (reqCat && (reqCat.isHidden || reqCat.id === "boshqa" || reqCat.parentId)) {
      return reqCat.id;
    }
    if (reqCat?.id === "multfilm") {
      return "multfilm";
    }
  }
  if (isCartoonOrMultfilmText(combined)) {
    return "multfilm";
  }
  if (
    params.isSeries ||
    isKnownSeriesTitle(params.title || "") ||
    params.requestedCategoryId === "serial"
  ) {
    return "serial";
  }
  if (params.requestedCategoryId === "boshqa") {
    return "boshqa";
  }
  const epCount = Math.max(0, Number(params.episodesCount || 0));
  return epCount > 10 ? "serial" : "kino";
}

export interface ParsedStructuredCaption {
  title: string;
  originalTitle?: string;
  genre?: string;
  year?: number;
  language?: string;
  quality?: string;
  categoryId?: string;
  description?: string;
  season?: number;
  episodeNumber?: number;
  hasExplicitPart: boolean;
}

export function splitPrimaryAndParentheticalOriginalTitle(
  rawTitle: string,
  knownYear?: number
): { title: string; originalTitle?: string; extractedYear?: number } {
  let working = (rawTitle || "").trim();
  let extractedYear: number | undefined = knownYear;

  const trailingYear = working.match(/\s*\(\s*(19\d{2}|20\d{2})\s*\)\s*$/);
  if (trailingYear?.[1]) {
    if (!extractedYear) extractedYear = Number(trailingYear[1]);
    working = working.slice(0, trailingYear.index).trim();
  }

  let originalTitle: string | undefined;
  const trailingAlt = working.match(/^(.{3,}?)\s*\(([^()]{2,80})\)\s*$/);
  if (trailingAlt?.[1] && trailingAlt?.[2]) {
    const outer = trailingAlt[1].trim();
    const inner = trailingAlt[2].trim();
    const isMetaParens =
      /^(?:\d+\s*[-–— ]?\s*(?:qism|seriya|part|fasl|mavsum)|s\d{1,2}e\d{1,3}|o['‘’']?zbek|özbek|rus|turk|hd|4k|720p|1080p|480p|\d{4})$/i.test(
        inner
      );
    if (!isMetaParens && /[a-zA-Z\u0400-\u04FF]{2,}/.test(inner)) {
      working = outer;
      originalTitle = inner;
    }
  }

  return {
    title: working || rawTitle.trim(),
    originalTitle,
    extractedYear,
  };
}

export function getCanonicalBotHandle(dbInstance?: DatabaseSync): string {
  try {
    const db = dbInstance ?? getDb();
    const row = db
      .prepare("SELECT value_json FROM settings WHERE key = 'bot_settings'")
      .get() as { value_json: string } | undefined;
    if (row?.value_json) {
      const parsed = JSON.parse(row.value_json) as { botUsername?: string };
      const raw = (parsed.botUsername || "").trim();
      if (raw) {
        const clean = raw.replace(/^@+/, "");
        if (clean.toLowerCase() === "cinerova_bot") return "@CINEROVA_Bot";
        if (clean.toLowerCase() !== "admin" && clean.length >= 3) return `@${clean}`;
      }
    }
  } catch {
    // Fallback to primary bot username
  }
  return "@CINEROVA_Bot";
}

export function rewriteBotMentionsAndLinks(
  rawText: string,
  botHandle = "@CINEROVA_Bot",
  appendFooterIfMissing = true
): string {
  const cleanHandle = (botHandle || "").trim().replace(/^@+/, "");
  const normalizedHandle =
    cleanHandle && cleanHandle.toLowerCase() !== "admin"
      ? cleanHandle.toLowerCase() === "cinerova_bot"
        ? "@CINEROVA_Bot"
        : `@${cleanHandle}`
      : "@CINEROVA_Bot";

  const source = (rawText || "").replace(/\r\n?/g, "\n").trim();
  if (!source) {
    return appendFooterIfMissing
      ? `${normalizedHandle} — yuqori sifatli o‘zbekcha film.`
      : "";
  }

  let rewritten = source
    // Replace Telegram links (https://t.me/..., http://t.me/..., t.me/..., telegram.me/...)
    .replace(
      /(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/[A-Za-z0-9_+?=&/%-]+/gi,
      normalizedHandle
    )
    // Replace any other http/https links in descriptions/captions
    .replace(/https?:\/\/[^\s<>"')\]]+/gi, normalizedHandle)
    // Replace any third-party @mentions (without touching email addresses)
    .replace(/(?<![A-Za-z0-9._%+-])@[A-Za-z0-9_]{3,}/g, normalizedHandle);

  const escapedHandle = normalizedHandle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Collapse consecutive duplicated bot handles (e.g., "@CINEROVA_Bot | @CINEROVA_Bot")
  rewritten = rewritten
    .replace(
      new RegExp(`${escapedHandle}(?:[ \\t]*[,|/•·-]?[ \\t]*${escapedHandle})+`, "gi"),
      normalizedHandle
    )
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (appendFooterIfMissing) {
    const hasHandle = new RegExp(
      `@${normalizedHandle.slice(1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`,
      "i"
    ).test(rewritten);
    if (!hasHandle) {
      if (/yuqori\s+sifatli/i.test(rewritten)) {
        rewritten = `${rewritten}\n\n${normalizedHandle}`;
      } else {
        rewritten = `${rewritten}\n\n${normalizedHandle} — yuqori sifatli o‘zbekcha film.`;
      }
    }
  }

  return rewritten;
}

const ROMAN_TO_PART_NUM: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
};

export function applyCanonicalUzbekTitle(rawTitle: string): string {
  const cleaned = rawTitle.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  const norm = normalizeTitleKey(cleaned);
  if (KNOWN_TITLE_TYPOS[norm]) return KNOWN_TITLE_TYPOS[norm];
  const compact = norm.replace(/\s+/g, "");
  if (KNOWN_TITLE_TYPOS[compact]) return KNOWN_TITLE_TYPOS[compact];
  // Check exact match on known series canonical titles
  const exactSeries = KNOWN_SERIES_PREFIX_MAP.find((e) => e.keys.includes(norm));
  if (exactSeries) return exactSeries.canonical;
  // Also canonize base title when followed by sequel number / separator / subtitle
  // (e.g. "Temir Odam 2", "Noto'g'ri burilish 7: Meros", "Qasoskorlar 3 | adabiyat jangi", "Doctor strange: Multikoinot", "Adolat ligasi 2 Zak snayder")
  const subNumMatch = cleaned.match(/^(.{3,}?)(\s+\d{1,2}(?:\s*[:|–—-]\s*.{2,60}|\s+[A-Za-z\u0400-\u04FF\u00C0-\u024F].{2,60})?)$/);
  if (subNumMatch?.[1] && subNumMatch?.[2]) {
    const baseNorm = normalizeTitleKey(subNumMatch[1].trim());
    const mappedBase =
      KNOWN_TITLE_TYPOS[baseNorm] ||
      KNOWN_TITLE_TYPOS[baseNorm.replace(/\s+/g, "")] ||
      KNOWN_SERIES_PREFIX_MAP.find((e) => e.keys.includes(baseNorm))?.canonical;
    if (mappedBase) {
      return `${mappedBase}${subNumMatch[2]}`;
    }
  }
  const subSepMatch = cleaned.match(/^([^:|–—-]{3,}?)(\s*[:|–—-]\s*.{2,80})$/);
  if (subSepMatch?.[1] && subSepMatch?.[2]) {
    const baseNorm = normalizeTitleKey(subSepMatch[1].trim());
    const mappedBase =
      KNOWN_TITLE_TYPOS[baseNorm] ||
      KNOWN_TITLE_TYPOS[baseNorm.replace(/\s+/g, "")] ||
      KNOWN_SERIES_PREFIX_MAP.find((e) => e.keys.includes(baseNorm))?.canonical;
    if (mappedBase) {
      return `${mappedBase}${subSepMatch[2]}`;
    }
  }
  return cleaned;
}

export function isBareNumericOrTrivialTitle(rawTitle: string): boolean {
  const cleaned = String(rawTitle || "")
    .replace(/[\s()[\]{}.,:;!?#№–—\-_+*|/\\"'`«»""]+/g, "")
    .trim();
  if (!cleaned) return true;
  // Pure digits (e.g. "31", "( 31 )", "#12") or episode code only (e.g. "S03E11", "e11")
  if (/^\d+$/.test(cleaned)) return true;
  if (/^s\d{1,2}e\d{1,3}$/i.test(cleaned)) return true;
  if (/^(?:e|ep|qism|q|seriya|part)\d{1,3}$/i.test(cleaned)) return true;
  return !/[a-zA-Z\u0400-\u04FF\u00C0-\u024F]{2,}/.test(cleaned);
}

export function stripEpisodeNumberPrefix(rawTitle: string): string {
  let s = String(rawTitle || "").trim();
  for (let i = 0; i < 3; i++) {
    const next = s
      .replace(/^\s*\d{1,3}\s*[-–—.]?\s*(?:qism|seriya|part|ep|bob)\b\s*[:–—.,·|-]*\s*/iu, "")
      .replace(/^\s*(?:qism|seriya|part)\s*\d{1,3}\s*[:–—.,·|-]*\s*/iu, "")
      .trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

interface FranchisePartEntry {
  partNumber: number;
  title: string;
  year: number;
  keywords: string[];
}

const KNOWN_MOVIE_FRANCHISE_PARTS: Array<{
  baseKey: string;
  baseTitle: string;
  parts: FranchisePartEntry[];
}> = [
  {
    baseKey: "qasoskorlar",
    baseTitle: "Qasoskorlar",
    parts: [
      { partNumber: 1, title: "Qasoskorlar", year: 2012, keywords: ["qasoskorlar 1", "the avengers", "birinchi"] },
      { partNumber: 2, title: "Qasoskorlar: Altronga qarşi", year: 2015, keywords: ["altron", "ultron", "age of ultron"] },
      { partNumber: 3, title: "Qasoskorlar: Cheksizlik jangi", year: 2018, keywords: ["cheksizlik", "ceksizlik", "abadiyat", "adabiyat", "infinity"] },
      { partNumber: 4, title: "Qasoskorlar: Intiho", year: 2019, keywords: ["intiho", "endgame", "final"] },
    ],
  },
  {
    baseKey: "temir odam",
    baseTitle: "Temir odam",
    parts: [
      { partNumber: 1, title: "Temir odam", year: 2008, keywords: [] },
      { partNumber: 2, title: "Temir odam 2", year: 2010, keywords: [] },
      { partNumber: 3, title: "Temir odam 3", year: 2013, keywords: [] },
    ],
  },
  {
    baseKey: "jon uik",
    baseTitle: "Jon Uik",
    parts: [
      { partNumber: 1, title: "Jon Uik", year: 2014, keywords: [] },
      { partNumber: 2, title: "Jon Uik 2", year: 2017, keywords: [] },
      { partNumber: 3, title: "Jon Uik 3", year: 2019, keywords: ["parabellum"] },
      { partNumber: 4, title: "Jon Uik 4", year: 2023, keywords: [] },
    ],
  },
  {
    baseKey: "ajdarho yuragi",
    baseTitle: "Ajdarho yuragi",
    parts: [
      { partNumber: 1, title: "Ajdarho yuragi", year: 1996, keywords: [] },
      { partNumber: 2, title: "Ajdarho yuragi 2", year: 2000, keywords: ["yangi boshlanish", "yangi boslanis"] },
      { partNumber: 3, title: "Ajdarho yuragi 3", year: 2015, keywords: ["sehrgarning"] },
      { partNumber: 4, title: "Ajdarho yuragi 4", year: 2017, keywords: ["olov yurak"] },
      { partNumber: 5, title: "Ajdarho yuragi 5", year: 2020, keywords: ["qasos"] },
    ],
  },
  {
    baseKey: "orgimchak odam",
    baseTitle: "Örgimçak odam",
    parts: [
      { partNumber: 1, title: "Örgimçak odam", year: 2002, keywords: ["orgimchak odam 1"] },
      { partNumber: 2, title: "Örgimçak odam 2", year: 2004, keywords: [] },
      { partNumber: 3, title: "Örgimçak odam 3", year: 2007, keywords: [] },
      { partNumber: 4, title: "Yangi Örgimçak odam", year: 2012, keywords: ["yangi orgimchak", "amazing spider"] },
      { partNumber: 5, title: "Yangi Örgimçak odam 2", year: 2014, keywords: ["yangi orgimchak odam 2", "yukori kuchlanish"] },
      { partNumber: 6, title: "Örgimçak odam: Uyga qaytish", year: 2017, keywords: ["uyga qaytish", "uyga qaytis", "homecoming"] },
      { partNumber: 7, title: "Örgimçak odam: Uydan uzoqda", year: 2019, keywords: ["uydan uzoqda", "far from home"] },
      { partNumber: 8, title: "Örgimçak odam: Uyga yöl yöq", year: 2021, keywords: ["uyga yol", "no way home"] },
    ],
  },
  {
    baseKey: "chumoli odam",
    baseTitle: "Çumoli odam",
    parts: [
      { partNumber: 1, title: "Çumoli odam", year: 2015, keywords: ["chumoli odam 1"] },
      { partNumber: 2, title: "Çumoli odam va Ari", year: 2018, keywords: ["va ari", "wasp", "ari 2"] },
      { partNumber: 3, title: "Çumoli odam va Ari: Kvant olami", year: 2023, keywords: ["kvant", "quantumania"] },
    ],
  },
  {
    baseKey: "kapitan amerika",
    baseTitle: "Kapitan Amerika",
    parts: [
      { partNumber: 1, title: "Kapitan Amerika: Birinçi qasoskor", year: 2011, keywords: ["birinchi qasoskor", "first avenger"] },
      { partNumber: 2, title: "Kapitan Amerika: Qişki askar", year: 2014, keywords: ["qishki askar", "winter soldier"] },
      { partNumber: 3, title: "Kapitan Amerika: Fuqarolar uruşi", year: 2016, keywords: ["fuqarolar urushi", "civil war", "qarama qarshilik"] },
      { partNumber: 4, title: "Kapitan Amerika: Yangi dunyo", year: 2025, keywords: ["yangi dunyo", "brave new world"] },
    ],
  },
  {
    baseKey: "betmen",
    baseTitle: "Betmen",
    parts: [
      { partNumber: 1, title: "Betmen", year: 1989, keywords: ["betmen 1"] },
      { partNumber: 2, title: "Betmen: Muqaddima", year: 2005, keywords: ["muqaddima", "begins"] },
      { partNumber: 3, title: "Betmen: Qora ritsar", year: 2008, keywords: ["qora ritsar", "dark knight"] },
      { partNumber: 4, title: "Betmen Supermenga qarşi", year: 2016, keywords: ["supermen", "superman"] },
      { partNumber: 5, title: "Betmen Jokerga qarşi", year: 2022, keywords: ["joker"] },
    ],
  },
  {
    baseKey: "tor",
    baseTitle: "Tor",
    parts: [
      { partNumber: 1, title: "Tor", year: 2011, keywords: ["tor 1"] },
      { partNumber: 2, title: "Tor: Zulmat dunyosi", year: 2013, keywords: ["zulmat dunyosi", "dark world"] },
      { partNumber: 3, title: "Tor: Ragnarok", year: 2017, keywords: ["ragnarok"] },
      { partNumber: 4, title: "Tor: Sevgi va momaqaldiroq", year: 2022, keywords: ["sevgi va momaqaldiroq", "love and thunder"] },
    ],
  },
  {
    baseKey: "qora pantera",
    baseTitle: "Qora pantera",
    parts: [
      { partNumber: 1, title: "Qora pantera", year: 2018, keywords: ["qora pantera 1"] },
      { partNumber: 2, title: "Qora pantera: Vakanda abadiy", year: 2022, keywords: ["vakanda", "wakanda"] },
    ],
  },
  {
    baseKey: "muzyurak",
    baseTitle: "Muzyurak",
    parts: [
      { partNumber: 1, title: "Muzyurak", year: 2013, keywords: [] },
      { partNumber: 2, title: "Muzyurak 2", year: 2019, keywords: [] },
    ],
  },
  {
    baseKey: "adolat ligasi",
    baseTitle: "Adolat ligasi",
    parts: [
      { partNumber: 1, title: "Adolat ligasi", year: 2017, keywords: ["adolat ligasi 1", "justice league 1"] },
      { partNumber: 2, title: "Adolat ligasi: Zak Snayder versiyasi", year: 2021, keywords: ["zak snayder", "zak snaider", "zack snyder", "snyder cut", "snayder"] },
    ],
  },
  {
    baseKey: "akvamen",
    baseTitle: "Akvamen",
    parts: [
      { partNumber: 1, title: "Akvamen", year: 2018, keywords: ["akvamen 1", "aquaman 1"] },
      { partNumber: 2, title: "Akvamen 2: Yöqotilgan qirollik", year: 2023, keywords: ["yoqotilgan qirollik", "lost kingdom", "akvamen 2", "aquaman 2"] },
    ],
  },
  {
    baseKey: "doktor strenj",
    baseTitle: "Doktor Strenj",
    parts: [
      { partNumber: 1, title: "Doktor Strenj", year: 2016, keywords: ["doktor strenj 1", "doctor strange 1"] },
      { partNumber: 2, title: "Doktor Strenj 2: Telbalik multikoinotida", year: 2022, keywords: ["telbalik", "multikoinot", "multiverse", "madness", "doktor strenj 2"] },
    ],
  },
  {
    baseKey: "venom",
    baseTitle: "Venom",
    parts: [
      { partNumber: 1, title: "Venom", year: 2018, keywords: ["venom 1"] },
      { partNumber: 2, title: "Venom 2: Qirğin bölsin", year: 2021, keywords: ["qirgin", "carnage", "venom 2"] },
      { partNumber: 3, title: "Venom 3: Sönggi raqs", year: 2024, keywords: ["songgi raqs", "last dance", "venom 3"] },
    ],
  },
  {
    baseKey: "dedpul",
    baseTitle: "Dedpul",
    parts: [
      { partNumber: 1, title: "Dedpul", year: 2016, keywords: ["dedpul 1", "deadpool 1"] },
      { partNumber: 2, title: "Dedpul 2", year: 2018, keywords: ["dedpul 2", "deadpool 2"] },
      { partNumber: 3, title: "Dedpul va Rosomaxa", year: 2024, keywords: ["rosomaxa", "wolverine", "dedpul 3", "deadpool 3"] },
    ],
  },
  {
    baseKey: "shazam",
    baseTitle: "Shazam",
    parts: [
      { partNumber: 1, title: "Shazam", year: 2019, keywords: ["shazam 1"] },
      { partNumber: 2, title: "Shazam 2: Xudolar ğazabi", year: 2023, keywords: ["xudolar gazabi", "fury of the gods", "shazam 2"] },
    ],
  },
  {
    baseKey: "mojizakor ayol",
    baseTitle: "Möjizakor ayol",
    parts: [
      { partNumber: 1, title: "Möjizakor ayol", year: 2017, keywords: ["mojizakor ayol 1", "wonder woman 1"] },
      { partNumber: 2, title: "Möjizakor ayol 1984", year: 2020, keywords: ["1984", "mojizakor ayol 2", "wonder woman 2"] },
    ],
  },
  {
    baseKey: "avatar",
    baseTitle: "Avatar",
    parts: [
      { partNumber: 1, title: "Avatar", year: 2009, keywords: ["avatar 1", "avatar (2009)"] },
      { partNumber: 2, title: "Avatar 2: Suv yöli", year: 2022, keywords: ["suv yoli", "suvyoli", "way of water", "avatar 2", "avatar2"] },
      { partNumber: 3, title: "Avatar 3: Olov va kul", year: 2025, keywords: ["olov va kul", "fire and ash", "avatar 3", "avatar3"] },
    ],
  },
  {
    baseKey: "garri potter",
    baseTitle: "Garri Potter",
    parts: [
      { partNumber: 1, title: "Garri Potter va hikmatlar toşi", year: 2001, keywords: ["hikmatlar toshi", "faylasuf", "sorcerer", "philosopher"] },
      { partNumber: 2, title: "Garri Potter va maxfiy hujra", year: 2002, keywords: ["maxfiy hujra", "chamber of secrets"] },
      { partNumber: 3, title: "Garri Potter va Azkaban mahbusi", year: 2004, keywords: ["azkaban"] },
      { partNumber: 4, title: "Garri Potter va alanga kubogi", year: 2005, keywords: ["alanga kubogi", "goblet of fire"] },
      { partNumber: 5, title: "Garri Potter va Feniks ordeni", year: 2007, keywords: ["feniks", "phoenix"] },
      { partNumber: 6, title: "Garri Potter va qon-qarindosh shahzoda", year: 2009, keywords: ["shahzoda", "half-blood", "half blood"] },
      { partNumber: 7, title: "Garri Potter va ajal tuhfalari 1", year: 2010, keywords: ["ajal tuhfalari 1", "deathly hallows 1"] },
      { partNumber: 8, title: "Garri Potter va ajal tuhfalari 2", year: 2011, keywords: ["ajal tuhfalari 2", "deathly hallows 2"] },
    ],
  },
  {
    baseKey: "karib dengizi qaroqchilari",
    baseTitle: "Karib dengizi qaroqçilari",
    parts: [
      { partNumber: 1, title: "Karib dengizi qaroqçilari: Qora marvarid la’nati", year: 2003, keywords: ["qora marvarid", "black pearl"] },
      { partNumber: 2, title: "Karib dengizi qaroqçilari: Murdalar sandig‘i", year: 2006, keywords: ["murdalar sandigi", "dead man"] },
      { partNumber: 3, title: "Karib dengizi qaroqçilari: Dunyo çekkasida", year: 2007, keywords: ["dunyo chekkasi", "worlds end"] },
      { partNumber: 4, title: "Karib dengizi qaroqçilari: Noma’lum sohilda", year: 2011, keywords: ["nomalum sohil", "stranger tides"] },
      { partNumber: 5, title: "Karib dengizi qaroqçilari: Murdalar ertak aytmaydi", year: 2017, keywords: ["ertak aytmaydi", "dead men tell"] },
    ],
  },
  {
    baseKey: "transformerlar",
    baseTitle: "Transformerlar",
    parts: [
      { partNumber: 1, title: "Transformerlar", year: 2007, keywords: ["transformerlar 1", "transformers 1"] },
      { partNumber: 2, title: "Transformerlar 2: Mağlublar qasosi", year: 2009, keywords: ["qasosi", "revenge of the fallen", "transformerlar 2"] },
      { partNumber: 3, title: "Transformerlar 3: Oyning qorong‘u tomoni", year: 2011, keywords: ["oyning qorongu", "dark of the moon", "transformerlar 3"] },
      { partNumber: 4, title: "Transformerlar 4: Qirğin davri", year: 2014, keywords: ["qirgin davri", "age of extinction", "transformerlar 4"] },
      { partNumber: 5, title: "Transformerlar 5: Sönggi ritsar", year: 2017, keywords: ["songgi ritsar", "last knight", "transformerlar 5"] },
    ],
  },
  {
    baseKey: "matritsa",
    baseTitle: "Matritsa",
    parts: [
      { partNumber: 1, title: "Matritsa", year: 1999, keywords: ["matritsa 1", "matrix 1"] },
      { partNumber: 2, title: "Matritsa 2: Qayta yuklaş", year: 2003, keywords: ["reloaded", "matritsa 2"] },
      { partNumber: 3, title: "Matritsa 3: Inqilob", year: 2003, keywords: ["revolutions", "matritsa 3"] },
      { partNumber: 4, title: "Matritsa 4: Tiriliş", year: 2021, keywords: ["resurrections", "matritsa 4"] },
    ],
  },
  {
    baseKey: "jon uik",
    baseTitle: "Jon Uik",
    parts: [
      { partNumber: 1, title: "Jon Uik", year: 2014, keywords: ["jon uik 1", "john wick 1"] },
      { partNumber: 2, title: "Jon Uik 2", year: 2017, keywords: ["jon uik 2", "john wick 2"] },
      { partNumber: 3, title: "Jon Uik 3: Parabellum", year: 2019, keywords: ["parabellum", "jon uik 3", "john wick 3"] },
      { partNumber: 4, title: "Jon Uik 4", year: 2023, keywords: ["jon uik 4", "john wick 4"] },
    ],
  },
  {
    baseKey: "taksi",
    baseTitle: "Taksi",
    parts: [
      { partNumber: 1, title: "Taksi", year: 1998, keywords: ["taksi 1", "taxi 1"] },
      { partNumber: 2, title: "Taksi 2", year: 2000, keywords: ["taksi 2", "taxi 2"] },
      { partNumber: 3, title: "Taksi 3", year: 2003, keywords: ["taksi 3", "taxi 3"] },
      { partNumber: 4, title: "Taksi 4", year: 2007, keywords: ["taksi 4", "taxi 4"] },
      { partNumber: 5, title: "Taksi 5", year: 2018, keywords: ["taksi 5", "taxi 5"] },
    ],
  },
  {
    baseKey: "songgi bahodir",
    baseTitle: "Sönggi bahodir",
    parts: [
      { partNumber: 1, title: "Sönggi bahodir", year: 2017, keywords: ["songgi bahodir 1"] },
      { partNumber: 2, title: "Sönggi bahodir 2: Yovuzlik ildizi", year: 2021, keywords: ["ildiz", "songgi bahodir 2"] },
      { partNumber: 3, title: "Sönggi bahodir 3: Zulmat elçisi", year: 2021, keywords: ["zulmat", "songgi bahodir 3"] },
    ],
  },
  {
    baseKey: "uyda yolgiz",
    baseTitle: "Uyda yolğiz",
    parts: [
      { partNumber: 1, title: "Uyda yolğiz", year: 1990, keywords: ["uyda yolgiz 1", "home alone 1"] },
      { partNumber: 2, title: "Uyda yolğiz 2: Nyu-Yorkda yöqolgan", year: 1992, keywords: ["nyu-york", "new york", "uyda yolgiz 2"] },
      { partNumber: 3, title: "Uyda yolğiz 3", year: 1997, keywords: ["uyda yolgiz 3", "home alone 3"] },
    ],
  },
  {
    baseKey: "uzuklar hukmdori",
    baseTitle: "Uzuklar hukmdori",
    parts: [
      { partNumber: 1, title: "Uzuklar hukmdori: Uzuk birodarligi", year: 2001, keywords: ["birodarligi", "fellowship"] },
      { partNumber: 2, title: "Uzuklar hukmdori: Ikki qal’a", year: 2002, keywords: ["ikki qala", "two towers"] },
      { partNumber: 3, title: "Uzuklar hukmdori: Qirolning qaytişi", year: 2003, keywords: ["qirolning qaytishi", "return of the king"] },
    ],
  },
  {
    baseKey: "shrek",
    baseTitle: "Şrek",
    parts: [
      { partNumber: 1, title: "Şrek", year: 2001, keywords: ["shrek 1"] },
      { partNumber: 2, title: "Şrek 2", year: 2004, keywords: ["shrek 2"] },
      { partNumber: 3, title: "Şrek 3", year: 2007, keywords: ["shrek 3"] },
      { partNumber: 4, title: "Şrek abadiy", year: 2010, keywords: ["shrek 4", "forever after", "abadiy"] },
    ],
  },
  {
    baseKey: "muzlik davri",
    baseTitle: "Muzlik davri",
    parts: [
      { partNumber: 1, title: "Muzlik davri", year: 2002, keywords: ["muzlik davri 1", "ice age 1"] },
      { partNumber: 2, title: "Muzlik davri 2: Issiqlik", year: 2006, keywords: ["muzlik davri 2", "meltdown"] },
      { partNumber: 3, title: "Muzlik davri 3: Dinozavrlar asri", year: 2009, keywords: ["dinozavr", "muzlik davri 3"] },
      { partNumber: 4, title: "Muzlik davri 4: Qit’alar siljişi", year: 2012, keywords: ["qitalar", "muzlik davri 4"] },
      { partNumber: 5, title: "Muzlik davri 5: Töknaşuv muqarrar", year: 2016, keywords: ["toknashuv", "muzlik davri 5"] },
    ],
  },
  {
    baseKey: "forsaj",
    baseTitle: "Forsaj",
    parts: [
      { partNumber: 1, title: "Forsaj", year: 2001, keywords: ["forsaj 1"] },
      { partNumber: 2, title: "Forsaj 2", year: 2003, keywords: ["forsaj 2"] },
      { partNumber: 3, title: "Forsaj 3: Tokio drifti", year: 2006, keywords: ["tokio", "forsaj 3"] },
      { partNumber: 4, title: "Forsaj 4", year: 2009, keywords: ["forsaj 4"] },
      { partNumber: 5, title: "Forsaj 5", year: 2011, keywords: ["forsaj 5"] },
      { partNumber: 6, title: "Forsaj 6", year: 2013, keywords: ["forsaj 6"] },
      { partNumber: 7, title: "Forsaj 7", year: 2015, keywords: ["forsaj 7"] },
      { partNumber: 8, title: "Forsaj 8", year: 2017, keywords: ["forsaj 8"] },
      { partNumber: 9, title: "Forsaj 9", year: 2021, keywords: ["forsaj 9"] },
      { partNumber: 10, title: "Forsaj 10", year: 2023, keywords: ["forsaj 10", "fast x"] },
    ],
  },
];

export const KNOWN_FRANCHISE_CHECKLIST = KNOWN_MOVIE_FRANCHISE_PARTS;

export function sanitizeMovieGenre(rawGenre?: string | null): string {
  const g = String(rawGenre || "").trim();
  if (!g) return "Kino";
  // Strip raw YouTube/channel SEO tags AND non-genre labels like "Premyera", "Yangi", "New", "Trend", "Top"
  const badNoiseRe =
    /(?:ozbek\s+tilida|o['‘’`]zbek\s+tilida|uzbek\s+tilida|смотреть|фильм|онлайн|бесплатно|в\s+хорошем|hd\s*720|1080p|kino\s+uz|tarjima\s+kino|скачать|премьера|premyer[ao]|premer[ao]|yangi\s+kino|multfilmlar\s*hd|telegram)/iu;
  const cleanedParts = g
    .split(/[,/|·;]+/)
    .map((p) => p.trim())
    .filter((p) => {
      if (p.length < 3 || p.length > 28) return false;
      if (badNoiseRe.test(p)) return false;
      if (/[А-Яа-яЁё]{3,}/.test(p)) return false;
      if (p.length > 6 && p === p.toUpperCase()) return false;
      return true;
    });
  const finalParts = cleanedParts
    .filter((p) => !/^(?:kino|film|serial|video|full|hd|premyera|premera|yangi|new|top|xit|hit|trend|boshqa|boşqa)$/i.test(p))
    .slice(0, 2);
  if (finalParts.length === 0) return "Kino";
  return finalParts.join(", ");
}

const KNOWN_TITLE_GENRE_RULES: Array<[RegExp, string]> = [
  [/\bavatar\b/i, "Fantastika, Sarguzasht"],
  [/\bvaqt\b|\bin time\b/i, "Fantastika, Triller"],
  [/\btaxtlar\s*o.?yini\b|\bgame of thrones\b/i, "Fantastika, Drama"],
  [/\bborsa\s*kelmas\b|\bfrom\b/i, "Fantastika, Triller"],
  [/\bgarri\s*potter\b|\bharry potter\b/i, "Fantastika, Sarguzasht"],
  [/\buzuklar\s*hukmdori\b|\bqudrat\s*uzuklari\b|\blord of the rings\b/i, "Fantastika, Sarguzasht"],
  [/\bqasoskorlar\b|\bavengers\b|\btemir\s*odam\b|\biron man\b|\borgimchak\b|\bspider/i, "Fantastika, Jangari"],
  [/\bdoktor\s*strenj\b|\bdoctor strange\b|\bakvamen\b|\badolat\s*ligasi\b|\bjustice league\b/i, "Fantastika, Jangari"],
  [/\btransformerlar\b|\btransformers\b|\bmatritsa\b|\bmatrix\b|\byulduzlar\s*jangi\b/i, "Fantastika, Jangari"],
  [/\binterstellar\b|\bduna\b|\bdune\b|\bmatritsa\b|\bterminator\b/i, "Fantastika"],
  [/\bforsaj\b|\bfast\s*(&|and)?\s*furious\b|\bjon\s*uik\b|\bjohn wick\b|\bbetmen\b|\bbatman\b/i, "Jangari, Triller"],
  [/\bkarib\s*dengizi\b|\bpirates of the caribbean\b|\bindiana\b/i, "Sarguzasht, Fantastika"],
  [/\bkalmar\s*o.?yini\b|\bsquid game\b/i, "Triller, Drama"],
  [/\buenzdey\b|\bvenzdey\b|\bwednesday\b|\bsherlock\b|şerlok/i, "Detektiv, Fantastika"],
  [/\buyda\s*yolg.?iz\b|\bhome alone\b|\bmr\.?\s*bean\b|\bbin\b/i, "Komediya, Oilaviy"],
  [/\btaksi\b|\btaxi\b|\bmaska\b|\bmask\b/i, "Komediya, Jangari"],
  [/\btitanik\b|\btitanic\b|\btristan\s*va\s*izolda\b/i, "Melodrama, Drama"],
  [/\bel\s*kamino\b|\bbreaking bad\b|\bmustaqil\b|\bpulp fiction\b|\bmafia\b|\bqarz\b/i, "Kriminal, Drama"],
  [/\bsonggi\s*bahodir\b|\bso.?nggi\s*bahodir\b/i, "Fantastika, Sarguzasht"],
  [/\bhayvonlar\s*(?:sh|ş)ahri\b|\bzootopi[ao]\b|\bzootropolis\b|\bzveropolis\b/i, "Multfilm, Komediya"],
  [/\bshrek\b|şrek|\bmuzlik\s*davri\b|\bice\s*age\b|\bkung[\s-]*fu\s*panda\b|\bmadagaskar\b|\bmadagascar\b|\bqirol\s*(?:sh|ş)er\b|\blion\s*king\b|\btom\s*va\s*jerri\b/i, "Multfilm, Komediya"],
  [/\bmoana\b|\bmuz\s*yurak\b|\bmuzyurak\b|\bfrozen\b|\benkanto\b|\bencanto\b|\bkoko\b|\bcoco\b|\bratatuy\b|\bvalli\b|\bwall[\s-]*e\b|\bluka\b|\bluca\b|\bbol?shqotirma\b|\binside\s*out\b|\bqizil\s*panda\b|\bturning\s*red\b/i, "Multfilm, Sarguzasht"],
  [/\belementar\b|\belemental\b|\bajdahoni\s*[oö]rgati(?:sh|ş)\b|\betik\s*kiygan\s*mu(?:sh|ş)uk\b|\bpuss\s*in\s*boots\b|\bminionlar\b|\bminions\b|\byax(?:sh|ş)i\s*b[oö]laman\b|\bbola\s*boss\b|\bboss\s*baby\b|\bgarfild\b|\bgarfield\b|\btrollar\b|\btrolls\b|\brio\b|\bnemo\b|\bavtomobillar\b|\b[oö]yin[cç]oqlar\s*tarixi\b|\btoy\s*story\b|\bmonstrlar\s*kanikuli\b|\bhotel\s*transilvaniya\b/i, "Multfilm, Oilaviy"],
  [/\bjodugar\b|\bwitcher\b|\bdrakula\b|\bvampir\b/i, "Fantastika, Triller"],
  [/\boppengeymer\b|\bnapoleon\b|\bgladiator\b|\bsheryurak\b|\bbraveheart\b|\btroya\b/i, "Tarixiy, Drama"],
  [/\bford\s*ferrari/i, "Drama, Biografik"],
  [/\bqorqinch\b|\bastral\b|\bscream\b|\bjin\b|\bzombi\b|\bannabel\b|\bkonjuring\b|\bit\b|\bqotil\b/i, "Qo‘rqinchli, Triller"],
  [/\bsevgim\b|\bmuhabbat\b|\byuragim\b|\bishq\b|\bsizni\s*sevaman\b/i, "Melodrama"],
  [/\bjang\b|\burush\b|\bsoldat\b|\bsnayper\b|\bpolitsiya\b|\bkomando\b|\bmergan\b/i, "Jangari"],
  [/\bnaruto\b|\battack on titan\b|\bone piece\b|\bdeath note\b|\bdemon slayer\b/i, "Anime, Jangari"],
];

export function inferAccurateMovieGenre(
  title: string,
  rawGenre?: string | null,
  categoryId?: string | null
): string {
  const sanitized = sanitizeMovieGenre(rawGenre);
  if (
    sanitized &&
    !/^(?:kino|film|serial|boshqa|boshqalar|boşqa|noma.?lum|video)$/i.test(sanitized)
  ) {
    return sanitized;
  }
  const probe = `${title || ""}`.trim();
  for (const [re, genre] of KNOWN_TITLE_GENRE_RULES) {
    if (re.test(probe)) return genre;
  }
  if (categoryId === "multfilm") return "Multfilm, Oilaviy";
  if (categoryId === "anime") return "Anime, Fantastika";
  if (categoryId === "serial") return "Drama, Serial";
  return "Kino";
}

export function stripImportSpamDescription(rawDesc?: string | null): string {
  const d = String(rawDesc || "").trim();
  if (!d) return "";
  return d
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/kanalidan\s+import\s+qilindi/iu.test(line))
    .join("\n")
    .trim();
}

function findKnownFranchise(baseTitle: string) {
  const norm = normalizeTitleKey(baseTitle);
  return KNOWN_MOVIE_FRANCHISE_PARTS.find((f) => f.baseKey === norm) || null;
}

export function resolveMovieFranchisePartMeta(params: {
  baseTitle: string;
  rawText?: string;
  partNumber?: number;
  partSubtitle?: string;
  year?: number;
}): { partNumber: number; cleanTitle: string; releaseYear?: number } {
  const rawBaseInput = applyCanonicalUzbekTitle(params.baseTitle.trim());
  const extractedBase = extractFranchiseBaseAndPart(rawBaseInput);
  const cleanBase =
    extractedBase.hasExplicitTrailingNumber && extractedBase.baseTitle
      ? applyCanonicalUzbekTitle(extractedBase.baseTitle)
      : rawBaseInput;
  const strippedSub = stripEpisodeNumberPrefix(params.partSubtitle || "");
  const textNorm = normalizeTitleKey(`${params.rawText || ""} ${strippedSub}`);
  const franchise = findKnownFranchise(cleanBase);

  if (franchise) {
    // 1. Match by subtitle/title keyword first (e.g. "Altron", "Cheksizlik jangi", "Intiho")
    for (const part of franchise.parts) {
      if (part.keywords.some((kw) => textNorm.includes(normalizeTitleKey(kw)))) {
        return { partNumber: part.partNumber, cleanTitle: part.title, releaseYear: part.year };
      }
    }
    // 2. Match by explicit year if unambiguous (e.g. 2012 -> Qasoskorlar, 2015 -> Altronga qarşi)
    if (params.year && params.year >= 1980 && params.year <= 2030) {
      const byYear = franchise.parts.find((p) => p.year === params.year);
      if (byYear) {
        return { partNumber: byYear.partNumber, cleanTitle: byYear.title, releaseYear: byYear.year };
      }
    }
    // 3. Match by explicit part number
    if (params.partNumber && params.partNumber >= 1) {
      const byNum = franchise.parts.find((p) => p.partNumber === params.partNumber);
      if (byNum) {
        return { partNumber: byNum.partNumber, cleanTitle: byNum.title, releaseYear: byNum.year };
      }
    }
  }

  const num = Math.max(1, Math.floor(params.partNumber || 1));
  if (strippedSub && normalizeTitleKey(strippedSub) !== normalizeTitleKey(cleanBase)) {
    let cleanSub = strippedSub.replace(/^[:–—.,·|-]+\s*/, "").trim();
    const basePrefixRe = new RegExp(
      `^${cleanBase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[:–—-]\\s*`,
      "i"
    );
    cleanSub = cleanSub.replace(basePrefixRe, "").trim();
    if (cleanSub && normalizeTitleKey(cleanSub) !== normalizeTitleKey(cleanBase)) {
      return {
        partNumber: num,
        cleanTitle: `${cleanBase}: ${cleanSub}`,
        releaseYear: params.year,
      };
    }
  }
  return {
    partNumber: num,
    cleanTitle: num === 1 ? cleanBase : `${cleanBase} ${num}`,
    releaseYear: params.year,
  };
}

export function extractFranchiseBaseAndPart(rawTitle: string): {
  baseTitle: string;
  partNumber?: number;
  partSubtitle?: string;
  hasExplicitTrailingNumber: boolean;
} {
  const cleaned = stripMovieTitleNoise(rawTitle);
  if (!cleaned) {
    return { baseTitle: "", hasExplicitTrailingNumber: false };
  }

  // Case 0: Known franchise with leading remake prefix ("Yangi Örgimçak odam"), subtitle ("Qasoskorlar: Altron davri"),
  // "va ..." sequel ("Çumoli odam va ari 2"), or "...ga qarşi" crossover ("Betmen Supermenga qarşi")
  const cleanedNorm = normalizeTitleKey(cleaned);
  const cleanedWithoutLeadingYangi = cleanedNorm.replace(/^yangi\s+/, "");
  for (const fr of KNOWN_MOVIE_FRANCHISE_PARTS) {
    const matchesDirect =
      cleanedNorm === fr.baseKey || cleanedNorm.startsWith(`${fr.baseKey} `);
    const matchesRemake =
      cleanedWithoutLeadingYangi !== cleanedNorm &&
      (cleanedWithoutLeadingYangi === fr.baseKey ||
        cleanedWithoutLeadingYangi.startsWith(`${fr.baseKey} `));

    if (matchesDirect || matchesRemake) {
      // Check keyword match first (including remake keywords like "yangi orgimchak")
      for (const part of fr.parts) {
        if (part.keywords.some((kw) => cleanedNorm.includes(normalizeTitleKey(kw)))) {
          const colonIdx = part.title.indexOf(":");
          const sub =
            colonIdx >= 0
              ? part.title.slice(colonIdx + 1).trim()
              : normalizeTitleKey(part.title) !== fr.baseKey
                ? part.title
                : undefined;
          return {
            baseTitle: fr.baseTitle,
            partNumber: part.partNumber,
            partSubtitle: sub,
            hasExplicitTrailingNumber: true,
          };
        }
      }
      // If remake prefix matches a known franchise (e.g. "Yangi Örgimçak odam 2"), keep under base franchise
      if (matchesRemake) {
        const trailingNum = cleaned.match(/\s+(\d{1,2})\s*$/)?.[1];
        return {
          baseTitle: fr.baseTitle,
          partNumber: trailingNum ? Number(trailingNum) + 3 : 4,
          partSubtitle: cleaned,
          hasExplicitTrailingNumber: true,
        };
      }
      // Handle "Çumoli odam va ari 2", "Betmen Supermenga qarşi", "Örgimçak odam: Uyga qaytish", "Qasoskorlar 3 | adabiyat jangi"
      if (cleanedNorm !== fr.baseKey) {
        const colonSplit = cleaned.match(/^(.{3,}?)\s*[:|–—-]\s*(.{2,80})$/);
        if (colonSplit?.[2]) {
          const preNum = colonSplit[1].match(/\s+(\d{1,2})\s*$/)?.[1];
          return {
            baseTitle: fr.baseTitle,
            partNumber: preNum ? Number(preNum) : 2,
            partSubtitle: colonSplit[2].trim(),
            hasExplicitTrailingNumber: true,
          };
        }
        const numSpaceSub = cleanedNorm.slice(fr.baseKey.length).trim().match(/^(\d{1,2})\s+(.{2,60})$/);
        if (numSpaceSub?.[1] && numSpaceSub?.[2]) {
          return {
            baseTitle: fr.baseTitle,
            partNumber: Number(numSpaceSub[1]) || 2,
            partSubtitle: cleaned.slice(fr.baseTitle.length).replace(/^\s*\d{1,2}\s*/, "").trim(),
            hasExplicitTrailingNumber: true,
          };
        }
        const restAfterBase = cleanedNorm.slice(fr.baseKey.length).trim();
        if (
          /^(?:va\s+|\S+ga\s+qarshi\b|\S+ni\s+|\S+\s+qarshi\b)/i.test(restAfterBase)
        ) {
          return {
            baseTitle: fr.baseTitle,
            partNumber: /\b2\b/.test(restAfterBase) ? 2 : 2,
            partSubtitle: cleaned,
            hasExplicitTrailingNumber: true,
          };
        }
      }
    }
  }

  // Case 0.5: General "Title: Subtitle" or "Title | Subtitle" when prefix is clean
  const generalColon = cleaned.match(/^([^:|–—-]{4,40})\s*[:|]\s*(.{3,80})$/);
  if (generalColon?.[1] && generalColon?.[2]) {
    const prefix = generalColon[1].trim();
    const sub = generalColon[2].trim();
    const prefixNorm = normalizeTitleKey(prefix);
    const knownFr = KNOWN_MOVIE_FRANCHISE_PARTS.find((f) => f.baseKey === prefixNorm);
    if (knownFr) {
      return {
        baseTitle: knownFr.baseTitle,
        partNumber: 2,
        partSubtitle: sub,
        hasExplicitTrailingNumber: true,
      };
    }
    const prefixNoNum = prefix.match(/^(.{3,}?)\s+(\d{1,2})$/);
    if (prefixNoNum?.[1] && prefixNoNum?.[2]) {
      const n = Number(prefixNoNum[2]);
      if (n >= 1 && n <= 15) {
        return {
          baseTitle: applyCanonicalUzbekTitle(prefixNoNum[1].trim()),
          partNumber: n,
          partSubtitle: sub,
          hasExplicitTrailingNumber: true,
        };
      }
    }
  }

  // Case 1: "Noto'g'ri burilish 7: Meros", "Qasoskorlar 4 - Final", or "Qasoskorlar 3 | adabiyat jangi"
  const numWithSub = cleaned.match(/^(.{3,}?)\s+(\d{1,2})\s*[:|–—-]\s*(.{2,60})$/);
  if (numWithSub?.[1] && numWithSub?.[2]) {
    const num = Number(numWithSub[2]);
    if (num >= 1 && num <= 15) {
      const baseClean = applyCanonicalUzbekTitle(numWithSub[1].trim());
      return {
        baseTitle: baseClean,
        partNumber: num,
        partSubtitle: numWithSub[3].trim(),
        hasExplicitTrailingNumber: true,
      };
    }
  }

  // Case 1.2: "Adolat ligasi 2 Zak snayder" — number followed by subtitle with NO punctuation
  const numSpaceSub = cleaned.match(
    /^(.{4,}?)\s+(\d{1,2})\s+([A-Za-z\u0400-\u04FF\u00C0-\u024F].{2,60})$/
  );
  if (numSpaceSub?.[1] && numSpaceSub?.[2] && numSpaceSub?.[3]) {
    const baseCandidate = numSpaceSub[1].trim();
    const num = Number(numSpaceSub[2]);
    const subCandidate = numSpaceSub[3].trim();
    const isProtectedBase =
      /\b(?:formula|area|district|studio|channel|section|agent|apollo|room|block|sector|mavsum|fasl|qism|seriya|yil)\s*$/i.test(
        baseCandidate
      );
    const isUnitOrMetaSub =
      /^(?:fasl|mavsum|sezon|season|qism|seriya|part|yil|mb|gb|kb|ta|dona|kun|oy|soat|daqiqa)\b/i.test(
        subCandidate
      );
    const baseNorm = normalizeTitleKey(baseCandidate);
    const isTrivialBase = ["kino", "film", "yangi", "qora", "qizil", "yaxshi", "bir", "ikki", "uch", "songgi", "oxirgi"].includes(baseNorm);
    if (
      !isProtectedBase &&
      !isUnitOrMetaSub &&
      !isTrivialBase &&
      num >= 1 &&
      num <= 15 &&
      /[a-zA-Z\u0400-\u04FF\u00C0-\u024F]{3,}/.test(baseCandidate)
    ) {
      return {
        baseTitle: applyCanonicalUzbekTitle(baseCandidate),
        partNumber: num,
        partSubtitle: subCandidate,
        hasExplicitTrailingNumber: true,
      };
    }
  }

  // Case 1.5: "Forsaj (2)", "Shrek (3)" — parenthesized part number
  const parenNum = cleaned.match(/^(.{3,}?)\s*\(\s*(\d{1,2})\s*\)\s*$/);
  if (parenNum?.[1] && parenNum?.[2]) {
    const baseCandidate = parenNum[1].trim();
    const num = Number(parenNum[2]);
    if (num >= 1 && num <= 15 && /[a-zA-Z\u0400-\u04FF\u00C0-\u024F]{3,}/.test(baseCandidate)) {
      return {
        baseTitle: applyCanonicalUzbekTitle(baseCandidate),
        partNumber: num,
        hasExplicitTrailingNumber: true,
      };
    }
  }

  // Case 2: "Ajdarho yuragi 3", "Jon Uik 4", "Qora pantera 1", "Temir odam - 2"
  const bareNum = cleaned.match(/^(.{3,}?)(?:\s*[-–—]\s*|\s+)(\d{1,2})$/);
  if (bareNum?.[1] && bareNum?.[2]) {
    const baseCandidate = bareNum[1].trim();
    const num = Number(bareNum[2]);
    // Do not strip numeric suffixes from obvious non-sequel titles (e.g. "Se7en", "Formula 1", "Area 51")
    const isProtectedBase = /\b(?:formula|area|district|studio|channel|section|agent|apollo|room|block|sector)\s*$/i.test(
      baseCandidate
    );
    if (!isProtectedBase && num >= 1 && num <= 15 && /[a-zA-Z\u0400-\u04FF\u00C0-\u024F]{3,}/.test(baseCandidate)) {
      return {
        baseTitle: applyCanonicalUzbekTitle(baseCandidate),
        partNumber: num,
        hasExplicitTrailingNumber: true,
      };
    }
  }

  // Case 3: Roman numeral sequels at end ("Jon Uik IV", "Matrisa III")
  const romanMatch = cleaned.match(/^(.{3,}?)\s+(II|III|IV|VI|VII|VIII|IX)\s*$/);
  if (romanMatch?.[1] && romanMatch?.[2]) {
    const num = ROMAN_TO_PART_NUM[romanMatch[2].toUpperCase()];
    if (num >= 2 && num <= 9) {
      return {
        baseTitle: applyCanonicalUzbekTitle(romanMatch[1].trim()),
        partNumber: num,
        hasExplicitTrailingNumber: true,
      };
    }
  }

  return {
    baseTitle: applyCanonicalUzbekTitle(cleaned),
    hasExplicitTrailingNumber: false,
  };
}

export function stripMovieTitleNoise(rawTitle: string): string {
  let s = (rawTitle || "")
    .replace(/@[A-Za-z0-9_.]*/g, " ")
    .replace(/(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/[A-Za-z0-9_+?=&/%-]+/gi, " ")
    .replace(/#[A-Za-z0-9_\u0400-\u04FF]+/g, " ")
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+/gu, " ")
    // Replace decorative arrows, bullets, bars, and quotation marks
    .replace(/[➺→➜➤➔➢➣►▸▶‣•▪▫◆◇★☆🔹🔸◾▫«»""„‟¦]+/g, " ")
    // Remove empty brackets like "[ ]", "( )", "{ }"
    .replace(/\[\s*\]|\(\s*\)|\{\s*\}/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Detect site watermarks (Uzmovie, Uzmovi, Asilmedia, Kinogo, etc.) so leading bare "Kino " can also be removed cleanly
  const siteWatermarkRe =
    /(?:^|[\s\-–—.|,]+)(?:uzmovie|uzmovi|uzmoviy|asilmedia|asilmedya|kinogo|hdrezka|kinopub|kinokrad|lordfilm|zetflix|kinozal|tarjimakino|tarjimakinolar|uzb\s*kino|uzbek\s*kino|o['‘’']?zbek\s*kino|özbek\s*kino)(?:\.(?:net|com|tv|org|uz|ru|me|cc|to))?(?=$|[\s\-–—.|,]+)/gi;
  const hadSiteWatermark = siteWatermarkRe.test(s);
  s = s.replace(siteWatermarkRe, " ").replace(/\s+/g, " ").trim();

  // Strip leading hype/prefix tags repeatedly ("SUPER PREMYERA", "BOSHLANDI !", "PREMYERA:")
  // Require punctuation after plain nouns like KINO/FILM/SERIAL unless a site watermark was present or a known title follows.
  for (let pass = 0; pass < 4; pass++) {
    const next = s
      .replace(
        /^\s*(?:(?:SUPER|MEGA|YANGI)\s+PREMYERA(?:\s+FILMLAR)?|PREMYERA(?:\s+FILMLAR)?|BOSHLANDI\s*!*|TEZ\s+KUNDA|EKSKLUZIV|EXCLUSIVE|EXKLUSIV)\b[\s:;,\-–—!|.]*/i,
        ""
      )
      .replace(
        /^\s*(?:KINO|FILM|SERIAL|SERIALI|MULTFILM|ANIME|DORAMA|NOMI|TITLE)\s*[:;,\-–—!|]+\s*/i,
        ""
      )
      .trim();
    if (next === s) break;
    s = next;
  }

  // Strip bare leading "Kino " / "Film " / "Serial " / "Multfilm " when accompanied by a site watermark OR followed by a known title
  const barePrefixMatch = s.match(/^\s*(?:KINO|FILM|SERIAL|SERIALI|MULTFILM|ANIME|DORAMA)\s+([^\d\s][\s\S]{3,})$/i);
  if (barePrefixMatch?.[1]) {
    const rest = barePrefixMatch[1].trim();
    const restNorm = normalizeTitleKey(rest);
    const matchesKnown =
      Boolean(KNOWN_TITLE_TYPOS[restNorm]) ||
      KNOWN_SERIES_PREFIX_MAP.some((e) => e.keys.some((k) => restNorm === k || restNorm.startsWith(`${k} `))) ||
      KNOWN_MOVIE_FRANCHISE_PARTS.some((f) => restNorm === f.baseKey || restNorm.startsWith(`${f.baseKey} `));
    if (hadSiteWatermark || matchesKnown) {
      s = rest;
    }
  }

  // Cut off Russian metadata blocks starting at Качество / Озвучка / Субтитры / Страна / Жанр / Год / etc.
  s = s.replace(
    /\s*(?:\|\s*)?(?:Качество|Озвучка|Субтитры|Перевод|Страна|Жанр|Год|Режисс[её]р|В\s+ролях|Формат|Размер|Продолжительность|Длительность)\s*[:=-]?[\s\S]*$/i,
    " "
  );

  // Cut off Uzbek metadata blocks starting at Davlati / Formati / Sifati / Janri / Yili / Tili / etc.
  s = s.replace(
    /\s*(?:\|\s*)?\b(?:Davlati|Davlat|Formati|Format|Sifati|Sifat|Quality|Janri|Janr|Genre|Yili|Yil|Year|Tili|Til|Rejissor|Rejissyor|Aktyorlar|Rollarda|Davomiyligi|Hajmi|Yosh\s*chegarasi|Tavsif|Mazmuni|İzoh|Izoh|Kanal|Manba)\s*[:=-][\s\S]*$/i,
    " "
  );

  // Cut off bare trailing "Formati" / "Davlati" without colon ("Qora pantera 1 Davlati: Aqsh Formati")
  s = s.replace(/\s+\b(?:Davlati|Formati|Sifati|Janri|Tavsifi|Subtitrda|Subtitrlari(?:\s+bilan)?|Subtitr)\b[\s\S]*$/i, " ");

  // Cut off country + "filmi/seriali/multfilmi" + trailing genres ("AQSH filmi Sarguzasht", "AQSH filmi Jangari, Triller")
  s = s.replace(
    /\s+\b(?:AQSH|AQSh|Aqsh|USA|Rossiya|Rus|Turk|Turkiya|Koreya|Janubiy\s+Koreya|Hindiston|Hind|Xitoy|Yaponiya|Fransiya|Angliya|Britaniya|Buyuk\s+Britaniya|Germaniya|İspaniya|Ispaniya|İtaliya|Italiya|Kanada|Qozog['‘’]?iston|Özbekiston|O['‘’]?zbekiston|Meksika|Braziliya|Shvetsiya|Norvegiya|Ukraina|Polsha|Avstraliya|Gonkon[gk])\s+(?:badiiy\s+)?(?:filmi|kinosi|kino|film|seriali|multfilmi)\b[\s\S]*$/i,
    " "
  );

  // Cut off trailing "-yil 15-iyul FORMATDA" / "FORMATDA" / release-date announcements
  s = s
    .replace(/\s*[-–—]?\s*(?:\d{4}\s*[-–—]?\s*)?\byil\b(?:\s+\d{1,2}\s*[-–— ]?\s*(?:yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentyabr|oktyabr|noyabr|dekabr))?(?:\s+FORMATDA)?[\s\S]*$/i, " ")
    .replace(/\s+\b\d{1,2}\s*[-–— ]?\s*(?:yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentyabr|oktyabr|noyabr|dekabr)\s+(?:FORMATDA|PREMYERA|BOSHLANDI)?\b[\s\S]*$/i, " ")
    .replace(/\s+\b(?:FORMATDA|BOSHLANDI|PREMYERA|TEZ\s+KUNDA)\b!*$/i, " ");

  // Cut off trailing age ratings ("18+", "16+", "12+", "6+", "0+")
  s = s.replace(/\s+\b(?:18|16|12|6|0)\s*\+/g, " ");

  // Cut off bare trailing genre words after space/comma/slash ("... Jangari, Triller", "... Sarguzasht")
  s = s.replace(
    /\s*[,/|–—-]?\s*\b(?:Jangari|Triller|Sarguzasht|Fantastika|Fentezi|Qo['‘’]?rqinchli|Ujas|Kriminal|Detektiv|Tarixiy|Harbiy|Melodrama|Biografiya|Hujjatli|Komediya|Drama)\b(?:\s*[,/|–—-]\s*\b(?:Jangari|Triller|Sarguzasht|Fantastika|Fentezi|Qo['‘’]?rqinchli|Ujas|Kriminal|Detektiv|Tarixiy|Harbiy|Melodrama|Biografiya|Hujjatli|Komediya|Drama|Oilaviy|Sport|Musiqiy)\b)*\s*$/i,
    " "
  );

  s = s
    .replace(
      /\b(?:ujas|triller|fantastika|jangari|komediya|drama|melodrama|detektiv|sarguzasht)\s+(?=(?:o['‘’']?zbek|özbek|uzbek)\b)/gi,
      " "
    )
    .replace(
      /\(?\s*(?:O['‘’']?zbek|Özbek|Uzbek|Rus|Turk|Koreys|İngliz|Ingliz)\s*(?:tilida|cha)?(?:\s*\([^)]+\))?\s*\)?/gi,
      " "
    )
    .replace(/\(?\s*(?:O['‘’']?zbekcha|Özbekça|Uzbekcha)\s*dublyaj\s*\)?/gi, " ")
    .replace(
      /\b(?:original\s+(?:kesilmagan(?:\s+hd)?|hd|4k|1080p|720p|versiya|audio|sifat)|kesilmagan(?:\s+hd)?|tarjima\s*(?:kinolar?|kino|filmlar?|film)|tarjima|dublyaj|subtitrda|subtitr|to['‘’']?liq\s+(?:qism|holda)|barcha\s+qismlar)\b/gi,
      " "
    )
    .replace(/\[(?:4K|2160p|1080p|720p|480p|360p|HD|FUL+\s*HD|HDRip|WEB-?DL|BluRay)[^\]]*\]/gi, " ")
    .replace(/\((?:4K|2160p|1080p|720p|480p|360p|HD|FUL+\s*HD|HDRip|WEB-?DL|BluRay)[^)]*\)/gi, " ")
    .replace(/\b(?:FUL+\s*HD|FULL\s*HD|ULTRA\s*HD|4K\s*UHD|4K|2160p|1080[hp]p?|720[hp]p?|480[hp]p?|360[hp]p?|HDRip|WEB-?DL|BluRay|CAMRip|HD)\b/gi, " ")
    // Strip file sizes and broken channel fragments like ": 622 MB", "7. MB", "1- lar", "3.Qism"
    .replace(/[:;\-–—]?\s*\b\d{1,4}(?:[.,]\d*)?\s*(?:MB|GB|KB)\b/gi, " ")
    .replace(/\b\d{1,3}\s*[-–—]\s*lar\b/gi, " ")
    .replace(/\(?\s*\b\d{1,3}\s*[-–—._:/ ]?\s*(?:qism|seriya|part)\b\s*\)?/gi, " ")
    .replace(/\[\s*\]|\(\s*\)|\{\s*\}/g, " ")
    .replace(/\s+\b(?:tarjima|serial|seriali|seriallar|series)\b\s*$/i, " ")
    .replace(/^[\s\-–—:|.,;@‣•▪▸►▶➺→➜➤➔/\\!?]+|[\s\-–—:|.,;@‣•▪▸►▶➺→➜➤➔/\\!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Handle "Uenzdey / Wednesday" -> keep first clean part if both halves are same title alias
  const slashParts = s.split(/\s*\/\s*/).map((p) => p.trim()).filter(Boolean);
  if (slashParts.length === 2 && slashParts[0].length >= 3 && slashParts[1].length >= 3) {
    const k0 = normalizeTitleKey(slashParts[0]);
    const k1 = normalizeTitleKey(slashParts[1]);
    if (KNOWN_TITLE_TYPOS[k0] && KNOWN_TITLE_TYPOS[k1] && KNOWN_TITLE_TYPOS[k0] === KNOWN_TITLE_TYPOS[k1]) {
      s = KNOWN_TITLE_TYPOS[k0];
    } else if (/^[a-zA-Z\s:'-]+$/.test(slashParts[1]) && !/^[a-zA-Z\s:'-]+$/.test(slashParts[0])) {
      s = slashParts[0];
    } else if (k0 !== k1 && KNOWN_SERIES_PREFIX_MAP.some((e) => e.keys.includes(k0) && e.keys.includes(k1))) {
      s = KNOWN_SERIES_PREFIX_MAP.find((e) => e.keys.includes(k0))!.canonical;
    }
  }

  // Strip trailing lone "serial"/"seriali" after removing size/season tags
  s = s
    .replace(/\s+\b(?:serial|seriali|seriallar)\b\s*$/i, "")
    .replace(/^[\s\-–—:|.,;@!]+|[\s\-–—:|.,;@!]+$/g, "")
    .trim();

  const letters = s.replace(/[^\p{L}]/gu, "");
  const upperLetters = s.replace(/[^\p{Lu}]/gu, "");
  if (letters.length >= 4 && upperLetters.length / letters.length >= 0.7) {
    s = s
      .split(" ")
      .map((w) => {
        if (/^(?:II|III|IV|VI|VII|VIII|IX|XI|XII|VIP)$/i.test(w)) return w.toUpperCase();
        if (w.length <= 1) return w;
        return w[0].toUpperCase() + w.slice(1).toLowerCase();
      })
      .join(" ");
  }

  // Ensure clean space after colon when followed directly by letters (e.g. "Yirtqich qushlar:Xarli" -> "Yirtqich qushlar: Xarli")
  s = s.replace(/([^\d\s]):(?=[^\s/\\])/g, "$1: ");

  return applyCanonicalUzbekTitle(s.trim());
}

export function parseStructuredMovieCaption(rawCaption: string): ParsedStructuredCaption {
  const cleanedRaw = rawCaption
    .replace(/@[A-Za-z0-9_.]*/g, " ")
    .replace(/(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/[A-Za-z0-9_+?=&/%-]+/gi, " ")
    .replace(/#[A-Za-z0-9_\u0400-\u04FF]+/g, " ")
    .replace(/\uFE0F/g, "")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();

  const stopMarkers =
    "(?=\\n|$|(?:🇺🇿|🇷🇺|🇺🇸|🇬🇧|🇹🇷|🇰🇷|🇯🇵|🇮🇳|✏️|🎥|🎞|📅|📆|💎|📀|📺|🎬|🎭|🔊|💬|ℹ️|⭐️|⭐|📝|📌|👉|🔞|🔰)|\\b(?:Nomi|Sarlavha|Film|Serial|Title|Janr|Janri|Genre|Yil|Yili|Year|Til|Tili|Lang|Sifat|Sifati|Quality|Yosh\\s*chegarasi|Davlat|Tavsif|İzoh|Izoh|Qism|Fasl|Mavsum|Kategoriya|Bölim|Bolim)\\s*[:=-])";

  const extractField = (labelPattern: string): string | undefined => {
    const rx = new RegExp(`(?:${labelPattern})\\s*[:=-]\\s*(.+?)${stopMarkers}`, "i");
    const m = cleanedRaw.match(rx);
    if (!m?.[1]) return undefined;
    const trimmed = m[1].trim();
    if (trimmed.startsWith("(") && trimmed.endsWith(")")) {
      return trimmed.slice(1, -1).trim() || undefined;
    }
    return trimmed || undefined;
  };

  const extractedTitle = extractField("Nomi|Sarlavha|Film\\s*nomi|Serial\\s*nomi|Title|Name");
  const extractedGenre = extractField("Janr|Janri|Genre");
  const extractedYearStr = extractField("Yil|Yili|Year|Ishlab\\s*chiqarilgan");
  const extractedLang = extractField("Til|Tili|Tarjima|Ovoz|Language");
  const extractedDesc = extractField("Tavsif|Mazmuni|Haqida|Description|İzoh|Izoh");
  const extractedCatRaw = extractField("Kategoriya|Tur|Turi|Bölim|Bolim|Category");
  const extractedSeasonStr = extractField("Fasl|Mavsum|Season");
  const extractedEpStr = extractField("Qism|Seriya|Episode|Part");
  const extractedQualityField = extractField("Sifat|Sifati|Quality");

  let detectedLang = extractedLang;
  if (!detectedLang) {
    const uzMatch = cleanedRaw.match(
      /((?:O['‘’']?zbek|Özbek|Rus|Turk|Koreys|İngliz|Ingliz)\s+tilida(?:\s*\([^)]+\))?|O['‘’']?zbekcha\s+dublyaj|Özbekça\s+dublyaj)/i
    );
    if (uzMatch?.[1]) {
      detectedLang = uzMatch[1].trim();
    }
  }

  const qualitySource = extractedQualityField || cleanedRaw;
  const qualityMatch = qualitySource.match(
    /\b(4K(?:\s*UHD)?|2160p|1080p(?:\s*HD)?|FUL+\s*HD\s*\(?\d{3,4}p\)?|Full\s*HD|720p(?:\s*HD)?|480p|360p)\b/i
  );
  const extractedQuality = qualityMatch?.[1]
    ? qualityMatch[1].replace(/\s+/g, " ").trim()
    : undefined;

  let detectedCat: string | undefined;
  if (extractedCatRaw) {
    const cn = normalizeUzbekForMatch(extractedCatRaw);
    if (cn.includes("serial")) detectedCat = "serial";
    else if (cn.includes("mult")) detectedCat = "multfilm";
    else if (cn.includes("boshqa")) detectedCat = "boshqa";
    else if (cn.includes("kino") || cn.includes("film")) detectedCat = "kino";
  }

  const hasExplicitSerialSignal =
    /\b(?:serial|seriali|seriallar|sezon|mavsum|fasl|season|s\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3}|\d{1,2}\s*[-–— ]?\s*(?:sezon|mavsum|fasl))\b/i.test(
      cleanedRaw
    );
  if (!detectedCat && hasExplicitSerialSignal) {
    detectedCat = "serial";
  }

  let workingForHint = extractedTitle || "";
  if (!workingForHint) {
    const firstNonMeta = cleanedRaw
      .split("\n")
      .map((line) => line.trim())
      .filter(
        (line) =>
          line.length > 0 &&
          !/^(?:🇺🇿|🇷🇺|🇺🇸|✏️|🎥|📅|💎|📀|🔞)?\s*(?:Janr|Janri|Yil|Yili|Til|Tili|Yosh\s*chegarasi|Sifat|Sifati|Davlat|Tavsif|Kanal|Bot)\s*[:=-]/i.test(
            line
          )
      )
      .join(" ");

    workingForHint = firstNonMeta
      .replace(
        /(?:🎞|🎬|🎥|✏️|📅|💎|📀|📺|🇺🇿|🇷🇺|🇺🇸)?\s*\b(?:Sifat|Sifati|Quality|Janr|Janri|Genre|Yil|Yili|Year|Til|Tili|Yosh\s*chegarasi|Davlat|Tavsif)\s*[:=-][\s\S]*$/i,
        " "
      )
      .replace(/(?:🇺🇿|🇷🇺|🇺🇸|✏️|🎥|📅|💎|📀|🔞|🎬|🎞|🔥|✨|🌟)\s*/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const hintFromTitle = parseEpisodeHint(
    `${workingForHint} ${extractedSeasonStr ? `${extractedSeasonStr}-fasl` : ""} ${extractedEpStr ? `${extractedEpStr}-qism` : ""}`,
    1,
    1
  );
  const fullHint = parseEpisodeHint(cleanedRaw, 1, 1);
  const hasExplicitPart =
    Boolean(extractedEpStr) ||
    Boolean(extractedSeasonStr) ||
    /(?:\b\d{1,3}\s*[-–—._:/ ]?\s*(?:ta\s*)?(?:qism|seriya|part|серия)\b|\b\d{1,2}\s*[-–—._:/ ]?\s*(?:fasl|mavsum|sezon|season|сезон)\b|\b(?:fasl|mavsum|sezon|season|сезон)\s*[:#._\- ]?\s*\d{1,2}\b|\b(?:qism|seriya|ep|episode|серия)\s*[:#._\- ]?\s*\d{1,3}\b|\bs\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3}\b|\b\d{1,2}x\d{1,3}\b|\b\d{1,3}\s*\.\s*(?:MB|GB)\b|\b\d{1,3}\s*-\s*lar\b)/i.test(
      cleanedRaw
    );

  // Strip noise tags, language markers, quality brackets, quotes, @, sizes, serial keyword, and part markers from title
  let cleanTitle = stripMovieTitleNoise(
    (extractedTitle || workingForHint || rawCaption)
      .replace(
        /\s*(?:🎞|🎬|🎥|✏️|📅|💎|📀|📺)?\s*\b(?:Sifat|Sifati|Quality|Janr|Janri|Genre|Yosh\s*chegarasi|Davlat|Davlati|Format|Formati|Tavsif)\s*[:=-][\s\S]*$/i,
        " "
      )
      .replace(/(?:^|\s|\()(?:s\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3}|\d{1,2}x\d{1,3})(?:\)|\s|$)/gi, " ")
      .replace(/\(?\s*\b\d{1,2}\s*[-–—._:/ ]?\s*(?:fasl|mavsum|sezon|season|сезон)\b\s*\)?/gi, " ")
      .replace(/\(?\s*\b(?:fasl|mavsum|sezon|season|сезон)\s*[:#._\- ]?\s*\d{1,2}\b\s*\)?/gi, " ")
      .replace(/\(?\s*\b\d{1,3}\s*[-–—._:/ ]?\s*(?:ta\s*)?(?:qism|seriya|part|серия)\b\s*\)?/gi, " ")
      .replace(/\(?\s*\b(?:qism|seriya|ep|episode|серия)\s*[:#._\- ]?\s*\d{1,3}\b\s*\)?/gi, " ")
      .replace(/[:;\-–—]?\s*\b\d{1,4}(?:[.,]\d*)?\s*(?:MB|GB|KB)\b/gi, " ")
      .replace(/\b\d{1,3}\s*[-–—]\s*lar\b/gi, " ")
      .replace(/\s+\b(?:serial|seriali|seriallar|series)\b(?:\s+|$)/gi, " ")
  );

  if (!cleanTitle) {
    cleanTitle = stripMovieTitleNoise(rawCaption.slice(0, 80));
  }

  const yearCandidate =
    (extractedYearStr && extractedYearStr.match(/\b(19\d{2}|20\d{2})\b/)?.[1]) ||
    cleanedRaw.match(/\b(19\d{2}|20\d{2})\b/)?.[1];

  const splitRes = splitPrimaryAndParentheticalOriginalTitle(
    cleanTitle,
    yearCandidate ? Number(yearCandidate) : undefined
  );

  const sanitizedExtractedDesc = extractedDesc
    ? rewriteBotMentionsAndLinks(extractedDesc, getCanonicalBotHandle(), false)
    : undefined;

  return {
    title: splitRes.title,
    originalTitle: splitRes.originalTitle,
    genre: extractedGenre?.replace(/[()]/g, "").trim(),
    year: splitRes.extractedYear || (yearCandidate ? Number(yearCandidate) : undefined),
    language: detectedLang,
    quality: extractedQuality,
    categoryId: detectedCat,
    description: sanitizedExtractedDesc,
    season: Number(extractedSeasonStr) || (hasExplicitPart ? fullHint.season || hintFromTitle.season : undefined),
    episodeNumber:
      Number(extractedEpStr) || (hasExplicitPart ? fullHint.episodeNumber || hintFromTitle.episodeNumber : undefined),
    hasExplicitPart,
  };
}

export function extractTitleAndEpisodeHint(
  raw: string,
  skipCatalogFuzzyMatch = false
): {
  baseTitle: string;
  hasExplicitPart: boolean;
  season: number;
  episodeNumber: number;
  year?: number;
  parsedCaption: ParsedStructuredCaption;
} {
  const structured = parseStructuredMovieCaption(raw);
  let working = structured.title || raw.trim();
  const yearMatch = working.match(/\b(19\d{2}|20\d{2})\b/);
  const year = structured.year || (yearMatch ? Number(yearMatch[1]) : undefined);

  let hasExplicitPart = structured.hasExplicitPart;
  let season = structured.season || 1;
  let episodeNumber = structured.episodeNumber || 1;

  // S01E05, s-2 e-1, or 1x05
  const sxe = raw.match(
    /(?:^|\s|\()(?:s\s*[-_.]?\s*(\d{1,2})\s*[.\-_ ]*e\s*[-_.]?\s*(\d{1,3})|(\d{1,2})x(\d{1,3}))(?:\)|\s|$)/i
  );
  if (sxe) {
    hasExplicitPart = true;
    season = Number(sxe[1] || sxe[3]) || 1;
    episodeNumber = Number(sxe[2] || sxe[4]) || 1;
    working = working.replace(sxe[0], " ");
  } else {
    const fasl =
      raw.match(/(\d{1,2})\s*[-–—._:/ ]?\s*(?:fasl|mavsum|sezon|season|сезон)/i) ||
      raw.match(/(?:^|[\s([{-])(?:fasl|mavsum|sezon|season|сезон)\s*[:#._\- ]?\s*(\d{1,2})\b/i);
    if (fasl) {
      season = Number(fasl[1]) || 1;
      working = working.replace(fasl[0], " ");
      hasExplicitPart = true;
    }
    const qism = raw.match(
      /(?:\(?\s*(\d{1,3})\s*[-–—._:/ ]?\s*(?:ta\s*)?(?:qism|seriya|part|серия)\s*\)?|\(?\s*(?:qism|seriya|ep|episode|серия)\s*[:#._\- ]?\s*(\d{1,3})\s*\)?)/i
    );
    if (qism) {
      hasExplicitPart = true;
      episodeNumber = Number(qism[1] || qism[2]) || 1;
      working = working.replace(qism[0], " ");
    } else {
      const hintFallback = parseEpisodeHint(raw, episodeNumber, season);
      if (hintFallback.episodeNumber !== episodeNumber || hintFallback.season !== season) {
        hasExplicitPart = true;
        season = hintFallback.season;
        episodeNumber = hintFallback.episodeNumber;
      }
    }
  }

  if (yearMatch) {
    working = working.replace(new RegExp(`\\(?\\b${yearMatch[1]}\\b\\)?`, "g"), " ");
  }

  const cleanedBase = working
    .replace(/@[A-Za-z0-9_.]*/g, " ")
    .replace(/^[\s\-–—:|.,;«»"@]+|[\s\-–—:|.,;«»"@]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const candidateTitle = cleanedBase || structured.title || raw.trim();
  if (skipCatalogFuzzyMatch) {
    return {
      baseTitle: candidateTitle,
      hasExplicitPart,
      season,
      episodeNumber,
      year,
      parsedCaption: structured,
    };
  }
  const suggestion = suggestNormalizedMovieTitle(candidateTitle, year);
  return {
    baseTitle: suggestion.suggestedTitle || candidateTitle,
    hasExplicitPart,
    season,
    episodeNumber,
    year,
    parsedCaption: structured,
  };
}

export function isMovieSerialPromptSuppressed(movieId: string): boolean {
  const db = getDb();
  const map = getSettingJson<Record<string, string>>(db, "serialPromptDecisions", {});
  return map[movieId] === "keep_kino";
}

export function setMovieSerialPromptDecision(
  movieId: string,
  decision: "keep_kino" | "moved_serial"
): void {
  const db = getDb();
  const map = getSettingJson<Record<string, string>>(db, "serialPromptDecisions", {});
  map[movieId] = decision;
  setSettingJson(db, "serialPromptDecisions", map);
}

export function setMovieCategoryDirect(
  movieId: string,
  categoryId: string,
  actorName = "Admin"
): MovieItem | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM movies WHERE id = ?")
    .get(movieId) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const now = Date.now();
  db.prepare("UPDATE movies SET category_id = ?, updated_at = ? WHERE id = ?").run(
    categoryId,
    now,
    movieId
  );
  if (categoryId === "serial") {
    setMovieSerialPromptDecision(movieId, "moved_serial");
  }
  appendLog({
    actionType: "catalog",
    actorName,
    actorRole: "admin",
    targetModule: "movies",
    summary: `«${String(existing.title)}» kategoriyasi «${categoryId}» ga ötkazildi`,
  });
  const updated = db
    .prepare("SELECT * FROM movies WHERE id = ?")
    .get(movieId) as Record<string, unknown>;
  return rowToMovie(updated);
}

export function smartUpsertMovieOrPart(input: {
  rawTitleOrCaption: string;
  parentMovieId?: string;
  targetSeason?: number;
  targetEpisodeNumber?: number;
  categoryId?: string;
  forceCategoryId?: string;
  originalTitle?: string;
  genre?: string;
  year?: number;
  language?: string;
  quality?: string;
  accessTier?: "free" | "vip";
  description?: string;
  durationMin?: number;
  posterFileId?: string;
  telegramFileId?: string;
  fileUniqueId?: string;
  fileName?: string;
  caption?: string;
  addedById?: number;
  actorName?: string;
  deferAutoPromoteAbove10?: boolean;
  aiDetectedSeries?: boolean;
  seriesConfidence?: "high" | "medium" | "low";
  isHiddenSection?: boolean;
}): {
  mode: "movie_created" | "episode_added" | "series_created_with_episode";
  movie: MovieItem;
  episode?: EpisodeItem;
  needsSerialConfirm?: boolean;
  serialConfirmReason?: "exceeded_10_parts" | "ai_detected_series";
} {
  const db = getDb();
  const actor = input.actorName || "Admin";
  const allMovies = getMovies(true);
  const parsed = extractTitleAndEpisodeHint(input.rawTitleOrCaption);
  const meta = parsed.parsedCaption;
  const behaviors = getBotBehaviors();

  const subtitleSplit = extractSeriesPrefixIfSubtitle(parsed.baseTitle, allMovies);
  let effectiveBaseTitle = subtitleSplit.prefixTitle || parsed.baseTitle;
  let extractedSubtitle = subtitleSplit.episodeSubtitle;
  const isConfidentSeries =
    subtitleSplit.matchedKnown ||
    subtitleSplit.matchedExistingSeries ||
    isKnownSeriesTitle(effectiveBaseTitle) ||
    input.forceCategoryId === "serial" ||
    meta.categoryId === "serial" ||
    (Boolean(input.aiDetectedSeries) &&
      input.seriesConfidence === "high" &&
      !input.deferAutoPromoteAbove10);

  // Strip trailing franchise part numbers for movies (e.g. "Ajdarho yuragi 3", "Noto'g'ri burilish 7: Meros", "Qora pantera 1")
  const franchiseInfo =
    !isConfidentSeries && !extractedSubtitle
      ? extractFranchiseBaseAndPart(effectiveBaseTitle)
      : { baseTitle: effectiveBaseTitle, hasExplicitTrailingNumber: false };

  // Also detect general "Title: Subtitle", "Title | Subtitle", or "Title 2 Subtitle" when base prefix already matches an existing movie in DB
  let colonMatchedExistingParent: MovieItem | undefined;
  let colonMatchedSubtitle: string | undefined;
  if (!franchiseInfo.hasExplicitTrailingNumber) {
    const colonParts = effectiveBaseTitle.match(/^([^:|–—-]{3,45})\s*[:|–—-]\s*(.{2,80})$/);
    if (colonParts?.[1] && colonParts?.[2]) {
      const colonBaseNorm = normalizeTitleKey(applyCanonicalUzbekTitle(colonParts[1].trim()));
      if (colonBaseNorm.length >= 3) {
        colonMatchedExistingParent = allMovies.find(
          (m) => normalizeTitleKey(m.title) === colonBaseNorm
        );
        if (colonMatchedExistingParent) {
          colonMatchedSubtitle = colonParts[2].trim();
        }
      }
    }
  }

  // Always strip redundant lone trailing "1" (e.g. "Qora pantera 1" -> "Qora pantera")
  if (franchiseInfo.hasExplicitTrailingNumber && franchiseInfo.partNumber === 1 && !franchiseInfo.partSubtitle) {
    effectiveBaseTitle = franchiseInfo.baseTitle;
  }

  const baseNorm = normalizeTitleKey(effectiveBaseTitle);
  const franchiseBaseNorm = normalizeTitleKey(franchiseInfo.baseTitle || effectiveBaseTitle);

  const effectiveGenre =
    input.genre && input.genre !== "Drama" ? input.genre : meta.genre || input.genre || "Drama";
  const effectiveYear = input.year || parsed.year || new Date().getFullYear();
  const effectiveLang = input.language || meta.language || "O‘zbekcha dublyaj";
  const effectiveQuality = input.quality || meta.quality || "1080p HD";
  const effectiveDesc = input.description || meta.description;
  const effectiveOriginalTitle = input.originalTitle || meta.originalTitle;

  const hiddenCatIds = getHiddenCategoryIdSet(db);
  const requestedOrMetaCat = meta.categoryId || input.categoryId;
  const rawChosenCat =
    input.forceCategoryId ||
    resolveSmartCategoryId({
      rawText: input.rawTitleOrCaption,
      title: effectiveBaseTitle,
      genre: effectiveGenre,
      requestedCategoryId: requestedOrMetaCat,
      episodesCount: parsed.hasExplicitPart ? 1 : 0,
      isSeries: isConfidentSeries,
    });
  const isTargetHidden =
    Boolean(input.isHiddenSection) || hiddenCatIds.has((rawChosenCat || "").toLowerCase());
  const chosenCat =
    !isTargetHidden && isConfidentSeries && rawChosenCat === "kino" ? "serial" : rawChosenCat;

  // Find existing movie matching explicit parentMovieId OR base title across categories (same visibility scope)
  const isCustomForcedCat = Boolean(
    input.forceCategoryId &&
      !["kino", "serial", "multfilm"].includes(input.forceCategoryId.toLowerCase())
  );
  const sameVisibilityScope = (m: MovieItem) =>
    isCustomForcedCat
      ? m.categoryId === chosenCat
      : hiddenCatIds.has((m.categoryId || "").toLowerCase()) === isTargetHidden;

  let existingParent = input.parentMovieId
    ? allMovies.find((m) => m.id === input.parentMovieId)
    : allMovies.find(
        (m) => normalizeTitleKey(m.title) === baseNorm && m.categoryId === chosenCat
      ) ||
      allMovies.find(
        (m) => sameVisibilityScope(m) && normalizeTitleKey(m.title) === baseNorm
      );

  let inferredTrailingEp: number | undefined;
  let promoteNumberedParentTitle: string | undefined;

  if (!existingParent && colonMatchedExistingParent && sameVisibilityScope(colonMatchedExistingParent)) {
    existingParent = colonMatchedExistingParent;
    promoteNumberedParentTitle = colonMatchedExistingParent.title;
    const existingEpCount = getEpisodes(colonMatchedExistingParent.id, true).length;
    inferredTrailingEp = parsed.episodeNumber || Math.max(2, existingEpCount + 1);
    if (!extractedSubtitle && colonMatchedSubtitle) {
      extractedSubtitle = colonMatchedSubtitle;
    }
  }

  if (!existingParent && franchiseInfo.hasExplicitTrailingNumber && franchiseInfo.partNumber) {
    const matchesFranchiseSibling = (m: MovieItem) => {
      const mNorm = normalizeTitleKey(m.title);
      if (mNorm === franchiseBaseNorm) return true;
      const mFrac = extractFranchiseBaseAndPart(m.title);
      return Boolean(
        mFrac.hasExplicitTrailingNumber &&
          normalizeTitleKey(mFrac.baseTitle) === franchiseBaseNorm
      );
    };
    const matchedSibling =
      allMovies.find((m) => m.categoryId === chosenCat && matchesFranchiseSibling(m)) ||
      allMovies.find((m) => sameVisibilityScope(m) && matchesFranchiseSibling(m));
    if (matchedSibling) {
      existingParent = matchedSibling;
      inferredTrailingEp = franchiseInfo.partNumber;
      promoteNumberedParentTitle = franchiseInfo.baseTitle;
      if (franchiseInfo.partSubtitle && !extractedSubtitle) {
        extractedSubtitle =
          chosenCat === "serial"
            ? `${franchiseInfo.partNumber}-qism: ${franchiseInfo.partSubtitle}`
            : franchiseInfo.partSubtitle;
      }
    }
  } else if (existingParent && franchiseInfo.hasExplicitTrailingNumber && franchiseInfo.partNumber) {
    // e.g. existingParent is already "Qora pantera" and part 2 arrives ("Qora pantera 2")
    inferredTrailingEp = franchiseInfo.partNumber;
    promoteNumberedParentTitle = franchiseInfo.baseTitle;
    if (franchiseInfo.partSubtitle && !extractedSubtitle) {
      extractedSubtitle =
        chosenCat === "serial"
          ? `${franchiseInfo.partNumber}-qism: ${franchiseInfo.partSubtitle}`
          : franchiseInfo.partSubtitle;
    }
  } else if (
    !existingParent &&
    !franchiseInfo.hasExplicitTrailingNumber &&
    !isConfidentSeries &&
    !parsed.hasExplicitPart
  ) {
    // e.g. "Ajdarho yuragi 2" or "Avatar: Suv yöli" was added first, and now "Ajdarho yuragi" / "Avatar" (part 1) arrives
    const matchesNumberedSibling = (m: MovieItem) => {
      const mFrac = extractFranchiseBaseAndPart(m.title);
      if (
        mFrac.hasExplicitTrailingNumber &&
        normalizeTitleKey(mFrac.baseTitle) === baseNorm
      ) {
        return true;
      }
      const mColon = m.title.match(/^([^:|–—-]{3,45})\s*[:|–—-]\s*(.{2,80})$/);
      return Boolean(mColon?.[1] && normalizeTitleKey(applyCanonicalUzbekTitle(mColon[1].trim())) === baseNorm);
    };
    const numberedSibling =
      allMovies.find((m) => m.categoryId === chosenCat && matchesNumberedSibling(m)) ||
      allMovies.find((m) => sameVisibilityScope(m) && matchesNumberedSibling(m));
    if (numberedSibling) {
      existingParent = numberedSibling;
      inferredTrailingEp = 1;
      promoteNumberedParentTitle = effectiveBaseTitle;
    }
  }

  const hasTargetSlot = typeof input.targetEpisodeNumber === "number" && input.targetEpisodeNumber > 0;
  const targetSeason = Math.max(1, Math.floor(input.targetSeason || parsed.season || 1));
  const shouldAttachAsPart =
    Boolean(existingParent) &&
    (Boolean(input.parentMovieId) ||
      hasTargetSlot ||
      Boolean(inferredTrailingEp) ||
      Boolean(extractedSubtitle) ||
      parsed.hasExplicitPart ||
      behaviors.autoGroupPartsByTitle);

  if (existingParent && shouldAttachAsPart) {
    let parentRec: MovieItem = existingParent;
    return withTransaction(db, () => {
      if (input.posterFileId && !parentRec.posterFileId) {
        db.prepare("UPDATE movies SET poster_file_id = ?, updated_at = ? WHERE id = ?").run(
          input.posterFileId,
          Date.now(),
          parentRec.id
        );
        parentRec = { ...parentRec, posterFileId: input.posterFileId };
      }
      const prevCategory = parentRec.categoryId;
      const existingEps = getEpisodes(parentRec.id, true);

      // Immediately promote confident series to 'serial'
      if (isConfidentSeries && !isTargetHidden && parentRec.categoryId === "kino") {
        db.prepare("UPDATE movies SET category_id = 'serial', updated_at = ? WHERE id = ?").run(
          Date.now(),
          parentRec.id
        );
        parentRec = { ...parentRec, categoryId: "serial" };
      }

      const parentFrac = extractFranchiseBaseAndPart(parentRec.title);
      const existingParentPartNum =
        parentFrac.hasExplicitTrailingNumber && parentFrac.partNumber
          ? parentFrac.partNumber
          : 1;
      if (promoteNumberedParentTitle && parentRec.title !== promoteNumberedParentTitle) {
        db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
          promoteNumberedParentTitle,
          Date.now(),
          parentRec.id
        );
        parentRec = { ...parentRec, title: promoteNumberedParentTitle };
      }

      const isParentMovieFranchise =
        parentRec.categoryId === "kino" || parentRec.categoryId === "multfilm";
      if (existingEps.length === 0 && (parentRec.telegramFileId || parentRec.videoUrl)) {
        const parentPartMeta = isParentMovieFranchise
          ? resolveMovieFranchisePartMeta({
              baseTitle: parentRec.title,
              rawText: `${parentRec.title} ${parentRec.caption || ""} ${parentRec.fileName || ""}`,
              partNumber: existingParentPartNum,
              partSubtitle: parentFrac.partSubtitle,
              year: parentRec.year,
            })
          : null;
        addSeriesEpisode(
          {
            movieId: parentRec.id,
            season: 1,
            episodeNumber: parentPartMeta ? parentPartMeta.partNumber : existingParentPartNum,
            title: parentPartMeta ? parentPartMeta.cleanTitle : `${existingParentPartNum}-qism`,
            videoFileId: parentRec.telegramFileId,
            fileUniqueId: parentRec.fileUniqueId,
            videoUrl: parentRec.videoUrl,
            fileName: parentRec.fileName,
            caption: parentRec.caption,
            durationMin: parentRec.durationMin || 60,
            accessTier: parentRec.accessTier,
            isPublished: parentRec.isPublished !== false,
          },
          actor
        );
      }

      const refreshedEps = getEpisodes(parentRec.id, true);
      const incomingPartMeta = isParentMovieFranchise
        ? resolveMovieFranchisePartMeta({
            baseTitle: parentRec.title,
            rawText: `${input.rawTitleOrCaption} ${input.caption || ""} ${input.fileName || ""}`,
            partNumber: hasTargetSlot
              ? Math.max(1, Math.floor(input.targetEpisodeNumber!))
              : inferredTrailingEp || (parsed.hasExplicitPart ? parsed.episodeNumber : undefined),
            partSubtitle: extractedSubtitle || franchiseInfo.partSubtitle,
            year: input.year || parsed.year,
          })
        : null;

      let targetEpNum = hasTargetSlot
        ? Math.max(1, Math.floor(input.targetEpisodeNumber!))
        : incomingPartMeta && (inferredTrailingEp || franchiseInfo.hasExplicitTrailingNumber)
          ? incomingPartMeta.partNumber
          : inferredTrailingEp
            ? inferredTrailingEp
            : parsed.hasExplicitPart
              ? parsed.episodeNumber
              : refreshedEps
                  .filter((e) => e.season === targetSeason)
                  .reduce((mx, e) => Math.max(mx, e.episodeNumber), 0) + 1;

      const epTitle = incomingPartMeta
        ? incomingPartMeta.cleanTitle
        : stripEpisodeNumberPrefix(extractedSubtitle || "") || `${targetEpNum}-qism`;

      const slotConflict = refreshedEps.find(
        (e) => e.season === targetSeason && e.episodeNumber === targetEpNum
      );
      if (slotConflict) {
        if (!parsed.hasExplicitPart && !hasTargetSlot) {
          targetEpNum =
            refreshedEps
              .filter((e) => e.season === targetSeason)
              .reduce((mx, e) => Math.max(mx, e.episodeNumber), 0) + 1;
        } else {
          const replaced = replaceEpisodeVideo({
            episodeId: slotConflict.id,
            videoFileId: input.telegramFileId,
            fileUniqueId: input.fileUniqueId,
            fileName: input.fileName,
            caption: input.caption,
            title: epTitle,
            actorName: actor,
          });
          const refreshedMovie = getMovies(true).find((m) => m.id === parentRec.id)!;
          return { mode: "episode_added", movie: refreshedMovie, episode: replaced };
        }
      }

      const finalEpTitle =
        incomingPartMeta && !extractedSubtitle && !franchiseInfo.partSubtitle
          ? resolveMovieFranchisePartMeta({
              baseTitle: parentRec.title,
              rawText: `${input.rawTitleOrCaption} ${input.caption || ""} ${input.fileName || ""}`,
              partNumber: targetEpNum,
              year: input.year || parsed.year,
            }).cleanTitle
          : epTitle;

      const ep = addSeriesEpisode(
        {
          movieId: parentRec.id,
          season: targetSeason,
          episodeNumber: targetEpNum,
          title: finalEpTitle,
          videoFileId: input.telegramFileId,
          fileUniqueId: input.fileUniqueId,
          fileName: input.fileName,
          caption: input.caption,
          durationMin: input.durationMin || parentRec.durationMin || 45,
          accessTier: input.accessTier || parentRec.accessTier,
          isPublished: true,
        },
        actor
      );
      let refreshedMovie = getMovies(true).find((m) => m.id === parentRec.id)!;
      let needsSerialConfirm = false;
      let serialConfirmReason: "exceeded_10_parts" | "ai_detected_series" | undefined;

      // Only prompt when uncertain & originally sitting in 'kino'
      if (!isConfidentSeries && input.deferAutoPromoteAbove10 && prevCategory === "kino") {
        const epTotal = refreshedMovie.episodesCount || getEpisodes(refreshedMovie.id, true).length;
        if (epTotal > 10) {
          db.prepare("UPDATE movies SET category_id = 'kino', updated_at = ? WHERE id = ?").run(
            Date.now(),
            refreshedMovie.id
          );
          refreshedMovie = getMovies(true).find((m) => m.id === parentRec.id)!;
          needsSerialConfirm = true;
          serialConfirmReason = "exceeded_10_parts";
        } else if (
          refreshedMovie.categoryId === "kino" &&
          input.aiDetectedSeries &&
          !isMovieSerialPromptSuppressed(refreshedMovie.id)
        ) {
          needsSerialConfirm = true;
          serialConfirmReason = "ai_detected_series";
        }
      }

      return {
        mode: "episode_added",
        movie: refreshedMovie,
        episode: ep,
        needsSerialConfirm,
        serialConfirmReason,
      };
    });
  }

  // Brand-new movie or brand-new multi-part series
  if (parsed.hasExplicitPart || hasTargetSlot || extractedSubtitle || isConfidentSeries) {
    const epNum = hasTargetSlot
      ? Math.max(1, Math.floor(input.targetEpisodeNumber!))
      : parsed.hasExplicitPart
        ? parsed.episodeNumber
        : 1;
    const epTitle = extractedSubtitle || `${epNum}-qism`;
    return withTransaction(db, () => {
      const code = isTargetHidden ? generateNextHiddenCode() : generateNextUniqueMovieCode();
      const parent = upsertMovie(
        {
          code,
          title: effectiveBaseTitle,
          originalTitle: effectiveOriginalTitle,
          categoryId: chosenCat,
          genre: effectiveGenre,
          year: effectiveYear,
          durationMin: input.durationMin || 45,
          quality: effectiveQuality as MovieItem["quality"],
          language: effectiveLang,
          accessTier: input.accessTier || "free",
          isPremiere: !isTargetHidden,
          isPublished: true,
          isHiddenSection: isTargetHidden,
          posterFileId: input.posterFileId,
          addedById: input.addedById,
          episodesCount: 1,
          description:
            effectiveDesc ||
            (isTargetHidden
              ? `${effectiveBaseTitle} — maxfiy bo‘lim kontenti.`
              : `${effectiveBaseTitle} — ko‘p qismli sifatli kontent.`),
        },
        actor
      );
      const ep = addSeriesEpisode(
        {
          movieId: parent.id,
          season: targetSeason,
          episodeNumber: epNum,
          title: epTitle,
          videoFileId: input.telegramFileId,
          fileUniqueId: input.fileUniqueId,
          fileName: input.fileName,
          caption: input.caption,
          durationMin: input.durationMin || 45,
          accessTier: input.accessTier || "free",
          isPublished: true,
        },
        actor
      );
      const refreshedMovie = getMovies(true).find((m) => m.id === parent.id)!;
      const needsSerialConfirm = Boolean(
        !isConfidentSeries &&
          input.deferAutoPromoteAbove10 &&
          refreshedMovie.categoryId === "kino" &&
          input.aiDetectedSeries &&
          !isMovieSerialPromptSuppressed(refreshedMovie.id)
      );
      return {
        mode: "series_created_with_episode",
        movie: refreshedMovie,
        episode: ep,
        needsSerialConfirm,
        serialConfirmReason: needsSerialConfirm ? "ai_detected_series" : undefined,
      };
    });
  }

  const code = isTargetHidden ? generateNextHiddenCode() : generateNextUniqueMovieCode();
  const saved = upsertMovie(
    {
      code,
      title: effectiveBaseTitle,
      originalTitle: effectiveOriginalTitle,
      categoryId: chosenCat,
      genre: effectiveGenre,
      year: effectiveYear,
      durationMin: input.durationMin || 110,
      quality: effectiveQuality as MovieItem["quality"],
      language: effectiveLang,
      accessTier: input.accessTier || "free",
      isPremiere: !isTargetHidden,
      isPublished: true,
      isHiddenSection: isTargetHidden,
      posterFileId: input.posterFileId,
      telegramFileId: input.telegramFileId,
      fileUniqueId: input.fileUniqueId,
      fileName: input.fileName,
      caption: input.caption,
      addedById: input.addedById,
      description:
        effectiveDesc ||
        (isTargetHidden
          ? `${effectiveBaseTitle} — maxfiy bo‘lim kontenti.`
          : `${effectiveBaseTitle} — yuqori sifatli o‘zbekcha film.`),
    },
    actor
  );
  const needsSerialConfirm = Boolean(
    !isConfidentSeries &&
      input.deferAutoPromoteAbove10 &&
      saved.categoryId === "kino" &&
      input.aiDetectedSeries &&
      !isMovieSerialPromptSuppressed(saved.id)
  );
  return {
    mode: "movie_created",
    movie: saved,
    needsSerialConfirm,
    serialConfirmReason: needsSerialConfirm ? "ai_detected_series" : undefined,
  };
}

export interface CatalogCleanupStats {
  cleanedTitles: number;
  mergedGroups: number;
  mergedMoviesRemoved: number;
  repositionedEpisodes: number;
  dedupedEpisodes: number;
}

export interface AiNormalizedTitleItem {
  id: string;
  cleanUzbekTitle: string;
  franchiseBaseTitle?: string;
  isSeries?: boolean;
  season?: number;
  partOrEpisodeNumber?: number;
  partSubtitle?: string;
}

/**
 * Idempotent, crash-safe cleanup & reorganization pass for the entire catalog:
 * - Cleans noisy titles (arrows, Russian/Uzbek metadata, country+filmi+genres, hype tags, MB/Hp/18+/subtitrda, typos)
 * - Strips redundant lone trailing "1" from standalone movies (e.g. "Qora pantera 1" -> "Qora pantera")
 * - Merges fragmented series rows (e.g. "Egrilik sari 1.Qism", "Egrilik sari 3.Qism", "SUPER PREMYERA Ajdar uyi ...") into ONE series in 'serial'
 * - Re-parses each episode's exact season & episode number so 1-mavsum 7-qism goes to 1-mavsum and 3-mavsum 4-qism goes to 3-mavsum
 * - Merges multi-part movie franchises (2+ parts, e.g. "Ajdarho yuragi 1/2/3", "Jon Uik 1/2/4", "Temir odam 1/2/3", "O‘rgimchak odam 1/2") under ONE clean button inside 'kino' / 'multfilm'
 * - Deduplicates identical file_unique_id slots
 */
export function reorganizeAndCleanCatalog(dbInstance?: DatabaseSync): CatalogCleanupStats {
  const db = dbInstance ?? getDb();
  const stats: CatalogCleanupStats = {
    cleanedTitles: 0,
    mergedGroups: 0,
    mergedMoviesRemoved: 0,
    repositionedEpisodes: 0,
    dedupedEpisodes: 0,
  };

  const ensureSeasonRow = (seriesId: string, seasonNum: number): string => {
    const safeSeason = Math.max(1, Math.floor(seasonNum || 1));
    const existing = db
      .prepare("SELECT id, title FROM series_seasons WHERE series_id = ? AND season_number = ?")
      .get(seriesId, safeSeason) as { id: string; title: string } | undefined;
    const expectedTitle = `${safeSeason}-mavsum`;
    if (existing) {
      if (/^\d+-fasl$/i.test(existing.title)) {
        db.prepare("UPDATE series_seasons SET title = ? WHERE id = ?").run(
          expectedTitle,
          existing.id
        );
      }
      return existing.id;
    }
    const seaId = `sea-${seriesId}-${safeSeason}`;
    db.prepare(
      "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, ?, ?, ?)"
    ).run(seaId, seriesId, safeSeason, expectedTitle, Date.now());
    const after = db
      .prepare("SELECT id FROM series_seasons WHERE series_id = ? AND season_number = ?")
      .get(seriesId, safeSeason) as { id: string } | undefined;
    return after?.id ?? seaId;
  };

  const makeUniqueEpisodeCode = (preferred: string, ignoreMovieId?: string): string => {
    const clean = (preferred || "").trim();
    if (clean) {
      const takenEp = db
        .prepare("SELECT 1 FROM episodes WHERE LOWER(code) = LOWER(?)")
        .get(clean);
      const takenMovie = ignoreMovieId
        ? db
            .prepare("SELECT 1 FROM movies WHERE LOWER(code) = LOWER(?) AND id != ?")
            .get(clean, ignoreMovieId)
        : db
            .prepare("SELECT 1 FROM movies WHERE LOWER(code) = LOWER(?)")
            .get(clean);
      if (!takenEp && !takenMovie) return clean;
    }
    for (let tries = 0; tries < 50; tries++) {
      const candidate = generateNextUniqueMovieCode();
      const taken = db
        .prepare("SELECT 1 FROM episodes WHERE LOWER(code) = LOWER(?) UNION SELECT 1 FROM movies WHERE LOWER(code) = LOWER(?)")
        .get(candidate, candidate);
      if (!taken) return candidate;
    }
    return `E${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 90 + 10)}`;
  };

  withTransaction(db, () => {
    const now = Date.now();
    // Standardize existing season labels from X-fasl -> X-mavsum
    const allSeasons = db
      .prepare("SELECT id, season_number, title FROM series_seasons")
      .all() as Array<{ id: string; season_number: number; title: string }>;
    for (const sea of allSeasons) {
      if (/^\d+-fasl$/i.test(String(sea.title || ""))) {
        db.prepare("UPDATE series_seasons SET title = ? WHERE id = ?").run(
          `${Number(sea.season_number) || 1}-mavsum`,
          sea.id
        );
      }
    }

    const rawRows = db
      .prepare(
        "SELECT * FROM movies WHERE COALESCE(is_hidden_section, 0) = 0 ORDER BY CAST(code AS INTEGER) ASC, created_at ASC"
      )
      .all() as Record<string, unknown>[];
    if (rawRows.length === 0) return;

    const allMoviesSnapshot = rawRows.map(rowToMovie);

    interface PreparedRow {
      row: Record<string, unknown>;
      id: string;
      code: string;
      rawTitle: string;
      cleanTitle: string;
      groupTitle: string;
      groupKey: string;
      categoryId: string;
      isSeries: boolean;
      hasExplicitPart: boolean;
      season: number;
      partOrEpNumber?: number;
      partSubtitle?: string;
      epCount: number;
    }

    const epCountRows = db
      .prepare("SELECT movie_id, COUNT(*) as cnt FROM episodes GROUP BY movie_id")
      .all() as Array<{ movie_id: string; cnt: number }>;
    const epCounts = new Map<string, number>();
    for (const r of epCountRows) epCounts.set(String(r.movie_id), Number(r.cnt));

    const prepared: PreparedRow[] = [];

    for (const row of rawRows) {
      const id = String(row.id);
      const code = String(row.code);
      const rawTitle = String(row.title || "").trim();
      const rawCaption = String(row.caption || "").trim();
      const rawFileName = String(row.file_name || "").replace(/\.[^.]+$/, "").replace(/[._]+/g, " ").trim();
      const origCat = String(row.category_id || "kino");
      const epCount = epCounts.get(id) ?? 0;

      // Always prioritize cleaning the stored title first (so movie cards don't inherit random caption noise)
      const fromTitle = extractTitleAndEpisodeHint(rawTitle, true);
      const fromCaption = rawCaption ? extractTitleAndEpisodeHint(rawCaption, true) : null;
      const fromCombined = parseEpisodeHint(
        `${rawTitle}\n${rawCaption}\n${rawFileName}`,
        fromTitle.hasExplicitPart ? fromTitle.episodeNumber : fromCaption?.episodeNumber || 1,
        fromTitle.hasExplicitPart ? fromTitle.season : fromCaption?.season || 1
      );

      let workingTitle =
        fromTitle.baseTitle && fromTitle.baseTitle.length >= 2
          ? fromTitle.baseTitle
          : fromCaption?.baseTitle || stripMovieTitleNoise(rawTitle) || rawTitle;

      const seriesPrefix = extractSeriesPrefixIfSubtitle(workingTitle, allMoviesSnapshot);
      if (seriesPrefix.matchedKnown || seriesPrefix.matchedExistingSeries) {
        workingTitle = seriesPrefix.prefixTitle;
      }

      const rawSignalText = `${rawTitle} ${rawCaption} ${rawFileName}`;
      const hasSerialSignal =
        origCat === "serial" ||
        seriesPrefix.matchedKnown ||
        isKnownSeriesTitle(workingTitle) ||
        /\b(?:serial|seriali|seriallar|sezon|mavsum|fasl|season|сезон|s\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3})\b/i.test(
          rawSignalText
        );

      const combinedAnimProbe = `${rawTitle} ${String(row.genre || "")} ${String(row.description || "")} ${rawCaption}`;
      const smartCat = isCartoonOrMultfilmText(combinedAnimProbe)
        ? "multfilm"
        : /\b(?:anime|naruto|one\s*piece|attack\s*on\s*titan|death\s*note|demon\s*slayer|bleach|jujutsu)\b/i.test(combinedAnimProbe)
          ? "anime"
          : hasSerialSignal
            ? "serial"
            : origCat === "multfilm"
              ? "multfilm"
              : origCat === "anime"
                ? "anime"
                : origCat === "boshqa"
                  ? "boshqa"
                  : "kino";

      const isSeries = smartCat === "serial";
      const frac = !isSeries ? extractFranchiseBaseAndPart(workingTitle) : null;

      let cleanTitle = applyCanonicalUzbekTitle(workingTitle);
      let groupTitle = cleanTitle;
      let partOrEpNumber: number | undefined;
      let partSubtitle: string | undefined = seriesPrefix.episodeSubtitle;

      if (isSeries) {
        if (fromTitle.hasExplicitPart || fromCaption?.hasExplicitPart) {
          partOrEpNumber = fromCombined.episodeNumber || fromTitle.episodeNumber || 1;
        }
      } else if (frac && frac.hasExplicitTrailingNumber && frac.partNumber) {
        groupTitle = frac.baseTitle;
        const resolvedPart = resolveMovieFranchisePartMeta({
          baseTitle: frac.baseTitle,
          rawText: `${rawTitle} ${rawCaption} ${rawFileName}`,
          partNumber: frac.partNumber,
          partSubtitle: frac.partSubtitle,
          year: Number(row.year) || undefined,
        });
        partOrEpNumber = resolvedPart.partNumber;
        partSubtitle = resolvedPart.cleanTitle;
        // Strip redundant trailing part number/subtitle on parent movie rows (e.g. "Kapitan Amerika 3" -> "Kapitan Amerika", "Qora pantera 2: Vakanda abadiy" -> "Qora pantera")
        cleanTitle = frac.baseTitle;
      }

      const groupKey =
        smartCat === "boshqa"
          ? `boshqa::${normalizeTitleKey(groupTitle)}`
          : normalizeTitleKey(groupTitle);
      const season = Math.max(
        1,
        Math.floor(isSeries ? fromCombined.season || fromTitle.season || 1 : 1)
      );

      const origDesc = String(row.description || "");
      const cleanedDesc = stripImportSpamDescription(origDesc);
      const origGenre = String(row.genre || "");
      const cleanedGenre = inferAccurateMovieGenre(workingTitle, origGenre, smartCat);

      if (cleanTitle && cleanTitle !== rawTitle) {
        db.prepare("UPDATE movies SET title = ?, category_id = ?, description = ?, genre = ?, updated_at = ? WHERE id = ?").run(
          cleanTitle,
          smartCat,
          cleanedDesc,
          cleanedGenre,
          now,
          id
        );
        stats.cleanedTitles += 1;
      } else if (smartCat !== origCat || cleanedDesc !== origDesc || cleanedGenre !== origGenre) {
        db.prepare("UPDATE movies SET category_id = ?, description = ?, genre = ?, updated_at = ? WHERE id = ?").run(
          smartCat,
          cleanedDesc,
          cleanedGenre,
          now,
          id
        );
      }

      prepared.push({
        row,
        id,
        code,
        rawTitle,
        cleanTitle: cleanTitle || rawTitle,
        groupTitle: groupTitle || cleanTitle || rawTitle,
        groupKey,
        categoryId: smartCat,
        isSeries,
        hasExplicitPart: fromTitle.hasExplicitPart || Boolean(fromCaption?.hasExplicitPart) || Boolean(partOrEpNumber),
        season,
        partOrEpNumber,
        partSubtitle,
        epCount,
      });
    }

    // Second pass: parent-prefix matching for ANY unknown "Title: Subtitle", "Title | Subtitle", or "Title 2 Subtitle"
    const standaloneBaseTitles = new Map<string, string>();
    for (const item of prepared) {
      const nKey = normalizeTitleKey(item.groupTitle);
      if (nKey.length >= 4 && !/[:|]/.test(item.groupTitle)) {
        standaloneBaseTitles.set(nKey, item.groupTitle);
      }
    }
    for (const item of prepared) {
      if (item.categoryId === "boshqa") continue;
      if (item.partOrEpNumber !== undefined) continue;
      const sepMatch = item.cleanTitle.match(/^([^:|–—-]{4,45})\s*[:|–—-]\s*(.{2,80})$/);
      if (sepMatch?.[1] && sepMatch?.[2]) {
        const prefNorm = normalizeTitleKey(applyCanonicalUzbekTitle(sepMatch[1].trim()));
        const matchedBase = standaloneBaseTitles.get(prefNorm);
        if (matchedBase && prefNorm !== normalizeTitleKey(item.groupTitle)) {
          item.groupTitle = matchedBase;
          item.groupKey = prefNorm;
          item.partSubtitle = sepMatch[2].trim();
          item.hasExplicitPart = true;
          item.partOrEpNumber = 2;
        }
      }
    }

    // Group prepared rows by normalized groupTitle (merging cross-category splits like kino/serial/multfilm)
    const groups = new Map<string, PreparedRow[]>();
    for (const item of prepared) {
      if (!normalizeTitleKey(item.groupTitle)) continue;
      const list = groups.get(item.groupKey) ?? [];
      list.push(item);
      groups.set(item.groupKey, list);
    }

    for (const [, group] of groups.entries()) {
      // Single row: still ensure its existing episodes sit in exact season/episode slots
      if (group.length === 1) {
        const only = group[0];
        if (only.epCount > 0 && only.isSeries) {
          const eps = db
            .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC, created_at ASC")
            .all(only.id) as Record<string, unknown>[];
          const seenUniqueIds = new Map<string, Record<string, unknown>>();
          const dupEpIds = new Set<string>();
          for (const ep of eps) {
            const uniq = typeof ep.file_unique_id === "string" ? ep.file_unique_id.trim() : "";
            if (!uniq) continue;
            const prev = seenUniqueIds.get(uniq);
            if (!prev) {
              seenUniqueIds.set(uniq, ep);
              continue;
            }
            const curHasVid = typeof ep.video_file_id === "string" && ep.video_file_id.trim();
            const prevHasVid = typeof prev.video_file_id === "string" && prev.video_file_id.trim();
            if (curHasVid && !prevHasVid) {
              recordCodeRedirect(db, String(prev.code || ""), only.id, String(ep.code || "") || null);
              db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(prev.code || ""));
              db.prepare("DELETE FROM episodes WHERE id = ?").run(String(prev.id));
              dupEpIds.add(String(prev.id));
              seenUniqueIds.set(uniq, ep);
            } else {
              recordCodeRedirect(db, String(ep.code || ""), only.id, String(prev.code || "") || null);
              db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(ep.code || ""));
              db.prepare("DELETE FROM episodes WHERE id = ?").run(String(ep.id));
              dupEpIds.add(String(ep.id));
            }
            stats.dedupedEpisodes += 1;
          }
          const activeEps = eps.filter((e) => !dupEpIds.has(String(e.id)));
          const seenSlots = new Set<string>();
          for (const ep of activeEps) {
            const epText = `${String(ep.caption || "")}\n${String(ep.file_name || "")}\n${String(ep.title || "")}`;
            const hint = parseEpisodeHint(epText, Number(ep.episode_number) || 1, Number(ep.season) || 1);
            const hasExplicitSeason =
              /(?:s\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3}|\d{1,2}x\d{1,3}|\b(?:fasl|mavsum|sezon|season|сезон)\b)/i.test(
                epText
              );
            const targetSeason = hasExplicitSeason ? Math.max(1, hint.season) : Math.max(1, Number(ep.season) || 1);
            let targetEp = Math.max(1, hint.episodeNumber || Number(ep.episode_number) || 1);
            let slotKey = `${targetSeason}:${targetEp}`;
            if (seenSlots.has(slotKey)) {
              targetEp = Math.max(1, Number(ep.episode_number) || 1);
              slotKey = `${targetSeason}:${targetEp}`;
              while (seenSlots.has(slotKey)) {
                targetEp += 1;
                slotKey = `${targetSeason}:${targetEp}`;
              }
            }
            seenSlots.add(slotKey);
            const seaId = ensureSeasonRow(only.id, targetSeason);
            const rawEpTitle = stripEpisodeNumberPrefix(String(ep.title || "").trim());
            const nextTitle = rawEpTitle || `${targetEp}-qism`;
            if (
              targetSeason !== Number(ep.season) ||
              targetEp !== Number(ep.episode_number) ||
              seaId !== String(ep.season_id || "") ||
              nextTitle !== String(ep.title || "")
            ) {
              db.prepare(
                "UPDATE episodes SET season = ?, episode_number = ?, season_id = ?, title = ? WHERE id = ?"
              ).run(targetSeason, targetEp, seaId, nextTitle, String(ep.id));
              stats.repositionedEpisodes += 1;
            }
          }
        } else if (only.epCount > 0 && !only.isSeries && (only.categoryId === "kino" || only.categoryId === "multfilm")) {
          // Clean & chronologically order movie franchise parts (e.g. Kapitan Amerika, Qasoskorlar) with ZERO "fasl"/"qism" noise or duplicate parts
          const cleanBaseTitle = applyCanonicalUzbekTitle(only.groupTitle || only.cleanTitle);
          if (cleanBaseTitle && cleanBaseTitle !== String(only.row.title || "")) {
            db.prepare("UPDATE movies SET title = ?, updated_at = ? WHERE id = ?").run(
              cleanBaseTitle,
              now,
              only.id
            );
            stats.cleanedTitles += 1;
          }
          const eps = db
            .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC, created_at ASC")
            .all(only.id) as Record<string, unknown>[];
          const seaId = ensureSeasonRow(only.id, 1);
          const resolved = eps.map((ep) => {
            const epText = `${String(ep.caption || "")}\n${String(ep.file_name || "")}\n${String(ep.title || "")}`;
            const strippedTitle = stripEpisodeNumberPrefix(String(ep.title || "").trim());
            const hintYear = epText.match(/\b(19\d{2}|20[0-2]\d)\b/);
            const frac = extractFranchiseBaseAndPart(strippedTitle || String(ep.caption || ""));
            const meta = resolveMovieFranchisePartMeta({
              baseTitle: cleanBaseTitle,
              rawText: epText,
              partNumber: frac.hasExplicitTrailingNumber ? frac.partNumber : Number(ep.episode_number) || 1,
              partSubtitle: frac.partSubtitle || (strippedTitle && !/^\d+$/.test(strippedTitle) ? strippedTitle : undefined),
              year: hintYear ? Number(hintYear[1]) : undefined,
            });
            return { ep, meta };
          });
          // Deduplicate identical normalized franchise parts (keep entry with video > url > earliest created_at)
          const bestByKey = new Map<string, (typeof resolved)[number]>();
          const dupIdsToDelete: Array<{ id: string; code: string; keepCode: string }> = [];
          const scoreEp = (ep: Record<string, unknown>) =>
            (typeof ep.video_file_id === "string" && ep.video_file_id.trim() ? 4 : 0) +
            (typeof ep.video_url === "string" && ep.video_url.trim() ? 2 : 0);
          for (const item of resolved) {
            const uniq = typeof item.ep.file_unique_id === "string" ? item.ep.file_unique_id.trim() : "";
            const titleKey = normalizeTitleKey(item.meta.cleanTitle);
            const dedupKey = uniq ? `u:${uniq}` : `t:${titleKey}`;
            const existing = bestByKey.get(dedupKey);
            if (!existing) {
              bestByKey.set(dedupKey, item);
              continue;
            }
            const curScore = scoreEp(item.ep);
            const exScore = scoreEp(existing.ep);
            const curWins =
              curScore > exScore ||
              (curScore === exScore && (Number(item.ep.created_at) || 0) < (Number(existing.ep.created_at) || 0));
            if (curWins) {
              dupIdsToDelete.push({
                id: String(existing.ep.id),
                code: String(existing.ep.code || ""),
                keepCode: String(item.ep.code || ""),
              });
              bestByKey.set(dedupKey, item);
            } else {
              dupIdsToDelete.push({
                id: String(item.ep.id),
                code: String(item.ep.code || ""),
                keepCode: String(existing.ep.code || ""),
              });
            }
          }
          // Second pass: also merge duplicates sharing the exact same cleanTitle even if file_unique_id differed
          const uniqueResolved: typeof resolved = [];
          const seenTitleKeys = new Map<string, (typeof resolved)[number]>();
          for (const item of bestByKey.values()) {
            const tKey = normalizeTitleKey(item.meta.cleanTitle);
            if (!tKey) {
              uniqueResolved.push(item);
              continue;
            }
            const prev = seenTitleKeys.get(tKey);
            if (!prev) {
              seenTitleKeys.set(tKey, item);
              uniqueResolved.push(item);
              continue;
            }
            const curScore = scoreEp(item.ep);
            const prevScore = scoreEp(prev.ep);
            if (curScore > prevScore) {
              dupIdsToDelete.push({
                id: String(prev.ep.id),
                code: String(prev.ep.code || ""),
                keepCode: String(item.ep.code || ""),
              });
              const idx = uniqueResolved.indexOf(prev);
              if (idx >= 0) uniqueResolved[idx] = item;
              seenTitleKeys.set(tKey, item);
            } else {
              dupIdsToDelete.push({
                id: String(item.ep.id),
                code: String(item.ep.code || ""),
                keepCode: String(prev.ep.code || ""),
              });
            }
          }
          for (const d of dupIdsToDelete) {
            if (d.code) {
              recordCodeRedirect(db, d.code, only.id, d.keepCode || null);
              db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(d.code);
            }
            db.prepare("DELETE FROM episodes WHERE id = ?").run(d.id);
            stats.dedupedEpisodes += 1;
          }
          // Sort chronologically by releaseYear first (if present on both), then partNumber
          uniqueResolved.sort((a, b) => {
            if (a.meta.releaseYear && b.meta.releaseYear && a.meta.releaseYear !== b.meta.releaseYear) {
              return a.meta.releaseYear - b.meta.releaseYear;
            }
            if (a.meta.partNumber !== b.meta.partNumber) {
              return a.meta.partNumber - b.meta.partNumber;
            }
            return (Number(a.ep.created_at) || 0) - (Number(b.ep.created_at) || 0);
          });
          // Temporarily shift episode_number high to avoid UNIQUE conflicts while reordering
          const offset = 10000;
          for (let idx = 0; idx < uniqueResolved.length; idx++) {
            db.prepare("UPDATE episodes SET episode_number = ? WHERE id = ?").run(
              offset + idx + 1,
              String(uniqueResolved[idx].ep.id)
            );
          }
          const usedSlots = new Set<number>();
          for (const item of uniqueResolved) {
            let slot = Math.max(1, item.meta.partNumber);
            while (usedSlots.has(slot)) slot += 1;
            usedSlots.add(slot);
            db.prepare(
              "UPDATE episodes SET season = 1, season_id = ?, episode_number = ?, title = ? WHERE id = ?"
            ).run(seaId, slot, item.meta.cleanTitle, String(item.ep.id));
            if (
              Number(item.ep.episode_number) !== slot ||
              String(item.ep.title || "") !== item.meta.cleanTitle
            ) {
              stats.repositionedEpisodes += 1;
            }
          }
          if (dupIdsToDelete.length > 0) {
            db.prepare("UPDATE movies SET episodes_count = ?, updated_at = ? WHERE id = ?").run(
              uniqueResolved.length,
              now,
              only.id
            );
          }
        }
        continue;
      }

      // Multi-row group (2+ rows): ALWAYS merge series OR multi-part movie franchises!
      const shouldMerge =
        group[0].isSeries ||
        group.some((g) => g.hasExplicitPart || g.partOrEpNumber !== undefined || g.epCount > 0) ||
        group.every((g) => normalizeTitleKey(g.groupTitle) === normalizeTitleKey(group[0].groupTitle));
      if (!shouldMerge) continue;

      const sorted = [...group].sort((a, b) => {
        // Prefer row that already has episodes, then base title without part number, then earliest created
        if (b.epCount !== a.epCount) return b.epCount - a.epCount;
        const aPart = a.partOrEpNumber ?? 1;
        const bPart = b.partOrEpNumber ?? 1;
        if (aPart !== bPart) return aPart - bPart;
        return (Number(a.row.created_at) || 0) - (Number(b.row.created_at) || 0);
      });

      const parent = sorted[0];
      const canonicalParentTitle = applyCanonicalUzbekTitle(parent.groupTitle);
      const groupHasSeries = group.some((g) => g.isSeries);
      const groupHasCartoon = group.some((g) => g.categoryId === "multfilm");
      const targetCat = groupHasSeries
        ? "serial"
        : groupHasCartoon
          ? "multfilm"
          : parent.categoryId;
      parent.isSeries = targetCat === "serial";

      // Enrich parent metadata from sibling rows when parent is missing poster/original_title/description
      const bestPoster =
        (typeof parent.row.poster_file_id === "string" && parent.row.poster_file_id.trim()) ||
        sorted.slice(1).map((d) => (typeof d.row.poster_file_id === "string" ? d.row.poster_file_id.trim() : "")).find(Boolean) ||
        null;
      const bestOrigTitle =
        (typeof parent.row.original_title === "string" && parent.row.original_title.trim()) ||
        sorted.slice(1).map((d) => (typeof d.row.original_title === "string" ? d.row.original_title.trim() : "")).find(Boolean) ||
        null;
      const bestDesc =
        (typeof parent.row.description === "string" && parent.row.description.trim()) ||
        sorted.slice(1).map((d) => (typeof d.row.description === "string" ? d.row.description.trim() : "")).find(Boolean) ||
        null;

      db.prepare(
        "UPDATE movies SET title = ?, category_id = ?, poster_file_id = COALESCE(NULLIF(poster_file_id, ''), ?), original_title = COALESCE(NULLIF(original_title, ''), ?), description = COALESCE(NULLIF(description, ''), ?), updated_at = ? WHERE id = ?"
      ).run(canonicalParentTitle, targetCat, bestPoster, bestOrigTitle, bestDesc, now, parent.id);

      // Build existing unique file set and slot map on parent
      const existingUniqueIds = new Set<string>();
      const occupiedSlots = new Set<string>();

      const parentEps = db
        .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC")
        .all(parent.id) as Record<string, unknown>[];

      // Reposition parent's own episodes first to their exact season/episode slots
      for (const ep of parentEps) {
        const uniq = typeof ep.file_unique_id === "string" ? ep.file_unique_id.trim() : "";
        if (uniq) existingUniqueIds.add(uniq);
        const epText = `${String(ep.caption || "")}\n${String(ep.file_name || "")}\n${String(ep.title || "")}`;
        const hint = parseEpisodeHint(epText, Number(ep.episode_number) || 1, Number(ep.season) || 1);
        const hasExplicitSeason =
          /(?:s\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3}|\d{1,2}x\d{1,3}|\b(?:fasl|mavsum|sezon|season|сезон)\b)/i.test(
            epText
          );
        const targetSeason = parent.isSeries
          ? hasExplicitSeason
            ? Math.max(1, hint.season)
            : Math.max(1, Number(ep.season) || 1)
          : 1;
        let targetEp = Math.max(1, hint.episodeNumber || Number(ep.episode_number) || 1);
        while (occupiedSlots.has(`${targetSeason}:${targetEp}`)) targetEp += 1;
        occupiedSlots.add(`${targetSeason}:${targetEp}`);
        const seaId = ensureSeasonRow(parent.id, targetSeason);
        const nextTitle =
          !String(ep.title || "").trim() || /^\d+\s*[-.]?\s*qism$/i.test(String(ep.title || "").trim())
            ? `${targetEp}-qism`
            : String(ep.title);
        if (
          targetSeason !== Number(ep.season) ||
          targetEp !== Number(ep.episode_number) ||
          seaId !== String(ep.season_id || "")
        ) {
          db.prepare(
            "UPDATE episodes SET season = ?, episode_number = ?, season_id = ?, title = ? WHERE id = ?"
          ).run(targetSeason, targetEp, seaId, nextTitle, String(ep.id));
          stats.repositionedEpisodes += 1;
        }
      }

      // If parent itself holds a standalone video, promote it into its proper slot
      const parentVid = typeof parent.row.video_file_id === "string" ? parent.row.video_file_id : null;
      const parentUrl = typeof parent.row.video_url === "string" ? parent.row.video_url : null;
      if (parentVid || parentUrl) {
        const parentUniq = typeof parent.row.file_unique_id === "string" ? parent.row.file_unique_id.trim() : "";
        if (!parentUniq || !existingUniqueIds.has(parentUniq)) {
          if (parentUniq) existingUniqueIds.add(parentUniq);
          const sNum = parent.isSeries ? parent.season : 1;
          let eNum = Math.max(1, parent.partOrEpNumber || 1);
          while (occupiedSlots.has(`${sNum}:${eNum}`)) eNum += 1;
          occupiedSlots.add(`${sNum}:${eNum}`);
          const seaId = ensureSeasonRow(parent.id, sNum);
          const epCode = makeUniqueEpisodeCode("");
          const epTitle = !parent.isSeries
            ? resolveMovieFranchisePartMeta({
                baseTitle: canonicalParentTitle,
                rawText: `${parent.rawTitle} ${String(parent.row.caption || "")} ${String(parent.row.file_name || "")}`,
                partNumber: eNum,
                partSubtitle: parent.partSubtitle,
                year: Number(parent.row.year) || undefined,
              }).cleanTitle
            : stripEpisodeNumberPrefix(parent.partSubtitle || "") || `${eNum}-qism`;
          db.prepare(`
            INSERT INTO episodes (
              id, movie_id, season_id, season, episode_number, title, code,
              video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
              duration_min, access_tier, is_published, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `).run(
            `ep-cln-${parent.id}-${sNum}-${eNum}-${now}`,
            parent.id,
            seaId,
            sNum,
            eNum,
            epTitle,
            epCode,
            parentVid,
            parentUniq || null,
            parentUrl,
            typeof parent.row.file_type === "string" ? parent.row.file_type : null,
            typeof parent.row.file_size === "number" ? parent.row.file_size : null,
            typeof parent.row.file_name === "string" ? parent.row.file_name : null,
            typeof parent.row.caption === "string" ? parent.row.caption : null,
            Number(parent.row.duration_min) || (parent.isSeries ? 45 : 100),
            parent.row.access_tier === "vip" ? "vip" : "free",
            Number(parent.row.created_at) || now
          );
        }
        db.prepare(
          "UPDATE movies SET video_file_id = NULL, file_unique_id = NULL, video_url = NULL WHERE id = ?"
        ).run(parent.id);
      }

      // Move all sibling rows into parent
      for (const dup of sorted.slice(1)) {
        const dupEps = db
          .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC")
          .all(dup.id) as Record<string, unknown>[];

        for (const dep of dupEps) {
          const uniq = typeof dep.file_unique_id === "string" ? dep.file_unique_id.trim() : "";
          if (uniq && existingUniqueIds.has(uniq)) {
            db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(dep.code));
            db.prepare("DELETE FROM episodes WHERE id = ?").run(String(dep.id));
            stats.dedupedEpisodes += 1;
            continue;
          }
          if (uniq) existingUniqueIds.add(uniq);

          const depText = `${String(dep.caption || "")}\n${String(dep.file_name || "")}\n${dup.rawTitle}\n${String(dep.title || "")}`;
          const hint = parseEpisodeHint(
            depText,
            dup.partOrEpNumber || Number(dep.episode_number) || 1,
            dup.isSeries ? Number(dep.season) || dup.season || 1 : 1
          );
          const sNum = parent.isSeries ? Math.max(1, hint.season) : 1;
          let eNum = Math.max(1, hint.episodeNumber || dup.partOrEpNumber || Number(dep.episode_number) || 1);
          while (occupiedSlots.has(`${sNum}:${eNum}`)) eNum += 1;
          occupiedSlots.add(`${sNum}:${eNum}`);
          const seaId = ensureSeasonRow(parent.id, sNum);
          const rawDepTitle = String(dep.title || "").trim();
          const nextTitle =
            dup.partSubtitle ||
            (!rawDepTitle || /^\d+\s*[-.]?\s*qism$/i.test(rawDepTitle) ? `${eNum}-qism` : rawDepTitle);
          db.prepare(
            "UPDATE episodes SET movie_id = ?, season_id = ?, season = ?, episode_number = ?, title = ? WHERE id = ?"
          ).run(parent.id, seaId, sNum, eNum, nextTitle, String(dep.id));
          stats.repositionedEpisodes += 1;
        }

        const dupVid = typeof dup.row.video_file_id === "string" ? dup.row.video_file_id : null;
        const dupUrl = typeof dup.row.video_url === "string" ? dup.row.video_url : null;
        let redirectedEpCode: string | null = null;
        if (dupVid || dupUrl) {
          const dupUniq = typeof dup.row.file_unique_id === "string" ? dup.row.file_unique_id.trim() : "";
          if (dupUniq && existingUniqueIds.has(dupUniq)) {
            const matchEp = db
              .prepare("SELECT code FROM episodes WHERE movie_id = ? AND file_unique_id = ? LIMIT 1")
              .get(parent.id, dupUniq) as { code: string } | undefined;
            redirectedEpCode = matchEp?.code ?? null;
            stats.dedupedEpisodes += 1;
          } else {
            if (dupUniq) existingUniqueIds.add(dupUniq);
            const sNum = parent.isSeries ? dup.season : 1;
            let eNum = Math.max(1, dup.partOrEpNumber || 1);
            while (occupiedSlots.has(`${sNum}:${eNum}`)) eNum += 1;
            occupiedSlots.add(`${sNum}:${eNum}`);
            const seaId = ensureSeasonRow(parent.id, sNum);
            // Ignore dup.id so the merged episode KEEPS dup's original code (e.g. 781, 721, 709, 681)!
            const epCode = makeUniqueEpisodeCode(dup.code, dup.id);
            redirectedEpCode = epCode;
            const epTitle = !parent.isSeries
              ? resolveMovieFranchisePartMeta({
                  baseTitle: canonicalParentTitle,
                  rawText: `${dup.rawTitle} ${String(dup.row.caption || "")} ${String(dup.row.file_name || "")}`,
                  partNumber: eNum,
                  partSubtitle: dup.partSubtitle,
                  year: Number(dup.row.year) || undefined,
                }).cleanTitle
              : stripEpisodeNumberPrefix(dup.partSubtitle || "") || `${eNum}-qism`;
            db.prepare(`
              INSERT INTO episodes (
                id, movie_id, season_id, season, episode_number, title, code,
                video_file_id, file_unique_id, video_url, file_type, file_size, file_name, caption,
                duration_min, access_tier, is_published, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            `).run(
              `ep-cln-${dup.id}-${sNum}-${eNum}-${now}`,
              parent.id,
              seaId,
              sNum,
              eNum,
              epTitle,
              epCode,
              dupVid,
              dupUniq || null,
              dupUrl,
              typeof dup.row.file_type === "string" ? dup.row.file_type : null,
              typeof dup.row.file_size === "number" ? dup.row.file_size : null,
              typeof dup.row.file_name === "string" ? dup.row.file_name : null,
              typeof dup.row.caption === "string" ? dup.row.caption : null,
              Number(dup.row.duration_min) || (parent.isSeries ? 45 : 100),
              dup.row.access_tier === "vip" ? "vip" : "free",
              Number(dup.row.created_at) || now
            );
          }
        }

        // Persist redirect so old Telegram buttons/messages with dup.code still open the movie/episode!
        recordCodeRedirect(db, dup.code, parent.id, redirectedEpCode);

        // Clean orphan row and cascade-safe references
        db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(dup.code);
        db.prepare("DELETE FROM history WHERE movie_code = ?").run(dup.code);
        db.prepare("DELETE FROM series_seasons WHERE series_id = ?").run(dup.id);
        db.prepare("DELETE FROM movies WHERE id = ?").run(dup.id);
        stats.mergedMoviesRemoved += 1;
      }

      // After merging sibling rows into parent, normalize & deduplicate movie franchise parts cleanly
      if (!parent.isSeries && (targetCat === "kino" || targetCat === "multfilm")) {
        const mergedEps = db
          .prepare("SELECT * FROM episodes WHERE movie_id = ? ORDER BY season ASC, episode_number ASC, created_at ASC")
          .all(parent.id) as Record<string, unknown>[];
        if (mergedEps.length > 0) {
          const seaId = ensureSeasonRow(parent.id, 1);
          const scoreEp = (ep: Record<string, unknown>) =>
            (typeof ep.video_file_id === "string" && ep.video_file_id.trim() ? 4 : 0) +
            (typeof ep.video_url === "string" && ep.video_url.trim() ? 2 : 0);
          const resolvedMerged = mergedEps.map((ep) => {
            const epText = `${String(ep.caption || "")}\n${String(ep.file_name || "")}\n${String(ep.title || "")}`;
            const strippedTitle = stripEpisodeNumberPrefix(String(ep.title || "").trim());
            const hintYear = epText.match(/\b(19\d{2}|20[0-2]\d)\b/);
            const frac = extractFranchiseBaseAndPart(strippedTitle || String(ep.caption || ""));
            const meta = resolveMovieFranchisePartMeta({
              baseTitle: canonicalParentTitle,
              rawText: epText,
              partNumber: frac.hasExplicitTrailingNumber ? frac.partNumber : Number(ep.episode_number) || 1,
              partSubtitle: frac.partSubtitle || (strippedTitle && !/^\d+$/.test(strippedTitle) ? strippedTitle : undefined),
              year: hintYear ? Number(hintYear[1]) : undefined,
            });
            return { ep, meta };
          });
          const seenMerged = new Map<string, (typeof resolvedMerged)[number]>();
          const uniqueMerged: typeof resolvedMerged = [];
          for (const item of resolvedMerged) {
            const tKey = normalizeTitleKey(item.meta.cleanTitle);
            if (!tKey) {
              uniqueMerged.push(item);
              continue;
            }
            const prev = seenMerged.get(tKey);
            if (!prev) {
              seenMerged.set(tKey, item);
              uniqueMerged.push(item);
              continue;
            }
            if (scoreEp(item.ep) > scoreEp(prev.ep)) {
              recordCodeRedirect(db, String(prev.ep.code || ""), parent.id, String(item.ep.code || "") || null);
              db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(prev.ep.code || ""));
              db.prepare("DELETE FROM episodes WHERE id = ?").run(String(prev.ep.id));
              stats.dedupedEpisodes += 1;
              const idx = uniqueMerged.indexOf(prev);
              if (idx >= 0) uniqueMerged[idx] = item;
              seenMerged.set(tKey, item);
            } else {
              recordCodeRedirect(db, String(item.ep.code || ""), parent.id, String(prev.ep.code || "") || null);
              db.prepare("DELETE FROM favorites WHERE movie_code = ?").run(String(item.ep.code || ""));
              db.prepare("DELETE FROM episodes WHERE id = ?").run(String(item.ep.id));
              stats.dedupedEpisodes += 1;
            }
          }
          uniqueMerged.sort((a, b) => {
            if (a.meta.releaseYear && b.meta.releaseYear && a.meta.releaseYear !== b.meta.releaseYear) {
              return a.meta.releaseYear - b.meta.releaseYear;
            }
            if (a.meta.partNumber !== b.meta.partNumber) {
              return a.meta.partNumber - b.meta.partNumber;
            }
            return (Number(a.ep.created_at) || 0) - (Number(b.ep.created_at) || 0);
          });
          const offset = 10000;
          for (let idx = 0; idx < uniqueMerged.length; idx++) {
            db.prepare("UPDATE episodes SET episode_number = ? WHERE id = ?").run(
              offset + idx + 1,
              String(uniqueMerged[idx].ep.id)
            );
          }
          const usedSlots = new Set<number>();
          for (const item of uniqueMerged) {
            let slot = Math.max(1, item.meta.partNumber);
            while (usedSlots.has(slot)) slot += 1;
            usedSlots.add(slot);
            db.prepare(
              "UPDATE episodes SET season = 1, season_id = ?, episode_number = ?, title = ? WHERE id = ?"
            ).run(seaId, slot, item.meta.cleanTitle, String(item.ep.id));
          }
        }
      }

      const finalCnt = (
        db.prepare("SELECT COUNT(*) as cnt FROM episodes WHERE movie_id = ?").get(parent.id) as {
          cnt: number;
        }
      ).cnt;
      db.prepare(
        "UPDATE movies SET episodes_count = ?, category_id = ?, updated_at = ? WHERE id = ?"
      ).run(finalCnt, targetCat, now, parent.id);
      stats.mergedGroups += 1;
    }

    // Delete empty orphan season rows (e.g. an unused 2-mavsum after moving episodes to 3-mavsum)
    db.prepare(
      "DELETE FROM series_seasons WHERE id NOT IN (SELECT DISTINCT season_id FROM episodes WHERE season_id IS NOT NULL)"
    ).run();
  });

  return stats;
}

export function applyAiNormalizedCatalogTitles(
  updates: AiNormalizedTitleItem[]
): { updatedCount: number; cleanupStats: CatalogCleanupStats } {
  const db = getDb();
  let updatedCount = 0;
  const now = Date.now();

  withTransaction(db, () => {
    for (const u of updates) {
      if (!u.id || !u.cleanUzbekTitle?.trim()) continue;
      const existing = db
        .prepare("SELECT id, title, category_id, genre FROM movies WHERE id = ?")
        .get(u.id) as { id: string; title: string; category_id: string; genre: string } | undefined;
      if (!existing) continue;

      const cleanBase = (u.franchiseBaseTitle || u.cleanUzbekTitle).trim();
      const targetTitle =
        u.partOrEpisodeNumber && u.partOrEpisodeNumber > 1 && !u.isSeries
          ? u.partSubtitle
            ? `${cleanBase} ${u.partOrEpisodeNumber}: ${u.partSubtitle.trim()}`
            : `${cleanBase} ${u.partOrEpisodeNumber}`
          : cleanBase;

      const isMultfilm = isCartoonOrMultfilmText(`${existing.title} ${existing.genre}`);
      const nextCat =
        existing.category_id === "boshqa"
          ? "boshqa"
          : isMultfilm
            ? "multfilm"
            : u.isSeries
              ? "serial"
              : "kino";

      if (targetTitle !== existing.title || nextCat !== existing.category_id) {
        db.prepare(
          "UPDATE movies SET title = ?, category_id = ?, updated_at = ? WHERE id = ?"
        ).run(targetTitle, nextCat, now, existing.id);
        updatedCount += 1;
      }
    }
  });

  const cleanupStats = reorganizeAndCleanCatalog(db);
  return { updatedCount, cleanupStats };
}

// ---------- Monthly Contest (Konkurs) — Main Bot Only ----------

export interface ContestRecord {
  id: string;
  monthKey: string;
  title: string;
  status: "active" | "ended";
  minReferrals: number;
  drawDay: number;
  prizeDays: number;
  winnerUserId?: number;
  winnerName?: string;
  winnerUsername?: string;
  startedAt: number;
  endedAt?: number;
  autoDrawn: boolean;
}

export interface ContestParticipant {
  userId: number;
  firstName: string;
  username?: string;
  referralsCount: number;
  isEligible: boolean;
}

function mapContestRow(row: {
  id: string;
  month_key: string;
  title: string;
  status: string;
  min_referrals: number;
  draw_day: number;
  prize_days: number;
  winner_user_id: number | null;
  winner_name: string | null;
  winner_username: string | null;
  started_at: number;
  ended_at: number | null;
  auto_drawn: number;
}): ContestRecord {
  return {
    id: row.id,
    monthKey: row.month_key,
    title: row.title,
    status: row.status === "ended" ? "ended" : "active",
    minReferrals: Number(row.min_referrals) || 5,
    drawDay: Number(row.draw_day) || 15,
    prizeDays: Number(row.prize_days) || 30,
    winnerUserId: row.winner_user_id ?? undefined,
    winnerName: row.winner_name ?? undefined,
    winnerUsername: row.winner_username ?? undefined,
    startedAt: row.started_at,
    endedAt: row.ended_at ?? undefined,
    autoDrawn: Boolean(row.auto_drawn),
  };
}

export function getContestMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getActiveContest(): ContestRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM contests WHERE status = 'active' ORDER BY started_at DESC LIMIT 1")
    .get() as Parameters<typeof mapContestRow>[0] | undefined;
  return row ? mapContestRow(row) : null;
}

export function getLatestContest(): ContestRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM contests ORDER BY started_at DESC LIMIT 1")
    .get() as Parameters<typeof mapContestRow>[0] | undefined;
  return row ? mapContestRow(row) : null;
}

export function getContestById(contestId: string): ContestRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM contests WHERE id = ? LIMIT 1")
    .get(contestId) as Parameters<typeof mapContestRow>[0] | undefined;
  return row ? mapContestRow(row) : null;
}

export function startMonthlyContest(params?: {
  title?: string;
  minReferrals?: number;
  drawDay?: number;
  prizeDays?: number;
  monthKey?: string;
}): ContestRecord {
  const db = getDb();
  const now = Date.now();
  const monthKey = params?.monthKey || getContestMonthKey(new Date(now));
  const title = (params?.title || `Oylik Konkurs (${monthKey})`).trim();
  const minReferrals = Math.max(1, Math.floor(params?.minReferrals ?? 5));
  const drawDay = Math.min(28, Math.max(1, Math.floor(params?.drawDay ?? 15)));
  const prizeDays = Math.max(1, Math.floor(params?.prizeDays ?? 30));
  const id = `contest_${monthKey}_${now}`;

  withTransaction(db, () => {
    db.prepare("UPDATE contests SET status = 'ended', ended_at = COALESCE(ended_at, ?) WHERE status = 'active'").run(now);
    db.prepare(`
      INSERT INTO contests (
        id, month_key, title, status, min_referrals, draw_day, prize_days, started_at, auto_drawn
      ) VALUES (?, ?, ?, 'active', ?, ?, ?, ?, 0)
    `).run(id, monthKey, title, minReferrals, drawDay, prizeDays, now);
  });

  return getContestById(id)!;
}

export function isContestEnrolled(contestId: string, userId: number): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT 1 FROM contest_enrollments WHERE contest_id = ? AND user_id = ?")
    .get(contestId, userId);
  return Boolean(row);
}

export function enrollUserInContest(contestId: string, userId: number): boolean {
  if (!contestId || !userId) return false;
  const db = getDb();
  const res = db
    .prepare(
      "INSERT OR IGNORE INTO contest_enrollments (contest_id, user_id, enrolled_at) VALUES (?, ?, ?)"
    )
    .run(contestId, userId, Date.now());
  return res.changes > 0;
}

export function getUserContestCount(contestId: string, userId: number): number {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT COUNT(*) as cnt FROM contest_referrals WHERE contest_id = ? AND inviter_user_id = ?"
    )
    .get(contestId, userId) as { cnt: number } | undefined;
  return Number(row?.cnt ?? 0);
}

export function recordContestReferral(
  invitedUserId: number,
  inviterUserId: number,
  contestId?: string
): { recorded: boolean; contestId?: string; inviterCount: number } {
  if (!invitedUserId || !inviterUserId || invitedUserId === inviterUserId) {
    return { recorded: false, inviterCount: 0 };
  }
  const contest = contestId ? getContestById(contestId) : getActiveContest();
  if (!contest || contest.status !== "active") {
    return { recorded: false, inviterCount: 0 };
  }
  const db = getDb();
  const existing = db
    .prepare("SELECT 1 FROM contest_referrals WHERE contest_id = ? AND invited_user_id = ?")
    .get(contest.id, invitedUserId);
  if (existing) {
    return {
      recorded: false,
      contestId: contest.id,
      inviterCount: getUserContestCount(contest.id, inviterUserId),
    };
  }
  db.prepare(`
    INSERT INTO contest_referrals (contest_id, invited_user_id, inviter_user_id, created_at)
    VALUES (?, ?, ?, ?)
  `).run(contest.id, invitedUserId, inviterUserId, Date.now());
  return {
    recorded: true,
    contestId: contest.id,
    inviterCount: getUserContestCount(contest.id, inviterUserId),
  };
}

export function recordPendingContestReferral(
  invitedUserId: number,
  inviterUserId: number,
  contestId?: string
): { queued: boolean; contestId?: string } {
  if (!invitedUserId || !inviterUserId || invitedUserId === inviterUserId) {
    return { queued: false };
  }
  const contest = contestId ? getContestById(contestId) : getActiveContest();
  if (!contest || contest.status !== "active") {
    return { queued: false };
  }
  const db = getDb();
  const alreadyCounted = db
    .prepare("SELECT 1 FROM contest_referrals WHERE contest_id = ? AND invited_user_id = ?")
    .get(contest.id, invitedUserId);
  if (alreadyCounted) {
    return { queued: false, contestId: contest.id };
  }
  const res = db
    .prepare(`
      INSERT OR IGNORE INTO contest_pending_referrals (contest_id, invited_user_id, inviter_user_id, created_at)
      VALUES (?, ?, ?, ?)
    `)
    .run(contest.id, invitedUserId, inviterUserId, Date.now());
  return { queued: res.changes > 0, contestId: contest.id };
}

export function promotePendingContestReferrals(
  invitedUserId: number
): Array<{
  contestId: string;
  inviterUserId: number;
  inviterCount: number;
  minReferrals: number;
}> {
  if (!invitedUserId) return [];
  const db = getDb();
  const pendingRows = db
    .prepare(
      "SELECT contest_id, inviter_user_id FROM contest_pending_referrals WHERE invited_user_id = ?"
    )
    .all(invitedUserId) as Array<{ contest_id: string; inviter_user_id: number }>;
  if (pendingRows.length === 0) return [];

  const promoted: Array<{
    contestId: string;
    inviterUserId: number;
    inviterCount: number;
    minReferrals: number;
  }> = [];

  withTransaction(db, () => {
    for (const row of pendingRows) {
      const contest = getContestById(row.contest_id);
      if (contest && contest.status === "active") {
        const res = recordContestReferral(invitedUserId, row.inviter_user_id, row.contest_id);
        if (res.recorded) {
          promoted.push({
            contestId: row.contest_id,
            inviterUserId: row.inviter_user_id,
            inviterCount: res.inviterCount,
            minReferrals: contest.minReferrals,
          });
        }
      }
      db.prepare(
        "DELETE FROM contest_pending_referrals WHERE contest_id = ? AND invited_user_id = ?"
      ).run(row.contest_id, invitedUserId);
    }
  });

  return promoted;
}

export function getContestParticipants(contestId: string): ContestParticipant[] {
  const contest = getContestById(contestId);
  const minReq = contest?.minReferrals ?? 5;
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        cr.inviter_user_id as user_id,
        COUNT(*) as ref_count,
        COALESCE(u.first_name, 'Foydalanuvchi') as first_name,
        u.username as username
      FROM contest_referrals cr
      LEFT JOIN users u ON u.id = cr.inviter_user_id
      WHERE cr.contest_id = ?
      GROUP BY cr.inviter_user_id
      ORDER BY ref_count DESC, cr.inviter_user_id ASC
    `)
    .all(contestId) as Array<{
    user_id: number;
    ref_count: number;
    first_name: string;
    username: string | null;
  }>;

  return rows.map((r) => {
    const cnt = Number(r.ref_count) || 0;
    return {
      userId: r.user_id,
      firstName: r.first_name || `Foydalanuvchi ${r.user_id}`,
      username: r.username || undefined,
      referralsCount: cnt,
      isEligible: cnt >= minReq,
    };
  });
}

export function finishContestAndAwardWinner(options?: {
  contestId?: string;
  autoDrawn?: boolean;
  grantedBy?: string;
  rng?: () => number;
}): {
  contest: ContestRecord | null;
  winner: ContestParticipant | null;
  expiresAt?: number;
  eligibleCount: number;
  totalParticipants: number;
} {
  const contest = options?.contestId
    ? getContestById(options.contestId)
    : getActiveContest();
  if (!contest || contest.status !== "active") {
    return { contest: contest ?? null, winner: null, eligibleCount: 0, totalParticipants: 0 };
  }

  const participants = getContestParticipants(contest.id);
  const eligible = participants.filter((p) => p.isEligible);
  const totalWeight = eligible.reduce((acc, p) => acc + p.referralsCount, 0);

  let winner: ContestParticipant | null = null;
  if (eligible.length > 0 && totalWeight > 0) {
    const randFn = options?.rng ?? Math.random;
    let pick = Math.floor(randFn() * totalWeight);
    if (pick >= totalWeight) pick = totalWeight - 1;
    if (pick < 0) pick = 0;
    let running = 0;
    for (const p of eligible) {
      running += p.referralsCount;
      if (pick < running) {
        winner = p;
        break;
      }
    }
    if (!winner) winner = eligible[eligible.length - 1];
  }

  const now = Date.now();
  const db = getDb();
  let expiresAt: number | undefined;

  if (winner) {
    const plans = getVipPlans();
    const premium30Plan =
      plans.find((p) => p.tier === "premium" && p.durationDays === contest.prizeDays) ||
      plans.find((p) => p.tier === "premium" && p.durationDays === 30) ||
      plans.find((p) => p.tier === "premium");
    const planId = premium30Plan?.id || "vip-30";
    expiresAt = grantPremium(
      winner.userId,
      planId,
      options?.grantedBy || "Konkurs",
      true,
      "Oylik konkurs ğolibi"
    );
  }

  db.prepare(`
    UPDATE contests
    SET status = 'ended',
        winner_user_id = ?,
        winner_name = ?,
        winner_username = ?,
        ended_at = ?,
        auto_drawn = ?
    WHERE id = ?
  `).run(
    winner?.userId ?? null,
    winner?.firstName ?? null,
    winner?.username ?? null,
    now,
    options?.autoDrawn ? 1 : 0,
    contest.id
  );

  appendLog({
    actionType: "system",
    actorName: options?.grantedBy || "Konkurs",
    actorRole: "system",
    summary: winner
      ? `Konkurs yakunlandi (${contest.monthKey}). Ğolib: ${winner.firstName} (${winner.userId}), ${winner.referralsCount} ta referal.`
      : `Konkurs yakunlandi (${contest.monthKey}). Kamida ${contest.minReferrals} ta referal qilgan ishtirokchi topilmadi.`,
  });

  return {
    contest: getContestById(contest.id),
    winner,
    expiresAt,
    eligibleCount: eligible.length,
    totalParticipants: participants.length,
  };
}

export function stopMonthlyContest(actorName = "Admin"): ContestRecord | null {
  const active = getActiveContest();
  if (!active) return null;
  const db = getDb();
  const now = Date.now();
  db.prepare(
    "UPDATE contests SET status = 'ended', ended_at = ?, auto_drawn = 0 WHERE id = ?"
  ).run(now, active.id);
  appendLog({
    actionType: "system",
    actorName,
    actorRole: "system",
    summary: `Konkurs töxtatildi (${active.title}).`,
  });
  return getContestById(active.id);
}

// ---------- Group Gatekeeping & Bot-Membership Verification ----------

export interface GroupGateRecord {
  chatId: string;
  title: string;
  username?: string;
  chatType: string;
  isEnabled: boolean;
  updatedAt: number;
  verifiedCount: number;
}

export function upsertGroupGate(input: {
  chatId: string | number;
  title: string;
  username?: string;
  chatType?: string;
  isEnabled?: boolean;
}): GroupGateRecord {
  const db = getDb();
  const chatId = String(input.chatId);
  const now = Date.now();
  const existing = db
    .prepare("SELECT * FROM group_gates WHERE chat_id = ?")
    .get(chatId) as Record<string, unknown> | undefined;
  const isEnabled =
    typeof input.isEnabled === "boolean"
      ? input.isEnabled
        ? 1
        : 0
      : existing
        ? Number(existing.is_enabled)
        : 1;
  const title = (input.title || (existing?.title as string) || `Guruh ${chatId}`).trim();
  const username = input.username ? input.username.replace(/^@/, "") : (existing?.username as string | null) ?? null;
  const chatType = input.chatType || (existing?.chat_type as string) || "supergroup";

  db.prepare(`
    INSERT INTO group_gates (chat_id, title, username, chat_type, is_enabled, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(chat_id) DO UPDATE SET
      title = excluded.title,
      username = excluded.username,
      chat_type = excluded.chat_type,
      is_enabled = excluded.is_enabled,
      updated_at = excluded.updated_at
  `).run(chatId, title, username, chatType, isEnabled, now);

  return getGroupGate(chatId)!;
}

export function getGroupGate(chatId: string | number): GroupGateRecord | null {
  const db = getDb();
  const cid = String(chatId);
  const row = db
    .prepare("SELECT * FROM group_gates WHERE chat_id = ?")
    .get(cid) as Record<string, unknown> | undefined;
  if (!row) return null;
  const cntRow = db
    .prepare("SELECT COUNT(*) as c FROM group_verified_members WHERE chat_id = ?")
    .get(cid) as { c?: number } | undefined;
  return {
    chatId: String(row.chat_id),
    title: String(row.title),
    username: row.username ? String(row.username) : undefined,
    chatType: String(row.chat_type || "supergroup"),
    isEnabled: Number(row.is_enabled) === 1,
    updatedAt: Number(row.updated_at || 0),
    verifiedCount: Number(cntRow?.c || 0),
  };
}

export function listGroupGates(): GroupGateRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM group_gates ORDER BY updated_at DESC")
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => {
    const cid = String(row.chat_id);
    const cntRow = db
      .prepare("SELECT COUNT(*) as c FROM group_verified_members WHERE chat_id = ?")
      .get(cid) as { c?: number } | undefined;
    return {
      chatId: cid,
      title: String(row.title),
      username: row.username ? String(row.username) : undefined,
      chatType: String(row.chat_type || "supergroup"),
      isEnabled: Number(row.is_enabled) === 1,
      updatedAt: Number(row.updated_at || 0),
      verifiedCount: Number(cntRow?.c || 0),
    };
  });
}

export function toggleGroupGate(chatId: string | number, isEnabled?: boolean): GroupGateRecord | null {
  const existing = getGroupGate(chatId);
  if (!existing) return null;
  const next = typeof isEnabled === "boolean" ? isEnabled : !existing.isEnabled;
  return upsertGroupGate({
    chatId: existing.chatId,
    title: existing.title,
    username: existing.username,
    chatType: existing.chatType,
    isEnabled: next,
  });
}

export function deleteGroupGate(chatId: string | number): boolean {
  const db = getDb();
  const cid = String(chatId);
  db.prepare("DELETE FROM group_verified_members WHERE chat_id = ?").run(cid);
  const res = db.prepare("DELETE FROM group_gates WHERE chat_id = ?").run(cid);
  return Number(res.changes || 0) > 0;
}

export function markUserStartedBot(userId: number): void {
  if (!Number.isInteger(userId) || userId <= 0) return;
  const db = getDb();
  db.prepare("UPDATE users SET has_started_bot = 1 WHERE id = ?").run(userId);
}

export function hasUserStartedBot(userId: number): boolean {
  if (!Number.isInteger(userId) || userId <= 0) return false;
  const db = getDb();
  const row = db
    .prepare("SELECT has_started_bot FROM users WHERE id = ?")
    .get(userId) as { has_started_bot?: number } | undefined;
  return Number(row?.has_started_bot || 0) === 1;
}

export function markGroupMemberVerified(chatId: string | number, userId: number): void {
  if (!Number.isInteger(userId) || userId <= 0) return;
  const db = getDb();
  db.prepare(`
    INSERT INTO group_verified_members (chat_id, user_id, verified_at)
    VALUES (?, ?, ?)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET verified_at = excluded.verified_at
  `).run(String(chatId), userId, Date.now());
  markUserStartedBot(userId);
}

export function isGroupMemberVerified(chatId: string | number, userId: number): boolean {
  if (!Number.isInteger(userId) || userId <= 0) return false;
  const db = getDb();
  const row = db
    .prepare("SELECT 1 FROM group_verified_members WHERE chat_id = ? AND user_id = ?")
    .get(String(chatId), userId);
  return Boolean(row);
}

export function revokeGroupMemberVerified(chatId: string | number, userId: number): void {
  if (!Number.isInteger(userId) || userId <= 0) return;
  getDb()
    .prepare("DELETE FROM group_verified_members WHERE chat_id = ? AND user_id = ?")
    .run(String(chatId), userId);
}

export function revokeUserBotMembership(userId: number): void {
  if (!Number.isInteger(userId) || userId <= 0) return;
  const db = getDb();
  db.prepare("UPDATE users SET has_started_bot = 0 WHERE id = ?").run(userId);
  db.prepare("DELETE FROM group_verified_members WHERE user_id = ?").run(userId);
}

// ---------- One-Way Catalog Sync: Personal Bots -> Main Bot (Duplicate-Free) ----------

export function syncPersonalBotMovieToMain(params: {
  sourceBotId: string;
  title: string;
  categoryId?: string;
  genre?: string;
  year?: number;
  language?: string;
  quality?: string;
  durationMin?: number;
  description?: string;
  caption?: string;
  posterFileId?: string;
  telegramFileId?: string;
  fileUniqueId?: string;
  fileName?: string;
  actorName?: string;
}): { synced: boolean; reason: "synced" | "duplicate" | "missing_data"; movie?: MovieItem } {
  const sourceBot = (params.sourceBotId || "").trim();
  if (!sourceBot || sourceBot === "main" || !params.title.trim()) {
    return { synced: false, reason: "missing_data" };
  }
  const db = getDb();
  // 1. Check duplicate file_unique_id in main bot catalog (movies & episodes)
  if (params.fileUniqueId) {
    const dupMv = db
      .prepare(
        "SELECT id FROM movies WHERE file_unique_id = ? AND COALESCE(source_bot_id, 'main') = 'main' LIMIT 1"
      )
      .get(params.fileUniqueId) as { id: string } | undefined;
    const dupEp = db
      .prepare(
        `SELECT e.id FROM episodes e JOIN movies m ON m.id = e.movie_id
         WHERE e.file_unique_id = ? AND COALESCE(m.source_bot_id, 'main') = 'main' LIMIT 1`
      )
      .get(params.fileUniqueId) as { id: string } | undefined;
    if (dupMv || dupEp) {
      return { synced: false, reason: "duplicate" };
    }
  }
  // 2. Check duplicate normalized title in main bot catalog
  const normIncoming = normalizeTitleKey(params.title);
  const existingMain = getMovies(true).find(
    (m) => normalizeTitleKey(m.title) === normIncoming
  );
  if (existingMain) {
    // Check if single-file movie already exists with same title
    const existingEps = getEpisodes(existingMain.id, true);
    if (existingEps.length === 0) {
      return { synced: false, reason: "duplicate" };
    }
  }
  const created = smartUpsertMovieOrPart({
    rawTitleOrCaption: params.title,
    categoryId: params.categoryId || "kino",
    genre: params.genre || "Drama",
    year: params.year,
    language: params.language,
    quality: params.quality,
    durationMin: params.durationMin,
    description: params.description,
    caption: params.caption,
    posterFileId: params.posterFileId,
    telegramFileId: params.telegramFileId,
    fileUniqueId: params.fileUniqueId,
    fileName: params.fileName,
    actorName: params.actorName || `Şaxsiy bot (${sourceBot})`,
  });
  return { synced: true, reason: "synced", movie: created.movie };
}

// ---------- Backup / Export Channel Helpers ----------

export interface BackupExportConfig {
  channelRef: string;
  autoEnabled: boolean;
  exportedCount: number;
}

export function getBackupExportConfig(): BackupExportConfig {
  const db = getDb();
  const readSetting = (key: string): string => {
    const row = db
      .prepare("SELECT value_json FROM settings WHERE key = ?")
      .get(key) as { value_json?: string } | undefined;
    if (!row?.value_json) return "";
    try {
      const parsed = JSON.parse(row.value_json);
      return typeof parsed === "string" ? parsed : String(parsed ?? "");
    } catch {
      return row.value_json;
    }
  };
  const channelRef = readSetting("backup_export_channel").trim();
  const autoRaw = readSetting("backup_export_enabled").trim();
  const cntRow = channelRef
    ? (db
        .prepare("SELECT COUNT(*) as c FROM backup_exported_items WHERE channel_id = ?")
        .get(channelRef) as { c?: number } | undefined)
    : undefined;
  return {
    channelRef,
    autoEnabled: autoRaw === "1" || autoRaw === "true",
    exportedCount: Number(cntRow?.c || 0),
  };
}

export function normalizeTelegramChannelRef(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^-100\d{5,}$/.test(trimmed)) return trimmed;
  const linkMatch = trimmed.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})/i);
  if (linkMatch?.[1]) return `@${linkMatch[1]}`;
  if (/^@[A-Za-z0-9_]{4,}$/.test(trimmed)) return trimmed;
  if (/^[A-Za-z0-9_]{4,}$/.test(trimmed)) return `@${trimmed}`;
  return trimmed;
}

export function setBackupExportConfig(input: {
  channelRef?: string;
  autoEnabled?: boolean;
}): BackupExportConfig {
  const db = getDb();
  if (input.channelRef !== undefined) {
    const normalized = normalizeTelegramChannelRef(input.channelRef);
    db.prepare(`
      INSERT INTO settings (key, value_json) VALUES ('backup_export_channel', ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json
    `).run(JSON.stringify(normalized));
  }
  if (input.autoEnabled !== undefined) {
    db.prepare(`
      INSERT INTO settings (key, value_json) VALUES ('backup_export_enabled', ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json
    `).run(JSON.stringify(Boolean(input.autoEnabled)));
  }
  return getBackupExportConfig();
}

export function isItemExportedToBackup(itemKey: string, channelRef: string): boolean {
  if (!itemKey || !channelRef) return false;
  const db = getDb();
  const row = db
    .prepare("SELECT 1 FROM backup_exported_items WHERE item_key = ? AND channel_id = ?")
    .get(itemKey, channelRef);
  return Boolean(row);
}

export function markItemExportedToBackup(input: {
  itemKey: string;
  movieId: string;
  episodeId?: string;
  channelRef: string;
  telegramMessageId?: number;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO backup_exported_items (item_key, movie_id, episode_id, channel_id, telegram_message_id, exported_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(item_key) DO UPDATE SET
      channel_id = excluded.channel_id,
      telegram_message_id = excluded.telegram_message_id,
      exported_at = excluded.exported_at
  `).run(
    input.itemKey,
    input.movieId,
    input.episodeId ?? null,
    input.channelRef,
    input.telegramMessageId ?? null,
    Date.now()
  );
}

export function clearBackupExportHistory(channelRef?: string): void {
  const db = getDb();
  if (channelRef) {
    db.prepare("DELETE FROM backup_exported_items WHERE channel_id = ?").run(channelRef);
  } else {
    db.prepare("DELETE FROM backup_exported_items").run();
  }
}

export function replaceMovieVideo(input: {
  movieId: string;
  telegramFileId?: string;
  videoUrl?: string;
  fileUniqueId?: string;
  fileName?: string;
  fileSize?: number;
  actorName?: string;
}): MovieItem | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM movies WHERE id = ?")
    .get(input.movieId) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const now = Date.now();
  const nextFileId =
    input.telegramFileId !== undefined
      ? input.telegramFileId.trim() || null
      : (existing.video_file_id as string | null);
  const nextVideoUrl =
    input.videoUrl !== undefined
      ? input.videoUrl.trim() || null
      : (existing.video_url as string | null);
  const nextUniqueId =
    input.fileUniqueId !== undefined
      ? input.fileUniqueId.trim() || null
      : (existing.file_unique_id as string | null);
  const nextFileName =
    input.fileName !== undefined
      ? input.fileName.trim() || null
      : (existing.file_name as string | null);
  const nextFileSize =
    input.fileSize !== undefined
      ? Number(input.fileSize) || null
      : (existing.file_size as number | null);

  db.prepare(`
    UPDATE movies
    SET video_file_id = ?,
        video_url = ?,
        file_unique_id = ?,
        file_name = ?,
        file_size = ?,
        updated_at = ?
    WHERE id = ?
  `).run(nextFileId, nextVideoUrl, nextUniqueId, nextFileName, nextFileSize, now, input.movieId);

  appendLog({
    actionType: "catalog",
    actorName: input.actorName || "Admin",
    actorRole: "admin",
    summary: `Film videosi almaştirildi: «${String(existing.title)}» (Kod: ${String(existing.code)})`,
  });

  return getMovies(true).find((m) => m.id === input.movieId) || null;
}






