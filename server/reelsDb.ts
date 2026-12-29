import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getDb } from "./database.ts";

export const REELS_UPLOADS_DIR = path.join(process.cwd(), "data", "reels_uploads");
export const REELS_MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
export const REELS_STORY_TTL_MS = 24 * 60 * 60_000;

export interface ReelPostRecord {
  id: string;
  authorId: number;
  authorName: string;
  authorHandle: string;
  kind: "photo" | "video";
  mediaUrl: string;
  caption: string;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  followingAuthor: boolean;
  createdAt: number;
}

export interface ReelCommentRecord {
  id: string;
  postId: string;
  authorId: number;
  authorName: string;
  text: string;
  createdAt: number;
}

export interface ReelStoryRecord {
  id: string;
  authorId: number;
  authorName: string;
  authorHandle: string;
  kind: "photo" | "video" | "text";
  mediaUrl: string;
  caption: string;
  bgTone: string;
  createdAt: number;
  expiresAt: number;
}

let reelsSchemaReady = false;

export function ensureReelsSchema(): void {
  if (!fs.existsSync(REELS_UPLOADS_DIR)) {
    fs.mkdirSync(REELS_UPLOADS_DIR, { recursive: true });
  }
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS reels_posts (
      id TEXT PRIMARY KEY,
      author_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      author_handle TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'photo',
      media_filename TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reels_posts_created ON reels_posts(created_at DESC);

    CREATE TABLE IF NOT EXISTS reels_likes (
      post_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS reels_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      author_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reels_comments_post ON reels_comments(post_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS reels_follows (
      follower_id INTEGER NOT NULL,
      following_id INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS reels_stories (
      id TEXT PRIMARY KEY,
      author_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      author_handle TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'text',
      media_filename TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      bg_tone TEXT NOT NULL DEFAULT '#18181B',
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reels_stories_exp ON reels_stories(expires_at DESC);
  `);
  reelsSchemaReady = true;
}

const ALLOWED_MEDIA_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov"]);

export function isValidReelsFilename(name: string): boolean {
  if (!name || name.length > 100) return false;
  if (name.includes("..") || name.includes("/") || name.includes("\\")) return false;
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(name)) return false;
  return ALLOWED_MEDIA_EXTENSIONS.has(path.extname(name).toLowerCase());
}

export function saveReelsMediaBuffer(params: {
  buffer: Buffer;
  mimeType: string;
}): { filename: string; kind: "photo" | "video" } | { error: string } {
  if (!reelsSchemaReady) ensureReelsSchema();
  if (!params.buffer || params.buffer.length === 0) {
    return { error: "Fayl boş." };
  }
  if (params.buffer.length > REELS_MAX_UPLOAD_BYTES) {
    return { error: "Fayl hajmi 20 MB dan oşmasligi kerak." };
  }
  const mime = (params.mimeType || "").toLowerCase().split(";")[0].trim();
  const extMap: Record<string, { ext: string; kind: "photo" | "video" }> = {
    "image/jpeg": { ext: ".jpg", kind: "photo" },
    "image/jpg": { ext: ".jpg", kind: "photo" },
    "image/png": { ext: ".png", kind: "photo" },
    "image/webp": { ext: ".webp", kind: "photo" },
    "image/gif": { ext: ".gif", kind: "photo" },
    "video/mp4": { ext: ".mp4", kind: "video" },
    "video/webm": { ext: ".webm", kind: "video" },
    "video/quicktime": { ext: ".mov", kind: "video" },
  };
  const info = extMap[mime];
  if (!info) {
    return { error: "Faqat JPG, PNG, WebP, GIF rasm yoki MP4, WebM, MOV video qabul qilinadi." };
  }
  const filename = `${Date.now()}_${crypto.randomBytes(6).toString("hex")}${info.ext}`;
  const dest = path.join(REELS_UPLOADS_DIR, filename);
  fs.writeFileSync(dest, params.buffer);
  return { filename, kind: info.kind };
}

export function createReelPost(params: {
  authorId: number;
  authorName: string;
  authorHandle?: string;
  kind: "photo" | "video";
  mediaFilename: string;
  caption?: string;
  nowMs?: number;
}): ReelPostRecord {
  ensureReelsSchema();
  const db = getDb();
  const id = `rp_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  const now = params.nowMs ?? Date.now();
  const safeName = (params.authorName || "Foydalanuvçi").trim().slice(0, 60);
  const safeHandle = (params.authorHandle || "").replace(/^@/, "").trim().slice(0, 40);
  const safeCaption = (params.caption || "").trim().slice(0, 800);
  db.prepare(
    `INSERT INTO reels_posts (id, author_id, author_name, author_handle, kind, media_filename, caption, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, params.authorId, safeName, safeHandle, params.kind, params.mediaFilename, safeCaption, now);

  return {
    id,
    authorId: params.authorId,
    authorName: safeName,
    authorHandle: safeHandle,
    kind: params.kind,
    mediaUrl: `/api/reels/media/${encodeURIComponent(params.mediaFilename)}`,
    caption: safeCaption,
    likesCount: 0,
    commentsCount: 0,
    likedByMe: false,
    followingAuthor: false,
    createdAt: now,
  };
}

export function listReelPosts(params: {
  viewerId: number;
  tab?: "all" | "reels" | "following" | "mine";
  q?: string;
  limit?: number;
}): ReelPostRecord[] {
  ensureReelsSchema();
  const db = getDb();
  const limit = Math.max(1, Math.min(80, params.limit ?? 40));
  const viewerId = params.viewerId || 0;

  let where = "1=1";
  const args: Array<string | number> = [];

  if (params.tab === "reels") {
    where += " AND p.kind = 'video'";
  } else if (params.tab === "mine" && viewerId > 0) {
    where += " AND p.author_id = ?";
    args.push(viewerId);
  } else if (params.tab === "following" && viewerId > 0) {
    where += " AND p.author_id IN (SELECT following_id FROM reels_follows WHERE follower_id = ?)";
    args.push(viewerId);
  }

  const q = (params.q || "").trim().toLowerCase();
  if (q) {
    where += " AND (lower(p.caption) LIKE ? OR lower(p.author_name) LIKE ? OR lower(p.author_handle) LIKE ?)";
    const like = `%${q}%`;
    args.push(like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT
         p.*,
         (SELECT COUNT(*) FROM reels_likes l WHERE l.post_id = p.id) AS likes_count,
         (SELECT COUNT(*) FROM reels_comments c WHERE c.post_id = p.id) AS comments_count,
         EXISTS(SELECT 1 FROM reels_likes l2 WHERE l2.post_id = p.id AND l2.user_id = ?) AS liked_by_me,
         EXISTS(SELECT 1 FROM reels_follows f WHERE f.follower_id = ? AND f.following_id = p.author_id) AS following_author
       FROM reels_posts p
       WHERE ${where}
       ORDER BY p.created_at DESC
       LIMIT ?`
    )
    .all(viewerId, viewerId, ...args, limit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    authorId: Number(r.author_id),
    authorName: String(r.author_name),
    authorHandle: String(r.author_handle || ""),
    kind: r.kind === "video" ? "video" : "photo",
    mediaUrl: `/api/reels/media/${encodeURIComponent(String(r.media_filename))}`,
    caption: String(r.caption || ""),
    likesCount: Number(r.likes_count || 0),
    commentsCount: Number(r.comments_count || 0),
    likedByMe: Number(r.liked_by_me) === 1,
    followingAuthor: Number(r.following_author) === 1,
    createdAt: Number(r.created_at || 0),
  }));
}

export function toggleReelLike(postId: string, userId: number): { liked: boolean; likesCount: number } {
  ensureReelsSchema();
  const db = getDb();
  const exists = db
    .prepare("SELECT 1 FROM reels_likes WHERE post_id = ? AND user_id = ?")
    .get(postId, userId);
  if (exists) {
    db.prepare("DELETE FROM reels_likes WHERE post_id = ? AND user_id = ?").run(postId, userId);
  } else {
    db.prepare("INSERT OR IGNORE INTO reels_likes (post_id, user_id, created_at) VALUES (?, ?, ?)").run(
      postId,
      userId,
      Date.now()
    );
  }
  const row = db
    .prepare("SELECT COUNT(*) AS cnt FROM reels_likes WHERE post_id = ?")
    .get(postId) as { cnt: number };
  return { liked: !exists, likesCount: Number(row?.cnt || 0) };
}

export function listReelComments(postId: string): ReelCommentRecord[] {
  ensureReelsSchema();
  const rows = getDb()
    .prepare("SELECT * FROM reels_comments WHERE post_id = ? ORDER BY created_at ASC LIMIT 100")
    .all(postId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    postId: String(r.post_id),
    authorId: Number(r.author_id),
    authorName: String(r.author_name),
    text: String(r.text),
    createdAt: Number(r.created_at),
  }));
}

export function addReelComment(params: {
  postId: string;
  authorId: number;
  authorName: string;
  text: string;
}): ReelCommentRecord {
  ensureReelsSchema();
  const id = `rc_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const now = Date.now();
  const safeName = (params.authorName || "Foydalanuvçi").trim().slice(0, 60);
  const safeText = params.text.trim().slice(0, 500);
  getDb()
    .prepare(
      "INSERT INTO reels_comments (id, post_id, author_id, author_name, text, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(id, params.postId, params.authorId, safeName, safeText, now);
  return {
    id,
    postId: params.postId,
    authorId: params.authorId,
    authorName: safeName,
    text: safeText,
    createdAt: now,
  };
}

export function toggleReelFollow(followerId: number, followingId: number): { following: boolean } {
  ensureReelsSchema();
  if (!followerId || !followingId || followerId === followingId) {
    return { following: false };
  }
  const db = getDb();
  const exists = db
    .prepare("SELECT 1 FROM reels_follows WHERE follower_id = ? AND following_id = ?")
    .get(followerId, followingId);
  if (exists) {
    db.prepare("DELETE FROM reels_follows WHERE follower_id = ? AND following_id = ?").run(
      followerId,
      followingId
    );
    return { following: false };
  }
  db.prepare(
    "INSERT OR IGNORE INTO reels_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)"
  ).run(followerId, followingId, Date.now());
  return { following: true };
}

export function deleteReelPost(postId: string, requesterId: number, isStaff = false): boolean {
  ensureReelsSchema();
  const db = getDb();
  const row = db
    .prepare("SELECT author_id, media_filename FROM reels_posts WHERE id = ?")
    .get(postId) as { author_id: number; media_filename: string } | undefined;
  if (!row) return false;
  if (!isStaff && Number(row.author_id) !== requesterId) return false;
  db.prepare("DELETE FROM reels_likes WHERE post_id = ?").run(postId);
  db.prepare("DELETE FROM reels_comments WHERE post_id = ?").run(postId);
  db.prepare("DELETE FROM reels_posts WHERE id = ?").run(postId);
  if (row.media_filename && isValidReelsFilename(row.media_filename)) {
    const filePath = path.join(REELS_UPLOADS_DIR, row.media_filename);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore unlink error
    }
  }
  return true;
}

export function createReelStory(params: {
  authorId: number;
  authorName: string;
  authorHandle?: string;
  kind: "photo" | "video" | "text";
  mediaFilename?: string;
  caption: string;
  bgTone?: string;
  nowMs?: number;
}): ReelStoryRecord {
  ensureReelsSchema();
  const id = `rs_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const now = params.nowMs ?? Date.now();
  const expiresAt = now + REELS_STORY_TTL_MS;
  const safeName = (params.authorName || "Foydalanuvçi").trim().slice(0, 60);
  const safeHandle = (params.authorHandle || "").replace(/^@/, "").trim().slice(0, 40);
  const safeCaption = (params.caption || "").trim().slice(0, 280);
  const safeTone = /^#[0-9a-fA-F]{6}$/.test(params.bgTone || "") ? params.bgTone! : "#18181B";
  const filename = params.mediaFilename || "";
  getDb()
    .prepare(
      `INSERT INTO reels_stories (id, author_id, author_name, author_handle, kind, media_filename, caption, bg_tone, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, params.authorId, safeName, safeHandle, params.kind, filename, safeCaption, safeTone, now, expiresAt);
  return {
    id,
    authorId: params.authorId,
    authorName: safeName,
    authorHandle: safeHandle,
    kind: params.kind,
    mediaUrl: filename ? `/api/reels/media/${encodeURIComponent(filename)}` : "",
    caption: safeCaption,
    bgTone: safeTone,
    createdAt: now,
    expiresAt,
  };
}

export function listActiveReelStories(nowMs = Date.now()): ReelStoryRecord[] {
  ensureReelsSchema();
  const db = getDb();
  // Clean up expired stories lazily
  db.prepare("DELETE FROM reels_stories WHERE expires_at <= ?").run(nowMs);
  const rows = db
    .prepare("SELECT * FROM reels_stories WHERE expires_at > ? ORDER BY created_at DESC LIMIT 30")
    .all(nowMs) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    authorId: Number(r.author_id),
    authorName: String(r.author_name),
    authorHandle: String(r.author_handle || ""),
    kind: r.kind === "video" ? "video" : r.kind === "photo" ? "photo" : "text",
    mediaUrl: r.media_filename ? `/api/reels/media/${encodeURIComponent(String(r.media_filename))}` : "",
    caption: String(r.caption || ""),
    bgTone: String(r.bg_tone || "#18181B"),
    createdAt: Number(r.created_at),
    expiresAt: Number(r.expires_at),
  }));
}

export function getReelProfileStats(userId: number): {
  postsCount: number;
  followersCount: number;
  followingCount: number;
} {
  ensureReelsSchema();
  const db = getDb();
  const p = db.prepare("SELECT COUNT(*) AS cnt FROM reels_posts WHERE author_id = ?").get(userId) as { cnt: number };
  const f1 = db.prepare("SELECT COUNT(*) AS cnt FROM reels_follows WHERE following_id = ?").get(userId) as { cnt: number };
  const f2 = db.prepare("SELECT COUNT(*) AS cnt FROM reels_follows WHERE follower_id = ?").get(userId) as { cnt: number };
  return {
    postsCount: Number(p?.cnt || 0),
    followersCount: Number(f1?.cnt || 0),
    followingCount: Number(f2?.cnt || 0),
  };
}
