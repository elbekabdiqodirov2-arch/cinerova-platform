import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import {
  ALL_ATMOSPHERE_SCENES,
  isValidAtmosphereSceneId,
  resolveDailyAtmosphere,
} from "./src/utils/atmosphere.ts";
import {
  ARENA_HOST_BOT_ID,
  ARENA_HOST_BOT_NAME,
  ARENA_HOST_BOT_USERNAME,
  buildDiscussionStarterMessage,
  ensureArenaQuizSchema,
  getQuizQuestionsForRound,
  gradeQuizSubmission,
  listArenaDiscussionMovies,
  listQuizLeaderboard,
  resolveMovieForDiscussionRoom,
} from "./server/arenaFeatures.ts";
import {
  addCampaign,
  addCategory,
  addImportChannel,
  addOrUpdateTeamMember,
  addSeriesEpisode,
  addSeriesSeason,
  analyzeSeriesGaps,
  batchAddEpisodes,
  buildAndSaveDailyReport,
  bulkImportMovies,
  clearAiSession,
  consumeHiddenSearchUse,
  createPayment,
  createPersonalBotRecord,
  createUserReport,
  deleteAdById,
  deleteCustomButton,
  deleteEpisodeById,
  deleteImportChannel,
  deleteMovieById,
  deletePersonalBotRecord,
  deleteSeriesSeason,
  extendPersonalBot,
  getActivePremiumForUser,
  getAllRunnablePersonalBots,
  getBotErrors,
  getBotSettings,
  getCanonicalBotHandle,
  getEpisodes,
  getFounderDirectives,
  getFounderEnvId,
  getHiddenCategories,
  getHiddenSearchUsage,
  getHiddenSectionMovies,
  getMovies,
  getLockedMovieIdsByFounder,
  getLockedSettingsKeysByFounder,
  getPersonalBotTokenById,
  getPublicAdminSupportHandle,
  getTeamMemberByTelegramId,
  getTeamMembers,
  getUserById,
  getUserReports,
  getUserSubscriptionTier,
  getVipPlans,
  grantPremium,
  hasStaffPermission,
  HIDDEN_SESSION_TIMEOUT_MS,
  isLockedByFounder,
  listBotAdminChannels,
  listGroupGates,
  recordFounderDirective,
  redactFounderMetadataForViewer,
  removeFounderDirective,
  removeTeamMemberById,
  renumberEpisode,
  reorganizeAndCleanCatalog,
  replaceAdminMember,
  replaceEpisodeVideo,
  replaceMovieVideo,
  resolveBotError,
  resolveModerationItem,
  resolveUserReport,
  revokePremium,
  rollbackConfigSnapshot,
  saveConfigSnapshot,
  setAiKillSwitch,
  getDb,
  setImportChannelApproval,
  setPersonalBotActive,
  setSozlashSessionActive,
  smartUpsertMovieOrPart,
  toggleGroupGate,
  toggleUserBlock,
  trackAdClick,
  transferOwnership,
  updateAiPermissions,
  updateMemberPermissions,
  updateMovieRequestStatus,
  updatePaymentStatus,
  updateRolePermissions,
  upsertAd,
  upsertCustomButton,
} from "./server/database.ts";
import {
  CHAT_RETENTION_MS,
  CHAT_UPLOADS_DIR,
  CHAT_UPLOAD_MAX_BYTES,
  CHAT_VOICE_MAX_BYTES,
  MOVIE_UPLOADS_DIR,
  MOVIE_UPLOAD_MAX_BYTES,
  canSendArenaInvite,
  ensureArenaSchema,
  ensureArenaUploadDirs,
  getArenaGameByCode,
  getArenaPlayerRating,
  insertArenaChatMessage,
  isValidArenaRoomId,
  listArenaChatMessages,
  listArenaDmConversations,
  listArenaLeaderboard,
  listArenaMembers,
  listOpenArenaGames,
  recordArenaInvite,
  userCanAccessArenaRoom,
} from "./server/arenaDb.ts";
import {
  attachArenaWebSocket,
  broadcastNewChatMessage,
  getOnlineArenaUserIds,
  serializeGameForClient,
} from "./server/arenaWs.ts";
import { PUBLIC_BOT_COMMANDS } from "./src/data/commandsRegistry.ts";
import {
  auditCatalogWithAi,
  buildLiveTashkentClockContext,
  diagnoseBotErrorWithAi,
  runUnifiedAiTurn,
  suggestMovieTitleAndMeta,
} from "./server/ai.ts";
import {
  readKinoStore,
  sanitizeStoreForViewer,
  syncClientMutableState,
} from "./server/store.ts";
import { toNewUzbek } from "./server/uzbek.ts";
import {
  verifyHiddenManageToken,
  verifyTelegramWebAppInitData,
} from "./server/hiddenAuth.ts";
import {
  fetchUzmoviCatalog,
  fetchUzmoviDetail,
  isAllowedUzmoviPageUrl,
  isAllowedUzmoviPosterUrl,
  isAllowedUzmoviStreamUrl,
  UZMOVI_REQUEST_HEADERS,
} from "./server/uzmovi.ts";
import {
  isSafePublicHttpUrl,
  performUnrestrictedSearch,
  SEARCH_REQUEST_HEADERS,
  type WebSearchTab,
} from "./server/webSearch.ts";
import {
  broadcastToTelegramUsers,
  getBotToken,
  getTelegramStatus,
  getHiddenSessionInfo,
  handleTelegramUpdate,
  initTelegramBotOnBoot,
  isPrivateDevPreviewUrl,
  notifyFounderCriticalAlert,
  notifyWebPaymentReviewers,
  removeTelegramWebhook,
  resolvePublicAppUrl,
  sendArenaInviteTelegramNotification,
  sendDailyReportToFounder,
  sendHiddenMovieToBotChat,
  sendPublicMovieToBotChat,
  setupTelegramWebhook,
  startAutoChannelImportScan,
  startPersonalBotWorker,
  startTelegramPolling,
  stopPersonalBotWorker,
  stopTelegramPolling,
  verifyTelegramBotToken,
  verifyWebhookSecret,
  type TelegramUpdate,
} from "./server/telegram.ts";
import {
  closeCloudDbPool,
  restoreDatabaseFromCloudIfConfigured,
  startCloudBackupSchedulers,
  syncSnapshotToCloud,
} from "./server/cloudBackup.ts";
import {
  getResolvedYouTubeStream,
  getYouTubeThumbnailBuffer,
  getYouTubeTrending,
  getYouTubeVideoDetails,
  isValidYouTubeId,
  searchYouTubeVideos,
} from "./server/youtube.ts";
import {
  getPublicCinemaMovieDetail,
  listPublicCinemaCatalog,
  searchGlobalMovies,
  submitMissingMovieFromApp,
} from "./server/cinemaHub.ts";
import {
  REELS_UPLOADS_DIR,
  addReelComment,
  createReelPost,
  createReelStory,
  deleteReelPost,
  ensureReelsSchema,
  getReelProfileStats,
  isValidReelsFilename,
  listActiveReelStories,
  listReelComments,
  listReelPosts,
  saveReelsMediaBuffer,
  toggleReelFollow,
  toggleReelLike,
} from "./server/reelsDb.ts";
import type {
  AdminPermissions,
  AiRolePermissionRule,
  BroadcastMessageType,
  PaymentStatus,
  TeamRole,
} from "./src/types/kino.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const requestedPort = Number(process.env.PORT) || 3000;
const nginxPort = Number(process.env.NGINX_PORT) || 0;
const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
const PORT =
  nginxPort && requestedPort === nginxPort ? defaultAppPort : requestedPort;
const MODEL_NAME = "gemini-4-hydrogen";
const ACTOR_TOKEN_SECRET =
  process.env.ENCRYPTION_KEY?.trim() ||
  process.env.WEBHOOK_SECRET?.trim() ||
  crypto.randomBytes(32).toString("hex");

interface ActorTokenPayload {
  id: string;
  telegramUserId: number;
  role: TeamRole;
  name: string;
  exp: number;
}

function createActorToken(member: {
  id: string;
  telegramUserId: number;
  role: TeamRole;
  name: string;
}): string {
  const payload: ActorTokenPayload = {
    id: member.id,
    telegramUserId: member.telegramUserId,
    role: member.role,
    name: member.name,
    exp: Date.now() + 7 * 86400_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", ACTOR_TOKEN_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyActorToken(token: string | undefined): ActorTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".", 2);
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", ACTOR_TOKEN_SECRET)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as ActorTokenPayload;
    if (!parsed || typeof parsed.telegramUserId !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface ResolvedHttpActor {
  userId: number;
  role: TeamRole;
  name: string;
  authenticated: boolean;
}

function resolveHttpActor(req: express.Request): ResolvedHttpActor {
  const rawToken = req.header("x-actor-token");
  const verified = verifyActorToken(rawToken);
  const founderId = getFounderEnvId();

  if (verified) {
    if (founderId && verified.telegramUserId === founderId) {
      const f = getTeamMemberByTelegramId(founderId);
      return {
        userId: founderId,
        role: "founder",
        name: f?.name || verified.name || "Tizim",
        authenticated: true,
      };
    }
    const liveMember = getTeamMemberByTelegramId(verified.telegramUserId);
    if (liveMember) {
      return {
        userId: liveMember.telegramUserId,
        role: liveMember.role,
        name: liveMember.name,
        authenticated: true,
      };
    }
  }

  // Unauthenticated / default dashboard actor NEVER elevates to Founder
  const defaultOwner = getTeamMembers().find((m) => m.role === "owner");
  return {
    userId: defaultOwner?.telegramUserId || 100000002,
    role: "owner",
    name: defaultOwner?.name || "Platforma Egasi",
    authenticated: false,
  };
}

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms = 10_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Request timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withRetry<T>(
  fn: (modelName: string) => Promise<T>,
  maxRetries = 1
): Promise<T> {
  let lastError: unknown;
  const models = [MODEL_NAME, "gemini-3.1-flash-lite"];
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const modelToUse = models[Math.min(attempt, models.length - 1)];
    try {
      return await withTimeout(fn(modelToUse), 10_000);
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : 0;
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      const retryable =
        status === 429 ||
        status === 503 ||
        status === 500 ||
        msg.includes("timeout") ||
        msg.includes("429") ||
        msg.includes("503");
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  throw lastError;
}

function formatErrorResponse(err: unknown): { status: number; message: string } {
  if (err instanceof Error && err.message === "GEMINI_API_KEY_MISSING") {
    return {
      status: 500,
      message:
        "Serverda GEMINI_API_KEY sozlanmagan. Settings > Secrets bo‘limidan API kalitni tekshiring.",
    };
  }
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: number }).status)
      : 500;
  const rawMessage = err instanceof Error ? err.message : String(err);

  if (status === 403 || status === 400 || rawMessage.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message: "API kalit yaroqsiz. Settings > Secrets bo‘limini tekshiring.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "So‘rovlar limiti vaqtincha to‘ldi. Biroz kutib qayta urining.",
    };
  }
  return {
    status: 500,
    message: "Server bilan ishlashda xatolik yuz berdi. Qayta urinib ko‘ring.",
  };
}

interface CatalogSummaryItem {
  code: string;
  title: string;
  genre: string;
  year: number;
  quality: string;
  accessTier: string;
  description: string;
}

async function startServer() {
  await restoreDatabaseFromCloudIfConfigured();
  const app = express();
  app.use(express.json({ limit: "6mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/atmosphere", (req, res) => {
    const rawDate = typeof req.query.date === "string" ? req.query.date.trim() : "";
    let dateMs = Date.now();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      const parsed = Date.parse(`${rawDate}T12:00:00Z`);
      if (Number.isFinite(parsed)) {
        dateMs = parsed;
      }
    }
    const rawScene = typeof req.query.scene === "string" ? req.query.scene.trim() : "";
    const sceneOverride = isValidAtmosphereSceneId(rawScene) ? rawScene : undefined;
    const atmosphere = resolveDailyAtmosphere(dateMs, sceneOverride);
    res.json({ ok: true, atmosphere, scenes: ALL_ATMOSPHERE_SCENES });
  });

  // In-bot YouTube proxy routes (allows browsing, thumbnails, and streaming even on blocked PCs)
  app.get("/api/youtube/trending", async (req, res) => {
    try {
      const category = typeof req.query.category === "string" ? req.query.category : "trending";
      const fresh = req.query.fresh === "1" || req.query.fresh === "true";
      const excludeRaw = typeof req.query.exclude === "string" ? req.query.exclude : "";
      const excludeIds = excludeRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 80);
      const items = await getYouTubeTrending(category, { fresh, excludeIds });
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.json({ ok: true, items });
    } catch {
      res.status(502).json({ error: "YouTube videolarini olib bölmadi." });
    }
  });

  app.get("/api/youtube/search", async (req, res) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const rawLimit = Number(req.query.limit || 32);
      const limit = Number.isFinite(rawLimit) ? Math.min(40, Math.max(1, Math.floor(rawLimit))) : 32;
      if (!q) {
        const items = await getYouTubeTrending("trending");
        res.json({ ok: true, items });
        return;
      }
      const items = await searchYouTubeVideos(q, limit);
      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, items });
    } catch {
      res.status(502).json({ error: "Qidirişda xatolik yuz berdi." });
    }
  });

  // ===== In-App Unrestricted Google Search Mini App (ZERO history persistence) =====
  app.get("/api/google/search", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 160) : "";
    const rawTab = typeof req.query.tab === "string" ? req.query.tab : "web";
    const tab: WebSearchTab =
      rawTab === "images" || rawTab === "videos" || rawTab === "news" ? rawTab : "web";
    const page = Math.max(1, Math.min(10, Math.floor(Number(req.query.page) || 1)));
    res.setHeader("Cache-Control", "no-store");
    try {
      const payload = await performUnrestrictedSearch({ q, tab, page });
      res.json({ ok: true, ...payload });
    } catch {
      res.status(502).json({ ok: false, error: "Qidiruvda xatolik yuz berdi." });
    }
  });

  app.get("/api/google/image", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!isSafePublicHttpUrl(rawUrl)) {
      res.status(400).end();
      return;
    }
    try {
      const upstream = await fetch(rawUrl, {
        headers: SEARCH_REQUEST_HEADERS,
        signal: AbortSignal.timeout(8_000),
      });
      if (!upstream.ok || (upstream.url && !isSafePublicHttpUrl(upstream.url))) {
        res.status(404).end();
        return;
      }
      const ctype = upstream.headers.get("content-type") || "image/jpeg";
      if (!ctype.startsWith("image/")) {
        res.status(403).end();
        return;
      }
      const len = Number(upstream.headers.get("content-length") || 0);
      if (len > 10 * 1024 * 1024) {
        res.status(413).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 10 * 1024 * 1024) {
        res.status(413).end();
        return;
      }
      res.setHeader("Content-Type", ctype);
      res.setHeader("Cache-Control", "no-store");
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  app.get("/api/google/download", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    const rawName = typeof req.query.name === "string" ? req.query.name.trim() : "yuklama";
    if (!isSafePublicHttpUrl(rawUrl)) {
      res.status(400).json({ error: "Noto‘g‘ri havola." });
      return;
    }
    const baseName =
      rawName
        .normalize("NFKD")
        .replace(/[^\w\s.-]/g, "")
        .trim()
        .replace(/\s+/g, "_")
        .slice(0, 64) || "yuklama";
    try {
      const upstream = await fetch(rawUrl, {
        headers: SEARCH_REQUEST_HEADERS,
        signal: AbortSignal.timeout(15_000),
      });
      if (!upstream.ok || (upstream.url && !isSafePublicHttpUrl(upstream.url))) {
        res.status(upstream.status || 502).json({ error: "Faylni yuklab bölmadi." });
        return;
      }
      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      const extFromMime = contentType.includes("jpeg")
        ? ".jpg"
        : contentType.includes("png")
          ? ".png"
          : contentType.includes("webp")
            ? ".webp"
            : contentType.includes("gif")
              ? ".gif"
              : contentType.includes("pdf")
                ? ".pdf"
                : contentType.includes("mpeg")
                  ? ".mp3"
                  : contentType.includes("mp4")
                    ? ".mp4"
                    : contentType.includes("html")
                      ? ".html"
                      : "";
      const finalFile = baseName.includes(".") ? baseName : `${baseName}${extFromMime}`;
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${finalFile}"`);
      res.setHeader("Cache-Control", "no-store");
      if (!upstream.body) {
        res.end();
        return;
      }
      let total = 0;
      const MAX_BYTES = 40 * 1024 * 1024;
      const reader = upstream.body.getReader();
      req.on("close", () => void reader.cancel().catch(() => undefined));
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_BYTES) {
            void reader.cancel().catch(() => undefined);
            break;
          }
          res.write(value);
        }
      }
      res.end();
    } catch {
      if (!res.headersSent) res.status(502).json({ error: "Yuklab olişda xatolik." });
      else res.end();
    }
  });

  app.get("/api/youtube/video/:id", async (req, res) => {
    const id = String(req.params.id || "").trim();
    if (!isValidYouTubeId(id)) {
      res.status(400).json({ error: "Noto‘g‘ri video ID." });
      return;
    }
    try {
      const video = await getYouTubeVideoDetails(id);
      if (!video) {
        res.status(404).json({ error: "Video topilmadi." });
        return;
      }
      res.json({ ok: true, video });
    } catch {
      res.status(502).json({ error: "Video malumotlarini olib bölmadi." });
    }
  });

  app.get("/api/youtube/thumb/:id", async (req, res) => {
    const id = String(req.params.id || "").trim();
    if (!isValidYouTubeId(id)) {
      res.status(400).end();
      return;
    }
    const thumb = await getYouTubeThumbnailBuffer(id);
    if (!thumb) {
      res.status(404).end();
      return;
    }
    res.setHeader("Content-Type", thumb.contentType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(thumb.buffer);
  });

  // ===== Netflix-style Public Kino Platform (strictly excludes /maxfiy) =====
  app.get("/api/cinema/catalog", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const category = typeof req.query.category === "string" ? req.query.category : "all";
    const genre = typeof req.query.genre === "string" ? req.query.genre : "all";
    const rawSort = typeof req.query.sort === "string" ? req.query.sort : "popular";
    const sort = rawSort === "newest" || rawSort === "rating" ? rawSort : "popular";
    const payload = listPublicCinemaCatalog({ q, category, genre, sort });
    res.json({ ok: true, ...payload });
  });

  app.get("/api/cinema/movie/:id", (req, res) => {
    const detail = getPublicCinemaMovieDetail(String(req.params.id || ""));
    if (!detail) {
      res.status(404).json({ error: "Film topilmadi." });
      return;
    }
    res.json({ ok: true, ...detail });
  });

  app.get("/api/cinema/global-search", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 120) : "";
    try {
      const result = await searchGlobalMovies(q);
      res.json({ ok: true, ...result });
    } catch {
      res.status(502).json({ error: "Jahon kinolari qidiruvida xatolik." });
    }
  });

  // ===== Live Uzmovi.me Catalog, Detail, Poster & HTTP Range Video Proxy =====
  app.get("/api/uzmovi/catalog", async (req, res) => {
    const rawCat = typeof req.query.category === "string" ? req.query.category : "all";
    const category =
      rawCat === "kino" || rawCat === "seriall" || rawCat === "multfilm" ? rawCat : "all";
    const page = Math.max(1, Math.min(20, Math.floor(Number(req.query.page) || 1)));
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "";
    try {
      const data = await fetchUzmoviCatalog({ category, page, q });
      res.json({ ok: true, ...data });
    } catch {
      res.status(502).json({ ok: false, items: [], error: "Uzmovi bilan bog‘lanib bölmadi." });
    }
  });

  app.get("/api/uzmovi/detail", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!isAllowedUzmoviPageUrl(rawUrl)) {
      res.status(400).json({ ok: false, error: "Noto‘g‘ri Uzmovi havolasi." });
      return;
    }
    try {
      const detail = await fetchUzmoviDetail(rawUrl);
      if (!detail) {
        res.status(404).json({ ok: false, error: "Film tafsilotlari topilmadi." });
        return;
      }
      res.json({ ok: true, detail });
    } catch {
      res.status(502).json({ ok: false, error: "Uzmovi sahifasini yuklab bölmadi." });
    }
  });

  app.get("/api/uzmovi/poster", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!isAllowedUzmoviPosterUrl(rawUrl)) {
      res.status(400).end();
      return;
    }
    try {
      const upstream = await fetch(rawUrl, {
        headers: UZMOVI_REQUEST_HEADERS,
        signal: AbortSignal.timeout(8_000),
      });
      if (!upstream.ok || (upstream.url && !isAllowedUzmoviPosterUrl(upstream.url))) {
        res.status(404).end();
        return;
      }
      const ctype = upstream.headers.get("content-type") || "image/jpeg";
      if (!ctype.startsWith("image/")) {
        res.status(403).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", ctype);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  app.get("/api/uzmovi/stream", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!isAllowedUzmoviStreamUrl(rawUrl)) {
      res.status(400).json({ error: "Ruxsat etilmagan video manzili." });
      return;
    }
    const abortCtrl = new AbortController();
    req.on("close", () => abortCtrl.abort());
    try {
      const headers: Record<string, string> = { ...UZMOVI_REQUEST_HEADERS };
      const range = req.header("range");
      if (range) headers.Range = range;
      const upstream = await fetch(rawUrl, {
        headers,
        signal: abortCtrl.signal,
      });
      if (
        (!upstream.ok && upstream.status !== 206) ||
        (upstream.url && !isAllowedUzmoviStreamUrl(upstream.url))
      ) {
        res.status(upstream.url && !isAllowedUzmoviStreamUrl(upstream.url) ? 403 : upstream.status || 502).end();
        return;
      }
      const isHls = /\.m3u8$/i.test(new URL(rawUrl).pathname);
      const rawType = upstream.headers.get("content-type") || "";
      const contentType = isHls
        ? "application/vnd.apple.mpegurl"
        : rawType.startsWith("video/")
          ? rawType
          : "video/mp4";
      res.status(upstream.status);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) res.setHeader("Content-Range", contentRange);
      const contentLength = upstream.headers.get("content-length");
      if (contentLength) res.setHeader("Content-Length", contentLength);
      res.setHeader("Cache-Control", "no-store");
      if (upstream.body) {
        Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
      } else {
        res.end();
      }
    } catch {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    }
  });

  app.get("/api/cinema/poster/:movieId", async (req, res) => {
    const movie = getMovies(true).find(
      (m) => !m.isHiddenSection && m.id === req.params.movieId
    );
    if (!movie) {
      res.status(404).end();
      return;
    }
    const defaultPosterName = `${movie.code || "poster"}.jpg`;
    if (movie.posterFileId) {
      const ok = await proxyTelegramMedia(req, res, {
        fileId: movie.posterFileId,
        fallbackType: "image/jpeg",
        defaultFilename: defaultPosterName,
        silentOnError: true,
      });
      if (ok || res.headersSent) return;
    }
    if (movie.posterUrl && /^https?:\/\//i.test(movie.posterUrl)) {
      const ok = await proxyTelegramMedia(req, res, {
        directUrl: movie.posterUrl,
        fallbackType: "image/jpeg",
        defaultFilename: defaultPosterName,
        silentOnError: true,
      });
      if (ok || res.headersSent) return;
    }
    sendHiddenPosterSvgFallback(res, movie.title, movie.code, movie.year, movie.quality);
  });

  app.post("/api/cinema/send-to-bot", async (req, res) => {
    const userId = Number(req.body?.userId || 0);
    const movieCode = typeof req.body?.movieCode === "string" ? req.body.movieCode.trim() : "";
    const episodeCode =
      typeof req.body?.episodeCode === "string" ? req.body.episodeCode.trim() : undefined;
    if (!userId || !Number.isFinite(userId) || !movieCode) {
      res.status(400).json({ error: "Telegram ID yoki film kodi yetiştirilmagan." });
      return;
    }
    const result = await sendPublicMovieToBotChat({ userId, movieCode, episodeCode });
    if (!result.ok) {
      res.status(400).json({ error: result.error || "Botga yuborişda xatolik." });
      return;
    }
    res.json({ ok: true, movieTitle: result.movieTitle });
  });

  app.post("/api/cinema/request-movie", (req, res) => {
    const userId = Number(req.body?.userId || 0) || 1;
    const userName = typeof req.body?.userName === "string" ? req.body.userName.trim() : "Foydalanuvçi";
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const year = Number(req.body?.year || 0) || undefined;
    if (!title || title.length < 2) {
      res.status(400).json({ error: "Film nomini kiriting." });
      return;
    }
    const record = submitMissingMovieFromApp({ userId, userName, title, year });
    res.json({ ok: true, request: record });
  });

  // ===== Instagram-style Lenta / Reels / Stories API =====
  ensureReelsSchema();

  app.get("/api/reels/feed", (req, res) => {
    const viewerId = Number(req.query.uid || 0) || 0;
    const rawTab = typeof req.query.tab === "string" ? req.query.tab : "all";
    const tab =
      rawTab === "reels" || rawTab === "following" || rawTab === "mine" ? rawTab : "all";
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const posts = listReelPosts({ viewerId, tab, q });
    const profileStats = viewerId > 0 ? getReelProfileStats(viewerId) : null;
    res.json({ ok: true, posts, profileStats });
  });

  app.get("/api/reels/stories", (_req, res) => {
    res.json({ ok: true, stories: listActiveReelStories() });
  });

  app.post("/api/reels/posts", express.json({ limit: "28mb" }), (req, res) => {
    const authorId = Number(req.body?.authorId || 0);
    const authorName = typeof req.body?.authorName === "string" ? req.body.authorName.trim() : "";
    const authorHandle = typeof req.body?.authorHandle === "string" ? req.body.authorHandle.trim() : "";
    const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
    const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "";
    const dataBase64 = typeof req.body?.dataBase64 === "string" ? req.body.dataBase64 : "";
    if (!authorId || !authorName || !dataBase64) {
      res.status(400).json({ error: "Muallif va media fayl talab qilinadi." });
      return;
    }
    const cleanB64 = dataBase64.includes(",") ? dataBase64.split(",").pop() || "" : dataBase64;
    const buffer = Buffer.from(cleanB64, "base64");
    const saved = saveReelsMediaBuffer({ buffer, mimeType });
    if ("error" in saved) {
      res.status(400).json({ error: saved.error });
      return;
    }
    const post = createReelPost({
      authorId,
      authorName,
      authorHandle,
      kind: saved.kind,
      mediaFilename: saved.filename,
      caption,
    });
    res.json({ ok: true, post });
  });

  app.post("/api/reels/stories", express.json({ limit: "28mb" }), (req, res) => {
    const authorId = Number(req.body?.authorId || 0);
    const authorName = typeof req.body?.authorName === "string" ? req.body.authorName.trim() : "";
    const authorHandle = typeof req.body?.authorHandle === "string" ? req.body.authorHandle.trim() : "";
    const caption = typeof req.body?.caption === "string" ? req.body.caption.trim() : "";
    const bgTone = typeof req.body?.bgTone === "string" ? req.body.bgTone.trim() : "#18181B";
    const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "";
    const dataBase64 = typeof req.body?.dataBase64 === "string" ? req.body.dataBase64 : "";
    if (!authorId || !authorName) {
      res.status(400).json({ error: "Muallif malumotlari talab qilinadi." });
      return;
    }
    let mediaFilename = "";
    let kind: "photo" | "video" | "text" = "text";
    if (dataBase64 && mimeType) {
      const cleanB64 = dataBase64.includes(",") ? dataBase64.split(",").pop() || "" : dataBase64;
      const saved = saveReelsMediaBuffer({ buffer: Buffer.from(cleanB64, "base64"), mimeType });
      if ("error" in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      mediaFilename = saved.filename;
      kind = saved.kind;
    } else if (!caption) {
      res.status(400).json({ error: "Stori matni yoki rasm/video kiriting." });
      return;
    }
    const story = createReelStory({
      authorId,
      authorName,
      authorHandle,
      kind,
      mediaFilename,
      caption,
      bgTone,
    });
    res.json({ ok: true, story });
  });

  app.post("/api/reels/posts/:id/like", (req, res) => {
    const userId = Number(req.body?.userId || 0);
    if (!userId) {
      res.status(400).json({ error: "Foydalanuvçi ID kerak." });
      return;
    }
    res.json({ ok: true, ...toggleReelLike(String(req.params.id || ""), userId) });
  });

  app.get("/api/reels/posts/:id/comments", (req, res) => {
    res.json({ ok: true, comments: listReelComments(String(req.params.id || "")) });
  });

  app.post("/api/reels/posts/:id/comments", (req, res) => {
    const authorId = Number(req.body?.authorId || 0);
    const authorName = typeof req.body?.authorName === "string" ? req.body.authorName.trim() : "Foydalanuvçi";
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!authorId || !text) {
      res.status(400).json({ error: "Izoh matnini kiriting." });
      return;
    }
    const comment = addReelComment({
      postId: String(req.params.id || ""),
      authorId,
      authorName,
      text,
    });
    res.json({ ok: true, comment });
  });

  app.post("/api/reels/follow", (req, res) => {
    const followerId = Number(req.body?.followerId || 0);
    const followingId = Number(req.body?.followingId || 0);
    res.json({ ok: true, ...toggleReelFollow(followerId, followingId) });
  });

  app.post("/api/reels/posts/:id/delete", (req, res) => {
    const requesterId = Number(req.body?.userId || 0);
    const isStaff = Boolean(
      requesterId &&
        (getTeamMemberByTelegramId(requesterId) ||
          (getFounderEnvId() && requesterId === getFounderEnvId()))
    );
    const ok = deleteReelPost(String(req.params.id || ""), requesterId, isStaff);
    if (!ok) {
      res.status(403).json({ error: "Postni öçirişga ruxsat yöq yoki topilmadi." });
      return;
    }
    res.json({ ok: true });
  });

  app.get("/api/reels/media/:filename", (req, res) => {
    const filename = String(req.params.filename || "");
    if (!isValidReelsFilename(filename)) {
      res.status(400).end();
      return;
    }
    const fullPath = path.resolve(REELS_UPLOADS_DIR, filename);
    if (!fullPath.startsWith(REELS_UPLOADS_DIR + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(fullPath);
  });

  app.get("/api/youtube/stream/:id", async (req, res) => {
    const id = String(req.params.id || "").trim();
    if (!isValidYouTubeId(id)) {
      res.status(400).json({ error: "Noto‘g‘ri video ID." });
      return;
    }
    const resolved = await getResolvedYouTubeStream(id);
    if (!resolved) {
      res.status(404).json({ error: "Direct stream unavailable", fallbackEmbed: true });
      return;
    }
    try {
      const headers: Record<string, string> = {
        "User-Agent": "com.google.android.youtube/19.44.38 (Linux; U; Android 14)",
      };
      if (typeof req.headers.range === "string") {
        headers.Range = req.headers.range;
      }
      const upstream = await fetch(resolved.url, {
        headers,
        signal: AbortSignal.timeout(25_000),
      });
      if (!upstream.ok && upstream.status !== 206) {
        res.status(502).end();
        return;
      }
      res.status(upstream.status);
      res.setHeader("Content-Type", upstream.headers.get("content-type") || resolved.mimeType);
      res.setHeader("Accept-Ranges", "bytes");
      if (req.query.download === "1") {
        const rawFn = typeof req.query.filename === "string" ? req.query.filename : `${id}.mp4`;
        const safeFn =
          rawFn
            .normalize("NFKD")
            .replace(/[^\w\s.-]/g, "")
            .trim()
            .replace(/\s+/g, "_")
            .slice(0, 72) || `${id}.mp4`;
        res.setHeader("Content-Disposition", `attachment; filename="${safeFn}"`);
      }
      const cl = upstream.headers.get("content-length");
      const cr = upstream.headers.get("content-range");
      if (cl) res.setHeader("Content-Length", cl);
      if (cr) res.setHeader("Content-Range", cr);
      if (!upstream.body) {
        res.end();
        return;
      }
      const reader = upstream.body.getReader();
      req.on("close", () => {
        void reader.cancel().catch(() => undefined);
      });
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && !res.writableEnded) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    }
  });

  app.post("/api/kino/auth/verify-actor", (req, res) => {
    const uid = Number(req.body?.telegramUserId);
    if (!Number.isInteger(uid) || uid <= 0) {
      res.status(400).json({ error: "To‘g‘ri raqamli Telegram ID kiriting." });
      return;
    }
    const founderId = getFounderEnvId();
    const member = getTeamMemberByTelegramId(uid);
    if (founderId && uid === founderId) {
      const fMember = member ?? {
        id: "team-founder-env",
        name: "Asoschi",
        telegramUserId: founderId,
        role: "founder" as TeamRole,
        permissions: {
          can_movies: true,
          can_import: true,
          can_broadcast: true,
          can_ads: true,
        },
        addedAt: Date.now(),
      };
      const actorToken = createActorToken(fMember);
      res.json({ ok: true, actorToken, member: fMember });
      return;
    }
    if (!member) {
      res.status(404).json({ error: "Ushbu Telegram ID jamoa tarkibida topilmadi." });
      return;
    }
    const actorToken = createActorToken(member);
    res.json({ ok: true, actorToken, member });
  });

  app.get("/api/kino/state", (req, res) => {
    const actor = resolveHttpActor(req);
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      categories: store.categories,
      movies: store.movies,
      seasons: store.seasons,
      episodes: store.episodes,
      channels: store.channels,
      importChannels: store.importChannels,
      vipPlans: store.vipPlans,
      premiumSubscribers: store.premiumSubscribers,
      payments: store.payments,
      ads: store.ads,
      teamMembers: store.teamMembers,
      rolePermissions: store.rolePermissions,
      botBlueprints: store.botBlueprints,
      customButtons: store.customButtons,
      botPages: store.botPages,
      botBehaviors: store.botBehaviors,
      campaigns: store.campaigns,
      botSettings: store.botSettings,
      lookupsToday: store.lookupsToday,
      userReports: store.userReports,
      botErrors: store.botErrors,
      moderationQueue: store.moderationQueue,
      aiActionLogs: store.aiActionLogs,
      aiPermissions: store.aiPermissions,
      aiKillSwitch: store.aiKillSwitch,
      configSnapshots: store.configSnapshots,
      dailyReports: store.dailyReports,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
      founderDirectives: store.founderDirectives,
      lockedMovieIds:
        actor.role === "founder" ? getLockedMovieIdsByFounder() : [],
      lockedSettingsKeys:
        actor.role === "founder" ? getLockedSettingsKeysByFounder() : [],
      viewerRole: actor.role,
    });
  });

  app.put("/api/kino/state", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const body = req.body ?? {};
      if (body.botSettings) {
        const prevSettings = getBotSettings();
        if (JSON.stringify(prevSettings) !== JSON.stringify(body.botSettings)) {
          saveConfigSnapshot(
            actor.role === "founder" ? "Tizim" : actor.name,
            "Sozlamalar o‘zgarishidan oldingi avtomatik nusxa"
          );
        }
      }
      syncClientMutableState(
        {
          movies: Array.isArray(body.movies) ? body.movies : undefined,
          channels: Array.isArray(body.channels) ? body.channels : undefined,
          vipPlans: Array.isArray(body.vipPlans) ? body.vipPlans : undefined,
          botSettings: body.botSettings ?? undefined,
          lookupsToday:
            typeof body.lookupsToday === "number" ? body.lookupsToday : undefined,
        },
        actor.role
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : "Ma’lumotlarni saqlashda xatolik.",
      });
    }
  });

  app.delete("/api/kino/movies/:id", (req, res) => {
    const actor = resolveHttpActor(req);
    if (actor.role !== "founder" && isLockedByFounder(`movie:${req.params.id}`)) {
      res.status(403).json({
        error:
          "🛡 Ushbu kontent tizimning himoyalangan direktivasi bilan qulflangan — o‘chirish mumkin emas.",
      });
      return;
    }
    deleteMovieById(req.params.id, actor.role === "founder" ? "Tizim" : actor.name);
    void notifyFounderCriticalAlert(
      "Katalogdan film o‘chirildi",
      `Film ID: ${req.params.id} (Admin panel orqali)`
    );
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      ok: true,
      movies: store.movies,
      seasons: store.seasons,
      episodes: store.episodes,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
    });
  });

  // Categories & Smart Title Check
  app.post("/api/kino/categories", (req, res) => {
    try {
      const { id, name, description, parentId, isHidden } = req.body ?? {};
      const created = addCategory({
        id: typeof id === "string" ? id : undefined,
        name: String(name || ""),
        description: typeof description === "string" ? description : undefined,
        parentId: typeof parentId === "string" ? parentId : undefined,
        isHidden: Boolean(isHidden),
      });
      const store = readKinoStore();
      res.json({
        ok: true,
        category: created,
        categories: store.categories,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Kategoriya qo‘shishda xatolik.",
      });
    }
  });

  app.post("/api/kino/movies/smart-check", async (req, res) => {
    try {
      const { title, year } = req.body ?? {};
      if (!title || typeof title !== "string") {
        res.status(400).json({ error: "Kino nomini kiriting." });
        return;
      }
      const analysis = await suggestMovieTitleAndMeta(
        title,
        typeof year === "number" || typeof year === "string" ? Number(year) || undefined : undefined
      );
      res.json({ ok: true, analysis });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Nomni tekshirishda xatolik.",
      });
    }
  });

  // Series gap analysis & episode replace / renumber / batch
  app.get("/api/kino/series/:id/gaps", (req, res) => {
    try {
      const season = req.query.season ? Number(req.query.season) : undefined;
      const report = analyzeSeriesGaps(req.params.id, season);
      res.json({ ok: true, report });
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : "Serial topilmadi.",
      });
    }
  });

  app.post("/api/kino/episodes/replace", (req, res) => {
    try {
      const ep = replaceEpisodeVideo(req.body ?? {});
      const store = readKinoStore();
      res.json({
        ok: true,
        episode: ep,
        episodes: store.episodes,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Qism videosini almashtirishda xatolik.",
      });
    }
  });

  app.post("/api/kino/episodes/:id/renumber", (req, res) => {
    try {
      const { season, episodeNumber, actorName } = req.body ?? {};
      const ep = renumberEpisode(
        req.params.id,
        Number(season) || 1,
        Number(episodeNumber) || 1,
        typeof actorName === "string" ? actorName : "Admin"
      );
      const store = readKinoStore();
      res.json({
        ok: true,
        episode: ep,
        seasons: store.seasons,
        episodes: store.episodes,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Qism raqamini o‘zgartirishda xatolik.",
      });
    }
  });

  app.post("/api/kino/episodes/batch", (req, res) => {
    try {
      const { movieId, defaultSeason, items, replaceExisting, actorName } =
        req.body ?? {};
      if (!movieId || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: "Serial ID va qismlar ro‘yxati kerak." });
        return;
      }
      const result = batchAddEpisodes({
        movieId: String(movieId),
        defaultSeason: Number(defaultSeason) || 1,
        items,
        replaceExisting: Boolean(replaceExisting),
        actorName: typeof actorName === "string" ? actorName : "Admin",
      });
      const store = readKinoStore();
      res.json({
        ok: true,
        result,
        seasons: store.seasons,
        episodes: store.episodes,
        activityLogs: store.activityLogs,
        platformStats: store.platformStats,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Ketma-ket qismlarni saqlashda xatolik.",
      });
    }
  });

  // Series seasons
  app.post("/api/kino/seasons", (req, res) => {
    try {
      const { seriesId, seasonNumber, title } = req.body ?? {};
      if (!seriesId) {
        res.status(400).json({ error: "Serial ID majburiy." });
        return;
      }
      const season = addSeriesSeason(
        String(seriesId),
        Number(seasonNumber) || 1,
        typeof title === "string" ? title : undefined
      );
      const store = readKinoStore();
      res.json({
        ok: true,
        season,
        seasons: store.seasons,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Fasl qo‘shishda xatolik.",
      });
    }
  });

  app.delete("/api/kino/seasons/:id", (req, res) => {
    deleteSeriesSeason(req.params.id);
    const store = readKinoStore();
    res.json({ ok: true, seasons: store.seasons, episodes: store.episodes });
  });

  // Series episodes
  app.post("/api/kino/episodes", (req, res) => {
    try {
      const {
        movieId,
        seasonId,
        season,
        episodeNumber,
        title,
        code,
        videoFileId,
        videoUrl,
        durationMin,
        accessTier,
        isPublished,
      } = req.body ?? {};
      if (!movieId || !title) {
        res.status(400).json({ error: "Serial va qism nomi majburiy." });
        return;
      }
      const ep = addSeriesEpisode({
        movieId: String(movieId),
        seasonId: typeof seasonId === "string" ? seasonId : undefined,
        season: Number(season) || 1,
        episodeNumber: Number(episodeNumber) || 1,
        title: String(title),
        code: typeof code === "string" && code.trim() ? code.trim() : undefined,
        videoFileId: typeof videoFileId === "string" ? videoFileId.trim() || undefined : undefined,
        videoUrl: typeof videoUrl === "string" ? videoUrl.trim() || undefined : undefined,
        durationMin: Number(durationMin) || 45,
        accessTier: accessTier === "vip" ? "vip" : "free",
        isPublished: isPublished !== false,
      });
      const store = readKinoStore();
      res.json({
        ok: true,
        episode: ep,
        seasons: store.seasons,
        episodes: store.episodes,
        platformStats: store.platformStats,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Qism qo‘shishda xatolik.",
      });
    }
  });

  app.delete("/api/kino/episodes/:id", (req, res) => {
    deleteEpisodeById(req.params.id);
    const store = readKinoStore();
    res.json({ ok: true, episodes: store.episodes, platformStats: store.platformStats });
  });

  // Bulk import up to 100 movie posts at once into chosen category
  app.post("/api/kino/bulk-import", (req, res) => {
    try {
      const { items, categoryId, channelId, actorName } = req.body ?? {};
      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: "Import uchun kamida bitta kino kiriting." });
        return;
      }
      const inserted = bulkImportMovies(
        items,
        typeof categoryId === "string" ? categoryId : "kino",
        typeof channelId === "string" ? channelId : undefined,
        typeof actorName === "string" ? actorName : "Admin"
      );
      const store = readKinoStore();
      res.json({
        ok: true,
        importedCount: inserted.length,
        movies: store.movies,
        importChannels: store.importChannels,
        activityLogs: store.activityLogs,
        platformStats: store.platformStats,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Import qilishda xatolik.",
      });
    }
  });

  app.post("/api/kino/import-channels", (req, res) => {
    const { name, username, chatId, defaultCategoryId } = req.body ?? {};
    if (!name || !username) {
      res.status(400).json({ error: "Kanal nomi va @username majburiy." });
      return;
    }
    const created = addImportChannel({
      name: String(name),
      username: String(username),
      chatId: typeof chatId === "string" ? chatId : undefined,
      defaultCategoryId: String(defaultCategoryId || "kino"),
    });
    res.json({ ok: true, channel: created, importChannels: readKinoStore().importChannels });
  });

  app.get("/api/kino/admin-channels", (_req, res) => {
    res.json({ ok: true, adminChannels: listBotAdminChannels() });
  });

  app.get("/api/kino/commands", (_req, res) => {
    res.json({ ok: true, commands: PUBLIC_BOT_COMMANDS });
  });

  app.get("/api/kino/groups", (_req, res) => {
    res.json({ ok: true, groups: listGroupGates() });
  });

  app.post("/api/kino/groups/:chatId/toggle", (req, res) => {
    const enabled =
      typeof req.body?.isEnabled === "boolean" ? req.body.isEnabled : undefined;
    const updated = toggleGroupGate(req.params.chatId, enabled);
    if (!updated) {
      res.status(404).json({ ok: false, error: "Guruh topilmadi." });
      return;
    }
    res.json({ ok: true, group: updated, groups: listGroupGates() });
  });

  app.post("/api/kino/movies/:id/replace-video", (req, res) => {
    const actor = resolveHttpActor(req);
    const updated = replaceMovieVideo({
      movieId: req.params.id,
      telegramFileId:
        typeof req.body?.telegramFileId === "string"
          ? req.body.telegramFileId
          : undefined,
      videoUrl:
        typeof req.body?.videoUrl === "string" ? req.body.videoUrl : undefined,
      fileName:
        typeof req.body?.fileName === "string" ? req.body.fileName : undefined,
      actorName: actor.role === "founder" ? "Tizim" : actor.name,
    });
    if (!updated) {
      res.status(404).json({ ok: false, error: "Film topilmadi." });
      return;
    }
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      ok: true,
      movie: updated,
      movies: store.movies,
      activityLogs: store.activityLogs,
    });
  });

  app.post("/api/kino/catalog/reorganize", (req, res) => {
    const actor = resolveHttpActor(req);
    const stats = reorganizeAndCleanCatalog();
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      ok: true,
      stats,
      movies: store.movies,
      seasons: store.seasons,
      episodes: store.episodes,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
    });
  });

  app.post("/api/kino/import-channels/:id/approve", (req, res) => {
    const status = req.body?.status === "rejected" ? "rejected" : "approved";
    const updated = setImportChannelApproval(req.params.id, status);
    if (!updated) {
      res.status(404).json({ ok: false, error: "Kanal topilmadi." });
      return;
    }
    if (status === "approved") {
      const token = getBotToken();
      const numericChatId = Number(updated.chatId || req.params.id);
      if (token && Number.isFinite(numericChatId) && numericChatId !== 0) {
        void startAutoChannelImportScan({
          token,
          channelChatId: numericChatId,
          channelTitle: updated.name,
          channelUsername: updated.username,
        }).catch(() => undefined);
      }
    }
    res.json({
      ok: true,
      channel: updated,
      importChannels: readKinoStore().importChannels,
      adminChannels: listBotAdminChannels(),
    });
  });

  app.delete("/api/kino/import-channels/:id", (req, res) => {
    deleteImportChannel(req.params.id);
    res.json({
      ok: true,
      importChannels: readKinoStore().importChannels,
      adminChannels: listBotAdminChannels(),
    });
  });

  // Scoped Hidden Section Web Catalog (/maxfiy) — neutral catalog metadata, episodes & q* codes
  app.get("/api/hidden/catalog", (req, res) => {
    const categoryId =
      typeof req.query.categoryId === "string" && req.query.categoryId.trim()
        ? req.query.categoryId.trim()
        : undefined;
    const rawUid = Number(req.query.uid || 0);
    const hasUid = Number.isFinite(rawUid) && rawUid > 0;
    const tier = hasUid ? getUserSubscriptionTier(rawUid) : "free";
    const isStaffViewer = hasUid
      ? Boolean(
          getTeamMemberByTelegramId(rawUid) ||
            hasStaffPermission(rawUid, "can_movies")
        )
      : false;
    const searchQuota = hasUid
      ? {
          ...getHiddenSearchUsage(rawUid, tier),
          tier,
          isStaff: isStaffViewer,
        }
      : null;

    const TWENTY_MB = 20 * 1024 * 1024;
    const sessionInfo = hasUid ? getHiddenSessionInfo(rawUid) : null;
    const categories = getHiddenCategories();
    const botUsername = getCanonicalBotHandle().replace(/^@/, "");
    const safeFileName = (raw: string, ext: string): string => {
      const cleaned = raw
        .normalize("NFKD")
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "_")
        .slice(0, 60);
      return `${cleaned || "cinerova_media"}.${ext}`;
    };
    const items = getHiddenSectionMovies(categoryId).map((m) => {
      const eps = getEpisodes(m.id, true)
        .sort((a, b) => a.season - b.season || a.episodeNumber - b.episodeNumber)
        .map((ep) => {
          const epIsLocal = Boolean(ep.videoUrl && ep.videoUrl.startsWith("/api/media/local/"));
          const epSize = typeof ep.fileSize === "number" && ep.fileSize > 0 ? ep.fileSize : null;
          const epOver20Mb = !epIsLocal && epSize !== null && epSize > TWENTY_MB;
          const epHasVideo = Boolean(ep.videoFileId || ep.videoUrl);
          const epFile = safeFileName(`${m.title}_S${ep.season}E${ep.episodeNumber}`, "mp4");
          return {
            id: ep.id,
            season: ep.season,
            episodeNumber: ep.episodeNumber,
            title: ep.title || `${ep.episodeNumber}-qism`,
            code: ep.code,
            durationMin: ep.durationMin || 0,
            fileSizeBytes: epSize,
            isOver20Mb: epOver20Mb,
            hasVideo: epHasVideo,
            videoStreamUrl: epHasVideo && !epOver20Mb ? `/api/hidden/stream/ep/${encodeURIComponent(ep.id)}` : null,
            videoDownloadUrl:
              epHasVideo && !epOver20Mb
                ? `/api/hidden/stream/ep/${encodeURIComponent(ep.id)}?download=1&filename=${encodeURIComponent(epFile)}`
                : null,
          };
        });
      const firstPlayableEp = eps.find((e) => e.hasVideo) || null;
      const isLocalMovie = Boolean(m.videoUrl && m.videoUrl.startsWith("/api/media/local/"));
      const movieSize = typeof m.fileSize === "number" && m.fileSize > 0 ? m.fileSize : null;
      const movieOver20Mb = !isLocalMovie && movieSize !== null && movieSize > TWENTY_MB;
      const hasDirectVideo = Boolean(m.telegramFileId || m.videoUrl);
      const hasVideo = hasDirectVideo || Boolean(firstPlayableEp);
      // Always serve via /api/hidden/poster/:id so items use bot proxy/fallback reliably with download support
      const posterFile = safeFileName(`${m.title}_${m.code}`, "jpg");
      const movieFile = safeFileName(`${m.title}_${m.code}`, "mp4");
      const posterUrl = `/api/hidden/poster/${encodeURIComponent(m.id)}`;
      const posterDownloadUrl = `/api/hidden/poster/${encodeURIComponent(m.id)}?download=1&filename=${encodeURIComponent(posterFile)}`;
      const videoStreamUrl = hasDirectVideo
        ? !movieOver20Mb
          ? `/api/hidden/stream/movie/${encodeURIComponent(m.id)}`
          : null
        : firstPlayableEp?.videoStreamUrl || null;
      const videoDownloadUrl = hasDirectVideo
        ? !movieOver20Mb
          ? `/api/hidden/stream/movie/${encodeURIComponent(m.id)}?download=1&filename=${encodeURIComponent(movieFile)}`
          : null
        : firstPlayableEp?.videoDownloadUrl || null;
      const effectiveSize = hasDirectVideo ? movieSize : firstPlayableEp?.fileSizeBytes ?? null;
      const effectiveOver20Mb = hasDirectVideo ? movieOver20Mb : Boolean(firstPlayableEp?.isOver20Mb);
      return {
        id: m.id,
        code: m.code,
        title: m.title,
        categoryId: m.categoryId,
        posterUrl,
        posterDownloadUrl,
        description: m.description || "",
        year: m.year,
        quality: m.quality,
        fileSizeBytes: effectiveSize,
        isOver20Mb: effectiveOver20Mb,
        hasVideo,
        videoStreamUrl,
        videoDownloadUrl,
        episodesCount: eps.length,
        episodes: eps,
        watchDirectUrl: botUsername ? `https://t.me/${botUsername}?start=hw_${encodeURIComponent(m.code)}` : null,
        telegramDeepLink: botUsername ? `https://t.me/${botUsername}?start=maxfiy` : null,
      };
    });
    const verifiedStaff = resolveHiddenStaffActor(req);
    const effectiveTimeoutMs =
      sessionInfo && sessionInfo.active
        ? sessionInfo.remainingMs
        : sessionInfo?.expired
          ? 0
          : HIDDEN_SESSION_TIMEOUT_MS;
    const effectiveExpiresAt =
      sessionInfo && sessionInfo.active && sessionInfo.expiresAt
        ? sessionInfo.expiresAt
        : sessionInfo?.expired
          ? sessionInfo.expiresAt
          : Date.now() + HIDDEN_SESSION_TIMEOUT_MS;
    res.json({
      ok: true,
      botUsername,
      isStaff: isStaffViewer || Boolean(verifiedStaff),
      canManage: Boolean(verifiedStaff),
      categories,
      items,
      sessionTimeoutMs: effectiveTimeoutMs,
      sessionExpiresAt: effectiveExpiresAt,
      sessionExpired: Boolean(sessionInfo?.expired),
      searchQuota,
    });
  });

  function resolveHiddenStaffActor(
    req: express.Request
  ): { userId: number; name: string; isFounder: boolean } | null {
    const founderId = getFounderEnvId();
    const isAuthorizedId = (uid: number): boolean => {
      if (!Number.isFinite(uid) || uid <= 0) return false;
      if (founderId && uid === founderId) return true;
      return Boolean(getTeamMemberByTelegramId(uid) || hasStaffPermission(uid, "can_movies"));
    };

    // 1. Standard verified dashboard actor token
    const actorTok = verifyActorToken(req.header("x-actor-token"));
    if (actorTok && isAuthorizedId(actorTok.telegramUserId)) {
      return {
        userId: actorTok.telegramUserId,
        name: actorTok.name || "Xodim",
        isFounder: Boolean(founderId && actorTok.telegramUserId === founderId),
      };
    }

    // 2. Short-lived signed token sent exclusively in verified staff DM link
    const hiddenTok = verifyHiddenManageToken(req.header("x-hidden-token"));
    if (hiddenTok && isAuthorizedId(hiddenTok.uid)) {
      return {
        userId: hiddenTok.uid,
        name: hiddenTok.name || "Xodim",
        isFounder: Boolean(founderId && hiddenTok.uid === founderId),
      };
    }

    // 3. Cryptographically verified Telegram WebApp initData (HMAC-SHA256)
    const rawInitData = req.header("x-tg-init-data");
    if (rawInitData) {
      const candidateTokens: string[] = [];
      const mainToken = getBotToken();
      if (mainToken) candidateTokens.push(mainToken);
      try {
        for (const pb of getAllRunnablePersonalBots()) {
          if (pb.token && !candidateTokens.includes(pb.token)) candidateTokens.push(pb.token);
        }
      } catch {
        // Ignore personal bot lookup errors
      }
      const tgUser = verifyTelegramWebAppInitData(rawInitData, candidateTokens);
      if (tgUser && isAuthorizedId(tgUser.id)) {
        return {
          userId: tgUser.id,
          name: tgUser.firstName || "Xodim",
          isFounder: Boolean(founderId && tgUser.id === founderId),
        };
      }
    }

    return null;
  }

  function resolveHiddenViewerUserId(req: express.Request): number {
    // 1. Verified actor / hidden staff tokens
    const actorTok = verifyActorToken(req.header("x-actor-token"));
    if (actorTok && actorTok.telegramUserId > 0) return actorTok.telegramUserId;
    const hiddenTok = verifyHiddenManageToken(req.header("x-hidden-token"));
    if (hiddenTok && hiddenTok.uid > 0) return hiddenTok.uid;

    // 2. Cryptographically verified Telegram WebApp initData (HMAC-SHA256)
    const rawInitData = req.header("x-tg-init-data");
    if (rawInitData) {
      const candidateTokens: string[] = [];
      const mainToken = getBotToken();
      if (mainToken) candidateTokens.push(mainToken);
      try {
        for (const pb of getAllRunnablePersonalBots()) {
          if (pb.token && !candidateTokens.includes(pb.token)) candidateTokens.push(pb.token);
        }
      } catch {
        // Ignore personal bot lookup errors
      }
      const tgUser = verifyTelegramWebAppInitData(rawInitData, candidateTokens);
      if (tgUser && tgUser.id > 0) return tgUser.id;
    }

    // 3. Fallback for external preview browser when user holds an active 25-min /maxfiy session
    const bodyUid = Number(req.body?.userId || 0);
    if (Number.isFinite(bodyUid) && bodyUid > 0) {
      const sess = getHiddenSessionInfo(bodyUid);
      if (sess.active) return bodyUid;
    }
    return 0;
  }

  app.post("/api/hidden/send-to-chat", async (req, res) => {
    const userId = resolveHiddenViewerUserId(req);
    if (!userId) {
      res.status(403).json({
        ok: false,
        reason: "session_required",
        error: "Maxfiy sessiya topilmadi yoki tugagan. Botda /maxfiy buyruğini qayta yuboring.",
      });
      return;
    }
    const sess = getHiddenSessionInfo(userId);
    if (sess.expired) {
      res.status(403).json({
        ok: false,
        reason: "session_expired",
        error: "25 daqiqalik maxfiy sessiya tugadi. Botda /maxfiy buyruğini qayta yuboring.",
      });
      return;
    }
    const movieId = typeof req.body?.movieId === "string" ? req.body.movieId.trim() : "";
    const episodeId =
      typeof req.body?.episodeId === "string" && req.body.episodeId.trim()
        ? req.body.episodeId.trim()
        : undefined;
    if (!movieId) {
      res.status(400).json({ ok: false, error: "Film identifikatori berilmagan." });
      return;
    }
    const result = await sendHiddenMovieToBotChat({ userId, movieId, episodeId });
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error || "Botga yuborişda xatolik." });
      return;
    }
    res.json({
      ok: true,
      movieTitle: result.movieTitle,
      sentMode: result.sentMode || "video",
    });
  });

  app.delete("/api/hidden/movies/:id", (req, res) => {
    const actor = resolveHiddenStaffActor(req);
    if (!actor) {
      res.status(403).json({
        ok: false,
        error: "Faqat tasdiqlangan xodimlar maxfiy kinoni öçira oladi.",
      });
      return;
    }
    const targetId = String(req.params.id || "").trim();
    const movie = getHiddenSectionMovies().find((m) => m.id === targetId);
    if (!movie) {
      res.status(404).json({ ok: false, error: "Maxfiy film topilmadi." });
      return;
    }
    if (!actor.isFounder && isLockedByFounder(`movie:${movie.id}`)) {
      res.status(403).json({
        ok: false,
        error: "Bu kontent tizim himoyasi bilan qulflangan — öçirib bölmaydi.",
      });
      return;
    }
    deleteMovieById(movie.id, actor.isFounder ? "Tizim" : actor.name);
    res.json({ ok: true, deletedIds: [movie.id] });
  });

  app.post("/api/hidden/movies/bulk-delete", (req, res) => {
    const actor = resolveHiddenStaffActor(req);
    if (!actor) {
      res.status(403).json({
        ok: false,
        error: "Faqat tasdiqlangan xodimlar maxfiy kinolarni öçira oladi.",
      });
      return;
    }
    const rawIds: unknown[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const cleanIds: string[] = Array.from(
      new Set<string>(
        rawIds
          .filter((v: unknown): v is string => typeof v === "string" && v.trim().length > 0)
          .map((v: string) => v.trim())
      )
    ).slice(0, 200);
    if (cleanIds.length === 0) {
      res.status(400).json({ ok: false, error: "Öçiriş uçun kamida bitta film tanlang." });
      return;
    }
    const hiddenById = new Map(getHiddenSectionMovies().map((m) => [m.id, m]));
    const deletedIds: string[] = [];
    const skippedLockedIds: string[] = [];
    for (const id of cleanIds) {
      const m = hiddenById.get(id);
      if (!m) continue;
      if (!actor.isFounder && isLockedByFounder(`movie:${m.id}`)) {
        skippedLockedIds.push(m.id);
        continue;
      }
      deleteMovieById(m.id, actor.isFounder ? "Tizim" : actor.name);
      deletedIds.push(m.id);
    }
    res.json({ ok: true, deletedIds, skippedLockedIds });
  });

  app.delete("/api/hidden/episodes/:id", (req, res) => {
    const actor = resolveHiddenStaffActor(req);
    if (!actor) {
      res.status(403).json({
        ok: false,
        error: "Faqat tasdiqlangan xodimlar qismni öçira oladi.",
      });
      return;
    }
    const epId = String(req.params.id || "").trim();
    const hiddenMovies = getHiddenSectionMovies();
    let ownerMovieId: string | null = null;
    for (const m of hiddenMovies) {
      const hit = getEpisodes(m.id, true).find((e) => e.id === epId);
      if (hit) {
        ownerMovieId = m.id;
        break;
      }
    }
    if (!ownerMovieId) {
      res.status(404).json({ ok: false, error: "Maxfiy qism topilmadi." });
      return;
    }
    if (!actor.isFounder && isLockedByFounder(`movie:${ownerMovieId}`)) {
      res.status(403).json({
        ok: false,
        error: "Bu kontent tizim himoyasi bilan qulflangan — öçirib bölmaydi.",
      });
      return;
    }
    deleteEpisodeById(epId);
    res.json({ ok: true, deletedEpisodeId: epId, movieId: ownerMovieId });
  });

  app.post("/api/hidden/search-quota", (req, res) => {
    const rawUid = Number(req.body?.userId || 0);
    if (!Number.isFinite(rawUid) || rawUid <= 0) {
      res.json({ ok: true, allowed: true, used: 0, limit: 5, remaining: 5, tier: "free" });
      return;
    }
    const tier = getUserSubscriptionTier(rawUid);
    const isStaffViewer = Boolean(
      getTeamMemberByTelegramId(rawUid) || hasStaffPermission(rawUid, "can_movies")
    );
    const quota = consumeHiddenSearchUse(rawUid, tier, isStaffViewer);
    res.json({ ok: true, ...quota, tier, isStaff: isStaffViewer });
  });

  // Helper: resolve Telegram file_id via Bot API without exposing bot token to client
  const tgFilePathCache = new Map<string, { url: string; expiresAt: number }>();
  async function resolveTelegramFileUrl(
    fileId: string,
    forceRefresh = false
  ): Promise<
    | { ok: true; url: string }
    | { ok: false; status: number; reason: "no_token" | "too_large" | "not_found"; message: string }
  > {
    if (!forceRefresh) {
      const cached = tgFilePathCache.get(fileId);
      if (cached && cached.expiresAt > Date.now()) {
        return { ok: true, url: cached.url };
      }
    } else {
      tgFilePathCache.delete(fileId);
    }
    const candidateTokens: string[] = [];
    const mainToken = getBotToken();
    if (mainToken) candidateTokens.push(mainToken);
    try {
      for (const pb of getAllRunnablePersonalBots()) {
        if (pb.token && !candidateTokens.includes(pb.token)) candidateTokens.push(pb.token);
      }
    } catch {
      // ignore if personal bots unavailable
    }
    if (candidateTokens.length === 0) {
      return { ok: false, status: 503, reason: "no_token", message: "Bot tokeni sozlanmagan." };
    }

    const tgApiBase = (process.env.TELEGRAM_BOT_API_BASE || "https://api.telegram.org").replace(/\/+$/, "");
    let sawTooLarge = false;
    for (const token of candidateTokens) {
      try {
        const tgResp = await fetch(
          `${tgApiBase}/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`
        );
        const tgJson = (await tgResp.json()) as {
          ok?: boolean;
          description?: string;
          result?: { file_path?: string };
        };
        if (tgJson.ok && tgJson.result?.file_path) {
          const fp = tgJson.result.file_path;
          const url = fp.startsWith("http") ? fp : `${tgApiBase}/file/bot${token}/${fp.replace(/^\/+/, "")}`;
          tgFilePathCache.set(fileId, { url, expiresAt: Date.now() + 45 * 60_000 });
          return { ok: true, url };
        }
        if ((tgJson.description || "").toLowerCase().includes("too big")) {
          sawTooLarge = true;
        }
      } catch {
        // try next token
      }
    }
    if (sawTooLarge) {
      return {
        ok: false,
        status: 413,
        reason: "too_large",
        message: "Telegram Bot API standart serveri 20 MB dan katta fayllarni yuklab olishga ruxsat bermaydi. 20 MB+ (2 GB gaça) videolar uçun TELEGRAM_BOT_API_BASE (Local Bot API) kerak yoki videoni Telegram bot içida tomoşa qiling.",
      };
    }
    return {
      ok: false,
      status: 404,
      reason: "not_found",
      message: "Telegram media fayli topilmadi.",
    };
  }

  function sanitizeDownloadFilename(raw: unknown, defaultName: string): string {
    const s = typeof raw === "string" ? raw : "";
    const cleaned = s
      .replace(/[/\\:*?"<>|\r\n]+/g, "_")
      .trim()
      .slice(0, 80);
    return cleaned || defaultName;
  }

  async function proxyTelegramMedia(
    req: express.Request,
    res: express.Response,
    opts: {
      fileId?: string;
      directUrl?: string;
      fallbackType: string;
      defaultFilename?: string;
      silentOnError?: boolean;
    }
  ): Promise<boolean> {
    let targetUrl: string | null = null;
    if (opts.fileId) {
      const resolved = await resolveTelegramFileUrl(opts.fileId);
      if (!resolved.ok) {
        if (opts.silentOnError) return false;
        const botUsername = getCanonicalBotHandle().replace(/^@/, "");
        res.status(resolved.status).json({
          ok: false,
          reason: resolved.reason,
          message: resolved.message,
          telegramUrl: botUsername ? `https://t.me/${botUsername}` : null,
        });
        return false;
      }
      targetUrl = resolved.url;
    } else if (opts.directUrl && /^https?:\/\//i.test(opts.directUrl)) {
      targetUrl = opts.directUrl;
    }

    if (!targetUrl) {
      if (opts.silentOnError) return false;
      res.status(404).json({ ok: false, reason: "not_found", message: "Media fayli biriktirilmagan." });
      return false;
    }

    const isDownload = req.query.download === "1" || req.query.download === "true";

    try {
      const headers: Record<string, string> = {};
      if (!isDownload && typeof req.headers.range === "string" && req.headers.range.trim()) {
        headers.Range = req.headers.range;
      }
      let upstream = await fetch(targetUrl, { headers });
      if (
        opts.fileId &&
        !upstream.ok &&
        (upstream.status === 404 || upstream.status === 403 || upstream.status === 410)
      ) {
        const refreshed = await resolveTelegramFileUrl(opts.fileId, true);
        if (refreshed.ok) {
          targetUrl = refreshed.url;
          upstream = await fetch(targetUrl, { headers });
        }
      }
      if (!upstream.ok && upstream.status !== 206) {
        if (opts.silentOnError) return false;
        res.status(upstream.status === 404 ? 404 : 502).json({
          ok: false,
          reason: "not_found",
          message: "Media oqimini yuklab bölmadi.",
        });
        return false;
      }
      res.status(upstream.status);
      const ct = upstream.headers.get("content-type");
      res.setHeader("Content-Type", ct && ct !== "application/octet-stream" ? ct : opts.fallbackType);
      const cl = upstream.headers.get("content-length");
      if (cl) res.setHeader("Content-Length", cl);
      const cr = upstream.headers.get("content-range");
      if (cr) res.setHeader("Content-Range", cr);
      const ar = upstream.headers.get("accept-ranges");
      res.setHeader("Accept-Ranges", ar || "bytes");
      res.setHeader("Cache-Control", "private, max-age=600");
      if (isDownload) {
        const fname = sanitizeDownloadFilename(
          req.query.filename,
          opts.defaultFilename || "cinerova_media"
        );
        res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
      }

      if (!upstream.body) {
        res.end();
        return true;
      }
      const reader = upstream.body.getReader();
      let clientClosed = false;
      res.on("close", () => {
        if (!res.writableEnded) {
          clientClosed = true;
          void reader.cancel().catch(() => undefined);
        }
      });
      while (!clientClosed) {
        const { done, value } = await reader.read();
        if (done || clientClosed) break;
        const okToContinue = res.write(Buffer.from(value));
        if (!okToContinue && !clientClosed && !res.writableEnded) {
          await new Promise<void>((resolve) => {
            res.once("drain", resolve);
            res.once("close", resolve);
          });
        }
      }
      if (!res.writableEnded) res.end();
      return true;
    } catch {
      if (opts.silentOnError && !res.headersSent) return false;
      if (!res.headersSent) {
        res.status(502).json({ ok: false, reason: "not_found", message: "Oqim uzildi." });
      } else if (!res.writableEnded) {
        res.end();
      }
      return false;
    }
  }

  function sendHiddenPosterSvgFallback(
    res: express.Response,
    title: string,
    code: string,
    year: number,
    quality: string
  ): void {
    const escSvg = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const safeTitle = escSvg(title.slice(0, 32));
    const safeCode = escSvg(code);
    const safeMeta = escSvg(`${year || ""} · ${quality || "HD"}`.trim());
    const hue = (code.split("").reduce((a, ch) => a + ch.charCodeAt(0) * 19, 210) % 360);
    const hue2 = (hue + 48) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="hsl(${hue},55%,18%)"/>
          <stop offset="55%" stop-color="hsl(${hue2},50%,14%)"/>
          <stop offset="100%" stop-color="#090d16"/>
        </linearGradient>
        <radialGradient id="r" cx="75%" cy="22%" r="55%">
          <stop offset="0%" stop-color="hsl(${hue},85%,55%)" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="transparent"/>
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#g)"/>
      <rect width="640" height="360" fill="url(#r)"/>
      <circle cx="320" cy="156" r="38" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
      <polygon points="310,138 340,156 310,174" fill="#ffffff" opacity="0.92"/>
      <text x="320" y="232" text-anchor="middle" fill="#f8fafc" font-family="system-ui,-apple-system,sans-serif" font-size="24" font-weight="700">${safeTitle}</text>
      <text x="320" y="264" text-anchor="middle" fill="#94a3b8" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="500">${safeMeta} · ${safeCode}</text>
    </svg>`;
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.status(200).send(svg);
  }

  app.get("/api/hidden/poster/:movieId", async (req, res) => {
    const movie = getHiddenSectionMovies().find((m) => m.id === req.params.movieId);
    if (!movie) {
      res.status(404).end();
      return;
    }
    const defaultPosterName = `${movie.code || "poster"}.jpg`;
    if (movie.posterFileId) {
      const ok = await proxyTelegramMedia(req, res, {
        fileId: movie.posterFileId,
        fallbackType: "image/jpeg",
        defaultFilename: defaultPosterName,
        silentOnError: true,
      });
      if (ok || res.headersSent) return;
    }
    if (movie.posterUrl && /^https?:\/\//i.test(movie.posterUrl)) {
      const ok = await proxyTelegramMedia(req, res, {
        directUrl: movie.posterUrl,
        fallbackType: "image/jpeg",
        defaultFilename: defaultPosterName,
        silentOnError: true,
      });
      if (ok || res.headersSent) return;
    }
    if (movie.posterUrl && movie.posterUrl.startsWith("/assets/")) {
      const publicRoot = path.resolve(process.cwd(), "public");
      const localPath = path.resolve(publicRoot, movie.posterUrl.replace(/^\/+/, ""));
      if (localPath.startsWith(publicRoot + path.sep) && fs.existsSync(localPath)) {
        if (req.query.download === "1" || req.query.download === "true") {
          res.setHeader(
            "Content-Disposition",
            `attachment; filename="${sanitizeDownloadFilename(req.query.filename, defaultPosterName)}"`
          );
        }
        res.sendFile(localPath);
        return;
      }
    }
    if (movie.posterUrl && movie.posterUrl.startsWith("/api/media/local/")) {
      const posterFile = path.basename(movie.posterUrl);
      const localPath = path.resolve(MOVIE_UPLOADS_DIR, posterFile);
      if (localPath.startsWith(MOVIE_UPLOADS_DIR + path.sep) && fs.existsSync(localPath)) {
        if (req.query.download === "1" || req.query.download === "true") {
          res.setHeader(
            "Content-Disposition",
            `attachment; filename="${sanitizeDownloadFilename(req.query.filename, defaultPosterName)}"`
          );
        }
        res.sendFile(localPath);
        return;
      }
    }
    if (req.query.download === "1" || req.query.download === "true") {
      res.setHeader("Content-Disposition", `attachment; filename="${sanitizeDownloadFilename(req.query.filename, `${movie.code || "poster"}.svg`)}"`);
    }
    sendHiddenPosterSvgFallback(res, movie.title, movie.code, movie.year, movie.quality);
  });

  app.get("/api/hidden/stream/movie/:movieId", async (req, res) => {
    const movie = getHiddenSectionMovies().find((m) => m.id === req.params.movieId);
    if (!movie) {
      res.status(404).json({ ok: false, reason: "not_found", message: "Kontent topilmadi." });
      return;
    }
    const isLocalMovie = Boolean(movie.videoUrl && movie.videoUrl.startsWith("/api/media/local/movies/"));
    if (isLocalMovie && movie.videoUrl) {
      const ok = streamLocalMediaFile(
        req,
        res,
        MOVIE_UPLOADS_DIR,
        path.basename(movie.videoUrl),
        "video/mp4",
        `${movie.code || "video"}.mp4`
      );
      if (ok) return;
    }
    if (!isLocalMovie && typeof movie.fileSize === "number" && movie.fileSize > 20 * 1024 * 1024) {
      res.status(413).json({
        ok: false,
        reason: "too_large_use_bot",
        message: "Video hajmi 20 MB dan katta. Uni töğridan-töğri botda oçiş tugmasi bilan yuboring.",
      });
      return;
    }
    await proxyTelegramMedia(req, res, {
      fileId: movie.telegramFileId,
      directUrl: movie.videoUrl,
      fallbackType: "video/mp4",
      defaultFilename: `${movie.code || "video"}.mp4`,
    });
  });

  app.get("/api/hidden/stream/ep/:episodeId", async (req, res) => {
    const hiddenMovies = getHiddenSectionMovies();
    for (const movie of hiddenMovies) {
      const ep = getEpisodes(movie.id, true).find((e) => e.id === req.params.episodeId);
      if (ep) {
        const isLocalEp = Boolean(ep.videoUrl && ep.videoUrl.startsWith("/api/media/local/"));
        if (!isLocalEp && typeof ep.fileSize === "number" && ep.fileSize > 20 * 1024 * 1024) {
          res.status(413).json({
            ok: false,
            reason: "too_large_use_bot",
            message: "Qism hajmi 20 MB dan katta. Uni töğridan-töğri botda oçiş tugmasi bilan yuboring.",
          });
          return;
        }
        await proxyTelegramMedia(req, res, {
          fileId: ep.videoFileId,
          directUrl: ep.videoUrl,
          fallbackType: "video/mp4",
          defaultFilename: `${movie.code || "video"}_S${ep.season}E${ep.episodeNumber}.mp4`,
        });
        return;
      }
    }
    res.status(404).json({ ok: false, reason: "not_found", message: "Qism topilmadi." });
  });

  // Helper: Range-capable local file streaming (for uploaded 20MB videos & 5MB chat images)
  function streamLocalMediaFile(
    req: express.Request,
    res: express.Response,
    baseDir: string,
    rawFilename: string,
    defaultMime: string,
    allowDownloadName?: string
  ): boolean {
    const safeName = path.basename(rawFilename);
    const fullPath = path.resolve(baseDir, safeName);
    if (!fullPath.startsWith(baseDir + path.sep) || !fs.existsSync(fullPath)) {
      return false;
    }
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) return false;
    const ext = path.extname(safeName).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".mov": "video/quicktime",
      ".m4v": "video/mp4",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".gif": "image/gif",
    };
    const contentType = mimeMap[ext] || defaultMime;
    const isDownload = req.query.download === "1" || req.query.download === "true";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "private, max-age=600");
    if (isDownload) {
      const dlName = sanitizeDownloadFilename(
        req.query.filename,
        allowDownloadName || safeName
      );
      res.setHeader("Content-Disposition", `attachment; filename="${dlName}"`);
    }

    const range = !isDownload ? req.headers.range : undefined;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1;
        if (start >= 0 && start <= end && start < stat.size) {
          res.status(206);
          res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
          res.setHeader("Content-Length", end - start + 1);
          const stream = fs.createReadStream(fullPath, { start, end });
          res.on("close", () => stream.destroy());
          stream.pipe(res);
          return true;
        }
      }
    }

    res.status(200);
    res.setHeader("Content-Length", stat.size);
    const stream = fs.createReadStream(fullPath);
    res.on("close", () => stream.destroy());
    stream.pipe(res);
    return true;
  }

  app.get("/api/media/local/:kind/:filename", (req, res) => {
    const kind = req.params.kind;
    if (kind === "movies") {
      const ok = streamLocalMediaFile(
        req,
        res,
        MOVIE_UPLOADS_DIR,
        req.params.filename,
        "video/mp4"
      );
      if (!ok) res.status(404).end();
      return;
    }
    if (kind === "chat") {
      const ext = path.extname(req.params.filename).toLowerCase();
      const mimeMap: Record<string, string> = {
        ".png": "image/png",
        ".webp": "image/webp",
        ".gif": "image/gif",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webm": "audio/webm",
        ".ogg": "audio/ogg",
        ".opus": "audio/ogg",
        ".mp3": "audio/mpeg",
        ".m4a": "audio/mp4",
        ".mp4": "audio/mp4",
        ".wav": "audio/wav",
      };
      const ok = streamLocalMediaFile(
        req,
        res,
        CHAT_UPLOADS_DIR,
        req.params.filename,
        mimeMap[ext] || "application/octet-stream"
      );
      if (!ok) res.status(404).end();
      return;
    }
    res.status(404).end();
  });

  // Movies are added strictly via Telegram bot; web upload routes are intentionally disabled.
  app.post("/api/hidden/upload-video", (_req, res) => {
    res.status(403).json({
      ok: false,
      error: "Kino yuklaş platformadan olib taşlangan. Kontentlar faqat Telegram bot orqali qo‘şiladi.",
    });
  });

  app.post("/api/hidden/upload-poster", (_req, res) => {
    res.status(403).json({
      ok: false,
      error: "Kino yuklaş platformadan olib taşlangan. Kontentlar faqat Telegram bot orqali qo‘şiladi.",
    });
  });

  app.post("/api/hidden/create-item", (_req, res) => {
    res.status(403).json({
      ok: false,
      error: "Kino yuklaş platformadan olib taşlangan. Kontentlar faqat Telegram bot orqali qo‘şiladi.",
    });
  });



  // ===== Arena (Online Chess, Checkers, 48h Public/DM Chat, Members & Invites) =====
  app.get("/api/arena/access", (req, res) => {
    const rawUid = Number(req.query.uid || 0);
    const hasUid = Number.isFinite(rawUid) && rawUid > 0;
    const isStaffViewer = hasUid
      ? Boolean(
          getTeamMemberByTelegramId(rawUid) ||
            hasStaffPermission(rawUid, "can_movies") ||
            (getFounderEnvId() && rawUid === getFounderEnvId())
        )
      : false;
    res.json({ ok: true, isStaff: isStaffViewer });
  });

  app.get("/api/arena/quiz", (req, res) => {
    ensureArenaQuizSchema();
    const round = Number(req.query.round || 0);
    const payload = getQuizQuestionsForRound(Number.isFinite(round) ? round : 0);
    res.json({ ok: true, ...payload });
  });

  app.post("/api/arena/quiz/submit", (req, res) => {
    ensureArenaQuizSchema();
    const userId = Number(req.body?.userId || 0);
    const displayName =
      typeof req.body?.displayName === "string"
        ? req.body.displayName.trim().slice(0, 60)
        : "A’zo";
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const safeAnswers = answers
      .slice(0, 10)
      .map((a: Record<string, unknown>) => ({
        questionId: String(a?.questionId || ""),
        selectedIndex: Number(a?.selectedIndex ?? -1),
      }));
    const graded = gradeQuizSubmission({ userId, displayName, answers: safeAnswers });
    res.json({ ok: true, ...graded, leaders: listQuizLeaderboard(15) });
  });

  app.get("/api/arena/quiz/leaderboard", (_req, res) => {
    ensureArenaQuizSchema();
    res.json({ ok: true, leaders: listQuizLeaderboard(20) });
  });

  app.get("/api/arena/discussions", (_req, res) => {
    res.json({ ok: true, movies: listArenaDiscussionMovies(40) });
  });

  app.get("/api/arena/chat/messages", (req, res) => {
    ensureArenaSchema();
    const roomId = typeof req.query.roomId === "string" ? req.query.roomId : "public";
    const uid = Number(req.query.uid || 0);
    if (!isValidArenaRoomId(roomId)) {
      res.status(400).json({ ok: false, error: "Noto‘ğri xona ID." });
      return;
    }
    if (roomId.startsWith("dm:") && !userCanAccessArenaRoom(roomId, uid)) {
      res.status(403).json({ ok: false, error: "Bu şaxsiy çatga kiriş ruxsati yöq." });
      return;
    }
    let messages = listArenaChatMessages(roomId, 150);
    // Automatically welcome members into a film discussion room with a CINEROVA Bot question
    if (roomId.startsWith("movie:") && messages.length === 0) {
      const mv = resolveMovieForDiscussionRoom(roomId);
      if (mv) {
        const starter = insertArenaChatMessage({
          roomId,
          senderId: ARENA_HOST_BOT_ID,
          senderName: ARENA_HOST_BOT_NAME,
          senderUsername: ARENA_HOST_BOT_USERNAME,
          msgType: "text",
          textContent: buildDiscussionStarterMessage(mv.title, mv.year),
        });
        broadcastNewChatMessage(starter);
        messages = [starter];
      }
    }
    res.json({ ok: true, roomId, retentionMs: CHAT_RETENTION_MS, messages });
  });

  app.get("/api/arena/chat/conversations", (req, res) => {
    ensureArenaSchema();
    const uid = Number(req.query.uid || 0);
    if (!Number.isInteger(uid) || uid <= 0) {
      res.json({ ok: true, conversations: [] });
      return;
    }
    res.json({ ok: true, conversations: listArenaDmConversations(uid) });
  });

  app.post(
    "/api/arena/chat/upload-image",
    express.raw({ type: ["image/*"], limit: "6mb" }),
    (req, res) => {
      ensureArenaSchema();
      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ ok: false, error: "Rasm fayli bo‘sh." });
        return;
      }
      if (body.length > CHAT_UPLOAD_MAX_BYTES) {
        res.status(413).json({ ok: false, error: "Rasm hajmi 5 MB dan oshmasligi kerak." });
        return;
      }
      const roomId = String(req.headers["x-room-id"] || "public");
      const senderId = Number(req.headers["x-user-id"] || 0);
      const senderName = decodeURIComponent(String(req.headers["x-user-name"] || "A’zo")).slice(0, 60);
      const senderUsername = req.headers["x-user-username"]
        ? decodeURIComponent(String(req.headers["x-user-username"]))
        : null;
      const caption = req.headers["x-caption"]
        ? decodeURIComponent(String(req.headers["x-caption"])).slice(0, 500)
        : "";

      if (!Number.isInteger(senderId) || senderId <= 0) {
        res.status(400).json({ ok: false, error: "Foydalanuvçi ID kerak." });
        return;
      }
      if (!isValidArenaRoomId(roomId) || !userCanAccessArenaRoom(roomId, senderId)) {
        res.status(403).json({ ok: false, error: "Bu çatga rasm yuborib bölmaydi." });
        return;
      }
      const ct = String(req.headers["content-type"] || "image/jpeg").toLowerCase();
      const ext = ct.includes("png") ? ".png" : ct.includes("webp") ? ".webp" : ct.includes("gif") ? ".gif" : ".jpg";
      const diskName = `chat_${Date.now()}_${crypto.randomBytes(5).toString("hex")}${ext}`;
      fs.writeFileSync(path.join(CHAT_UPLOADS_DIR, diskName), body);

      const saved = insertArenaChatMessage({
        roomId,
        senderId,
        senderName,
        senderUsername,
        msgType: "image",
        textContent: caption,
        imageUrl: `/api/media/local/chat/${diskName}`,
        imageDiskName: diskName,
      });
      broadcastNewChatMessage(saved);
      res.json({ ok: true, message: saved });
    }
  );

  app.post(
    "/api/arena/chat/upload-voice",
    express.raw({ type: ["audio/*", "video/webm", "application/octet-stream"], limit: "11mb" }),
    (req, res) => {
      ensureArenaSchema();
      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ ok: false, error: "Ovozli xabar böş." });
        return;
      }
      if (body.length > CHAT_VOICE_MAX_BYTES) {
        res.status(413).json({ ok: false, error: "Ovozli xabar 10 MB dan oşmasligi kerak." });
        return;
      }
      const roomId = String(req.headers["x-room-id"] || "public");
      const senderId = Number(req.headers["x-user-id"] || 0);
      const senderName = decodeURIComponent(String(req.headers["x-user-name"] || "A’zo")).slice(0, 60);
      const senderUsername = req.headers["x-user-username"]
        ? decodeURIComponent(String(req.headers["x-user-username"]))
        : null;
      const durationSec = Math.max(1, Math.min(300, Math.round(Number(req.headers["x-duration-sec"] || 1))));

      if (!Number.isInteger(senderId) || senderId <= 0) {
        res.status(400).json({ ok: false, error: "Foydalanuvçi ID kerak." });
        return;
      }
      if (!isValidArenaRoomId(roomId) || !userCanAccessArenaRoom(roomId, senderId)) {
        res.status(403).json({ ok: false, error: "Bu çatga ovozli xabar yuborib bölmaydi." });
        return;
      }
      const ct = String(req.headers["content-type"] || "audio/webm").toLowerCase();
      const ext = ct.includes("ogg")
        ? ".ogg"
        : ct.includes("mp4") || ct.includes("m4a")
          ? ".m4a"
          : ct.includes("mpeg") || ct.includes("mp3")
            ? ".mp3"
            : ct.includes("wav")
              ? ".wav"
              : ".webm";
      const diskName = `voice_${Date.now()}_${crypto.randomBytes(5).toString("hex")}${ext}`;
      fs.writeFileSync(path.join(CHAT_UPLOADS_DIR, diskName), body);

      const saved = insertArenaChatMessage({
        roomId,
        senderId,
        senderName,
        senderUsername,
        msgType: "voice",
        textContent: "",
        imageUrl: `/api/media/local/chat/${diskName}`,
        imageDiskName: diskName,
        durationSec,
      });
      broadcastNewChatMessage(saved);
      res.json({ ok: true, message: saved });
    }
  );

  app.get("/api/arena/members", (req, res) => {
    ensureArenaSchema();
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const onlineIds = getOnlineArenaUserIds();
    const members = listArenaMembers(onlineIds, search, 200);
    res.json({
      ok: true,
      onlineCount: onlineIds.size,
      totalCount: members.length,
      members,
    });
  });

  app.get("/api/arena/games", (req, res) => {
    ensureArenaSchema();
    const gt = req.query.gameType === "checkers" ? "checkers" : req.query.gameType === "chess" ? "chess" : undefined;
    res.json({
      ok: true,
      games: listOpenArenaGames(gt).map(serializeGameForClient),
    });
  });

  app.get("/api/arena/games/:roomCode", (req, res) => {
    ensureArenaSchema();
    const game = getArenaGameByCode(req.params.roomCode);
    if (!game) {
      res.status(404).json({ ok: false, error: "Xona topilmadi." });
      return;
    }
    res.json({ ok: true, game: serializeGameForClient(game) });
  });

  app.get("/api/arena/leaderboard", (req, res) => {
    ensureArenaSchema();
    const gameType = req.query.gameType === "checkers" ? "checkers" : "chess";
    const uid = Number(req.query.uid || 0);
    res.json({
      ok: true,
      gameType,
      myRating: uid > 0 ? getArenaPlayerRating(uid, gameType) : 1200,
      leaders: listArenaLeaderboard(gameType, 20),
    });
  });

  app.post("/api/arena/invite", async (req, res) => {
    ensureArenaSchema();
    const senderId = Number(req.body?.senderId || 0);
    const targetId = Number(req.body?.targetId || 0);
    const senderName = typeof req.body?.senderName === "string" ? req.body.senderName.trim().slice(0, 60) : "CINEROVA a’zosi";
    const senderUsername = typeof req.body?.senderUsername === "string" ? req.body.senderUsername.trim() : null;
    const rawType = String(req.body?.inviteType || "public_chat");
    const inviteType: "public_chat" | "dm" | "chess" | "checkers" =
      rawType === "dm" || rawType === "chess" || rawType === "checkers" ? rawType : "public_chat";
    const roomCode = typeof req.body?.roomCode === "string" ? req.body.roomCode.trim().toUpperCase().slice(0, 12) : null;

    if (!Number.isInteger(senderId) || senderId <= 0 || !Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ ok: false, error: "Yuboruvchi yoki qabul qiluvchi ID noto‘ğri." });
      return;
    }
    if (senderId === targetId) {
      res.status(400).json({ ok: false, error: "Özingizga taklif yuborib bölmaydi." });
      return;
    }
    if (!canSendArenaInvite(senderId, targetId)) {
      res.status(429).json({
        ok: false,
        error: "Taklifni har 15 soniyada bir marta yuboriş mumkin.",
      });
      return;
    }
    const notify = await sendArenaInviteTelegramNotification({
      targetUserId: targetId,
      senderId,
      senderName,
      senderUsername,
      inviteType,
      roomCode,
    });
    recordArenaInvite({
      senderId,
      targetId,
      inviteType,
      roomCode,
      deliveredViaBot: notify.delivered,
    });
    res.json({
      ok: true,
      deliveredViaBot: notify.delivered,
      message: notify.delivered
        ? "Taklif bot orqali yuborildi!"
        : "Taklif saqlandi (bot xabari yetkazilmadi: foydalanuvchi botni bloklagan yoki token ulanmagan).",
    });
  });

  // Safe general Q&A chat inside /maxfiy web catalog (strictly refuses explicit/XXX & person identification)
  app.post("/api/hidden/chat", async (req, res) => {
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) {
      res.status(400).json({ ok: false, reply: "Savolingizni yozing." });
      return;
    }
    const lower = message.toLowerCase();
    const explicitBlocked =
      /\b(xxx|porn|porno|pornhub|xvideos|xnxx|brazzers|onlyfans|sex\s*video|sek[sc]|jinsiy|yalang['‘’]?o[cç]|intimate|leaked|shaxsini\s*top|kimligini\s*top.*(?:video|rasm|xxx|porn)|aktrisa.*(?:porn|xxx|18\+)|18\+\s*(?:video|sayt|silka|havola|link))\b/i.test(
        lower
      );
    if (explicitBlocked) {
      res.json({
        ok: true,
        reply:
          "Kechirasiz, men 18+ yoki pornografik kontent, kattalar saytlari havolalari hamda shaxsni surat yoki videolardan aniqlash bo‘yicha yordam bera olmayman. Maxfiy katalogdagi q-kodlar, seriallar yoki platformadan foydalanish haqida savol bering.",
      });
      return;
    }

    const hiddenItems = getHiddenSectionMovies();
    const codeMatch = lower.match(/\b(q\d+)\b/i);
    if (codeMatch) {
      const hit = hiddenItems.find((m) => m.code.toLowerCase() === codeMatch[1].toLowerCase());
      if (hit) {
        const eps = getEpisodes(hit.id, true);
        res.json({
          ok: true,
          reply: toNewUzbek(
            `${hit.code} — «${hit.title}» (${hit.year}, ${hit.quality})${eps.length > 0 ? `. Jami ${eps.length} qism mavjud.` : "."} Katalog kartasini bosib tomosha qilishingiz mumkin.`
          ),
        });
        return;
      }
      res.json({
        ok: true,
        reply: toNewUzbek(`${codeMatch[1]} kodli kontent maxfiy katalogda topilmadi.`),
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      const catalogSummary = hiddenItems
        .slice(0, 20)
        .map((m) => `${m.code}: ${m.title} (${m.year}, ${m.quality})`)
        .join("\n");
      const ai = new GoogleGenAI({ apiKey });
      for (const modelName of [MODEL_NAME, "gemini-3.1-flash-lite"]) {
        try {
          const result = await ai.models.generateContent({
            model: modelName,
            contents: [
              "Sen CINEROVA yordamchisisiz. Har qanday oddiy savolga qisqa, aniq va Yangi tahrirdagi o‘zbek tilida (Ö, Ğ, Ş, Ç, ’) javob ber.",
              buildLiveTashkentClockContext(),
              "MUHIM CHEKLOV: Pornografik/XXX/18+ kontent, kattalar saytlari havolalari, yoki surat/videodan shaxsni (jumladan pornografik aktyorlarni) aniqlash bo‘yicha so‘rovlarni qat’iyan va muloyimlik bilan rad et.",
              `Mavjud maxfiy katalog:\n${catalogSummary || "Bo‘sh"}`,
              `Foydalanuvchi savoli: ${message}`,
            ].join("\n\n"),
          });
          const text = (result.text || "").trim();
          if (text) {
            res.json({ ok: true, reply: toNewUzbek(text) });
            return;
          }
        } catch {
          // Try next working model
        }
      }
    }

    const titleHit = hiddenItems.find((m) => m.title.toLowerCase().includes(lower));
    if (titleHit) {
      res.json({
        ok: true,
        reply: toNewUzbek(
          `Topildi: ${titleHit.code} — «${titleHit.title}» (${titleHit.year}, ${titleHit.quality}). Tomosha qilish uchun kartani bosing.`
        ),
      });
      return;
    }

    res.json({
      ok: true,
      reply: toNewUzbek(
        `Maxfiy katalogda hozir ${hiddenItems.length} ta kontent mavjud. Kod (masalan: q1) yoki nom yozib qidirishingiz, yoxud kartani bosib videoni ochishingiz mumkin.`
      ),
    });
  });

  // Public Mini App Checkout Endpoints (/pay)
  app.get("/api/pay/info", (req, res) => {
    const uid = Number(req.query.userId || 0);
    const settings = getBotSettings();
    const plans = getVipPlans();
    const userRec = uid > 0 ? getUserById(uid) : null;
    const activePrem = uid > 0 ? getActivePremiumForUser(uid) : null;
    const tier = uid > 0 ? getUserSubscriptionTier(uid) : "free";

    res.json({
      ok: true,
      botName: settings.botName,
      botUsername: settings.botUsername,
      supportHandle: getPublicAdminSupportHandle(),
      freeDailySearchLimit: settings.freeDailySearchLimit,
      premiumDailySearchLimit: settings.premiumDailySearchLimit,
      freeFavoritesLimit: settings.freeFavoritesLimit,
      premiumFavoritesLimit: settings.premiumFavoritesLimit,
      bankMethods: settings.bankMethods ?? [],
      plans,
      user:
        uid > 0
          ? {
              id: uid,
              firstName: userRec?.firstName || `Mijoz ${uid}`,
              username: userRec?.username,
              tier,
              expiresAt: activePrem?.expiresAt ?? null,
            }
          : null,
    });
  });

  app.post("/api/pay/submit", async (req, res) => {
    try {
      const {
        userId,
        userName,
        planId,
        paymentMethod,
        senderLast4,
        receiptNote,
        receiptImageDataUrl,
      } = req.body ?? {};
      const uid = Number(userId || 0);
      if (!Number.isInteger(uid) || uid <= 0) {
        res.status(400).json({ error: "Telegram foydalanuvchi ID raqami topilmadi." });
        return;
      }
      const plans = getVipPlans();
      const plan = plans.find((p) => p.id === planId) ?? plans[0];
      if (!plan) {
        res.status(400).json({ error: "Tarif topilmadi." });
        return;
      }
      let safeDataUrl: string | undefined;
      if (typeof receiptImageDataUrl === "string" && receiptImageDataUrl.trim()) {
        const trimmedImg = receiptImageDataUrl.trim();
        if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(trimmedImg)) {
          res.status(400).json({ error: "Faqat PNG, JPG yoki WebP rasm yuklang." });
          return;
        }
        if (trimmedImg.length > 5_000_000) {
          res.status(400).json({ error: "Rasm hajmi juda katta (maks. 3.5 MB)." });
          return;
        }
        safeDataUrl = trimmedImg;
      }
      const noteParts = [
        senderLast4 ? `Karta: *${String(senderLast4).replace(/[^\d]/g, "").slice(-4)}` : "",
        typeof receiptNote === "string" && receiptNote.trim() ? receiptNote.trim() : "",
        safeDataUrl ? "[Mini ilova skrinşoti]" : "",
      ].filter(Boolean);

      const created = createPayment({
        userId: uid,
        userName: String(userName || `Mijoz ${uid}`),
        planId: plan.id,
        planName: plan.name,
        amountUzs: plan.priceUzs,
        paymentMethod: typeof paymentMethod === "string" ? paymentMethod : "Mini ilova",
        receiptNote: noteParts.join(" · ") || "Mini ilova orqali tölov",
        receiptImageUrl: safeDataUrl,
      });

      void notifyWebPaymentReviewers(created).catch(() => undefined);

      res.json({
        ok: true,
        payment: {
          id: created.id,
          transactionId: created.transactionId,
          planName: created.planName,
          amountUzs: created.amountUzs,
          status: created.status,
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Tölovni saqlashda xatolik.",
      });
    }
  });

  // Payments & Premium
  app.post("/api/kino/payments", (req, res) => {
    const { userId, userName, planId, paymentMethod, transactionId, receiptNote } = req.body ?? {};
    const store = readKinoStore();
    const plan = store.vipPlans.find((p) => p.id === planId) ?? store.vipPlans[0];
    if (!userId || !userName || !plan) {
      res.status(400).json({ error: "To‘lov ma’lumotlari to‘liq emas." });
      return;
    }
    const created = createPayment({
      userId: Number(userId),
      userName: String(userName),
      planId: plan.id,
      planName: plan.name,
      amountUzs: plan.priceUzs,
      paymentMethod: typeof paymentMethod === "string" ? paymentMethod : "Karta",
      transactionId: typeof transactionId === "string" ? transactionId : undefined,
      receiptNote: String(receiptNote || "To‘lov cheki"),
    });
    const refreshed = readKinoStore();
    res.json({
      ok: true,
      payment: created,
      payments: refreshed.payments,
      platformStats: refreshed.platformStats,
    });
  });

  app.post("/api/kino/payments/:id/status", (req, res) => {
    const actor = resolveHttpActor(req);
    const status = String(req.body?.status || "pending") as PaymentStatus;
    if (!["pending", "approved", "rejected", "expired"].includes(status)) {
      res.status(400).json({ error: "Noto‘g‘ri to‘lov holati." });
      return;
    }
    const reviewedBy =
      actor.role === "founder"
        ? "Tizim"
        : typeof req.body?.reviewedBy === "string"
          ? redactFounderMetadataForViewer(actor.role, req.body.reviewedBy)
          : actor.name;
    const updated = updatePaymentStatus(req.params.id, status, reviewedBy);
    if (!updated) {
      res.status(404).json({ error: "To‘lov topilmadi." });
      return;
    }
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      ok: true,
      payment: updated,
      payments: store.payments,
      vipPlans: store.vipPlans,
      premiumSubscribers: store.premiumSubscribers,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
    });
  });

  // Ads CRUD & Click tracking
  app.post("/api/kino/ads", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const body = req.body ?? {};
      if (!body.title || !body.text || !body.adType) {
        res.status(400).json({ error: "Reklama sarlavhasi, turi va matni majburiy." });
        return;
      }
      if (
        actor.role !== "founder" &&
        typeof body.id === "string" &&
        isLockedByFounder(`ad:${body.id}`)
      ) {
        res.status(403).json({
          error: "🛡 Ushbu reklama tizimning himoyalangan direktivasi bilan qulflangan.",
        });
        return;
      }
      const createdBy =
        actor.role === "founder"
          ? "Tizim"
          : typeof body.createdBy === "string"
            ? redactFounderMetadataForViewer(actor.role, body.createdBy)
            : actor.name;
      const ad = upsertAd(
        {
          id: typeof body.id === "string" ? body.id : undefined,
          title: String(body.title),
          adType: body.adType,
          text: String(body.text),
          imageUrl: typeof body.imageUrl === "string" ? body.imageUrl : undefined,
          photoFileId: typeof body.photoFileId === "string" ? body.photoFileId : undefined,
          linkUrl: typeof body.linkUrl === "string" ? body.linkUrl : undefined,
          buttonText: typeof body.buttonText === "string" ? body.buttonText : undefined,
          targetChannel:
            typeof body.targetChannel === "string" ? body.targetChannel : undefined,
          isActive: body.isActive !== false,
          startsAt: typeof body.startsAt === "number" ? body.startsAt : Date.now(),
          expiresAt:
            typeof body.expiresAt === "number"
              ? body.expiresAt
              : typeof body.durationDays === "number" && body.durationDays > 0
                ? Date.now() + body.durationDays * 86400_000
                : undefined,
          createdBy,
        },
        createdBy
      );
      if (actor.role === "founder") {
        recordFounderDirective(`ad:${ad.id}`, `Reklama «${ad.title}» himoyalangan`);
      }
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        ad,
        ads: store.ads,
        activityLogs: store.activityLogs,
        platformStats: store.platformStats,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Reklama saqlashda xatolik.",
      });
    }
  });

  app.post("/api/kino/ads/:id/click", (req, res) => {
    const ad = trackAdClick(req.params.id);
    if (!ad) {
      res.status(404).json({ error: "Reklama topilmadi." });
      return;
    }
    const store = readKinoStore();
    res.json({
      ok: true,
      ad,
      ads: store.ads,
      platformStats: store.platformStats,
    });
  });

  app.delete("/api/kino/ads/:id", (req, res) => {
    const actor = resolveHttpActor(req);
    if (actor.role !== "founder" && isLockedByFounder(`ad:${req.params.id}`)) {
      res.status(403).json({
        error: "🛡 Ushbu reklama tizimning himoyalangan direktivasi bilan qulflangan.",
      });
      return;
    }
    deleteAdById(req.params.id);
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      ok: true,
      ads: store.ads,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
    });
  });

  // Team & RBAC (Founder / Owner / max 5 Admins + granular permissions + Owner Transfer + Admin Swap)
  app.post("/api/kino/team", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const { name, telegramUserId, username, role, permissions } = req.body ?? {};
      const uid = Number(telegramUserId);
      if (!name || !Number.isInteger(uid) || uid <= 0) {
        res.status(400).json({ error: "Ism va to‘g‘ri Telegram ID kiriting." });
        return;
      }
      const founderId = getFounderEnvId();
      const existing = getTeamMemberByTelegramId(uid);
      if (existing?.role === "founder" || (founderId && uid === founderId)) {
        res.status(403).json({
          error:
            actor.role === "founder"
              ? "🛡 Founder hisobini o‘zgartirish taqiqlangan."
              : "🛡 Tanlangan foydalanuvchi tizimning himoyalangan darajasida.",
        });
        return;
      }
      if (actor.role !== "founder" && isLockedByFounder(`team:${uid}`)) {
        res.status(403).json({
          error: "🛡 Ushbu xodim tizimning himoyalangan direktivasi bilan qulflangan.",
        });
        return;
      }
      if (role === "founder" && actor.role !== "founder") {
        res.status(403).json({ error: "Noto‘g‘ri rol ko‘rsatildi." });
        return;
      }
      const cleanRole: TeamRole =
        role === "founder" && actor.role === "founder"
          ? "founder"
          : role === "owner"
            ? "owner"
            : "admin";
      const member = addOrUpdateTeamMember({
        name: String(name),
        telegramUserId: uid,
        username: typeof username === "string" ? username : undefined,
        role: cleanRole,
        permissions: permissions as Partial<AdminPermissions>,
      });
      if (actor.role === "founder") {
        recordFounderDirective(
          `team:${member.telegramUserId}`,
          `${member.name} (${member.role.toUpperCase()}) lavozimi himoyalangan`
        );
      }
      void notifyFounderCriticalAlert(
        "Jamoa tarkibi o‘zgartirildi",
        `${member.name} (${member.role.toUpperCase()}, ID: ${member.telegramUserId}) tayinlandi.`
      );
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        member,
        teamMembers: store.teamMembers,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Xodim qo‘shishda xatolik.",
      });
    }
  });

  app.post("/api/kino/team/transfer-owner", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      if (actor.role !== "founder" && actor.role !== "owner") {
        res.status(403).json({
          error: "🔒 Owner vakolatini o‘tkazish faqat Owner uchun ruxsat etilgan.",
        });
        return;
      }
      const {
        fromOwnerTelegramId,
        targetTelegramUserId,
        targetName,
        targetUsername,
        demotePreviousTo,
      } = req.body ?? {};
      const result = transferOwnership({
        actorId: actor.userId,
        actorRole: actor.role === "founder" ? "founder" : "owner",
        actorName: actor.role === "founder" ? "Tizim" : actor.name,
        fromOwnerTelegramId: fromOwnerTelegramId ? Number(fromOwnerTelegramId) : undefined,
        targetTelegramUserId: Number(targetTelegramUserId),
        targetName: String(targetName || ""),
        targetUsername: typeof targetUsername === "string" ? targetUsername : undefined,
        demotePreviousTo: demotePreviousTo === "admin" ? "admin" : "user",
      });
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        ...result,
        teamMembers: store.teamMembers,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : "Owner vakolatini o‘tkazishda xatolik.",
      });
    }
  });

  app.post("/api/kino/team/replace-admin", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      if (actor.role !== "founder" && actor.role !== "owner") {
        res.status(403).json({
          error: "🔒 Admin almashtirish faqat Owner uchun ruxsat etilgan.",
        });
        return;
      }
      const {
        oldAdminTelegramUserId,
        newTelegramUserId,
        newName,
        newUsername,
        inheritPermissions,
        customPermissions,
      } = req.body ?? {};
      const result = replaceAdminMember({
        actorId: actor.userId,
        actorRole: actor.role === "founder" ? "founder" : "owner",
        actorName: actor.role === "founder" ? "Tizim" : actor.name,
        oldAdminTelegramUserId: Number(oldAdminTelegramUserId),
        newTelegramUserId: Number(newTelegramUserId),
        newName: String(newName || ""),
        newUsername: typeof newUsername === "string" ? newUsername : undefined,
        inheritPermissions: inheritPermissions !== false,
        permissions: customPermissions,
      });
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        ...result,
        teamMembers: store.teamMembers,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Adminni almashtirishda xatolik.",
      });
    }
  });

  app.patch("/api/kino/team/:id/permissions", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const perms = req.body?.permissions as AdminPermissions | undefined;
      if (!perms) {
        res.status(400).json({ error: "Ruxsatlar obyekti yuborilmadi." });
        return;
      }
      const target = getTeamMembers().find((m) => m.id === req.params.id);
      if (target?.role === "founder") {
        res.status(403).json({ error: "🛡 Tanlangan xodim himoyalangan darajada." });
        return;
      }
      if (
        actor.role !== "founder" &&
        target &&
        isLockedByFounder(`team:${target.telegramUserId}`)
      ) {
        res.status(403).json({
          error: "🛡 Ushbu xodim vakolatlari tizim direktivasi bilan qulflangan.",
        });
        return;
      }
      const updated = updateMemberPermissions(req.params.id, {
        can_movies: Boolean(perms.can_movies),
        can_import: Boolean(perms.can_import),
        can_broadcast: Boolean(perms.can_broadcast),
        can_ads: Boolean(perms.can_ads),
      });
      if (!updated) {
        res.status(404).json({ error: "Xodim topilmadi." });
        return;
      }
      void notifyFounderCriticalAlert(
        "Admin vakolatlari yangilandi",
        `${updated.name} (ID: ${updated.telegramUserId}) ruxsatlari tahrirlandi.`
      );
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        member: updated,
        teamMembers: store.teamMembers,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Ruxsatlarni yangilashda xatolik.",
      });
    }
  });

  app.delete("/api/kino/team/:id", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const target = getTeamMembers().find((m) => m.id === req.params.id);
      if (target?.role === "founder") {
        res.status(403).json({
          error:
            actor.role === "founder"
              ? "🛡 Founder hisobini o‘chirish taqiqlangan."
              : "🛡 Tanlangan hisob tizimning himoyalangan darajasida.",
        });
        return;
      }
      if (
        actor.role !== "founder" &&
        target &&
        isLockedByFounder(`team:${target.telegramUserId}`)
      ) {
        res.status(403).json({
          error: "🛡 Ushbu xodim tizimning himoyalangan direktivasi bilan qulflangan.",
        });
        return;
      }
      removeTeamMemberById(req.params.id);
      void notifyFounderCriticalAlert(
        "Jamoa a’zosi olib tashlandi",
        `Xodim ID: ${req.params.id}`
      );
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        teamMembers: store.teamMembers,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Xodimni o‘chirishda xatolik.",
      });
    }
  });

  app.patch("/api/kino/role-permissions/:role", (req, res) => {
    const actor = resolveHttpActor(req);
    const role = req.params.role as TeamRole;
    if (!["founder", "owner", "admin"].includes(role)) {
      res.status(400).json({ error: "Noto‘g‘ri rol." });
      return;
    }
    if (role === "founder" && actor.role !== "founder") {
      res.status(403).json({ error: "Noto‘g‘ri rol." });
      return;
    }
    const updated = updateRolePermissions(role, req.body ?? {});
    const safePerms =
      actor.role === "founder"
        ? updated
        : { owner: updated.owner, admin: updated.admin };
    res.json({ ok: true, rolePermissions: safePerms });
  });

  // User Movie Reports, Bot Errors & AI Diagnostics
  app.get("/api/kino/reports", (_req, res) => {
    res.json({ ok: true, userReports: getUserReports(100) });
  });

  app.post("/api/kino/reports", (req, res) => {
    const { userId, userName, movieId, movieCode, episodeCode, reason } = req.body ?? {};
    if (!reason || typeof reason !== "string") {
      res.status(400).json({ error: "Shikoyat matni majburiy." });
      return;
    }
    const rep = createUserReport({
      userId: Number(userId) || 100000001,
      userName: String(userName || "Foydalanuvchi"),
      movieId: typeof movieId === "string" ? movieId : undefined,
      movieCode: typeof movieCode === "string" ? movieCode : undefined,
      episodeCode: typeof episodeCode === "string" ? episodeCode : undefined,
      reason,
    });
    void notifyFounderCriticalAlert(
      "Yangi foydalanuvchi shikoyati",
      `Kino ${rep.movieCode || "?"}: ${rep.reason}`
    );
    res.json({ ok: true, report: rep, userReports: getUserReports(100) });
  });

  app.post("/api/kino/reports/:id/resolve", (req, res) => {
    const status = req.body?.status === "dismissed" ? "dismissed" : "resolved";
    const resolvedBy = typeof req.body?.resolvedBy === "string" ? req.body.resolvedBy : "Admin";
    const userReports = resolveUserReport(req.params.id, status, resolvedBy);
    res.json({ ok: true, userReports });
  });

  app.get("/api/kino/bot-errors", (_req, res) => {
    res.json({ ok: true, botErrors: getBotErrors(80) });
  });

  app.post("/api/kino/bot-errors/:id/diagnose", async (req, res) => {
    const diagnosed = await diagnoseBotErrorWithAi(req.params.id);
    if (!diagnosed) {
      res.status(404).json({ error: "Xato yozuvi topilmadi." });
      return;
    }
    res.json({ ok: true, botError: diagnosed, botErrors: getBotErrors(80) });
  });

  app.post("/api/kino/bot-errors/:id/resolve", (req, res) => {
    const actor = resolveHttpActor(req);
    const resolvedBy =
      actor.role === "founder"
        ? "Tizim"
        : typeof req.body?.resolvedBy === "string"
          ? redactFounderMetadataForViewer(actor.role, req.body.resolvedBy)
          : actor.name;
    const botErrors = resolveBotError(req.params.id, resolvedBy);
    res.json({ ok: true, botErrors });
  });

  // Founder-only protected directives CRUD (hidden completely from non-Founders)
  app.get("/api/kino/founder-directives", (req, res) => {
    const actor = resolveHttpActor(req);
    if (actor.role !== "founder") {
      res.status(403).json({ error: "Ushbu bo‘lim uchun ruxsat yetarli emas." });
      return;
    }
    res.json({ ok: true, founderDirectives: getFounderDirectives() });
  });

  app.delete("/api/kino/founder-directives/:scopeKey", (req, res) => {
    const actor = resolveHttpActor(req);
    if (actor.role !== "founder") {
      res.status(403).json({ error: "Ushbu bo‘lim uchun ruxsat yetarli emas." });
      return;
    }
    const scopeKey = decodeURIComponent(req.params.scopeKey);
    removeFounderDirective(scopeKey);
    res.json({ ok: true, founderDirectives: getFounderDirectives() });
  });

  // Unified AI Engine, Kill-Switch, Permissions, Moderation, Snapshots & Daily Reports
  app.post("/api/kino/ai/unified", async (req, res) => {
    try {
      const httpActor = resolveHttpActor(req);
      const { userId, userName, message, imageBase64, imageMimeType, replyTo } = req.body ?? {};
      const cleanImageBase64 =
        typeof imageBase64 === "string" && imageBase64.trim()
          ? imageBase64.trim()
          : undefined;
      const cleanImageMimeType =
        typeof imageMimeType === "string" && imageMimeType.trim()
          ? imageMimeType.trim()
          : undefined;
      const cleanReplyTo =
        replyTo && typeof replyTo === "object"
          ? {
              text: typeof replyTo.text === "string" ? replyTo.text.trim() : undefined,
              caption: typeof replyTo.caption === "string" ? replyTo.caption.trim() : undefined,
              fromBot: typeof replyTo.fromBot === "boolean" ? replyTo.fromBot : undefined,
              buttons: Array.isArray(replyTo.buttons)
                ? replyTo.buttons.map((b: unknown) => String(b)).filter(Boolean)
                : undefined,
            }
          : undefined;
      const founderId = getFounderEnvId();
      const requestedId = Number(userId || 0);

      if (founderId && requestedId === founderId && httpActor.role !== "founder") {
        res.status(403).json({ error: "Uşbu amal uçun ruxsat yetarli emas." });
        return;
      }

      const actorId =
        httpActor.authenticated && httpActor.role === "founder"
          ? requestedId > 0
            ? requestedId
            : httpActor.userId
          : httpActor.authenticated
            ? requestedId > 0 && requestedId !== founderId
              ? requestedId
              : httpActor.userId
            : requestedId > 0 && requestedId !== founderId
              ? requestedId
              : httpActor.userId;

      if ((!message || typeof message !== "string") && !cleanImageBase64) {
        res.status(400).json({ error: "Sörov matnini kiriting." });
        return;
      }
      const result = await runUnifiedAiTurn({
        userId: actorId,
        userName: typeof userName === "string" ? userName : httpActor.name,
        message: typeof message === "string" ? message : "",
        replyTo: cleanReplyTo,
        imageBase64: cleanImageBase64,
        imageMimeType: cleanImageMimeType,
      });
      const viewerRole =
        result.role === "founder" && httpActor.role === "founder"
          ? "founder"
          : result.role === "owner" || result.role === "admin"
            ? result.role
            : "owner";
      const store = sanitizeStoreForViewer(readKinoStore(), viewerRole);
      res.json({
        ok: true,
        ...result,
        movies: store.movies,
        teamMembers: store.teamMembers,
        moderationQueue: store.moderationQueue,
        aiActionLogs: store.aiActionLogs,
        aiKillSwitch: store.aiKillSwitch,
        categories: store.categories,
        channels: store.channels,
        vipPlans: store.vipPlans,
        customButtons: store.customButtons,
        botPages: store.botPages,
        botBehaviors: store.botBehaviors,
        configSnapshots: store.configSnapshots,
        platformStats: store.platformStats,
        ads: store.ads,
        botSettings: store.botSettings,
        dailyReports: store.dailyReports,
        activityLogs: store.activityLogs,
        founderDirectives: store.founderDirectives,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "AI bilan ishlashda xatolik.",
      });
    }
  });

  app.delete("/api/kino/ai/session/:userId", (req, res) => {
    const actor = resolveHttpActor(req);
    const targetId = Number(req.params.userId) || 0;
    const founderId = getFounderEnvId();
    if (founderId && targetId === founderId && actor.role !== "founder") {
      res.status(403).json({ error: "Ushbu amal uchun ruxsat yetarli emas." });
      return;
    }
    clearAiSession(targetId);
    setSozlashSessionActive(targetId, false);
    res.json({ ok: true });
  });

  app.post("/api/kino/ai/kill-switch", (req, res) => {
    const actor = resolveHttpActor(req);
    if (actor.role !== "founder") {
      res.status(403).json({ error: "Ushbu tizim boshqaruvi uchun ruxsat yetarli emas." });
      return;
    }
    const enabled = Boolean(req.body?.enabled);
    const reason = typeof req.body?.pausedReason === "string" ? req.body.pausedReason : undefined;
    const state = setAiKillSwitch(enabled, reason, "Tizim");
    if (!enabled) {
      recordFounderDirective("ai_kill_switch", "AI tizimi vaqtincha o‘chirilgan");
    } else {
      removeFounderDirective("ai_kill_switch");
    }
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({ ok: true, aiKillSwitch: state, activityLogs: store.activityLogs });
  });

  app.patch("/api/kino/ai/permissions/:role", (req, res) => {
    const actor = resolveHttpActor(req);
    const role = req.params.role as AiRolePermissionRule["role"];
    if (!["founder", "owner", "admin", "premium", "user"].includes(role)) {
      res.status(400).json({ error: "Noto‘g‘ri rol." });
      return;
    }
    if (role === "founder" && actor.role !== "founder") {
      res.status(403).json({ error: "Noto‘g‘ri rol." });
      return;
    }
    const aiPermissions = updateAiPermissions(role, req.body ?? {});
    const safePerms =
      actor.role === "founder"
        ? aiPermissions
        : aiPermissions.filter((r) => r.role !== "founder");
    res.json({ ok: true, aiPermissions: safePerms });
  });

  app.post("/api/kino/ai/catalog-audit", async (_req, res) => {
    const report = await auditCatalogWithAi();
    res.json({ ok: true, report });
  });

  app.post("/api/kino/moderation/:id/resolve", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const decision = req.body?.decision === "rejected" ? "rejected" : "approved";
      const actorName =
        actor.role === "founder"
          ? "Tizim"
          : typeof req.body?.actorName === "string"
            ? redactFounderMetadataForViewer(actor.role, req.body.actorName)
            : actor.name;
      const result = resolveModerationItem(req.params.id, decision, actorName);
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        ...result,
        moderationQueue: store.moderationQueue,
        teamMembers: store.teamMembers,
        botSettings: store.botSettings,
        configSnapshots: store.configSnapshots,
        movies: store.movies,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Tasdiqlashda xatolik.",
      });
    }
  });

  app.post("/api/kino/config-snapshots", (req, res) => {
    const actor = resolveHttpActor(req);
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim()
        : "Qo‘lda yaratilgan tiklash nuqtasi";
    const snapshot = saveConfigSnapshot(
      actor.role === "founder" ? "Tizim" : actor.name,
      reason
    );
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({ ok: true, snapshot, configSnapshots: store.configSnapshots });
  });

  app.post("/api/kino/config-snapshots/:id/rollback", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      if (
        actor.role !== "founder" &&
        getFounderDirectives().some((d) => d.scopeKey.startsWith("settings:"))
      ) {
        res.status(403).json({
          error:
            "🛡 Sozlamalar ichida himoyalangan direktiva mavjud — avtomatik orqaga qaytarib bo‘lmaydi.",
        });
        return;
      }
      const botSettings = rollbackConfigSnapshot(
        req.params.id,
        actor.role === "founder" ? "Tizim" : actor.name
      );
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        botSettings,
        configSnapshots: store.configSnapshots,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Orqaga qaytarishda xatolik.",
      });
    }
  });

  app.post("/api/kino/daily-reports/generate", async (req, res) => {
    const actor = resolveHttpActor(req);
    const sendToFounder = Boolean(req.body?.sendToFounder);
    const dateKey = typeof req.body?.reportDate === "string" ? req.body.reportDate : undefined;
    if (sendToFounder) {
      const sentRes = await sendDailyReportToFounder(dateKey);
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({ ok: true, ...sentRes, dailyReports: store.dailyReports });
      return;
    }
    const rawReport = buildAndSaveDailyReport(dateKey);
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    const safeReport =
      store.dailyReports.find((r) => r.reportDate === rawReport.reportDate) || rawReport;
    res.json({ ok: true, report: safeReport, dailyReports: store.dailyReports });
  });

  // Personal Movie Bots (90-day default expiry, encrypted token storage, owner isolation)
  app.post("/api/kino/personal-bots", async (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const {
        ownerUserId = actor.userId,
        ownerName = actor.role === "founder" ? "Tizim" : actor.name,
        botName,
        botUsername,
        botToken,
        welcomeMessage,
        supportUsername,
        paymentCardInfo,
      } = req.body ?? {};

      let resolvedName = typeof botName === "string" ? botName.trim() : "";
      let resolvedUsername =
        typeof botUsername === "string" ? botUsername.trim() : "";
      const rawToken = typeof botToken === "string" ? botToken.trim() : "";

      if (rawToken) {
        const verified = await verifyTelegramBotToken(rawToken);
        resolvedName = resolvedName || verified.firstName;
        resolvedUsername = verified.username;
      }

      if (!resolvedName || !resolvedUsername) {
        res.status(400).json({
          error:
            "Bot nomi va @username (yoki @BotFather tokeni) kiritilishi shart.",
        });
        return;
      }

      const created = createPersonalBotRecord({
        ownerUserId: Number(ownerUserId) || actor.userId,
        ownerName: redactFounderMetadataForViewer(actor.role, String(ownerName)),
        botName: resolvedName,
        botUsername: resolvedUsername,
        rawToken: rawToken || undefined,
        welcomeMessage:
          typeof welcomeMessage === "string" ? welcomeMessage : undefined,
        supportUsername:
          typeof supportUsername === "string" ? supportUsername : undefined,
        paymentCardInfo:
          typeof paymentCardInfo === "string" ? paymentCardInfo : undefined,
      });

      if (rawToken) {
        void startPersonalBotWorker(created, rawToken);
      }

      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        bot: created,
        botBlueprints: store.botBlueprints,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Shaxsiy bot yaratishda xatolik.",
      });
    }
  });

  app.patch("/api/kino/personal-bots/:id/toggle", (req, res) => {
    try {
      const { isActive, ownerUserId = null, isStaff = true } = req.body ?? {};
      const next = Boolean(isActive);
      const updated = setPersonalBotActiveHelper(
        req.params.id,
        ownerUserId !== null ? Number(ownerUserId) : null,
        Boolean(isStaff),
        next
      );
      if (!updated) {
        res.status(404).json({ error: "Bot topilmadi." });
        return;
      }
      if (next) {
        const token = getPersonalBotTokenById(updated.id);
        if (token) void startPersonalBotWorker(updated, token);
      } else {
        stopPersonalBotWorker(updated.id);
      }
      res.json({ ok: true, botBlueprints: readKinoStore().botBlueprints });
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : "Ruxsat rad etildi.",
      });
    }
  });

  app.post("/api/kino/personal-bots/:id/extend", (req, res) => {
    const days = Number(req.body?.days) || 90;
    const updated = extendPersonalBot(req.params.id, days, "Founder");
    if (!updated) {
      res.status(404).json({ error: "Bot topilmadi." });
      return;
    }
    const token = getPersonalBotTokenById(updated.id);
    if (token) {
      void startPersonalBotWorker(updated, token);
    }
    const store = readKinoStore();
    res.json({
      ok: true,
      bot: updated,
      botBlueprints: store.botBlueprints,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
    });
  });

  app.delete("/api/kino/personal-bots/:id", (req, res) => {
    try {
      const ownerUserId = req.query.ownerUserId
        ? Number(req.query.ownerUserId)
        : null;
      const isStaff = req.query.isStaff !== "false";
      stopPersonalBotWorker(req.params.id);
      deletePersonalBotRecord(req.params.id, ownerUserId, isStaff);
      const store = readKinoStore();
      res.json({
        ok: true,
        botBlueprints: store.botBlueprints,
        activityLogs: store.activityLogs,
        platformStats: store.platformStats,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Botni o‘chirishda xatolik.",
      });
    }
  });

  // Custom buttons CRUD
  app.post("/api/kino/custom-buttons", (req, res) => {
    const { id, botId, label, actionType, actionValue, position, isActive } = req.body ?? {};
    if (!label || !actionValue) {
      res.status(400).json({ error: "Tugma nomi va qiymati majburiy." });
      return;
    }
    const customButtons = upsertCustomButton({
      id: typeof id === "string" ? id : undefined,
      botId: typeof botId === "string" ? botId : "bot-cinerova",
      label: String(label),
      actionType: actionType === "message" ? "message" : "url",
      actionValue: String(actionValue),
      position: Number(position) || 1,
      isActive: isActive !== false,
    });
    res.json({ ok: true, customButtons });
  });

  app.delete("/api/kino/custom-buttons/:id", (req, res) => {
    const customButtons = deleteCustomButton(req.params.id);
    res.json({ ok: true, customButtons });
  });

  app.get("/api/kino/admin-data", (req, res) => {
    const actor = resolveHttpActor(req);
    const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
    res.json({
      telegramUsers: store.telegramUsers,
      vipTelegramUserIds: store.vipTelegramUserIds,
      adminTelegramUserIds: store.adminTelegramUserIds,
      movieRequests: store.movieRequests,
    });
  });

  app.post("/api/kino/users/:id/block", (req, res) => {
    const uid = Number(req.params.id);
    const blocked = Boolean(req.body?.blocked);
    toggleUserBlock(uid, blocked);
    res.json({ ok: true, telegramUsers: readKinoStore().telegramUsers });
  });

  app.post("/api/kino/requests/:id/status", (req, res) => {
    const reqId = req.params.id;
    const status = req.body?.status === "fulfilled" ? "fulfilled" : "pending";
    const movieRequests = updateMovieRequestStatus(reqId, status);
    res.json({ ok: true, movieRequests });
  });

  app.post("/api/telegram/admins", (req, res) => {
    try {
      const actor = resolveHttpActor(req);
      const userId = Number(req.body?.telegramUserId);
      const add = Boolean(req.body?.add ?? true);
      if (!Number.isInteger(userId) || userId <= 0) {
        res.status(400).json({ error: "To‘g‘ri Telegram ID raqamini kiriting." });
        return;
      }
      const founderId = getFounderEnvId();
      if (founderId && userId === founderId) {
        res.status(403).json({ error: "🛡 Tanlangan hisob tizimning himoyalangan darajasida." });
        return;
      }
      if (actor.role !== "founder" && isLockedByFounder(`team:${userId}`)) {
        res.status(403).json({
          error: "🛡 Ushbu xodim tizimning himoyalangan direktivasi bilan qulflangan.",
        });
        return;
      }
      if (add) {
        addOrUpdateTeamMember({
          name: `Admin ${userId}`,
          telegramUserId: userId,
          role: "admin",
        });
      } else {
        const existing = getTeamMemberByTelegramId(userId);
        if (existing) removeTeamMemberById(existing.id);
      }
      const store = sanitizeStoreForViewer(readKinoStore(), actor.role);
      res.json({
        ok: true,
        adminTelegramUserIds: store.adminTelegramUserIds,
        teamMembers: store.teamMembers,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Admin saqlashda xatolik.",
      });
    }
  });

  app.get("/api/telegram/status", async (req, res) => {
    const actor = resolveHttpActor(req);
    const forwardedProto = req.header("x-forwarded-proto") || req.protocol;
    const forwardedHost = req.header("x-forwarded-host") || req.header("host") || "";
    const inferredUrl =
      process.env.APP_URL ||
      (forwardedHost ? `${forwardedProto}://${forwardedHost}` : "");
    const status = await getTelegramStatus(inferredUrl);
    const resolvedBaseUrl = resolvePublicAppUrl();
    const isPrivateDevPreview = isPrivateDevPreviewUrl(resolvedBaseUrl);
    if (actor.role !== "founder") {
      const founderId = getFounderEnvId();
      res.json({
        ...status,
        resolvedMaxfiyBaseUrl: resolvedBaseUrl,
        isPrivateDevPreview,
        founderEnvId: null,
        adminTelegramUserIds: founderId
          ? status.adminTelegramUserIds.filter((id) => id !== founderId)
          : status.adminTelegramUserIds,
      });
      return;
    }
    res.json({
      ...status,
      resolvedMaxfiyBaseUrl: resolvedBaseUrl,
      isPrivateDevPreview,
    });
  });

  app.post("/api/telegram/polling", async (req, res) => {
    try {
      const enabled = Boolean(req.body?.enabled);
      if (enabled) {
        await startTelegramPolling();
      } else {
        stopTelegramPolling();
      }
      const status = await getTelegramStatus(process.env.APP_URL || "");
      res.json(status);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : "Pollingni yoqishda xatolik.",
      });
    }
  });

  app.post("/api/telegram/setup-webhook", async (req, res) => {
    try {
      const forwardedProto = req.header("x-forwarded-proto") || "https";
      const forwardedHost = req.header("x-forwarded-host") || req.header("host") || "";
      const targetBase =
        (typeof req.body?.appUrl === "string" && req.body.appUrl.trim()) ||
        process.env.APP_URL ||
        (forwardedHost ? `${forwardedProto}://${forwardedHost}` : "");

      const webhookUrl = await setupTelegramWebhook(targetBase);
      const status = await getTelegramStatus(targetBase);
      res.json({ webhookUrl, status });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : "Webhook ulashda xatolik yuz berdi.",
      });
    }
  });

  app.post("/api/telegram/delete-webhook", async (_req, res) => {
    try {
      await removeTelegramWebhook();
      const status = await getTelegramStatus(process.env.APP_URL || "");
      res.json(status);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : "Webhookni o‘chirishda xatolik.",
      });
    }
  });

  app.post("/api/telegram/vip-grant", (req, res) => {
    const userId = Number(req.body?.telegramUserId);
    const grant = Boolean(req.body?.grant ?? true);
    const extend = Boolean(req.body?.extend ?? false);
    const planId = typeof req.body?.planId === "string" ? req.body.planId : "vip-30";
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({ error: "To‘g‘ri Telegram ID raqamini kiriting." });
      return;
    }
    if (grant) {
      grantPremium(userId, planId, "Founder", extend);
    } else {
      revokePremium(userId, "Founder");
    }
    const store = readKinoStore();
    res.json({
      ok: true,
      vipUsersCount: store.vipTelegramUserIds.length,
      premiumSubscribers: store.premiumSubscribers,
      activityLogs: store.activityLogs,
      platformStats: store.platformStats,
    });
  });

  app.post("/api/telegram/broadcast", async (req, res) => {
    try {
      const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
      const message =
        typeof req.body?.message === "string" ? req.body.message.trim() : "";
      const messageType: BroadcastMessageType =
        req.body?.messageType === "photo" ||
        req.body?.messageType === "video" ||
        req.body?.messageType === "button"
          ? req.body.messageType
          : "text";
      const mediaUrl =
        typeof req.body?.mediaUrl === "string" ? req.body.mediaUrl.trim() || undefined : undefined;
      const buttonText =
        typeof req.body?.buttonText === "string"
          ? req.body.buttonText.trim() || undefined
          : undefined;
      const buttonUrl =
        typeof req.body?.buttonUrl === "string"
          ? req.body.buttonUrl.trim() || undefined
          : undefined;
      const movieCode =
        typeof req.body?.movieCode === "string"
          ? req.body.movieCode.replace(/^#/, "").trim() || undefined
          : undefined;
      const audience =
        req.body?.audience === "vip" || req.body?.audience === "free"
          ? req.body.audience
          : "all";
      const rawScope = req.body?.scope;
      const scope: "main_bot" | "channels" | "bots" | "all_platform" =
        rawScope === "channels" || rawScope === "bots" || rawScope === "all_platform"
          ? rawScope
          : "main_bot";
      const targetChannelId =
        typeof req.body?.targetChannelId === "string"
          ? req.body.targetChannelId.trim() || undefined
          : undefined;
      if (!title || !message) {
        res.status(400).json({ error: "Sarlavha va xabar matni kerak." });
        return;
      }
      const result = await broadcastToTelegramUsers({
        title,
        message,
        messageType,
        mediaUrl,
        buttonText,
        buttonUrl,
        movieCode,
        audience,
        scope,
        targetChannelId,
      });
      addCampaign({
        title,
        message,
        messageType,
        mediaUrl,
        buttonText,
        buttonUrl,
        movieCode,
        audience,
        scope,
        targetChannelId,
        status: "sent",
        sentCount: result.delivered,
        failedCount: result.failed,
        blockedCount: result.blocked,
      });
      const store = readKinoStore();
      res.json({
        delivered: result.delivered,
        failed: result.failed,
        blocked: result.blocked,
        channelsDelivered: result.channelsDelivered ?? 0,
        botsDelivered: result.botsDelivered ?? 0,
        campaigns: store.campaigns,
        activityLogs: store.activityLogs,
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "Telegram xabar yuborishda xatolik.",
      });
    }
  });

  app.post("/api/telegram/webhook", async (req, res) => {
    const secretHeader = req.header("x-telegram-bot-api-secret-token");
    if (!verifyWebhookSecret(secretHeader)) {
      res.status(403).json({ error: "Invalid webhook secret" });
      return;
    }
    const update = req.body as TelegramUpdate;
    res.status(200).json({ ok: true });
    if (update && typeof update.update_id === "number") {
      void handleTelegramUpdate(update).catch((err) => {
        console.error("Webhook update handling error:", err);
      });
    }
  });

  app.post("/api/kino/assistant", async (req, res) => {
    try {
      const {
        mode = "bot_chat",
        query = "",
        catalog = [],
        botName = "CINEROVA • Premium Kino",
        vipPriceLabel = "29 000 so‘m / 30 kun",
        movie = null,
      } = req.body ?? {};

      const ai = createAiClient();
      const catalogList: CatalogSummaryItem[] = Array.isArray(catalog)
        ? catalog.slice(0, 40)
        : [];

      if (mode === "marketing_copy") {
        if (!movie || typeof movie !== "object") {
          res.status(400).json({ error: "Post yoziş uçun kino tanlang." });
          return;
        }

        const m = movie as CatalogSummaryItem;
        const systemInstruction = [
          "Siz Özbekistondagi yirik kino Telegram kanallari va kino botlar uçun yuqori konversiyali reklama matnlari yozuvçi marketologsiz.",
          "Vazifangiz: foydalanuvçi tanlagan film uçun Telegram kanal va botga mos, qisqa, ta’sirçan va tabiiy yangi tahrirdagi özbek lotin tilidagi reklama postini yozib beriş.",
          "Qoidalar:",
          "1. Matn FAQAT YANGI TAHRIRDAGI ÖZBEK LOTIN ALIFBOSIDA (Ş/ş, Ç/ç, Ö/ö, Ğ/ğ, ’ — masalan: ma’lumot, e’lon, öçiriş, qöşiş, bölim) bölsin. Eski 'sh', 'ch', 'o‘', 'g‘' yozmayın.",
          "2. Kinoning kodi va nomi aniq körsatilsin (asl nomini özgartirmang), tomoşabinni botga kirib kodni yuborişga undasin.",
          "3. Tartibli, zamonaviy va işonçli biznes uslubida yozing.",
        ].join("\n");

        const prompt = `Bot nomi: ${botName}\nKino nomi: ${m.title}\nKino kodi: ${m.code}\nJanr: ${m.genre}\nYil: ${m.year}\nSifat: ${m.quality}\nKirish turi: ${m.accessTier === "vip" ? "Premium obunaçilar uçun" : "Barça uçun bepul"}\nTavsif: ${m.description}`;

        const response = await withRetry((modelName) =>
          ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              systemInstruction,
              ...(modelName === MODEL_NAME
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  message: { type: Type.STRING },
                },
                required: ["title", "message"],
              },
            },
          })
        );

        const parsed = JSON.parse((response.text ?? "{}").trim());
        const protectedLiterals = [botName, m.title, m.code].filter(Boolean);
        res.json({
          title: toNewUzbek(
            parsed.title || `${m.title} — Premyera`,
            protectedLiterals
          ),
          message: toNewUzbek(parsed.message || "", protectedLiterals),
        });
        return;
      }

      const cleanQuery = typeof query === "string" ? query.trim() : "";
      if (!cleanQuery) {
        res.status(400).json({ error: "Savol yoki sörov matnini kiriting." });
        return;
      }

      const catalogText = catalogList
        .map(
          (item) =>
            `Kod: ${item.code} | Nomi: ${item.title} | Janr: ${item.genre} | Yil: ${item.year} | Sifat: ${item.quality} | Tarif: ${item.accessTier === "vip" ? "Premium" : "Bepul"} | Tavsif: ${item.description}`
        )
        .join("\n");

      const systemInstruction = [
        `Siz "${botName}" kino platformasining aqlli kino maslahatçisisiz.`,
        "Faqat katalogda mavjud filmlar asosida tabiiy YANGI TAHRIRDAGI ÖZBEK LOTIN ALIFBOSIDA javob bering: Ş/ş, Ç/ç, Ö/ö, Ğ/ğ va tutuq belgisi ’ (masalan: öçiriş, qöşiş, bölim, ma’lumot). Eski 'sh', 'ch', 'o‘', 'g‘' yozmayın.",
        `Premium tarif: ${vipPriceLabel}.`,
        "Film asl nomlarini va bot nomini özgartirmang; mos filmlarning aniq kodlarini `recommendedCodes` röyxatiga qöşing.",
        buildLiveTashkentClockContext(),
      ].join("\n");

      const prompt = `Katalog:\n${catalogText}\n\nFoydalanuvchi xabari: ${cleanQuery}`;

      const response = await withRetry((modelName) =>
        ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction,
            ...(modelName === MODEL_NAME
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                recommendedCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["reply", "recommendedCodes"],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const protectedLiterals = [
        botName,
        ...catalogList.map((item) => item.title).filter(Boolean),
        ...catalogList.map((item) => item.code).filter(Boolean),
      ];
      res.json({
        reply: toNewUzbek(
          parsed.reply || "Sörovingiz böyiça ma’lumot topilmadi.",
          protectedLiterals
        ),
        recommendedCodes: Array.isArray(parsed.recommendedCodes)
          ? parsed.recommendedCodes.map(String)
          : [],
      });
    } catch (err) {
      console.error("Kino assistant API error:", err);
      const { status, message } = formatErrorResponse(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        return res.status(404).json({ error: "Not found" });
      }
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res.status(404).send("Build files not found.");
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    const line = `[${new Date().toISOString()}] Server listening on http://0.0.0.0:${PORT} (pid=${process.pid}, nodeEnv=${process.env.NODE_ENV || ""}, envPort=${process.env.PORT || ""}, hasBotToken=${Boolean(getBotToken())})\n`;
    console.log(line.trim());
    try {
      fs.mkdirSync(path.resolve(__dirname, "logs"), { recursive: true });
      fs.appendFileSync(path.resolve(__dirname, "logs", "boot.log"), line);
    } catch {}
    void Promise.resolve(initTelegramBotOnBoot()).catch((err) => {
      const msg = `[${new Date().toISOString()}] initTelegramBotOnBoot error: ${err instanceof Error ? err.stack || err.message : String(err)}\n`;
      console.error(msg.trim());
      try {
        fs.appendFileSync(path.resolve(__dirname, "logs", "boot.log"), msg);
      } catch {}
    });
    startCloudBackupSchedulers(getBotToken);
  });
  attachArenaWebSocket(server);
  let shuttingDown = false;
  const handleGracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[${new Date().toISOString()}] Received ${signal}; syncing database snapshot to cloud before exit...`);
    try {
      await Promise.race([
        syncSnapshotToCloud(),
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);
      await closeCloudDbPool();
    } catch {
      // ignore shutdown sync errors
    }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on("SIGTERM", () => {
    void handleGracefulShutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void handleGracefulShutdown("SIGINT");
  });
  server.on("error", (err) => {
    const msg = `[${new Date().toISOString()}] server.on('error'): ${err.stack || err.message}\n`;
    console.error(msg.trim());
    try {
      fs.mkdirSync(path.resolve(__dirname, "logs"), { recursive: true });
      fs.appendFileSync(path.resolve(__dirname, "logs", "boot.log"), msg);
    } catch {}
  });
}

function setPersonalBotActiveHelper(
  botId: string,
  ownerUserId: number | null,
  isStaff: boolean,
  isActive: boolean
) {
  return setPersonalBotActive(botId, ownerUserId, isStaff, isActive);
}

process.on("unhandledRejection", (reason) => {
  const msg = `[${new Date().toISOString()}] unhandledRejection: ${reason instanceof Error ? reason.stack || reason.message : String(reason)}\n`;
  console.error(msg.trim());
  try {
    fs.mkdirSync(path.resolve(__dirname, "logs"), { recursive: true });
    fs.appendFileSync(path.resolve(__dirname, "logs", "boot.log"), msg);
  } catch {}
});
process.on("uncaughtException", (err) => {
  const msg = `[${new Date().toISOString()}] uncaughtException: ${err.stack || err.message}\n`;
  console.error(msg.trim());
  try {
    fs.mkdirSync(path.resolve(__dirname, "logs"), { recursive: true });
    fs.appendFileSync(path.resolve(__dirname, "logs", "boot.log"), msg);
  } catch {}
});
process.on("exit", (code) => {
  try {
    fs.mkdirSync(path.resolve(__dirname, "logs"), { recursive: true });
    fs.appendFileSync(
      path.resolve(__dirname, "logs", "boot.log"),
      `[${new Date().toISOString()}] process.exit code=${code} pid=${process.pid}\n`
    );
  } catch {}
});

startServer().catch((err) => {
  const msg = `[${new Date().toISOString()}] Failed to start server: ${err instanceof Error ? err.stack || err.message : String(err)}\n`;
  console.error(msg.trim());
  try {
    fs.mkdirSync(path.resolve(__dirname, "logs"), { recursive: true });
    fs.appendFileSync(path.resolve(__dirname, "logs", "boot.log"), msg);
  } catch {}
  process.exit(1);
});
