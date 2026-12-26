import crypto from "node:crypto";
import { getDb, getAuthorizedFounderIds, withTransaction } from "./database.ts";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;

export interface TrashBatchSummary {
  id: string;
  scope: "user_history" | "global_catalog";
  ownerUserId: number;
  status: "trashed" | "restored" | "purged";
  moviesCount: number;
  episodesCount: number;
  historyCount: number;
  createdAt: number;
  purgeAt: number;
  warned10mAt: number | null;
  restoredAt: number | null;
  purgedAt: number | null;
}

export interface RecoveryArchiveSummary {
  id: string;
  label: string;
  source: "pre_purge_10m" | "manual" | "trashed";
  moviesCount: number;
  episodesCount: number;
  historyCount: number;
  createdAt: number;
}

export interface TrashArchiveSnapshot {
  version: 1;
  scope: "user_history" | "global_catalog";
  exportedAt: number;
  movies: Array<Record<string, unknown>>;
  episodes: Array<Record<string, unknown>>;
  history: Array<Record<string, unknown>>;
  users?: Array<Record<string, unknown>>;
  favorites?: Array<Record<string, unknown>>;
}

function ensureTrashTables(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS history_trash_batches (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL,
      owner_user_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'trashed',
      movies_count INTEGER NOT NULL DEFAULT 0,
      episodes_count INTEGER NOT NULL DEFAULT 0,
      history_count INTEGER NOT NULL DEFAULT 0,
      snapshot_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      purge_at INTEGER NOT NULL,
      warned_10m_at INTEGER,
      restored_at INTEGER,
      purged_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS founder_recovery_archives (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      source TEXT NOT NULL,
      movies_count INTEGER NOT NULL DEFAULT 0,
      episodes_count INTEGER NOT NULL DEFAULT 0,
      history_count INTEGER NOT NULL DEFAULT 0,
      snapshot_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
}

function mapBatchRow(r: Record<string, unknown>): TrashBatchSummary {
  return {
    id: String(r.id),
    scope: String(r.scope) === "global_catalog" ? "global_catalog" : "user_history",
    ownerUserId: Number(r.owner_user_id || 0),
    status:
      r.status === "restored"
        ? "restored"
        : r.status === "purged"
          ? "purged"
          : "trashed",
    moviesCount: Number(r.movies_count || 0),
    episodesCount: Number(r.episodes_count || 0),
    historyCount: Number(r.history_count || 0),
    createdAt: Number(r.created_at || 0),
    purgeAt: Number(r.purge_at || 0),
    warned10mAt: r.warned_10m_at ? Number(r.warned_10m_at) : null,
    restoredAt: r.restored_at ? Number(r.restored_at) : null,
    purgedAt: r.purged_at ? Number(r.purged_at) : null,
  };
}

function insertRowsGeneric(
  table: "movies" | "episodes" | "history" | "users" | "favorites",
  rows: Array<Record<string, unknown>>
): number {
  if (!rows || rows.length === 0) return 0;
  const db = getDb();
  const validCols = new Set(
    (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(
      (c) => c.name
    )
  );
  let inserted = 0;
  for (const row of rows) {
    const keys = Object.keys(row).filter((k) => validCols.has(k));
    if (keys.length === 0) continue;
    const placeholders = keys.map(() => "?").join(", ");
    const sql = `INSERT OR REPLACE INTO ${table} (${keys.join(", ")}) VALUES (${placeholders})`;
    db.prepare(sql).run(...keys.map((k) => (row[k] ?? null) as string | number | null));
    inserted += 1;
  }
  return inserted;
}

export function buildCompactUzbekReportText(
  archiveId: string,
  snap: TrashArchiveSnapshot,
  purgeAt?: number
): string {
  const byCat = new Map<string, number>();
  for (const m of snap.movies) {
    const c = String(m.category_id || "kino");
    byCat.set(c, (byCat.get(c) || 0) + 1);
  }
  const catLines = Array.from(byCat.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `• ${k}: ${v} ta`)
    .join("\n");
  const sampleTitles = snap.movies
    .slice(0, 15)
    .map((m, i) => `${i + 1}. [${String(m.code || "—")}] ${String(m.title || "Nomsiz")}`)
    .join("\n");
  const purgeLine = purgeAt
    ? `\n⏰ Öçiş vaqti: ${new Date(purgeAt).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}`
    : "";
  return [
    `CINEROVA — Founder Zaxira Hisoboti`,
    `Arxiv ID: ${archiveId}`,
    `Yaratilgan: ${new Date(snap.exportedAt).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}${purgeLine}`,
    ``,
    `🎬 Kinolar/seriallar: ${snap.movies.length} ta`,
    `📺 Qismlar/epizodlar: ${snap.episodes.length} ta`,
    `📜 Köriş tarixi yozuvlari: ${snap.history.length} ta`,
    Array.isArray(snap.users) ? `👥 Obunaçilar (foydalanuvçilar): ${snap.users.length} ta` : "",
    catLines ? `\nBölimlar böyiça:\n${catLines}` : "",
    sampleTitles ? `\nNamuna röyxat (dastlabki 15 ta):\n${sampleTitles}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

// ===== 1. USER PERSONAL WATCH HISTORY: 3-DAY UNDO/RESTORE =====
export function moveUserWatchHistoryToTrash(userId: number): TrashBatchSummary | null {
  ensureTrashTables();
  const db = getDb();
  const histRows = db
    .prepare("SELECT * FROM history WHERE user_id = ?")
    .all(userId) as Array<Record<string, unknown>>;
  if (histRows.length === 0) return null;

  const now = Date.now();
  const id = `utr_${now}_${crypto.randomBytes(2).toString("hex")}`;
  const snap: TrashArchiveSnapshot = {
    version: 1,
    scope: "user_history",
    exportedAt: now,
    movies: [],
    episodes: [],
    history: histRows,
  };
  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO history_trash_batches
        (id, scope, owner_user_id, status, movies_count, episodes_count, history_count, snapshot_json, created_at, purge_at)
       VALUES (?, 'user_history', ?, 'trashed', 0, 0, ?, ?, ?, ?)`
    ).run(id, userId, histRows.length, JSON.stringify(snap), now, now + THREE_DAYS_MS);
    db.prepare("DELETE FROM history WHERE user_id = ?").run(userId);
  });
  return getTrashBatchSummary(id);
}

export function getLatestUserHistoryTrash(userId: number): TrashBatchSummary | null {
  ensureTrashTables();
  const row = getDb()
    .prepare(
      `SELECT id, scope, owner_user_id, status, movies_count, episodes_count, history_count,
              created_at, purge_at, warned_10m_at, restored_at, purged_at
       FROM history_trash_batches
       WHERE scope = 'user_history' AND owner_user_id = ? AND status = 'trashed' AND purge_at > ?
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(userId, Date.now()) as Record<string, unknown> | undefined;
  return row ? mapBatchRow(row) : null;
}

export function restoreUserWatchHistoryFromTrash(
  userId: number,
  batchId?: string
): { ok: boolean; restoredCount: number } {
  ensureTrashTables();
  const db = getDb();
  const row = (
    batchId
      ? db
          .prepare(
            "SELECT * FROM history_trash_batches WHERE id = ? AND scope = 'user_history' AND owner_user_id = ? AND status = 'trashed'"
          )
          .get(batchId, userId)
      : db
          .prepare(
            "SELECT * FROM history_trash_batches WHERE scope = 'user_history' AND owner_user_id = ? AND status = 'trashed' ORDER BY created_at DESC LIMIT 1"
          )
          .get(userId)
  ) as Record<string, unknown> | undefined;
  if (!row) return { ok: false, restoredCount: 0 };
  const snap = JSON.parse(String(row.snapshot_json || "{}")) as TrashArchiveSnapshot;
  let restoredCount = 0;
  withTransaction(db, () => {
    restoredCount = insertRowsGeneric("history", snap.history || []);
    db.prepare("UPDATE history_trash_batches SET status = 'restored', restored_at = ? WHERE id = ?").run(
      Date.now(),
      String(row.id)
    );
  });
  return { ok: true, restoredCount };
}

// ===== 2. FOUNDER-ONLY GLOBAL BOT CLEAR + 3-DAY TRASH + PERMANENT ARCHIVE =====
export function getTrashBatchSummary(batchId: string): TrashBatchSummary | null {
  ensureTrashTables();
  const row = getDb()
    .prepare(
      `SELECT id, scope, owner_user_id, status, movies_count, episodes_count, history_count,
              created_at, purge_at, warned_10m_at, restored_at, purged_at
       FROM history_trash_batches WHERE id = ?`
    )
    .get(batchId) as Record<string, unknown> | undefined;
  return row ? mapBatchRow(row) : null;
}

export function getActiveGlobalTrashBatch(): TrashBatchSummary | null {
  ensureTrashTables();
  const row = getDb()
    .prepare(
      `SELECT id, scope, owner_user_id, status, movies_count, episodes_count, history_count,
              created_at, purge_at, warned_10m_at, restored_at, purged_at
       FROM history_trash_batches
       WHERE scope = 'global_catalog' AND status = 'trashed'
       ORDER BY created_at DESC LIMIT 1`
    )
    .get() as Record<string, unknown> | undefined;
  return row ? mapBatchRow(row) : null;
}

export function listGlobalTrashBatches(limit = 10): TrashBatchSummary[] {
  ensureTrashTables();
  const rows = getDb()
    .prepare(
      `SELECT id, scope, owner_user_id, status, movies_count, episodes_count, history_count,
              created_at, purge_at, warned_10m_at, restored_at, purged_at
       FROM history_trash_batches
       WHERE scope = 'global_catalog'
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(Math.max(1, Math.min(30, limit))) as Array<Record<string, unknown>>;
  return rows.map(mapBatchRow);
}

export function listFounderRecoveryArchives(limit = 15): RecoveryArchiveSummary[] {
  ensureTrashTables();
  const rows = getDb()
    .prepare(
      `SELECT id, label, source, movies_count, episodes_count, history_count, created_at
       FROM founder_recovery_archives
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(Math.max(1, Math.min(50, limit))) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    label: String(r.label),
    source:
      r.source === "pre_purge_10m"
        ? "pre_purge_10m"
        : r.source === "manual"
          ? "manual"
          : "trashed",
    moviesCount: Number(r.movies_count || 0),
    episodesCount: Number(r.episodes_count || 0),
    historyCount: Number(r.history_count || 0),
    createdAt: Number(r.created_at || 0),
  }));
}

export function saveFounderRecoveryArchive(
  label: string,
  source: "pre_purge_10m" | "manual" | "trashed",
  snap?: TrashArchiveSnapshot
): RecoveryArchiveSummary {
  ensureTrashTables();
  const db = getDb();
  const now = Date.now();
  const payload: TrashArchiveSnapshot = snap ?? {
    version: 1,
    scope: "global_catalog",
    exportedAt: now,
    movies: db.prepare("SELECT * FROM movies").all() as Array<Record<string, unknown>>,
    episodes: db.prepare("SELECT * FROM episodes").all() as Array<Record<string, unknown>>,
    history: db.prepare("SELECT * FROM history").all() as Array<Record<string, unknown>>,
  };
  const id = `far_${now}_${crypto.randomBytes(2).toString("hex")}`;
  db.prepare(
    `INSERT INTO founder_recovery_archives
      (id, label, source, movies_count, episodes_count, history_count, snapshot_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    label.slice(0, 100),
    source,
    payload.movies.length,
    payload.episodes.length,
    payload.history.length,
    JSON.stringify(payload),
    now
  );
  return {
    id,
    label: label.slice(0, 100),
    source,
    moviesCount: payload.movies.length,
    episodesCount: payload.episodes.length,
    historyCount: payload.history.length,
    createdAt: now,
  };
}

function safeSelectAll(table: string): Array<Record<string, unknown>> {
  try {
    return getDb().prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
  } catch {
    return [];
  }
}

function safeClearTable(table: string): void {
  try {
    getDb().prepare(`DELETE FROM ${table}`).run();
  } catch {
    // Table may not exist on older schemas
  }
}

export function clearActiveCatalogAndSubscribersTables(): void {
  safeClearTable("watch_sessions");
  safeClearTable("history");
  safeClearTable("favorites");
  safeClearTable("watch_bookmarks");
  safeClearTable("movie_monthly_views");
  safeClearTable("episodes");
  safeClearTable("movies");
  safeClearTable("users");
  safeClearTable("bot_users");
}

export function moveGlobalMoviesAndHistoryToTrash(
  founderId: number,
  retentionMs = THREE_DAYS_MS
): { batch: TrashBatchSummary; archive: RecoveryArchiveSummary } {
  ensureTrashTables();
  const db = getDb();
  const now = Date.now();
  const movies = safeSelectAll("movies");
  const episodes = safeSelectAll("episodes");
  const history = safeSelectAll("history");
  const users = safeSelectAll("users");
  const favorites = safeSelectAll("favorites");
  const snap: TrashArchiveSnapshot = {
    version: 1,
    scope: "global_catalog",
    exportedAt: now,
    movies,
    episodes,
    history,
    users,
    favorites,
  };
  const batchId = `gtr_${now}_${crypto.randomBytes(2).toString("hex")}`;
  let archive!: RecoveryArchiveSummary;
  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO history_trash_batches
        (id, scope, owner_user_id, status, movies_count, episodes_count, history_count, snapshot_json, created_at, purge_at)
       VALUES (?, 'global_catalog', ?, 'trashed', ?, ?, ?, ?, ?, ?)`
    ).run(
      batchId,
      founderId,
      movies.length,
      episodes.length,
      history.length,
      JSON.stringify(snap),
      now,
      now + Math.max(60_000, retentionMs)
    );
    archive = saveFounderRecoveryArchive(
      `Tozalashdan oldingi nusxa (${new Date(now).toISOString().slice(0, 10)})`,
      "trashed",
      snap
    );
    // IMMEDIATELY zero out active movies, episodes, history, favorites, bookmarks, monthly views & subscribers (users)!
    // Full snapshot stays in 3-day trash bin + permanent Founder archive!
    clearActiveCatalogAndSubscribersTables();
  });
  return { batch: getTrashBatchSummary(batchId)!, archive };
}

export function restoreFromGlobalTrashOrArchive(targetId: string): {
  ok: boolean;
  moviesRestored: number;
  episodesRestored: number;
  historyRestored: number;
  usersRestored?: number;
  sourceKind?: "batch" | "archive";
} {
  ensureTrashTables();
  const db = getDb();
  const batchRow = db
    .prepare("SELECT * FROM history_trash_batches WHERE id = ? AND scope = 'global_catalog'")
    .get(targetId) as Record<string, unknown> | undefined;
  const archiveRow = !batchRow
    ? (db
        .prepare("SELECT * FROM founder_recovery_archives WHERE id = ?")
        .get(targetId) as Record<string, unknown> | undefined)
    : undefined;
  const raw = batchRow || archiveRow;
  if (!raw) {
    return { ok: false, moviesRestored: 0, episodesRestored: 0, historyRestored: 0 };
  }
  const snap = JSON.parse(String(raw.snapshot_json || "{}")) as TrashArchiveSnapshot;
  let moviesRestored = 0;
  let episodesRestored = 0;
  let historyRestored = 0;
  let usersRestored = 0;
  withTransaction(db, () => {
    usersRestored = insertRowsGeneric("users", snap.users || []);
    moviesRestored = insertRowsGeneric("movies", snap.movies || []);
    episodesRestored = insertRowsGeneric("episodes", snap.episodes || []);
    historyRestored = insertRowsGeneric("history", snap.history || []);
    insertRowsGeneric("favorites", snap.favorites || []);
    if (batchRow) {
      db.prepare("UPDATE history_trash_batches SET status = 'restored', restored_at = ? WHERE id = ?").run(
        Date.now(),
        String(batchRow.id)
      );
    }
  });
  return {
    ok: true,
    moviesRestored,
    episodesRestored,
    historyRestored,
    usersRestored,
    sourceKind: batchRow ? "batch" : "archive",
  };
}

export function restoreFromUploadedArchiveJson(rawJson: string): {
  ok: boolean;
  error?: string;
  moviesRestored: number;
  episodesRestored: number;
  historyRestored: number;
  usersRestored?: number;
} {
  ensureTrashTables();
  try {
    const parsed = JSON.parse(rawJson) as Partial<TrashArchiveSnapshot>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      (!Array.isArray(parsed.movies) &&
        !Array.isArray(parsed.episodes) &&
        !Array.isArray(parsed.history) &&
        !Array.isArray(parsed.users))
    ) {
      return {
        ok: false,
        error: "Noto‘g‘ri zaxira JSON fayli.",
        moviesRestored: 0,
        episodesRestored: 0,
        historyRestored: 0,
      };
    }
    const snap: TrashArchiveSnapshot = {
      version: 1,
      scope: "global_catalog",
      exportedAt: Number(parsed.exportedAt || Date.now()),
      movies: Array.isArray(parsed.movies) ? parsed.movies : [],
      episodes: Array.isArray(parsed.episodes) ? parsed.episodes : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      users: Array.isArray(parsed.users) ? parsed.users : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    };
    const db = getDb();
    let moviesRestored = 0;
    let episodesRestored = 0;
    let historyRestored = 0;
    let usersRestored = 0;
    withTransaction(db, () => {
      usersRestored = insertRowsGeneric("users", snap.users || []);
      moviesRestored = insertRowsGeneric("movies", snap.movies);
      episodesRestored = insertRowsGeneric("episodes", snap.episodes);
      historyRestored = insertRowsGeneric("history", snap.history);
      insertRowsGeneric("favorites", snap.favorites || []);
    });
    saveFounderRecoveryArchive(
      `Qölda yuklangan zaxira (${new Date().toISOString().slice(0, 10)})`,
      "manual",
      snap
    );
    return { ok: true, moviesRestored, episodesRestored, historyRestored, usersRestored };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "JSON tahlil xatosi",
      moviesRestored: 0,
      episodesRestored: 0,
      historyRestored: 0,
    };
  }
}

export function getTrashBatchSnapshot(batchId: string): TrashArchiveSnapshot | null {
  ensureTrashTables();
  const row = getDb()
    .prepare("SELECT snapshot_json FROM history_trash_batches WHERE id = ?")
    .get(batchId) as { snapshot_json?: string } | undefined;
  if (!row?.snapshot_json) return null;
  try {
    return JSON.parse(String(row.snapshot_json)) as TrashArchiveSnapshot;
  } catch {
    return null;
  }
}

export function getRecoveryArchiveSnapshot(archiveId: string): TrashArchiveSnapshot | null {
  ensureTrashTables();
  const row = getDb()
    .prepare("SELECT snapshot_json FROM founder_recovery_archives WHERE id = ?")
    .get(archiveId) as { snapshot_json?: string } | undefined;
  if (!row?.snapshot_json) return null;
  try {
    return JSON.parse(String(row.snapshot_json)) as TrashArchiveSnapshot;
  } catch {
    return null;
  }
}

export function formatRemainingTrashTimeUz(purgeAt: number, nowMs = Date.now()): string {
  const diff = Math.max(0, purgeAt - nowMs);
  if (diff <= 0) return "tugadi";
  const days = Math.floor(diff / (24 * 3600_000));
  const hours = Math.floor((diff % (24 * 3600_000)) / 3600_000);
  const mins = Math.floor((diff % 3600_000) / 60_000);
  if (days > 0) return `${days} kun ${hours} soat`;
  if (hours > 0) return `${hours} soat ${mins} daqiqa`;
  return `${Math.max(1, mins)} daqiqa`;
}

export async function processDueTrashBatches(deps: {
  nowMs?: number;
  sendPrePurgeWarningToFounder: (params: {
    founderId: number;
    batch: TrashBatchSummary;
    archive: RecoveryArchiveSummary;
    snapshot: TrashArchiveSnapshot;
    reportText: string;
  }) => Promise<void>;
  sendPurgedNoticeToFounder: (params: {
    founderId: number;
    batch: TrashBatchSummary;
    archiveId: string;
  }) => Promise<void>;
}): Promise<{ warned: number; purged: number; expiredUserTrash: number }> {
  ensureTrashTables();
  const db = getDb();
  const now = deps.nowMs ?? Date.now();
  let warned = 0;
  let purged = 0;

  // 1. Clean expired personal user watch-history undo records
  const expUser = db
    .prepare(
      "UPDATE history_trash_batches SET status = 'purged', purged_at = ? WHERE scope = 'user_history' AND status = 'trashed' AND purge_at <= ?"
    )
    .run(now, now);
  const expiredUserTrash = Number(expUser.changes || 0);

  // 2. Check active global_catalog trash batches
  const rows = db
    .prepare("SELECT * FROM history_trash_batches WHERE scope = 'global_catalog' AND status = 'trashed'")
    .all() as Array<Record<string, unknown>>;

  const founderIds = getAuthorizedFounderIds();

  for (const row of rows) {
    const batch = mapBatchRow(row);
    const snap = JSON.parse(String(row.snapshot_json || "{}")) as TrashArchiveSnapshot;

    // 10-minute-before-purge warning + full backup file delivery to Founder!
    if (!batch.warned10mAt && now >= batch.purgeAt - TEN_MINUTES_MS) {
      const archive = saveFounderRecoveryArchive(
        `Avto-öçişdan 10 daqiqa oldingi nusxa (${batch.id})`,
        "pre_purge_10m",
        snap
      );
      const reportText = buildCompactUzbekReportText(archive.id, snap, batch.purgeAt);
      for (const fid of founderIds) {
        try {
          await deps.sendPrePurgeWarningToFounder({
            founderId: fid,
            batch,
            archive,
            snapshot: snap,
            reportText,
          });
        } catch {
          // Keep going for other founders
        }
      }
      db.prepare("UPDATE history_trash_batches SET warned_10m_at = ? WHERE id = ?").run(
        now,
        batch.id
      );
      batch.warned10mAt = now;
      warned += 1;
    }

    // Permanent purge once 3-day window expires AND Founder 10-min archive has been recorded!
    if (batch.warned10mAt && now >= batch.purgeAt) {
      const backupBeforePurge = saveFounderRecoveryArchive(
        `Öçiriş oldidan yakuniy zaxira (${batch.id})`,
        "pre_purge_10m",
        snap
      );
      withTransaction(db, () => {
        db.prepare(
          "UPDATE history_trash_batches SET status = 'purged', purged_at = ?, snapshot_json = '{}' WHERE id = ?"
        ).run(now, batch.id);
      });
      for (const fid of founderIds) {
        try {
          await deps.sendPurgedNoticeToFounder({
            founderId: fid,
            batch: { ...batch, status: "purged", purgedAt: now },
            archiveId: backupBeforePurge.id,
          });
        } catch {
          // Non-blocking
        }
      }
      purged += 1;
    }
  }

  return { warned, purged, expiredUserTrash };
}
