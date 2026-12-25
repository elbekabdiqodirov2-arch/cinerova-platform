import { getDb } from "./database.ts";

let groupControlReady = false;

export type JoinRequestMode = "auto" | "manual" | "off";
export type ForceTargetType = "channel" | "group";

export interface GroupForceTarget {
  id: number;
  groupChatId: string;
  targetChatId: string;
  targetTitle: string;
  targetType: ForceTargetType;
  inviteLink?: string;
  createdAt: number;
}

export interface GroupControlSettings {
  groupChatId: string;
  minInvites: number;
  requireBotStart: boolean;
  warningTtlSec: number;
  updatedAt: number;
}

export interface JoinRequestChat {
  chatId: string;
  title: string;
  username?: string;
  chatType: "channel" | "group" | "supergroup";
  mode: JoinRequestMode;
  welcomeDm: boolean;
  autoApprovedCount: number;
  manualApprovedCount: number;
  declinedCount: number;
  pendingCount: number;
  updatedAt: number;
}

export interface PendingJoinRequest {
  id: number;
  chatId: string;
  userId: number;
  firstName: string;
  username?: string;
  bio?: string;
  inviteLink?: string;
  status: "pending" | "approved" | "declined";
  createdAt: number;
  decidedAt?: number;
}

export function ensureGroupControlSchema(): void {
  if (groupControlReady) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS group_force_targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_chat_id TEXT NOT NULL,
      target_chat_id TEXT NOT NULL,
      target_title TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT 'channel',
      invite_link TEXT,
      created_at INTEGER NOT NULL,
      UNIQUE(group_chat_id, target_chat_id)
    );
    CREATE INDEX IF NOT EXISTS idx_gft_group ON group_force_targets(group_chat_id);

    CREATE TABLE IF NOT EXISTS group_control_settings (
      group_chat_id TEXT PRIMARY KEY,
      min_invites INTEGER NOT NULL DEFAULT 0,
      require_bot_start INTEGER NOT NULL DEFAULT 1,
      warning_ttl_sec INTEGER NOT NULL DEFAULT 10,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_member_invites (
      group_chat_id TEXT NOT NULL,
      inviter_id INTEGER NOT NULL,
      invited_user_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (group_chat_id, invited_user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_gmi_inviter ON group_member_invites(group_chat_id, inviter_id);

    CREATE TABLE IF NOT EXISTS join_request_chats (
      chat_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      username TEXT,
      chat_type TEXT NOT NULL DEFAULT 'channel',
      mode TEXT NOT NULL DEFAULT 'manual',
      welcome_dm INTEGER NOT NULL DEFAULT 1,
      auto_approved_count INTEGER NOT NULL DEFAULT 0,
      manual_approved_count INTEGER NOT NULL DEFAULT 0,
      declined_count INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pending_join_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      first_name TEXT NOT NULL,
      username TEXT,
      bio TEXT,
      invite_link TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL,
      decided_at INTEGER,
      UNIQUE(chat_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_pjr_status ON pending_join_requests(status, chat_id);
  `);
  groupControlReady = true;
}

export function resetGroupControlSchemaForTest(): void {
  groupControlReady = false;
}

// ===== GROUP-ONLY FORCED TARGETS (Group → Channel / Group → Group) =====

export function normalizeTargetChatRef(raw: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  const linkMatch = s.match(/t\.me\/([a-zA-Z0-9_]{4,})/i);
  if (linkMatch?.[1] && !linkMatch[1].startsWith("joinchat")) {
    return `@${linkMatch[1]}`;
  }
  if (/^-?\d{6,}$/.test(s)) return s;
  if (s.startsWith("@")) return s;
  if (/^[a-zA-Z0-9_]{4,}$/.test(s)) return `@${s}`;
  return s;
}

export function addGroupForceTarget(input: {
  groupChatId: string | number;
  targetChatId: string | number;
  targetTitle: string;
  targetType?: ForceTargetType;
  inviteLink?: string;
}): GroupForceTarget {
  ensureGroupControlSchema();
  const db = getDb();
  const gid = String(input.groupChatId);
  const tid = normalizeTargetChatRef(String(input.targetChatId));
  if (!tid) {
    throw new Error("Kanal yoki guruh manzili noto‘g‘ri.");
  }
  const title = (input.targetTitle || tid).trim().slice(0, 80);
  const targetType: ForceTargetType = input.targetType === "group" ? "group" : "channel";
  const link = input.inviteLink?.trim()
    ? input.inviteLink.trim()
    : tid.startsWith("@")
      ? `https://t.me/${tid.slice(1)}`
      : undefined;
  const now = Date.now();

  db.prepare(`
    INSERT INTO group_force_targets (group_chat_id, target_chat_id, target_title, target_type, invite_link, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(group_chat_id, target_chat_id) DO UPDATE SET
      target_title = excluded.target_title,
      target_type = excluded.target_type,
      invite_link = COALESCE(excluded.invite_link, group_force_targets.invite_link)
  `).run(gid, tid, title, targetType, link ?? null, now);

  const row = db
    .prepare("SELECT * FROM group_force_targets WHERE group_chat_id = ? AND target_chat_id = ?")
    .get(gid, tid) as Record<string, unknown>;
  return mapForceTarget(row);
}

function mapForceTarget(row: Record<string, unknown>): GroupForceTarget {
  return {
    id: Number(row.id),
    groupChatId: String(row.group_chat_id),
    targetChatId: String(row.target_chat_id),
    targetTitle: String(row.target_title),
    targetType: row.target_type === "group" ? "group" : "channel",
    inviteLink: row.invite_link ? String(row.invite_link) : undefined,
    createdAt: Number(row.created_at || 0),
  };
}

export function listGroupForceTargets(groupChatId: string | number): GroupForceTarget[] {
  ensureGroupControlSchema();
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM group_force_targets WHERE group_chat_id = ? ORDER BY created_at ASC")
    .all(String(groupChatId)) as Array<Record<string, unknown>>;
  return rows.map(mapForceTarget);
}

export function removeGroupForceTargetById(
  groupChatId: string | number,
  targetId: number
): boolean {
  ensureGroupControlSchema();
  const db = getDb();
  const res = db
    .prepare("DELETE FROM group_force_targets WHERE group_chat_id = ? AND id = ?")
    .run(String(groupChatId), targetId);
  return Number(res.changes || 0) > 0;
}

export function removeGroupForceTargetByRef(
  groupChatId: string | number,
  targetRef: string
): boolean {
  ensureGroupControlSchema();
  const db = getDb();
  const norm = normalizeTargetChatRef(targetRef);
  const res = db
    .prepare("DELETE FROM group_force_targets WHERE group_chat_id = ? AND LOWER(target_chat_id) = LOWER(?)")
    .run(String(groupChatId), norm);
  return Number(res.changes || 0) > 0;
}

// ===== GROUP CONTROL SETTINGS (min invites, require bot start, short warning TTL) =====

export function getGroupControlSettings(groupChatId: string | number): GroupControlSettings {
  ensureGroupControlSchema();
  const db = getDb();
  const gid = String(groupChatId);
  const row = db
    .prepare("SELECT * FROM group_control_settings WHERE group_chat_id = ?")
    .get(gid) as Record<string, unknown> | undefined;
  if (!row) {
    return {
      groupChatId: gid,
      minInvites: 0,
      requireBotStart: true,
      warningTtlSec: 10,
      updatedAt: 0,
    };
  }
  return {
    groupChatId: gid,
    minInvites: Math.max(0, Number(row.min_invites || 0)),
    requireBotStart: Number(row.require_bot_start ?? 1) === 1,
    warningTtlSec: Math.min(60, Math.max(5, Number(row.warning_ttl_sec || 10))),
    updatedAt: Number(row.updated_at || 0),
  };
}

export function updateGroupControlSettings(
  groupChatId: string | number,
  patch: Partial<{ minInvites: number; requireBotStart: boolean; warningTtlSec: number }>
): GroupControlSettings {
  ensureGroupControlSchema();
  const db = getDb();
  const current = getGroupControlSettings(groupChatId);
  const minInvites =
    typeof patch.minInvites === "number"
      ? Math.max(0, Math.min(100, Math.floor(patch.minInvites)))
      : current.minInvites;
  const requireBotStart =
    typeof patch.requireBotStart === "boolean"
      ? patch.requireBotStart
      : current.requireBotStart;
  const warningTtlSec =
    typeof patch.warningTtlSec === "number"
      ? Math.max(5, Math.min(60, Math.floor(patch.warningTtlSec)))
      : current.warningTtlSec;
  const now = Date.now();
  db.prepare(`
    INSERT INTO group_control_settings (group_chat_id, min_invites, require_bot_start, warning_ttl_sec, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(group_chat_id) DO UPDATE SET
      min_invites = excluded.min_invites,
      require_bot_start = excluded.require_bot_start,
      warning_ttl_sec = excluded.warning_ttl_sec,
      updated_at = excluded.updated_at
  `).run(String(groupChatId), minInvites, requireBotStart ? 1 : 0, warningTtlSec, now);
  return getGroupControlSettings(groupChatId);
}

// ===== GROUP INVITE TRACKING (odam qöşiş) =====

export function recordGroupInvite(
  groupChatId: string | number,
  inviterId: number,
  invitedUserId: number
): boolean {
  ensureGroupControlSchema();
  if (!Number.isInteger(inviterId) || !Number.isInteger(invitedUserId)) return false;
  if (inviterId <= 0 || invitedUserId <= 0 || inviterId === invitedUserId) return false;
  const db = getDb();
  const res = db
    .prepare(
      `INSERT OR IGNORE INTO group_member_invites (group_chat_id, inviter_id, invited_user_id, created_at)
       VALUES (?, ?, ?, ?)`
    )
    .run(String(groupChatId), inviterId, invitedUserId, Date.now());
  return Number(res.changes || 0) > 0;
}

export function getGroupInviteCount(
  groupChatId: string | number,
  inviterId: number
): number {
  ensureGroupControlSchema();
  const db = getDb();
  const row = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM group_member_invites WHERE group_chat_id = ? AND inviter_id = ?"
    )
    .get(String(groupChatId), inviterId) as { cnt?: number } | undefined;
  return Number(row?.cnt || 0);
}

// ===== JOIN REQUESTS (Zayafka qabul qiliş — Auto & Manual, Channel & Group) =====

function mapJoinRequestChat(row: Record<string, unknown>, pendingCount: number): JoinRequestChat {
  const rawMode = String(row.mode || "manual");
  const mode: JoinRequestMode =
    rawMode === "auto" || rawMode === "off" ? rawMode : "manual";
  const rawType = String(row.chat_type || "channel");
  const chatType: "channel" | "group" | "supergroup" =
    rawType === "group" || rawType === "supergroup" ? rawType : "channel";
  return {
    chatId: String(row.chat_id),
    title: String(row.title || row.chat_id),
    username: row.username ? String(row.username) : undefined,
    chatType,
    mode,
    welcomeDm: Number(row.welcome_dm ?? 1) === 1,
    autoApprovedCount: Number(row.auto_approved_count || 0),
    manualApprovedCount: Number(row.manual_approved_count || 0),
    declinedCount: Number(row.declined_count || 0),
    pendingCount,
    updatedAt: Number(row.updated_at || 0),
  };
}

export function upsertJoinRequestChat(input: {
  chatId: string | number;
  title: string;
  username?: string;
  chatType?: "channel" | "group" | "supergroup";
  mode?: JoinRequestMode;
  welcomeDm?: boolean;
}): JoinRequestChat {
  ensureGroupControlSchema();
  const db = getDb();
  const cid = String(input.chatId);
  const existing = db
    .prepare("SELECT * FROM join_request_chats WHERE chat_id = ?")
    .get(cid) as Record<string, unknown> | undefined;
  const title = (input.title || (existing?.title as string) || `Chat ${cid}`).trim();
  const username = input.username
    ? input.username.replace(/^@/, "")
    : (existing?.username as string | null) ?? null;
  const chatType =
    input.chatType ||
    ((existing?.chat_type as "channel" | "group" | "supergroup") ?? "channel");
  const mode: JoinRequestMode =
    input.mode ??
    ((existing?.mode as JoinRequestMode) ?? "manual");
  const welcomeDm =
    typeof input.welcomeDm === "boolean"
      ? input.welcomeDm
        ? 1
        : 0
      : existing
        ? Number(existing.welcome_dm ?? 1)
        : 1;
  db.prepare(`
    INSERT INTO join_request_chats (chat_id, title, username, chat_type, mode, welcome_dm, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(chat_id) DO UPDATE SET
      title = excluded.title,
      username = excluded.username,
      chat_type = excluded.chat_type,
      mode = excluded.mode,
      welcome_dm = excluded.welcome_dm,
      updated_at = excluded.updated_at
  `).run(cid, title, username, chatType, mode, welcomeDm, Date.now());
  return getJoinRequestChat(cid)!;
}

export function getJoinRequestChat(chatId: string | number): JoinRequestChat | null {
  ensureGroupControlSchema();
  const db = getDb();
  const cid = String(chatId);
  const row = db
    .prepare("SELECT * FROM join_request_chats WHERE chat_id = ?")
    .get(cid) as Record<string, unknown> | undefined;
  if (!row) return null;
  const pRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM pending_join_requests WHERE chat_id = ? AND status = 'pending'")
    .get(cid) as { cnt?: number } | undefined;
  return mapJoinRequestChat(row, Number(pRow?.cnt || 0));
}

export function listJoinRequestChats(): JoinRequestChat[] {
  ensureGroupControlSchema();
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM join_request_chats ORDER BY updated_at DESC")
    .all() as Array<Record<string, unknown>>;
  return rows.map((row) => {
    const cid = String(row.chat_id);
    const pRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM pending_join_requests WHERE chat_id = ? AND status = 'pending'")
      .get(cid) as { cnt?: number } | undefined;
    return mapJoinRequestChat(row, Number(pRow?.cnt || 0));
  });
}

export function cycleJoinRequestChatMode(chatId: string | number): JoinRequestChat | null {
  const existing = getJoinRequestChat(chatId);
  if (!existing) return null;
  const next: JoinRequestMode =
    existing.mode === "manual"
      ? "auto"
      : existing.mode === "auto"
        ? "off"
        : "manual";
  return upsertJoinRequestChat({
    chatId: existing.chatId,
    title: existing.title,
    username: existing.username,
    chatType: existing.chatType,
    mode: next,
  });
}

export function incrementJoinRequestCounter(
  chatId: string | number,
  field: "auto" | "manual" | "declined"
): void {
  ensureGroupControlSchema();
  const db = getDb();
  const col =
    field === "auto"
      ? "auto_approved_count"
      : field === "manual"
        ? "manual_approved_count"
        : "declined_count";
  db.prepare(
    `UPDATE join_request_chats SET ${col} = ${col} + 1, updated_at = ? WHERE chat_id = ?`
  ).run(Date.now(), String(chatId));
}

export function upsertPendingJoinRequest(input: {
  chatId: string | number;
  userId: number;
  firstName: string;
  username?: string;
  bio?: string;
  inviteLink?: string;
}): PendingJoinRequest {
  ensureGroupControlSchema();
  const db = getDb();
  const cid = String(input.chatId);
  const now = Date.now();
  db.prepare(`
    INSERT INTO pending_join_requests (chat_id, user_id, first_name, username, bio, invite_link, status, created_at, decided_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, NULL)
    ON CONFLICT(chat_id, user_id) DO UPDATE SET
      first_name = excluded.first_name,
      username = excluded.username,
      bio = excluded.bio,
      invite_link = excluded.invite_link,
      status = 'pending',
      created_at = excluded.created_at,
      decided_at = NULL
  `).run(
    cid,
    input.userId,
    (input.firstName || "Foydalanuvçi").trim().slice(0, 80),
    input.username?.replace(/^@/, "") ?? null,
    input.bio?.slice(0, 200) ?? null,
    input.inviteLink ?? null,
    now
  );
  const row = db
    .prepare("SELECT * FROM pending_join_requests WHERE chat_id = ? AND user_id = ?")
    .get(cid, input.userId) as Record<string, unknown>;
  return mapPendingJoinRequest(row);
}

function mapPendingJoinRequest(row: Record<string, unknown>): PendingJoinRequest {
  return {
    id: Number(row.id),
    chatId: String(row.chat_id),
    userId: Number(row.user_id),
    firstName: String(row.first_name || "Foydalanuvçi"),
    username: row.username ? String(row.username) : undefined,
    bio: row.bio ? String(row.bio) : undefined,
    inviteLink: row.invite_link ? String(row.invite_link) : undefined,
    status:
      row.status === "approved" || row.status === "declined" ? row.status : "pending",
    createdAt: Number(row.created_at || 0),
    decidedAt: row.decided_at ? Number(row.decided_at) : undefined,
  };
}

export function getPendingJoinRequestById(id: number): PendingJoinRequest | null {
  ensureGroupControlSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM pending_join_requests WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapPendingJoinRequest(row) : null;
}

export function listPendingJoinRequests(
  chatId?: string | number,
  limit = 20
): PendingJoinRequest[] {
  ensureGroupControlSchema();
  const db = getDb();
  const safeLimit = Math.min(100, Math.max(1, limit));
  const rows = chatId
    ? (db
        .prepare(
          "SELECT * FROM pending_join_requests WHERE chat_id = ? AND status = 'pending' ORDER BY created_at ASC LIMIT ?"
        )
        .all(String(chatId), safeLimit) as Array<Record<string, unknown>>)
    : (db
        .prepare(
          "SELECT * FROM pending_join_requests WHERE status = 'pending' ORDER BY created_at ASC LIMIT ?"
        )
        .all(safeLimit) as Array<Record<string, unknown>>);
  return rows.map(mapPendingJoinRequest);
}

export function countAllPendingJoinRequests(): number {
  ensureGroupControlSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS cnt FROM pending_join_requests WHERE status = 'pending'")
    .get() as { cnt?: number } | undefined;
  return Number(row?.cnt || 0);
}

export function markJoinRequestDecided(
  id: number,
  status: "approved" | "declined"
): PendingJoinRequest | null {
  ensureGroupControlSchema();
  const db = getDb();
  const existing = getPendingJoinRequestById(id);
  if (!existing) return null;
  db.prepare(
    "UPDATE pending_join_requests SET status = ?, decided_at = ? WHERE id = ?"
  ).run(status, Date.now(), id);
  if (status === "approved") {
    incrementJoinRequestCounter(existing.chatId, "manual");
  } else {
    incrementJoinRequestCounter(existing.chatId, "declined");
  }
  return getPendingJoinRequestById(id);
}
