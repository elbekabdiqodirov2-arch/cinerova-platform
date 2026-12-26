import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import {
  getDb,
  getFounderEnvId,
  getTrueFounderUserId,
  resetDbInstanceForTest,
} from "./database.ts";

const WORKSPACE_ROOT = process.cwd();
const DB_DIR = path.resolve(WORKSPACE_ROOT, "database");
const KEY_FILE = path.join(DB_DIR, ".bot_key");
const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "utf8");
const MAX_RESTORE_BYTES = 25 * 1024 * 1024;
const CLOUD_SYNC_INTERVAL_MS = 45 * 1000;
const DAILY_BACKUP_CHECK_MS = 30 * 60 * 1000;
const SNAPSHOT_KEY_DB = "cinerova.db";
const SNAPSHOT_KEY_BOTKEY = ".bot_key";
const LAST_TG_BACKUP_SETTING_KEY = "lastTelegramBackupDate";

let pgPool: Pool | null = null;
let lastPoolUrl = "";
let isSyncing = false;
let lastSyncedSha256 = "";
let lastCloudSyncAt: number | null = null;
let lastCloudSizeBytes: number | null = null;
let lastCloudError: string | null = null;
let lastTelegramBackupAt: number | null = null;
let lastTelegramBackupDate: string | null = null;
let cloudSyncTimer: NodeJS.Timeout | null = null;
let cloudDebounceTimer: NodeJS.Timeout | null = null;
let dailyBackupTimer: NodeJS.Timeout | null = null;
let schedulersStarted = false;
let cloudRestoreFailedOnBoot = false;
let cloudHadNonEmptyData = false;

export interface CloudBackupStatus {
  cloudConfigured: boolean;
  lastCloudSyncAt: number | null;
  lastCloudSizeBytes: number | null;
  lastCloudError: string | null;
  lastTelegramBackupAt: number | null;
  lastTelegramBackupDate: string | null;
  dbPath: string;
  dbExists: boolean;
  dbSizeBytes: number;
}

export function resolveDatabaseFilePathPublic(): string {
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

export function isCloudDbConfigured(): boolean {
  const raw = (process.env.DATABASE_URL || "").trim();
  return /^postgres(ql)?:\/\//i.test(raw);
}

export function getBackupTargetChatId(): number | null {
  const explicit = (process.env.BACKUP_CHAT_ID || "").trim();
  if (explicit) {
    const n = Number(explicit);
    if (Number.isInteger(n) && n !== 0) return n;
  }
  return getTrueFounderUserId() ?? getFounderEnvId();
}

export function getTashkentDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatTashkentDateTime(date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(",", "");
}

function formatBackupFileName(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string) =>
    parts.find((p) => p.type === type)?.value || "00";
  return `cinerova_backup_${pick("year")}-${pick("month")}-${pick("day")}_${pick("hour")}-${pick("minute")}.db`;
}

export function hasSqliteMagicHeader(buf: Buffer): boolean {
  if (!buf || buf.length < 16) return false;
  return buf.subarray(0, 16).equals(SQLITE_MAGIC);
}

function computeSha256(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function getOrCreatePool(): Pool | null {
  const url = (process.env.DATABASE_URL || "").trim();
  if (!/^postgres(ql)?:\/\//i.test(url)) return null;
  if (pgPool && lastPoolUrl === url) return pgPool;
  if (pgPool) {
    void pgPool.end().catch(() => {});
  }
  const isLocal = /(localhost|127\.0\.0\.1)/i.test(url);
  pgPool = new Pool({
    connectionString: url,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 25_000,
  });
  pgPool.on("error", (err) => {
    lastCloudError = err.message;
    console.error("[cloudBackup] pg pool error:", err.message);
  });
  lastPoolUrl = url;
  return pgPool;
}

async function ensureSnapshotTable(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cinerova_snapshots (
      id TEXT PRIMARY KEY,
      payload BYTEA NOT NULL,
      sha256 TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function removeSqliteSidecars(dbPath: string): void {
  for (const suffix of ["-wal", "-shm", "-journal"]) {
    const f = `${dbPath}${suffix}`;
    try {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } catch {
      // ignore
    }
  }
}

export function validateSqliteBuffer(buf: Buffer): {
  ok: boolean;
  error?: string;
  moviesCount?: number;
  usersCount?: number;
} {
  if (!buf || buf.length < 4096) {
    return { ok: false, error: "Fayl juda kichik yoki buzilgan." };
  }
  if (buf.length > MAX_RESTORE_BYTES) {
    return { ok: false, error: "Fayl hajmi 25 MB dan katta." };
  }
  if (!hasSqliteMagicHeader(buf)) {
    return { ok: false, error: "Bu haqiqiy SQLite (.db) fayli emas." };
  }
  const tmpFile = path.join(
    os.tmpdir(),
    `cinerova_verify_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.db`
  );
  let testDb: DatabaseSync | null = null;
  try {
    fs.writeFileSync(tmpFile, buf);
    testDb = new DatabaseSync(tmpFile, { readOnly: true });
    const integrity = testDb
      .prepare("PRAGMA integrity_check;")
      .get() as Record<string, string> | undefined;
    const integrityVal = integrity ? Object.values(integrity)[0] : "";
    if (integrityVal !== "ok") {
      return { ok: false, error: `Baza yaxlitligi buzilgan: ${integrityVal}` };
    }
    const tables = testDb
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('movies', 'users')"
      )
      .all() as Array<{ name: string }>;
    const tableNames = new Set(tables.map((t) => t.name));
    if (!tableNames.has("movies") || !tableNames.has("users")) {
      return {
        ok: false,
        error: "Bazadan kerakli jadvallar (movies, users) topilmadi.",
      };
    }
    const moviesRow = testDb
      .prepare("SELECT COUNT(*) AS cnt FROM movies")
      .get() as { cnt: number };
    const usersRow = testDb
      .prepare("SELECT COUNT(*) AS cnt FROM users")
      .get() as { cnt: number };
    return {
      ok: true,
      moviesCount: Number(moviesRow?.cnt ?? 0),
      usersCount: Number(usersRow?.cnt ?? 0),
    };
  } catch (err) {
    return {
      ok: false,
      error: `Bazani tekşirişda xato: ${err instanceof Error ? err.message : String(err)}`,
    };
  } finally {
    try {
      testDb?.close();
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore
    }
  }
}

export function createConsistentSqliteSnapshot(): {
  filePath: string;
  buffer: Buffer;
  sha256: string;
  sizeBytes: number;
  cleanup: () => void;
} {
  const dbPath = resolveDatabaseFilePathPublic();
  const tmpFile = path.join(
    os.tmpdir(),
    `cinerova_snap_${process.pid}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.db`
  );
  const cleanup = () => {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore
    }
  };
  try {
    const db = getDb();
    const escapedPath = tmpFile.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}';`);
  } catch {
    // Fallback copy if VACUUM INTO fails for any reason
    if (!fs.existsSync(dbPath)) {
      throw new Error("SQLite database file not found for snapshot.");
    }
    fs.copyFileSync(dbPath, tmpFile);
  }
  const buffer = fs.readFileSync(tmpFile);
  if (!hasSqliteMagicHeader(buffer)) {
    cleanup();
    throw new Error("Generated SQLite snapshot has invalid header.");
  }
  return {
    filePath: tmpFile,
    buffer,
    sha256: computeSha256(buffer),
    sizeBytes: buffer.length,
    cleanup,
  };
}

function readBackupStatsFromDb(): {
  users: number;
  movies: number;
  vips: number;
} {
  try {
    const db = getDb();
    const users = Number(
      (db.prepare("SELECT COUNT(*) AS cnt FROM users").get() as { cnt?: number })?.cnt ?? 0
    );
    const movies = Number(
      (db.prepare("SELECT COUNT(*) AS cnt FROM movies").get() as { cnt?: number })?.cnt ?? 0
    );
    const now = Date.now();
    let vips = 0;
    try {
      vips = Number(
        (
          db
            .prepare(
              "SELECT COUNT(DISTINCT user_id) AS cnt FROM premium WHERE status = 'active' AND expires_at > ?"
            )
            .get(now) as { cnt?: number }
        )?.cnt ?? 0
      );
    } catch {
      vips = 0;
    }
    return { users, movies, vips };
  } catch {
    return { users: 0, movies: 0, vips: 0 };
  }
}

function readLastTelegramBackupDateFromDb(): string | null {
  try {
    const db = getDb();
    const row = db
      .prepare("SELECT value_json FROM settings WHERE key = ?")
      .get(LAST_TG_BACKUP_SETTING_KEY) as { value_json?: string } | undefined;
    if (!row?.value_json) return null;
    const parsed = JSON.parse(row.value_json);
    return typeof parsed === "string" && parsed ? parsed : null;
  } catch {
    return null;
  }
}

function saveLastTelegramBackupDateToDb(dateStr: string): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO settings (key, value_json)
       VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`
    ).run(LAST_TG_BACKUP_SETTING_KEY, JSON.stringify(dateStr));
  } catch {
    // ignore if settings table schema differs
  }
}

export async function restoreDatabaseFromCloudIfConfigured(): Promise<{
  restored: boolean;
  reason: string;
  sizeBytes?: number;
}> {
  if (!isCloudDbConfigured()) {
    return { restored: false, reason: "DATABASE_URL not configured" };
  }
  const pool = getOrCreatePool();
  if (!pool) {
    return { restored: false, reason: "Invalid DATABASE_URL" };
  }
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await ensureSnapshotTable(pool);
      const res = await pool.query<{
        id: string;
        payload: Buffer;
        sha256: string;
        size_bytes: number;
      }>(
        "SELECT id, payload, sha256, size_bytes FROM cinerova_snapshots WHERE id = ANY($1::text[])",
        [[SNAPSHOT_KEY_DB, SNAPSHOT_KEY_BOTKEY]]
      );
      const dbRow = res.rows.find((r) => r.id === SNAPSHOT_KEY_DB);
      const keyRow = res.rows.find((r) => r.id === SNAPSHOT_KEY_BOTKEY);

      if (keyRow?.payload && keyRow.payload.length >= 32) {
        try {
          if (!fs.existsSync(DB_DIR)) {
            fs.mkdirSync(DB_DIR, { recursive: true });
          }
          const keyHex = keyRow.payload.toString("utf-8").trim();
          if (keyHex.length === 64 && !fs.existsSync(KEY_FILE)) {
            fs.writeFileSync(KEY_FILE, keyHex, { mode: 0o600 });
          }
        } catch {
          // ignore key restore failure
        }
      }

      if (!dbRow?.payload || dbRow.payload.length === 0) {
        cloudRestoreFailedOnBoot = false;
        console.log(
          "[cloudBackup] No cloud snapshot found yet; will upload local database after boot."
        );
        return { restored: false, reason: "No cloud snapshot yet" };
      }

      const validation = validateSqliteBuffer(dbRow.payload);
      if (!validation.ok) {
        cloudRestoreFailedOnBoot = true;
        lastCloudError = validation.error || "Invalid cloud snapshot";
        console.error("[cloudBackup] Cloud snapshot rejected:", lastCloudError);
        return { restored: false, reason: lastCloudError };
      }

      const dbPath = resolveDatabaseFilePathPublic();
      const parent = path.dirname(dbPath);
      if (!fs.existsSync(parent)) {
        fs.mkdirSync(parent, { recursive: true });
      }
      const tmpTarget = `${dbPath}.cloudtmp`;
      removeSqliteSidecars(dbPath);
      fs.writeFileSync(tmpTarget, dbRow.payload);
      fs.renameSync(tmpTarget, dbPath);

      cloudRestoreFailedOnBoot = false;
      if ((validation.usersCount ?? 0) > 0 || (validation.moviesCount ?? 0) > 0) {
        cloudHadNonEmptyData = true;
      }
      lastSyncedSha256 = dbRow.sha256;
      lastCloudSyncAt = Date.now();
      lastCloudSizeBytes = dbRow.payload.length;
      lastCloudError = null;
      console.log(
        `[cloudBackup] Restored database from PostgreSQL (${(dbRow.payload.length / 1024).toFixed(1)} KB, users=${validation.usersCount ?? 0}, movies=${validation.moviesCount ?? 0}).`
      );
      return {
        restored: true,
        reason: "Restored from PostgreSQL",
        sizeBytes: dbRow.payload.length,
      };
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : String(err);
      console.error(
        `[cloudBackup] Cloud restore attempt ${attempt}/${maxAttempts} failed:`,
        lastCloudError
      );
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
      }
    }
  }
  cloudRestoreFailedOnBoot = true;
  return { restored: false, reason: lastCloudError || "Cloud restore failed" };
}

export async function syncSnapshotToCloud(options?: {
  force?: boolean;
  allowEmptyOverwrite?: boolean;
}): Promise<{
  synced: boolean;
  skipped?: boolean;
  sizeBytes?: number;
  error?: string;
}> {
  if (!isCloudDbConfigured()) {
    return { synced: false, skipped: true, error: "DATABASE_URL not configured" };
  }
  if (isSyncing) {
    return { synced: false, skipped: true };
  }
  const pool = getOrCreatePool();
  if (!pool) {
    return { synced: false, error: "Invalid DATABASE_URL" };
  }
  if (cloudRestoreFailedOnBoot && !options?.force) {
    return {
      synced: false,
      skipped: true,
      error: "Cloud restore failed on boot; refusing to overwrite cloud snapshot.",
    };
  }
  isSyncing = true;
  let snapCleanup: (() => void) | null = null;
  try {
    await ensureSnapshotTable(pool);
    const snap = createConsistentSqliteSnapshot();
    snapCleanup = snap.cleanup;

    if (!options?.force && snap.sha256 === lastSyncedSha256) {
      return { synced: false, skipped: true, sizeBytes: snap.sizeBytes };
    }

    // Anti-wipe guard: never overwrite a populated cloud DB with an empty local DB unless Founder explicitly requested a zero reset
    const stats = readBackupStatsFromDb();
    if (!options?.allowEmptyOverwrite && !options?.force && stats.users === 0 && stats.movies === 0) {
      if (cloudHadNonEmptyData) {
        return {
          synced: false,
          skipped: true,
          error: "Anti-wipe guard: refused to overwrite cloud data with empty DB.",
        };
      }
      const existingCloud = await pool.query<{ payload: Buffer }>(
        "SELECT payload FROM cinerova_snapshots WHERE id = $1",
        [SNAPSHOT_KEY_DB]
      );
      if (existingCloud.rows[0]?.payload) {
        const cloudCheck = validateSqliteBuffer(existingCloud.rows[0].payload);
        if (
          cloudCheck.ok &&
          ((cloudCheck.usersCount ?? 0) > 0 || (cloudCheck.moviesCount ?? 0) > 0)
        ) {
          cloudHadNonEmptyData = true;
          return {
            synced: false,
            skipped: true,
            error: "Anti-wipe guard: cloud snapshot has real data, local DB is empty.",
          };
        }
      }
    }
    if (options?.allowEmptyOverwrite && stats.users === 0 && stats.movies === 0) {
      cloudHadNonEmptyData = false;
    }

    await pool.query(
      `INSERT INTO cinerova_snapshots (id, payload, sha256, size_bytes, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT(id) DO UPDATE SET
         payload = EXCLUDED.payload,
         sha256 = EXCLUDED.sha256,
         size_bytes = EXCLUDED.size_bytes,
         updated_at = NOW()`,
      [SNAPSHOT_KEY_DB, snap.buffer, snap.sha256, snap.sizeBytes]
    );

    if (fs.existsSync(KEY_FILE)) {
      const keyBuf = fs.readFileSync(KEY_FILE);
      if (keyBuf.length >= 32) {
        await pool.query(
          `INSERT INTO cinerova_snapshots (id, payload, sha256, size_bytes, updated_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT(id) DO UPDATE SET
             payload = EXCLUDED.payload,
             sha256 = EXCLUDED.sha256,
             size_bytes = EXCLUDED.size_bytes,
             updated_at = NOW()`,
          [SNAPSHOT_KEY_BOTKEY, keyBuf, computeSha256(keyBuf), keyBuf.length]
        );
      }
    }

    if (stats.users > 0 || stats.movies > 0) {
      cloudHadNonEmptyData = true;
    }
    cloudRestoreFailedOnBoot = false;
    lastSyncedSha256 = snap.sha256;
    lastCloudSyncAt = Date.now();
    lastCloudSizeBytes = snap.sizeBytes;
    lastCloudError = null;
    console.log(
      `[cloudBackup] Synced database snapshot to PostgreSQL (${(snap.sizeBytes / 1024).toFixed(1)} KB, users=${stats.users}, movies=${stats.movies}).`
    );
    return { synced: true, sizeBytes: snap.sizeBytes };
  } catch (err) {
    lastCloudError = err instanceof Error ? err.message : String(err);
    console.error("[cloudBackup] Cloud sync failed:", lastCloudError);
    return { synced: false, error: lastCloudError };
  } finally {
    try {
      snapCleanup?.();
    } catch {
      // ignore
    }
    isSyncing = false;
  }
}

export async function sendTelegramDatabaseBackup(params: {
  token: string;
  chatId: number;
  reason?: string;
}): Promise<{
  ok: boolean;
  error?: string;
  sizeBytes?: number;
  fileName?: string;
}> {
  if (!params.token || !params.chatId) {
    return { ok: false, error: "Token yoki chat ID topilmadi." };
  }
  let snapCleanup: (() => void) | null = null;
  try {
    const snap = createConsistentSqliteSnapshot();
    snapCleanup = snap.cleanup;
    const stats = readBackupStatsFromDb();
    const now = new Date();
    const fileName = formatBackupFileName(now);
    const tsLabel = formatTashkentDateTime(now);
    const sizeKb = (snap.sizeBytes / 1024).toFixed(1);
    const cloudLine = isCloudDbConfigured()
      ? lastCloudError
        ? `⚠️ Bulut (PostgreSQL): xato`
        : `☁️ Bulut (PostgreSQL): <b>faol</b>`
      : `☁️ Bulut (PostgreSQL): ulanmagan (<code>DATABASE_URL</code>)`;

    const captionLines = [
      `💾 <b>CINEROVA — Baza zaxira nusxasi</b>`,
      params.reason ? `<i>(${params.reason})</i>` : "",
      ``,
      `📅 Vaqt: <b>${tsLabel}</b> (Toşkent)`,
      `📦 Hajmi: <b>${sizeKb} KB</b>`,
      `👥 Foydalanuvçilar: <b>${stats.users}</b>`,
      `🎬 Kinolar/seriallar: <b>${stats.movies}</b>`,
      `👑 Faol VIP/Premium: <b>${stats.vips}</b>`,
      cloudLine,
      ``,
      `↩️ Tiklaş uçun şu faylga javoban <code>/restore</code> yozing.`,
    ].filter(Boolean);

    const form = new FormData();
    form.append("chat_id", String(params.chatId));
    form.append("parse_mode", "HTML");
    form.append("caption", captionLines.join("\n"));
    form.append(
      "document",
      new Blob([new Uint8Array(snap.buffer)], {
        type: "application/x-sqlite3",
      }),
      fileName
    );

    const resp = await fetch(
      `https://api.telegram.org/bot${params.token}/sendDocument`,
      {
        method: "POST",
        body: form,
      }
    );
    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
    } | null;

    if (!resp.ok || !json?.ok) {
      return {
        ok: false,
        error: json?.description || `Telegram HTTP ${resp.status}`,
      };
    }

    const todayStr = getTashkentDateString(now);
    lastTelegramBackupAt = Date.now();
    lastTelegramBackupDate = todayStr;
    saveLastTelegramBackupDateToDb(todayStr);

    return {
      ok: true,
      sizeBytes: snap.sizeBytes,
      fileName,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    try {
      snapCleanup?.();
    } catch {
      // ignore
    }
  }
}

export async function restoreDatabaseFromBuffer(buf: Buffer): Promise<{
  ok: boolean;
  error?: string;
  moviesCount?: number;
  usersCount?: number;
  cloudSynced?: boolean;
}> {
  const validation = validateSqliteBuffer(buf);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }
  const dbPath = resolveDatabaseFilePathPublic();
  const parent = path.dirname(dbPath);
  if (!fs.existsSync(parent)) {
    fs.mkdirSync(parent, { recursive: true });
  }
  const safetyBackup = `${dbPath}.pre-restore.bak`;
  const tmpRestore = `${dbPath}.restoretmp`;
  try {
    resetDbInstanceForTest();
    if (fs.existsSync(dbPath)) {
      try {
        fs.copyFileSync(dbPath, safetyBackup);
      } catch {
        // ignore safety backup copy error
      }
    }
    removeSqliteSidecars(dbPath);
    fs.writeFileSync(tmpRestore, buf);
    fs.renameSync(tmpRestore, dbPath);
    // Reopen immediately to verify & run any pending migrations
    getDb();
    lastSyncedSha256 = "";
    const cloudRes = isCloudDbConfigured()
      ? await syncSnapshotToCloud({ force: true })
      : { synced: false };
    return {
      ok: true,
      moviesCount: validation.moviesCount,
      usersCount: validation.usersCount,
      cloudSynced: cloudRes.synced,
    };
  } catch (err) {
    try {
      if (fs.existsSync(tmpRestore)) fs.unlinkSync(tmpRestore);
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(safetyBackup)) {
        fs.copyFileSync(safetyBackup, dbPath);
      }
      getDb();
    } catch {
      // ignore
    }
    return {
      ok: false,
      error: `Bazani tiklaşda xato: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function getCloudBackupStatus(): CloudBackupStatus {
  const dbPath = resolveDatabaseFilePathPublic();
  const dbExists = fs.existsSync(dbPath);
  let dbSizeBytes = 0;
  if (dbExists) {
    try {
      dbSizeBytes = fs.statSync(dbPath).size;
    } catch {
      dbSizeBytes = 0;
    }
  }
  const storedDate = readLastTelegramBackupDateFromDb();
  return {
    cloudConfigured: isCloudDbConfigured(),
    lastCloudSyncAt,
    lastCloudSizeBytes,
    lastCloudError,
    lastTelegramBackupAt,
    lastTelegramBackupDate: lastTelegramBackupDate || storedDate,
    dbPath,
    dbExists,
    dbSizeBytes,
  };
}

export function startCloudBackupSchedulers(
  getBotTokenFn: () => string | null | undefined
): void {
  if (schedulersStarted) return;
  if (process.env.NODE_ENV === "test") return;
  if (process.execArgv.includes("--test")) return;
  schedulersStarted = true;

  // Initial cloud upload shortly after boot if DB has never been uploaded yet
  if (isCloudDbConfigured()) {
    const bootTimer = setTimeout(() => {
      void syncSnapshotToCloud();
    }, 15_000);
    bootTimer.unref?.();

    cloudSyncTimer = setInterval(() => {
      void syncSnapshotToCloud();
    }, CLOUD_SYNC_INTERVAL_MS);
    cloudSyncTimer.unref?.();
  }

  // Daily Telegram backup to Founder DM (or BACKUP_CHAT_ID)
  const checkDailyTelegramBackup = async () => {
    const token = getBotTokenFn();
    const targetChatId = getBackupTargetChatId();
    if (!token || !targetChatId) return;
    const today = getTashkentDateString();
    const alreadyDone =
      lastTelegramBackupDate === today ||
      readLastTelegramBackupDateFromDb() === today;
    if (alreadyDone) return;
    await sendTelegramDatabaseBackup({
      token,
      chatId: targetChatId,
      reason: "Kunlik avtomatik zaxira",
    });
  };

  const firstDailyTimer = setTimeout(() => {
    void checkDailyTelegramBackup();
  }, 45_000);
  firstDailyTimer.unref?.();

  dailyBackupTimer = setInterval(() => {
    void checkDailyTelegramBackup();
  }, DAILY_BACKUP_CHECK_MS);
  dailyBackupTimer.unref?.();
}

export function scheduleCloudSync(delayMs = 8_000): void {
  if (!isCloudDbConfigured()) return;
  if (process.env.NODE_ENV === "test") return;
  if (process.execArgv.includes("--test")) return;
  if (cloudDebounceTimer) return;
  cloudDebounceTimer = setTimeout(() => {
    cloudDebounceTimer = null;
    void syncSnapshotToCloud();
  }, Math.max(1000, delayMs));
  cloudDebounceTimer.unref?.();
}

export async function closeCloudDbPool(): Promise<void> {
  if (cloudDebounceTimer) {
    clearTimeout(cloudDebounceTimer);
    cloudDebounceTimer = null;
  }
  if (cloudSyncTimer) {
    clearInterval(cloudSyncTimer);
    cloudSyncTimer = null;
  }
  if (dailyBackupTimer) {
    clearInterval(dailyBackupTimer);
    dailyBackupTimer = null;
  }
  if (pgPool) {
    try {
      await pgPool.end();
    } catch {
      // ignore
    }
    pgPool = null;
  }
}
