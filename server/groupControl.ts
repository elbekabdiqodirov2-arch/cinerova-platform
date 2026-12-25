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
  antiAdEnabled: boolean;
  antiSwearEnabled: boolean;
  nsfwFineInvites: number;
  updatedAt: number;
}

export interface GroupPenaltyRecord {
  groupChatId: string;
  userId: number;
  reason: string;
  requiredInvites: number;
  invitesAtPenalty: number;
  active: boolean;
  createdAt: number;
}

export type GroupViolationType = "nsfw" | "swear" | "ad" | null;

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
      anti_ad_enabled INTEGER NOT NULL DEFAULT 1,
      anti_swear_enabled INTEGER NOT NULL DEFAULT 1,
      nsfw_fine_invites INTEGER NOT NULL DEFAULT 5,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_penalties (
      group_chat_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      required_invites INTEGER NOT NULL DEFAULT 5,
      invites_at_penalty INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (group_chat_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_gp_active ON group_penalties(group_chat_id, active);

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
  // Safe idempotent column additions for pre-existing databases
  for (const sql of [
    "ALTER TABLE group_control_settings ADD COLUMN anti_ad_enabled INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE group_control_settings ADD COLUMN anti_swear_enabled INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE group_control_settings ADD COLUMN nsfw_fine_invites INTEGER NOT NULL DEFAULT 5",
  ]) {
    try {
      db.exec(sql);
    } catch {
      // Already exists
    }
  }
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
      antiAdEnabled: true,
      antiSwearEnabled: true,
      nsfwFineInvites: 5,
      updatedAt: 0,
    };
  }
  return {
    groupChatId: gid,
    minInvites: Math.max(0, Number(row.min_invites || 0)),
    requireBotStart: Number(row.require_bot_start ?? 1) === 1,
    warningTtlSec: Math.min(60, Math.max(5, Number(row.warning_ttl_sec || 10))),
    antiAdEnabled: Number(row.anti_ad_enabled ?? 1) === 1,
    antiSwearEnabled: Number(row.anti_swear_enabled ?? 1) === 1,
    nsfwFineInvites: Math.max(0, Math.min(50, Number(row.nsfw_fine_invites ?? 5))),
    updatedAt: Number(row.updated_at || 0),
  };
}

export function updateGroupControlSettings(
  groupChatId: string | number,
  patch: Partial<{
    minInvites: number;
    requireBotStart: boolean;
    warningTtlSec: number;
    antiAdEnabled: boolean;
    antiSwearEnabled: boolean;
    nsfwFineInvites: number;
  }>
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
  const antiAdEnabled =
    typeof patch.antiAdEnabled === "boolean" ? patch.antiAdEnabled : current.antiAdEnabled;
  const antiSwearEnabled =
    typeof patch.antiSwearEnabled === "boolean" ? patch.antiSwearEnabled : current.antiSwearEnabled;
  const nsfwFineInvites =
    typeof patch.nsfwFineInvites === "number"
      ? Math.max(0, Math.min(50, Math.floor(patch.nsfwFineInvites)))
      : current.nsfwFineInvites;
  const now = Date.now();
  db.prepare(`
    INSERT INTO group_control_settings (
      group_chat_id, min_invites, require_bot_start, warning_ttl_sec,
      anti_ad_enabled, anti_swear_enabled, nsfw_fine_invites, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(group_chat_id) DO UPDATE SET
      min_invites = excluded.min_invites,
      require_bot_start = excluded.require_bot_start,
      warning_ttl_sec = excluded.warning_ttl_sec,
      anti_ad_enabled = excluded.anti_ad_enabled,
      anti_swear_enabled = excluded.anti_swear_enabled,
      nsfw_fine_invites = excluded.nsfw_fine_invites,
      updated_at = excluded.updated_at
  `).run(
    String(groupChatId),
    minInvites,
    requireBotStart ? 1 : 0,
    warningTtlSec,
    antiAdEnabled ? 1 : 0,
    antiSwearEnabled ? 1 : 0,
    nsfwFineInvites,
    now
  );
  return getGroupControlSettings(groupChatId);
}

// ===== 18+ PENALTY (JARIMA: +5 ODAM QÖŞİŞ) =====

export function issueGroupPenalty(input: {
  groupChatId: string | number;
  userId: number;
  reason: string;
  requiredInvites?: number;
}): GroupPenaltyRecord {
  ensureGroupControlSchema();
  const db = getDb();
  const gid = String(input.groupChatId);
  const currentInvites = getGroupInviteCount(gid, input.userId);
  const reqInv = Math.max(1, Math.min(50, Math.floor(input.requiredInvites ?? 5)));
  const existing = getActiveGroupPenalty(gid, input.userId);
  const baseInvites = existing ? existing.invitesAtPenalty : currentInvites;
  const totalReq = existing ? Math.min(50, existing.requiredInvites + reqInv) : reqInv;
  const now = Date.now();
  db.prepare(`
    INSERT INTO group_penalties (group_chat_id, user_id, reason, required_invites, invites_at_penalty, active, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(group_chat_id, user_id) DO UPDATE SET
      reason = excluded.reason,
      required_invites = excluded.required_invites,
      invites_at_penalty = excluded.invites_at_penalty,
      active = 1,
      created_at = excluded.created_at
  `).run(gid, input.userId, input.reason.slice(0, 120), totalReq, baseInvites, now);
  return {
    groupChatId: gid,
    userId: input.userId,
    reason: input.reason.slice(0, 120),
    requiredInvites: totalReq,
    invitesAtPenalty: baseInvites,
    active: true,
    createdAt: now,
  };
}

export function getActiveGroupPenalty(
  groupChatId: string | number,
  userId: number
): GroupPenaltyRecord | null {
  ensureGroupControlSchema();
  const row = getDb()
    .prepare("SELECT * FROM group_penalties WHERE group_chat_id = ? AND user_id = ? AND active = 1")
    .get(String(groupChatId), userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    groupChatId: String(row.group_chat_id),
    userId: Number(row.user_id),
    reason: String(row.reason || "18+ / qoidabuzarlik"),
    requiredInvites: Number(row.required_invites || 5),
    invitesAtPenalty: Number(row.invites_at_penalty || 0),
    active: Number(row.active || 0) === 1,
    createdAt: Number(row.created_at || 0),
  };
}

export function evaluateGroupPenaltyStatus(
  groupChatId: string | number,
  userId: number
): {
  hasPenalty: boolean;
  reason: string;
  addedSincePenalty: number;
  requiredInvites: number;
  remainingInvites: number;
} {
  const penalty = getActiveGroupPenalty(groupChatId, userId);
  if (!penalty) {
    return {
      hasPenalty: false,
      reason: "",
      addedSincePenalty: 0,
      requiredInvites: 0,
      remainingInvites: 0,
    };
  }
  const currentInvites = getGroupInviteCount(groupChatId, userId);
  const added = Math.max(0, currentInvites - penalty.invitesAtPenalty);
  const remaining = Math.max(0, penalty.requiredInvites - added);
  return {
    hasPenalty: true,
    reason: penalty.reason,
    addedSincePenalty: added,
    requiredInvites: penalty.requiredInvites,
    remainingInvites: remaining,
  };
}

export function clearGroupPenalty(groupChatId: string | number, userId: number): boolean {
  ensureGroupControlSchema();
  const res = getDb()
    .prepare("UPDATE group_penalties SET active = 0 WHERE group_chat_id = ? AND user_id = ?")
    .run(String(groupChatId), userId);
  return Number(res.changes || 0) > 0;
}

// ===== ANTI-AD / ANTI-SWEAR / 18+ CLASSIFIER =====
const NSFW_PATTERNS: RegExp[] = [
  /\b(?:porno?|xxx|18\+|hentai|sex(?:y)?|seks|intim|eskort|escort|fahi[sş]a|jalab|qanj[iı]q|sik(?:ay|iş|ish|tim)?|am(?:ç|ch)ik|q[oö]toq|kotak|yeb(?:at|a|u)?|hu[iy]|pizd|bl[ya]t|eblan|pidor|gandon|shluha|шлюха|порно|секс|хуй|пизд|ебан|бляд|блят|пидор|гандон)\b/i,
  /(?:sikish|sikiş|qotoq|yotoqxona\s*18|ochiq\s*video\s*18|18\+\s*kanal|18\+\s*video|18\+\s*rasm)/i,
];

const SWEAR_PATTERNS: RegExp[] = [
  /\b(?:it\s*balasi|mol\s*farosat|axmoq|ahmoq|jinni|telba|la['‘’]?nati|haromi|xaromi|ablah|itvachcha|itvaçça|iflos|maraz|yaramas|kazzob|suka|сука|дебил|идиот|урод|тварь|мразь|дурак|лох)\b/i,
];

const AD_PATTERNS: RegExp[] = [
  /(?:https?:\/\/|t\.me\/|telegram\.me\/|tg:\/\/|@[a-zA-Z][a-zA-Z0-9_]{4,})/i,
  /(?:reklama|obuna\s+b[oö]ling|kanalga\s+kiring|guruhga\s+q[oö][sş]iling|pul\s+işlaş|pul\s+ishlash|stavka|kazino|1xbet|mostbet|kredit\s+beramiz|sotiladi|arzon\s+narxda|подпишись|заработок|казино|реклама)/i,
];

export function classifyGroupMessageViolation(
  text: string,
  opts: { antiAdEnabled: boolean; antiSwearEnabled: boolean; hasExternalForward?: boolean }
): GroupViolationType {
  const clean = String(text || "").trim();
  const normalized = clean
    .toLowerCase()
    .replace(/[ö]/g, "o")
    .replace(/[ğ]/g, "g")
    .replace(/[ş]/g, "sh")
    .replace(/[ç]/g, "ch");

  if (opts.antiSwearEnabled) {
    if (NSFW_PATTERNS.some((re) => re.test(clean) || re.test(normalized))) {
      return "nsfw";
    }
    if (SWEAR_PATTERNS.some((re) => re.test(clean) || re.test(normalized))) {
      return "swear";
    }
  }
  if (opts.antiAdEnabled) {
    if (opts.hasExternalForward) return "ad";
    if (AD_PATTERNS.some((re) => re.test(clean))) {
      return "ad";
    }
  }
  return null;
}

// ===== COMPLETE STEP-BY-STEP GUIDES (Group Setup + Zayafka) =====
export function buildJoinRequestGuideHtml(): string {
  return [
    "📨 <b>ZAYAFKA (Qöşiliş sörovlari) — İpidan ignasigaça qöllanma</b>",
    "",
    "<b>1. Zayafka nima?</b>",
    "Yopiq kanal yoki guruhga odamlar töğridan-töğri emas, balki <i>«Qöşiliş sörovi yuboriş»</i> tugmasi orqali kiradi. Bu kanalga obunaçi yiğib, bot orqali ularga xabar yuboriş va filtrlaş uçun eng samarali usul.",
    "",
    "<b>2. Telegram’da zayafka havolasini qanday yaratasiz?</b>",
    "• Kanal yoki guruh sozlamalariga kiring → <b>Taklif havolalari</b> (Invite Links).",
    "• <b>Yangi havola yaratiş</b> ni bosing.",
    "• <b>«Qöşiliş sörovlarini tasdiqlaş»</b> (Request Admin Approval) kalitini yoqing.",
    "• Havolani saqlang va reklama/tarmoqlarga tarqating.",
    "",
    "<b>3. Botni qanday ulaysiz?</b>",
    "• Botni öşa kanal yoki guruhga <b>Admin</b> qiling.",
    "• <b>«Foydalanuvçilarni qöşiş»</b> (Add Members / Invite Users) huquqini yoqing — bölmaganda bot zayafkani qabul qila olmaydi.",
    "",
    "<b>4. 3 xil rejimni boşqariuv paneldan tanlang:</b>",
    "• <b>🤖 Avto</b> — har bir yangi zayafka 1 soniyada avtomatik qabul qilinadi va bot a’zoga xush kelibsiz xabarini yuboradi.",
    "• <b>✋ Qölda</b> — har bir zayafka sizga botdan <code>✅ Qabul qiliş</code> / <code>❌ Rad etiş</code> tugmalari bilan keladi. Bir tugma bilan <i>«Hammasini qabul qiliş»</i> ham bor.",
    "• <b>⏸ Öçirilgan</b> — bot zayafkalarga tegmaydi.",
    "",
    "<b>5. Qayerdan boşqariladi?</b>",
    "Botdagi <b>🛡 Boşqaruv paneli → 👥 Guruh nazorati → 📨 Zayafkalar</b> bölimidan barcha kanal va guruhlarni alohida sozlaysiz.",
  ].join("\n");
}

export function buildGroupSetupGuideHtml(botHandle: string, groupTitle?: string): string {
  const safeBot = botHandle.replace(/^@/, "") || "CINEROVA_Bot";
  return [
    groupTitle
      ? `🛡 <b>«${groupTitle}» guruhini boşqariuv qöllanmasi</b>`
      : "🛡 <b>Guruhni bot bilan boşqariuv qöllanmasi</b>",
    "",
    "<i>Guruhlarda bot buyruqlari menyusi (<code>/</code>) yopiq — oddiy a’zolarga heç qanday buyruq körinmaydi.</i>",
    "",
    "<b>1. Guruh ↔ Kanal / Guruh (Majburiy obuna) ulaş:</b>",
    "• Botni majburiy qilinadigan <b>kanal</b> yoki <b>guruhga</b> ham <b>Admin</b> qiling.",
    "• Şu guruhda (yoki botdagi <b>🛡 Boşqaruv paneli → 👥 Guruh nazorati</b> da) quyidagilardan foydalaning:",
    "  — <code>/majburiy @kanal_yoki_guruh</code> — majburiy obuna qöşiş (kanal yoki boşqa guruh).",
    "  — <code>/majburiy_odam 3</code> — yozişdan oldin guruhga 3 ta odam qöşişni majburiy qiliş (<code>0</code> = öçiriş).",
    "  — <code>/majburiy_list</code> — amaldagi barcha qoidalarni köriş.",
    "  — <code>/majburiy_del @kanal</code> — qoidani öçiriş.",
    "• A’zo şurtni bajargandan söng <b>«✅ Tasdiqlaş»</b> tugmasini bosmasa, çeklov olib taşlanmaydi.",
    "• Ogohlantirişlar avvalo a’zoning <b>şaxsiy çati (DM)</b> ga boradi, boşqalarga xalaqit bermaydi.",
    "",
    "<b>2. Reklama, Sökiniş va 18+ Jarima nazorati (avtomatik yoqilgan):</b>",
    "• <b>Reklama nazorati</b> — begona havola, kanal/guruh reklamalari va forward xabarlarni darhol öçiradi.",
    "• <b>Sökiniş nazorati</b> — haqoratli sözlarni darhol öçiradi.",
    "• <b>18+ jarimasi</b> — 18+ yoki oğir uyatsiz söz işlatgan a’zoning xabari öçiriladi, özi mute qilinadi va guruhga <b>5 ta yangi odam qöşiş</b> jarimasi beriladi. <i>Bot vakolatli xodimlari va guruh adminlariga bu qoidalar umuman daxl qilmaydi!</i>",
    "• Yoqiş/öçiriş: botdagi <b>🛡 Boşqaruv paneli → 👥 Guruh nazorati</b> bölimida yoki guruhda <code>/reklama on|off</code>, <code>/sokinish on|off</code>, <code>/jarima 5</code>.",
    "",
    "<b>3. Zayafka (Qöşiliş sörovlari):</b>",
    `• Avtomatik yoki qölda qabul qiliş uçun @${safeBot} → <b>🛡 Boşqaruv paneli → 👥 Guruh nazorati → 📨 Zayafkalar</b> bölimini oçing.`,
    "• Qöllanmani guruhda qayta köriş (faqat adminlar uçun): <code>/qollanma</code>",
    "",
    buildJoinRequestGuideHtml(),
  ].join("\n");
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
