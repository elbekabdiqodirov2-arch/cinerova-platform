import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getDb } from "./database.ts";

export const CHAT_RETENTION_MS = 48 * 60 * 60 * 1000; // 48 hours
export const CHAT_UPLOAD_MAX_BYTES = 5 * 1024 * 1024; // 5 MB image limit for chat
export const MOVIE_UPLOAD_MAX_BYTES = Number.MAX_SAFE_INTEGER; // No artificial software cap (server disk/Telegram limits still apply)

export const UPLOADS_ROOT = path.resolve(process.cwd(), "data", "uploads");
export const CHAT_UPLOADS_DIR = path.join(UPLOADS_ROOT, "chat");
export const MOVIE_UPLOADS_DIR = path.join(UPLOADS_ROOT, "movies");

export function ensureArenaUploadDirs(): void {
  for (const dir of [UPLOADS_ROOT, CHAT_UPLOADS_DIR, MOVIE_UPLOADS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

let arenaSchemaReady = false;

export function ensureArenaSchema(): void {
  if (arenaSchemaReady) return;
  const db = getDb();
  ensureArenaUploadDirs();

  db.exec(`
    CREATE TABLE IF NOT EXISTS arena_chat_messages (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      sender_id INTEGER NOT NULL,
      sender_name TEXT NOT NULL,
      sender_username TEXT,
      msg_type TEXT NOT NULL DEFAULT 'text' CHECK(msg_type IN ('text', 'sticker', 'image', 'system')),
      text_content TEXT NOT NULL DEFAULT '',
      sticker_id TEXT,
      image_url TEXT,
      image_disk_name TEXT,
      reply_to_id TEXT,
      reply_preview TEXT,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_arena_chat_room_created
      ON arena_chat_messages(room_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_arena_chat_expires
      ON arena_chat_messages(expires_at);

    CREATE TABLE IF NOT EXISTS arena_games (
      id TEXT PRIMARY KEY,
      room_code TEXT NOT NULL UNIQUE,
      game_type TEXT NOT NULL CHECK(game_type IN ('chess', 'checkers')),
      mode TEXT NOT NULL DEFAULT 'friend' CHECK(mode IN ('friend', 'random', 'bot')),
      status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting', 'playing', 'finished')),
      white_id INTEGER,
      white_name TEXT,
      black_id INTEGER,
      black_name TEXT,
      turn TEXT NOT NULL DEFAULT 'w',
      state_json TEXT NOT NULL,
      moves_json TEXT NOT NULL DEFAULT '[]',
      winner_color TEXT,
      win_reason TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_arena_games_status
      ON arena_games(status, game_type, updated_at DESC);

    CREATE TABLE IF NOT EXISTS arena_player_stats (
      user_id INTEGER NOT NULL,
      game_type TEXT NOT NULL CHECK(game_type IN ('chess', 'checkers')),
      display_name TEXT NOT NULL DEFAULT 'Öyinçi',
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      rating INTEGER NOT NULL DEFAULT 1200,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY(user_id, game_type)
    );

    CREATE TABLE IF NOT EXISTS arena_invites (
      id TEXT PRIMARY KEY,
      sender_id INTEGER NOT NULL,
      target_id INTEGER NOT NULL,
      invite_type TEXT NOT NULL CHECK(invite_type IN ('public_chat', 'dm', 'chess', 'checkers')),
      room_code TEXT,
      delivered_via_bot INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_arena_invites_cooldown
      ON arena_invites(sender_id, target_id, created_at DESC);
  `);

  arenaSchemaReady = true;
}

export type ArenaChatMessageType = "text" | "sticker" | "image" | "system";

export interface ArenaChatMessage {
  id: string;
  roomId: string;
  senderId: number;
  senderName: string;
  senderUsername: string | null;
  msgType: ArenaChatMessageType;
  textContent: string;
  stickerId: string | null;
  imageUrl: string | null;
  replyToId: string | null;
  replyPreview: string | null;
  createdAt: number;
  expiresAt: number;
}

export function buildDmRoomId(userA: number, userB: number): string {
  const [low, high] = [Math.floor(userA), Math.floor(userB)].sort((a, b) => a - b);
  return `dm:${low}:${high}`;
}

export function isValidArenaRoomId(roomId: string): boolean {
  if (roomId === "public") return true;
  if (/^dm:\d+:\d+$/.test(roomId)) return true;
  if (/^game:[A-Za-z0-9_-]{4,40}$/.test(roomId)) return true;
  if (/^movie:[A-Za-z0-9_-]{1,24}$/.test(roomId)) return true;
  return false;
}

export function userCanAccessArenaRoom(roomId: string, userId: number): boolean {
  if (roomId === "public" || roomId.startsWith("game:") || roomId.startsWith("movie:")) return true;
  const match = roomId.match(/^dm:(\d+):(\d+)$/);
  if (!match) return false;
  const a = Number(match[1]);
  const b = Number(match[2]);
  return userId === a || userId === b;
}

export function cleanupExpiredArenaChat(nowMs: number = Date.now()): {
  deletedMessages: number;
  deletedFiles: number;
} {
  ensureArenaSchema();
  const db = getDb();
  const expiredFiles = db
    .prepare(
      `SELECT image_disk_name FROM arena_chat_messages WHERE expires_at <= ? AND image_disk_name IS NOT NULL`
    )
    .all(nowMs) as Array<{ image_disk_name: string | null }>;

  let deletedFiles = 0;
  for (const row of expiredFiles) {
    if (!row.image_disk_name) continue;
    const safeName = path.basename(row.image_disk_name);
    const fullPath = path.resolve(CHAT_UPLOADS_DIR, safeName);
    if (fullPath.startsWith(CHAT_UPLOADS_DIR + path.sep) && fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
        deletedFiles++;
      } catch {
        // Ignore cleanup unlink errors
      }
    }
  }

  const info = db
    .prepare(`DELETE FROM arena_chat_messages WHERE expires_at <= ?`)
    .run(nowMs);
  return {
    deletedMessages: Number(info.changes || 0),
    deletedFiles,
  };
}

function mapChatRow(row: Record<string, unknown>): ArenaChatMessage {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    senderId: Number(row.sender_id),
    senderName: String(row.sender_name || "A’zo"),
    senderUsername: row.sender_username ? String(row.sender_username) : null,
    msgType: (row.msg_type as ArenaChatMessageType) || "text",
    textContent: String(row.text_content || ""),
    stickerId: row.sticker_id ? String(row.sticker_id) : null,
    imageUrl: row.image_url ? String(row.image_url) : null,
    replyToId: row.reply_to_id ? String(row.reply_to_id) : null,
    replyPreview: row.reply_preview ? String(row.reply_preview) : null,
    createdAt: Number(row.created_at),
    expiresAt: Number(row.expires_at),
  };
}

export function insertArenaChatMessage(params: {
  id?: string;
  roomId: string;
  senderId: number;
  senderName: string;
  senderUsername?: string | null;
  msgType: ArenaChatMessageType;
  textContent?: string;
  stickerId?: string | null;
  imageUrl?: string | null;
  imageDiskName?: string | null;
  replyToId?: string | null;
  replyPreview?: string | null;
  createdAt?: number;
}): ArenaChatMessage {
  ensureArenaSchema();
  const db = getDb();
  const id = params.id || `msg_${crypto.randomBytes(8).toString("hex")}`;
  const createdAt = params.createdAt ?? Date.now();
  const expiresAt = createdAt + CHAT_RETENTION_MS;
  const textContent = (params.textContent || "").slice(0, 2000);
  const replyPreview = params.replyPreview ? params.replyPreview.slice(0, 120) : null;

  db.prepare(
    `INSERT OR IGNORE INTO arena_chat_messages (
      id, room_id, sender_id, sender_name, sender_username,
      msg_type, text_content, sticker_id, image_url, image_disk_name,
      reply_to_id, reply_preview, created_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.roomId,
    params.senderId,
    (params.senderName || "A’zo").slice(0, 80),
    params.senderUsername ? params.senderUsername.replace(/^@/, "").slice(0, 64) : null,
    params.msgType,
    textContent,
    params.stickerId || null,
    params.imageUrl || null,
    params.imageDiskName || null,
    params.replyToId || null,
    replyPreview,
    createdAt,
    expiresAt
  );

  const row = db
    .prepare(`SELECT * FROM arena_chat_messages WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return mapChatRow(row);
}

export function listArenaChatMessages(
  roomId: string,
  limit: number = 120,
  nowMs: number = Date.now()
): ArenaChatMessage[] {
  ensureArenaSchema();
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT * FROM (
        SELECT * FROM arena_chat_messages
        WHERE room_id = ? AND expires_at > ?
        ORDER BY created_at DESC
        LIMIT ?
      ) sub ORDER BY created_at ASC`
    )
    .all(roomId, nowMs, safeLimit) as Array<Record<string, unknown>>;
  return rows.map(mapChatRow);
}

export interface ArenaDmConversationSummary {
  roomId: string;
  peerId: number;
  peerName: string;
  peerUsername: string | null;
  lastText: string;
  lastAt: number;
}

export function listArenaDmConversations(
  userId: number,
  nowMs: number = Date.now()
): ArenaDmConversationSummary[] {
  ensureArenaSchema();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT room_id, sender_id, sender_name, sender_username, msg_type, text_content, created_at
       FROM arena_chat_messages
       WHERE room_id LIKE 'dm:%' AND expires_at > ?
       ORDER BY created_at DESC
       LIMIT 500`
    )
    .all(nowMs) as Array<Record<string, unknown>>;

  const seen = new Map<string, ArenaDmConversationSummary>();
  for (const r of rows) {
    const rid = String(r.room_id);
    if (seen.has(rid)) continue;
    const match = rid.match(/^dm:(\d+):(\d+)$/);
    if (!match) continue;
    const a = Number(match[1]);
    const b = Number(match[2]);
    if (a !== userId && b !== userId) continue;
    const peerId = a === userId ? b : a;
    const peerRow = db
      .prepare(`SELECT first_name, username FROM users WHERE id = ?`)
      .get(peerId) as { first_name?: string; username?: string | null } | undefined;
    const mtype = String(r.msg_type || "text");
    const lastText =
      mtype === "sticker"
        ? "Stiker"
        : mtype === "image"
          ? "Rasm"
          : String(r.text_content || "").slice(0, 80);
    seen.set(rid, {
      roomId: rid,
      peerId,
      peerName:
        peerRow?.first_name ||
        (Number(r.sender_id) === peerId ? String(r.sender_name) : `Foydalanuvçi ${peerId}`),
      peerUsername: peerRow?.username || null,
      lastText,
      lastAt: Number(r.created_at),
    });
  }
  return Array.from(seen.values()).sort((x, y) => y.lastAt - x.lastAt);
}

export interface ArenaMemberItem {
  id: number;
  name: string;
  username: string | null;
  lastActiveAt: number;
  joinedAt: number;
  online: boolean;
}

export function listArenaMembers(
  onlineUserIds: Set<number>,
  search?: string,
  limit: number = 150
): ArenaMemberItem[] {
  ensureArenaSchema();
  const db = getDb();
  const q = (search || "").trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(300, Math.floor(limit)));
  const rows = db
    .prepare(
      `SELECT id, first_name, username, joined_at, last_active_at
       FROM users
       WHERE is_blocked = 0
       ORDER BY last_active_at DESC
       LIMIT ?`
    )
    .all(safeLimit) as Array<{
    id: number;
    first_name: string;
    username: string | null;
    joined_at: number;
    last_active_at: number;
  }>;

  const list = rows
    .filter((r) => {
      if (!q) return true;
      return (
        String(r.first_name || "").toLowerCase().includes(q) ||
        String(r.username || "").toLowerCase().includes(q) ||
        String(r.id).includes(q)
      );
    })
    .map((r) => ({
      id: Number(r.id),
      name: String(r.first_name || `A’zo ${r.id}`),
      username: r.username ? String(r.username).replace(/^@/, "") : null,
      joinedAt: Number(r.joined_at || 0),
      lastActiveAt: Number(r.last_active_at || 0),
      online: onlineUserIds.has(Number(r.id)),
    }));

  // Sort online members first, then most recently active
  return list.sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    return b.lastActiveAt - a.lastActiveAt;
  });
}

export interface ArenaGameRecord {
  id: string;
  roomCode: string;
  gameType: "chess" | "checkers";
  mode: "friend" | "random" | "bot";
  status: "waiting" | "playing" | "finished";
  whiteId: number | null;
  whiteName: string | null;
  blackId: number | null;
  blackName: string | null;
  turn: "w" | "b";
  stateJson: string;
  moves: string[];
  winnerColor: "w" | "b" | "draw" | null;
  winReason: string | null;
  createdAt: number;
  updatedAt: number;
}

function mapGameRow(row: Record<string, unknown>): ArenaGameRecord {
  let moves: string[] = [];
  try {
    const parsed = JSON.parse(String(row.moves_json || "[]"));
    if (Array.isArray(parsed)) moves = parsed.map(String);
  } catch {
    moves = [];
  }
  return {
    id: String(row.id),
    roomCode: String(row.room_code),
    gameType: row.game_type === "checkers" ? "checkers" : "chess",
    mode:
      row.mode === "random" || row.mode === "bot" ? row.mode : "friend",
    status:
      row.status === "playing" || row.status === "finished"
        ? row.status
        : "waiting",
    whiteId: row.white_id === null || row.white_id === undefined ? null : Number(row.white_id),
    whiteName: row.white_name ? String(row.white_name) : null,
    blackId: row.black_id === null || row.black_id === undefined ? null : Number(row.black_id),
    blackName: row.black_name ? String(row.black_name) : null,
    turn: row.turn === "b" ? "b" : "w",
    stateJson: String(row.state_json),
    moves,
    winnerColor:
      row.winner_color === "w" || row.winner_color === "b" || row.winner_color === "draw"
        ? row.winner_color
        : null,
    winReason: row.win_reason ? String(row.win_reason) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function saveArenaGame(game: ArenaGameRecord): ArenaGameRecord {
  ensureArenaSchema();
  const db = getDb();
  db.prepare(
    `INSERT INTO arena_games (
      id, room_code, game_type, mode, status,
      white_id, white_name, black_id, black_name,
      turn, state_json, moves_json, winner_color, win_reason,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      status = excluded.status,
      white_id = excluded.white_id,
      white_name = excluded.white_name,
      black_id = excluded.black_id,
      black_name = excluded.black_name,
      turn = excluded.turn,
      state_json = excluded.state_json,
      moves_json = excluded.moves_json,
      winner_color = excluded.winner_color,
      win_reason = excluded.win_reason,
      updated_at = excluded.updated_at`
  ).run(
    game.id,
    game.roomCode.toUpperCase(),
    game.gameType,
    game.mode,
    game.status,
    game.whiteId,
    game.whiteName,
    game.blackId,
    game.blackName,
    game.turn,
    game.stateJson,
    JSON.stringify(game.moves),
    game.winnerColor,
    game.winReason,
    game.createdAt,
    game.updatedAt
  );
  return game;
}

export function getArenaGameByCode(roomCode: string): ArenaGameRecord | null {
  ensureArenaSchema();
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM arena_games WHERE room_code = ?`)
    .get(roomCode.trim().toUpperCase()) as Record<string, unknown> | undefined;
  return row ? mapGameRow(row) : null;
}

export function getArenaGameById(id: string): ArenaGameRecord | null {
  ensureArenaSchema();
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM arena_games WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapGameRow(row) : null;
}

export function listOpenArenaGames(gameType?: "chess" | "checkers"): ArenaGameRecord[] {
  ensureArenaSchema();
  const db = getDb();
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  const rows = gameType
    ? (db
        .prepare(
          `SELECT * FROM arena_games
           WHERE game_type = ? AND status IN ('waiting', 'playing') AND mode != 'bot' AND updated_at > ?
           ORDER BY status ASC, updated_at DESC
           LIMIT 30`
        )
        .all(gameType, cutoff) as Array<Record<string, unknown>>)
    : (db
        .prepare(
          `SELECT * FROM arena_games
           WHERE status IN ('waiting', 'playing') AND mode != 'bot' AND updated_at > ?
           ORDER BY status ASC, updated_at DESC
           LIMIT 40`
        )
        .all(cutoff) as Array<Record<string, unknown>>);
  return rows.map(mapGameRow);
}

export function recordArenaMatchResult(params: {
  gameType: "chess" | "checkers";
  whiteId: number | null;
  whiteName: string | null;
  blackId: number | null;
  blackName: string | null;
  winnerColor: "w" | "b" | "draw";
}): void {
  ensureArenaSchema();
  const db = getDb();
  const now = Date.now();
  const getStat = (uid: number, name: string) => {
    const existing = db
      .prepare(`SELECT * FROM arena_player_stats WHERE user_id = ? AND game_type = ?`)
      .get(uid, params.gameType) as
      | { wins: number; losses: number; draws: number; rating: number }
      | undefined;
    if (existing) return existing;
    db.prepare(
      `INSERT INTO arena_player_stats (user_id, game_type, display_name, wins, losses, draws, rating, updated_at)
       VALUES (?, ?, ?, 0, 0, 0, 1200, ?)`
    ).run(uid, params.gameType, name.slice(0, 60), now);
    return { wins: 0, losses: 0, draws: 0, rating: 1200 };
  };

  if (
    !params.whiteId ||
    !params.blackId ||
    params.whiteId <= 0 ||
    params.blackId <= 0
  ) {
    return;
  }

  const ws = getStat(params.whiteId, params.whiteName || "Oqlar");
  const bs = getStat(params.blackId, params.blackName || "Qoralar");

  const expectedW = 1 / (1 + Math.pow(10, (bs.rating - ws.rating) / 400));
  const scoreW =
    params.winnerColor === "w" ? 1 : params.winnerColor === "b" ? 0 : 0.5;
  const K = 24;
  const delta = Math.round(K * (scoreW - expectedW));

  db.prepare(
    `UPDATE arena_player_stats
     SET display_name = ?, wins = wins + ?, losses = losses + ?, draws = draws + ?, rating = ?, updated_at = ?
     WHERE user_id = ? AND game_type = ?`
  ).run(
    (params.whiteName || "Oqlar").slice(0, 60),
    params.winnerColor === "w" ? 1 : 0,
    params.winnerColor === "b" ? 1 : 0,
    params.winnerColor === "draw" ? 1 : 0,
    Math.max(400, ws.rating + delta),
    now,
    params.whiteId,
    params.gameType
  );

  db.prepare(
    `UPDATE arena_player_stats
     SET display_name = ?, wins = wins + ?, losses = losses + ?, draws = draws + ?, rating = ?, updated_at = ?
     WHERE user_id = ? AND game_type = ?`
  ).run(
    (params.blackName || "Qoralar").slice(0, 60),
    params.winnerColor === "b" ? 1 : 0,
    params.winnerColor === "w" ? 1 : 0,
    params.winnerColor === "draw" ? 1 : 0,
    Math.max(400, bs.rating - delta),
    now,
    params.blackId,
    params.gameType
  );
}

export function listArenaLeaderboard(gameType: "chess" | "checkers", limit: number = 15) {
  ensureArenaSchema();
  const db = getDb();
  return db
    .prepare(
      `SELECT user_id as userId, display_name as displayName, wins, losses, draws, rating
       FROM arena_player_stats
       WHERE game_type = ?
       ORDER BY rating DESC, wins DESC
       LIMIT ?`
    )
    .all(gameType, Math.max(1, Math.min(50, limit))) as Array<{
    userId: number;
    displayName: string;
    wins: number;
    losses: number;
    draws: number;
    rating: number;
  }>;
}

export function canSendArenaInvite(senderId: number, targetId: number): boolean {
  ensureArenaSchema();
  const db = getDb();
  const row = db
    .prepare(
      `SELECT created_at FROM arena_invites
       WHERE sender_id = ? AND target_id = ?
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(senderId, targetId) as { created_at?: number } | undefined;
  if (!row?.created_at) return true;
  return Date.now() - Number(row.created_at) >= 15_000; // 15s cooldown per sender→target
}

export function recordArenaInvite(params: {
  senderId: number;
  targetId: number;
  inviteType: "public_chat" | "dm" | "chess" | "checkers";
  roomCode?: string | null;
  deliveredViaBot: boolean;
}): void {
  ensureArenaSchema();
  const db = getDb();
  db.prepare(
    `INSERT INTO arena_invites (id, sender_id, target_id, invite_type, room_code, delivered_via_bot, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `inv_${crypto.randomBytes(6).toString("hex")}`,
    params.senderId,
    params.targetId,
    params.inviteType,
    params.roomCode || null,
    params.deliveredViaBot ? 1 : 0,
    Date.now()
  );
}
