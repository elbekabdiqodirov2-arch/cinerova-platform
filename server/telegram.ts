import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  normalizeUzbekForMatch,
  stripMarkdownArtifacts,
  toNewUzbek,
  toNewUzbekTelegramHtml,
} from "./uzbek.ts";
import { signHiddenManageToken } from "./hiddenAuth.ts";
import {
  formatAtmosphereGreetingHtml,
  resolveDailyAtmosphere,
} from "../src/utils/atmosphere.ts";
import {
  BLIND_CHAT_AGE_GROUPS,
  BLIND_CHAT_GENDERS,
  BLIND_CHAT_INTERESTS,
  BLIND_CHAT_PREFERRED_GENDERS,
  checkBlindChatMessageSafety,
  countPendingBlindChatReports,
  enqueueOrMatchBlindChat,
  finishBlindChatSession,
  getActiveBlindChatForUser,
  getBlindChatAgeLabel,
  getBlindChatBan,
  getBlindChatDailyUsage,
  getBlindChatGenderLabel,
  getBlindChatInterestLabel,
  getBlindChatMessages,
  getBlindChatModerationSummary,
  getBlindChatOnlineStats,
  getBlindChatPartner,
  getBlindChatProfile,
  getBlindChatQueueEntry,
  getBlindChatReportById,
  isBlindChatProfileComplete,
  leaveBlindChatQueue,
  listBlindChatReports,
  listDueAiAppealReports,
  normalizeBlindChatAgeGroup,
  normalizeBlindChatGender,
  normalizeBlindChatPreferredGender,
  recordBlindChatDecision,
  recordBlindChatMessage,
  reportBlindChatPartner,
  resolveBlindChatReport,
  reviewBlindChatAppealWithAi,
  submitBlindChatAppeal,
  sweepExpiredBlindChatSessions,
  upsertBlindChatProfile,
  type BlindChatMessageRecord,
  type BlindChatReportRecord,
  type BlindChatSessionRecord,
} from "./blindChat.ts";
import {
  addAuthorizedFounderId,
  addCategory,
  addMovieRequest,
  addOrUpdateBotTeamMember,
  addOrUpdateTeamMember,
  analyzeSeriesGaps,
  appendAiSessionTurn,
  appendLog,
  applyQuickCardUpdateToSettings,
  attachMessageIdToLastAssistantTurn,
  batchAddEpisodes,
  BOT_EXTENSION_PLANS,
  BOT_REFERRAL_TIERS,
  buildAndSaveDailyReport,
  bumpImportChannelStats,
  clearWatchHistory,
  computePlatformStats,
  consumeDailySearchQuota,
  consumeHiddenSearchUse,
  consumeHiddenSectionUse,
  createPayment,
  createPersonalBotRecord,
  createUserReport,
  deleteMovieById,
  deletePersonalBotRecord,
  deleteSponsorChannel,
  deleteVipPlan,
  expireOverduePremiums,
  findCategoryByIdOrName,
  findContentByFileUniqueId,
  findPersonalBotForError,
  findSupportRouteByMessage,
  findUserByIdOrUsername,
  finishContestAndAwardWinner,
  generateNextUniqueMovieCode,
  getActiveContest,
  getActivePremiumForUser,
  getAllRunnablePersonalBots,
  getAllUsers,
  getAuthorizedFounderIds,
  getBotBehaviors,
  getBotErrors,
  getBotOwnerDisplayHandle,
  getBotPageBySlugOrCommand,
  getBotPages,
  getBotSettings,
  getBotSubscriberUserIds,
  getBotTeamMemberByTelegramId,
  getBotTeamMembers,
  getCanonicalBotHandle,
  getCategories,
  getChannelScanCheckpoint,
  getChannels,
  getChildCategories,
  getContestMonthKey,
  getContestParticipants,
  getCreatedUserBots,
  getCustomButtons,
  getDailyReports,
  getEnrichedWatchHistory,
  getEpisodeByCode,
  getEpisodes,
  getExpiredActivePersonalBots,
  getExpiringPremiumUsersForReminder,
  getHiddenCategories,
  getHiddenMovieByCode,
  getHiddenSearchUsage,
  getHiddenSectionMovies,
  getHiddenSectionUsage,
  getImportChannels,
  getLatestContest,
  getManagedActiveVipSubscribers,
  getMonthKey,
  getMonthlyPopularMovies,
  getMovieByCode,
  getMovieRequestById,
  getMovieRequests,
  getMovies,
  getPaginatedEpisodes,
  getPayments,
  getPersonalBots,
  getPersonalBotTokenById,
  getPollingEnabled,
  getPremiumSubscribers,
  getPublicAdminSupportHandle,
  getRecentMoviesLastDays,
  getSeasons,
  getSupportRouteByToken,
  getTeamMemberByTelegramId,
  getTeamMembers,
  getTrueFounderUserId,
  getTopReferrers,
  getUserById,
  getUserContestCount,
  getUserReferralBalance,
  getUserReports,
  getUserSubscriptionTier,
  VIP_REFERRAL_REQUIRED,
  VIP_REFERRAL_REWARD_DAYS,
  getVipPlans,
  getVipUserIds,
  getVisibleTeamMembers,
  getVisibleTopLevelCategories,
  grantPremium,
  hasBotStaffPermission,
  hasMovieFileUniqueId,
  hasStaffPermission,
  HIDDEN_FREE_TRIAL_LIMIT,
  HIDDEN_SESSION_TIMEOUT_MS,
  incrementMovieSearch,
  incrementMovieView,
  isAuthorizedFounderId,
  isContestEnrolled,
  enrollUserInContest,
  isFounderElevationActive,
  isLockedByFounder,
  isMovieSerialPromptSuppressed,
  isScopedHiddenCode,
  listBotAdminChannels,
  setMoviePosterFileId,
  isTrueFounder,
  isUserPremium,
  logToFile,
  markDailyReportSent,
  markNotificationOnce,
  parseEpisodeHint,
  parseStructuredMovieCaption,
  pickActiveAdAndTrack,
  promotePendingContestReferrals,
  recordBotError,
  recordContestReferral,
  recordFounderDirective,
  recordPendingContestReferral,
  confirmWatchHistory,
  dedupeRepeatedTitlePrefix,
  inferAccurateMovieGenre,
  isCartoonOrMultfilmText,
  processAutoWatchConfirmations,
  recordWatchHistory,
  startAutoWatchSession,
  redactFounderMetadataForViewer,
  redeemReferralsForBotExtension,
  redeemReferralsForVipReward,
  removeAuthorizedFounderId,
  removeBotTeamMemberById,
  removeTeamMemberById,
  renameCategory,
  reorganizeAndCleanCatalog,
  replaceAdminMember,
  replaceBotAdminMember,
  resolveBotError,
  resolveBotErrorsByBotId,
  resolveModerationItem,
  revokePremium,
  clearBackupExportHistory,
  getBackupExportConfig,
  getMoviesForBot,
  isItemExportedToBackup,
  markItemExportedToBackup,
  revokeUserBotMembership,
  setBackupExportConfig,
  syncPersonalBotMovieToMain,
  rewriteBotMentionsAndLinks,
  sanitizeHttpUrl,
  sanitizeMovieGenre,
  saveSupportRoute,
  searchCatalogMovies,
  stripImportSpamDescription,
  setCategoryHidden,
  setChannelScanCheckpoint,
  setFounderElevation,
  setFounderStealthRole,
  setImportChannelApproval,
  setMovieCategoryDirect,
  setMovieSerialPromptDecision,
  setPersonalBotActive,
  setPollingEnabled,
  setSozlashSessionActive,
  smartUpsertMovieOrPart,
  startMonthlyContest,
  stopMonthlyContest,
  updateCategory,
  isBareNumericOrTrivialTitle,
  renameMovieOrEpisode,
  resolveMovieFranchisePartMeta,
  splitPrimaryAndParentheticalOriginalTitle,
  stripEpisodeNumberPrefix,
  stripMovieTitleNoise,
  suggestNormalizedMovieTitle,
  toggleFavorite,
  toggleUserBlock,
  touchPersonalBotStarted,
  trackAdClick,
  transferBotOwnership,
  transferOwnership,
  transferTrueFounder,
  updateBotMemberPermissions,
  updateBotSettings,
  updateMemberPermissions,
  updateMovieRequestStatus,
  updatePaymentStatus,
  updatePersonalBotRuntimeStatus,
  updateStaffUsername,
  updateVipPlanDetails,
  upsertBotSubscriber,
  upsertImportChannel,
  upsertMovie,
  upsertPendingImportChannel,
  upsertSponsorChannel,
  upsertUser,
  upsertVipPlan,
  deleteGroupGate,
  getGroupGate,
  hasUserStartedBot,
  isGroupMemberVerified,
  listGroupGates,
  markGroupMemberVerified,
  markUserStartedBot,
  replaceMovieVideo,
  revokeGroupMemberVerified,
  toggleGroupGate,
  upsertGroupGate,
  type BatchEpisodeInputItem,
  type ContestParticipant,
  type ContestRecord,
  getDb,
} from "./database.ts";
import {
  buildMissingMoviesReport,
  castWatchPollVote,
  claimDailyGiftBox,
  createWatchPoll,
  deleteWatchBookmark,
  checkAndAwardBiMonthlyPassportRewards,
  getBiMonthlyViewerLeaderboard,
  getDailyGiftBoxTitle,
  getKinoPassport,
  getMonthlyViewerLeaderboard,
  getUserSubscriptions,
  getWatchBookmark,
  getWatchPollView,
  isSubscribedToMovie,
  listSubscribersForNewMedia,
  listWatchBookmarks,
  parseBookmarkInputText,
  saveWatchBookmark,
  SUBSCRIPTION_GENRES,
  toggleGenreSubscription,
  toggleMovieSubscription,
  type WatchPollView,
} from "./engagement.ts";
import {
  checkImportedSequelsOnInternet,
  classifyAndNormalizeUploadedMedia,
  identifyTitleFromVideoThumbnail,
  lookupAccurateMovieMetadataOnInternet,
  registerAiBroadcastDispatcher,
  runFullCatalogAiCleanup,
  runUnifiedAiTurn,
  type ReplyContext,
  type SmartMediaClassification,
  type UnifiedAiResponse,
} from "./ai.ts";
import { PUBLIC_BOT_COMMANDS } from "../src/data/commandsRegistry.ts";
import {
  formatTashkentDateTime,
  getCloudBackupStatus,
  restoreDatabaseFromBuffer,
  scheduleCloudSync,
  sendTelegramDatabaseBackup,
  syncSnapshotToCloud,
} from "./cloudBackup.ts";
import {
  buildCompactUzbekReportText,
  formatRemainingTrashTimeUz,
  getActiveGlobalTrashBatch,
  getLatestUserHistoryTrash,
  getRecoveryArchiveSnapshot,
  getTrashBatchSnapshot,
  listFounderRecoveryArchives,
  listGlobalTrashBatches,
  moveGlobalMoviesAndHistoryToTrash,
  moveUserWatchHistoryToTrash,
  processDueTrashBatches,
  restoreFromGlobalTrashOrArchive,
  restoreFromUploadedArchiveJson,
  restoreUserWatchHistoryFromTrash,
  saveFounderRecoveryArchive,
} from "./trashArchive.ts";
import {
  addGroupForceTarget,
  buildGroupSetupGuideHtml,
  buildJoinRequestGuideHtml,
  classifyGroupMessageViolation,
  clearGroupPenalty,
  countAllPendingJoinRequests,
  cycleJoinRequestChatMode,
  evaluateGroupPenaltyStatus,
  getActiveGroupPenalty,
  getGroupControlSettings,
  getGroupInviteCount,
  getJoinRequestChat,
  getPendingJoinRequestById,
  incrementJoinRequestCounter,
  issueGroupPenalty,
  listGroupForceTargets,
  listJoinRequestChats,
  listPendingJoinRequests,
  markJoinRequestDecided,
  normalizeTargetChatRef,
  recordGroupInvite,
  removeGroupForceTargetById,
  removeGroupForceTargetByRef,
  updateGroupControlSettings,
  upsertJoinRequestChat,
  upsertPendingJoinRequest,
  type GroupForceTarget,
} from "./groupControl.ts";
import {
  downloadRemoteFileToDisk,
  extractVideoKeyframesAndAudio,
  identifyMediaWithGemini,
  removeTempDirSafe,
} from "./mediaTools.ts";
import {
  advanceGroupQuiz,
  answerGroupQuiz,
  handleCatalogGameAction,
  playGroupXoMove,
  renderGameCatalogMenu,
  renderGameDetailCard,
  renderGroupQuizMessage,
  renderGroupXoMessage,
  startCatalogGameSession,
  startGroupQuizSession,
  startGroupXoGame,
  type GroupGameFilter,
} from "./groupGames.ts";
import { DEFAULT_UZBEK_BANK_METHODS } from "../src/data/kinoSeed.ts";
import type {
  AdminPermissions,
  AdUnit,
  BotBlueprint,
  BotPageItem,
  BroadcastMessageType,
  BroadcastScope,
  EpisodeItem,
  MovieItem,
  MovieRequestItem,
  PaymentRecord,
  SponsorChannel,
  TelegramBotStatus,
  TelegramUserRecord,
  UzbekBankMethod,
} from "../src/types/kino.ts";

const ASSETS_IMAGES_DIR = path.resolve(process.cwd(), "src", "assets", "images");
const RUNTIME_WEBHOOK_SECRET = crypto.randomBytes(24).toString("hex");

let pollingActive = false;
let pollingAbortController: AbortController | null = null;
let pollingOffset = 0;
let lastBotError: string | null = null;
let cachedBotUsername = "";
let expirySweepInterval: ReturnType<typeof setInterval> | null = null;
let contestSweepInterval: ReturnType<typeof setInterval> | null = null;
let primaryBotWatchdogInterval: ReturnType<typeof setInterval> | null = null;
let primaryBotBootInFlight = false;
let primaryBotMetadataSynced = false;
let personalBotWatchdogInterval: ReturnType<typeof setInterval> | null = null;
let blindChatSweepInterval: ReturnType<typeof setInterval> | null = null;

// Personal bots active polling controllers keyed by botId
const personalBotWorkers = new Map<
  string,
  { abort: AbortController; offset: number; username: string }
>();

type UserDialogMode =
  | "idle"
  | "ai_chat"
  | "sozlash_ai"
  | "founder_add_target"
  | "founder_allow_add"
  | "awaiting_search"
  | "awaiting_request"
  | "awaiting_report_reason"
  | "awaiting_bot_token"
  | "awaiting_payment_receipt"
  | "awaiting_bot_payment_receipt"
  | "awaiting_admin_message"
  | "awaiting_user_reply"
  | "admin_set_username"
  | "admin_edit_card"
  | "admin_edit_bank"
  | "admin_edit_plan"
  | "admin_add_plan"
  | "admin_add_movie"
  | "admin_bulk_movies"
  | "admin_batch_episodes"
  | "admin_insert_slot_ep"
  | "admin_channel_add"
  | "admin_team_add"
  | "admin_team_swap"
  | "admin_transfer_owner"
  | "admin_pick_msg_user"
  | "admin_message_user"
  | "admin_broadcast"
  | "admin_broadcast_btn"
  | "admin_broadcast_btn_label"
  | "admin_broadcast_btn_url"
  | "admin_grant_vip"
  | "admin_revoke_vip"
  | "admin_revoke_vip_tier"
  | "admin_revoke_premium_tier"
  | "admin_cat_wiz_name"
  | "admin_cat_wiz_desc"
  | "admin_cat_rename"
  | "admin_movie_rename"
  | "admin_movie_replace_video"
  | "admin_movie_poster"
  | "awaiting_hidden_code"
  | "admin_hidden_upload"
  | "admin_hidden_poster"
  | "admin_backup_channel"
  | "awaiting_id_lookup"
  | "awaiting_movie_find"
  | "admin_group_force_target"
  | "awaiting_bookmark_input"
  | "bchat_appeal_reason";

interface PendingAdminVideoItem {
  fileId: string;
  fileUniqueId?: string;
  duration?: number;
  fileName?: string;
  caption?: string;
  thumbnailFileId?: string;
}

export type UserNavRoute =
  | { kind: "catalog" }
  | { kind: "category"; categoryId: string; sortBy: "new" | "views"; page: number }
  | { kind: "recent"; page: number }
  | { kind: "popular"; page: number }
  | { kind: "history"; page: number }
  | { kind: "favorites" }
  | { kind: "search"; query: string }
  | { kind: "series"; movieId: string }
  | { kind: "season"; movieId: string; season: number; page: number }
  | { kind: "movie"; code: string };

const userDialogModes = new Map<string, UserDialogMode>();
const userNavStacks = new Map<string, UserNavRoute[]>();
const pendingAdminVideo = new Map<number, PendingAdminVideoItem>();
const pendingAdminVideoQueue = new Map<number, PendingAdminVideoItem[]>();
const pendingAdminPosterFileId = new Map<number, string>();
const pendingAdminCategoryId = new Map<number, string>();
const pendingPaymentPlanId = new Map<number, string>();
const pendingBotExtPayment = new Map<number, { botId: string; planId: string }>();
const pendingReportCode = new Map<number, string>();
const pendingBlindChatAppealReportId = new Map<number, string>();
const aiBlindChatReviewInFlight = new Set<string>();
const pendingMovieRenameTarget = new Map<number, { movieId: string; episodeId?: string }>();
const pendingMovieReplaceTarget = new Map<number, string>();
const pendingMoviePosterTarget = new Map<number, string>();
const pendingBatchSeriesId = new Map<number, string>();
const pendingBatchEpisodeItems = new Map<number, BatchEpisodeInputItem[]>();
const pendingSlotTarget = new Map<
  number,
  { movieId: string; season: number; episodeNumber?: number }
>();
const pendingBroadcastDraft = new Map<
  number,
  {
    audience: "all" | "free" | "vip";
    scope?: BroadcastScope;
    targetChannelId?: string;
    title: string;
    message: string;
    messageType: BroadcastMessageType;
    fileId?: string;
    movieCode?: string;
    buttonText?: string;
    buttonUrl?: string;
  }
>();
const pendingVipTargetUser = new Map<number, { userId: number; label: string }>();
const pendingSwapTargetAdmin = new Map<number, number>();
const pendingStaffMessageTarget = new Map<number, number>();
const pendingStaffRequestId = new Map<number, string>();
const pendingGroupForceTargetChatId = new Map<number, string>();
const pendingBookmarkTarget = new Map<
  number,
  { movieCode: string; movieTitle: string; season: number; episode: number }
>();
const pendingUserReplyStaffId = new Map<number, number>();
const pendingBankEditId = new Map<number, string>();
const pendingPlanEditId = new Map<number, string>();
const pendingPlanCreateTier = new Map<number, "premium" | "vip">();
const pendingCatWizard = new Map<
  number,
  { parentId?: string | null; name?: string; description?: string }
>();
const pendingCatRenameId = new Map<number, string>();
const hiddenSectionUnlocked = new Map<string, number>();
const pendingHiddenPosterMovieId = new Map<number, string>();
const pendingHiddenUploadTarget = new Map<
  number,
  { categoryId: string; parentMovieId?: string }
>();

// Single active catalog/movie window tracker per (bot, chat) so old windows auto-close when a new one opens
const activeCatalogWindowMsgIds = new Map<string, number>();
const activeMovieCardMsgIds = new Map<string, number>();
const activeMovieVideoMsgIds = new Map<string, number>();

function deletePreviousTrackedMessage(
  store: Map<string, number>,
  token: string,
  chatId: number
): void {
  const key = `${token.slice(0, 12)}:${chatId}`;
  const prevMsgId = store.get(key);
  if (prevMsgId) {
    void callTelegramWithToken(token, "deleteMessage", {
      chat_id: chatId,
      message_id: prevMsgId,
    }).catch(() => undefined);
    store.delete(key);
  }
}

function recordTrackedMessage(
  store: Map<string, number>,
  token: string,
  chatId: number,
  messageId?: number
): void {
  if (!messageId) return;
  store.set(`${token.slice(0, 12)}:${chatId}`, messageId);
}

export async function sendTrackedCatalogMessage(
  token: string,
  chatId: number,
  method: "sendMessage" | "sendPhoto",
  payload: Record<string, unknown>
): Promise<{ message_id?: number } | null> {
  deletePreviousTrackedMessage(activeCatalogWindowMsgIds, token, chatId);
  const sent = await callTelegramWithToken<{ message_id?: number }>(token, method, payload);
  recordTrackedMessage(activeCatalogWindowMsgIds, token, chatId, sent?.message_id);
  return sent ?? null;
}

// Fast 60-second admin cache for group gatekeeping so non-admin messages delete instantaneously
const groupAdminCache = new Map<string, { isAdmin: boolean; expiresAt: number }>();

function getCachedGroupAdmin(chatId: number, userId: number): boolean | null {
  const entry = groupAdminCache.get(`${chatId}:${userId}`);
  if (!entry || Date.now() > entry.expiresAt) return null;
  return entry.isAdmin;
}

function setCachedGroupAdmin(chatId: number, userId: number, isAdmin: boolean): void {
  groupAdminCache.set(`${chatId}:${userId}`, {
    isAdmin,
    expiresAt: Date.now() + 60_000,
  });
}

// Backup / Export Channel active job tracker
const activeBackupExports = new Map<string, { stopRequested: boolean; running: boolean }>();

export async function muteBlockedUserAcrossGroups(
  token: string,
  userId: number
): Promise<void> {
  revokeUserBotMembership(userId);
  const gates = listGroupGates().filter((g) => g.isEnabled && g.chatType === "supergroup");
  for (const g of gates) {
    void muteUserInSupergroup(token, Number(g.chatId), userId).catch(() => undefined);
  }
}

async function sendAdminBackupHub(token: string, chatId: number): Promise<void> {
  const cfg = getBackupExportConfig();
  const isRunning = activeBackupExports.get("main")?.running === true;
  const mainMovies = getMovies(true).filter((m) => !m.isHiddenSection);
  let totalExportable = 0;
  for (const m of mainMovies) {
    const eps = getEpisodes(m.id, true).filter((e) => Boolean(e.videoFileId));
    if (eps.length > 0) totalExportable += eps.length;
    else if (m.telegramFileId) totalExportable += 1;
  }
  const text = [
    "💾 <b>Zaxira kanalga eksport</b>",
    "",
    `📡 Kanal: ${cfg.channelRef ? `<code>${escapeHtml(cfg.channelRef)}</code>` : "<i>Kiritilmagan</i>"}`,
    `♻️ Avto-eksport: <b>${cfg.autoEnabled ? "🟢 Yoqilgan" : "⚪ Öçirilgan"}</b>`,
    `🎬 Botdagi jami eksportbop fayllar: <b>${totalExportable} ta</b>`,
    `✅ Zaxira kanalga yuborilganlar: <b>${cfg.exportedCount} ta</b>`,
    isRunning ? "\n⏳ <b>Eksport jarayoni hozir faol ketmoqda...</b>" : "",
    "",
    "<i>Botdagi kinolar saqlanib qolişi uçun zaxira kanal linkini (yoki @username / -100... ID) kiritib, «▶️ START» tugmasini bosing.</i>",
  ]
    .filter(Boolean)
    .join("\n");

  const kb: Array<Array<Record<string, string>>> = [
    [{ text: "🔗 Kanal linkini kiritiş", callback_data: "adm:backup_set_channel" }],
  ];
  if (cfg.channelRef) {
    kb.push([
      isRunning
        ? { text: "⛔️ Eksportni töxtatiş", callback_data: "adm:backup_stop" }
        : { text: "▶️ START — Eksportni boşlaş", callback_data: "adm:backup_start" },
    ]);
    kb.push([
      {
        text: cfg.autoEnabled ? "♻️ Avto-eksportni öçiriş" : "♻️ Avto-eksportni yoqiş",
        callback_data: "adm:backup_toggle_auto",
      },
      { text: "🔄 Tarixni tozalash", callback_data: "adm:backup_reset" },
    ]);
  }
  kb.push([
    { text: "⬅️ Katalog vositalari", callback_data: "adm:catalog_tools" },
    { text: "🏠 Boşqaruv paneli", callback_data: "adm:home" },
  ]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: kb },
  });
}

function buildBackupCaption(movie: MovieItem, ep?: EpisodeItem): string {
  const titleLine = ep
    ? `🎬 <b>${escapeHtml(movie.title)}</b> — ${ep.season}-mavsum ${ep.episodeNumber}-qism`
    : `🎬 <b>${escapeHtml(movie.title)}</b>`;
  const code = ep?.code || movie.code;
  const parts = [
    titleLine,
    `🆔 Kod: <code>${escapeHtml(code)}</code>`,
    `🎭 Janr: ${escapeHtml(movie.genre || "Drama")} · 📅 ${movie.year} · 💎 ${escapeHtml(movie.quality)}`,
    ep?.title && ep.title !== `${ep.episodeNumber}-qism` ? `📝 ${escapeHtml(ep.title)}` : "",
    movie.description ? `\n${escapeHtml(movie.description.slice(0, 500))}` : "",
  ].filter(Boolean);
  return parts.join("\n").slice(0, 1000);
}

async function runBackupChannelExport(token: string, notifyChatId: number): Promise<void> {
  const cfg = getBackupExportConfig();
  if (!cfg.channelRef) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: notifyChatId,
      text: "⚠️ Avval zaxira kanal linkini kiriting.",
    }).catch(() => undefined);
    return;
  }
  if (activeBackupExports.get("main")?.running) return;
  const job = { stopRequested: false, running: true };
  activeBackupExports.set("main", job);

  const movies = getMovies(true).filter((m) => !m.isHiddenSection);
  const queue: Array<{ itemKey: string; movie: MovieItem; ep?: EpisodeItem; fileId: string }> = [];
  for (const m of movies) {
    const eps = getEpisodes(m.id, true).filter((e) => Boolean(e.videoFileId));
    if (eps.length > 0) {
      for (const ep of eps) {
        const key = `ep:${ep.id}`;
        if (!isItemExportedToBackup(key, cfg.channelRef)) {
          queue.push({ itemKey: key, movie: m, ep, fileId: ep.videoFileId! });
        }
      }
    } else if (m.telegramFileId) {
      const key = `mv:${m.id}`;
      if (!isItemExportedToBackup(key, cfg.channelRef)) {
        queue.push({ itemKey: key, movie: m, fileId: m.telegramFileId });
      }
    }
  }

  let statusMsgId: number | undefined;
  try {
    const init = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
      chat_id: notifyChatId,
      text: `💾 <b>Zaxira kanalga eksport boşlandi!</b>\n📡 Kanal: <code>${escapeHtml(cfg.channelRef)}</code>\n📦 Yuboriladi: <b>${queue.length} ta</b>`,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [[{ text: "⛔️ Töxtatiş", callback_data: "adm:backup_stop" }]],
      },
    });
    statusMsgId = init?.message_id;
  } catch {
    statusMsgId = undefined;
  }

  let exported = 0;
  let failed = 0;
  try {
    for (let i = 0; i < queue.length; i++) {
      if (job.stopRequested) break;
      const item = queue[i];
      const res = await callTelegramForImportWithRetry<{ message_id?: number }>(
        token,
        "sendVideo",
        {
          chat_id: cfg.channelRef,
          video: item.fileId,
          caption: buildBackupCaption(item.movie, item.ep),
          parse_mode: "HTML",
          supports_streaming: true,
        },
        4
      );
      if (res.ok) {
        markItemExportedToBackup({
          itemKey: item.itemKey,
          movieId: item.movie.id,
          episodeId: item.ep?.id,
          channelRef: cfg.channelRef,
          telegramMessageId: res.result?.message_id,
        });
        exported += 1;
      } else {
        failed += 1;
      }
      if (statusMsgId && (i + 1) % 5 === 0) {
        void callTelegramWithToken(token, "editMessageText", {
          chat_id: notifyChatId,
          message_id: statusMsgId,
          text: `💾 <b>Zaxira kanalga eksport ketmoqda...</b>\n📊 ${i + 1} / ${queue.length} · ✅ ${exported} · ❌ ${failed}`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "⛔️ Töxtatiş", callback_data: "adm:backup_stop" }]],
          },
        }).catch(() => undefined);
      }
      await new Promise((r) => setTimeout(r, 350));
    }
  } finally {
    job.running = false;
    activeBackupExports.delete("main");
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: notifyChatId,
    text: [
      job.stopRequested ? "⛔️ <b>Eksport töxtatildi.</b>" : "✅ <b>Zaxira kanalga eksport yakunlandi!</b>",
      `📡 Kanal: <code>${escapeHtml(cfg.channelRef)}</code>`,
      `✅ Yuborildi: <b>${exported} ta</b>`,
      failed > 0 ? `❌ Xatolik: <b>${failed} ta</b> (bot kanalda admin ekanini tekşiring)` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[{ text: "💾 Zaxira paneli", callback_data: "adm:backup_hub" }]],
    },
  }).catch(() => undefined);
}

async function maybeAutoExportMovieToBackup(
  token: string,
  movie: MovieItem,
  ep?: EpisodeItem
): Promise<void> {
  const cfg = getBackupExportConfig();
  if (!cfg.autoEnabled || !cfg.channelRef || movie.isHiddenSection) return;
  const fileId = ep?.videoFileId || movie.telegramFileId;
  if (!fileId) return;
  const itemKey = ep ? `ep:${ep.id}` : `mv:${movie.id}`;
  if (isItemExportedToBackup(itemKey, cfg.channelRef)) return;
  const res = await callTelegramForImportWithRetry<{ message_id?: number }>(
    token,
    "sendVideo",
    {
      chat_id: cfg.channelRef,
      video: fileId,
      caption: buildBackupCaption(movie, ep),
      parse_mode: "HTML",
      supports_streaming: true,
    },
    3
  );
  if (res.ok) {
    markItemExportedToBackup({
      itemKey,
      movieId: movie.id,
      episodeId: ep?.id,
      channelRef: cfg.channelRef,
      telegramMessageId: res.result?.message_id,
    });
  }
}

function isHiddenSessionActive(mKey: string): boolean {
  const openedAt = hiddenSectionUnlocked.get(mKey);
  if (!openedAt) return false;
  if (Date.now() - openedAt >= HIDDEN_SESSION_TIMEOUT_MS) {
    hiddenSectionUnlocked.delete(mKey);
    if (userDialogModes.get(mKey) === "awaiting_hidden_code") {
      userDialogModes.set(mKey, "idle");
    }
    return false;
  }
  return true;
}

function openHiddenSession(mKey: string): number {
  const now = Date.now();
  hiddenSectionUnlocked.set(mKey, now);
  return now;
}

function getHiddenRemainingMinutes(mKey: string): number {
  const openedAt = hiddenSectionUnlocked.get(mKey);
  if (!openedAt) return 25;
  const remMs = Math.max(0, HIDDEN_SESSION_TIMEOUT_MS - (Date.now() - openedAt));
  return Math.max(1, Math.ceil(remMs / 60_000));
}

export function getHiddenSessionInfo(userId: number): {
  active: boolean;
  openedAt: number | null;
  expiresAt: number | null;
  remainingMs: number;
  expired: boolean;
} {
  if (!Number.isFinite(userId) || userId <= 0) {
    return { active: false, openedAt: null, expiresAt: null, remainingMs: 0, expired: false };
  }
  const mKey = modeKey("primary", userId);
  const openedAt = hiddenSectionUnlocked.get(mKey);
  if (!openedAt) {
    return { active: false, openedAt: null, expiresAt: null, remainingMs: 0, expired: false };
  }
  const expiresAt = openedAt + HIDDEN_SESSION_TIMEOUT_MS;
  const remainingMs = Math.max(0, expiresAt - Date.now());
  if (remainingMs <= 0) {
    hiddenSectionUnlocked.delete(mKey);
    if (userDialogModes.get(mKey) === "awaiting_hidden_code") {
      userDialogModes.set(mKey, "idle");
    }
    return { active: false, openedAt: null, expiresAt, remainingMs: 0, expired: true };
  }
  return { active: true, openedAt, expiresAt, remainingMs, expired: false };
}
const activeUploadBatchMsg = new Map<
  number,
  {
    messageId: number;
    movieId: string;
    title: string;
    code: string;
    categoryId: string;
    genre: string;
    epLabels: string[];
    needsSerialConfirm: boolean;
    serialReason?: string;
    updatedAt: number;
  }
>();
const pendingQueueBatchMsg = new Map<
  number,
  { messageId: number; updatedAt: number }
>();
const pendingPremiumSelection = new Map<
  number,
  { tier: "free" | "premium" | "vip"; planId: string }
>();
const activeChannelScanLocks = new Set<string>();

function scheduleTelegramAutoDelete(
  token: string,
  chatId: number,
  messageId: number | undefined,
  delayMs: number
): void {
  if (!messageId || !Number.isFinite(delayMs) || delayMs <= 0) return;
  const timer = setTimeout(() => {
    void callTelegramWithToken(token, "deleteMessage", {
      chat_id: chatId,
      message_id: messageId,
    }).catch(() => undefined);
  }, delayMs);
  timer.unref?.();
}

function scheduleImportedMediaCleanup(
  token: string,
  chatId: number,
  messageId: number | undefined,
  chatType?: string,
  _delayMs = 0
): void {
  if (!messageId) return;
  if (chatType && chatType !== "private") return;
  // Delete uploaded/forwarded video from private chat history IMMEDIATELY (0ms)!
  void callTelegramWithToken(token, "deleteMessage", {
    chat_id: chatId,
    message_id: messageId,
  }).catch(() => {
    // One short retry in case Telegram momentarily rate-limits a burst
    scheduleTelegramAutoDelete(token, chatId, messageId, 1200);
  });
}

function renderWatchPollMessage(
  poll: WatchPollView,
  botHandle?: string
): { text: string; reply_markup: { inline_keyboard: Array<Array<Record<string, unknown>>> } } {
  const handle = (botHandle || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
  const lines = [
    `👥 <b>Birgalikda köriş — qaysi filmni tanlaymiz?</b>`,
    `<i>${escapeHtml(poll.creatorName)} so‘rovnoma yaratdi · Jami ovozlar: ${poll.totalVotes}</i>`,
    "",
  ];
  const rows: Array<Array<Record<string, unknown>>> = [];
  for (const opt of poll.options) {
    const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
    const filled = Math.round(pct / 12.5);
    const bar = "▰".repeat(Math.min(8, filled)) + "▱".repeat(Math.max(0, 8 - filled));
    lines.push(`🎬 <b>${escapeHtml(opt.title)}</b> (${opt.year})`);
    lines.push(`${bar} ${pct}% (${opt.votes} ovoz)`);
    rows.push([
      {
        text: `👍 ${opt.title} (${opt.votes})`,
        callback_data: `vote:${poll.id}:${opt.movieCode}`,
      },
    ]);
  }
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    `https://t.me/${handle}?start=poll_${poll.id}`
  )}&text=${encodeURIComponent("🍿 Bugun keçasiga qaysi filmni birga köramiz? Ovoz bering!")}`;
  rows.push([{ text: "📤 Döstlarga yuboriş (ovoz yig‘iş)", url: shareUrl }]);
  rows.push([
    { text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);
  return {
    text: lines.join("\n"),
    reply_markup: { inline_keyboard: rows },
  };
}

async function enrichMovieGenreAndNotify(
  token: string,
  movie: MovieItem,
  isNewEpisode: boolean,
  epLabel?: string
): Promise<void> {
  let activeMovie = movie;
  try {
    const currentClean = sanitizeMovieGenre(movie.genre);
    const needsLookup =
      !currentClean ||
      /^(?:kino|film|serial|boshqa|boshqalar|boşqa|noma.?lum|video|premyera|premera)$/i.test(currentClean) ||
      isCartoonOrMultfilmText(`${movie.title} ${movie.description || ""}`);
    if (needsLookup && !isNewEpisode) {
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;
      const posterFileId = movie.posterFileId;
      if (posterFileId && !posterFileId.startsWith("http")) {
        try {
          const info = await callTelegramWithToken<{ file_path?: string; file_size?: number }>(
            token,
            "getFile",
            { file_id: posterFileId }
          );
          if (info?.file_path && (info.file_size || 0) <= 4 * 1024 * 1024) {
            const resp = await fetch(`https://api.telegram.org/file/bot${token}/${info.file_path}`);
            if (resp.ok) {
              const buf = Buffer.from(await resp.arrayBuffer());
              imageBase64 = buf.toString("base64");
              imageMimeType = info.file_path.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
            }
          }
        } catch {
          // Non-blocking vision fetch
        }
      }
      const online = await lookupAccurateMovieMetadataOnInternet({
        title: movie.title,
        year: movie.year,
        categoryId: movie.categoryId,
        description: movie.description,
        imageBase64,
        imageMimeType,
      });
      if (online?.genre || online?.categoryId) {
        const db = getDb();
        const nextCat =
          online.categoryId &&
          (online.categoryId === "multfilm" ||
            online.categoryId === "anime" ||
            online.categoryId === "serial" ||
            online.categoryId === "kino")
            ? online.categoryId
            : isCartoonOrMultfilmText(`${movie.title} ${movie.description || ""} ${online.genre || ""}`)
              ? "multfilm"
              : movie.categoryId;
        const nextGenre = inferAccurateMovieGenre(movie.title, online.genre || movie.genre, nextCat);
        const nextYear = online.year || movie.year;
        db.prepare("UPDATE movies SET category_id = ?, genre = ?, year = ?, updated_at = ? WHERE id = ?").run(
          nextCat,
          nextGenre,
          nextYear,
          Date.now(),
          movie.id
        );
        activeMovie = { ...movie, categoryId: nextCat, genre: nextGenre, year: nextYear };
        scheduleCloudSync();
      }
    }
  } catch {
    // Non-blocking enrichment
  }
  await notifySubscribersForNewMedia(token, activeMovie, isNewEpisode, epLabel);
}

async function notifySubscribersForNewMedia(
  token: string,
  movie: MovieItem,
  isNewEpisode: boolean,
  epLabel?: string
): Promise<void> {
  try {
    const userIds = listSubscribersForNewMedia(movie, isNewEpisode).slice(0, 60);
    if (userIds.length === 0) return;
    const text = isNewEpisode
      ? `🔔 <b>Yangi qism qöşildi!</b>\n\n🎬 <b>${escapeHtml(movie.title)}</b>${epLabel ? ` — ${escapeHtml(epLabel)}` : ""}\nKod: <code>${escapeHtml(movie.code)}</code>`
      : `🔔 <b>Sevimli janringizda yangi film!</b>\n\n🎬 <b>${escapeHtml(movie.title)}</b> (${movie.year})\n🎭 ${escapeHtml(sanitizeMovieGenre(movie.genre))} · Kod: <code>${escapeHtml(movie.code)}</code>`;
    const reply_markup = {
      inline_keyboard: [[{ text: "▶️ Tomosha qilish", callback_data: `movie:${movie.code}` }]],
    };
    for (const uid of userIds) {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: uid,
        text,
        parse_mode: "HTML",
        reply_markup,
      }).catch(() => undefined);
    }
  } catch {
    // Non-blocking
  }
}

export function normalizeBroadcastButtonUrl(
  raw: string
): { kind: "url"; url: string } | { kind: "movie"; code: string } | null {
  let cleaned = raw.trim();
  if (!cleaned) return null;
  if (/^#?\d{1,6}$/.test(cleaned)) {
    return { kind: "movie", code: cleaned.replace(/^#/, "") };
  }
  cleaned = cleaned
    .replace(/^https\/\/+/i, "https://")
    .replace(/^http\/\/+/i, "http://");
  if (/^@[a-zA-Z0-9_]{3,64}$/.test(cleaned)) {
    return { kind: "url", url: `https://t.me/${cleaned.slice(1)}` };
  }
  if (/^(?:t\.me|telegram\.me)\//i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  const safe = sanitizeHttpUrl(cleaned);
  if (safe) return { kind: "url", url: safe };
  return null;
}

function isPublicExternalMiniAppUrl(url: string): boolean {
  const explicitWebUrl = (process.env.PUBLIC_WEB_URL || "").trim();
  if (
    explicitWebUrl &&
    /^https:\/\//i.test(explicitWebUrl) &&
    !/(localhost|127\.0\.0\.1|ais-dev-)/i.test(explicitWebUrl)
  ) {
    return /^https:\/\//i.test(url) && !/(localhost|127\.0\.0\.1|ais-dev-)/i.test(url);
  }
  return false;
}

function modeKey(botKey: string, userId: number): string {
  return `${botKey}:${userId}`;
}

export function pushUserNavRoute(mKey: string, route: UserNavRoute): void {
  const stack = userNavStacks.get(mKey) ?? [];
  const top = stack[stack.length - 1];
  if (top && JSON.stringify(top) === JSON.stringify(route)) return;
  stack.push(route);
  if (stack.length > 14) {
    stack.splice(0, stack.length - 14);
  }
  userNavStacks.set(mKey, stack);
}

export function popUserNavRoute(mKey: string): UserNavRoute | null {
  const stack = userNavStacks.get(mKey);
  if (!stack || stack.length === 0) return null;
  stack.pop();
  const prev = stack[stack.length - 1] ?? null;
  userNavStacks.set(mKey, stack);
  return prev;
}

export function replaceCurrentNavRoute(mKey: string, route: UserNavRoute): void {
  const stack = userNavStacks.get(mKey) ?? [];
  if (stack.length === 0) {
    stack.push(route);
  } else {
    stack[stack.length - 1] = route;
  }
  userNavStacks.set(mKey, stack);
}

export function clearUserNavStack(mKey: string): void {
  userNavStacks.delete(mKey);
}

export function isPrivateDevPreviewUrl(url: string): boolean {
  if (!url) return true;
  return /(localhost|127\.0\.0\.1|ais-dev-)/i.test(url);
}

export function resolvePublicAppUrl(): string {
  const raw = (
    process.env.PUBLIC_WEB_URL ||
    process.env.PUBLIC_APP_URL ||
    process.env.APP_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw;
  }
  return "http://localhost:3000";
}

export function buildTelegramProfileLink(
  userId: number,
  displayName: string,
  username?: string | null
): { htmlLink: string; url: string; cleanUsername?: string } {
  const safeName = escapeHtml((displayName || "Foydalanuvçi").trim() || "Foydalanuvçi");
  const cleanUsername = username ? username.replace(/^@/, "").trim() : "";
  const url = cleanUsername ? `https://t.me/${cleanUsername}` : `tg://user?id=${userId}`;
  const htmlLink = `<a href="${escapeHtml(url)}">${safeName}</a>`;
  return { htmlLink, url, cleanUsername: cleanUsername || undefined };
}

export function buildNewSubscriberNotificationPayload(params: {
  user: TelegramUserRecord;
  isPersonalBot?: boolean;
  referrerId?: number;
  memberNumber?: number;
}): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
} {
  const { user, isPersonalBot, referrerId, memberNumber } = params;
  const { htmlLink, url, cleanUsername } = buildTelegramProfileLink(
    user.id,
    user.firstName || "Foydalanuvçi",
    user.username
  );
  const resolvedNumber =
    typeof memberNumber === "number" && memberNumber > 0
      ? memberNumber
      : isPersonalBot
        ? undefined
        : computePlatformStats().totalUsers;
  const lines = [
    "🆕 <b>Yangi obunaçi qöşildi!</b>",
    "",
    `👤 Niki: ${htmlLink}${cleanUsername ? ` (@${escapeHtml(cleanUsername)})` : ""}`,
    `🆔 Telegram ID: <code>${user.id}</code>`,
    ...(referrerId && referrerId !== user.id ? [`🤝 Taklif qilgan ID: <code>${referrerId}</code>`] : []),
    ...(typeof resolvedNumber === "number"
      ? [`📊 Botning <b>${resolvedNumber}-a’zosi</b> bölib qöşildi`]
      : []),
  ];
  return {
    text: lines.join("\n"),
    inline_keyboard: [[{ text: "👤 Profilga ötiş", url }]],
  };
}

export function buildPublicMenuCommands(): Array<{ command: string; description: string }> {
  return PUBLIC_BOT_COMMANDS.filter((c) => c.category !== "Boşqaruv").map((c) => ({
    command: c.command.replace(/^\//, "").toLowerCase().slice(0, 32),
    description: c.purpose.slice(0, 240),
  }));
}

export function buildStaffMenuCommands(): Array<{ command: string; description: string }> {
  return PUBLIC_BOT_COMMANDS.map((c) => ({
    command: c.command.replace(/^\//, "").toLowerCase().slice(0, 32),
    description: c.purpose.slice(0, 240),
  }));
}

export async function syncTelegramMenuCommands(
  token: string,
  blueprint?: BotBlueprint
): Promise<void> {
  const publicCmds = buildPublicMenuCommands();
  const staffCmds = buildStaffMenuCommands();
  const staffIds = new Set<number>();
  if (blueprint?.id) {
    for (const m of getBotTeamMembers(blueprint.id)) {
      staffIds.add(m.telegramUserId);
    }
    if (blueprint.ownerUserId) staffIds.add(blueprint.ownerUserId);
  } else {
    for (const m of getTeamMembers()) {
      staffIds.add(m.telegramUserId);
    }
    for (const fId of getAuthorizedFounderIds()) {
      staffIds.add(fId);
    }
    const trueFounder = getTrueFounderUserId();
    if (trueFounder) staffIds.add(trueFounder);
  }
  await Promise.allSettled([
    // Private chats see public commands; ALL group/supergroup chats see ZERO bot commands!
    callTelegramWithToken(token, "setMyCommands", {
      commands: publicCmds,
      scope: { type: "all_private_chats" },
    }),
    callTelegramWithToken(token, "setMyCommands", {
      commands: GROUP_BOT_COMMANDS,
      scope: { type: "all_group_chats" },
    }),
    callTelegramWithToken(token, "setMyCommands", {
      commands: [],
      scope: { type: "all_chat_administrators" },
    }),
    callTelegramWithToken(token, "setMyCommands", {
      commands: [],
      scope: { type: "default" },
    }),
    ...Array.from(staffIds).map((uid) =>
      callTelegramWithToken(token, "setMyCommands", {
        commands: staffCmds,
        scope: { type: "chat", chat_id: uid },
      })
    ),
  ]);
}

async function notifyStaffNewSubscriber(
  token: string,
  userRecord: TelegramUserRecord,
  blueprint?: BotBlueprint,
  referrerId?: number
): Promise<void> {
  const recipientSet = new Set<number>();
  if (blueprint?.id) {
    for (const m of getBotTeamMembers(blueprint.id)) {
      if (m.role === "owner") recipientSet.add(m.telegramUserId);
    }
    if (recipientSet.size === 0 && blueprint.ownerUserId) {
      recipientSet.add(blueprint.ownerUserId);
    }
  } else {
    for (const m of getTeamMembers()) {
      if (m.role === "owner") recipientSet.add(m.telegramUserId);
    }
    for (const fId of getAuthorizedFounderIds()) {
      recipientSet.add(fId);
    }
    const trueFounder = getTrueFounderUserId();
    if (trueFounder) recipientSet.add(trueFounder);
  }
  recipientSet.delete(userRecord.id);
  if (recipientSet.size === 0) return;

  const memberNumber = blueprint?.id
    ? getBotSubscriberUserIds(blueprint.id).length
    : computePlatformStats().totalUsers;
  const payload = buildNewSubscriberNotificationPayload({
    user: userRecord,
    isPersonalBot: Boolean(blueprint?.id),
    referrerId,
    memberNumber,
  });
  for (const rid of recipientSet) {
    try {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: rid,
        text: payload.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: payload.inline_keyboard },
      });
    } catch {
      // Ignore delivery failure if recipient blocked bot or hasn't started
    }
  }
}

export function buildIdLookupKeyboard(): {
  keyboard: Array<Array<Record<string, unknown>>>;
  resize_keyboard: boolean;
  one_time_keyboard: boolean;
} {
  return {
    keyboard: [
      [
        {
          text: "👤 Foydalanuvçi tanlaş (ID)",
          request_users: {
            request_id: 7071,
            user_is_bot: false,
            max_quantity: 1,
            request_name: true,
            request_username: true,
          },
        },
        {
          text: "🤖 Bot tanlaş (ID)",
          request_users: {
            request_id: 7072,
            user_is_bot: true,
            max_quantity: 1,
            request_name: true,
            request_username: true,
          },
        },
      ],
      [{ text: "⬅️ Bekor qiliş" }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
  };
}

export function formatTelegramUserIdCard(params: {
  id: number;
  firstName?: string;
  lastName?: string;
  username?: string | null;
  sourceLabel?: string;
  typeLabel?: string;
}): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
} {
  const fullName = [params.firstName, params.lastName].filter(Boolean).join(" ").trim() || "Foydalanuvçi";
  const { htmlLink, url, cleanUsername } = buildTelegramProfileLink(
    params.id,
    fullName,
    params.username
  );
  const lines = [
    `🆔 <b>${escapeHtml(params.sourceLabel || "Telegram ID ma’lumoti")}</b>`,
    "",
    `👤 Niki: ${htmlLink}`,
    `🆔 ID raqami: <code>${params.id}</code>`,
    cleanUsername
      ? `🔗 Username: @${escapeHtml(cleanUsername)}`
      : "🔗 Username: <i>Örnatilmagan</i>",
    ...(params.typeLabel ? [`📌 Turi: <b>${escapeHtml(params.typeLabel)}</b>`] : []),
  ];
  return {
    text: lines.join("\n"),
    inline_keyboard: [[{ text: "👤 Profilga ötiş", url }]],
  };
}

async function sendIdLookupPrompt(token: string, chatId: number): Promise<void> {
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🆔 <b>ID qidiruv bölimi</b>",
      "",
      "Istalgan odam, begona profil yoki botning ID raqamini biliş uçun:",
      "1️⃣ Pastdagi <b>«👤 Foydalanuvçi tanlaş (ID)»</b> tugmasini bosing (botda bölmagan begona odamning ham ID raqamini körsatadi!).",
      "2️⃣ Yoki o‘sha odamdan kelgan istalgan xabarni bu yerga <b>Forward</b> qiling.",
      "3️⃣ Yoki <code>@username</code> yoxud <code>https://t.me/username</code> yuboring.",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: buildIdLookupKeyboard(),
  });
}

export function getWebhookSecret(): string {
  return process.env.TELEGRAM_WEBHOOK_SECRET || RUNTIME_WEBHOOK_SECRET;
}

export function verifyWebhookSecret(headerValue?: string): boolean {
  if (!headerValue) return false;
  const expected = getWebhookSecret();
  const a = Buffer.from(headerValue);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getBotToken(): string | null {
  const token =
    process.env.BOT_TOKEN?.trim() || process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token ? token : null;
}

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

const OUTGOING_TEXT_METHODS = new Set([
  "sendMessage",
  "editMessageText",
  "sendPhoto",
  "sendVideo",
  "sendDocument",
  "answerCallbackQuery",
]);

function getProtectedTelegramLiterals(): string[] {
  const settings = getBotSettings();
  const lits: string[] = [];
  if (settings.botName) lits.push(settings.botName);
  if (settings.welcomeMessage) lits.push(settings.welcomeMessage);
  for (const m of getMovies(true)) {
    if (m.title) lits.push(m.title);
    if (m.originalTitle) lits.push(m.originalTitle);
  }
  for (const p of getBotPages(false)) {
    if (p.title) lits.push(p.title);
    if (p.buttonLabel) lits.push(p.buttonLabel);
  }
  return lits;
}

function convertTelegramPayloadToNewUzbek(
  method: string,
  payload?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!payload || !OUTGOING_TEXT_METHODS.has(method)) return payload;
  const protectedLits = getProtectedTelegramLiterals();
  const next: Record<string, unknown> = { ...payload };
  if (typeof next.text === "string") {
    next.text = toNewUzbekTelegramHtml(next.text, protectedLits);
  }
  if (typeof next.caption === "string") {
    next.caption = toNewUzbekTelegramHtml(next.caption, protectedLits);
  }
  if (next.reply_markup && typeof next.reply_markup === "object") {
    const rm = { ...(next.reply_markup as Record<string, unknown>) };
    if (Array.isArray(rm.inline_keyboard)) {
      rm.inline_keyboard = rm.inline_keyboard.map((row) =>
        Array.isArray(row)
          ? row.map((btn) => {
              if (btn && typeof btn === "object" && typeof (btn as Record<string, unknown>).text === "string") {
                return {
                  ...(btn as Record<string, unknown>),
                  text: stripMarkdownArtifacts(
                    toNewUzbek(String((btn as Record<string, unknown>).text), protectedLits)
                  ),
                };
              }
              return btn;
            })
          : row
      );
    }
    if (Array.isArray(rm.keyboard)) {
      rm.keyboard = rm.keyboard.map((row) =>
        Array.isArray(row)
          ? row.map((btn) => {
              if (btn && typeof btn === "object" && typeof (btn as Record<string, unknown>).text === "string") {
                return {
                  ...(btn as Record<string, unknown>),
                  text: stripMarkdownArtifacts(
                    toNewUzbek(String((btn as Record<string, unknown>).text), protectedLits)
                  ),
                };
              }
              return btn;
            })
          : row
      );
    }
    next.reply_markup = rm;
  }
  return next;
}

export type TelegramButtonStyle = "primary" | "success" | "danger";
type ButtonStyleSlot = TelegramButtonStyle | undefined;

const B: TelegramButtonStyle = "primary";
const G: TelegramButtonStyle = "success";
const R: TelegramButtonStyle = "danger";
const N: ButtonStyleSlot = undefined;

/**
 * Cohesive daily-rotating button themes (Telegram Bot API 9.4 officially supports
 * "primary" blue, "success" green, "danger" red, and default neutral).
 * Every regular button in a menu shares ONE unified base color per day,
 * and selected/active buttons (marked with "● ") pop in a distinct contrasting color.
 * The persistent bottom Reply Keyboard stays clean & neutral.
 */
interface DailyCohesiveTheme {
  base: ButtonStyleSlot;
  selected: ButtonStyleSlot;
}

const DAILY_COHESIVE_THEMES: ReadonlyArray<DailyCohesiveTheme> = [
  { base: B, selected: G }, // Kök + Yaşil
  { base: G, selected: B }, // Yaşil + Kök
  { base: R, selected: N }, // Qizil + Neytral
  { base: N, selected: B }, // Neytral + Kök
  { base: B, selected: R }, // Kök + Qizil
  { base: G, selected: N }, // Yaşil + Neytral
  { base: R, selected: B }, // Qizil + Kök
  { base: N, selected: G }, // Neytral + Yaşil
  { base: B, selected: N }, // Kök + Neytral
  { base: G, selected: R }, // Yaşil + Qizil
  { base: R, selected: G }, // Qizil + Yaşil
  { base: N, selected: R }, // Neytral + Qizil
];

function getTashkentDayOfMonth(dateMs: number = Date.now()): number {
  const tashkentDate = new Date(dateMs + 5 * 3600_000);
  const day = tashkentDate.getUTCDate();
  return Math.max(1, Math.min(31, day));
}

export function getDailyButtonTheme(dayOverride?: number): DailyCohesiveTheme {
  const day =
    typeof dayOverride === "number" && Number.isFinite(dayOverride)
      ? ((Math.floor(dayOverride) - 1) % 31 + 31) % 31 + 1
      : getTashkentDayOfMonth();
  return DAILY_COHESIVE_THEMES[(day - 1) % DAILY_COHESIVE_THEMES.length];
}

function isSelectedButtonLabel(label: string): boolean {
  return /^(?:●|◉|•\s|\[✓\])/.test(label.trim());
}

function getSemanticButtonStyle(label: string): TelegramButtonStyle | undefined {
  if (!label) return undefined;
  if (/❌|🗑|bekor|öçir|o['‘’]chir|şikoyat|shikoyat|\brad\b|blok/iu.test(label)) {
    return R;
  }
  return undefined;
}

function styleButtonMatrix(
  rows: unknown[],
  _theme: DailyCohesiveTheme,
  respectSemantic: boolean,
  _dayOverride?: number
): unknown[] {
  // Clean neutral Telegram menus (user requested removing all rainbow colors):
  // - Selected / active buttons -> blue (primary)
  // - Delete / remove / reject / cancel buttons -> red (danger)
  // - All other buttons -> neutral native Telegram style (no color override)
  return rows.map((row) => {
    if (!Array.isArray(row)) return row;
    return row.map((btn) => {
      if (!btn || typeof btn !== "object") return btn;
      const btnObj = btn as Record<string, unknown>;
      const text = typeof btnObj.text === "string" ? btnObj.text : "";
      if (isSelectedButtonLabel(text) || btnObj.style === B) {
        return { ...btnObj, style: B };
      }
      if (btnObj.style === G) {
        return { ...btnObj, style: G };
      }
      if (respectSemantic && (getSemanticButtonStyle(text) === R || btnObj.style === R)) {
        return { ...btnObj, style: R };
      }
      if ("style" in btnObj) {
        const copy = { ...btnObj };
        delete copy.style;
        return copy;
      }
      return btnObj;
    });
  });
}

export function applyDailyButtonStyles(
  payload?: Record<string, unknown>,
  dayOverride?: number
): Record<string, unknown> | undefined {
  if (!payload || !payload.reply_markup || typeof payload.reply_markup !== "object") {
    return payload;
  }
  const theme = getDailyButtonTheme(dayOverride);
  const rm = { ...(payload.reply_markup as Record<string, unknown>) };
  let changed = false;

  if (Array.isArray(rm.inline_keyboard)) {
    rm.inline_keyboard = styleButtonMatrix(rm.inline_keyboard, theme, true, dayOverride);
    changed = true;
  }
  if (Array.isArray(rm.keyboard)) {
    rm.keyboard = styleButtonMatrix(rm.keyboard, theme, false, dayOverride);
    changed = true;
  }
  if (!changed) return payload;
  return { ...payload, reply_markup: rm };
}

function stripButtonStyles(
  payload?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!payload || !payload.reply_markup || typeof payload.reply_markup !== "object") {
    return payload;
  }
  const rm = { ...(payload.reply_markup as Record<string, unknown>) };
  const stripMatrix = (rows: unknown[]) =>
    rows.map((row) =>
      Array.isArray(row)
        ? row.map((btn) => {
            if (!btn || typeof btn !== "object") return btn;
            const copy = { ...(btn as Record<string, unknown>) };
            delete copy.style;
            return copy;
          })
        : row
    );
  if (Array.isArray(rm.inline_keyboard)) rm.inline_keyboard = stripMatrix(rm.inline_keyboard);
  if (Array.isArray(rm.keyboard)) rm.keyboard = stripMatrix(rm.keyboard);
  return { ...payload, reply_markup: rm };
}

export async function callTelegramWithToken<T>(
  token: string,
  method: string,
  payload?: Record<string, unknown>,
  signal?: AbortSignal
): Promise<T> {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const timeoutMs = method === "getUpdates" ? 25_000 : 12_000;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;
  const convertedPayload = convertTelegramPayloadToNewUzbek(method, payload);
  const formattedPayload = applyDailyButtonStyles(convertedPayload);
  const sendOnce = async (bodyPayload?: Record<string, unknown>) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: bodyPayload ? JSON.stringify(bodyPayload) : undefined,
      signal: combinedSignal,
    });
    return (await response.json()) as TelegramApiResponse<T>;
  };

  let data = await sendOnce(formattedPayload);
  if (
    (!data.ok || data.result === undefined) &&
    formattedPayload?.reply_markup &&
    /style|BUTTON_STYLE|unexpected/i.test(data.description || "")
  ) {
    data = await sendOnce(stripButtonStyles(formattedPayload));
  }
  if (!data.ok || data.result === undefined) {
    const desc = data.description || `Telegram API error (${method})`;
    const targetChatId = Number(payload?.chat_id);
    if (
      Number.isInteger(targetChatId) &&
      targetChatId > 0 &&
      /bot was blocked by the user|user is deactivated/i.test(desc)
    ) {
      const mainTok = getBotToken();
      if (mainTok && token === mainTok) {
        void muteBlockedUserAcrossGroups(mainTok, targetChatId).catch(() => undefined);
      } else {
        revokeUserBotMembership(targetChatId);
      }
    }
    throw new Error(desc);
  }
  return data.result;
}

async function downloadTelegramFileAsBase64(
  token: string,
  fileId: string
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const fileInfo = await callTelegramWithToken<{ file_path?: string }>(token, "getFile", {
      file_id: fileId,
    });
    if (!fileInfo?.file_path) return null;
    const fileUrl = `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
    const resp = await fetch(fileUrl, { signal: AbortSignal.timeout(12_000) });
    if (!resp.ok) return null;
    const arr = await resp.arrayBuffer();
    const base64 = Buffer.from(arr).toString("base64");
    const lowerPath = fileInfo.file_path.toLowerCase();
    const mimeType = lowerPath.endsWith(".png")
      ? "image/png"
      : lowerPath.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
    return { base64, mimeType };
  } catch (err) {
    logToFile(
      "WARN",
      `downloadTelegramFileAsBase64 failed: ${err instanceof Error ? err.message : String(err)}`
    );
    return null;
  }
}

async function getTelegramFileDownloadUrl(token: string, fileId: string): Promise<string | null> {
  try {
    const fileInfo = await callTelegramWithToken<{ file_path?: string }>(token, "getFile", {
      file_id: fileId,
    });
    if (!fileInfo?.file_path) return null;
    return `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
  } catch {
    return null;
  }
}

async function sendMovieFindPrompt(token: string, chatId: number) {
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🎯 <b>Kino / Serialni topiş</b>",
      "",
      "Kino yoki serialdan <b>rasm (skrinşot)</b> yoki <b>qisqa video parça</b> (20 MB gaça) yuboring.",
      "AI kadrlarni va ovozni tahlil qilib, internet qidiruvi yordamida aniq nomini topadi va katalogimizda bölsa darhol körsatadi!",
      "",
      "<i>Eslatma: Telegramdan uzatilgan istoriya (Story) videolarini Bot API bermaydi — oddiy video parça yoki skrinşot yuboring.</i>",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          { text: "🎬 Katalog", callback_data: "menu:catalog" },
          { text: "❌ Bekor qiliş", callback_data: "cancel_mode" },
        ],
        [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
      ],
    },
  });
}

async function handleIdentifyMediaFlow(params: {
  token: string;
  chatId: number;
  images?: Array<{ mimeType: string; base64: string }>;
  audio?: { mimeType: string; base64: string };
  captionHint?: string;
}): Promise<void> {
  const waitMsg = await callTelegramWithToken<{ message_id?: number }>(
    params.token,
    "sendMessage",
    {
      chat_id: params.chatId,
      text: "🔎 <b>Kadrlar tahlil qilinmoqda...</b>\n<i>Aniq kino yoki serial nomini qidiryapman.</i>",
      parse_mode: "HTML",
    }
  ).catch(() => null);

  const deleteWait = async () => {
    if (waitMsg?.message_id) {
      await callTelegramWithToken(params.token, "deleteMessage", {
        chat_id: params.chatId,
        message_id: waitMsg.message_id,
      }).catch(() => undefined);
    }
  };

  const res = await withTypingIndicator(params.token, params.chatId, () =>
    identifyMediaWithGemini({
      images: params.images,
      audio: params.audio,
      captionHint: params.captionHint,
    })
  );
  await deleteWait();

  if (!res.ok) {
    await callTelegramWithToken(params.token, "sendMessage", {
      chat_id: params.chatId,
      text: `⚠️ ${escapeHtml(res.error)}`,
      parse_mode: "HTML",
    });
    return;
  }

  const lines: string[] = ["🎯 <b>Aniqlash natijasi</b>", ""];
  if (res.movieTitle || res.originalTitle) {
    lines.push(
      `🎬 <b>Kino / Serial:</b> ${escapeHtml(res.movieTitle || res.originalTitle || "")}${
        res.originalTitle && res.movieTitle && res.originalTitle !== res.movieTitle
          ? ` (<i>${escapeHtml(res.originalTitle)}</i>)`
          : ""
      }`
    );
    if (res.year) lines.push(`📅 <b>Yil:</b> ${escapeHtml(res.year)}`);
    if (res.genre) lines.push(`🎭 <b>Janr:</b> ${escapeHtml(res.genre)}`);
  }
  lines.push(`📊 <b>Işonç darajasi:</b> ${escapeHtml(res.confidence)}`);
  if (res.explanation) {
    lines.push("", escapeHtml(res.explanation));
  }

  const inlineRows: Array<Array<{ text: string; callback_data?: string; url?: string }>> = [];

  const seenIds = new Set<string>();
  const catalogMatches: MovieItem[] = [];
  for (const q of [res.movieTitle, res.originalTitle]) {
    if (!q || q.trim().length < 2) continue;
    for (const m of searchCatalogMovies(q.trim(), false)) {
      if (!seenIds.has(m.id)) {
        seenIds.add(m.id);
        catalogMatches.push(m);
      }
      if (catalogMatches.length >= 4) break;
    }
    if (catalogMatches.length >= 4) break;
  }
  if (catalogMatches.length > 0) {
    lines.push("", "✅ <b>CINEROVA katalogimizda topildi!</b>");
    for (const m of catalogMatches) {
      inlineRows.push([{ text: `▶️ ${m.title}`, callback_data: `movie:${m.code}` }]);
    }
  } else if (res.movieTitle || res.originalTitle) {
    lines.push(
      "",
      "<i>Bu film hozirça katalogimizda yöq. Xohlasangiz «👤 Profil va Aloqa → 📝 Kino buyurtma» orqali söraşingiz mumkin.</i>"
    );
  }

  for (const src of res.sources.slice(0, 2)) {
    if (/^https?:\/\//i.test(src.url)) {
      inlineRows.push([{ text: `🔗 ${src.title ? src.title.slice(0, 32) : "Manba"}`, url: src.url }]);
    }
  }

  inlineRows.push([
    { text: "🎬 Katalog", callback_data: "menu:catalog" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  await callTelegramWithToken(params.token, "sendMessage", {
    chat_id: params.chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: inlineRows },
  });
}

async function handleClipIdentificationFromTelegramFile(params: {
  token: string;
  chatId: number;
  fileId: string;
  captionHint?: string;
  kind: "video" | "audio";
  ext: string;
}): Promise<void> {
  const fileUrl = await getTelegramFileDownloadUrl(params.token, params.fileId);
  if (!fileUrl) {
    await callTelegramWithToken(params.token, "sendMessage", {
      chat_id: params.chatId,
      text: "⚠️ Faylni Telegram serveridan olib bölmadi. Qisqaroq parça (20 MB dan kiçik) yuborib köring.",
    });
    return;
  }
  const tmpDir = path.join(
    fs.existsSync("/tmp") ? "/tmp" : process.cwd(),
    `cinerova-tgclip-${crypto.randomUUID()}`
  );
  fs.mkdirSync(tmpDir, { recursive: true });
  const localPath = path.join(tmpDir, `clip.${params.ext}`);
  try {
    const dl = await downloadRemoteFileToDisk(fileUrl, localPath);
    if (!dl.ok) {
      await callTelegramWithToken(params.token, "sendMessage", {
        chat_id: params.chatId,
        text: `⚠️ ${escapeHtml(dl.error)}`,
        parse_mode: "HTML",
      });
      return;
    }
    if (params.kind === "audio") {
      const buf = fs.readFileSync(localPath);
      const mime =
        params.ext === "ogg"
          ? "audio/ogg"
          : params.ext === "m4a"
            ? "audio/mp4"
            : "audio/mpeg";
      await handleIdentifyMediaFlow({
        token: params.token,
        chatId: params.chatId,
        audio: { mimeType: mime, base64: buf.toString("base64") },
        captionHint: params.captionHint,
      });
      return;
    }
    const features = await extractVideoKeyframesAndAudio(localPath);
    try {
      await handleIdentifyMediaFlow({
        token: params.token,
        chatId: params.chatId,
        images: features.frames,
        audio: features.audio,
        captionHint: params.captionHint,
      });
    } finally {
      features.cleanup();
    }
  } finally {
    removeTempDirSafe(tmpDir);
  }
}

const chatUpdateQueues = new Map<string, Promise<void>>();

function enqueueTelegramUpdate(
  queueKey: string,
  fn: () => Promise<void>
): void {
  const prev = chatUpdateQueues.get(queueKey) ?? Promise.resolve();
  const next = prev.then(fn, fn).finally(() => {
    if (chatUpdateQueues.get(queueKey) === next) {
      chatUpdateQueues.delete(queueKey);
    }
  });
  chatUpdateQueues.set(queueKey, next);
}

async function withTypingIndicator<T>(
  token: string,
  chatId: number,
  fn: () => Promise<T>
): Promise<T> {
  const sendTyping = () =>
    callTelegramWithToken(token, "sendChatAction", {
      chat_id: chatId,
      action: "typing",
    }).catch(() => undefined);
  void sendTyping();
  const timer = setInterval(() => {
    void sendTyping();
  }, 4000);
  try {
    return await fn();
  } finally {
    clearInterval(timer);
  }
}

async function callTelegram<T>(
  method: string,
  payload?: Record<string, unknown>,
  signal?: AbortSignal,
  tokenOverride?: string
): Promise<T> {
  const token = tokenOverride || getBotToken();
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN_MISSING");
  }
  return callTelegramWithToken<T>(token, method, payload, signal);
}

export async function verifyTelegramBotToken(token: string): Promise<{
  id: number;
  firstName: string;
  username: string;
}> {
  const clean = token.trim();
  if (!/^\d{6,14}:[A-Za-z0-9_-]{20,}$/.test(clean)) {
    throw new Error("Bot tokeni formati noto‘g‘ri. @BotFather bergan tokenni kiriting.");
  }
  const me = await callTelegramWithToken<{
    id: number;
    first_name: string;
    username?: string;
    is_bot?: boolean;
  }>(clean, "getMe");
  if (!me.username) {
    throw new Error("Bot username aniqlanmadi.");
  }
  return {
    id: me.id,
    firstName: me.first_name,
    username: `@${me.username}`,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function resolveSafeAssetFile(assetUrl?: string): string | null {
  if (!assetUrl || !assetUrl.startsWith("/src/assets/images/")) {
    return null;
  }
  const filename = path.basename(assetUrl);
  const resolved = path.resolve(ASSETS_IMAGES_DIR, filename);
  if (!resolved.startsWith(ASSETS_IMAGES_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return resolved;
}

function categoryNameUz(categoryId: string): string {
  if (categoryId === "serial") return "Serial";
  if (categoryId === "multfilm") return "Multfilm";
  if (categoryId === "boshqa") return "Boshqa";
  return "Kino";
}

async function sendLocalPhoto(
  token: string,
  chatId: number,
  assetPath: string,
  caption: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  const res = await sendLocalPhotoGetId(token, chatId, assetPath, caption, replyMarkup);
  return res.ok;
}

async function sendLocalPhotoGetId(
  token: string,
  chatId: number,
  assetPath: string,
  caption: string,
  replyMarkup?: Record<string, unknown>
): Promise<{ ok: boolean; messageId?: number }> {
  try {
    const fileBuffer = fs.readFileSync(assetPath);
    const converted = convertTelegramPayloadToNewUzbek("sendPhoto", {
      caption,
      reply_markup: replyMarkup,
    });
    const form = new FormData();
    form.append("chat_id", String(chatId));
    form.append(
      "photo",
      new Blob([fileBuffer], { type: "image/jpeg" }),
      path.basename(assetPath)
    );
    form.append("caption", String(converted?.caption ?? caption));
    form.append("parse_mode", "HTML");
    if (converted?.reply_markup) {
      form.append("reply_markup", JSON.stringify(converted.reply_markup));
    }
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: "POST",
      body: form,
    });
    const parsed = (await resp.json()) as TelegramApiResponse<{ message_id?: number }>;
    return { ok: Boolean(parsed.ok), messageId: parsed.result?.message_id };
  } catch {
    return { ok: false };
  }
}

const LEGACY_BUTTON_ALIASES: Record<string, string[]> = {
  "🎬 Katalog": ["🎬 Katalog (Filmlar)", "🎬 Kino katalogi"],
  "🔎 Qidiriş": ["🔎 Kod / Nom qidiriş", "🔎 Kino qidirish", "🔎 Kino qidiriş"],
  "👑 Premium": ["👑 Premium obuna", "👑 Premium imkoniyatlar"],
  "👤 Profil va Aloqa": [
    "👤 Profilim va Hisob",
    "👤 Profilim",
    "ℹ️ Yordam va Aloqa",
    "⚙️ Sozlamalar",
  ],
};

export function buildAdminContactButton(blueprintSupport?: string): Record<string, string> {
  const handle = getPublicAdminSupportHandle(blueprintSupport).replace(/^@/, "").trim();
  if (handle) {
    return { text: "💬 Administratorga yoziş", url: `https://t.me/${handle}` };
  }
  return { text: "💬 Administratorga yoziş", callback_data: "contact_admin" };
}

export function buildMainReplyKeyboard(
  isStaff: boolean,
  isPersonalBot = false,
  userId?: number
) {
  const behaviors = getBotBehaviors();
  const ovMap = new Map(
    Object.entries(behaviors.buttonOverrides || {}).map(([k, v]) => [
      normalizeUzbekForMatch(k),
      v,
    ])
  );
  const hiddenSet = new Set(
    (behaviors.hiddenReplyButtons || [])
      .map((s) => normalizeUzbekForMatch(s))
      .filter(Boolean)
  );
  const lbl = (def: string) => {
    const direct = ovMap.get(normalizeUzbekForMatch(def));
    if (direct) return direct;
    for (const alias of LEGACY_BUTTON_ALIASES[def] || []) {
      const aliased = ovMap.get(normalizeUzbekForMatch(alias));
      if (aliased) return aliased;
    }
    return def;
  };
  const visible = (def: string) => {
    if (
      isPersonalBot &&
      (normalizeUzbekForMatch(def) === normalizeUzbekForMatch("🤖 Şaxsiy bot oçiş") ||
        normalizeUzbekForMatch(def).includes("shaxsiy bot"))
    ) {
      return false;
    }
    const labelText = lbl(def);
    if (
      hiddenSet.has(normalizeUzbekForMatch(def)) ||
      hiddenSet.has(normalizeUzbekForMatch(labelText))
    ) {
      return false;
    }
    const aliases = LEGACY_BUTTON_ALIASES[def] || [];
    if (aliases.length > 0 && aliases.some((a) => hiddenSet.has(normalizeUzbekForMatch(a)))) {
      return false;
    }
    return true;
  };

  const baseRows: string[][] = [
    ["🎬 Katalog", "🔎 Qidiriş"],
    ["❤️ Sevimlilar", "📜 Köriş tarixi"],
    ["👑 Premium", "👤 Profil va Aloqa"],
    ["🤖 AI Yordamçi", "📊 Statistika"],
    ["♟ Öyinlar va Çat", "🤖 Şaxsiy bot oçiş"],
    ["✨ İmkoniyatlar", "🎁 Referal (VIP)"],
  ];

  const rows: Array<Array<{ text: string; web_app?: { url: string } }>> = [];
  for (const r of baseRows) {
    const filtered = r.filter(visible).map((def) => ({ text: lbl(def) }));
    if (filtered.length > 0) rows.push(filtered);
  }

  const replyPages = getBotPages(true).filter(
    (p) =>
      (p.menuPlacement === "reply_keyboard" || p.menuPlacement === "both") &&
      !hiddenSet.has(normalizeUzbekForMatch(p.buttonLabel)) &&
      !hiddenSet.has(normalizeUzbekForMatch(p.slug)) &&
      !(isPersonalBot && /personal_bots|shaxsiy/i.test(p.slug))
  );
  for (let i = 0; i < replyPages.length; i += 2) {
    rows.push(replyPages.slice(i, i + 2).map((p) => ({ text: p.buttonLabel })));
  }

  if (isStaff) {
    rows.push([{ text: lbl("🛡 Boşqaruv paneli") }]);
  }
  return {
    keyboard: rows,
    resize_keyboard: true,
  };
}

async function sendBotPage(
  token: string,
  chatId: number,
  page: BotPageItem
): Promise<void> {
  const inlineRows: Array<Array<Record<string, string>>> = [];
  for (const btn of page.buttons) {
    if (btn.type === "url") {
      const safe = sanitizeHttpUrl(btn.value);
      if (safe) {
        inlineRows.push([{ text: btn.label, url: safe }]);
      }
    } else {
      inlineRows.push([{ text: btn.label, callback_data: btn.value }]);
    }
  }
  const markup = inlineRows.length > 0 ? { inline_keyboard: inlineRows } : undefined;
  const media = sanitizeHttpUrl(page.mediaUrl);
  if (media) {
    try {
      const sent = await callTelegramWithToken(token, "sendPhoto", {
        chat_id: chatId,
        photo: media,
        caption: page.contentHtml,
        parse_mode: "HTML",
        reply_markup: markup,
      });
      if (sent) return;
    } catch {
      // Fallback to sendMessage below
    }
  }
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: page.contentHtml,
    parse_mode: "HTML",
    reply_markup: markup,
  });
}

export function buildAdminCategoryPickerMarkup() {
  const cats = getCategories().filter((c) => !c.isHidden);
  const topCats = cats.filter((c) => !c.parentId);
  const subCats = cats.filter((c) => Boolean(c.parentId));
  const rows: Array<Array<Record<string, string>>> = [
    [{ text: "🤖 Avtomatik AI saralaş (Tavsiya)", callback_data: "adm_add_cat:auto" }],
  ];
  for (let i = 0; i < topCats.length; i += 2) {
    rows.push(
      topCats.slice(i, i + 2).map((c) => ({
        text:
          c.id === "kino"
            ? `🎬 ${c.name}`
            : c.id === "multfilm"
              ? `🎨 ${c.name}`
              : c.id === "serial"
                ? `📺 ${c.name}`
                : c.id === "boshqa"
                  ? `📦 ${c.name}`
                  : `📂 ${c.name}`,
        callback_data: `adm_add_cat:${c.id}`,
      }))
    );
  }
  if (subCats.length > 0) {
    for (let i = 0; i < subCats.length; i += 2) {
      rows.push(
        subCats.slice(i, i + 2).map((c) => {
          const parentName =
            (c.parentId || "").toLowerCase() === "boshqa"
              ? "Boşqa"
              : cats.find((x) => x.id === c.parentId)?.name || c.parentId || "";
          return {
            text: `📦 ${parentName ? `${parentName} → ` : ""}${c.name}`,
            callback_data: `adm_add_cat:${c.id}`,
          };
        })
      );
    }
  }
  rows.push([
    { text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" },
    { text: "❌ Bekor qiliş", callback_data: "adm:add_done" },
  ]);
  return { inline_keyboard: rows };
}

function normalizeTitleForDiffGuard(raw: string): string {
  return normalizeUzbekForMatch(
    raw
      .replace(/@[a-zA-Z0-9_]+/g, " ")
      .replace(/\([^)]*\)/g, " ")
      .replace(/\b(?:kino|film|serial|multfilm|hd|full\s*hd|1080p|720p|4k|uzbek|özbek\s*tilida)\b/gi, " ")
      .replace(/\d+\s*[-–— ]?\s*(?:qism|seriya|fasl|mavsum|season|ep|episode)/gi, " ")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

async function sendMovieSaveResultWithSerialGuard(params: {
  token: string;
  chatId: number;
  result: ReturnType<typeof smartUpsertMovieOrPart>;
  rawInputTitle?: string;
  aiMeta?: SmartMediaClassification;
}): Promise<void> {
  const { token, chatId, result } = params;
  const now = Date.now();
  const prevBatch = activeUploadBatchMsg.get(chatId);
  const canReuseBatch =
    Boolean(prevBatch) &&
    prevBatch!.movieId === result.movie.id &&
    now - prevBatch!.updatedAt < 5 * 60_000;

  const epLabel = result.episode?.title
    ? result.episode.title
    : result.mode === "movie_created"
      ? "Asosiy kino"
      : `${result.episode?.episodeNumber || 1}-qism`;

  const epLabels = canReuseBatch ? [...prevBatch!.epLabels] : [];
  if (epLabel && !epLabels.includes(epLabel)) {
    epLabels.push(epLabel);
  }

  const epCount =
    result.movie.episodesCount || getEpisodes(result.movie.id, true).length || epLabels.length;
  const needsSerialConfirm =
    (canReuseBatch && prevBatch!.needsSerialConfirm && result.movie.categoryId === "kino") ||
    Boolean(result.needsSerialConfirm);
  const serialReason =
    result.serialConfirmReason ||
    (canReuseBatch ? prevBatch!.serialReason : undefined) ||
    (epCount > 10 ? "exceeded_10_parts" : "ai_detected_series");

  const catName = categoryNameUz(result.movie.categoryId);
  const displayEpList =
    epLabels.length > 8
      ? `${epLabels.slice(0, 3).join(", ")} ... ${epLabels.slice(-4).join(", ")} (jami ${epCount} ta)`
      : epLabels.join(", ");

  const lines: string[] = [
    epLabels.length > 1 || result.mode !== "movie_created"
      ? `📺 <b>«${escapeHtml(result.movie.title)}»</b> saqlandi!`
      : `✅ <b>«${escapeHtml(result.movie.title)}»</b> katalogga saqlandi!`,
    "",
    `🎬 Kod: <b>${escapeHtml(result.movie.code)}</b> · 📂 Bölim: <b>${escapeHtml(catName)}</b> · 🎭 ${escapeHtml(result.movie.genre)}`,
  ];
  if (displayEpList && result.mode !== "movie_created") {
    lines.push(`🧩 Qismlar: <b>${escapeHtml(displayEpList)}</b>`);
  }
  if (needsSerialConfirm) {
    const reasonText =
      serialReason === "exceeded_10_parts"
        ? `Qismlar soni <b>${epCount} ta</b>ga yetdi.`
        : `Köp qismli <b>Serial</b> sifatida aniqlandi.`;
    lines.push(
      "",
      `⚠️ <b>Serial bölimiga ötkazilsinmi?</b>`,
      `${reasonText} Uni <b>Seriallar</b> qatoriga ötkazaymi yoki <b>Kinolar</b> bölimida qoldiraymi?`
    );
  } else {
    lines.push("", "Yana kino yoki keyingi qismni yuborişingiz mumkin:");
  }

  const keyboard: Array<Array<Record<string, string>>> = [];
  if (needsSerialConfirm) {
    keyboard.push([
      { text: "✅ Serialga ötkaziş", callback_data: `adm_mv_toseries:${result.movie.id}` },
      { text: "❌ Kinolarda qoldiriş", callback_data: `adm_mv_keep:${result.movie.id}` },
    ]);
  }
  keyboard.push([
    { text: "📂 Bölimni almaştiriş", callback_data: "adm:add_movie" },
    { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
  ]);

  const payloadText = lines.join("\n");
  if (canReuseBatch && prevBatch) {
    try {
      await callTelegramWithToken(token, "editMessageText", {
        chat_id: chatId,
        message_id: prevBatch.messageId,
        text: payloadText,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: keyboard },
      });
      activeUploadBatchMsg.set(chatId, {
        messageId: prevBatch.messageId,
        movieId: result.movie.id,
        title: result.movie.title,
        code: result.movie.code,
        categoryId: result.movie.categoryId,
        genre: result.movie.genre,
        epLabels,
        needsSerialConfirm,
        serialReason,
        updatedAt: now,
      });
      return;
    } catch {
      // Fallback to sending fresh message if previous message was manually deleted
    }
  }

  const sent = await callTelegramWithToken<{ message_id: number }>(token, "sendMessage", {
    chat_id: chatId,
    text: payloadText,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyboard },
  });
  if (sent?.message_id) {
    activeUploadBatchMsg.set(chatId, {
      messageId: sent.message_id,
      movieId: result.movie.id,
      title: result.movie.title,
      code: result.movie.code,
      categoryId: result.movie.categoryId,
      genre: result.movie.genre,
      epLabels,
      needsSerialConfirm,
      serialReason,
      updatedAt: now,
    });
  }
}

export async function notifyFounderCriticalAlert(
  title: string,
  detail: string
): Promise<void> {
  appendLog({
    actionType: "security",
    actorName: "Tizim",
    actorRole: "system",
    targetModule: "founder_alerts",
    summary: `${title}: ${detail}`,
  });

  const founderTargets = new Set<number>(getAuthorizedFounderIds());
  const founderId = getTrueFounderUserId();
  if (founderId) founderTargets.add(founderId);
  const token = getBotToken();
  if (founderTargets.size === 0 || !token) return;

  for (const tid of founderTargets) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: tid,
      text: `🚨 <b>CINEROVA TEZKOR XABARNOMA</b>\n\n<b>${escapeHtml(title)}</b>\n${escapeHtml(detail)}`,
      parse_mode: "HTML",
    }).catch(() => undefined);
  }
}

async function notifyPaymentReviewers(
  token: string,
  payment: PaymentRecord,
  receiptPhotoFileId?: string,
  blueprint?: BotBlueprint
): Promise<void> {
  const recipientSet = new Set<number>();
  if (blueprint?.id) {
    // Personal bots route check screenshots strictly to that personal bot's Owner(s), never exposing Founder
    for (const m of getBotTeamMembers(blueprint.id)) {
      if (m.role === "owner") recipientSet.add(m.telegramUserId);
    }
    if (recipientSet.size === 0 && blueprint.ownerUserId) {
      recipientSet.add(blueprint.ownerUserId);
    }
  } else {
    // Primary bot receipt screenshots go ONLY to Founder(s), never to Owner
    for (const fId of getAuthorizedFounderIds()) {
      recipientSet.add(fId);
    }
    const trueFounder = getTrueFounderUserId();
    if (trueFounder) {
      recipientSet.add(trueFounder);
    }
  }
  const recipients = Array.from(recipientSet);
  if (recipients.length === 0) return;

  const isBotExt = payment.planId.startsWith("botext:");
  const msgText = [
    isBotExt
      ? `🤖 <b>Şaxsiy bot muddatini uzaytiriş tölovi (${escapeHtml(payment.id)})</b>`
      : `💳 <b>Yangi obuna tölov çeki (${escapeHtml(payment.id)})</b>`,
    "",
    `👤 Mijoz: <b>${escapeHtml(payment.userName)}</b> (ID: <code>${payment.userId}</code>)`,
    `${isBotExt ? "🤖 Xizmat" : "👑 Tarif"}: <b>${escapeHtml(payment.planName)}</b> — <b>${payment.amountUzs.toLocaleString("ru-RU")} söm</b>`,
    `🏦 Usul: <b>${escapeHtml(payment.paymentMethod || "Karta")}</b>`,
    `📝 İzoh: ${escapeHtml(payment.receiptNote || "—")}`,
  ].join("\n");

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: "✅ Tasdiqlaş", callback_data: `adm_pay_ok:${payment.id}` },
        { text: "❌ Rad etiş", callback_data: `adm_pay_no:${payment.id}` },
      ],
      [{ text: "💳 Barcha tölovlar", callback_data: "adm:payments" }],
    ],
  };

  const dataUrlMatch = payment.receiptImageUrl?.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
  );
  const safeImageUrl =
    !dataUrlMatch && payment.receiptImageUrl
      ? sanitizeHttpUrl(payment.receiptImageUrl)
      : undefined;

  for (const recipientId of recipients) {
    if (receiptPhotoFileId) {
      await callTelegramWithToken(token, "sendPhoto", {
        chat_id: recipientId,
        photo: receiptPhotoFileId,
        caption: msgText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      }).catch(() =>
        callTelegramWithToken(token, "sendMessage", {
          chat_id: recipientId,
          text: msgText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        }).catch(() => undefined)
      );
    } else if (dataUrlMatch) {
      const sentBuf = await sendBufferPhoto(
        token,
        recipientId,
        dataUrlMatch[2],
        dataUrlMatch[1],
        msgText,
        replyMarkup
      );
      if (!sentBuf) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: recipientId,
          text: msgText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        }).catch(() => undefined);
      }
    } else if (safeImageUrl) {
      await callTelegramWithToken(token, "sendPhoto", {
        chat_id: recipientId,
        photo: safeImageUrl,
        caption: msgText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      }).catch(() =>
        callTelegramWithToken(token, "sendMessage", {
          chat_id: recipientId,
          text: msgText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        }).catch(() => undefined)
      );
    } else {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: recipientId,
        text: msgText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      }).catch(() => undefined);
    }
  }
}

export async function notifyWebPaymentReviewers(payment: PaymentRecord): Promise<void> {
  const token = getBotToken();
  if (!token) return;
  await notifyPaymentReviewers(token, payment, payment.receiptFileId);
}

export async function sendDailyReportToFounder(
  reportDate?: string
): Promise<{ sent: boolean; reportDate: string; summaryText: string }> {
  const report = buildAndSaveDailyReport(reportDate);
  const founderId = getTrueFounderUserId();
  const token = getBotToken();
  if (!founderId || !token) {
    return { sent: false, reportDate: report.reportDate, summaryText: report.summaryText };
  }
  try {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: founderId,
      text: escapeHtml(report.summaryText),
      parse_mode: "HTML",
    });
    markDailyReportSent(report.reportDate);
    return { sent: true, reportDate: report.reportDate, summaryText: report.summaryText };
  } catch {
    return { sent: false, reportDate: report.reportDate, summaryText: report.summaryText };
  }
}

async function sendWelcomeBanner(
  token: string,
  chatId: number,
  blueprint?: BotBlueprint
): Promise<void> {
  const settings = getBotSettings();
  const behaviors = getBotBehaviors();
  const atmosphere = resolveDailyAtmosphere();
  const baseCaption = escapeHtml(blueprint?.welcomeMessage || settings.welcomeMessage);
  const greetingBlock = atmosphere.holiday
    ? `\n\n${formatAtmosphereGreetingHtml(atmosphere)}`
    : `\n\n${atmosphere.seasonEmoji} <i>${atmosphere.seasonNameUz}</i>`;
  const caption = `${baseCaption}${greetingBlock}`;
  const bannerUrl = blueprint?.startBannerUrl || settings.startBannerUrl;

  const inlineRows: Array<Array<Record<string, string>>> = [
    [{ text: behaviors.startButtonText || "🚀 Boşlaş", callback_data: "menu:main" }],
  ];

  const startPages = getBotPages(true).filter(
    (p) => p.menuPlacement === "inline_start" || p.menuPlacement === "both"
  );
  for (let i = 0; i < startPages.length; i += 2) {
    inlineRows.push(
      startPages.slice(i, i + 2).map((p) => ({
        text: p.buttonLabel,
        callback_data: `page:${p.slug}`,
      }))
    );
  }

  const customBtns = getCustomButtons(blueprint?.id || "bot-cinerova").filter((b) => b.isActive);
  for (const b of customBtns.slice(0, 4)) {
    inlineRows.push([
      b.actionType === "url"
        ? { text: b.label, url: b.actionValue }
        : { text: b.label, callback_data: `cbtn:${b.id}` },
    ]);
  }

  const replyMarkup = {
    inline_keyboard: inlineRows,
  };

  const bannerPath = resolveSafeAssetFile(bannerUrl);
  if (bannerPath) {
    const sent = await sendLocalPhoto(token, chatId, bannerPath, caption, replyMarkup);
    if (sent) return;
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: caption,
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  });
}

async function sendAdIfEligible(
  token: string,
  chatId: number,
  tierOrPrem: "vip" | "premium" | "free" | boolean
): Promise<void> {
  // VIP users never see ads
  if (tierOrPrem === "vip") {
    return;
  }
  const isPrem = tierOrPrem === true || tierOrPrem === "premium";
  const settings = getBotSettings();
  if (isPrem && !settings.showAdsToPremium) {
    return;
  }
  // Premium users still encounter occasional ads (~35%) when enabled; Free users see ads (~75%)
  const chance = isPrem ? 0.35 : 0.75;
  if (Math.random() > chance) return;

  const ad: AdUnit | null = pickActiveAdAndTrack();
  if (!ad) return;

  const lines = [`📢 <b>${escapeHtml(ad.title)}</b>`, "", escapeHtml(ad.text)];
  const buttons: Array<Array<Record<string, string>>> = [];

  if (ad.adType === "channel_ad" && ad.targetChannel) {
    const handle = ad.targetChannel.replace(/^@/, "");
    buttons.push([
      { text: ad.buttonText || "Kanalga o‘tish", url: `https://t.me/${handle}` },
      { text: "📊 Batafsil", callback_data: `ad_click:${ad.id}` },
    ]);
  } else if (ad.adType === "button_ad" && ad.linkUrl) {
    const safe = sanitizeHttpUrl(ad.linkUrl);
    if (safe) {
      buttons.push([
        { text: ad.buttonText || "Batafsil", url: safe },
        { text: "📊 Batafsil", callback_data: `ad_click:${ad.id}` },
      ]);
    }
  } else if (ad.adType === "text_link" && ad.linkUrl) {
    const safe = sanitizeHttpUrl(ad.linkUrl);
    if (safe) {
      lines.push("", `🔗 ${escapeHtml(safe)}`);
    }
  }

  if (ad.adType === "image_text" && (ad.photoFileId || ad.imageUrl)) {
    const photo = ad.photoFileId || sanitizeHttpUrl(ad.imageUrl);
    if (photo) {
      await callTelegramWithToken(token, "sendPhoto", {
        chat_id: chatId,
        photo,
        caption: lines.join("\n"),
        parse_mode: "HTML",
        reply_markup: buttons.length > 0 ? { inline_keyboard: buttons } : undefined,
      }).catch(() => undefined);
      return;
    }
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: buttons.length > 0 ? { inline_keyboard: buttons } : undefined,
  }).catch(() => undefined);
}

function resolveActiveBotHandle(botHandle?: string): string {
  const candidate = (botHandle || "").trim().replace(/^@+/, "");
  if (candidate && candidate.toLowerCase() !== "admin") {
    return candidate.toLowerCase() === "cinerova_bot"
      ? "@CINEROVA_Bot"
      : `@${candidate}`;
  }
  return cachedBotUsername
    ? `@${getPrimaryBotUsernameClean()}`
    : getCanonicalBotHandle();
}

function formatDescriptionWithBotHandle(
  rawDescription: string | undefined,
  botHandle?: string,
  maxEscapedChars = 760
): string {
  const activeHandle = resolveActiveBotHandle(botHandle);
  const sanitized = rewriteBotMentionsAndLinks(rawDescription || "", activeHandle, true);
  const fullEscaped = escapeHtml(sanitized);
  if (fullEscaped.length <= maxEscapedChars) {
    return fullEscaped;
  }

  const lines = sanitized.split("\n");
  const lastLine = (lines[lines.length - 1] || "").trim();
  const escapedHandle = activeHandle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hasTrailingHandleLine =
    lines.length > 1 &&
    lastLine.length <= 160 &&
    new RegExp(`${escapedHandle}(?![A-Za-z0-9_])`, "i").test(lastLine);
  const footerRaw = hasTrailingHandleLine
    ? lastLine
    : `${activeHandle} — yuqori sifatli o‘zbekcha film.`;
  const bodyRaw = hasTrailingHandleLine
    ? lines.slice(0, -1).join("\n").trim()
    : sanitized;

  const escapedFooter = escapeHtml(footerRaw);
  const availableBodyChars = Math.max(0, maxEscapedChars - escapedFooter.length - 5);
  if (!bodyRaw || availableBodyChars < 24) {
    return escapedFooter.slice(0, maxEscapedChars);
  }

  let cut = Math.min(bodyRaw.length, availableBodyChars);
  let escapedBody = escapeHtml(bodyRaw.slice(0, cut).trimEnd());
  while (escapedBody.length > availableBodyChars && cut > 0) {
    cut = Math.max(0, cut - Math.ceil((escapedBody.length - availableBodyChars) / 2) - 4);
    escapedBody = escapeHtml(bodyRaw.slice(0, cut).trimEnd());
  }
  return escapedBody ? `${escapedBody}…\n\n${escapedFooter}` : escapedFooter;
}

function getCleanMoviePartDisplayTitle(movie: MovieItem, episode: EpisodeItem): string {
  const stripped = dedupeRepeatedTitlePrefix(stripEpisodeNumberPrefix(episode.title || ""), movie.title);
  if (stripped && !/^\d+$/.test(stripped)) {
    const normStripped = normalizeUzbekForMatch(stripped);
    const normBase = normalizeUzbekForMatch(movie.title);
    if (normStripped === normBase || normStripped.startsWith(`${normBase} `) || normStripped.startsWith(`${normBase}:`)) {
      return dedupeRepeatedTitlePrefix(stripped, movie.title);
    }
  }
  return dedupeRepeatedTitlePrefix(
    resolveMovieFranchisePartMeta({
      baseTitle: movie.title,
      rawText: `${episode.caption || ""} ${episode.fileName || ""} ${stripped}`,
      partNumber: episode.episodeNumber,
      partSubtitle: stripped && !/^\d+$/.test(stripped) ? stripped : undefined,
      year: movie.year,
    }).cleanTitle,
    movie.title
  );
}

export function buildMovieInfoCaption(
  movie: MovieItem,
  episode?: EpisodeItem,
  botHandle?: string,
  totalSeasonsCount?: number
): string {
  const categoryLabel = categoryNameUz(movie.categoryId);
  const accessBadge = movie.accessTier === "vip" ? "👑 Premium" : "🆓 Bepul";
  const isMovieFranchise = movie.categoryId === "kino" || movie.categoryId === "multfilm";

  let displayTitle = movie.title;
  let episodeInfoLine: string | null = null;
  if (episode) {
    if (isMovieFranchise) {
      // Movie franchises (e.g. Qasoskorlar) show the clean film title directly — ZERO "1-fasl" / "4-qism" noise!
      displayTitle = getCleanMoviePartDisplayTitle(movie, episode);
    } else {
      const seasonCount =
        typeof totalSeasonsCount === "number"
          ? totalSeasonsCount
          : new Set(getEpisodes(movie.id, false).map((e) => e.season)).size;
      const cleanEpSub = stripEpisodeNumberPrefix(episode.title || "");
      const hasRealSub = Boolean(cleanEpSub && !/^\d+$/.test(cleanEpSub));
      const baseEpLabel =
        seasonCount > 1
          ? `${episode.season}-mavsum · ${episode.episodeNumber}-qism`
          : `${episode.episodeNumber}-qism`;
      episodeInfoLine = hasRealSub
        ? `📺 <b>${baseEpLabel}:</b> ${escapeHtml(cleanEpSub)}`
        : `📺 <b>${baseEpLabel}</b>`;
    }
  }

  const cleanGenreLabel = sanitizeMovieGenre(movie.genre);
  const headerLines = [
    `🎬 <b>${escapeHtml(displayTitle)}</b> (${categoryLabel} · Kod: ${escapeHtml(episode ? episode.code : movie.code)})`,
    ...(episodeInfoLine ? [episodeInfoLine] : []),
    "",
    `🎭 Janr: ${escapeHtml(cleanGenreLabel)}`,
    `📅 Yil: ${movie.year} · ⏱ ${episode ? episode.durationMin : movie.durationMin} daq`,
    `💎 Sifat: ${escapeHtml(movie.quality)} · ${accessBadge}`,
    `🗣 Til: ${escapeHtml(movie.language)}`,
  ];
  const header = headerLines.join("\n");
  const remainingBudget = Math.max(120, 1020 - header.length - 2);
  const cleanDescRaw = stripImportSpamDescription(movie.description);
  const formattedDesc = formatDescriptionWithBotHandle(
    cleanDescRaw,
    botHandle,
    remainingBudget
  );
  return formattedDesc ? `${header}\n\n${formattedDesc}` : header;
}

export async function sendPublicMovieToBotChat(params: {
  userId: number;
  movieCode: string;
  episodeCode?: string;
}): Promise<{ ok: boolean; error?: string; movieTitle?: string }> {
  const token = getBotToken();
  if (!token) return { ok: false, error: "Bot tokeni sozlanmagan." };
  if (!params.userId || !Number.isFinite(params.userId)) {
    return { ok: false, error: "Telegram foydalanuvçi ID topilmadi." };
  }
  const allPublic = getMovies(true).filter((m) => !m.isHiddenSection);
  const movie = allPublic.find(
    (m) => m.code.toLowerCase() === params.movieCode.toLowerCase() || m.id === params.movieCode
  );
  if (!movie) {
    return { ok: false, error: "Film oçiq katalogda topilmadi." };
  }
  const eps = getEpisodes(movie.id, false);
  const ep = params.episodeCode
    ? eps.find((e) => e.code === params.episodeCode || e.id === params.episodeCode)
    : undefined;
  const nextEp = ep
    ? eps.find(
        (e) =>
          (e.season === ep.season && e.episodeNumber === ep.episodeNumber + 1) ||
          (e.season === ep.season + 1 && e.episodeNumber === 1)
      )
    : eps[0];
  let userRec = getUserById(params.userId);
  if (!userRec) {
    userRec = upsertUser(params.userId, "Foydalanuvçi", undefined);
  }
  try {
    await sendMoviePreviewCard(
      token,
      params.userId,
      userRec,
      movie,
      ep,
      nextEp,
      getPrimaryBotUsernameClean() || "CINEROVA_Bot"
    );
    return { ok: true, movieTitle: movie.title };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Telegramga yuborişda xatolik.",
    };
  }
}

async function sendMoviePreviewCard(
  token: string,
  chatId: number,
  userRec: TelegramUserRecord,
  movie: MovieItem,
  episode?: EpisodeItem,
  nextEpisode?: EpisodeItem,
  botHandle?: string
): Promise<void> {
  const isFav = userRec.favoriteCodes.includes(movie.code);
  const movieEps = getEpisodes(movie.id, false);
  const seasonCount = new Set(movieEps.map((e) => e.season)).size;
  const isMovieFranchise = movie.categoryId === "kino" || movie.categoryId === "multfilm";
  const savedBm = getWatchBookmark(userRec.id, movie.code);
  const bmLine = savedBm
    ? `\n🔖 <b>Töxtagan joyingiz:</b> ${
        movie.categoryId === "serial"
          ? `${savedBm.season}-fasl, ${savedBm.episode}-qism · `
          : ""
      }<code>${escapeHtml(savedBm.timestampText)}</code>`
    : "";
  const caption = `${buildMovieInfoCaption(movie, episode, botHandle, seasonCount)}${bmLine}`;
  const watchTargetCode = episode ? episode.code : movie.code;
  appendAiSessionTurn(
    userRec.id,
    "assistant",
    `Film kartasi körsatildi: Kod ${watchTargetCode} «${movie.title}» (${movie.year}, ${movie.genre}, ${movie.accessTier === "vip" ? "Premium" : "Bepul"})`
  );
  const inlineRows: Array<Array<Record<string, unknown>>> = [
    [{ text: "▶️ Tomosha qilish", callback_data: `watch:${watchTargetCode}` }],
  ];

  if (nextEpisode) {
    const nextLabel = isMovieFranchise
      ? `⏭ ${getCleanMoviePartDisplayTitle(movie, nextEpisode)}`
      : `⏭ Keyingi qism (${nextEpisode.episodeNumber}-qism)`;
    inlineRows.push([
      {
        text: nextLabel,
        callback_data: `ep:${nextEpisode.code}`,
      },
    ]);
  }
  if (movieEps.length > 0 || movie.categoryId === "serial") {
    inlineRows.push([
      {
        text: isMovieFranchise
          ? `🎬 Barcha filmlar (${movieEps.length})`
          : `📺 Barcha qismlar (${movieEps.length})`,
        callback_data: `series:${movie.id}`,
      },
    ]);
  }
  if (hasStaffPermission(userRec.id, "can_movies")) {
    inlineRows.push([
      { text: "✏️ Nomini özgartiriş", callback_data: `adm_mv_ren:${movie.id}` },
      { text: "🤖 AI bilan nomlash", callback_data: `adm_mv_airen:${movie.id}` },
    ]);
    inlineRows.push([
      { text: "⚙️ To‘liq tahrir (Kategoriya / Video / Öçiriş)", callback_data: `adm_edit:${movie.id}` },
    ]);
  }
  inlineRows.push([
    {
      text: isFav ? "💔 Sevimlilardan olish" : "❤️ Sevimlilarga saqlash",
      callback_data: `fav:${movie.code}`,
    },
    {
      text: "⚠️ Shikoyat",
      callback_data: `report_movie:${watchTargetCode}`,
    },
  ]);
  const shareHandle = (botHandle || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
  const shareDeepLink = `https://t.me/${shareHandle}?start=m_${encodeURIComponent(watchTargetCode)}_${userRec.id}`;
  const shareMovieUrl = `https://t.me/share/url?url=${encodeURIComponent(shareDeepLink)}&text=${encodeURIComponent(`🎬 ${movie.title} (${movie.year}) — ${movie.quality} sifatda tomosha qiling!`)}`;
  const discussAppUrl = resolvePublicAppUrl();
  const discussUrl = `${discussAppUrl}/arena?tab=chat&movie=${encodeURIComponent(movie.code)}&uid=${encodeURIComponent(String(userRec.id))}`;
  const shareRow: Array<Record<string, unknown>> = [
    { text: "📤 Döstlarga ulaşiş", url: shareMovieUrl, style: G },
  ];
  if (/^https:\/\//i.test(discussUrl)) {
    if (isPrivateDevPreviewUrl(discussAppUrl)) {
      shareRow.push({ text: "💬 Muhokama", url: discussUrl, style: B });
    } else {
      shareRow.push({ text: "💬 Muhokama", web_app: { url: discussUrl }, style: B });
    }
  }
  inlineRows.push(shareRow);
  const isAlertOn = isSubscribedToMovie(userRec.id, movie.code);
  const bmSeason = episode?.season || 1;
  const bmEpisode = episode?.episodeNumber || 1;
  inlineRows.push([
    {
      text: savedBm ? `🔖 ${savedBm.timestampText} (yangilaş)` : "🔖 Töxtagan joyim",
      callback_data: `bm:open:${movie.code}:${bmSeason}:${bmEpisode}`,
    },
  ]);
  inlineRows.push([
    {
      text: isAlertOn ? "🔕 Eslatmani öçiriş" : "🔔 Yangi qism eslatmasi",
      callback_data: `sub_mv:${movie.code}`,
    },
    {
      text: "👥 Ovoz beriş",
      callback_data: `poll_new:${movie.code}`,
    },
  ]);
  inlineRows.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  const replyMarkup = { inline_keyboard: inlineRows };

  // Delete previous movie preview card so chat history stays clean when switching movies/parts!
  deletePreviousTrackedMessage(activeMovieCardMsgIds, token, chatId);

  if (movie.posterFileId) {
    try {
      const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendPhoto", {
        chat_id: chatId,
        photo: movie.posterFileId,
        caption,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      recordTrackedMessage(activeMovieCardMsgIds, token, chatId, sent?.message_id);
      return;
    } catch {
      // Fallback if poster file_id belongs to another bot
    }
  }

  const posterPath = resolveSafeAssetFile(movie.posterUrl);
  if (posterPath) {
    const sentLocal = await sendLocalPhotoGetId(token, chatId, posterPath, caption, replyMarkup);
    if (sentLocal.ok) {
      recordTrackedMessage(activeMovieCardMsgIds, token, chatId, sentLocal.messageId);
      return;
    }
  }

  const safePosterUrl = sanitizeHttpUrl(movie.posterUrl);
  if (safePosterUrl) {
    try {
      const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendPhoto", {
        chat_id: chatId,
        photo: safePosterUrl,
        caption,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      recordTrackedMessage(activeMovieCardMsgIds, token, chatId, sent?.message_id);
      return;
    } catch {
      // Fallback to text
    }
  }

  const sentTxt = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
    chat_id: chatId,
    text: caption,
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  });
  recordTrackedMessage(activeMovieCardMsgIds, token, chatId, sentTxt?.message_id);
}

async function playMovieOrEpisodeVideo(
  token: string,
  chatId: number,
  userRec: TelegramUserRecord,
  rawCode: string,
  botHandle?: string
): Promise<void> {
  const cleanCode = rawCode.replace(/^#/, "").trim();
  const epHit = getEpisodeByCode(cleanCode);
  const movie = epHit ? epHit.movie : getMovieByCode(cleanCode, false);
  if (!movie) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `${escapeHtml(cleanCode)} kodli kino topilmadi.`,
      parse_mode: "HTML",
    });
    return;
  }

  const userTier = getUserSubscriptionTier(userRec.id);
  const isPrem = userTier !== "free";
  const effectiveTier = epHit?.episode.accessTier || movie.accessTier;
  if (effectiveTier === "vip" && !isPrem) {
    await sendPremiumMenu(token, chatId, userRec.id);
    return;
  }

  let prevEp: EpisodeItem | undefined;
  let nextEp: EpisodeItem | undefined;
  const allEps = epHit ? getEpisodes(movie.id, false) : [];
  if (epHit) {
    const idx = allEps.findIndex((e) => e.id === epHit.episode.id);
    if (idx > 0) prevEp = allEps[idx - 1];
    if (idx >= 0 && idx + 1 < allEps.length) {
      nextEp = allEps[idx + 1];
    }
  }

  incrementMovieView(movie.code);
  const fileId = epHit?.episode.videoFileId || movie.telegramFileId;
  const safeVideoUrl = sanitizeHttpUrl(epHit?.episode.videoUrl || movie.videoUrl);
  const seasonCount = new Set(allEps.map((e) => e.season)).size;
  const isMovieFranchise = movie.categoryId === "kino" || movie.categoryId === "multfilm";
  const caption = buildMovieInfoCaption(movie, epHit?.episode, botHandle, seasonCount);
  appendAiSessionTurn(
    userRec.id,
    "assistant",
    `Kino videosi körsatildi: Kod ${epHit?.episode.code || movie.code} «${movie.title}» (${movie.year}).`
  );
  const inlineRows: Array<Array<Record<string, string>>> = [];

  if (prevEp || nextEp) {
    const navRow: Array<Record<string, string>> = [];
    if (prevEp) {
      navRow.push({
        text: isMovieFranchise
          ? `⏮ ${getCleanMoviePartDisplayTitle(movie, prevEp)}`
          : `⏮ ${prevEp.episodeNumber}-qism`,
        callback_data: `watch:${prevEp.code}`,
      });
    }
    if (nextEp) {
      navRow.push({
        text: isMovieFranchise
          ? `⏭ ${getCleanMoviePartDisplayTitle(movie, nextEp)}`
          : `⏭ Keyingi (${nextEp.episodeNumber}-qism)`,
        callback_data: `watch:${nextEp.code}`,
      });
    }
    inlineRows.push(navRow);
  }
  if (allEps.length > 1) {
    inlineRows.push([
      {
        text: isMovieFranchise
          ? `🎬 Barcha filmlar (${allEps.length})`
          : `📺 Barcha qismlar (${allEps.length})`,
        callback_data: `series:${movie.id}`,
      },
    ]);
  }
  if (safeVideoUrl) {
    inlineRows.push([{ text: "🌐 Brauzerda ochish", url: safeVideoUrl }]);
  }
  if (hasStaffPermission(userRec.id, "can_movies")) {
    inlineRows.push([
      { text: "✏️ Nomini özgartiriş", callback_data: `adm_mv_ren:${movie.id}` },
      { text: "🤖 AI bilan nomlash", callback_data: `adm_mv_airen:${movie.id}` },
    ]);
  }
  inlineRows.push([
    {
      text: userRec.favoriteCodes.includes(movie.code)
        ? "💔 Sevimlilardan olish"
        : "❤️ Sevimlilarga saqlash",
      callback_data: `fav:${movie.code}`,
    },
  ]);
  inlineRows.push([
    {
      text: "⚠️ Shikoyat",
      callback_data: `report_movie:${epHit?.episode.code || movie.code}`,
    },
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  const replyMarkup = { inline_keyboard: inlineRows };

  // Delete previous movie video message so switching to another movie/part never piles up old videos!
  deletePreviousTrackedMessage(activeMovieVideoMsgIds, token, chatId);

  if (fileId) {
    try {
      const sentVid = await callTelegramWithToken<{ message_id?: number }>(token, "sendVideo", {
        chat_id: chatId,
        video: fileId,
        caption,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      // Record watch history & start automatic real-watch session (NO manual "Kördim" button needed!).
      // Quick bounces (<3 min switch to another movie) are ignored; real dwell or next-episode watch auto-confirms into Kino-Pasport & rating.
      recordWatchHistory(userRec.id, movie.code, movie.title, movie.categoryId, epHit?.episode.code, false);
      startAutoWatchSession(
        userRec.id,
        movie.code,
        movie.title,
        movie.categoryId,
        epHit?.episode.code,
        epHit?.episode.durationMin || movie.durationMin
      );
      recordTrackedMessage(activeMovieVideoMsgIds, token, chatId, sentVid?.message_id);
      await sendAdIfEligible(token, chatId, userTier);
      return;
    } catch {
      // Fallback to URL/card message if file_id belongs to another bot
    }
  }

  const sentMsg = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
    chat_id: chatId,
    text: safeVideoUrl
      ? `${caption}\n\n▶️ Tomosha qilish uchun yuqoridagi brauzer havolasini oching.`
      : `${caption}\n\n⚠️ Video fayl hali Telegram serveriga biriktirilmagan. Admin tez orada yuklaydi.`,
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  });
  if (safeVideoUrl) {
    recordWatchHistory(userRec.id, movie.code, movie.title, movie.categoryId, epHit?.episode.code, false);
    startAutoWatchSession(
      userRec.id,
      movie.code,
      movie.title,
      movie.categoryId,
      epHit?.episode.code,
      epHit?.episode.durationMin || movie.durationMin
    );
  }
  recordTrackedMessage(activeMovieVideoMsgIds, token, chatId, sentMsg?.message_id);
  await sendAdIfEligible(token, chatId, userTier);
}

// Strict §10 compliance: any check error MUST push channel into missing (never falsely grant access)
async function checkUserSubscriptions(
  token: string,
  userId: number,
  activeChannels: SponsorChannel[]
): Promise<SponsorChannel[]> {
  const missing: SponsorChannel[] = [];
  for (const ch of activeChannels) {
    const targetChat =
      ch.chatId?.trim() ||
      (ch.username.startsWith("@") ? ch.username : `@${ch.username}`);
    try {
      const member = await callTelegramWithToken<{ status: string }>(
        token,
        "getChatMember",
        { chat_id: targetChat, user_id: userId }
      );
      const okStatuses = new Set(["member", "administrator", "creator"]);
      if (!okStatuses.has(member.status)) {
        missing.push(ch);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastBotError = `${targetChat} kanalida obunani tekshirib bo‘lmadi (${msg}).`;
      logToFile("WARN", lastBotError);
      missing.push(ch);
    }
  }
  return missing;
}

async function sendSubscriptionGate(
  token: string,
  chatId: number,
  channels: SponsorChannel[],
  pendingCode?: string
): Promise<void> {
  const rows: Array<Array<Record<string, string>>> = channels.map((ch) => [
    {
      text: `📢 ${ch.name}`,
      url:
        sanitizeHttpUrl(ch.inviteLink) ||
        `https://t.me/${ch.username.replace(/^@/, "")}`,
    },
  ]);
  rows.push([
    {
      text: "✅ Obunani tekshirish",
      callback_data: pendingCode ? `check_sub:${pendingCode}` : "check_sub:",
    },
  ]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text:
      pendingCode === "konkurs"
        ? "🔒 Konkursda qatnaşiş va taklifingiz hisobga olinişi uçun avval quyidagi kanallarga obuna böling, söng «✅ Obunani tekşiriş» tugmasini bosing:"
        : "🔒 Botdan foydalanish va kinoni tomosha qilish uchun quyidagi kanallarga obuna bo‘ling va «✅ Obunani tekshirish» tugmasini bosing:",
    reply_markup: { inline_keyboard: rows },
  });
}

async function maybePromotePendingContestReferral(
  token: string,
  invitedUserId: number,
  invitedFirstName: string,
  invitedUsername?: string
): Promise<void> {
  const promoted = promotePendingContestReferrals(invitedUserId);
  if (promoted.length === 0) return;
  const primaryTok = getBotToken() || token;
  const refDisplay = invitedUsername
    ? `${invitedFirstName} (@${invitedUsername.replace(/^@/, "")})`
    : invitedFirstName;
  for (const item of promoted) {
    const note =
      item.inviterCount >= item.minReferrals
        ? `\n🏆 Konkurs natijangiz: <b>${item.inviterCount} ta</b> ✅ (tanlovda qatnaşyapsiz!)`
        : `\n🏆 Konkurs natijangiz: <b>${item.inviterCount}/${item.minReferrals}</b> (yana ${item.minReferrals - item.inviterCount} ta qoldi)`;
    void callTelegramWithToken(primaryTok, "sendMessage", {
      chat_id: item.inviterUserId,
      text: `✅ Döstingiz <b>${escapeHtml(refDisplay)}</b> majburiy kanallarga obuna böldi va konkurs referalingizga qöşildi!${note}`,
      parse_mode: "HTML",
    }).catch(() => undefined);
  }
}


async function sendBufferPhoto(
  token: string,
  chatId: number,
  base64Data: string,
  mimeType: string,
  caption: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  try {
    const buffer = Buffer.from(base64Data, "base64");
    const ext = mimeType.includes("jpeg") || mimeType.includes("jpg")
      ? "jpg"
      : mimeType.includes("webp")
        ? "webp"
        : "png";
    const converted = convertTelegramPayloadToNewUzbek("sendPhoto", {
      caption: caption.slice(0, 1000),
      reply_markup: replyMarkup,
    });
    const form = new FormData();
    form.append("chat_id", String(chatId));
    form.append("caption", String(converted?.caption ?? caption).slice(0, 1000));
    form.append("parse_mode", "HTML");
    if (converted?.reply_markup) {
      form.append("reply_markup", JSON.stringify(converted.reply_markup));
    }
    form.append(
      "photo",
      new Blob([buffer], { type: mimeType || "image/png" }),
      `cinerova_ai.${ext}`
    );
    const resp = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
      method: "POST",
      body: form,
    });
    const parsed = (await resp.json()) as TelegramApiResponse<unknown>;
    return Boolean(parsed.ok);
  } catch {
    return false;
  }
}

async function sendAiHubMenu(
  token: string,
  chatId: number,
  userId: number,
  isStaff: boolean
): Promise<void> {
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🤖 <b>CINEROVA • Erkin AI Yordamçi Markazi</b>",
      "",
      "ChatGPT kabi istalgan mavzuda savol-javob qiling, matn yozdiring yoki maslahat oling.",
      isStaff
        ? "• Şuningdek, katalog, statistika va boşqaruv buyruqlarini ham erkin berişingiz mumkin."
        : "• Istalgan vaqt kino qidiriş va tavsiya olişingiz ham mumkin.",
      "",
      "Quyidagi rejimni tanlang yoki töğridan-töğri yozing:",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          { text: "💬 Erkin savol-javob (ChatGPT)", callback_data: "ai:chat" },
        ],
        [
          {
            text: "⏸ AI rejimini vaqtinça faolsizlantiriş",
            callback_data: "ai:exit_temp",
          },
        ],
        [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
      ],
    },
  });
}

async function sendAiResponseToTelegram(
  token: string,
  chatId: number,
  aiRes: UnifiedAiResponse
): Promise<void> {
  const inlineRows: Array<Array<Record<string, string>>> = [];
  for (const m of aiRes.recommendedMovies.slice(0, 5)) {
    inlineRows.push([
      {
        text: `🎬 ${m.code} · ${m.title.replace(/\s+/g, " ").trim()} (${m.year})`,
        callback_data: `movie:${m.code}`,
      },
    ]);
  }
  if (aiRes.pendingModeration) {
    inlineRows.push([
      { text: "✅ Tasdiqlash", callback_data: `ai_conf:${aiRes.pendingModeration.id}` },
      { text: "❌ Bekor qiliş", callback_data: `ai_canc:${aiRes.pendingModeration.id}` },
    ]);
  }
  if (aiRes.showExitAiButton) {
    inlineRows.push([
      {
        text: "⏸ AI rejimini vaqtinça faolsizlantiriş",
        callback_data: "ai:exit_temp",
      },
    ]);
  }
  const replyMarkup = inlineRows.length > 0 ? { inline_keyboard: inlineRows } : undefined;
  const textToSend = aiRes.reply.slice(0, 4000);

  if (aiRes.generatedImage?.base64) {
    const sentPhoto = await sendBufferPhoto(
      token,
      chatId,
      aiRes.generatedImage.base64,
      aiRes.generatedImage.mimeType,
      textToSend,
      replyMarkup
    );
    if (sentPhoto) return;
  }

  try {
    const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
      chat_id: chatId,
      text: textToSend,
      parse_mode: "HTML",
      reply_markup: replyMarkup,
    });
    if (sent?.message_id) {
      attachMessageIdToLastAssistantTurn(chatId, sent.message_id);
    }
  } catch {
    const sentPlain = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
      chat_id: chatId,
      text: textToSend.replace(/<\/?(?:b|i|code|pre|u|s|a)(?:\s+[^>]*)?>/gi, ""),
      reply_markup: replyMarkup,
    });
    if (sentPlain?.message_id) {
      attachMessageIdToLastAssistantTurn(chatId, sentPlain.message_id);
    }
  }
}

export function buildEpisodesMenuPayload(
  movie: MovieItem,
  seasonNum?: number,
  page = 1,
  includeHeaderInfo = true,
  botHandle?: string
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
  layoutMode: "compact_1_7" | "grid_2x5_10";
  page: number;
  totalPages: number;
} {
  const paged = getPaginatedEpisodes(movie.id, seasonNum, page, 10, false);
  const seasons = getSeasons(movie.id);
  const seasonObj = seasons.find((s) => s.seasonNumber === paged.seasonNumber);
  const seasonTitle =
    seasonObj?.title?.replace(/-fasl$/i, "-mavsum") || `${paged.seasonNumber}-mavsum`;
  const isMovieFranchise = movie.categoryId === "kino" || movie.categoryId === "multfilm";
  const headerIcon = isMovieFranchise ? "🎬" : "📺";

  const keyboard: Array<Array<Record<string, string>>> = [];
  let layoutMode: "compact_1_7" | "grid_2x5_10" = "compact_1_7";

  const lines: string[] = [];
  if (includeHeaderInfo) {
    lines.push(`${headerIcon} <b>${escapeHtml(movie.title)}</b> (Kod: ${escapeHtml(movie.code)})`);
    lines.push(
      `🎭 ${escapeHtml(movie.genre)} · 📅 ${movie.year} · 💎 ${escapeHtml(movie.quality)}`
    );
    lines.push("");
  }

  const hasMultipleSeasons = !isMovieFranchise && paged.seasons.length > 1;
  if (paged.totalInSeason === 0) {
    lines.push(
      isMovieFranchise
        ? "Hozirça filmlar mavjud emas."
        : hasMultipleSeasons
          ? `${escapeHtml(seasonTitle)}da hozirça qismlar yöq.`
          : "Hozirça qismlar mavjud emas."
    );
  } else if (isMovieFranchise && paged.totalInSeason <= 10) {
    // Movie franchises (Qasoskorlar, Temir odam, Jon Uik, etc.): list clean film titles directly — NO "fasl" / "qism"!
    layoutMode = "compact_1_7";
    lines.push(`📂 Jami <b>${paged.totalInSeason} ta film</b> — tanlang:`);
    for (const ep of paged.items) {
      const filmLabel = getCleanMoviePartDisplayTitle(movie, ep);
      keyboard.push([
        {
          text: `▶️ ${filmLabel}`,
          callback_data: `ep:${ep.code}`,
        },
      ]);
    }
  } else if (paged.totalInSeason <= 7) {
    layoutMode = "compact_1_7";
    lines.push(
      hasMultipleSeasons
        ? `📂 <b>${escapeHtml(seasonTitle)}</b> · Jami <b>${paged.totalInSeason} ta qism</b>:`
        : `📂 Jami <b>${paged.totalInSeason} ta qism</b>:`
    );
    const items = paged.items;
    if (items.length <= 3) {
      for (const ep of items) {
        const cleanSub = stripEpisodeNumberPrefix(ep.title || "");
        const cleanEpLabel =
          cleanSub && !/^\d+$/.test(cleanSub)
            ? `${ep.episodeNumber}-qism · ${cleanSub}`
            : `${ep.episodeNumber}-qism`;
        keyboard.push([
          {
            text: `▶️ ${cleanEpLabel} (${ep.code})`,
            callback_data: `ep:${ep.code}`,
          },
        ]);
      }
    } else {
      for (let i = 0; i < items.length; i += 2) {
        keyboard.push(
          items.slice(i, i + 2).map((ep) => ({
            text: `▶️ ${ep.episodeNumber}-qism`,
            callback_data: `ep:${ep.code}`,
          }))
        );
      }
    }
  } else {
    // 8..150+ episodes: strict 10 per page in 2 rows of 5 numbered buttons
    layoutMode = "grid_2x5_10";
    const firstEp = paged.items[0]?.episodeNumber ?? 1;
    const lastEp = paged.items[paged.items.length - 1]?.episodeNumber ?? paged.items.length;
    lines.push(
      hasMultipleSeasons
        ? `📂 <b>${escapeHtml(seasonTitle)}</b> · Sahifa <b>${paged.page}/${paged.totalPages}</b> (Qismlar: <b>${firstEp}–${lastEp}</b> / Jami ${paged.totalInSeason} ta):`
        : `📂 Sahifa <b>${paged.page}/${paged.totalPages}</b> (Qismlar: <b>${firstEp}–${lastEp}</b> / Jami ${paged.totalInSeason} ta):`
    );
    lines.push("");
    for (const ep of paged.items) {
      const cleanSub = stripEpisodeNumberPrefix(ep.title || "");
      const labelTitle =
        cleanSub && !/^\d+$/.test(cleanSub)
          ? ` — ${escapeHtml(cleanSub)}`
          : "";
      lines.push(
        `<b>${ep.episodeNumber}.</b> ${ep.episodeNumber}-qism${labelTitle} (<code>${escapeHtml(ep.code)}</code>)`
      );
    }

    const row1 = paged.items.slice(0, 5).map((ep) => ({
      text: `${ep.episodeNumber}`,
      callback_data: `ep:${ep.code}`,
    }));
    const row2 = paged.items.slice(5, 10).map((ep) => ({
      text: `${ep.episodeNumber}`,
      callback_data: `ep:${ep.code}`,
    }));
    if (row1.length > 0) keyboard.push(row1);
    if (row2.length > 0) keyboard.push(row2);

    if (paged.totalPages > 1) {
      const navRow: Array<Record<string, string>> = [];
      if (paged.page > 1) {
        navRow.push({
          text: "⬅️ Oldingi",
          callback_data: `ep_page:${movie.id}:${paged.seasonNumber}:${paged.page - 1}`,
        });
      }
      navRow.push({
        text: `📄 ${paged.page}/${paged.totalPages}`,
        callback_data: `ep_page:${movie.id}:${paged.seasonNumber}:${paged.page}`,
      });
      if (paged.page < paged.totalPages) {
        navRow.push({
          text: "Keyingi ➡️",
          callback_data: `ep_page:${movie.id}:${paged.seasonNumber}:${paged.page + 1}`,
        });
      }
      keyboard.push(navRow);

      // Quick range jumps when 3+ pages (e.g. 1-10, 11-20, 21-30...)
      if (paged.totalPages >= 3) {
        const windowStart = Math.max(1, paged.page - 1);
        const windowEnd = Math.min(paged.totalPages, windowStart + 3);
        const jumpRow: Array<Record<string, string>> = [];
        for (let p = windowStart; p <= windowEnd; p++) {
          const rStart = (p - 1) * 10 + 1;
          const rEnd = Math.min(paged.totalInSeason, p * 10);
          jumpRow.push({
            text: p === paged.page ? `[${rStart}–${rEnd}]` : `${rStart}–${rEnd}`,
            callback_data: `ep_page:${movie.id}:${paged.seasonNumber}:${p}`,
          });
        }
        keyboard.push(jumpRow);
      }
    }
  }

  const gapReport = analyzeSeriesGaps(movie.id);
  const seasonGap = gapReport.seasons.find((s) => s.seasonNumber === paged.seasonNumber);
  if (seasonGap && seasonGap.missingNumbers.length > 0) {
    const missingStr =
      seasonGap.missingNumbers.length > 12
        ? `${seasonGap.missingNumbers.slice(0, 12).join(", ")} ... (jami ${seasonGap.missingNumbers.length} ta)`
        : seasonGap.missingNumbers.join(", ");
    lines.push("", `⚠️ Yetişmayotgan qismlar: <b>${missingStr}</b>`);
  }

  if (paged.seasons.length > 1) {
    keyboard.push([{ text: "📂 Mavsumlar ro‘yxati", callback_data: `series:${movie.id}` }]);
  }
  keyboard.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  return {
    text: lines.join("\n"),
    inline_keyboard: keyboard,
    layoutMode,
    page: paged.page,
    totalPages: paged.totalPages,
  };
}

async function sendPaginatedEpisodesMenu(
  token: string,
  chatId: number,
  movie: MovieItem,
  seasonNum?: number,
  page = 1,
  withPoster = false,
  botHandle?: string
): Promise<void> {
  const payload = buildEpisodesMenuPayload(movie, seasonNum, page, true, botHandle);
  const markup = { inline_keyboard: payload.inline_keyboard };
  appendAiSessionTurn(
    chatId,
    "assistant",
    `Qismlar menyusi: «${movie.title}» (Kod: ${movie.code}, ${payload.page}/${payload.totalPages}-sahifa).`
  );
  if (withPoster) {
    const posterPath = resolveSafeAssetFile(movie.posterUrl);
    if (movie.posterFileId) {
      try {
        await sendTrackedCatalogMessage(token, chatId, "sendPhoto", {
          chat_id: chatId,
          photo: movie.posterFileId,
          caption: payload.text,
          parse_mode: "HTML",
          reply_markup: markup,
        });
        return;
      } catch {
        // Fallback below
      }
    }
    if (posterPath) {
      const ok = await sendLocalPhoto(token, chatId, posterPath, payload.text, markup);
      if (ok) return;
    }
  }
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: markup,
  });
}

async function sendSeriesSeasonsMenu(
  token: string,
  chatId: number,
  movie: MovieItem,
  botHandle?: string
): Promise<void> {
  const seasons = getSeasons(movie.id);
  const eps = getEpisodes(movie.id, false);
  const uniqueSeasons = Array.from(new Set(eps.map((e) => e.season))).sort((a, b) => a - b);
  const showSeasonsFirst = uniqueSeasons.length > 1;
  if (!showSeasonsFirst) {
    await sendPaginatedEpisodesMenu(token, chatId, movie, uniqueSeasons[0] || 1, 1, true, botHandle);
    return;
  }

  const posterPath = resolveSafeAssetFile(movie.posterUrl);
  appendAiSessionTurn(
    chatId,
    "assistant",
    `Serial/köp qismli film fasllari: «${movie.title}» (Kod: ${movie.code}, ${eps.length} ta qism).`
  );
  const caption = [
    `📺 <b>${escapeHtml(movie.title)}</b> (Kod: ${escapeHtml(movie.code)})`,
    `🎭 ${escapeHtml(movie.genre)} · 📅 ${movie.year} · 💎 ${escapeHtml(movie.quality)}`,
    "",
    formatDescriptionWithBotHandle(movie.description, botHandle, 720),
    "",
    `Jami <b>${uniqueSeasons.length} ta mavsum</b> (${eps.length} ta qism) — mavsumni tanlang:`,
  ].join("\n");

  const keyboard = uniqueSeasons.map((sn) => {
    const sObj = seasons.find((s) => s.seasonNumber === sn);
    const cnt = eps.filter((e) => e.season === sn).length;
    const sTitle = sObj?.title?.replace(/-fasl$/i, "-mavsum") || `${sn}-mavsum`;
    return [
      {
        text: `📂 ${sTitle} (${cnt} ta qism)`,
        callback_data: `season:${movie.id}:${sn}`,
      },
    ];
  });

  keyboard.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  const markup = { inline_keyboard: keyboard };
  if (movie.posterFileId) {
    try {
      await sendTrackedCatalogMessage(token, chatId, "sendPhoto", {
        chat_id: chatId,
        photo: movie.posterFileId,
        caption,
        parse_mode: "HTML",
        reply_markup: markup,
      });
      return;
    } catch {
      // Fallback below
    }
  }
  if (posterPath) {
    const ok = await sendLocalPhoto(token, chatId, posterPath, caption, markup);
    if (ok) return;
  }
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: caption,
    parse_mode: "HTML",
    reply_markup: markup,
  });
}

async function deliverMovieOrEpisodeFlow(
  token: string,
  chatId: number,
  userRec: TelegramUserRecord,
  rawCode: string,
  botHandle?: string
): Promise<void> {
  const cleanCode = rawCode.replace(/^#/, "").trim();
  const epHit = getEpisodeByCode(cleanCode);
  const movie = epHit ? epHit.movie : getMovieByCode(cleanCode, false);

  if (!movie) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `${escapeHtml(cleanCode)} kodli kino topilmadi. Agar bu filmni qo‘shishimizni istasangiz, buyurtma yuborishingiz mumkin:`,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "📝 Shu filmni buyurtma qilish", callback_data: `req_movie:${cleanCode}` }],
        ],
      },
    });
    return;
  }

  const quota = consumeDailySearchQuota(userRec.id);
  if (!quota.allowed) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `⚠️ Bugungi qidiruv limitingiz tugadi (${quota.used}/${quota.limit}).\n\n👑 Premium yoki VIP obuna orqali kunlik qidiruv limitini oshirishingiz mumkin.`,
      reply_markup: {
        inline_keyboard: [[{ text: "👑 VIP va Premium", callback_data: "vip_info" }]],
      },
    });
    return;
  }

  incrementMovieSearch(movie.code);
  const userTier = getUserSubscriptionTier(userRec.id);
  const isPrem = userTier !== "free";
  const settings = getBotSettings();
  const activeChannels = getChannels().filter((c) => c.isActive);

  if (!isPrem && settings.requireSubscription && activeChannels.length > 0) {
    const missing = await checkUserSubscriptions(token, userRec.id, activeChannels);
    if (missing.length > 0) {
      await sendSubscriptionGate(token, chatId, missing, cleanCode);
      return;
    }
  }

  const effectiveTier = epHit?.episode.accessTier || movie.accessTier;
  if (effectiveTier === "vip" && !isPrem) {
    const plans = getVipPlans();
    const minPlan = plans[0];
    const vipText = minPlan
      ? `${minPlan.priceUzs.toLocaleString("ru-RU")} so‘m / ${minPlan.durationLabel}`
      : "29 000 so‘m / 30 kun";
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `👑 <b>${escapeHtml(movie.title)}</b> (Kod: ${escapeHtml(movie.code)}) — Premium / VIP obunachilar uchun maxsus kontent.\n\nTariflar ${vipText} dan boshlanadi.`,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "👑 Tariflarni ko‘rish", callback_data: "vip_info" }],
        ],
      },
    });
    return;
  }

  // Multi-part movie or series in ANY category -> show parts/seasons menu
  if (!epHit) {
    const eps = getEpisodes(movie.id, false);
    if (eps.length > 0) {
      await sendSeriesSeasonsMenu(token, chatId, movie, botHandle);
      return;
    }
  }

  let nextEp: EpisodeItem | undefined;
  if (epHit) {
    const allEps = getEpisodes(movie.id, false);
    const idx = allEps.findIndex((e) => e.id === epHit.episode.id);
    if (idx >= 0 && idx + 1 < allEps.length) {
      nextEp = allEps[idx + 1];
    }
  }

  const hasDirectVideo = Boolean(
    epHit
      ? epHit.episode.videoFileId || sanitizeHttpUrl(epHit.episode.videoUrl)
      : movie.telegramFileId || sanitizeHttpUrl(movie.videoUrl)
  );
  if (hasDirectVideo) {
    await playMovieOrEpisodeVideo(token, chatId, userRec, cleanCode, botHandle);
    return;
  }

  await sendMoviePreviewCard(token, chatId, userRec, movie, epHit?.episode, nextEp, botHandle);
}

export function buildCatalogCategoriesPayload(): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
  summaryText: string;
} {
  const allCats = getCategories();
  const visibleTop = getVisibleTopLevelCategories();
  const published = getMovies(false);
  const countByCat = new Map<string, number>();
  for (const m of published) {
    countByCat.set(m.categoryId, (countByCat.get(m.categoryId) || 0) + 1);
  }
  const aggregateVisibleCount = (catId: string): number => {
    let total = countByCat.get(catId) || 0;
    for (const child of allCats) {
      if (!child.isHidden && (child.parentId || "").toLowerCase() === catId.toLowerCase()) {
        total += countByCat.get(child.id) || 0;
      }
    }
    return total;
  };
  const recentCount = getRecentMoviesLastDays(3).length;
  const popularCount = getMonthlyPopularMovies(getMonthKey(), 100).length;

  const catButtons: Array<Array<Record<string, string>>> = [];
  for (let i = 0; i < visibleTop.length; i += 2) {
    const pair = visibleTop.slice(i, i + 2).map((c) => {
      const cnt = aggregateVisibleCount(c.id);
      const hasEmoji = /^[\p{Extended_Pictographic}]/u.test(c.name.trim());
      const icon = hasEmoji
        ? ""
        : c.id === "kino"
          ? "🎬 "
          : c.id === "multfilm"
            ? "🎨 "
            : c.id === "serial"
              ? "📺 "
              : "📂 ";
      return {
        text: `${icon}${c.name} (${cnt})`,
        callback_data: `cat:${c.id}`,
      };
    });
    catButtons.push(pair);
  }
  catButtons.push([
    { text: `🆕 Yangilar (${recentCount})`, callback_data: "cat:recent_3d" },
    { text: `🔥 Eng maşhurlar (${popularCount})`, callback_data: "cat:popular_month" },
  ]);
  catButtons.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);
  return {
    text: "🎬 Qaysi bölimdagi kontentlarni körmoqçisiz?",
    inline_keyboard: catButtons,
    summaryText: `Katalog bölimlari körsatildi: ${visibleTop.map((c) => `${c.name} (${aggregateVisibleCount(c.id)})`).join(", ")}, Yangilar (${recentCount}), Eng maşhurlar (${popularCount}).`,
  };
}

async function sendEngagementHub(token: string, chatId: number): Promise<void> {
  const giftTitle = getDailyGiftBoxTitle();
  const appUrl = resolvePublicAppUrl();
  const bOnline = getBlindChatOnlineStats();
  const bchatBtnLabel =
    bOnline.totalOnline > 0
      ? `🔥 5 daq. suhbat (${bOnline.totalOnline})`
      : "🔥 5 daqiqalik suhbat";
  const rows: Array<Array<Record<string, unknown>>> = [
    [
      { text: "🪪 Kino-Pasport", callback_data: "eng:passport" },
      { text: "🔖 Xatçöplarim", callback_data: "eng:bookmarks" },
    ],
    [
      { text: giftTitle.shortLabelUz, callback_data: "eng:gift" },
      { text: "👥 Ovoz beriş", callback_data: "eng:poll_menu" },
    ],
    [
      { text: "🔔 Obunalarim", callback_data: "eng:subs" },
      { text: "🎯 Rasm / Video topiş", callback_data: "media:find" },
    ],
    [
      { text: "🟥 YouTube", web_app: { url: `${appUrl}/youtube` } },
      { text: "🎵 JanaTube", web_app: { url: `${appUrl}/janatube` } },
    ],
    [
      { text: "🎬 Uzmovi", web_app: { url: `${appUrl}/uzmovi` } },
      { text: "📸 Instagram", url: "https://www.instagram.com/" },
    ],
    [
      { text: bchatBtnLabel, callback_data: "bchat:menu" },
      { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
    ],
  ];
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: [
      "✨ <b>İmkoniyatlar markazi</b>",
      "",
      "• 🪪 <b>Kino-Pasport</b> — körganlar darajasi, nişonlar va oylik reyting",
      "• 🔖 <b>Xatçöplarim</b> — töxtagan fasl, qism va daqiqadan davom etiş",
      `• ${giftTitle.shortLabelUz} — har kuni 1 marta bepul sovğa`,
      "• <b>Ovoz beriş</b> — döstlar bilan birga film tanlaş",
      "• <b>Obunalarim</b> — sevimli janr va yangi qism eslatmalari",
      "• <b>Rasm / Video topiş</b> — kadr orqali film nomini topiş",
      "• 🟥 <b>YouTube</b> — hamma videolar (treyler, podkast, sport, kulgu)",
      "• 🎵 <b>JanaTube</b> — faqat qöşiq va musiqa (0.5×–3×, suzuvçi pleyer, oflayn, Tasbeh)",
      "• 🎬 <b>Uzmovi</b> — kinolar katalogi + botga yuboriş",
      "• 📸 <b>Instagram</b> — öz haqiqiy Instagram hisobingiz",
      `• 🔥 <b>5 daqiqalik suhbat</b> — anonim suhbat (hozir <b>${bOnline.totalOnline}</b> onlayn)`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

function buildBlindChatRevealLine(userId: number): string {
  const u = getUserById(userId);
  const name = escapeHtml(u?.firstName || "Foydalanuvçi");
  const handle = u?.username ? ` (@${escapeHtml(u.username)})` : "";
  return `👤 <a href="tg://user?id=${userId}">${name}</a>${handle}`;
}

async function sendBlindChatDecisionPrompt(
  token: string,
  session: BlindChatSessionRecord,
  headerText = "⏰ <b>5 daqiqa tugadi!</b>"
): Promise<void> {
  const text = [
    headerText,
    "",
    "Suhbat yoqdimi? <b>Faqat ikkingiz ham «👍 Yoqdi» bossangiz</b>, Telegram profillaringiz bir-biringizga oçiladi.",
    "Agar birortangiz ötkazib yuborsangiz, heç qanday iz qolmaydi.",
  ].join("\n");
  const reply_markup = {
    inline_keyboard: [
      [
        { text: "👍 Yoqdi — tanışaylik", callback_data: `bchat:like:${session.id}`, style: "success" },
      ],
      [
        { text: "⏭ Keyingi odam", callback_data: `bchat:skip:${session.id}` },
      ],
    ],
  };
  for (const uid of [session.userA, session.userB]) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: uid,
      text,
      parse_mode: "HTML",
      reply_markup,
    }).catch(() => undefined);
  }
}

function getBlindChatAuthorizedStaffIds(): number[] {
  const ids = new Set<number>();
  for (const m of getTeamMembers()) {
    ids.add(m.telegramUserId);
  }
  for (const fId of getAuthorizedFounderIds()) {
    ids.add(fId);
  }
  const trueFounder = getTrueFounderUserId();
  if (trueFounder) ids.add(trueFounder);
  return Array.from(ids);
}

function formatBlindChatStaffUserLine(userId: number): string {
  const u = getUserById(userId);
  const p = getBlindChatProfile(userId);
  const name = escapeHtml(u?.firstName || "Foydalanuvçi");
  const handle = u?.username ? ` @${escapeHtml(u.username)}` : "";
  const metaParts: string[] = [`ID <code>${userId}</code>`];
  if (p.gender) metaParts.push(getBlindChatGenderLabel(p.gender));
  if (p.ageGroup) metaParts.push(getBlindChatAgeLabel(p.ageGroup));
  return `<a href="tg://user?id=${userId}">${name}</a>${handle} (${metaParts.join(" · ")})`;
}

function buildBlindChatTranscriptLines(
  report: BlindChatReportRecord,
  messages: BlindChatMessageRecord[]
): string[] {
  if (messages.length === 0) {
    return ["<i>(Uşbu suhbatda yozilgan xabarlar topilmadi)</i>"];
  }
  return messages.map((m, idx) => {
    const d = new Date(m.createdAt);
    const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const roleLabel =
      m.senderId === report.accusedId ? "🔴 Ayblanuvçi" : "🔵 Şikoyatçi";
    const mark = report.reportedMsgId && m.id === report.reportedMsgId ? " ⚠️ <b>[Şikoyat]</b>" : "";
    return `${idx + 1}. [${hhmm}] ${roleLabel}${mark}: ${escapeHtml(m.text)}`;
  });
}

async function sendBlindChatTranscriptChunks(
  token: string,
  chatId: number,
  report: BlindChatReportRecord,
  headerHtml: string,
  replyMarkup?: Record<string, unknown>
): Promise<void> {
  const messages = getBlindChatMessages(report.sessionId, 200);
  const lines = buildBlindChatTranscriptLines(report, messages);
  const chunks: string[] = [];
  let current = `${headerHtml}\n\n📜 <b>Töliq yozişuv tarixi (${messages.length} xabar):</b>\n`;
  for (const line of lines) {
    if ((current + line + "\n").length > 3550) {
      chunks.push(current);
      current = "";
    }
    current += `${line}\n`;
  }
  if (current) chunks.push(current);

  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: chunks[i],
      parse_mode: "HTML",
      ...(isLast && replyMarkup ? { reply_markup: replyMarkup } : {}),
    }).catch(() => undefined);
  }
}

async function notifyStaffBlindChatCase(
  token: string,
  report: BlindChatReportRecord,
  badgeTitle: string,
  includeFullTranscript: boolean
): Promise<void> {
  const staffIds = getBlindChatAuthorizedStaffIds();
  if (staffIds.length === 0) return;

  const lines = [
    badgeTitle,
    "",
    `• Ariza kodi: <code>${report.id}</code>`,
    `• 🔵 <b>Şikoyatçi:</b> ${formatBlindChatStaffUserLine(report.reporterId)}`,
    `• 🔴 <b>Ayblanuvçi / Jabr tortgan:</b> ${formatBlindChatStaffUserLine(report.accusedId)}`,
    `• ⚠️ <b>Şikoyat qilingan xabar:</b> ${report.reportedText ? `«${escapeHtml(report.reportedText)}»` : "<i>(aniq xabar tanlanmagan)</i>"}`,
  ];
  if (report.appealText) {
    lines.push(`• 📝 <b>Ariza mazmuni:</b> «${escapeHtml(report.appealText)}»`);
    if (report.aiDueAt && report.status === "appealed") {
      const minsLeft = Math.max(1, Math.ceil((report.aiDueAt - Date.now()) / 60_000));
      lines.push(`• ⏱ <b>Avto AI tahlili:</b> agar körib çiqilmasa ~${minsLeft} daqiqada AI özi hal qiladi`);
    }
  }
  const headerHtml = lines.join("\n");
  const isPending = report.status === "open" || report.status === "appealed";
  const kb: Record<string, unknown> = {
    inline_keyboard: isPending
      ? [
          [
            { text: "✅ Asosli (jarima qolsin)", callback_data: `bchat:mod:uphold:${report.id}`, style: "danger" },
          ],
          [
            { text: "↩️ Asossiz — jarima şikoyatçiga!", callback_data: `bchat:mod:reverse:${report.id}`, style: "success" },
          ],
          [
            { text: "📜 Töliq çat tarixi", callback_data: `bchat:mod:transcript:${report.id}` },
            { text: "⚖️ Barça şikoyatlar", callback_data: "bchat:mod:list:pending" },
          ],
        ]
      : [
          [
            { text: "📜 Töliq çat tarixi", callback_data: `bchat:mod:transcript:${report.id}` },
            { text: "⚖️ Barça şikoyatlar", callback_data: "bchat:mod:list:all" },
          ],
        ],
  };

  for (const sid of staffIds) {
    if (includeFullTranscript) {
      await sendBlindChatTranscriptChunks(token, sid, report, headerHtml, kb);
    } else {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: sid,
        text: headerHtml,
        parse_mode: "HTML",
        reply_markup: kb,
      }).catch(() => undefined);
    }
  }
}

async function sendBlindChatOnboardingStep(
  token: string,
  chatId: number,
  userId: number,
  editMessageId?: number
): Promise<void> {
  const p = getBlindChatProfile(userId);
  let text = "";
  let inline_keyboard: Array<Array<Record<string, unknown>>> = [];

  if (!p.gender) {
    text = [
      "🔥 <b>5 daqiqalik Anonim Suhbat — Anketangiz</b>",
      "",
      "Suhbatni boşlaşdan oldin öz jinsingiz va yoşingizni belgilang (bu malumot anonim qoladi, faqat mos raqib topişga yordam beradi).",
      "",
      "1/3 — <b>Özingizning jinsingizni tanlang:</b>",
    ].join("\n");
    inline_keyboard = [
      BLIND_CHAT_GENDERS.map((g) => ({
        text: g.labelUz,
        callback_data: `bchat:set_gender:${g.key}`,
        style: "primary",
      })),
      [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
    ];
  } else if (!p.ageGroup) {
    text = [
      "🔥 <b>5 daqiqalik Anonim Suhbat — Anketangiz</b>",
      "",
      `• Jinsingiz: <b>${getBlindChatGenderLabel(p.gender)}</b>`,
      "",
      "2/3 — <b>Yoş oralig‘ingizni tanlang:</b>",
    ].join("\n");
    inline_keyboard = [
      [
        { text: "15–25 yoş", callback_data: "bchat:set_age:15-25" },
        { text: "25–30 yoş", callback_data: "bchat:set_age:25-30" },
      ],
      [
        { text: "30–35 yoş", callback_data: "bchat:set_age:30-35" },
        { text: "35–40 yoş", callback_data: "bchat:set_age:35-40" },
      ],
      [{ text: "40+ yoş", callback_data: "bchat:set_age:40+" }],
      [{ text: "↩️ Jinsni özgartiriş", callback_data: "bchat:profile_reset" }],
    ];
  } else {
    text = [
      "🔥 <b>5 daqiqalik Anonim Suhbat — Anketangiz</b>",
      "",
      `• Jinsingiz: <b>${getBlindChatGenderLabel(p.gender)}</b>`,
      `• Yoşingiz: <b>${getBlindChatAgeLabel(p.ageGroup)}</b>`,
      "",
      "3/3 — <b>Kim bilan suhbatlaşmoqçisiz?</b>",
    ].join("\n");
    inline_keyboard = [
      [
        { text: "👨 Yigit", callback_data: "bchat:set_pref:male" },
        { text: "👩 Qiz", callback_data: "bchat:set_pref:female" },
      ],
      [{ text: "🌐 Farqi yöq", callback_data: "bchat:set_pref:any", style: "success" }],
      [{ text: "↩️ Qaytadan belgilaş", callback_data: "bchat:profile_reset" }],
    ];
  }

  if (editMessageId) {
    await callTelegramWithToken(token, "editMessageText", {
      chat_id: chatId,
      message_id: editMessageId,
      text,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard },
    }).catch(async () => {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard },
      });
    });
    return;
  }
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard },
  });
}

async function sendBlindChatModPanel(
  token: string,
  chatId: number,
  filter: "all" | "pending" | "resolved" = "pending",
  editMessageId?: number
): Promise<void> {
  const sum = getBlindChatModerationSummary();
  const reports = listBlindChatReports({ status: filter, limit: 10 });

  const repLines = sum.topReporters.slice(0, 5).map((r) => {
    const u = getUserById(r.userId);
    return `  • ${escapeHtml(u?.firstName || "ID " + r.userId)} (<code>${r.userId}</code>): ${r.count} ta${r.falseCount > 0 ? ` (${r.falseCount} asossiz)` : ""}`;
  });
  const accLines = sum.topAccused.slice(0, 5).map((a) => {
    const u = getUserById(a.userId);
    return `  • ${escapeHtml(u?.firstName || "ID " + a.userId)} (<code>${a.userId}</code>): ${a.count} ta${a.clearedCount > 0 ? ` (${a.clearedCount} oqlandi)` : ""}`;
  });

  const text = [
    "⚖️ <b>Anonim çat şikoyat va arizalar paneli</b>",
    "",
    `• Jami şikoyatlar: <b>${sum.totalReports}</b>`,
    `• Kutilayotgan: <b>${sum.openCount}</b> oçiq · <b>${sum.appealedCount}</b> ariza`,
    `• Hal qilingan: <b>${sum.upheldCount}</b> asosli · <b>${sum.reversedCount}</b> asossiz (qaytarilgan)`,
    "",
    ...(repLines.length > 0 ? ["🔵 <b>Şikoyat qilganlar röyxati:</b>", ...repLines, ""] : []),
    ...(accLines.length > 0 ? ["🔴 <b>Jabr tortgan / ayblanganlar röyxati:</b>", ...accLines, ""] : []),
    `<i>Filtr: ${filter === "pending" ? "Kutilayotgan" : filter === "resolved" ? "Hal qilingan" : "Barçasi"} (${reports.length} ta)</i>`,
  ].join("\n");

  const inline_keyboard: Array<Array<Record<string, unknown>>> = [
    [
      { text: filter === "pending" ? "• Kutilayotgan" : "Kutilayotgan", callback_data: "bchat:mod:list:pending" },
      { text: filter === "resolved" ? "• Hal qilingan" : "Hal qilingan", callback_data: "bchat:mod:list:resolved" },
      { text: filter === "all" ? "• Barçasi" : "Barçasi", callback_data: "bchat:mod:list:all" },
    ],
  ];

  for (const r of reports) {
    const icon =
      r.status === "appealed"
        ? "📝"
        : r.status === "open"
          ? "⚠️"
          : r.status === "reversed" || r.status === "ai_reversed"
            ? "↩️"
            : "✅";
    const accName = (getUserById(r.accusedId)?.firstName || String(r.accusedId)).slice(0, 14);
    const repName = (getUserById(r.reporterId)?.firstName || String(r.reporterId)).slice(0, 12);
    inline_keyboard.push([
      {
        text: `${icon} ${repName} → ${accName} (${r.id.slice(-4)})`,
        callback_data: `bchat:mod:view:${r.id}`,
      },
    ]);
  }
  inline_keyboard.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);

  if (editMessageId) {
    await callTelegramWithToken(token, "editMessageText", {
      chat_id: chatId,
      message_id: editMessageId,
      text,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard },
    }).catch(async () => {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard },
      });
    });
    return;
  }
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard },
  });
}

async function sendBlindChatMenu(
  token: string,
  chatId: number,
  userId: number,
  isUnlimited: boolean,
  editMessageId?: number
): Promise<void> {
  const ban = getBlindChatBan(userId);
  const active = getActiveBlindChatForUser(userId);
  const waiting = getBlindChatQueueEntry(userId);
  const usage = getBlindChatDailyUsage(userId);
  const profile = getBlindChatProfile(userId);
  const online = getBlindChatOnlineStats();

  let text = "";
  let inline_keyboard: Array<Array<Record<string, unknown>>> = [];

  if (ban.banned) {
    const minsLeft = Math.max(1, Math.ceil((ban.bannedUntil - Date.now()) / 60_000));
    const hrs = Math.floor(minsLeft / 60);
    const mins = minsLeft % 60;
    const waitStr = hrs > 0 ? `${hrs} soat ${mins} daqiqa` : `${mins} daqiqa`;
    // Look up most recent complaint on this user so they can appeal right from the ban screen!
    const lastReport = listBlindChatReports({ status: "all", limit: 30 }).find(
      (r) => r.accusedId === userId && (r.status === "open" || r.status === "appealed")
    );
    text = [
      "🚫 <b>5 daqiqalik suhbat vaqtinça bloklangan</b>",
      "",
      `Takroriy şikoyatlar (${ban.reportsCount} ta) sababli sizga vaqtinça cheklov qöyildi.`,
      ...(lastReport?.reportedText
        ? [`⚠️ Oxirgi şikoyat qilingan xabar: «${escapeHtml(lastReport.reportedText)}»`]
        : []),
      `⏳ Qayta oçilişi: <b>${waitStr}</b>`,
      "",
      "<i>Agar şikoyat nohaq bölsa, ariza yuboring — vakolatli şaxslar yoki 35 daqiqada AI özi tekşirib adolatli hal qiladi.</i>",
    ].join("\n");
    inline_keyboard = [
      ...(lastReport && lastReport.status === "open"
        ? [[{ text: "📝 Ariza yuboriş (jarimani yeçiş)", callback_data: `bchat:appeal:${lastReport.id}`, style: "primary" }]]
        : []),
      [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
    ];
  } else if (active) {
    const secsLeft = Math.max(0, Math.ceil((active.endsAt - Date.now()) / 1000));
    const mm = Math.floor(secsLeft / 60);
    const ss = String(secsLeft % 60).padStart(2, "0");
    text = [
      "💬 <b>Anonim suhbat faol!</b>",
      "",
      `• Mavzu: <b>${getBlindChatInterestLabel(active.interest)}</b>`,
      `• Qolgan vaqt: <b>${mm}:${ss}</b>`,
      "",
      "Matnli xabaringizni şunday yozib yuboring — bot uni anonim tarzda suhbatdoşingizga yetkazadi.",
      "Har bir kelgan xabar ostida <b>⏹ Töxtatiş</b> va <b>⚠️ Şikoyat</b> tugmalari mavjud.",
    ].join("\n");
    inline_keyboard = [
      [
        { text: "⏹ Suhbatni tugatiş", callback_data: "bchat:end" },
        { text: "⚠️ Şikoyat", callback_data: `bchat:report:${active.id}`, style: "danger" },
      ],
      [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
    ];
  } else if (!isBlindChatProfileComplete(profile)) {
    await sendBlindChatOnboardingStep(token, chatId, userId, editMessageId);
    return;
  } else if (waiting) {
    text = [
      "🔎 <b>Suhbatdoş qidirilmoqda...</b>",
      "",
      `🟢 Hozir onlayn: <b>${online.totalOnline} ta</b> (${online.waitingCount} kutmoqda · ${online.activeUsers} suhbatda)`,
      `• Tanlangan mavzu: <b>${getBlindChatInterestLabel(waiting.interest)}</b>`,
      `• Qidirilayotgan jins: <b>${getBlindChatGenderLabel(profile.preferredGender)}</b>`,
      "",
      "Yangi mos foydalanuvçi qöşilganda bot sizlarni darhol anonim ulaydi!",
      "<i>Kutayotganingizda limit sarflanmaydi.</i>",
    ].join("\n");
    inline_keyboard = [
      [{ text: "❌ Navbatdan çiqiş", callback_data: "bchat:cancel", style: "danger" }],
      [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
    ];
  } else {
    const quotaLine = isUnlimited
      ? "👑 Tarifingiz: <b>Çeksiz suhbat</b> (ustuvor qidiruv)"
      : `🎟 Bugungi bepul limit: <b>${usage.remaining}/${usage.limit}</b> ta`;
    text = [
      "🔥 <b>5 daqiqalik Tasodifiy Suhbat</b>",
      "",
      `🟢 Hozir onlayn: <b>${online.totalOnline} ta</b> (${online.waitingCount} kutmoqda · ${online.activeUsers} suhbatda)`,
      `• Siz: <b>${getBlindChatGenderLabel(profile.gender)}</b>, ${getBlindChatAgeLabel(profile.ageGroup)}`,
      `• Qidiryapman: <b>${getBlindChatGenderLabel(profile.preferredGender)}</b>`,
      quotaLine,
      "",
      "• Oxirida <b>ikkingiz ham 👍</b> bossangizgina Telegram profillaringiz oçiladi",
      "• 🛡 Havola, @username, telefon raqam, haqorat va 18+ avtomatik bloklanadi",
      "• ⚖️ Nohaqlik bölsa ariza yuboring — 35 daqiqada admin yoki AI tekşiradi",
      "",
      "Qiziqiş mavzuyingizni tanlang:",
    ].join("\n");

    const [anyMeta, ...topicMetas] = BLIND_CHAT_INTERESTS;
    const anyWait = online.byInterest[anyMeta.key] || 0;
    inline_keyboard = [
      [
        {
          text: anyWait > 0 ? `${anyMeta.labelUz} (${anyWait})` : anyMeta.labelUz,
          callback_data: `bchat:go:${anyMeta.key}`,
          style: "success",
        },
      ],
    ];
    for (let i = 0; i < topicMetas.length; i += 2) {
      const pair = topicMetas.slice(i, i + 2).map((m) => {
        const cnt = online.byInterest[m.key] || 0;
        return {
          text: cnt > 0 ? `${m.labelUz} (${cnt})` : m.labelUz,
          callback_data: `bchat:go:${m.key}`,
        };
      });
      inline_keyboard.push(pair);
    }
    inline_keyboard.push([
      { text: "⚙️ Profilim (Jins/Yoş)", callback_data: "bchat:profile_reset" },
      { text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" },
    ]);
  }

  if (editMessageId) {
    await callTelegramWithToken(token, "editMessageText", {
      chat_id: chatId,
      message_id: editMessageId,
      text,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard },
    }).catch(async () => {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard },
      });
    });
    return;
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard },
  });
}

async function sendCatalogCategoriesMenu(token: string, chatId: number): Promise<void> {
  const payload = buildCatalogCategoriesPayload();
  appendAiSessionTurn(chatId, "assistant", payload.summaryText);
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: payload.inline_keyboard },
  });
}

async function sendAdminCatalogToolsMenu(token: string, chatId: number): Promise<void> {
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: "🗂 <b>Katalog bo‘limi vositalari</b>\n\nKino, multfilm va seriallarni istalgan miqdorda aqlli filtrlab joylash, ichki bo‘lim tugmalarini yaratish va tartiblash:",
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          { text: "➕ Kino / Qism qöşiş", callback_data: "adm:add_movie" },
          { text: "📺 Filmga qism qöşiş", callback_data: "adm:batch_ep" },
        ],
        [
          { text: "🧩 Tugmalar boşqaruvi", callback_data: "adm:cat_btns" },
          { text: "🔍 Qismlar böşliği", callback_data: "adm:gaps" },
        ],
        [
          { text: "✏️ Filmlarni tahrirlaş", callback_data: "adm:edit_list" },
          { text: "📋 Kodlar jadvali (/jadval)", callback_data: "adm:jadval" },
        ],
        [
          { text: "✨ AI nomlarini tartiblaş", callback_data: "adm:ai_clean_titles" },
          { text: "💾 Zaxira kanal (Eksport)", callback_data: "adm:backup_hub" },
        ],
        [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
      ],
    },
  });
}

async function sendAdminCategoryButtonsMenu(
  token: string,
  chatId: number,
  isPersonalBot = false
): Promise<void> {
  const allCats = getCategories();
  const visibleCats = allCats.filter((c) => !c.isHidden);
  const hiddenCount = allCats.filter((c) => c.isHidden).length;
  const boshqaChildren = (isPersonalBot ? visibleCats : allCats).filter(
    (c) => (c.parentId || "").toLowerCase() === "boshqa"
  );
  const published = getMovies(false);
  const countByCat = new Map<string, number>();
  for (const m of published) {
    countByCat.set(m.categoryId, (countByCat.get(m.categoryId) || 0) + 1);
  }
  const boshqaDirectCnt = countByCat.get("boshqa") || 0;
  const boshqaTotalCnt =
    boshqaDirectCnt + boshqaChildren.reduce((acc, c) => acc + (countByCat.get(c.id) || 0), 0);
  const lines = [
    "🧩 <b>Katalog tugmalari boşqaruvi</b>",
    "",
    `📂 Jami bölimlar: <b>${isPersonalBot ? visibleCats.length : allCats.length}</b>`,
    `📦 «Boşqa» içidagi tugmalar: <b>${boshqaChildren.length}</b> (jami kontent: <b>${boshqaTotalCnt}</b>)`,
    ...(!isPersonalBot ? [`🙈 Yaşirilgan tugmalar: <b>${hiddenCount}</b>`] : []),
    "",
    boshqaChildren.length > 0
      ? "Yangi tugma qöşsangiz avtomatik «Boşqa» içiga tuşadi. Pastdagi tugmalardan birini bosib kino qöşişingiz mumkin!"
      : isPersonalBot
        ? "Yangi tugma qöşsangiz avtomatik «Boşqa» içiga tuşadi:"
        : "Yangi tugma qöşsangiz avtomatik «Boşqa» içiga tuşadi. Şuningdek mavjud tugmalarni yaşiriş, nomini özgartiriş va tiklaşingiz mumkin:",
  ];
  const keyboard: Array<Array<Record<string, string>>> = [
    [
      { text: "➕ Tugma qöşiş", callback_data: "adm_cat_wiz:boshqa" },
    ],
  ];
  if (boshqaChildren.length > 0) {
    const publicChildren = boshqaChildren.filter((c) => !c.isHidden);
    for (let i = 0; i < publicChildren.length; i += 2) {
      keyboard.push(
        publicChildren.slice(i, i + 2).map((cc) => ({
          text: `➕ ${cc.name} (${countByCat.get(cc.id) || 0})`,
          callback_data: `adm_add_cat:${cc.id}`,
        }))
      );
    }
  }
  if (!isPersonalBot) {
    keyboard.push([
      { text: "🙈 Yaşiriş", callback_data: "adm:cat_hide_list" },
      { text: "✏️ Nomini özgartiriş", callback_data: "adm:cat_rename_list" },
    ]);
    keyboard.push([
      { text: `🔓 Yaşirilgan tugmalar (${hiddenCount})`, callback_data: "adm:cat_hidden_list" },
    ]);
  } else {
    keyboard.push([{ text: "✏️ Nomini özgartiriş", callback_data: "adm:cat_rename_list" }]);
  }
  keyboard.push([{ text: "⬅️ Katalog vositalari", callback_data: "adm:catalog_tools" }]);
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyboard },
  });
}

export function buildHiddenSectionGatePayload(
  userId: number,
  hasUnlimitedAccess: boolean
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, unknown>>>;
} {
  const tier = getUserSubscriptionTier(userId);
  const usage = getHiddenSectionUsage(userId);
  const searchUsage = getHiddenSearchUsage(userId, tier);

  if (!hasUnlimitedAccess && usage.remaining <= 0) {
    return {
      text: [
        "🔒 <b>Maxfiy rejimga kiriş uçun sizda limit tugadi!</b>",
        "",
        `Siz <b>${usage.limit}/${usage.limit}</b> marta bepul kiriş huquqingizdan töliq foydalandingiz.`,
        "Limitni oşiriş va çeksiz kiriş uçun <b>⭐ Premium</b> yoki <b>👑 VIP</b> tarifni sotib olişingiz kerak!",
      ].join("\n"),
      inline_keyboard: [
        [{ text: "👑 Premium / VIP tarifga ötiş", callback_data: "vip_info" }],
        [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
      ],
    };
  }

  const tierLabel = hasUnlimitedAccess
    ? tier === "vip"
      ? "👑 VIP"
      : tier === "premium"
        ? "⭐ Premium"
        : "🛡 Xodim"
    : "🆓 Free";

  const warningLine = hasUnlimitedAccess
    ? "«/maxfiy» buyruğidan foydalanasizmi? Tasdiqlaganingizdan söng maxfiy menyular oçiladi."
    : "⚠️ <b>«/maxfiy» buyruğidan foydalanasizmi?</b> Tasdiqlaş orqali sizdan <b>1 ta kiriş limiti</b> yeqiladi!";

  return {
    text: [
      "🔐 <b>Maxfiy bölim (/maxfiy) — Tasdiqlaş</b>",
      "",
      `👤 Holatingiz: <b>${tierLabel}</b>`,
      `🚪 Kiriş limiti: <b>${hasUnlimitedAccess ? "♾ Çeksiz" : `${usage.remaining}/${usage.limit} qolgan`}</b>`,
      `🔎 Kunlik qidiruv: <b>${tierLabel === "🛡 Xodim" ? "♾ Çeksiz" : `${searchUsage.remaining}/${searchUsage.limit}`}</b>`,
      "⏱ Avtomatik yopiliş: <b>25 daqiqadan</b> keyin",
      "",
      warningLine,
    ].join("\n"),
    inline_keyboard: [
      [{ text: "✅ Ha, tasdiqlayman", callback_data: "hidden:confirm_enter" }],
      ...(!hasUnlimitedAccess
        ? [[{ text: "👑 Premium / VIP (çeksiz kiriş)", callback_data: "vip_info" }]]
        : []),
      [{ text: "❌ Bekor qiliş", callback_data: "menu:main" }],
    ],
  };
}

async function sendHiddenSectionGate(
  token: string,
  chatId: number,
  userId: number,
  hasUnlimitedAccess: boolean
): Promise<void> {
  const payload = buildHiddenSectionGatePayload(userId, hasUnlimitedAccess);
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: payload.inline_keyboard },
  });
}

async function sendPublicCommandsTable(
  token: string,
  chatId: number,
  isStaff = false
): Promise<void> {
  const visible = PUBLIC_BOT_COMMANDS.filter(
    (c) => c.category !== "Boşqaruv" || isStaff
  );
  const grouped = new Map<string, typeof visible>();
  for (const c of visible) {
    const arr = grouped.get(c.category) ?? [];
    arr.push(c);
    grouped.set(c.category, arr);
  }
  const lines = ["📜 <b>CINEROVA — Buyruqlar jadvali</b>", ""];
  for (const [cat, items] of grouped.entries()) {
    lines.push(`<b>▸ ${escapeHtml(cat)}</b>`);
    for (const item of items) {
      lines.push(`<code>${escapeHtml(item.command)}</code> — ${escapeHtml(item.purpose)}`);
    }
    lines.push("");
  }
  lines.push("<i>💡 Maxsus yoki qo‘şimça buyruqlar yordam menyusidan doim oçiladi.</i>");
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]],
    },
  });
}

async function sendInBotPlatformHub(
  token: string,
  chatId: number,
  userId: number,
  isPersonalBot = false,
  blueprint?: BotBlueprint
): Promise<void> {
  const stats = computePlatformStats();
  const gates = !isPersonalBot ? listGroupGates() : [];
  const adminChs = !isPersonalBot ? listBotAdminChannels() : [];
  const text = [
    "🖥 <b>CINEROVA — Bot içidagi Platforma</b>",
    "<i>(Heç qanday tashqi sayt yoki login talab qilinmaydi!)</i>",
    "",
    `👥 Foydalanuvçilar: <b>${stats.totalUsers}</b> (bugun +${stats.joinedToday})`,
    `🎬 Katalog: <b>${stats.totalMovies}</b> kino/serial · <b>${stats.totalEpisodes}</b> qism`,
    `💰 Kutilayotgan tölovlar: <b>${stats.pendingPaymentsCount}</b> ta`,
    `📡 Admin kanallar: <b>${adminChs.length}</b> ta`,
    `🛡 Nazoratdagi guruhlar: <b>${gates.length}</b> ta`,
    `📜 Buyruqlar jadvali: <b>${PUBLIC_BOT_COMMANDS.length}</b> ta buyruq`,
  ].join("\n");
  const rows: Array<Array<Record<string, unknown>>> = [
    [
      { text: "🎬 Katalog boshqaruvi", callback_data: "adm:catalog_tools" },
      { text: "👑 VIP va Tölovlar", callback_data: "adm:vip_hub" },
    ],
    [
      { text: "📢 Xabar yuboriş", callback_data: "adm:broadcast" },
      { text: "📡 Admin kanallar", callback_data: "adm:admin_channels" },
    ],
    [
      { text: "🛡 Guruh nazorati", callback_data: "adm:groups" },
      { text: "📜 Buyruqlar jadvali", callback_data: "menu:commands" },
    ],
    [
      { text: "🏆 Oylik konkurs", callback_data: "adm:contest" },
      { text: "🤖 AI Arxitektor", callback_data: "adm:sozlash" },
    ],
    [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
  ];
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminGroupsTable(token: string, chatId: number): Promise<void> {
  const gates = listGroupGates();
  const lines = [
    "🛡 <b>Guruh nazorati (Faqat guruhlar uçun)</b>",
    "",
    gates.length === 0
      ? "Hozirça bot birorta guruhga qöşilmagan.\nBotni guruhga admin qilib qöşsangiz, bu yerda avtomatik paydo böladi."
      : `Jami ulangan guruhlar: <b>${gates.length} ta</b>\n<i>Sozlaş (majburiy kanal/guruh, odam qöşiş, zayafka) uçun guruh ustiga bosing.</i>`,
  ];
  const rows: Array<Array<Record<string, unknown>>> = [];
  for (const g of gates.slice(0, 12)) {
    const statusIcon = g.isEnabled ? "🟢" : "⚪️";
    const typeWarn = g.chatType === "supergroup" ? "" : " (oddiy)";
    const tCount = listGroupForceTargets(g.chatId).length;
    const gSet = getGroupControlSettings(g.chatId);
    const meta = [
      tCount > 0 ? `${tCount} manzil` : "",
      gSet.minInvites > 0 ? `${gSet.minInvites} odam` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    rows.push([
      {
        text: `${statusIcon} ${g.title}${typeWarn}${meta ? ` [${meta}]` : ""}`,
        callback_data: `adm_grp_cfg:${g.chatId}`,
      },
    ]);
  }
  rows.push([
    { text: `📨 Zayafkalar (${countAllPendingJoinRequests()})`, callback_data: "adm:join_reqs" },
    { text: "🔄 Yangilaş", callback_data: "adm:groups" },
  ]);
  rows.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminGroupDetailPanel(
  token: string,
  chatId: number,
  groupChatId: string
): Promise<void> {
  const gate = getGroupGate(groupChatId);
  if (!gate) {
    await sendAdminGroupsTable(token, chatId);
    return;
  }
  const settings = getGroupControlSettings(groupChatId);
  const targets = listGroupForceTargets(groupChatId);
  const jrChat = getJoinRequestChat(groupChatId);
  const jrModeLabel =
    jrChat?.mode === "auto"
      ? "🤖 Avto"
      : jrChat?.mode === "off"
        ? "⏸ Öçirilgan"
        : "✋ Qölda";

  const lines = [
    `🛡 <b>${escapeHtml(gate.title)}</b>`,
    `• Nazorat: <b>${gate.isEnabled ? "🟢 Yoqilgan" : "⚪️ Öçirilgan"}</b>`,
    `• Botga a’zolik şart: <b>${settings.requireBotStart ? "Ha" : "Yöq"}</b>`,
    `• Majburiy odam qöşiş: <b>${settings.minInvites > 0 ? `${settings.minInvites} ta` : "Öçirilgan"}</b>`,
    `• Reklama nazorati: <b>${settings.antiAdEnabled ? "🟢 Yoqilgan" : "⚪️ Öçirilgan"}</b>`,
    `• Sökiniş nazorati: <b>${settings.antiSwearEnabled ? "🟢 Yoqilgan" : "⚪️ Öçirilgan"}</b>`,
    `• 18+ jarimasi: <b>+${settings.nsfwFineInvites} ta odam qöşiş</b>`,
    `• Zayafka rejimi: <b>${jrModeLabel}</b>`,
    `• Ogohlantiriş öçiş vaqti: <b>${settings.warningTtlSec} soniya</b>`,
    "",
    `<b>Majburiy kanallar/guruhlar (faqat şu guruh uçun):</b>`,
  ];
  if (targets.length === 0) {
    lines.push("<i>Hozirça qöşilmagan. «➕ Kanal/Guruh qöşiş» tugmasini bosing.</i>");
  } else {
    for (const t of targets) {
      const icon = t.targetType === "group" ? "👥" : "📢";
      lines.push(`• ${icon} ${escapeHtml(t.targetTitle)} (<code>${escapeHtml(t.targetChatId)}</code>)`);
    }
  }
  lines.push(
    "",
    "<i>Guruh içida admin buyruqlari (oddiy a’zolarga körinmaydi):</i>",
    "<code>/majburiy @kanal</code> · <code>/majburiy_odam 3</code> · <code>/reklama on|off</code> · <code>/sokinish on|off</code> · <code>/jarima 5</code> · <code>/qollanma</code>"
  );

  const rows: Array<Array<Record<string, unknown>>> = [
    [
      {
        text: gate.isEnabled ? "🟢 Nazoratni öçiriş" : "⚪️ Nazoratni yoqiş",
        callback_data: `adm_grp_tog:${groupChatId}`,
      },
      {
        text: settings.requireBotStart ? "🤖 Bot şart: Ha" : "🤖 Bot şart: Yöq",
        callback_data: `adm_grp_bot:${groupChatId}`,
      },
    ],
    [
      {
        text: settings.antiAdEnabled ? "🚫 Reklama: Yoq" : "🚫 Reklama: Öçiq",
        callback_data: `adm_grp_ad:${groupChatId}`,
      },
      {
        text: settings.antiSwearEnabled ? "🤬 Sökiniş/18+: Yoq" : "🤬 Sökiniş/18+: Öçiq",
        callback_data: `adm_grp_sw:${groupChatId}`,
      },
    ],
    [
      {
        text: "➕ Kanal/Guruh qöşiş",
        callback_data: `adm_grp_add:${groupChatId}`,
      },
      {
        text: `📨 Zayafka: ${jrModeLabel}`,
        callback_data: `adm_jr_mode:${groupChatId}:grp`,
      },
    ],
    [
      { text: "0 odam", callback_data: `adm_grp_inv:${groupChatId}:0` },
      { text: "1 odam", callback_data: `adm_grp_inv:${groupChatId}:1` },
      { text: "3 odam", callback_data: `adm_grp_inv:${groupChatId}:3` },
      { text: "5 odam", callback_data: `adm_grp_inv:${groupChatId}:5` },
    ],
    [
      {
        text: "📖 Töliq guruh va Zayafka qöllanmasi",
        callback_data: `adm_grp_guide:${groupChatId}`,
      },
    ],
  ];
  for (const t of targets.slice(0, 6)) {
    rows.push([
      {
        text: `❌ ${t.targetType === "group" ? "👥" : "📢"} ${t.targetTitle}`,
        callback_data: `adm_grp_del:${groupChatId}:${t.id}`,
      },
    ]);
  }
  rows.push([{ text: "⬅️ Guruhlar röyxati", callback_data: "adm:groups" }]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminJoinRequestsPanel(
  token: string,
  chatId: number
): Promise<void> {
  const chats = listJoinRequestChats();
  const pending = listPendingJoinRequests(undefined, 10);
  const totalPending = countAllPendingJoinRequests();

  const lines = [
    "📨 <b>Zayafka (Qöşiliş sörovlari) bošqaruvi</b>",
    `Kutilayotgan sörovlar: <b>${totalPending} ta</b>`,
    "",
  ];
  if (chats.length === 0) {
    lines.push(
      "<i>Hozirça kanal yoki guruh ulangan emas.\nBotni kanal yoki guruhga admin qiling va «Zayafka bilan qöşiliş» havolasini yoqing.</i>"
    );
  } else {
    lines.push("<b>Chat rejimlari (ustiga bosib almaştiring):</b>");
    for (const c of chats.slice(0, 10)) {
      const icon = c.chatType === "channel" ? "📢" : "👥";
      const modeLabel =
        c.mode === "auto" ? "🤖 Avto" : c.mode === "off" ? "⏸ Öçirilgan" : "✋ Qölda";
      lines.push(
        `${icon} <b>${escapeHtml(c.title)}</b> — ${modeLabel} (kutilmoqda: ${c.pendingCount}, ✅ ${c.autoApprovedCount + c.manualApprovedCount})`
      );
    }
  }

  if (pending.length > 0) {
    lines.push("", "<b>Oxirgi kutilayotgan sörovlar:</b>");
    for (const r of pending.slice(0, 5)) {
      const handle = r.username ? ` @${r.username}` : "";
      lines.push(`• <b>${escapeHtml(r.firstName)}</b>${escapeHtml(handle)} (ID: <code>${r.userId}</code>)`);
    }
  }

  const rows: Array<Array<Record<string, unknown>>> = [];
  for (const c of chats.slice(0, 8)) {
    const icon = c.chatType === "channel" ? "📢" : "👥";
    const modeLabel =
      c.mode === "auto" ? "🤖 Avto" : c.mode === "off" ? "⏸ Öçirilgan" : "✋ Qölda";
    rows.push([
      {
        text: `${icon} ${c.title}: ${modeLabel}`,
        callback_data: `adm_jr_mode:${c.chatId}:jr`,
      },
    ]);
  }
  if (totalPending > 0) {
    rows.push([
      {
        text: `✅ Hammasini qabul qiliş (${totalPending})`,
        callback_data: "adm_jr_all:approve",
      },
    ]);
    for (const r of pending.slice(0, 5)) {
      rows.push([
        {
          text: `✅ ${r.firstName.slice(0, 18)}`,
          callback_data: `adm_jr_ok:${r.id}`,
        },
        {
          text: `❌ Rad`,
          callback_data: `adm_jr_no:${r.id}`,
        },
      ]);
    }
  }
  rows.push([
    { text: "📖 Zayafka qöllanmasi", callback_data: "adm_jr_guide" },
    { text: "🔄 Yangilaş", callback_data: "adm:join_reqs" },
  ]);
  rows.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function checkTargetMembership(
  token: string,
  userId: number,
  target: GroupForceTarget
): Promise<boolean> {
  try {
    const member = await callTelegramWithToken<{ status?: string }>(
      token,
      "getChatMember",
      { chat_id: target.targetChatId, user_id: userId }
    );
    const ok = new Set(["member", "administrator", "creator"]);
    return ok.has(String(member?.status || ""));
  } catch {
    return false;
  }
}

async function evaluateGroupMemberRequirements(
  token: string,
  groupChatId: string | number,
  userId: number
): Promise<{
  ok: boolean;
  needBotStart: boolean;
  missingTargets: GroupForceTarget[];
  currentInvites: number;
  minInvites: number;
}> {
  const settings = getGroupControlSettings(groupChatId);
  const targets = listGroupForceTargets(groupChatId);
  const needBotStart = settings.requireBotStart && !hasUserStartedBot(userId);
  const missingTargets: GroupForceTarget[] = [];
  for (const t of targets) {
    const joined = await checkTargetMembership(token, userId, t);
    if (!joined) missingTargets.push(t);
  }
  const currentInvites = getGroupInviteCount(groupChatId, userId);
  const invitesOk = settings.minInvites <= 0 || currentInvites >= settings.minInvites;
  return {
    ok: !needBotStart && missingTargets.length === 0 && invitesOk,
    needBotStart,
    missingTargets,
    currentInvites,
    minInvites: settings.minInvites,
  };
}

function buildGroupWarningButtons(
  groupChatId: string | number,
  userId: number,
  botHandle: string,
  missingTargets: GroupForceTarget[],
  needBotStart: boolean
): Array<Array<Record<string, string>>> {
  const rows: Array<Array<Record<string, string>>> = [];
  for (const t of missingTargets.slice(0, 5)) {
    const icon = t.targetType === "group" ? "👥" : "📢";
    const url =
      t.inviteLink ||
      (t.targetChatId.startsWith("@") ? `https://t.me/${t.targetChatId.slice(1)}` : "");
    if (url) {
      rows.push([{ text: `${icon} ${t.targetTitle}`, url }]);
    }
  }
  if (needBotStart) {
    rows.push([
      {
        text: "🤖 Botga kirib /start bosing",
        url: `https://t.me/${botHandle}?start=grp_${encodeURIComponent(String(groupChatId))}`,
      },
    ]);
  }
  rows.push([
    {
      text: "✅ Tasdiqlaş",
      callback_data: `grp:verify:${groupChatId}:${userId}`,
    },
  ]);
  return rows;
}

async function handleChatJoinRequestUpdate(
  token: string,
  req: NonNullable<TelegramUpdate["chat_join_request"]>,
  isPersonalBot: boolean
): Promise<void> {
  if (isPersonalBot) return;
  const rChat = req.chat;
  const rUser = req.from;
  const rawType = rChat.type === "group" || rChat.type === "supergroup" ? rChat.type : "channel";
  const title = rChat.title || rChat.username || `Chat ${rChat.id}`;
  const chatCfg = upsertJoinRequestChat({
    chatId: rChat.id,
    title,
    username: rChat.username,
    chatType: rawType,
  });

  if (chatCfg.mode === "off") return;

  const userStartedBot = hasUserStartedBot(rUser.id);
  const botHandle = getPrimaryBotUsernameClean();
  const dmChatId = req.user_chat_id || rUser.id;

  if (chatCfg.mode === "auto") {
    // STRICT: Even in AUTO mode, do NOT approve until user has started the bot!
    if (!userStartedBot) {
      const saved = upsertPendingJoinRequest({
        chatId: rChat.id,
        userId: rUser.id,
        firstName: rUser.first_name || "Foydalanuvçi",
        username: rUser.username,
        bio: req.bio,
        inviteLink: req.invite_link?.invite_link,
      });
      scheduleCloudSync();
      void callTelegramWithToken(token, "sendMessage", {
        chat_id: dmChatId,
        text: [
          `🔒 <b>«${escapeHtml(title)}»</b> ga zayafkangiz qabul qilindi!`,
          "",
          "Qöşilişni tasdiqlaş uçun avval botga kirib <b>/start</b> bosing, söngra pastdagi <b>«✅ Tasdiqlaş»</b> tugmasini bosing:",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🤖 Botga kirib /start bosing", url: `https://t.me/${botHandle}?start=jr_${saved.id}` }],
            [{ text: "✅ Tasdiqlaş", callback_data: `jr:verify:${saved.id}` }],
          ],
        },
      }).catch(() => undefined);
      logToFile("INFO", `Join request waiting for bot /start (auto mode): ${rUser.id} -> ${title}`);
      return;
    }

    try {
      await callTelegramWithToken(token, "approveChatJoinRequest", {
        chat_id: rChat.id,
        user_id: rUser.id,
      });
      incrementJoinRequestCounter(rChat.id, "auto");
      scheduleCloudSync();
      if (chatCfg.welcomeDm) {
        void callTelegramWithToken(token, "sendMessage", {
          chat_id: dmChatId,
          text: `🎉 Xuş kelibsiz, <b>${escapeHtml(rUser.first_name || "döst")}</b>!\n«<b>${escapeHtml(title)}</b>» ga sörovingiz avtomatik qabul qilindi.`,
          parse_mode: "HTML",
        }).catch(() => undefined);
      }
      logToFile("INFO", `Auto-approved join request: ${rUser.id} -> ${title}`);
    } catch (err) {
      logToFile(
        "WARN",
        `Auto-approve join request failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    return;
  }

  // Manual approval mode — also prompts user to /start the bot if they haven't yet!
  const saved = upsertPendingJoinRequest({
    chatId: rChat.id,
    userId: rUser.id,
    firstName: rUser.first_name || "Foydalanuvçi",
    username: rUser.username,
    bio: req.bio,
    inviteLink: req.invite_link?.invite_link,
  });
  scheduleCloudSync();

  if (!userStartedBot) {
    void callTelegramWithToken(token, "sendMessage", {
      chat_id: dmChatId,
      text: [
        `📨 <b>«${escapeHtml(title)}»</b> ga zayafkangiz yuborildi!`,
        "",
        "Admin qabul qilişi uçun avval botga kirib <b>/start</b> bosing, söngra <b>«✅ Tasdiqlaş»</b> tugmasini bosing:",
      ].join("\n"),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🤖 Botga kirib /start bosing", url: `https://t.me/${botHandle}?start=jr_${saved.id}` }],
          [{ text: "✅ Tasdiqlaş", callback_data: `jr:verify:${saved.id}` }],
        ],
      },
    }).catch(() => undefined);
  }

  const targets = getMainBotImportApprovalTargets();
  const handle = rUser.username ? `@${rUser.username}` : `ID: ${rUser.id}`;
  const icon = rawType === "channel" ? "📢" : "👥";
  const startBadge = userStartedBot
    ? "✅ Botga <b>/start</b> bosgan"
    : "⚠️ Botga hali <b>/start</b> bosmagan (qabul qiliş bloklangan)";
  for (const tid of targets) {
    void callTelegramWithToken(token, "sendMessage", {
      chat_id: tid,
      text: [
        `📨 <b>Yangi zayafka!</b>`,
        `${icon} Chat: <b>${escapeHtml(title)}</b>`,
        `👤 Foydalanuvçi: <b>${escapeHtml(rUser.first_name || "Foydalanuvçi")}</b> (${escapeHtml(handle)})`,
        `🤖 Holat: ${startBadge}`,
        req.bio ? `📝 Bio: <i>${escapeHtml(req.bio.slice(0, 120))}</i>` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ Qabul qiliş", callback_data: `adm_jr_ok:${saved.id}` },
            { text: "❌ Rad etiş", callback_data: `adm_jr_no:${saved.id}` },
          ],
          [
            {
              text: "🤖 Şu chatda Avto yoqiş",
              callback_data: `adm_jr_mode:${rChat.id}:jr`,
            },
          ],
        ],
      },
    }).catch(() => undefined);
  }
}

async function unmuteUserInGroup(
  token: string,
  chatId: number | string,
  userId: number,
  chatType?: string
): Promise<boolean> {
  // Telegram Bot API strictly permits restrictChatMember only on ordinary supergroups
  if (chatType && chatType !== "supergroup") {
    return true;
  }
  const fullPerms = {
    can_send_messages: true,
    can_send_audios: true,
    can_send_documents: true,
    can_send_photos: true,
    can_send_videos: true,
    can_send_video_notes: true,
    can_send_voice_notes: true,
    can_send_polls: true,
    can_send_other_messages: true,
    can_add_web_page_previews: true,
    can_invite_users: true,
  };
  try {
    await callTelegramWithToken(token, "restrictChatMember", {
      chat_id: chatId,
      user_id: userId,
      permissions: fullPerms,
      until_date: 0,
    });
    return true;
  } catch {
    // Legacy Bot API fallback
    try {
      await callTelegramWithToken(token, "restrictChatMember", {
        chat_id: chatId,
        user_id: userId,
        permissions: {
          can_send_messages: true,
          can_send_media_messages: true,
          can_send_polls: true,
          can_send_other_messages: true,
          can_add_web_page_previews: true,
        },
        until_date: 0,
      });
      return true;
    } catch {
      return false;
    }
  }
}

async function muteUserInSupergroup(
  token: string,
  chatId: number | string,
  userId: number
): Promise<boolean> {
  try {
    await callTelegramWithToken(token, "restrictChatMember", {
      chat_id: chatId,
      user_id: userId,
      permissions: {
        can_send_messages: false,
        can_send_audios: false,
        can_send_documents: false,
        can_send_photos: false,
        can_send_videos: false,
        can_send_video_notes: false,
        can_send_voice_notes: false,
        can_send_polls: false,
        can_send_other_messages: false,
        can_add_web_page_previews: false,
      },
      until_date: 0,
    });
    return true;
  } catch {
    return false;
  }
}

async function sendHiddenSectionHome(
  token: string,
  chatId: number,
  userId: number,
  hasUnlimitedAccess: boolean,
  isStaff = false,
  mKey?: string
): Promise<void> {
  const hiddenCats = getHiddenCategories();
  const hiddenItems = getHiddenSectionMovies();
  const usage = getHiddenSectionUsage(userId);
  const tier = getUserSubscriptionTier(userId);
  const searchUsage = getHiddenSearchUsage(userId, tier);
  const appUrl = resolvePublicAppUrl();
  const staffToken = isStaff ? signHiddenManageToken(userId) : "";
  const webUrl = `${appUrl}/maxfiy?uid=${encodeURIComponent(String(userId))}${
    staffToken ? `&ht=${encodeURIComponent(staffToken)}` : ""
  }`;
  const remMin = mKey ? getHiddenRemainingMinutes(mKey) : 25;

  const lines = [
    "🔐 <b>Maxfiy bölim</b>",
    hasUnlimitedAccess
      ? `✨ Kiriş holati: <b>${isStaff ? "Xodim (Çeksiz)" : tier === "vip" ? "👑 VIP" : "⭐ Premium"}</b>`
      : `⏳ Qolgan bepul kiriş: <b>${usage.remaining}/${usage.limit}</b>`,
    `🔎 Bugungi maxfiy qidiruv: <b>${isStaff ? "♾ Çeksiz" : `${searchUsage.remaining}/${searchUsage.limit}`}</b>`,
    `⏱ Avtomatik yopiliş: <b>${remMin} daqiqadan</b> keyin`,
    "",
    hiddenCats.length > 0
      ? `📂 Yaşirilgan bölimlar: <b>${hiddenCats.length} ta</b> (${hiddenItems.length} ta kontent)`
      : "📂 Hozirça yaşirilgan bölim mavjud emas.",
    `🔎 Maxfiy kodlar: faqat <code>q1, q2, ...</code> körinişida şu bölim içida işlaydi (umumiy qidirişda körinmaydi).`,
  ];

  const keyboard: Array<Array<Record<string, unknown>>> = [];
  if (isStaff) {
    for (let i = 0; i < hiddenCats.length; i += 2) {
      keyboard.push(
        hiddenCats.slice(i, i + 2).map((c) => {
          const cnt = hiddenItems.filter((m) => m.categoryId === c.id).length;
          return {
            text: `📁 ${c.name} (${cnt})`,
            callback_data: `hidden:cat:${c.id}:1`,
          };
        })
      );
    }
    if (hiddenCats.length > 0) {
      keyboard.push([
        {
          text: "➕ Maxfiyga video qöşiş",
          callback_data: `hidden:upload_pick`,
        },
      ]);
    }
  }
  keyboard.push([{ text: "🔎 q-kod orqali topiş", callback_data: "hidden:search" }]);
  if (/^https:\/\//i.test(webUrl)) {
    // Open in external browser on ais-dev- preview links so user's browser session avoids blank Telegram WebView Google login;
    // once published on a public non-dev HTTPS domain, open seamlessly inside Telegram Web App.
    if (isPrivateDevPreviewUrl(appUrl)) {
      keyboard.push([{ text: "🌐 Maxfiy katalog platformasi", url: webUrl }]);
    } else {
      keyboard.push([{ text: "🌐 Maxfiy katalog platformasi", web_app: { url: webUrl } }]);
    }
  }
  keyboard.push([
    /^https:\/\//i.test(appUrl)
      ? { text: "🔎 Google (çeklovsiz)", web_app: { url: `${appUrl}/google` } }
      : { text: "🔎 Google (çeklovsiz)", url: `${appUrl}/google` },
  ]);
  keyboard.push([{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]);

  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyboard },
  });
}

export function buildArenaHomePayload(params: {
  userId: number;
  userName?: string;
  username?: string | null;
  appUrl?: string;
}) {
  const baseUrl = (params.appUrl || resolvePublicAppUrl()).replace(/\/+$/, "");
  const isPrivate = isPrivateDevPreviewUrl(baseUrl);
  const qs = new URLSearchParams();
  if (params.userId > 0) qs.set("uid", String(params.userId));
  if (params.userName) qs.set("name", params.userName.slice(0, 60));
  if (params.username) qs.set("username", params.username.replace(/^@/, "").slice(0, 64));

  const makeBtn = (text: string, pathSuffix: string) => {
    const url = `${baseUrl}${pathSuffix}`;
    if (/^https:\/\//i.test(url) && !isPrivate) {
      return { text, web_app: { url } };
    }
    return { text, url };
  };

  const gameQs = new URLSearchParams(qs);
  gameQs.set("tab", "games");
  const chessQs = new URLSearchParams(qs);
  chessQs.set("tab", "games");
  chessQs.set("game", "chess");
  const checkersQs = new URLSearchParams(qs);
  checkersQs.set("tab", "games");
  checkersQs.set("game", "checkers");
  const chatQs = new URLSearchParams(qs);
  chatQs.set("tab", "chat");

  const lines = [
    "♟ <b>CINEROVA — Öyinlar va Jonli Çat</b>",
    "",
    "• <b>Şaxmat va Şaşka (Onlayn):</b> döstlar yoki tasodifiy raqib bilan real vaqtda öynang (reyting va revanş bilan).",
    "• <b>Ommaviy va Şaxsiy Çat:</b> liçkada gaplaşayotgandek qulay suhbat, stiker va rasm yuboriş.",
    "• <b>Bot a’zolari röyxati:</b> istalgan a’zoni liçkaga yoki öyinga bir tugma bilan taklif qiling.",
    "• Xabarlar har <b>48 soatda</b> avtomatik tozalanadi.",
  ];

  const inlineKeyboard: Array<Array<Record<string, unknown>>> = [];
  if (/^https?:\/\//i.test(baseUrl)) {
    inlineKeyboard.push([
      makeBtn("♔ Şaxmat öynaş", `/arena?${chessQs.toString()}`),
      makeBtn("⛀ Şaşka öynaş", `/arena?${checkersQs.toString()}`),
    ]);
    inlineKeyboard.push([makeBtn("💬 Jonli Çat va A’zolar", `/arena?${chatQs.toString()}`)]);
  }
  inlineKeyboard.push([{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]);

  return {
    text: lines.join("\n"),
    reply_markup: { inline_keyboard: inlineKeyboard },
  };
}

async function sendArenaMenu(
  token: string,
  chatId: number,
  userId: number,
  userName?: string,
  username?: string | null
): Promise<void> {
  const payload = buildArenaHomePayload({ userId, userName, username });
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: payload.reply_markup,
  });
}

export async function sendArenaInviteTelegramNotification(params: {
  targetUserId: number;
  senderId: number;
  senderName: string;
  senderUsername?: string | null;
  inviteType: "public_chat" | "dm" | "chess" | "checkers";
  roomCode?: string | null;
}): Promise<{ delivered: boolean; error?: string }> {
  const token = getBotToken();
  if (!token) {
    return { delivered: false, error: "Bot tokeni sozlanmagan." };
  }
  const baseUrl = resolvePublicAppUrl().replace(/\/+$/, "");
  const isPrivate = isPrivateDevPreviewUrl(baseUrl);
  const link = buildTelegramProfileLink(
    params.senderId,
    params.senderName,
    params.senderUsername
  );

  const qs = new URLSearchParams();
  qs.set("uid", String(params.targetUserId));
  let headline = "💬 <b>Suhbatga taklif!</b>";
  let detail = `${link.htmlLink} sizni CINEROVA <b>ommaviy çatiga</b> suhbatga taklif qildi.`;
  let buttonLabel = "💬 Çatga kiriş";

  if (params.inviteType === "dm") {
    headline = "💌 <b>Şaxsiy suhbatga taklif!</b>";
    detail = `${link.htmlLink} siz bilan <b>liçkada</b> gaplaşmoqçi.`;
    buttonLabel = "💬 Liçkani oçiş";
    qs.set("tab", "chat");
    qs.set("dm", String(params.senderId));
  } else if (params.inviteType === "chess") {
    headline = "♔ <b>Şaxmatga taklif!</b>";
    detail = `${link.htmlLink} sizni onlayn <b>Şaxmat</b> öyiniga taklif qildi.${params.roomCode ? `\nXona kodi: <code>${escapeHtml(params.roomCode)}</code>` : ""}`;
    buttonLabel = "♔ Şaxmatga qoşiliş";
    qs.set("tab", "games");
    qs.set("game", "chess");
    if (params.roomCode) qs.set("room", params.roomCode);
  } else if (params.inviteType === "checkers") {
    headline = "⛀ <b>Şaşkaga taklif!</b>";
    detail = `${link.htmlLink} sizni onlayn <b>Şaşka</b> öyiniga taklif qildi.${params.roomCode ? `\nXona kodi: <code>${escapeHtml(params.roomCode)}</code>` : ""}`;
    buttonLabel = "⛀ Şaşkaga qoşiliş";
    qs.set("tab", "games");
    qs.set("game", "checkers");
    if (params.roomCode) qs.set("room", params.roomCode);
  } else {
    qs.set("tab", "chat");
  }

  const targetUrl = `${baseUrl}/arena?${qs.toString()}`;
  const inlineBtn =
    /^https:\/\//i.test(targetUrl) && !isPrivate
      ? { text: buttonLabel, web_app: { url: targetUrl } }
      : { text: buttonLabel, url: targetUrl };

  try {
    const res = await callTelegramWithToken(token, "sendMessage", {
      chat_id: params.targetUserId,
      text: `${headline}\n\n${detail}\n\n<i>Xabarlar 48 soatda avtomatik tozalanadi.</i>`,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: [[inlineBtn]] },
    });
    if (!res) return { delivered: false, error: "Telegram xabari yuborilmadi." };
    return { delivered: true };
  } catch (err) {
    return {
      delivered: false,
      error: err instanceof Error ? err.message : "Telegram xatolik.",
    };
  }
}

async function sendHiddenCategoryList(
  token: string,
  chatId: number,
  categoryId: string,
  page = 1,
  isStaff = false
): Promise<void> {
  const isAll = categoryId === "all";
  const cat = isAll ? null : findCategoryByIdOrName(categoryId);
  const items = getHiddenSectionMovies(isAll ? undefined : categoryId).sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
  );
  const perPage = 8;
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const slice = items.slice((safePage - 1) * perPage, safePage * perPage);

  const lines = [
    `📁 <b>${isAll ? "Maxfiy katalog" : escapeHtml(cat?.name || categoryId)}</b> (${items.length} ta · ${safePage}/${totalPages}-sahifa)`,
    "",
    ...(slice.length > 0
      ? slice.map((m, idx) => {
          const epCnt = getEpisodes(m.id, true).length;
          const badge = epCnt > 0 ? ` · ${epCnt} qism` : "";
          const descShort = m.description?.trim()
            ? `\n   <i>${escapeHtml(m.description.trim().slice(0, 75))}${m.description.trim().length > 75 ? "…" : ""}</i>`
            : "";
          return `${(safePage - 1) * perPage + idx + 1}. <code>${escapeHtml(m.code)}</code> — <b>${escapeHtml(m.title)}</b>${badge}${descShort}`;
        })
      : ["Hozirça bu bölimda kontent qöşilmagan."]),
  ];

  const keyboard: Array<Array<Record<string, string>>> = [];
  for (let i = 0; i < slice.length; i += 2) {
    keyboard.push(
      slice.slice(i, i + 2).map((m) => ({
        text: m.title.length > 26 ? `${m.title.slice(0, 25)}…` : m.title,
        callback_data: `hidden:item:${m.id}`,
      }))
    );
  }
  if (totalPages > 1) {
    const navRow: Array<Record<string, string>> = [];
    if (safePage > 1) {
      navRow.push({ text: "⬅️ Oldingi", callback_data: `hidden:cat:${categoryId}:${safePage - 1}` });
    }
    navRow.push({ text: `${safePage}/${totalPages}`, callback_data: "noop" });
    if (safePage < totalPages) {
      navRow.push({ text: "Keyingi ➡️", callback_data: `hidden:cat:${categoryId}:${safePage + 1}` });
    }
    keyboard.push(navRow);
  }
  if (isStaff && !isAll) {
    keyboard.push([{ text: "➕ Shu bölimda video qöşiş", callback_data: `hidden:upload:${categoryId}` }]);
  }
  keyboard.push([{ text: "⬅️ Maxfiy bölim", callback_data: "hidden:home" }]);

  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyboard },
  });
}

async function sendHiddenVideoOrFallback(
  token: string,
  chatId: number,
  movie: MovieItem,
  episode?: EpisodeItem
): Promise<"video" | "poster" | "text"> {
  const fileId = episode?.videoFileId || movie.telegramFileId;
  const directVideoUrl = episode?.videoUrl || movie.videoUrl;
  const descText = movie.description?.trim()
    ? `\n\n📝 ${escapeHtml(movie.description.trim().slice(0, 500))}${movie.description.trim().length > 500 ? "…" : ""}`
    : "";
  const label = episode
    ? `<b>${escapeHtml(movie.title)}</b>\n${episode.season}-fasl · ${episode.episodeNumber}-qism${episode.title && episode.title !== `${episode.episodeNumber}-qism` ? ` — ${escapeHtml(episode.title)}` : ""}${descText}`
    : `<b>${escapeHtml(movie.title)}</b> (<code>${escapeHtml(movie.code)}</code>)${descText}`;
  const rows: Array<Array<Record<string, string>>> = [];
  if (episode) {
    const allEps = getEpisodes(movie.id, true);
    const idx = allEps.findIndex((e) => e.id === episode.id);
    if (idx >= 0 && idx + 1 < allEps.length) {
      const next = allEps[idx + 1];
      rows.push([{ text: `⏭ Keyingi qism (${next.episodeNumber}-qism)`, callback_data: `hidden:ep:${next.id}` }]);
    }
    rows.push([{ text: "📺 Barcha qismlar", callback_data: `hidden:item:${movie.id}` }]);
  } else {
    rows.push([{ text: "⬅️ Bölim royxati", callback_data: `hidden:cat:${movie.categoryId}:1` }]);
  }
  rows.push([{ text: "🔐 Maxfiy bölim", callback_data: "hidden:home" }]);

  const videoPayload =
    fileId ||
    (directVideoUrl && /^https:\/\//i.test(directVideoUrl) && !isPrivateDevPreviewUrl(directVideoUrl)
      ? directVideoUrl
      : "");
  if (videoPayload) {
    try {
      await callTelegramWithToken(token, "sendVideo", {
        chat_id: chatId,
        video: videoPayload,
        caption: label.slice(0, 1020),
        parse_mode: "HTML",
        supports_streaming: true,
        reply_markup: { inline_keyboard: rows },
      });
      return "video";
    } catch {
      // Fallback below
    }
  }
  const posterPhoto =
    movie.posterFileId ||
    (movie.posterUrl && /^https:\/\//i.test(movie.posterUrl) && !isPrivateDevPreviewUrl(movie.posterUrl)
      ? movie.posterUrl
      : "");
  if (posterPhoto) {
    try {
      await sendTrackedCatalogMessage(token, chatId, "sendPhoto", {
        chat_id: chatId,
        photo: posterPhoto,
        caption: `${label}\n\n⚠️ Video fayli hozirça mavjud emas yoki bot tokeniga biriktirilmagan.`.slice(0, 1020),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: rows },
      });
      return "poster";
    } catch {
      // Fallback to text below
    }
  }
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: `${label}\n\n⚠️ Video fayli hozirça mavjud emas yoki bot tokeniga biriktirilmagan.`,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
  return "text";
}

export async function sendHiddenMovieToBotChat(params: {
  userId: number;
  movieId: string;
  episodeId?: string;
}): Promise<{ ok: boolean; error?: string; movieTitle?: string; sentMode?: "video" | "poster" | "text" }> {
  const token = getBotToken();
  if (!token) return { ok: false, error: "Bot tokeni sozlanmagan." };
  if (!Number.isFinite(params.userId) || params.userId <= 0) {
    return { ok: false, error: "Telegram foydalanuvçi ID topilmadi." };
  }
  const movie = getHiddenSectionMovies().find(
    (m) => m.id === params.movieId || m.code.toLowerCase() === params.movieId.toLowerCase()
  );
  if (!movie) {
    return { ok: false, error: "Maxfiy kontent topilmadi." };
  }
  const eps = getEpisodes(movie.id, true);
  const episode = params.episodeId
    ? eps.find((e) => e.id === params.episodeId || e.code === params.episodeId)
    : undefined;
  try {
    const sentMode = await sendHiddenVideoOrFallback(token, params.userId, movie, episode);
    return { ok: true, movieTitle: movie.title, sentMode };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Botga yuborişda xatolik.",
    };
  }
}

async function sendHiddenItemDetail(
  token: string,
  chatId: number,
  movie: MovieItem,
  isStaff = false,
  seasonFilter?: number,
  page = 1
): Promise<void> {
  const allEps = getEpisodes(movie.id, true);
  if (allEps.length === 0) {
    await sendHiddenVideoOrFallback(token, chatId, movie);
    return;
  }
  const descLine = movie.description?.trim()
    ? `📝 ${escapeHtml(movie.description.trim().slice(0, 320))}${movie.description.trim().length > 320 ? "…" : ""}`
    : "";
  const posterPhoto =
    movie.posterFileId ||
    (movie.posterUrl && /^https:\/\//i.test(movie.posterUrl) && !isPrivateDevPreviewUrl(movie.posterUrl)
      ? movie.posterUrl
      : "");
  const seasons = Array.from(new Set(allEps.map((e) => e.season))).sort((a, b) => a - b);
  if (!seasonFilter && seasons.length > 1) {
    const gapReport = analyzeSeriesGaps(movie.id);
    const missingLines = gapReport.seasons
      .filter((s) => s.missingNumbers.length > 0)
      .map((s) => `⚠️ ${s.seasonNumber}-faslda yetishmayotgan qismlar: ${s.missingNumbers.slice(0, 10).join(", ")}`);
    const rows: Array<Array<Record<string, string>>> = seasons.map((sn) => {
      const cnt = allEps.filter((e) => e.season === sn).length;
      return [{ text: `📂 ${sn}-fasl (${cnt} qism)`, callback_data: `hidden:sea:${movie.id}:${sn}:1` }];
    });
    if (isStaff) {
      rows.push([
        { text: "➕ Qism / video qöşiş", callback_data: `hidden:upload:${movie.categoryId}:${movie.id}` },
        { text: "🖼 Rasm qöyiş", callback_data: `hidden:poster:${movie.id}` },
      ]);
    }
    rows.push([{ text: "⬅️ Bölim royxati", callback_data: `hidden:cat:${movie.categoryId}:1` }]);
    const seaText = [
      `🔐 <b>${escapeHtml(movie.title)}</b> (<code>${escapeHtml(movie.code)}</code>)`,
      `📅 ${movie.year} · 💎 ${escapeHtml(movie.quality)} · Jami ${allEps.length} qism`,
      ...(descLine ? ["", descLine] : []),
      ...(missingLines.length > 0 ? ["", ...missingLines] : []),
      "",
      "Faslni tanlang:",
    ].join("\n");
    if (posterPhoto) {
      try {
        await sendTrackedCatalogMessage(token, chatId, "sendPhoto", {
          chat_id: chatId,
          photo: posterPhoto,
          caption: seaText.slice(0, 1020),
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rows },
        });
        return;
      } catch {
        // fallback to text
      }
    }
    await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
      chat_id: chatId,
      text: seaText,
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: rows },
    });
    return;
  }

  const activeSeason = seasonFilter || seasons[0] || 1;
  const seasonEps = allEps
    .filter((e) => e.season === activeSeason)
    .sort((a, b) => a.episodeNumber - b.episodeNumber);
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(seasonEps.length / perPage));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const slice = seasonEps.slice((safePage - 1) * perPage, safePage * perPage);
  const gapReport = analyzeSeriesGaps(movie.id);
  const seaGap = gapReport.seasons.find((s) => s.seasonNumber === activeSeason);

  const lines = [
    `🔐 <b>${escapeHtml(movie.title)}</b> (<code>${escapeHtml(movie.code)}</code>)`,
    `📂 ${activeSeason}-fasl · Jami ${seasonEps.length} qism (${safePage}/${totalPages}-sahifa)`,
    ...(descLine ? [descLine] : []),
    ...(seaGap && seaGap.missingNumbers.length > 0
      ? [`⚠️ Yetishmayotgan qismlar: ${seaGap.missingNumbers.slice(0, 12).join(", ")}`]
      : []),
    "",
    ...slice.map((e) => {
      const sub = e.title && e.title !== `${e.episodeNumber}-qism` ? ` — ${escapeHtml(e.title)}` : "";
      return `• <b>${e.episodeNumber}-qism</b>${sub}`;
    }),
  ];

  const rows: Array<Array<Record<string, string>>> = [];
  for (let i = 0; i < slice.length; i += 2) {
    rows.push(
      slice.slice(i, i + 2).map((e) => {
        const shortSub = e.title && e.title !== `${e.episodeNumber}-qism` ? ` ${e.title.slice(0, 14)}` : "";
        return {
          text: `▶️ ${e.episodeNumber}-qism${shortSub}`,
          callback_data: `hidden:ep:${e.id}`,
        };
      })
    );
  }
  if (totalPages > 1) {
    const nav: Array<Record<string, string>> = [];
    if (safePage > 1) nav.push({ text: "⬅️", callback_data: `hidden:sea:${movie.id}:${activeSeason}:${safePage - 1}` });
    nav.push({ text: `${safePage}/${totalPages}`, callback_data: "noop" });
    if (safePage < totalPages) nav.push({ text: "➡️", callback_data: `hidden:sea:${movie.id}:${activeSeason}:${safePage + 1}` });
    rows.push(nav);
  }
  if (isStaff) {
    rows.push([
      { text: "➕ Qism / video qöşiş", callback_data: `hidden:upload:${movie.categoryId}:${movie.id}` },
      { text: "🖼 Rasm qöyiş", callback_data: `hidden:poster:${movie.id}` },
    ]);
  }
  rows.push([{ text: "⬅️ Bölim royxati", callback_data: `hidden:cat:${movie.categoryId}:1` }]);

  const detailText = lines.join("\n");
  if (posterPhoto && safePage === 1) {
    try {
      await sendTrackedCatalogMessage(token, chatId, "sendPhoto", {
        chat_id: chatId,
        photo: posterPhoto,
        caption: detailText.slice(0, 1020),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: rows },
      });
      return;
    } catch {
      // fallback to text
    }
  }
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: detailText,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminVipHub(token: string, chatId: number): Promise<void> {
  const stats = computePlatformStats();
  const activeVips = getManagedActiveVipSubscribers();
  const settings = getBotSettings();
  const banks = (settings.bankMethods?.length ? settings.bankMethods : DEFAULT_UZBEK_BANK_METHODS).filter(
    (b) => b.isActive
  );
  const bankLines =
    banks.length > 0
      ? banks.map(
          (b) =>
            `• <b>${escapeHtml(b.label)}:</b> <code>${escapeHtml(b.cardNumber || "—")}</code> (${escapeHtml(b.holderName || "CINEROVA")})`
        )
      : [`• <b>Asosiy karta:</b> <code>${escapeHtml(settings.paymentCardInfo || "Kiritilmagan")}</code>`];
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "👑 <b>VIP, Premium va Tölovlar markazi</b>",
      "",
      `💳 <b>Faol qabul kartalari (${banks.length}):</b>`,
      ...bankLines,
      "",
      `⏳ Kutilayotgan çeklar: <b>${stats.pendingPaymentsCount}</b> ta`,
      `👥 Faol obunaçilar: <b>${activeVips.length}</b> ta`,
      `💰 Tasdiqlangan tuşum: <b>${stats.approvedPaymentsRevenue.toLocaleString("ru-RU")} söm</b>`,
      "",
      "<b>Toifalar farqi:</b>",
      "• 👑 <b>VIP:</b> Mutlaqo <b>0 çeklov</b> (çeksiz qidiruv, ♾ sevimli, reklamasiz, majburiy obunasiz).",
      `• ⭐ <b>Premium:</b> Kengaytirilgan limitlar (kuniga <b>${settings.premiumDailySearchLimit} ta</b>, sevimlilar <b>${settings.premiumFavoritesLimit} ta</b>).`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          { text: `💳 Kutilayotgan tölovlar (${stats.pendingPaymentsCount})`, callback_data: "adm:payments" },
          { text: "🏦 Qabul kartalari", callback_data: "adm:bank_cards" },
        ],
        [
          { text: "👑 Obuna beriş", callback_data: "adm:grant_vip" },
          { text: `📋 Faol obunaçilar (${activeVips.length})`, callback_data: "adm:vip_list" },
        ],
        [
          { text: "🚫 VIPni bekor qiliş", callback_data: "adm:revoke_vip_tier:vip" },
          { text: "🚫 Premiumni bekor qiliş", callback_data: "adm:revoke_vip_tier:premium" },
        ],
        [
          { text: "📝 Tariflarni tahrirlaş", callback_data: "adm:edit_plans" },
          { text: "✏️ Tez karta kiritiş", callback_data: "adm:edit_card" },
        ],
        [
          { text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" },
        ],
      ],
    },
  });
}

async function sendAdminBankMethodsMenu(token: string, chatId: number): Promise<void> {
  const settings = getBotSettings();
  const methods: UzbekBankMethod[] =
    settings.bankMethods && settings.bankMethods.length > 0
      ? settings.bankMethods
      : DEFAULT_UZBEK_BANK_METHODS;
  const nat = methods.find((b) => b.id === "national");
  const visa = methods.find((b) => b.id === "visa");
  const activeCount = methods.filter((b) => b.isActive).length;
  const modeStatus =
    nat?.isActive && visa?.isActive
      ? "✅ Ikkalasi ham faol (Milliy + Viza)"
      : nat?.isActive
        ? "🇺🇿 Faqat Milliy karta faol"
        : visa?.isActive
          ? "💳 Faqat Viza karta faol"
          : "⏸ Hozirça kartalar öçirilgan";

  const lines = methods.map((b, idx) => {
    const icon = b.id === "visa" ? "💳" : "🇺🇿";
    const statusText = b.isActive ? "✅ Faol" : "⏸ Öçirilgan";
    return [
      `${idx + 1}. ${icon} <b>${escapeHtml(b.label)}</b> — ${statusText}`,
      `   Karta: <code>${escapeHtml(b.cardNumber || "Kiritilmagan")}</code>`,
      `   Egasi: <b>${escapeHtml(b.holderName || "CINEROVA")}</b>`,
    ].join("\n");
  });

  const rows: Array<Array<Record<string, string>>> = [
    [
      { text: `${nat?.isActive && !visa?.isActive ? "🔘" : "🇺🇿"} Faqat Milliy`, callback_data: "adm_bank_mode:national" },
      { text: `${!nat?.isActive && visa?.isActive ? "🔘" : "💳"} Faqat Viza`, callback_data: "adm_bank_mode:visa" },
      { text: `${activeCount === 2 ? "🔘" : "✅"} Ikkalasi ham`, callback_data: "adm_bank_mode:both" },
    ],
    ...methods.map((b) => [
      {
        text: `${b.isActive ? "✅ Yoqilgan" : "⏸ Öçirilgan"} · ${b.id === "visa" ? "Viza" : "Milliy"}`,
        callback_data: `adm_bank_tog:${b.id}`,
      },
      {
        text: `✏️ Tahrirlaş (${(b.cardNumber || "").slice(-4) || "karta"})`,
        callback_data: `adm_bank_edit:${b.id}`,
      },
    ]),
    [{ text: "⬅️ VIP va Tölovlar", callback_data: "adm:vip_hub" }],
  ];
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🏦 <b>Qabul Kartalarini Boşqariş</b>",
      `📊 Joriy tartib: <b>${modeStatus}</b>`,
      "",
      ...lines,
      "",
      "<i>Mijozlar Uzcard, Humo, Click, Payme, Uzum yoki Visa/Master orqali tölov qilişi mumkin — mablağ faqat siz yoqqan kartaga tuşadi.</i>",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminPlansEditMenu(token: string, chatId: number): Promise<void> {
  const plans = getVipPlans();
  const lines =
    plans.length === 0
      ? ["<i>Hozirça tariflar yöq. Pastdan yangi tarif qöşing.</i>"]
      : plans.map(
          (p, idx) =>
            `${idx + 1}. ${p.tier === "vip" ? "👑 VIP" : "⭐ Premium"} · <b>${escapeHtml(p.name)}</b> — <b>${p.priceUzs.toLocaleString("ru-RU")} söm</b> (${p.durationDays} kun)`
        );
  const rows: Array<Array<Record<string, string>>> = plans.map((p) => [
    {
      text: `✏️ ${p.tier === "vip" ? "👑" : "⭐"} ${p.name} · ${p.priceUzs.toLocaleString("ru-RU")} söm`,
      callback_data: `adm_plan_open:${p.id}`,
    },
    {
      text: p.tier === "vip" ? "⭐→Prem" : "👑→VIP",
      callback_data: `adm_plan_tier:${p.id}`,
    },
    {
      text: "🗑",
      callback_data: `adm_plan_del:${p.id}`,
    },
  ]);
  rows.push([
    { text: "➕ Yangi Premium tarif", callback_data: "adm_plan_add:premium" },
    { text: "➕ Yangi VIP tarif", callback_data: "adm_plan_add:vip" },
  ]);
  rows.push([{ text: "⬅️ VIP va Tölovlar", callback_data: "adm:vip_hub" }]);
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "📝 <b>Tariflar, Toifa va Narxlarni Tahrirlaş</b>",
      "",
      ...lines,
      "",
      "<i>Tahrirlaş uçun tarif nomini bosing yoki öngdagi tugma orqali toifani (VIP ↔ Premium) almaştiring.</i>",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminPlanDetailMenu(
  token: string,
  chatId: number,
  planId: string
): Promise<void> {
  const plan = getVipPlans().find((p) => p.id === planId);
  if (!plan) {
    await sendAdminPlansEditMenu(token, chatId);
    return;
  }
  const tierLabel = plan.tier === "vip" ? "👑 VIP (0 çeklov)" : "⭐ Premium";
  const swapTargetLabel = plan.tier === "vip" ? "⭐ Premium ga ötkaziş" : "👑 VIP ga ötkaziş";
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      `📝 <b>Tarif Sozlamalari: ${escapeHtml(plan.name)}</b>`,
      "",
      `🏷 Toifa: <b>${tierLabel}</b>`,
      `💰 Narx: <b>${plan.priceUzs.toLocaleString("ru-RU")} söm</b>`,
      `⏳ Muddat: <b>${plan.durationDays} kun</b> (${escapeHtml(plan.durationLabel)})`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "💰 Narx / Nomni özgartiriş", callback_data: `adm_plan_edit:${plan.id}` }],
        [{ text: `🔄 ${swapTargetLabel}`, callback_data: `adm_plan_tier:${plan.id}` }],
        [
          { text: "7 kun", callback_data: `adm_plan_days:${plan.id}:7` },
          { text: "15 kun", callback_data: `adm_plan_days:${plan.id}:15` },
          { text: "30 kun", callback_data: `adm_plan_days:${plan.id}:30` },
        ],
        [
          { text: "90 kun", callback_data: `adm_plan_days:${plan.id}:90` },
          { text: "180 kun", callback_data: `adm_plan_days:${plan.id}:180` },
          { text: "365 kun", callback_data: `adm_plan_days:${plan.id}:365` },
        ],
        [
          { text: "🗑 Tarifni öçiriş", callback_data: `adm_plan_del:${plan.id}` },
          { text: "⬅️ Tariflar röyxati", callback_data: "adm:edit_plans" },
        ],
      ],
    },
  });
}

async function sendAdminVipListView(token: string, chatId: number): Promise<void> {
  const subs = getManagedActiveVipSubscribers();
  const tableRows = subs.slice(0, 25).map((s) => {
    const uname = s.username
      ? (s.username.startsWith("@") ? s.username : `@${s.username}`).slice(0, 14)
      : "—";
    const idStr = String(s.userId);
    const tierLabel = s.tier === "vip" ? "VIP" : "Premium";
    const remStr = formatCompactRemainingTimer(s.expiresAt);
    return `${uname.padEnd(14)} | ${idStr.padEnd(10)} | ${tierLabel.padEnd(7)} | ${remStr}`;
  });

  const bodyText =
    subs.length === 0
      ? `📋 <b>Faol obunaçilar jadvali (0 ta)</b>\n\n<i>Hozirça faol obunaçilar yöq. «👑 Obuna beriş» orqali qöşişingiz mumkin.</i>`
      : [
          `📋 <b>Faol obunaçilar jadvali (${subs.length} ta)</b>`,
          "",
          "<pre>",
          `${"Username".padEnd(14)} | ${"ID".padEnd(10)} | ${"Obuna".padEnd(7)} | Qolgan`,
          "-".repeat(52),
          ...tableRows,
          "</pre>",
        ].join("\n");

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: bodyText,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        ...subs.slice(0, 8).map((s) => [
          {
            text: `➕ +30 kun · ${s.userId}`,
            callback_data: `adm_vip_ext:${s.userId}`,
          },
          {
            text: `🚫 ${s.tier === "vip" ? "VIP" : "Premium"} bekor · ${s.userId}`,
            callback_data: `adm_vip_rev:${s.tier}:${s.userId}`,
          },
        ]),
        [
          { text: "🚫 VIPni bekor qiliş", callback_data: "adm:revoke_vip_tier:vip" },
          { text: "🚫 Premiumni bekor qiliş", callback_data: "adm:revoke_vip_tier:premium" },
        ],
        [
          { text: "👑 Obuna beriş", callback_data: "adm:grant_vip" },
          { text: "⬅️ VIP markazi", callback_data: "adm:vip_hub" },
        ],
      ],
    },
  });
}

function getTashkentDateParts(nowMs = Date.now()): { year: number; month: number; day: number; monthKey: string } {
  const shifted = new Date(nowMs + 5 * 3600_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  return { year, month, day, monthKey: `${year}-${String(month).padStart(2, "0")}` };
}

function formatContestWinnerLabel(winner: { firstName?: string; username?: string; userId?: number }): string {
  const name = escapeHtml(winner.firstName || `Foydalanuvçi ${winner.userId || ""}`);
  if (winner.username) {
    const cleanU = winner.username.startsWith("@") ? winner.username : `@${winner.username}`;
    return `<b>${name}</b> (${escapeHtml(cleanU)})`;
  }
  return `<b>${name}</b>`;
}

async function announceContestWinner(
  contest: ContestRecord,
  winner: ContestParticipant | null,
  expiresAt?: number
): Promise<{ delivered: number; failed: number; blocked: number } | null> {
  const mainToken = getBotToken();
  if (!mainToken) return null;
  if (!winner) return null;

  const expStr = expiresAt
    ? new Date(expiresAt).toLocaleDateString("uz-UZ")
    : `${contest.prizeDays} kun`;

  await callTelegramWithToken(mainToken, "sendMessage", {
    chat_id: winner.userId,
    text: [
      "🎉🏆 <b>Tabriklaymiz! Siz oylik konkurs ğolibisiz!</b>",
      "",
      `📢 <b>${escapeHtml(contest.title)}</b> natijalariga köra tasodifiy tanlovda aynan siz ğolib deb topildingiz!`,
      `🎁 Sovğa: <b>1 oylik (${contest.prizeDays} kun) bepul ⭐ Premium</b> obuna avtomatik faollaştirildi!`,
      `⏳ Amal qiliş muddati: <b>${escapeHtml(expStr)}</b> gaça`,
      `🤝 Konkursda qöşgan döstlaringiz: <b>${winner.referralsCount} ta</b>`,
      "",
      "Yangi kinolar va kengaytirilgan imkoniyatlardan rohatlaning! 🍿",
    ].join("\n"),
    parse_mode: "HTML",
  }).catch(() => undefined);

  const winnerNick = winner.username
    ? `${winner.firstName} (${winner.username.startsWith("@") ? winner.username : `@${winner.username}`})`
    : winner.firstName;

  const bcResult = await broadcastToTelegramUsers({
    title: `🏆 ${contest.title} — Ğolib aniqlandi!`,
    message: [
      `🎉 Bu oygi konkursda ğolib: ${winnerNick} (${winner.referralsCount} ta jonli taklif)!`,
      `🎁 Ğolibga 1 oylik bepul ⭐ Premium obuna avtomatik berildi.`,
      "",
      "Siz ham keyingi oygi konkursda qatnaşiş uçun /konkurs buyruğini bosing va döstlaringizni taklif qiling! Har oyning 15-sanasida avtomatik random tarzda ğolib aniqlanadi — kim köp odam qöşsa, yutiş ehtimoli şuncha yuqori!",
    ].join("\n"),
    audience: "all",
    scope: "main_bot",
  });
  return bcResult;
}

async function runContestAutoDrawIfDue(): Promise<void> {
  const active = getActiveContest();
  if (!active) return;
  const nowParts = getTashkentDateParts();
  const isPastMonth = active.monthKey < nowParts.monthKey;
  const isDrawDayReached =
    active.monthKey === nowParts.monthKey && nowParts.day >= active.drawDay;
  if (!isPastMonth && !isDrawDayReached) return;

  const outcome = finishContestAndAwardWinner({
    contestId: active.id,
    autoDrawn: true,
    grantedBy: "Konkurs (Avto)",
  });
  if (outcome.contest && outcome.winner) {
    await announceContestWinner(outcome.contest, outcome.winner, outcome.expiresAt).catch(
      () => undefined
    );
  }
}

function stripHtmlToPlainPost(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:b|i|code|u|s|strong|em)>/gi, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

export const CINEROVA_LATEST_FEATURE_HIGHLIGHTS: ReadonlyArray<string> = [
  "• <b>Aqlli qidiruv</b> — nomi, <b>kadri</b>, <b>video</b> yoki <b>ovozi</b> bilan 1 soniyada topadi",
  "• <b>Xatçöp</b> — serialni töxtagan daqiqangizdan ertaga davom etasiz",
  "• <b>Kino-Pasport</b> — darajangiz oşadi va <b>har 2 oyda Top-3 ga bepul ⭐ Premium</b> beriladi",
  "• <b>5 daqiqalik Anonim Suhbat</b> — jins/yoş/qiziqiş böyiça moslaş, jonli onlayn soni, xabar tagida şikoyat va 35 daqiqada <b>AI tekşiruvi</b>",
  "• <b>Yangilangan Şaxmat & Şaşka</b> — 5 haşamatli martaba (Bronza–Şohona), 10/15/20/25+5s taymer, kuçli AI, jonli yozişuv, ovoz va rasm",
  "• <b>YouTube</b> — botning özida reklamasiz, keyingi qöşiq/videoga avtomatik ötadigan lenta",
  "• <b>30+ jonli guruh öyinlari</b> — solo, botga qarşi, 2–4 kişilik va şeriklikda",
  "• <b>Kunlik sirli sovğa</b>, <b>Ovoz beriş</b>, <b>Obunalar</b> va <b>AI Yordamçi</b>",
  "• <b>Şaxsiy kino bot</b> oçiş imkoni va qulay guruh nazorati",
];

export interface ForwardPromoPost {
  text: string;
  copyText: string;
  buttonText: string;
  url: string;
  inlineButtons: Array<Array<{ text: string; url: string; style?: TelegramButtonStyle }>>;
}

export function buildContestForwardPost(params: {
  refLink: string;
  drawDay: number;
  minReferrals: number;
  contestTitle?: string;
  publicMoviesCount?: number;
}): ForwardPromoPost {
  const count = Math.max(0, Math.floor(params.publicMoviesCount ?? 0));
  const libraryLine =
    count > 0
      ? `• <b>${count}+ ta</b> özbekça tarjima film, serial va multfilm (HD / Full HD)`
      : "• Eng yangi özbekça tarjima filmlar, seriallar va multfilmlar (HD / Full HD)";
  const titleLine = params.contestTitle
    ? `🏆 <b>${escapeHtml(params.contestTitle)}</b>`
    : "🏆 <b>OYLIK BEPUL PREMIUM KONKURSI</b>";

  const text = [
    "🔥 <b>BEPUL 1 OYLIK ⭐ PREMIUM YUTIB OLING!</b>",
    "",
    "🎬 <b>CINEROVA</b> — hamma yangi kinolar, seriallar va köngiloçar imkoniyatlar bitta botda:",
    libraryLine,
    "• Tez va reklamasiz tomosha, barcha qismlar tartibli",
    "• <b>5 daq. Anonim Suhbat</b> (jins/yoş/AI tekşiruvi), <b>Şaxmat & Şaşka</b> (5 martaba, kuçli AI, ovozli çat)",
    "• Içida <b>YouTube</b> (avto-keyingi video), <b>30+ jonli guruh öyinlari</b> va <b>Kino-Pasport</b> bor",
    "",
    titleLine,
    "🎁 Sovğa: <b>1 oylik (30 kun) bepul ⭐ Premium</b> obuna",
    `📅 Ğolib: har oyning <b>${params.drawDay}-sanasida</b> avtomatik random aniqlanadi`,
    `👥 Şart: botga kirib kamida <b>${params.minReferrals} ta</b> döst taklif qiling!`,
    "",
    "👇 <b>Hoziroq qöşiling va bepul Premiumga da’vogar böling:</b>",
    params.refLink,
  ].join("\n");

  return {
    text,
    copyText: stripHtmlToPlainPost(text),
    buttonText: "🎁 Konkursga qöşiliş",
    url: params.refLink,
    inlineButtons: [
      [
        { text: "🎁 Konkursga qöşiliş", url: params.refLink, style: G },
        { text: "✨ Botni sinab köriş", url: params.refLink, style: B },
      ],
    ],
  };
}

export function buildInviteForwardPost(params: {
  refLink: string;
  publicMoviesCount?: number;
  mode?: "general" | "personal_bot";
}): ForwardPromoPost {
  const count = Math.max(0, Math.floor(params.publicMoviesCount ?? 0));
  const libraryLine =
    count > 0
      ? `• <b>${count}+ ta</b> özbekça tarjima film, serial va multfilm (HD / Full HD)`
      : "• Eng yangi özbekça tarjima filmlar, seriallar va multfilmlar (HD / Full HD)";

  if (params.mode === "personal_bot") {
    const text = [
      "🎬 <b>Öz şaxsiy kino botingizni 2 daqiqada oçing!</b>",
      "",
      "<b>CINEROVA</b>’da tayyor kino bazasi, qidiruv, kanallar va Premium tizimi bitta joyda:",
      libraryLine,
      "• Tayyor özbekça tarjima kinolar va seriallar bazasi",
      "• Kadr, ovoz yoki nom bilan 1 soniyada qidiruv",
      "• <b>Şaxmat & Şaşka</b>, <b>5 daq. Anonim Suhbat</b> va <b>YouTube</b> imkoniyatlari",
      "• Döstlar taklif qilib muddatni <b>bepul</b> uzaytiriş imkoni",
      "",
      "👇 <b>Hoziroq kirib köring:</b>",
      params.refLink,
    ].join("\n");
    return {
      text,
      copyText: stripHtmlToPlainPost(text),
      buttonText: "🤖 Botni oçiş",
      url: params.refLink,
      inlineButtons: [
        [
          { text: "🤖 Botni oçiş", url: params.refLink, style: G },
          { text: "✨ Sinab köriş", url: params.refLink, style: B },
        ],
      ],
    };
  }

  const text = [
    "🎬 <b>Kino izlab kanallardan-kanallarga sakraşni töxtating!</b>",
    "",
    "Hamma yangi premyeralar, özbekça seriallar va multfilmlar bitta joyda — <b>CINEROVA</b>’da!",
    "",
    "✨ <b>Nega hamma şu botga ötyapti?</b>",
    libraryLine,
    "• Nomi, <b>kadri</b> yoki <b>ovozi</b> bilan 1 soniyada topadi",
    "• <b>Xatçöp</b> — töxtagan daqiqangizdan ertaga davom etasiz",
    "• <b>Kino-Pasport</b> — har 2 oyda Top-3 ga <b>bepul ⭐ Premium</b>!",
    "• <b>5 daqiqalik Anonim Suhbat</b> — jins/yoş/qiziqiş böyiça moslaş, jonli onlayn va <b>AI adolat tekşiruvi</b>",
    "• <b>Yangilangan Şaxmat & Şaşka</b> — 5 martaba, 10/15/20/25+5s taymer, kuçli AI va ovozli çat",
    "• Içida <b>YouTube</b> (avto-keyingi video) va <b>30+ jonli guruh öyinlari</b> ham bor",
    "",
    "👇 <b>Bir marta kiring — boşqa kino bot qidirmaysiz:</b>",
    params.refLink,
  ].join("\n");

  return {
    text,
    copyText: stripHtmlToPlainPost(text),
    buttonText: "🎬 Hoziroq qöşiliş",
    url: params.refLink,
    inlineButtons: [
      [
        { text: "🎬 Hoziroq qöşiliş", url: params.refLink, style: G },
        { text: "✨ Botni sinab köriş", url: params.refLink, style: B },
      ],
    ],
  };
}

export function buildVipReferralForwardPost(params: {
  refLink: string;
  publicMoviesCount?: number;
  requiredRefs?: number;
  rewardDays?: number;
}): ForwardPromoPost {
  const count = Math.max(0, Math.floor(params.publicMoviesCount ?? 0));
  const reqRefs = params.requiredRefs ?? VIP_REFERRAL_REQUIRED;
  const rewardDays = params.rewardDays ?? VIP_REFERRAL_REWARD_DAYS;
  const libraryLine =
    count > 0
      ? `• <b>${count}+ ta</b> özbekça tarjima film, serial va multfilm (HD / Full HD)`
      : "• Eng yangi özbekça tarjima filmlar, seriallar va multfilmlar (HD / Full HD)";

  const text = [
    "🔥 <b>BITTA BOT — HAMMA KINO VA KÖNGILOÇAR XIZMATLAR BIR JOYDA!</b>",
    "",
    "🎬 <b>CINEROVA</b>’ga bir marta kiring — boşqa kanal va bot qidirmaysiz:",
    libraryLine,
    ...CINEROVA_LATEST_FEATURE_HIGHLIGHTS,
    "",
    "👑 <b>BEPUL 3 OYLIK VIP AKSIYASI:</b>",
    `🎁 Kamida <b>${reqRefs} ta</b> döstingizni şaxsiy havolangiz bilan taklif qiling — sizga <b>3 oylik (${rewardDays} kun) BEPUL 👑 VIP</b> tarifi beriladi!`,
    "<i>(Çeksiz qidiruv, çeksiz sevimlilar va barça yopiq imkoniyatlar!)</i>",
    "",
    "👇 <b>Hoziroq qöşiling va öz bepul VIP’ingizga yöl oçing:</b>",
    params.refLink,
  ].join("\n");

  return {
    text,
    copyText: stripHtmlToPlainPost(text),
    buttonText: "🎬 Hoziroq qöşiliş",
    url: params.refLink,
    inlineButtons: [
      [
        { text: "🎬 Hoziroq qöşiliş", url: params.refLink, style: G },
        { text: "✨ Botni sinab köriş", url: params.refLink, style: B },
      ],
    ],
  };
}

function buildVipProgressBar(current: number, target: number): string {
  const safeTarget = Math.max(1, target);
  const ratio = Math.max(0, Math.min(1, current / safeTarget));
  const filled = Math.round(ratio * 10);
  return `${"🟩".repeat(filled)}${"⬜".repeat(10 - filled)}`;
}

async function sendVipReferralHub(
  token: string,
  chatId: number,
  userId: number,
  blueprint?: BotBlueprint
): Promise<void> {
  const botHandle = (blueprint?.botUsername || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
  const refLink = `https://t.me/${botHandle}?start=ref_${userId}`;
  const publicMoviesCount = getMovies(true).filter((m) => !m.isHiddenSection).length;
  const bal = getUserReferralBalance(userId);
  const req = VIP_REFERRAL_REQUIRED;
  const pct = Math.min(100, Math.floor((bal.availableReferrals / req) * 100));
  const remaining = Math.max(0, req - bal.availableReferrals);
  const bar = buildVipProgressBar(bal.availableReferrals, req);

  const forwardPost = buildVipReferralForwardPost({
    refLink,
    publicMoviesCount,
    requiredRefs: req,
    rewardDays: VIP_REFERRAL_REWARD_DAYS,
  });

  // 1) Pure forward-ready promo post (only direct colored URL buttons, preserved when forwarded)
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: forwardPost.text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: forwardPost.inlineButtons,
    },
  });

  // 2) Personal VIP referral dashboard & claim controls
  const statusLine =
    bal.availableReferrals >= req
      ? `🎉 <b>Tabriklaymiz! ${req} ta döst töpladingiz!</b> Pastdagi tugma orqali 3 oylik bepul 👑 VIP’ni hoziroq faollaştiring!`
      : `⏳ 3 oylik bepul VIP uçun yana <b>${remaining} ta</b> döst qoldi!`;

  const inlineKeyboard: Array<Array<Record<string, unknown>>> = [
    ...(bal.availableReferrals >= req
      ? [[{ text: `👑 3 oylik VIP’ni faollaştiriş (${req} ta)`, callback_data: "vipref:claim", style: G }]]
      : []),
    [
      { text: "📤 Guruhga yuboriş (İnlayn)", switch_inline_query: "vip", style: G },
      { text: "📋 Postni nusxalaş", copy_text: { text: forwardPost.copyText }, style: B },
    ],
    [
      { text: "🏆 Top referalçilar", callback_data: "vipref:top" },
      { text: "🔄 Yangilaş", callback_data: "vipref:open" },
    ],
    [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
  ];

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "👆 <b>Yuqoridagi postni töğridan-töğri forward qiling — yoki pastdan 1 bosişda istalgan guruhga rangli tugmalar bilan yuboring!</b>",
      "",
      "👑 <b>3 OYLIK BEPUL VIP PROGRESSI</b>",
      `${bar} <b>${bal.availableReferrals} / ${req}</b> (${pct}%)`,
      `• Jami taklif qilgan döstlaringiz: <b>${bal.totalReferrals} ta</b>`,
      `• Sarflangan referallar: <b>${bal.usedReferrals} ta</b>`,
      `• Mavjud balans: <b>${bal.availableReferrals} ta</b>`,
      "",
      statusLine,
      "",
      `<i>💡 Şart: <b>3 oylik (${VIP_REFERRAL_REWARD_DAYS} kun) bepul VIP</b> tarifini oliş uçun eng kamida <b>${req} ta</b> haqiqiy odam qöşişingiz kerak. Har bir yangi ${req} ta döst uçun yana +3 oy VIP olişingiz mumkin!</i>`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: inlineKeyboard },
  });
}

async function sendVipReferralTop(
  token: string,
  chatId: number,
  userId: number
): Promise<void> {
  const leaders = getTopReferrers(10);
  const myBal = getUserReferralBalance(userId);
  const req = VIP_REFERRAL_REQUIRED;
  const rowsText =
    leaders.length === 0
      ? ["<i>Hozirça heç kim döst taklif qilmagan — birinçi böling!</i>"]
      : leaders.map((u, idx) => {
          const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}.`;
          const mark = u.referralsCount >= req ? "👑" : `(${u.referralsCount}/${req})`;
          return `${medal} <b>${escapeHtml(u.firstName)}</b> — ${u.referralsCount} ta ${mark}`;
        });

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🏆 <b>TOP REFERALÇILAR REYTINGI</b>",
      `Sizning natijangiz: <b>${myBal.totalReferrals} ta</b> (mavjud: <b>${myBal.availableReferrals}/${req}</b>)`,
      "",
      ...rowsText,
      "",
      `<i>👑 ${req} ta va undan köp odam qöşganlar — 3 oylik bepul VIP sohiblari!</i>`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "🎁 Referal postim (Forward)", callback_data: "vipref:open" }],
        [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
      ],
    },
  });
}

async function sendContestUserView(
  token: string,
  chatId: number,
  userId: number,
  blueprint?: BotBlueprint,
  section: "hub" | "rules" | "leaderboard" | "top" | "chance" | "ref" = "hub"
): Promise<void> {
  const botHandle = (blueprint?.botUsername || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
  const active = getActiveContest();
  const latest = active || getLatestContest();
  const contestRefLink = `https://t.me/${botHandle}?start=c_${userId}`;
  const publicMoviesCount = getMovies(true).filter((m) => !m.isHiddenSection).length;

  const myCount = active ? getUserContestCount(active.id, userId) : 0;
  const minReq = latest?.minReferrals ?? 5;
  const enrolled = active ? isContestEnrolled(active.id, userId) || myCount > 0 : false;
  const participants = active ? getContestParticipants(active.id) : [];
  const totalEligibleWeight = participants
    .filter((p) => p.isEligible)
    .reduce((sum, p) => sum + p.referralsCount, 0);
  const myChance =
    active && myCount >= minReq && totalEligibleWeight > 0
      ? ((myCount / totalEligibleWeight) * 100).toFixed(1)
      : "0";
  const myRankIdx = participants.findIndex((p) => p.userId === userId);
  const myRankLabel = myRankIdx >= 0 ? `#${myRankIdx + 1}` : "—";

  const winnerLine =
    !active && latest?.winnerUserId
      ? `🏅 <b>So‘nggi ğolib:</b> ${formatContestWinnerLabel({
          firstName: latest.winnerName,
          username: latest.winnerUsername,
          userId: latest.winnerUserId,
        })}`
      : "";

  // If active contest exists and user hasn't confirmed participation yet (and not reading rules)
  if (active && !enrolled && section !== "rules") {
    const preLines = [
      "🏆 <b>KONKURSGA QATNAŞIŞ</b>",
      "",
      `✨ <b>${escapeHtml(active.title)}</b>`,
      "🎁 Sovğa: <b>1 oylik bepul ⭐ Premium</b> obuna",
      `📅 Ğolib: har oyning <b>${active.drawDay}-sanasida</b> tasodifiy (random) aniqlanadi`,
      `👥 Şart: kamida <b>${minReq} ta döst</b> taklif qiliş`,
      "",
      "👇 Ishtirok etişni tasdiqlang:",
    ];
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: preLines.join("\n"),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "✅ Qatnaşişni tasdiqlaş", callback_data: "konkurs:join_confirm" }],
          [{ text: "📋 Şartlar", callback_data: "konkurs:rules" }],
          [{ text: "⬅️ Orqaga", callback_data: "menu:profile" }],
        ],
      },
    });
    return;
  }

  let text = "";
  const keyboard: Array<Array<Record<string, string>>> = [];

  if (section === "rules") {
    text = [
      "📋 <b>Konkurs şartlari va qonunlari</b>",
      "",
      "• Sovğa: <b>1 oylik (30 kun) bepul ⭐ Premium</b>",
      `• Ğolib har oyning <b>${latest?.drawDay ?? 15}-sanasida</b> avtomatik random aniqlanadi`,
      `• Qatnaşiş uçun kamida <b>${minReq} ta haqiqiy döst</b>ni şaxsiy havolangiz bilan taklif qiling`,
      "• Kim eng köp odam qöşsa — yutiş ehtimoli şuncha yuqori!",
      "• Faqat yangi foydalanuvçilar va majburiy kanallarga obuna bölganlar hisoblanadi.",
      "• Ğolibga bot avtomatik xabar yuboradi va hamma foydalanuvçilarga e’lon qilinadi.",
      ...(active && !enrolled
        ? ["", "👇 Şartlar bilan tanişgan bölsangiz, qatnaşiş tugmasini bosing:"]
        : []),
    ].join("\n");
    if (active && !enrolled) {
      keyboard.push([
        { text: "✅ Konkursga qatnaşiş", callback_data: "konkurs:join_confirm" },
      ]);
      keyboard.push([
        { text: "⬅️ Orqaga", callback_data: "konkurs:open" },
      ]);
    } else {
      keyboard.push([
        { text: "⬅️ Konkurs menyusi", callback_data: "konkurs:open" },
      ]);
    }
  } else if (section === "leaderboard") {
    const rowsTxt =
      participants.length === 0
        ? ["<i>Hozirça ishtirokçilar yöq — birinçi böling!</i>"]
        : participants.slice(0, 15).map((p, idx) => {
            const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}.`;
            const mark = p.isEligible ? "✅" : `(${p.referralsCount}/${minReq})`;
            return `${medal} ${escapeHtml(p.firstName)} — <b>${p.referralsCount} ta</b> ${mark}`;
          });
    text = [
      "📊 <b>Reytinglar jadvali</b>",
      `Sizning örningiz: <b>${myRankLabel}</b> · Natijangiz: <b>${myCount} ta</b>`,
      "",
      ...rowsTxt,
    ].join("\n");
    keyboard.push([
      { text: "🔄 Yangilaş", callback_data: "konkurs:leaderboard" },
      { text: "⬅️ Konkurs menyusi", callback_data: "konkurs:open" },
    ]);
  } else if (section === "top") {
    const topFive = participants.slice(0, 5);
    const topTxt =
      topFive.length === 0
        ? ["<i>Hali heç kim odam qöşmagan.</i>"]
        : topFive.map((p, idx) => {
            const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}.`;
            const pct =
              p.isEligible && totalEligibleWeight > 0
                ? `${((p.referralsCount / totalEligibleWeight) * 100).toFixed(1)}%`
                : "0%";
            return `${medal} <b>${escapeHtml(p.firstName)}</b> — ${p.referralsCount} ta · <i>${pct}</i>`;
          });
    text = [
      "👥 <b>Eng köp odam qöşganlar</b>",
      "",
      ...topTxt,
    ].join("\n");
    keyboard.push([
      { text: "📊 Töliq jadval", callback_data: "konkurs:leaderboard" },
      { text: "⬅️ Konkurs menyusi", callback_data: "konkurs:open" },
    ]);
  } else if (section === "chance") {
    const eligibleCount = participants.filter((p) => p.isEligible).length;
    text = [
      "🎯 <b>Yutiş ehtimolim</b>",
      "",
      `• Qöşgan döstlaringiz: <b>${myCount} / ${minReq}</b>`,
      `• Reytingdagi örningiz: <b>${myRankLabel}</b>`,
      `• Şartni bajargan ishtirokçilar: <b>${eligibleCount} ta</b>`,
      myCount >= minReq
        ? `• Taxminiy yutiş ehtimoli: <b>~${myChance}%</b> ✅`
        : `• Ehtimol ochilişi uçun yana <b>${minReq - myCount} ta</b> döst qöşing!`,
      "",
      "<i>Qança köp döst qöşsangiz, random tanlovda şuncha köp biletga ega bölasiz!</i>",
    ].join("\n");
    keyboard.push([
      { text: "🔗 Referal havolam", callback_data: "konkurs:ref" },
      { text: "⬅️ Konkurs menyusi", callback_data: "konkurs:open" },
    ]);
  } else if (section === "ref") {
    const forwardPost = buildContestForwardPost({
      refLink: contestRefLink,
      drawDay: latest?.drawDay ?? 15,
      minReferrals: minReq,
      contestTitle: active?.title,
      publicMoviesCount,
    });
    // 1) Pure forward-ready promo post (colored URL buttons preserved on forward)
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: forwardPost.text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: {
        inline_keyboard: forwardPost.inlineButtons,
      },
    });
    // 2) Short personal status & inline/copy shortcuts
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: [
        "👆 <b>Yuqoridagi postni töğridan-töğri forward qiling yoki pastdan 1 bosişda guruhga yuboring!</b>",
        "",
        `📊 Natijangiz: <b>${myCount} / ${minReq}</b> · Örningiz: <b>${myRankLabel}</b>`,
        "<i>Post ichidagi havola ham, rangli tugmalar ham sizning şaxsiy referalingizga ulangan.</i>",
      ].join("\n"),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📤 Guruhga yuboriş (İnlayn)", switch_inline_query: "konkurs", style: G },
            { text: "📋 Postni nusxalaş", copy_text: { text: forwardPost.copyText }, style: B },
          ],
          [{ text: "⬅️ Konkurs menyusi", callback_data: "konkurs:open" }],
        ],
      },
    });
    return;
  } else {
    text = [
      "🏆 <b>OYLIK KONKURS KABINETI</b>",
      active ? `Holat: 🟢 <b>Faol</b> (${escapeHtml(active.title)})` : "Holat: ⏸ <b>Hozirça tanaffusda</b>",
      active ? `✅ Qatnaşiş tasdiqlangan · Natija: <b>${myCount}/${minReq}</b>` : "",
      active && myCount >= minReq ? `🎯 Taxminiy yutiş ehtimoli: <b>~${myChance}%</b>` : "",
      winnerLine,
      "",
      "Kerakli bölimni tanlang:",
    ]
      .filter(Boolean)
      .join("\n");

    keyboard.push([
      { text: "📋 Şartlar", callback_data: "konkurs:rules" },
      { text: "📊 Reytinglar jadvali", callback_data: "konkurs:leaderboard" },
    ]);
    keyboard.push([
      { text: "👥 Eng köp qöşganlar", callback_data: "konkurs:top" },
      { text: "🎯 Yutiş ehtimolim", callback_data: "konkurs:chance" },
    ]);
    keyboard.push([
      { text: "📢 Taklif posti (Forward)", callback_data: "konkurs:ref" },
    ]);
    keyboard.push([{ text: "⬅️ Profilga qaytiş", callback_data: "menu:profile" }]);
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: keyboard },
  });
}

export function buildAdminContestKeyboard(
  active: ContestRecord | null,
  latest: ContestRecord | null
): Array<Array<Record<string, string>>> {
  const rows: Array<Array<Record<string, string>>> = active
    ? [
        [{ text: "⛔️ Konkursni töxtatiş", callback_data: "adm_contest:stop" }],
        [{ text: "🎯 Yakunlaş va ğolibni aniqlaş", callback_data: "adm_contest:finish" }],
      ]
    : [
        [{ text: "🚀 Konkursni boşlaş", callback_data: "adm_contest:start" }],
        ...(latest?.winnerUserId
          ? [[{ text: "📢 Ğolibni qayta e’lon qiliş", callback_data: "adm_contest:announce_latest" }]]
          : []),
      ];
  rows.push([
    { text: "👁 Foydalanuvçi körinişi", callback_data: "konkurs:open" },
    { text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" },
  ]);
  return rows;
}

async function sendAdminContestView(token: string, chatId: number): Promise<void> {
  const active = getActiveContest();
  const latest = active || getLatestContest();
  const participants = active ? getContestParticipants(active.id) : [];
  const eligible = participants.filter((p) => p.isEligible);
  const topLines = participants.slice(0, 8).map((p, idx) => {
    const label = p.username ? `@${p.username.replace(/^@/, "")}` : p.firstName;
    return `${idx + 1}. ${escapeHtml(label)} (<code>${p.userId}</code>) — <b>${p.referralsCount} ta</b> ${p.isEligible ? "✅" : "⏳"}`;
  });

  const statusText = active
    ? `🟢 <b>FAOL</b> · ${escapeHtml(active.title)}`
    : latest
      ? `⚪ <b>YAKUNLANGAN</b> · ${escapeHtml(latest.title)}`
      : "⚪ Hali konkurs boşlanmagan";

  const winnerLine =
    latest?.winnerUserId
      ? `🏅 <b>So‘nggi ğolib:</b> ${formatContestWinnerLabel({
          firstName: latest.winnerName,
          username: latest.winnerUsername,
          userId: latest.winnerUserId,
        })} (ID: <code>${latest.winnerUserId}</code>)`
      : latest?.status === "ended"
        ? "🏅 So‘nggi konkursda kamida 5 ta referalli ğolib topilmadi."
        : "";

  const text = [
    "🏆 <b>Oylik Konkurs Boşqaruvi</b> (Faqat asosiy bot)",
    "",
    `📌 Holat: ${statusText}`,
    `📅 Avto-tanlov kuni: har oyning <b>${latest?.drawDay ?? 15}-sanasi</b>`,
    `🎯 Minimal şart: <b>${latest?.minReferrals ?? 5} ta</b> jonli referal`,
    `🎁 Sovğa: <b>1 oylik (${latest?.prizeDays ?? 30} kun) bepul ⭐ Premium</b>`,
    ...(active
      ? [
          `👥 Qatnaşuvçilar: <b>${participants.length} ta</b>`,
          `✅ Şartni bajarganlar (≥${active.minReferrals}): <b>${eligible.length} ta</b>`,
        ]
      : []),
    winnerLine,
    ...(topLines.length > 0 ? ["", "📊 <b>Reyting (Top):</b>", ...topLines] : []),
  ]
    .filter(Boolean)
    .join("\n");

  const rows = buildAdminContestKeyboard(active, latest);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendConciseStatsView(
  token: string,
  chatId: number,
  viewerRole: "founder" | "owner" | "admin",
  isPersonalBot = false
): Promise<void> {
  const s = computePlatformStats();
  const activeVips = getManagedActiveVipSubscribers().length;
  const openReports = getUserReports().filter((r) => r.status === "open").length;
  const openErrors = getBotErrors().filter((e) => e.status !== "resolved").length;

  const lines = [
    "📊 <b>CINEROVA • Jonli Statistika</b>",
    "",
    `👥 Jami foydalanuvçilar: <b>${s.totalUsers}</b>`,
    `📈 Bugun qöşilganlar: <b>+${s.joinedToday}</b>`,
    `📆 Haftalik: <b>+${s.joinedWeek}</b> · Oylik: <b>+${s.joinedMonth}</b>`,
    `⚡ Faol (7 kun): <b>${s.activeUsers}</b>`,
    `👑 Faol VIP / Premium: <b>${activeVips}</b>`,
    "",
    `🎬 Kinolar: <b>${s.totalMovies}</b>`,
    `🎨 Multfilmlar: <b>${s.totalCartoons}</b>`,
    `📺 Seriallar: <b>${s.totalSeries}</b> (${s.totalEpisodes} qism)`,
    `👁 Jami körişlar: <b>${s.totalMovieViews}</b>`,
    `💳 Kutilayotgan tölovlar: <b>${s.pendingPaymentsCount}</b>`,
    `💰 Tasdiqlangan tuşum: <b>${s.approvedPaymentsRevenue.toLocaleString("ru-RU")} söm</b>`,
    ...(!isPersonalBot
      ? [
          `🤖 Şaxsiy botlar: <b>${s.activePersonalBotsCount}</b> faol / <b>${s.expiredPersonalBotsCount}</b> tugagan`,
        ]
      : []),
    `⚠️ Oçiq şikoyatlar: <b>${openReports}</b>${!isPersonalBot && viewerRole === "founder" ? `\n🩺 Tizim xatolari: <b>${openErrors}</b>` : ""}`,
  ];

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          { text: "🔄 Yangilaş", callback_data: "adm:stats" },
          { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
        ],
      ],
    },
  });
}

async function sendFounderStealthHub(
  token: string,
  chatId: number,
  userId: number,
  autoDeleteMs = 10 * 60_000
): Promise<void> {
  const stealthView = (() => {
    const elevated = isFounderElevationActive(userId);
    setFounderElevation(userId, false);
    const stealthMember = getTeamMemberByTelegramId(userId);
    const stealthTier = getUserSubscriptionTier(userId);
    if (elevated) setFounderElevation(userId, true);
    if (stealthMember) return stealthMember.role;
    if (stealthTier === "vip") return "vip";
    return "user";
  })();
  const stealthLabel =
    stealthView === "owner"
      ? "👑 Owner (Yaşirin)"
      : stealthView === "admin"
        ? "🛡 Admin (Yaşirin)"
        : stealthView === "vip"
          ? "💎 VIP (Yaşirin)"
          : "👤 Oddiy foydalanuvçi";
  const primaryId = getTrueFounderUserId();
  const allowedIds = getAuthorizedFounderIds();
  const allowedListText = allowedIds
    .map((id) => (id === primaryId ? `<code>${id}</code> (Asosiy)` : `<code>${id}</code>`))
    .join(", ");
  const extraDeleteRows = allowedIds
    .filter((id) => id !== primaryId)
    .slice(0, 6)
    .map((id) => [
      {
        text: `🗑 Founder ID o‘çiriş: ${id}`,
        callback_data: `fnd:allow_del:${id}`,
      },
    ]);

  const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🥷 <b>Maxfiy Nazorat Paneli (FOUNDER)</b>",
      "",
      "⚡ Hozirgi holat: <b>FOUNDER rejimi FAOL</b>",
      `🎭 Yaşirin qaytuvçi rol: <b>${stealthLabel}</b>`,
      `🔑 Ruxsat etilgan ID lar (${allowedIds.length}): ${allowedListText || "—"}`,
      "",
      "<i>Barcha yaşirin rollar mavjud Owner va Adminlar röyxatidan töliq yopilgan. Yashirin qobilyatni yoqiş uçun «⚡ Founderni faollaştiriş» tugmasini bosing. (Uşbu panel 10 daqiqadan söng avtomatik öçiriladi)</i>",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "⚡ Founderni faollaştiriş", callback_data: "fnd:activate" }],
        [{ text: "🛡 Boşqaruv paneli", callback_data: "adm:home" }],
        [
          { text: "🛡 Admin", callback_data: "fnd:self_admin" },
          { text: "💎 VIP", callback_data: "fnd:self_vip" },
          { text: "👑 Owner", callback_data: "fnd:self_owner" },
        ],
        [{ text: "👤 Foydalanuvçi rejimi", callback_data: "fnd:self_user" }],
        [
          { text: "➕ Founder ID qöşiş", callback_data: "fnd:allow_add" },
          { text: "🔄 Founderni ötkaziş", callback_data: "fnd:add_prompt" },
        ],
        ...extraDeleteRows,
      ],
    },
  });
  scheduleTelegramAutoDelete(token, chatId, sent?.message_id, autoDeleteMs);
}

export function buildAdminHomePayload(
  userId: number,
  isPersonalBot = false,
  blueprint?: BotBlueprint
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, unknown>>>;
  summaryText: string;
} | null {
  const rawMember =
    isPersonalBot && blueprint?.id
      ? getBotTeamMemberByTelegramId(blueprint.id, userId)
      : getTeamMemberByTelegramId(userId);
  if (!rawMember) return null;
  const effectiveRole: "founder" | "owner" | "admin" =
    isPersonalBot && rawMember.role === "founder" ? "owner" : rawMember.role;

  const stats = computePlatformStats();
  const activeChs = getChannels().filter((c) => c.isActive).length;
  const settings = getBotSettings();
  const pubAdminLink = getPublicAdminSupportHandle(blueprint?.supportUsername);
  const roleLabel =
    effectiveRole === "founder"
      ? "ASOSIY NAZORAT"
      : effectiveRole === "owner"
        ? "EGASI (Owner)"
        : "ADMIN";

  const text = [
    `🛡 <b>CINEROVA Boşqaruv Paneli</b> (${roleLabel})`,
    "",
    `👥 Foydalanuvçilar: <b>${stats.totalUsers}</b> (+${stats.joinedToday} bugun)`,
    `👑 Faol VIP / Premium: <b>${stats.premiumUsers}</b>`,
    `🎬 Kinolar: <b>${stats.totalMovies}</b>`,
    `🎨 Multfilmlar: <b>${stats.totalCartoons}</b>`,
    `📺 Seriallar: <b>${stats.totalSeries}</b> (${stats.totalEpisodes} qism)`,
    `🔒 Majburiy obuna: <b>${settings.requireSubscription ? "Faol" : "Öçirilgan"}</b> (${activeChs} kanal)`,
    `💳 Kutilayotgan tölovlar: <b>${stats.pendingPaymentsCount}</b>`,
    `🔗 Aloqa linki: ${escapeHtml(pubAdminLink || "Kiritilmagan (/add)")}`,
  ].join("\n");

  const hasMov = hasScopedStaffPermission(userId, "can_movies", blueprint);
  const hasImp = hasScopedStaffPermission(userId, "can_import", blueprint);
  const hasBc = hasScopedStaffPermission(userId, "can_broadcast", blueprint);
  const adminChCount = !isPersonalBot ? listBotAdminChannels().length : 0;

  const rows: Array<Array<Record<string, unknown>>> = [];
  if (hasMov) {
    rows.push([
      { text: "➕ Kino / Qism qöşiş", callback_data: "adm:add_movie" },
      { text: "🗂 Katalog vositalari", callback_data: "adm:catalog_tools" },
    ]);
    rows.push([
      { text: "📋 Yetişmayotgan kinolar", callback_data: "adm:missing_movies" },
    ]);
  }
  if (effectiveRole === "founder" || effectiveRole === "owner") {
    rows.push([
      { text: `🔒 Majburiy obuna (${activeChs})`, callback_data: "adm:channels" },
      { text: `👑 VIP va Tölovlar (${stats.pendingPaymentsCount})`, callback_data: "adm:vip_hub" },
    ]);
    if (!isPersonalBot) {
      rows.push([
        { text: `📡 Admin kanallar (${adminChCount})`, callback_data: "adm:admin_channels" },
        { text: `🛡 Guruh nazorati (${listGroupGates().length})`, callback_data: "adm:groups" },
      ]);
      rows.push([
        { text: `📨 Zayafkalar (${countAllPendingJoinRequests()})`, callback_data: "adm:join_reqs" },
        { text: `⚖️ Anonim şikoyatlar (${countPendingBlindChatReports()})`, callback_data: "bchat:mod:list:pending" },
      ]);
    }
    rows.push([
      ...(hasBc ? [{ text: "📢 Habar yuboriş", callback_data: "adm:broadcast" }] : []),
      { text: "🛡 Jamoa va Adminlar", callback_data: "adm:team" },
    ]);
    rows.push([
      { text: "🤖 AI Arxitektor (/sozlash)", callback_data: "adm:sozlash" },
      { text: "🔗 Admin linkim (/add)", callback_data: "adm:set_my_link" },
    ]);
    if (!isPersonalBot) {
      rows.push([
        { text: "🏆 Oylik Konkurs", callback_data: "adm:contest" },
        ...(effectiveRole === "founder"
          ? [{ text: "🩺 Tizim xatolari", callback_data: "adm:errors" }]
          : []),
      ]);
      if (isTrueFounder(userId) || isAuthorizedFounderId(userId)) {
        // Removed circled Savat (3 kun) / Tiklaş & Tiklaş (Founder) buttons from Boşqaruv paneli permanently
      }
    }
  } else {
    const adminToolRow: Array<Record<string, unknown>> = [];
    if (hasBc) {
      adminToolRow.push({ text: "📢 Habar yuboriş", callback_data: "adm:broadcast" });
    }
    if (!isPersonalBot && (hasImp || hasMov)) {
      adminToolRow.push({ text: `📡 Admin kanallar (${adminChCount})`, callback_data: "adm:admin_channels" });
    }
    if (!isPersonalBot) {
      rows.push([
        { text: `⚖️ Anonim şikoyatlar (${countPendingBlindChatReports()})`, callback_data: "bchat:mod:list:pending" },
      ]);
    }
    adminToolRow.push({ text: "🔗 Admin linkim (/add)", callback_data: "adm:set_my_link" });
    rows.push(adminToolRow);
  }
  rows.push([
    { text: "🔄 Yangilaş", callback_data: "adm:home" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  return {
    text,
    inline_keyboard: rows,
    summaryText: `Boşqaruv paneli oçildi: ${stats.totalMovies} kino, ${stats.totalUsers} foydalanuvçi, ${stats.pendingPaymentsCount} tölov.`,
  };
}

async function sendAdminHome(
  token: string,
  chatId: number,
  userId: number,
  isPersonalBot = false,
  blueprint?: BotBlueprint
): Promise<void> {
  const payload = buildAdminHomePayload(userId, isPersonalBot, blueprint);
  if (!payload) return;

  appendAiSessionTurn(userId, "assistant", payload.summaryText);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: payload.inline_keyboard },
  });
}

function getPrimaryBotUsernameClean(): string {
  const raw = (
    cachedBotUsername ||
    getBotSettings().botUsername ||
    "CINEROVA_Bot"
  ).replace(/^@+/, "");
  if (!raw || raw.toLowerCase() === "cinerova_bot") return "CINEROVA_Bot";
  return raw;
}

function resolveDefaultStaffRecipients(blueprint?: BotBlueprint): number[] {
  if (blueprint?.id) {
    const botOwners = getBotTeamMembers(blueprint.id)
      .filter((m) => m.role === "owner")
      .map((m) => m.telegramUserId);
    return botOwners.length > 0 ? botOwners : blueprint.ownerUserId ? [blueprint.ownerUserId] : [];
  }
  const ownerIds = getVisibleTeamMembers("owner")
    .filter((m) => m.role === "owner")
    .map((m) => m.telegramUserId);
  const founderId = getTrueFounderUserId();
  return ownerIds.length > 0 ? ownerIds : founderId ? [founderId] : [];
}

export function buildMovieRequestSmsPayload(
  reqItem: MovieRequestItem,
  senderLabel?: string
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
} {
  const displaySender = (senderLabel || reqItem.userName || "Foydalanuvçi").trim();
  const text = [
    "📩 <b>Yangi kino buyurtmasi (SMS)</b>",
    "",
    `👤 Foydalanuvçi: <b>${escapeHtml(displaySender)}</b> (ID: <code>${reqItem.userId}</code>)`,
    `🎬 Buyurtma: <b>${escapeHtml(reqItem.queryText)}</b>`,
    `🕒 Vaqt: ${formatTashkentDateShort(reqItem.createdAt)}`,
    "",
    "<i>Tezkor javob (Atvet) yuboriş uçun quyidagi tugmani bosing yoki uşbu xabarga Reply qiling:</i>",
  ].join("\n");
  return {
    text,
    inline_keyboard: [
      [{ text: "↩️ Javob (Atvet) qaytarish", callback_data: `req_reply:${reqItem.id}` }],
      [
        { text: "✅ Bajarildi", callback_data: `adm_done:${reqItem.id}` },
        { text: "❌ Rad etiş", callback_data: `req_rej:${reqItem.id}` },
      ],
    ],
  };
}

async function notifyMovieRequestToStaff(
  token: string,
  reqItem: MovieRequestItem,
  senderLabel?: string,
  blueprint?: BotBlueprint
): Promise<number> {
  const recipients = new Set<number>();
  if (blueprint?.id) {
    for (const m of getBotTeamMembers(blueprint.id)) {
      if (m.role === "owner" || (m.role === "admin" && m.permissions.can_movies)) {
        recipients.add(m.telegramUserId);
      }
    }
    if (recipients.size === 0 && blueprint.ownerUserId) {
      recipients.add(blueprint.ownerUserId);
    }
  } else {
    for (const m of getTeamMembers()) {
      if (m.role === "owner" || (m.role === "admin" && m.permissions.can_movies)) {
        recipients.add(m.telegramUserId);
      }
    }
    const founderId = getTrueFounderUserId();
    if (founderId) recipients.add(founderId);
  }

  const payload = buildMovieRequestSmsPayload(reqItem, senderLabel);
  let deliveredCount = 0;
  for (const tid of recipients) {
    try {
      const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
        chat_id: tid,
        text: payload.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: payload.inline_keyboard },
      });
      if (sent?.message_id) {
        saveSupportRoute({
          chatId: tid,
          botMessageId: sent.message_id,
          staffUserId: tid,
          userId: reqItem.userId,
          direction: "user_to_staff",
        });
      }
      deliveredCount += 1;
    } catch {
      // Skip unreachable staff chat
    }
  }
  return deliveredCount;
}

async function deliverStaffMessageToUser(params: {
  token: string;
  staffId: number;
  targetUserId: number;
  text?: string;
  photoFileId?: string;
  videoFileId?: string;
}): Promise<{ delivered: boolean; error?: string }> {
  const route = saveSupportRoute({
    chatId: params.targetUserId,
    staffUserId: params.staffId,
    userId: params.targetUserId,
    direction: "staff_to_user",
  });
  const replyMarkup = {
    inline_keyboard: [
      [{ text: "↩️ Javob yoziş", callback_data: `user_reply_staff:${route.token}` }],
    ],
  };
  const header = "📩 <b>Administrator xabari:</b>";
  const body = params.text?.trim() ? `\n\n${escapeHtml(params.text.trim())}` : "";
  const fullText = `${header}${body}`;

  try {
    let sent: { message_id?: number } | undefined;
    if (params.photoFileId) {
      sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendPhoto", {
        chat_id: params.targetUserId,
        photo: params.photoFileId,
        caption: fullText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
    } else if (params.videoFileId) {
      sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendVideo", {
        chat_id: params.targetUserId,
        video: params.videoFileId,
        caption: fullText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
    } else {
      sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendMessage", {
        chat_id: params.targetUserId,
        text: fullText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
    }
    if (sent?.message_id) {
      saveSupportRoute({
        chatId: params.targetUserId,
        botMessageId: sent.message_id,
        staffUserId: params.staffId,
        userId: params.targetUserId,
        direction: "staff_to_user",
      });
    }
    return { delivered: true };
  } catch (err) {
    return {
      delivered: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function deliverUserMessageToStaff(params: {
  token: string;
  userId: number;
  firstName: string;
  username?: string;
  text?: string;
  photoFileId?: string;
  videoFileId?: string;
  preferredStaffId?: number;
  isReply?: boolean;
  blueprint?: BotBlueprint;
}): Promise<number> {
  let targets: number[] = [];
  if (params.preferredStaffId) {
    if (params.blueprint?.id) {
      const member = getBotTeamMemberByTelegramId(params.blueprint.id, params.preferredStaffId);
      if (member) targets = [params.preferredStaffId];
    } else {
      const member = getTeamMemberByTelegramId(params.preferredStaffId);
      const founderId = getTrueFounderUserId();
      if (member || (founderId && params.preferredStaffId === founderId)) {
        targets = [params.preferredStaffId];
      }
    }
  }
  if (targets.length === 0) {
    targets = resolveDefaultStaffRecipients(params.blueprint);
  }
  const senderLabel = params.username
    ? `${params.firstName} (@${params.username})`
    : params.firstName;
  const heading = params.isReply
    ? "💬 <b>Foydalanuvçidan javob</b>"
    : "📩 <b>Foydalanuvçidan murojaat</b>";
  const body = params.text?.trim() ? `\n\n${escapeHtml(params.text.trim())}` : "";
  const msgText = `${heading}\n👤 ${escapeHtml(senderLabel)} (ID: <code>${params.userId}</code>)${body}`;
  const replyMarkup = {
    inline_keyboard: [
      [{ text: "↩️ Javob qaytariş", callback_data: `adm_msg_user:${params.userId}` }],
    ],
  };

  let sentCount = 0;
  for (const tid of targets) {
    try {
      let sent: { message_id?: number } | undefined;
      if (params.photoFileId) {
        sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendPhoto", {
          chat_id: tid,
          photo: params.photoFileId,
          caption: msgText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        });
      } else if (params.videoFileId) {
        sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendVideo", {
          chat_id: tid,
          video: params.videoFileId,
          caption: msgText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        });
      } else {
        sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendMessage", {
          chat_id: tid,
          text: msgText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        });
      }
      if (sent?.message_id) {
        saveSupportRoute({
          chatId: tid,
          botMessageId: sent.message_id,
          staffUserId: tid,
          userId: params.userId,
          direction: "user_to_staff",
        });
      }
      sentCount += 1;
    } catch {
      // Skip unreachable staff chat
    }
  }
  return sentCount;
}

async function sendSystemErrorsView(token: string, chatId: number): Promise<void> {
  const openErrors = getBotErrors(20).filter((e) => e.status !== "resolved");
  if (openErrors.length === 0) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: "✅ Hozirça hal qilinmagan tizim xatolari yöq.",
      reply_markup: {
        inline_keyboard: [[{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]],
      },
    });
    return;
  }

  const shown = openErrors.slice(0, 6);
  for (let i = 0; i < shown.length; i += 1) {
    const err = shown[i];
    const { bot, ownerUser } = findPersonalBotForError(err);
    const lines = [
      `🩺 <b>Tizim xatosi (${i + 1}/${openErrors.length})</b> · <code>${escapeHtml(err.severity.toUpperCase())}</code>`,
      `📦 Modul: <b>${escapeHtml(err.module)}</b> (${escapeHtml(err.errorCode)})`,
      `📝 Sabab: ${escapeHtml(err.message)}`,
    ];
    if (bot) {
      const statusTxt =
        bot.statusState === "invalid_token"
          ? "Token yaroqsiz / bekor qilingan"
          : bot.statusState === "expired"
            ? "Muddati tugagan"
            : bot.isActive
              ? "Faol"
              : "Töxtatilgan";
      const ownerDisplay = ownerUser
        ? `${ownerUser.firstName}${ownerUser.username ? ` (${ownerUser.username})` : ""}`
        : bot.ownerName;
      lines.push(
        "",
        `🤖 Bot: <b>${escapeHtml(bot.botUsername)}</b> (<code>${escapeHtml(statusTxt)}</code>)`,
        `👤 Egasi: <b>${escapeHtml(ownerDisplay)}</b>`,
        `🆔 Ega ID: <code>${bot.ownerUserId}</code>`
      );
    }

    const btnRows: Array<Array<Record<string, string>>> = [];
    if (bot) {
      btnRows.push([
        { text: "🔄 Tokenni tekşiriş", callback_data: `adm_err_fix:${err.id}` },
        { text: "✉️ Egasiga yoziş", callback_data: `adm_msg_user:${bot.ownerUserId}` },
      ]);
      btnRows.push([
        { text: "🗑 Botni öçiriş (Udalet)", callback_data: `adm_err_delbot:${err.id}` },
        { text: "✅ Xatoni yopiş", callback_data: `adm_err_res:${err.id}` },
      ]);
    } else {
      btnRows.push([
        { text: "🔄 Töğirlaş / Tekşiriş", callback_data: `adm_err_fix:${err.id}` },
        { text: "✅ Xatoni yopiş", callback_data: `adm_err_res:${err.id}` },
      ]);
    }
    if (i === shown.length - 1) {
      btnRows.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);
    }

    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: lines.join("\n"),
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: btnRows },
    });
  }
}

async function sendPersonalBotManageCard(
  token: string,
  chatId: number,
  userId: number,
  bot: BotBlueprint
): Promise<void> {
  const isExpired = bot.expiresAt <= Date.now();
  const daysLeft = Math.max(0, Math.ceil((bot.expiresAt - Date.now()) / 86400_000));
  const refBal = getUserReferralBalance(userId);
  const statusLabel =
    bot.statusState === "invalid_token"
      ? "Token yaroqsiz (bekor qilingan)"
      : isExpired
        ? "Muddati tugagan"
        : bot.isActive
          ? "Faol"
          : "Töxtatilgan";

  const ownerHandle = getBotOwnerDisplayHandle(bot);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      `🤖 <b>${escapeHtml(bot.botName)}</b> (${escapeHtml(bot.botUsername)})`,
      `👤 Egasi: <b>${escapeHtml(ownerHandle)}</b>`,
      "",
      `📊 Holat: <b>${escapeHtml(statusLabel)}</b>`,
      `👥 Foydalanuvçilar: <b>${bot.usersCount}</b>`,
      `📅 Tugash sanasi: <b>${new Date(bot.expiresAt).toLocaleDateString("uz-UZ")}</b> (${daysLeft} kun qoldi)`,
      `🤝 Mavjud referal ballaringiz: <b>${refBal.availableReferrals} ta</b>`,
      `💳 Tölov kartasi: <code>${escapeHtml(bot.paymentCardInfo)}</code>`,
      `💬 Qöllab-quvvatlaş: ${escapeHtml(bot.supportUsername)}`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: bot.isActive && !isExpired ? "⏸ Botni töxtatiş" : "▶️ Botni işga tuşiriş",
            callback_data: `mybot_toggle:${bot.id}`,
          },
        ],
        [
          { text: "💳 Tölov orqali uzaytiriş", callback_data: `mybot_ext_pay:${bot.id}` },
          { text: "🤝 Referal orqali uzaytiriş", callback_data: `mybot_ext_ref:${bot.id}` },
        ],
        [
          { text: "🗑 Botni öçiriş", callback_data: `mybot_del_confirm:${bot.id}` },
          { text: "⬅️ Şaxsiy botlarim", callback_data: "menu:personal_bots" },
        ],
      ],
    },
  });
}

async function sendPersonalBotReferralExtensionMenu(
  token: string,
  chatId: number,
  userId: number,
  bot: BotBlueprint
): Promise<void> {
  const bal = getUserReferralBalance(userId);
  const botHandle = getPrimaryBotUsernameClean();
  const refLink = `https://t.me/${botHandle}?start=${userId}`;

  const tierButtons = BOT_REFERRAL_TIERS.map((t) => [
    {
      text:
        bal.availableReferrals >= t.requiredReferrals
          ? `✅ ${t.label} (Faollaştiriş)`
          : `🔒 ${t.label} (yana ${t.requiredReferrals - bal.availableReferrals} ta kerak)`,
      callback_data: `mybot_ref_redeem:${bot.id}:${t.id}`,
    },
  ]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      `🤝 <b>Referal orqali muddatni uzaytiriş</b>`,
      `🤖 Bot: <b>${escapeHtml(bot.botUsername)}</b> (Tugash sanasi: ${new Date(bot.expiresAt).toLocaleDateString("uz-UZ")})`,
      "",
      `📊 Sizning referal hisobingiz:`,
      `• Jami taklif qilinganlar: <b>${bal.totalReferrals} ta</b>`,
      `• Sarflangan referallar: <b>${bal.usedReferrals} ta</b>`,
      `• <b>Mavjud balans: ${bal.availableReferrals} ta</b>`,
      "",
      `🔗 Şaxsiy taklif havolangiz (döstlaringiz şu havola orqali /start bosişi kerak):`,
      `<code>${escapeHtml(refLink)}</code>`,
      "",
      `👇 Balansingiz yetarli bölgan paketni tanlang yoki tayyor forward postni oling:`,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        ...tierButtons,
        [{ text: "📢 Taklif posti (Forward)", callback_data: "mybot_ref_post" }],
        [{ text: "⬅️ Bot boşqaruvi", callback_data: `mybot:${bot.id}` }],
      ],
    },
  });
}

async function sendAdminChannelsMenu(
  token: string,
  chatId: number,
  viewerRole: "founder" | "owner" | "admin",
  isPersonalBot = false
): Promise<void> {
  const settings = getBotSettings();
  const channels = getChannels();
  const lines =
    channels.length === 0
      ? ["<i>Hozirça majburiy obuna kanallari qöşilmagan.</i>"]
      : channels.map(
          (c, i) =>
            `${i + 1}. ${c.isActive ? "✅" : "⏸"} <b>${escapeHtml(c.name)}</b> (${escapeHtml(c.username)})`
        );

  const rows: Array<Array<Record<string, string>>> = [
    [
      {
        text: settings.requireSubscription
          ? "🔒 Majburiy obuna: YOQILGAN (Öçiriş)"
          : "🔓 Majburiy obuna: ÖÇIRILGAN (Yoqiş)",
        callback_data: "adm:ch_toggle_global",
      },
    ],
    [{ text: "➕ Yangi kanal qöşiş", callback_data: "adm:ch_add" }],
  ];

  for (const ch of channels.slice(0, 12)) {
    const locked =
      !isPersonalBot &&
      viewerRole !== "founder" &&
      (isLockedByFounder(`channel:${ch.id}`) ||
        isLockedByFounder(`channel:${ch.username.toLowerCase()}`));
    rows.push([
      {
        text: `${ch.isActive ? "✅" : "⏸"} ${ch.name} (${ch.username})`,
        callback_data: locked ? `adm_ch_locked:${ch.id}` : `adm_ch_tog:${ch.id}`,
      },
      ...(locked
        ? []
        : [{ text: "🗑", callback_data: `adm_ch_del:${ch.id}` }]),
    ]);
  }
  if (!isPersonalBot) {
    rows.push([{ text: "📡 Bot admin bölgan kanallar jadvali", callback_data: "adm:admin_channels" }]);
  }
  rows.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      `🔒 <b>Majburiy Obuna Kanallari</b>`,
      `Umumiy holat: <b>${settings.requireSubscription ? "Faol" : "Öçirilgan"}</b>`,
      "",
      ...lines,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminChannelsTable(
  token: string,
  chatId: number
): Promise<void> {
  const adminChannels = listBotAdminChannels();
  const lines =
    adminChannels.length === 0
      ? ["<i>Bot hozirça heç qaysi kanalda admin sifatida qayd etilmagan.</i>"]
      : adminChannels.map((c, idx) => {
          const st =
            c.importStatus === "approved"
              ? "✅ Import faol"
              : c.importStatus === "rejected"
                ? "❌ Rad etilgan"
                : "⏳ Tasdiq kutilmoqda";
          return `${idx + 1}. <b>${escapeHtml(c.name)}</b> (${escapeHtml(c.username)}) — ${st} · <b>${c.totalImported}</b> ta film`;
        });

  const rows: Array<Array<Record<string, string>>> = [];
  for (const ch of adminChannels.slice(0, 20)) {
    const icon = ch.importStatus === "approved" ? "✅" : ch.importStatus === "rejected" ? "❌" : "⏳";
    rows.push([
      {
        text: `${icon} ${ch.name} (${ch.totalImported} ta)`,
        callback_data: `adm_ch_pick:${ch.key}`,
      },
    ]);
  }
  rows.push([
    { text: "🔄 Yangilaş", callback_data: "adm:admin_channels" },
    { text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" },
  ]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "📡 <b>Bot Admin Bölgan Kanallar Jadvali</b>",
      "",
      ...lines,
      "",
      "👇 <i>Kanalni tanlang — filmlarni yuklaşni tasdiqlaş menyusi oçiladi:</i>",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

function parseStaffTargetInput(
  rawText: string,
  forwardedFrom?: { id: number; first_name?: string; username?: string }
): {
  targetUser: { id: number; name: string; username?: string; foundInDb?: boolean } | null;
  customName: string;
} {
  if (forwardedFrom) {
    return {
      targetUser: {
        id: forwardedFrom.id,
        name: forwardedFrom.first_name || "Foydalanuvçi",
        username: forwardedFrom.username,
        foundInDb: true,
      },
      customName: "",
    };
  }
  const parts = rawText.split("|").map((p) => p.trim());
  const firstToken = parts[0] || rawText.trim().split(/\s+/)[0] || "";
  const targetUser = findUserByIdOrUsername(firstToken);
  const trailingAfterDigits =
    /^\d+$/.test(firstToken) && parts.length === 1
      ? rawText.trim().slice(firstToken.length).trim()
      : "";
  const customName = parts[1] || trailingAfterDigits || "";
  return { targetUser, customName };
}

function buildTeamCandidateRows(
  callbackPrefix: "adm_pick_admin" | "adm_pick_owner" | "adm_msg_user" | "fnd:add_pick",
  excludeIds: number[]
): Array<Array<Record<string, string>>> {
  const founderId = getTrueFounderUserId();
  const teamFounderIds = getTeamMembers()
    .filter((m) => m.role === "founder")
    .map((m) => m.telegramUserId);
  const blocked = new Set<number>([
    ...excludeIds,
    ...teamFounderIds,
    ...(founderId ? [founderId] : []),
  ]);
  const candidates = getAllUsers()
    .filter((u) => !blocked.has(u.id))
    .slice(0, 8);
  return candidates.map((u) => [
    {
      text: `👤 ${u.firstName}${u.username ? ` (${u.username})` : ""} · ${u.id}`,
      callback_data: `${callbackPrefix}:${u.id}`,
    },
  ]);
}

function buildUnverifiedIdWarning(
  targetUid: number,
  delivered: boolean,
  foundInDb: boolean | undefined
): string {
  if (delivered) return "";
  const founderId = getTrueFounderUserId();
  const teamFounderIds = new Set(
    getTeamMembers()
      .filter((m) => m.role === "founder")
      .map((m) => m.telegramUserId)
  );
  const suggestions = getAllUsers()
    .filter(
      (u) =>
        u.id !== founderId &&
        !teamFounderIds.has(u.id) &&
        u.id !== targetUid
    )
    .slice(0, 5)
    .map(
      (u) =>
        `• <b>${escapeHtml(u.firstName)}</b>${u.username ? ` (${escapeHtml(u.username)})` : ""} — <code>${u.id}</code>`
    );
  const hint = !foundInDb
    ? "Kiritilgan ID bot bazasida ham, Telegram’da ham topilmadi (ID xato terilgan yoki foydalanuvçi botga hali /start bosmagan)."
    : "Foydalanuvçiga Telegram orqali xabar yetkazib bölmadi (botni bloklagan yoki hali /start bosmagan).";
  return [
    "",
    `⚠️ <b>Diqqat:</b> ${hint}`,
    "Haqiqiy ID ni biliş uçun u botga <code>/myid</code> yuborsin yoki <code>@username</code> orqali tanlang.",
    suggestions.length > 0
      ? `\nBazada mavjud oxirgi foydalanuvçilar:\n${suggestions.join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatStaffMemberLine(
  idx: number,
  name: string,
  userId: number,
  username?: string,
  extra?: string
): string {
  const cleanName = name.trim();
  const cleanHandle = username ? `@${username.replace(/^@+/, "")}` : "";
  const showHandle =
    cleanHandle && cleanName.toLowerCase() !== cleanHandle.toLowerCase() && !cleanName.includes(cleanHandle)
      ? ` · ${escapeHtml(cleanHandle)}`
      : "";
  return [
    `${idx + 1}. <b>${escapeHtml(cleanName)}</b>${showHandle}`,
    `   🆔 <code>${userId}</code>${extra ? ` · ${extra}` : ""}`,
  ].join("\n");
}

async function sendAdminTeamMenu(
  token: string,
  chatId: number,
  viewerRole: "founder" | "owner" | "admin",
  blueprint?: BotBlueprint
): Promise<void> {
  const visible = blueprint?.id
    ? getBotTeamMembers(blueprint.id)
    : getVisibleTeamMembers(viewerRole);
  const adminsOnly = visible.filter((t) => t.role === "admin");
  const ownersOnly = visible.filter((t) => t.role === "owner");

  const lines: string[] = [];
  lines.push("👑 <b>Bot Egasi (Owner):</b>");
  if (ownersOnly.length === 0) {
    lines.push("<i>Owner tayinlanmagan.</i>");
  } else {
    ownersOnly.forEach((o, i) => {
      lines.push(formatStaffMemberLine(i, o.name, o.telegramUserId, o.username, "Töliq vakolat"));
    });
  }
  lines.push("");
  lines.push(`🛡 <b>Adminlar (${adminsOnly.length}/5):</b>`);
  if (adminsOnly.length === 0) {
    lines.push("<i>Hozirça admin tayinlanmagan.</i>");
  } else {
    adminsOnly.forEach((a, i) => {
      const perms: string[] = [];
      if (a.permissions.can_movies) perms.push("Kino");
      if (a.permissions.can_import) perms.push("İmport");
      if (a.permissions.can_broadcast) perms.push("Xabar");
      if (a.permissions.can_ads) perms.push("Reklama");
      lines.push(
        formatStaffMemberLine(
          i,
          a.name,
          a.telegramUserId,
          a.username,
          perms.length > 0 ? perms.join(", ") : "Çeklangan"
        )
      );
    });
  }

  const pubAdminLink = getPublicAdminSupportHandle(blueprint?.supportUsername);
  const rows: Array<Array<Record<string, string>>> = [
    [
      { text: "➕ Admin tayinlaş", callback_data: "adm:team_add" },
      {
        text: ownersOnly.length > 0 ? "🔄 Owner almaştiriş" : "👑 Owner tayinlaş",
        callback_data: "adm:transfer_owner",
      },
    ],
    [{ text: "🔗 Admin linki (/add)", callback_data: "adm:set_my_link" }],
  ];
  for (const o of ownersOnly) {
    const shortName = o.name.replace(/^@+/, "").slice(0, 14);
    rows.push([
      {
        text: `👑 Owner: ${shortName}`,
        callback_data: `adm_tm:${o.id}`,
      },
      {
        text: "🗑 Öçiriş",
        callback_data: `adm_tm_del_ask:${o.id}`,
      },
    ]);
  }
  for (const a of adminsOnly) {
    const shortName = a.name.replace(/^@+/, "").slice(0, 14);
    rows.push([
      {
        text: `⚙️ ${shortName}`,
        callback_data: `adm_tm:${a.id}`,
      },
      {
        text: "🗑 Öçiriş",
        callback_data: `adm_tm_del_ask:${a.id}`,
      },
    ]);
  }
  rows.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🛡 <b>Jamoa va Adminlar</b>",
      `🔗 Aloqa linki: ${escapeHtml(pubAdminLink || "Kiritilmagan (/add)")}`,
      "",
      ...lines,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminMemberDetailMenu(
  token: string,
  chatId: number,
  memberId: string,
  blueprint?: BotBlueprint
): Promise<void> {
  const pool = blueprint?.id ? getBotTeamMembers(blueprint.id) : getTeamMembers();
  const member = pool.find((m) => m.id === memberId);
  if (!member || member.role === "founder") {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: "Xodim topilmadi.",
    });
    return;
  }
  if (member.role === "owner") {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: [
        `👑 <b>${escapeHtml(member.name)}</b> (BOT EGASI — OWNER)`,
        `🆔 ID: <code>${member.telegramUserId}</code>`,
        member.username ? `🔗 Telegram: ${escapeHtml(member.username)}` : "",
        "",
        "Owner to‘liq boşqaruv huquqiga ega. Uni boşqa şaxsga almaştirişingiz yoki lavozimdan olib taşlaşingiz mumkin:",
      ]
        .filter(Boolean)
        .join("\n"),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🔄 Boşqa Ownerga almaştiriş", callback_data: "adm:transfer_owner" }],
          [{ text: "🗑 Ownerni öçiriş (Udalit)", callback_data: `adm_tm_del_ask:${member.id}` }],
          [{ text: "⬅️ Jamoa röyxati", callback_data: "adm:team" }],
        ],
      },
    });
    return;
  }
  const p = member.permissions;
  const rows: Array<Array<Record<string, string>>> = [
    [
      {
        text: `${p.can_movies ? "✅" : "❌"} Kino qöşiş/tahrir`,
        callback_data: `adm_tm_p:${member.id}:can_movies`,
      },
      {
        text: `${p.can_import ? "✅" : "❌"} Kanal import`,
        callback_data: `adm_tm_p:${member.id}:can_import`,
      },
    ],
    [
      {
        text: `${p.can_broadcast ? "✅" : "❌"} Ommaviy xabar`,
        callback_data: `adm_tm_p:${member.id}:can_broadcast`,
      },
      {
        text: `${p.can_ads ? "✅" : "❌"} Reklama`,
        callback_data: `adm_tm_p:${member.id}:can_ads`,
      },
    ],
    [
      {
        text: "🔄 Boşqa adminga almaştiriş",
        callback_data: `adm_tm_swap:${member.id}`,
      },
      {
        text: "🗑 Lavozimdan olib taşlaş",
        callback_data: `adm_tm_del_ask:${member.id}`,
      },
    ],
    [{ text: "⬅️ Jamoa röyxati", callback_data: "adm:team" }],
  ];
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: `⚙️ <b>${escapeHtml(member.name)}</b> (ADMIN)\n🆔 ID: <code>${member.telegramUserId}</code>\n\nVakolatlarni yoqiş/öçiriş uçun tugmalarni bosing:`,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMovieCodesTable(
  token: string,
  chatId: number,
  viewerRole: "founder" | "owner" | "admin" = "admin"
): Promise<void> {
  const list = getMovies(true).slice(0, 35);
  const lines = list.map((m) => {
    const dt = m.createdAt
      ? new Date(m.createdAt).toLocaleDateString("uz-UZ")
      : "—";
    const safeAdded = redactFounderMetadataForViewer(viewerRole, m.addedBy || "Admin");
    return `${escapeHtml(m.code)} | ${escapeHtml(m.title)} | ${escapeHtml(categoryNameUz(m.categoryId))}${(m.episodesCount || 0) > 0 ? ` (${m.episodesCount} qism)` : ""} | ${dt} | ${escapeHtml(safeAdded)}`;
  });
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text:
      list.length === 0
        ? "📋 Katalog hozirça böş."
        : `📋 <b>Kino kodlari jadvali (${list.length} ta):</b>\n<i>Kod | Nomi | Kategoriya | Sana | Xodim</i>\n\n${lines.join("\n")}`,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]],
    },
  });
}

export function formatCatalogMovieButtonLabel(
  m: Pick<MovieItem, "title" | "accessTier">
): string {
  const rawPrimary = splitPrimaryAndParentheticalOriginalTitle(m.title).title;
  const cleaned = stripMovieTitleNoise(rawPrimary);
  return cleaned || rawPrimary;
}

export function buildMovieGridRows(
  movies: Array<Pick<MovieItem, "code" | "title" | "accessTier">>,
  perRow = 2
): Array<Array<{ text: string; callback_data: string }>> {
  const rows: Array<Array<{ text: string; callback_data: string }>> = [];
  const step = Math.max(1, perRow);
  for (let i = 0; i < movies.length; i += step) {
    const chunk = movies.slice(i, i + step);
    rows.push(
      chunk.map((m) => ({
        text: formatCatalogMovieButtonLabel(m),
        callback_data: `movie:${m.code}`,
      }))
    );
  }
  return rows;
}

function formatTashkentDateShort(ts?: number): string {
  const safeTs = ts || Date.now();
  const d = new Date(safeTs + 5 * 60 * 60 * 1000);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const min = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

function formatMonthLabelUz(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const names = [
    "Yanvar",
    "Fevral",
    "Mart",
    "Aprel",
    "May",
    "Iyun",
    "Iyul",
    "Avgust",
    "Sentabr",
    "Oktabr",
    "Noyabr",
    "Dekabr",
  ];
  const monthIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  return `${yStr}-${names[monthIdx]} oyi`;
}

export function buildRecentMoviesPayload(
  page = 1,
  nowTs = Date.now(),
  botHandle?: string
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
  total: number;
  page: number;
  totalPages: number;
  movies: MovieItem[];
} {
  const list = getRecentMoviesLastDays(3, nowTs);
  if (list.length === 0) {
    return {
      text: "🆕 <b>Yangilar — sönggi 3 kun içida qöşilgan kinolar</b>\n\nSönggi 3 kun içida hali yangi kino qöşilmagan.",
      inline_keyboard: [
        [
          { text: "⬅️ Orqaga", callback_data: "nav:back" },
          { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
        ],
      ],
      total: 0,
      page: 1,
      totalPages: 1,
      movies: [],
    };
  }

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page) || 1));
  const slice = list.slice((safePage - 1) * pageSize, safePage * pageSize);

  const lines: string[] = [
    `🆕 <b>Yangilar — sönggi 3 kun içida qöşilgan kinolar</b> (${list.length} ta · ${safePage}/${totalPages}-sahifa)`,
    "",
  ];
  slice.forEach((m, idx) => {
    const rank = (safePage - 1) * pageSize + idx + 1;
    const label = formatCatalogMovieButtonLabel(m);
    lines.push(
      `<b>${rank}. ${escapeHtml(label)}</b> (<code>${escapeHtml(m.code)}</code> · ${categoryNameUz(m.categoryId)})`
    );
  });

  const inlineRows: Array<Array<Record<string, string>>> = [
    ...buildMovieGridRows(slice, 2),
  ];

  if (totalPages > 1) {
    const pagRow: Array<Record<string, string>> = [];
    if (safePage > 1) {
      pagRow.push({
        text: "⬅️ Oldingi",
        callback_data: `recent_page:${safePage - 1}`,
      });
    }
    pagRow.push({
      text: `📄 ${safePage}/${totalPages}`,
      callback_data: `recent_page:${safePage}`,
    });
    if (safePage < totalPages) {
      pagRow.push({
        text: "Keyingi ➡️",
        callback_data: `recent_page:${safePage + 1}`,
      });
    }
    inlineRows.push(pagRow);
  }

  inlineRows.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  void resolveActiveBotHandle(botHandle);
  return {
    text: lines.join("\n").trim(),
    inline_keyboard: inlineRows,
    total: list.length,
    page: safePage,
    totalPages,
    movies: slice,
  };
}

async function sendRecentMoviesMenu(
  token: string,
  chatId: number,
  page = 1,
  botHandle?: string
): Promise<void> {
  const payload = buildRecentMoviesPayload(page, Date.now(), botHandle);
  appendAiSessionTurn(
    chatId,
    "assistant",
    `Yangilar (sönggi 3 kun, ${payload.total} ta): ${payload.movies.map((m) => `${m.code} ${m.title}`).join(", ")}`
  );
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: payload.inline_keyboard },
  });
}

export function buildMonthlyPopularPayload(
  page = 1,
  monthKey?: string
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
  total: number;
  page: number;
  totalPages: number;
  monthKey: string;
  items: Array<{ movie: MovieItem; monthlyViews: number }>;
} {
  const targetMonth = monthKey || getMonthKey();
  const monthLabel = formatMonthLabelUz(targetMonth);
  const ranked = getMonthlyPopularMovies(targetMonth, 120);
  if (ranked.length === 0) {
    return {
      text: `🔥 <b>Eng maşhurlar (${escapeHtml(monthLabel)})</b>\n\n🔄 Reyting har oy avtomatik yangilanadi. Bu oyda hali filmlar tomosha qilinmagan — birinçi bölib körişni başlang!`,
      inline_keyboard: [
        [
          { text: "⬅️ Orqaga", callback_data: "nav:back" },
          { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
        ],
      ],
      total: 0,
      page: 1,
      totalPages: 1,
      monthKey: targetMonth,
      items: [],
    };
  }

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(ranked.length / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page) || 1));
  const slice = ranked.slice((safePage - 1) * pageSize, safePage * pageSize);

  const lines: string[] = [
    `🔥 <b>Eng maşhurlar — ${escapeHtml(monthLabel)}</b> (${ranked.length} ta · ${safePage}/${totalPages}-sahifa)`,
    "",
  ];

  slice.forEach(({ movie: m, monthlyViews }, idx) => {
    const rank = (safePage - 1) * pageSize + idx + 1;
    const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}.`;
    const cleanTitle = formatCatalogMovieButtonLabel(m);
    lines.push(
      `${medal} <b>${escapeHtml(cleanTitle)}</b> (<code>${escapeHtml(m.code)}</code>) — 👁 <b>${monthlyViews}</b>`
    );
  });

  const inlineRows: Array<Array<Record<string, string>>> = [
    ...buildMovieGridRows(slice.map((x) => x.movie), 2),
  ];

  if (totalPages > 1) {
    const pagRow: Array<Record<string, string>> = [];
    if (safePage > 1) {
      pagRow.push({
        text: "⬅️ Oldingi",
        callback_data: `pop_page:${safePage - 1}`,
      });
    }
    pagRow.push({
      text: `📄 ${safePage}/${totalPages}`,
      callback_data: `pop_page:${safePage}`,
    });
    if (safePage < totalPages) {
      pagRow.push({
        text: "Keyingi ➡️",
        callback_data: `pop_page:${safePage + 1}`,
      });
    }
    inlineRows.push(pagRow);
  }

  inlineRows.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  return {
    text: lines.join("\n"),
    inline_keyboard: inlineRows,
    total: ranked.length,
    page: safePage,
    totalPages,
    monthKey: targetMonth,
    items: slice,
  };
}

async function sendMonthlyPopularMoviesMenu(
  token: string,
  chatId: number,
  page = 1,
  monthKey?: string
): Promise<void> {
  const payload = buildMonthlyPopularPayload(page, monthKey);
  appendAiSessionTurn(
    chatId,
    "assistant",
    `Eng maşhurlar (${payload.monthKey}, ${payload.total} ta): ${payload.items
      .slice(0, 6)
      .map((x) => `${x.movie.code} ${x.movie.title} (${x.monthlyViews} köriş)`)
      .join(", ")}`
  );
  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: payload.text,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: payload.inline_keyboard },
  });
}

async function sendCategoryList(
  token: string,
  chatId: number,
  categoryId: string,
  sortBy: "new" | "views" = "new",
  page = 1
): Promise<void> {
  if (categoryId === "recent_3d") {
    await sendRecentMoviesMenu(token, chatId, page);
    return;
  }
  if (categoryId === "popular_month") {
    await sendMonthlyPopularMoviesMenu(token, chatId, page);
    return;
  }
  const cat = getCategories().find((c) => c.id === categoryId);
  const childCats = getChildCategories(categoryId, false);
  const titles: Record<string, string> = {
    kino: "🎬 Kinolar katalogi",
    multfilm: "🎨 Multfilmlar katalogi",
    serial: "📺 Seriallar katalogi",
    boshqa: "📦 Boşqa kontentlar",
  };
  const headerTitle = titles[categoryId] || `📂 ${cat?.name || categoryId}`;
  const rawList = getMovies(false).filter((m) => m.categoryId === categoryId);
  const allPublished = childCats.length > 0 ? getMovies(false) : [];
  const childRows: Array<Array<Record<string, string>>> = [];
  for (let i = 0; i < childCats.length; i += 2) {
    childRows.push(
      childCats.slice(i, i + 2).map((cc) => {
        const cnt = allPublished.filter((m) => m.categoryId === cc.id).length;
        const hasEmoji = /^[\p{Extended_Pictographic}]/u.test(cc.name.trim());
        return {
          text: `${hasEmoji ? "" : "📁 "}${cc.name} (${cnt})`,
          callback_data: `cat:${cc.id}`,
        };
      })
    );
  }
  const list = [...rawList].sort((a, b) =>
    sortBy === "views"
      ? b.views - a.views
      : (b.createdAt || 0) - (a.createdAt || 0)
  );
  const isBoshqaScope =
    categoryId === "boshqa" || (cat?.parentId || "").toLowerCase() === "boshqa";
  const adminAddShortcut: Array<Record<string, string>>[] =
    isBoshqaScope && hasStaffPermission(chatId, "can_movies")
      ? [[{ text: "➕ Şu bölim içiga kino qöşiş", callback_data: `adm_add_cat:${categoryId}` }]]
      : [];
  if (list.length === 0) {
    appendAiSessionTurn(
      chatId,
      "assistant",
      childCats.length > 0
        ? `${headerTitle} içki bölimlari: ${childCats.map((c) => c.name).join(", ")}.`
        : `${headerTitle} hozirça böş.`
    );
    await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
      chat_id: chatId,
      text:
        childCats.length > 0
          ? `${headerTitle}\n\nQuyidagi içki bölimlardan birini tanlang:`
          : `${headerTitle} hozirça böş.`,
      reply_markup: {
        inline_keyboard: [
          ...childRows,
          ...adminAddShortcut,
          [
            { text: "⬅️ Orqaga", callback_data: "nav:back" },
            { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
          ],
        ],
      },
    });
    return;
  }

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page) || 1));
  const slice = list.slice((safePage - 1) * pageSize, safePage * pageSize);

  appendAiSessionTurn(
    chatId,
    "assistant",
    `${headerTitle} (${list.length} ta, ${safePage}/${totalPages}-sahifa): ${slice
      .slice(0, 6)
      .map((m) => `${m.code} ${m.title}`)
      .join(", ")}`
  );

  const inlineRows: Array<Array<Record<string, string>>> = [
    ...childRows,
    ...adminAddShortcut,
    ...buildMovieGridRows(slice, 2),
  ];

  if (totalPages > 1) {
    const pagRow: Array<Record<string, string>> = [];
    if (safePage > 1) {
      pagRow.push({
        text: "⬅️ Oldingi",
        callback_data: `cat_page:${categoryId}:${sortBy}:${safePage - 1}`,
      });
    }
    pagRow.push({
      text: `📄 ${safePage}/${totalPages}`,
      callback_data: `cat_page:${categoryId}:${sortBy}:${safePage}`,
    });
    if (safePage < totalPages) {
      pagRow.push({
        text: "Keyingi ➡️",
        callback_data: `cat_page:${categoryId}:${sortBy}:${safePage + 1}`,
      });
    }
    inlineRows.push(pagRow);
  }

  inlineRows.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  await sendTrackedCatalogMessage(token, chatId, "sendMessage", {
    chat_id: chatId,
    text: `${headerTitle} (${list.length} ta · ${safePage}/${totalPages}-sahifa):`,
    reply_markup: { inline_keyboard: inlineRows },
  });
}

async function sendWatchHistoryView(
  token: string,
  chatId: number,
  userId: number,
  page = 1
): Promise<void> {
  const hist = getEnrichedWatchHistory(userId, page, 8);
  const undoBatch = getLatestUserHistoryTrash(userId);
  if (hist.total === 0) {
    const emptyRows: Array<Array<Record<string, string>>> = [
      [{ text: "🎬 Katalogni oçiş", callback_data: "menu:catalog" }],
    ];
    if (undoBatch) {
      emptyRows.push([
        {
          text: `♻️ Tozalangan tarixni qaytariş (${undoBatch.historyCount} ta · ${formatRemainingTrashTimeUz(undoBatch.purgeAt)})`,
          callback_data: `restore_my_history:${undoBatch.id}`,
        },
      ]);
    }
    emptyRows.push([
      { text: "⬅️ Orqaga", callback_data: "nav:back" },
      { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
    ]);
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: undoBatch
        ? `📜 Köriş tarixingiz tozalandi.\n\n♻️ <b>${undoBatch.historyCount} ta</b> yozuvni <b>${formatRemainingTrashTimeUz(undoBatch.purgeAt)}</b> içida qaytarishingiz mumkin.`
        : "📜 Köriş tarixingiz hozirça böş.",
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: emptyRows },
    });
    return;
  }

  const tableRows = hist.items.map((item, idx) => {
    const rowNum = (hist.page - 1) * 8 + idx + 1;
    const dt = new Date(item.entry.watchedAt).toLocaleDateString("uz-UZ");
    return `<b>${rowNum}.</b> <code>${escapeHtml(item.entry.movieCode)}</code> · <b>${escapeHtml(item.entry.movieTitle)}</b> · ${escapeHtml(item.progressLabel)} (${dt})`;
  });

  const inline: Array<Array<Record<string, string>>> = [];
  for (const item of hist.items) {
    inline.push([
      {
        text: item.nextEpisode
          ? `▶️ ${item.entry.movieCode} ${item.entry.movieTitle} → ${item.nextEpisode.episodeNumber}-qism`
          : `🎬 ${item.entry.movieCode} · ${item.entry.movieTitle}`,
        callback_data: item.continueCallbackData,
      },
    ]);
  }
  if (hist.totalPages > 1) {
    const pRow: Array<Record<string, string>> = [];
    if (hist.page > 1) {
      pRow.push({ text: "⬅️ Oldingi", callback_data: `hist_page:${hist.page - 1}` });
    }
    pRow.push({ text: `📄 ${hist.page}/${hist.totalPages}`, callback_data: `hist_page:${hist.page}` });
    if (hist.page < hist.totalPages) {
      pRow.push({ text: "Keyingi ➡️", callback_data: `hist_page:${hist.page + 1}` });
    }
    inline.push(pRow);
  }
  inline.push([
    { text: "⬅️ Orqaga", callback_data: "nav:back" },
    { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
  ]);

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      `📜 <b>Köriş tarixi</b> (${hist.total} ta · ${hist.page}/${hist.totalPages}-sahifa)`,
      "",
      ...tableRows,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: inline },
  });
}

export function formatCompactRemainingTimer(expiresAt: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((expiresAt - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}k ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

async function sendPremiumMenu(
  token: string,
  chatId: number,
  userId: number,
  blueprint?: BotBlueprint,
  options?: {
    messageId?: number;
    selectedTier?: "free" | "premium" | "vip";
    selectedPlanId?: string;
  }
): Promise<void> {
  const plans = getVipPlans();
  const settings = getBotSettings();
  const userTier = getUserSubscriptionTier(userId);
  const activePrem = getActivePremiumForUser(userId);
  const vipPlans = plans.filter((p) => p.tier === "vip");
  const premPlans = plans.filter((p) => p.tier !== "vip");

  const prevSel = pendingPremiumSelection.get(userId);
  const selectedTier: "free" | "premium" | "vip" =
    options?.selectedTier || prevSel?.tier || "vip";

  const tierPool = selectedTier === "vip" ? vipPlans : premPlans;
  const selectedPlan =
    (options?.selectedPlanId
      ? plans.find((p) => p.id === options.selectedPlanId)
      : undefined) ||
    tierPool.find((p) => p.id === prevSel?.planId) ||
    tierPool[0] ||
    plans[0];

  pendingPremiumSelection.set(userId, {
    tier: selectedTier,
    planId: selectedPlan?.id || "vip-30",
  });

  let statusLine = "🆓 Oddiy (Free)";
  if (activePrem) {
    statusLine = `${userTier === "vip" ? "👑 VIP" : "⭐ Premium"} · ⏳ <code>${formatCompactRemainingTimer(activePrem.expiresAt)}</code>`;
  } else if (userTier === "vip") {
    statusLine = "👑 VIP · ♾ Cheksiz";
  } else if (userTier === "premium") {
    statusLine = "⭐ Premium faol";
  }

  let tierSectionLines: string[];
  if (selectedTier === "free") {
    tierSectionLines = [
      "🆓 <b>FREE TARIF</b>",
      "",
      `• Kunlik qidiruv limiti: <b>${settings.freeDailySearchLimit} ta</b>`,
      `• Sevimlilar saqlaş: <b>${settings.freeFavoritesLimit} tagaça</b>`,
      "• Ommaviy kinolar va seriallar katalogi",
      "• Majburiy kanal obunasi va qisqa reklama mavjud",
      "",
      "💰 <b>Narxi:</b> 0 söm (Bepul)",
    ];
  } else if (selectedTier === "premium") {
    tierSectionLines = [
      "⭐ <b>PREMIUM TARIF</b>",
      "",
      `• Kunlik qidiruv: <b>${settings.premiumDailySearchLimit} tagaça</b>`,
      `• Sevimlilar saqlaş: <b>${settings.premiumFavoritesLimit} tagaça</b>`,
      "• Majburiy kanal obunasisiz tezkor tomoşa",
      "• Maxsus saralangan kinolar va seriallar oçiq",
      "",
      selectedPlan
        ? `📦 Tanlangan muddat: <b>${escapeHtml(selectedPlan.name)}</b> (${escapeHtml(selectedPlan.durationLabel)})\n💰 <b>Narxi: ${selectedPlan.priceUzs.toLocaleString("ru-RU")} söm</b>`
        : "",
    ].filter(Boolean);
  } else {
    tierSectionLines = [
      "👑 <b>VIP TARIF — 0 ÇEKLOV</b>",
      "",
      "• Kunlik qidiruv: <b>♾ Cheksiz</b>",
      "• Sevimlilar saqlaş: <b>♾ Cheksiz</b>",
      "• Reklama: <b>0 ta (mutlaqo yöq)</b>",
      "• Majburiy kanal obunasi: <b>Talab qilinmaydi</b>",
      "• Barcha eksklyuziv filmlar va premyeralar oçiq",
      "",
      selectedPlan
        ? `📦 Tanlangan muddat: <b>${escapeHtml(selectedPlan.name)}</b> (${escapeHtml(selectedPlan.durationLabel)})\n💰 <b>Narxi: ${selectedPlan.priceUzs.toLocaleString("ru-RU")} söm</b>`
        : "",
    ].filter(Boolean);
  }

  const inline: Array<Array<Record<string, unknown>>> = [
    [
      {
        text: `${selectedTier === "free" ? "● " : ""}🆓 Free`,
        callback_data: "prem_tier:free",
      },
      {
        text: `${selectedTier === "premium" ? "● " : ""}⭐ Premium`,
        callback_data: "prem_tier:premium",
      },
      {
        text: `${selectedTier === "vip" ? "● " : ""}👑 VIP`,
        callback_data: "prem_tier:vip",
      },
    ],
  ];

  if (selectedTier !== "free" && tierPool.length > 0) {
    const durRow: Array<Record<string, unknown>> = tierPool.slice(0, 3).map((p) => ({
      text: `${selectedPlan?.id === p.id ? "● " : ""}${p.durationLabel}`,
      callback_data: `prem_plan:${p.id}`,
    }));
    inline.push(durRow);
  }

  if (selectedTier !== "free" && selectedPlan) {
    inline.push([
      {
        text: `🛒 Tarifni sotib oliş — ${selectedPlan.priceUzs.toLocaleString("ru-RU")} söm`,
        callback_data: `prem_checkout:${selectedPlan.id}`,
      },
    ]);
  }

  inline.push([
    { text: "📖 VIP va Premium farqi", callback_data: "vip_guide" },
    buildAdminContactButton(blueprint?.supportUsername),
  ]);
  inline.push([{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]);

  const fullText = [
    "✨ <b>CINEROVA · Tarifni tanlang</b>",
    `Holatingiz: ${statusLine} · 🆔 <code>${userId}</code>`,
    "",
    ...tierSectionLines,
  ].join("\n");

  appendAiSessionTurn(
    userId,
    "assistant",
    `Tariflar menyusi (${selectedTier}, ${selectedPlan?.priceUzs || 0} söm)`
  );

  if (options?.messageId) {
    try {
      await callTelegramWithToken(token, "editMessageText", {
        chat_id: chatId,
        message_id: options.messageId,
        text: fullText,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: inline },
      });
      return;
    } catch {
      // Fallback to sending fresh message
    }
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: fullText,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: inline },
  });
}

async function sendPremiumCheckoutCardStep(params: {
  token: string;
  chatId: number;
  userId: number;
  planId: string;
  blueprint?: BotBlueprint;
  messageId?: number;
}): Promise<void> {
  const { token, chatId, userId, planId, blueprint, messageId } = params;
  const plan = getVipPlans().find((p) => p.id === planId) ?? getVipPlans()[0];
  if (!plan) return;
  const settings = getBotSettings();
  const activeBanks = (
    settings.bankMethods && settings.bankMethods.length > 0
      ? settings.bankMethods
      : DEFAULT_UZBEK_BANK_METHODS
  ).filter((b) => b.isActive);
  const rawCard = (blueprint?.paymentCardInfo || settings.paymentCardInfo || "").trim();
  const hasRealCard = Boolean(rawCard && rawCard !== "8600 0000 1234 5678");
  const bankBlock = activeBanks
    .map(
      (b) =>
        `🏦 <b>${escapeHtml(b.label)}</b>\n💳 <code>${escapeHtml(b.cardNumber || "Kiritilmagan")}</code>\n👤 Egasi: <b>${escapeHtml(b.holderName || "CINEROVA")}</b>`
    )
    .join("\n\n");

  const tierBadge = plan.tier === "vip" ? "👑 VIP" : "⭐ Premium";
  const textLines = [
    `💳 <b>Tölov qiliş — ${tierBadge} (${escapeHtml(plan.name)})</b>`,
    "",
    `⏳ Muddat: <b>${escapeHtml(plan.durationLabel)}</b>`,
    `💰 Tölov summasi: <b>${plan.priceUzs.toLocaleString("ru-RU")} söm</b>`,
    "",
    activeBanks.length > 0
      ? bankBlock
      : hasRealCard
        ? `💳 Karta raqami: <code>${escapeHtml(rawCard)}</code>`
        : "💳 Tölov kartasi malumoti uçun administratorga murojaat qiling.",
    "",
    "<i>Uzcard, Humo, Click, Payme, Uzum Bank yoki Visa orqali ötkazing. Karta raqamini bosib nusxalaşingiz mumkin.</i>",
    "",
    "Tölovni ötkazgandan söng pastdagi tugma orqali skrenşot va xabar yuboring:",
  ].join("\n");

  const inlineRows: Array<Array<Record<string, unknown>>> = [
    [
      {
        text: "📩 Skrenşot va xabar yuboriş",
        callback_data: `pay_send_proof:${plan.id}`,
      },
    ],
    [
      { text: "⬅️ Tariflarga qaytiş", callback_data: "prem_back" },
      { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
    ],
  ];

  if (messageId) {
    try {
      await callTelegramWithToken(token, "editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text: textLines,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: inlineRows },
      });
      return;
    } catch {
      // Fallback
    }
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: textLines,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: inlineRows },
  });
}

async function sendVipPremiumGuide(
  token: string,
  chatId: number,
  userId: number
): Promise<void> {
  const settings = getBotSettings();
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "📖 <b>VIP va Premium farqi — Töliq qöllanma</b>",
      "",
      "1️⃣ <b>VIP tarif (0 çeklov):</b>",
      "• Kunlik qidiruv: <b>♾ Cheksiz</b>",
      "• Sevimli filmlar saqlaş: <b>♾ Cheksiz</b>",
      "• Reklama bannerlari: <b>0 ta (mutlaqo öçirilgan)</b>",
      "• Majburiy kanal obunasi: <b>Talab qilinmaydi</b>",
      "• Barcha yopiq va eksklyuziv filmlar oçiq.",
      "",
      "2️⃣ <b>Premium tarif (Kengaytirilgan limit):</b>",
      `• Kunlik qidiruv: <b>${settings.premiumDailySearchLimit} tagaça</b>`,
      `• Sevimlilar saqlaş: <b>${settings.premiumFavoritesLimit} tagaça</b>`,
      `• Reklama: <b>${settings.showAdsToPremium ? "Kamaytirilgan" : "Öçirilgan"}</b>`,
      "• Majburiy kanal obunasisiz tezkor köriş.",
      "",
      "💳 <b>VIP yoki Premium qanday olinadi?</b>",
      "1) «✨ Tariflar» bölimida kerakli tarifni tanlab «🛒 Tarifni sotib oliş» tugmasini bosing.",
      "2) Körsatilgan karta raqamiga belgilangan summani ötkazing.",
      "3) Karta raqami ostidagi «📩 Skrenşot va xabar yuboriş» tugmasini bosib çek rasmini yuboring.",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "🛒 Tarif tanlaş", callback_data: "vip_info" }],
        [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
      ],
    },
  });
}

async function sendPersonalBotsMenu(token: string, chatId: number, userId: number): Promise<void> {
  const allBots = getCreatedUserBots();
  const myBots = allBots.filter((b) => b.ownerUserId === userId);
  const botsSummary =
    myBots.length > 0
      ? `\n\n📌 <b>Sizning botlaringiz (${myBots.length}):</b>\n` +
        myBots
          .map((b) => {
            const ownerHandle = getBotOwnerDisplayHandle(b);
            const activeStr = b.isActive && b.expiresAt > Date.now() ? "Faol" : "Töxtatilgan";
            return `• ${escapeHtml(b.botUsername)} — ${escapeHtml(ownerHandle)} (${activeStr}, ${new Date(b.expiresAt).toLocaleDateString("uz-UZ")} gaça)`;
          })
          .join("\n")
      : "";

  const rows: Array<Array<Record<string, string>>> = [
    [{ text: "🚀 Yangi bot ulaş (Token kiritiş)", callback_data: "create_bot" }],
    [
      { text: `🤖 Yaratilgan botlar (${allBots.length})`, callback_data: "pbots:all_list" },
      { text: `📁 Mening botim (${myBots.length})`, callback_data: "pbots:my_list" },
    ],
    [{ text: "🎁 Taklif havolasini ulaşısh", callback_data: "pbots:referral" }],
    [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
  ];

  appendAiSessionTurn(
    userId,
    "assistant",
    `Şaxsiy bot oçiş menyusi körsatildi (${myBots.length} ta şaxsiy bot, jami ${allBots.length} ta yaratilgan bot).`
  );

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "🤖 <b>Şaxsiy Kino Bot Oçiş</b>",
      "",
      "Özingizning kino botingizni işga tuşiriş tartibi:",
      "1. @BotFather ga kiring va /newbot orqali yangi bot yarating.",
      "2. Berilgan bot tokenini şu yerga yuboring.",
      "3. CINEROVA tizimi tokenni tekşiradi va botingizni avtomatik <b>90 kun</b> muddatga işga tuşiradi.",
      botsSummary,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAllCreatedBotsListView(
  token: string,
  chatId: number,
  userId: number
): Promise<void> {
  const allBots = getCreatedUserBots();
  const lines =
    allBots.length === 0
      ? ["Hozirça yaratilgan botlar yöq. Birinçi bölib özingizning kino botingizni yarating!"]
      : allBots.slice(0, 40).map((b, idx) => {
          const botClean = b.botUsername.replace(/^@/, "");
          const botLink = `<a href="https://t.me/${escapeHtml(botClean)}">${escapeHtml(b.botUsername)}</a>`;
          const ownerHandle = getBotOwnerDisplayHandle(b);
          const status =
            b.isActive && b.expiresAt > Date.now() ? "🟢 Faol" : "⏸ Töxtatilgan";
          const exp = new Date(b.expiresAt).toLocaleDateString("uz-UZ");
          return `${idx + 1}. ${botLink} — ${escapeHtml(ownerHandle)} (${status}, ${exp} gaça)`;
        });

  const rows: Array<Array<Record<string, string>>> = [
    ...allBots
      .filter((b) => b.ownerUserId === userId)
      .slice(0, 4)
      .map((b) => [{ text: `⚙️ ${b.botUsername} boşqaruvi`, callback_data: `mybot:${b.id}` }]),
    [
      { text: "📁 Mening botim", callback_data: "pbots:my_list" },
      { text: "⬅️ Orqaga", callback_data: "menu:personal_bots" },
    ],
  ];

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [`🤖 <b>Yaratilgan botlar (${allBots.length})</b>`, "", ...lines].join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMyCreatedBotsProjectView(
  token: string,
  chatId: number,
  userId: number
): Promise<void> {
  const myBots = getCreatedUserBots().filter((b) => b.ownerUserId === userId);
  if (myBots.length === 0) {
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: [
        "📁 <b>Mening botim</b>",
        "",
        "Sizda hozirça yaratilgan kino bot loyihasi yöq.",
        "Yangi bot ulaş uçun quyidagi tugmani bosing:",
      ].join("\n"),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🚀 Yangi bot ulaş (Token kiritiş)", callback_data: "create_bot" }],
          [{ text: "⬅️ Orqaga", callback_data: "menu:personal_bots" }],
        ],
      },
    });
    return;
  }

  const lines = myBots.map((b, idx) => {
    const botClean = b.botUsername.replace(/^@/, "");
    const botLink = `<a href="https://t.me/${escapeHtml(botClean)}">${escapeHtml(b.botUsername)}</a>`;
    const ownerHandle = getBotOwnerDisplayHandle(b);
    const status = b.isActive && b.expiresAt > Date.now() ? "🟢 Faol" : "⏸ Töxtatilgan";
    const exp = new Date(b.expiresAt).toLocaleDateString("uz-UZ");
    return `${idx + 1}. ${botLink} — ${escapeHtml(ownerHandle)}\n   Holat: ${status} • 👥 ${b.usersCount} ta • 📅 ${exp} gaça`;
  });

  const rows: Array<Array<Record<string, string>>> = [
    ...myBots.slice(0, 10).map((b) => [
      {
        text: `⚙️ ${b.botUsername} boşqaruvi`,
        callback_data: `mybot:${b.id}`,
      },
    ]),
    [{ text: "🚀 Yangi bot ulaş (Token kiritiş)", callback_data: "create_bot" }],
    [
      { text: "🤖 Yaratilgan botlar", callback_data: "pbots:all_list" },
      { text: "⬅️ Orqaga", callback_data: "menu:personal_bots" },
    ],
  ];

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [`📁 <b>Mening botim — Loyihalarim (${myBots.length})</b>`, "", ...lines].join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendPersonalBotReferralView(
  token: string,
  chatId: number,
  userId: number
): Promise<void> {
  const refBal = getUserReferralBalance(userId);
  const botHandle = getPrimaryBotUsernameClean();
  const refLink = `https://t.me/${botHandle}?start=${userId}`;
  const publicMoviesCount = getMovies(true).filter((m) => !m.isHiddenSection).length;
  const forwardPost = buildInviteForwardPost({
    refLink,
    publicMoviesCount,
    mode: "personal_bot",
  });
  const refTierText = BOT_REFERRAL_TIERS.map(
    (t) => `• <b>${t.requiredReferrals} döst</b> → +${t.days} kun bepul muddat`
  ).join("\n");
  const myBots = getCreatedUserBots().filter((b) => b.ownerUserId === userId);

  const rows: Array<Array<Record<string, unknown>>> = [
    [
      { text: "📤 Guruhga yuboriş (İnlayn)", switch_inline_query: "vip", style: G },
      { text: "📋 Postni nusxalaş", copy_text: { text: forwardPost.copyText }, style: B },
    ],
    ...(myBots[0]
      ? [
          [
            {
              text: `🎁 Muddatni uzaytiriş (${myBots[0].botUsername})`,
              callback_data: `mybot_ext_ref:${myBots[0].id}`,
            },
          ],
        ]
      : []),
    [{ text: "⬅️ Orqaga", callback_data: "menu:personal_bots" }],
  ];

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: forwardPost.text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: forwardPost.inlineButtons,
    },
  });

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      "👆 <b>Yuqoridagi postni töğridan-töğri forward qiling yoki pastdan 1 bosişda guruhga yuboring!</b>",
      "",
      `👥 Taklif qilingan döstlar: <b>${refBal.totalReferrals}</b> · Mavjud ball: <b>${refBal.availableReferrals}</b>`,
      "",
      "🎁 <b>Referal mukofotlari:</b>",
      refTierText,
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendUserProfileHub(params: {
  token: string;
  chatId: number;
  userId: number;
  userRecord: TelegramUserRecord;
  staffMember: ReturnType<typeof getTeamMemberByTelegramId>;
  blueprint?: BotBlueprint;
  editMessageId?: number;
}): Promise<void> {
  const { token, chatId, userId, userRecord, blueprint, editMessageId } = params;
  const tier = getUserSubscriptionTier(userId);
  const activePrem = getActivePremiumForUser(userId);
  const settings = getBotSettings();
  const historyCount = getEnrichedWatchHistory(userId, 1, 1).total;

  let maqomLine = "🆓 Maqom: <b>Oddiy</b>";
  if (activePrem) {
    const icon = tier === "vip" ? "👑" : "⭐";
    const label = tier === "vip" ? "VIP" : "Premium";
    maqomLine = `${icon} Maqom: <b>${label}</b> · ⏳ <code>${formatCompactRemainingTimer(activePrem.expiresAt)}</code>`;
  } else if (tier === "vip") {
    maqomLine = "👑 Maqom: <b>VIP</b> · ♾ <b>Cheksiz</b>";
  } else if (tier === "premium") {
    maqomLine = "⭐ Maqom: <b>Premium</b>";
  }

  const customBtns = getCustomButtons(blueprint?.id || "bot-cinerova").filter((b) => b.isActive);
  const inlineRows: Array<Array<Record<string, string>>> = [
    ...(activePrem
      ? [[{ text: "⏱ Taymerni yangilaş", callback_data: "menu:profile_refresh" }]]
      : []),
    [
      { text: "📝 Kino buyurtma", callback_data: "start_request" },
      { text: "🆔 ID qidiruv", callback_data: "id_lookup" },
    ],
    ...(!blueprint?.id || blueprint.id === "bot-cinerova"
      ? [[{ text: "🏆 Konkursga qatnaşiş", callback_data: "konkurs:open" }]]
      : []),
    [{ text: "📤 Döstlarni taklif qiliş", callback_data: "growth:share" }],
    [
      { text: "📢 Hamkorlik", callback_data: "partner_info" },
      buildAdminContactButton(blueprint?.supportUsername),
    ],
    ...customBtns.map((b) => [
      b.actionType === "url"
        ? ({ text: b.label, url: b.actionValue } as Record<string, string>)
        : ({ text: b.label, callback_data: `cbtn:${b.id}` } as Record<string, string>),
    ]),
    [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
  ];

  const searchLimitText =
    tier === "vip"
      ? "♾ Cheksiz"
      : `${tier === "premium" ? settings.premiumDailySearchLimit : settings.freeDailySearchLimit} ta`;
  const favLimitText =
    tier === "vip"
      ? "♾"
      : String(tier === "premium" ? settings.premiumFavoritesLimit : settings.freeFavoritesLimit);

  const passport = getKinoPassport(userId);
  const profileLines = [
    "👤 <b>Şaxsiy Profil va Aloqa</b>",
    "",
    `🆔 Telegram ID: <code>${userId}</code>`,
    maqomLine,
    `${passport.levelBadge} Kino-Pasport: <b>${passport.levelTitleUz}</b>${passport.monthlyRank ? ` · Bu oy <b>#${passport.monthlyRank}</b>` : ""}`,
    `🔎 Kunlik qidiruv: <b>${searchLimitText}</b> · Jami: <b>${userRecord.requestsCount}</b>`,
    `📜 Körilganlar: <b>${historyCount}</b> · ❤️ Sevimlilar: <b>${userRecord.favoriteCodes.length}/${favLimitText}</b>`,
    `🤝 Taklif qilingan döstlar: <b>${userRecord.referralsCount}</b>`,
  ];

  const textPayload = profileLines.join("\n");
  if (editMessageId) {
    try {
      await callTelegramWithToken(token, "editMessageText", {
        chat_id: chatId,
        message_id: editMessageId,
        text: textPayload,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: inlineRows },
      });
      return;
    } catch {
      // Fallback to sendMessage if message text is identical or cannot be edited
    }
  }

  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: textPayload,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: inlineRows },
  });
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: { id: number; first_name?: string; username?: string; is_bot?: boolean };
    chat: { id: number; type: string; title?: string; username?: string };
    sender_chat?: { id: number; type?: string; title?: string };
    text?: string;
    caption?: string;
    forward_from?: { id: number; first_name?: string; username?: string };
    forward_origin?: {
      type?: string;
      sender_user?: { id: number; first_name?: string; username?: string };
      sender_user_name?: string;
      sender_name?: string;
    };
    forward_from_chat?: { id: number; username?: string; title?: string; type: string };
    contact?: {
      phone_number: string;
      first_name?: string;
      last_name?: string;
      user_id?: number;
    };
    users_shared?: {
      request_id?: number;
      user_ids?: number[];
      users?: Array<{ user_id: number; first_name?: string; last_name?: string; username?: string }>;
    };
    video?: {
      file_id: string;
      file_unique_id?: string;
      duration?: number;
      file_name?: string;
      file_size?: number;
      thumbnail?: { file_id: string };
      thumb?: { file_id: string };
    };
    animation?: {
      file_id: string;
      file_unique_id?: string;
      duration?: number;
      file_name?: string;
      mime_type?: string;
      file_size?: number;
    };
    video_note?: {
      file_id: string;
      file_unique_id?: string;
      duration?: number;
      file_size?: number;
    };
    audio?: {
      file_id: string;
      file_unique_id?: string;
      duration?: number;
      performer?: string;
      title?: string;
      file_name?: string;
      mime_type?: string;
      file_size?: number;
    };
    voice?: {
      file_id: string;
      file_unique_id?: string;
      duration?: number;
      mime_type?: string;
      file_size?: number;
    };
    photo?: Array<{ file_id: string; file_unique_id?: string }>;
    document?: {
      file_id: string;
      file_unique_id?: string;
      file_name?: string;
      mime_type?: string;
    };
    story?: {
      chat?: { id: number; username?: string; title?: string; type?: string };
      id?: number;
    };
    reply_to_message?: {
      message_id: number;
      from?: { id: number; is_bot?: boolean; first_name?: string; username?: string };
      text?: string;
      caption?: string;
      photo?: Array<{ file_id: string; file_unique_id?: string }>;
      document?: {
        file_id: string;
        file_unique_id?: string;
        file_name?: string;
        mime_type?: string;
        file_size?: number;
      };
      reply_markup?: {
        inline_keyboard?: Array<Array<{ text?: string }>>;
      };
    };
    new_chat_members?: Array<{ id: number; first_name?: string; username?: string; is_bot?: boolean }>;
  };
  inline_query?: {
    id: string;
    from: { id: number; first_name?: string; username?: string };
    query: string;
    offset?: string;
  };
  channel_post?: {
    message_id: number;
    chat: { id: number; username?: string; title?: string; type: string };
    caption?: string;
    video?: {
      file_id: string;
      file_unique_id?: string;
      duration?: number;
      file_name?: string;
      thumbnail?: { file_id: string };
      thumb?: { file_id: string };
    };
    photo?: Array<{ file_id: string; file_unique_id?: string }>;
  };
  my_chat_member?: {
    chat: { id: number; username?: string; title?: string; type: string };
    from?: { id: number; first_name?: string; username?: string };
    new_chat_member?: {
      user?: { id: number; is_bot?: boolean; username?: string };
      status?: string;
    };
  };
  chat_member?: {
    chat: { id: number; username?: string; title?: string; type: string };
    from?: { id: number; first_name?: string; username?: string };
    new_chat_member?: {
      user?: { id: number; is_bot?: boolean; username?: string };
      status?: string;
    };
  };
  chat_join_request?: {
    chat: { id: number; username?: string; title?: string; type: string };
    from: { id: number; first_name?: string; username?: string; is_bot?: boolean };
    user_chat_id?: number;
    date?: number;
    bio?: string;
    invite_link?: { invite_link?: string; name?: string };
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string; username?: string };
    message?: {
      message_id?: number;
      chat: { id: number };
      text?: string;
      caption?: string;
      video?: unknown;
      photo?: unknown[];
    };
    data?: string;
  };
}

async function tryDeleteClickedMenu(
  token: string,
  cq: NonNullable<TelegramUpdate["callback_query"]>,
  preserveMediaPosts = true
): Promise<void> {
  const msgId = cq.message?.message_id;
  const cId = cq.message?.chat?.id;
  if (!msgId || !cId) return;
  if (preserveMediaPosts && cq.message?.video) return;
  await callTelegramWithToken(token, "deleteMessage", {
    chat_id: cId,
    message_id: msgId,
  }).catch(() => undefined);
}

function extractReplyContext(msg?: TelegramUpdate["message"]): ReplyContext | undefined {
  const rep = msg?.reply_to_message;
  if (!rep) return undefined;
  const buttons: string[] = [];
  if (Array.isArray(rep.reply_markup?.inline_keyboard)) {
    for (const row of rep.reply_markup.inline_keyboard) {
      if (!Array.isArray(row)) continue;
      for (const btn of row) {
        if (btn?.text?.trim()) {
          buttons.push(btn.text.trim());
        }
      }
    }
  }
  if (!rep.text?.trim() && !rep.caption?.trim() && buttons.length === 0 && !rep.photo?.length) {
    return undefined;
  }
  return {
    text: rep.text?.trim() || undefined,
    caption: rep.caption?.trim() || undefined,
    fromBot: rep.from?.is_bot !== false,
    buttons: buttons.length > 0 ? buttons : undefined,
    messageId: typeof rep.message_id === "number" ? rep.message_id : undefined,
  };
}

function describeCurrentNavMenu(botKey: string, userId: number, activeMode: UserDialogMode): string {
  const key = modeKey(botKey, userId);
  const stack = userNavStacks.get(key) ?? [];
  const top = stack[stack.length - 1];
  const modeHint =
    activeMode === "ai_chat"
      ? "AI Yordamçi çati"
      : activeMode === "sozlash_ai"
        ? "/sozlash arxitektor rejimi"
        : activeMode === "awaiting_search"
          ? "Kino qidiriş"
          : activeMode === "admin_movie_rename"
            ? "Kino nomini özgartiriş"
            : "";
  let routeLabel = "Asosiy menyu";
  if (top) {
    switch (top.kind) {
      case "catalog":
        routeLabel = "Katalog";
        break;
      case "category":
        routeLabel = `Katalog -> ${categoryNameUz(top.categoryId)} (sahifa ${top.page})`;
        break;
      case "recent":
        routeLabel = `Yangilar (sahifa ${top.page})`;
        break;
      case "popular":
        routeLabel = `Eng maşhurlar (sahifa ${top.page})`;
        break;
      case "history":
        routeLabel = `Köriş tarixi (sahifa ${top.page})`;
        break;
      case "favorites":
        routeLabel = "Sevimlilar";
        break;
      case "search":
        routeLabel = `Qidiriş: «${top.query}»`;
        break;
      case "series": {
        const mv = getMovies(true).find((m) => m.id === top.movieId);
        routeLabel = mv ? `Serial/Françayz: ${mv.title} (Kod: ${mv.code})` : "Serial menyusi";
        break;
      }
      case "season": {
        const mv = getMovies(true).find((m) => m.id === top.movieId);
        routeLabel = mv
          ? `${mv.title} (Kod: ${mv.code}) · ${top.season}-mavsum · sahifa ${top.page}`
          : `${top.season}-mavsum · sahifa ${top.page}`;
        break;
      }
      case "movie": {
        const mv = getMovieByCode(top.code, true);
        routeLabel = mv ? `Film kartasi: ${mv.title} (Kod: ${top.code})` : `Film kodi: ${top.code}`;
        break;
      }
    }
  }
  return modeHint ? `${routeLabel} (${modeHint})` : routeLabel;
}

async function downloadReplyPhotoIfNeeded(
  token: string,
  msg?: TelegramUpdate["message"]
): Promise<{ base64: string; mimeType: string } | null> {
  if (!msg || msg.photo?.length) return null;
  const repPhotos = msg.reply_to_message?.photo;
  if (!repPhotos || repPhotos.length === 0) return null;
  const largest = repPhotos[repPhotos.length - 1];
  return downloadTelegramFileAsBase64(token, largest.file_id);
}

export function isChannelPostTrailerOrAd(
  video?: { duration?: number; file_name?: string },
  caption?: string
): boolean {
  const dur = video?.duration;
  if (typeof dur === "number" && dur > 0 && dur < 240) {
    return true;
  }
  const combined = normalizeUzbekForMatch(`${caption || ""} ${video?.file_name || ""}`);
  const hasExplicitTrailerOrAd =
    /\b(treyler|trailer|tizer|teaser|reklama|anons|sotiladi|bukmeker|kazino|stavka|kanalimizga qoshil|obuna bol|obuna bo|promo|1xbet|melbet|mostbet|pin up|linebet|betwinner)\b/i.test(
      combined
    ) ||
    /(reklama uchun|reklama uchin|admin bilan boglan|hamkorlik uchun)/i.test(combined);
  if (hasExplicitTrailerOrAd && (dur === undefined || dur < 1500)) {
    return true;
  }
  return false;
}

export function isConfidentMoviePost(
  video?: { file_id?: string; duration?: number; file_name?: string },
  caption?: string
): boolean {
  if (!video?.file_id) return false;
  if (isChannelPostTrailerOrAd(video, caption)) return false;

  const rawText = `${caption || ""} ${video.file_name?.replace(/\.[^.]+$/, "") || ""}`.trim();
  const normalized = normalizeUzbekForMatch(rawText);

  if (video.duration === undefined || video.duration <= 0) {
    // Without duration metadata, require a clean, meaningful movie title/caption (not just a link or handle)
    const stripped = rawText
      .replace(/https?:\/\/\S+/gi, "")
      .replace(/@\w+/g, "")
      .replace(/#\w+/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, "")
      .trim();
    if (stripped.length < 3) return false;
    if (
      /\b(reklama|treyler|trailer|tizer|teaser|anons|promo|obuna|kanalimiz|stavka|kazino|1xbet|melbet|mostbet)\b/i.test(
        normalized
      )
    ) {
      return false;
    }
  }
  return true;
}

function getMainBotImportApprovalTargets(): number[] {
  return Array.from(
    new Set<number>([
      ...getTeamMembers()
        .filter((m) => m.role === "owner")
        .map((m) => m.telegramUserId),
      ...(getTrueFounderUserId() ? [getTrueFounderUserId()!] : []),
      ...getAuthorizedFounderIds(),
    ])
  ).filter((id) => Number.isFinite(id) && id > 0);
}

function isImportApprovalAuthorized(userId: number): boolean {
  if (isTrueFounder(userId) || isAuthorizedFounderId(userId)) return true;
  if (getTeamMembers().some((m) => m.role === "owner" && m.telegramUserId === userId)) return true;
  return hasStaffPermission(userId, "can_import") || hasStaffPermission(userId, "can_movies");
}

const lastImportedSeriesByChannel = new Map<string, { movieId: string; season: number }>();

function tryChannelImport(params: {
  chatId: number;
  chatUsername?: string;
  video: {
    file_id: string;
    file_unique_id?: string;
    duration?: number;
    file_name?: string;
    thumbnail?: { file_id: string };
    thumb?: { file_id: string };
  };
  caption?: string;
  actorName: string;
  aiIdentifiedMeta?: {
    title: string;
    isSeries: boolean;
    season?: number;
    episodeNumber?: number;
    year?: number;
  } | null;
}): {
  status: "imported" | "duplicate" | "unregistered" | "skipped_trailer_ad";
  movie?: MovieItem;
  existing?: { movie: MovieItem; episode?: EpisodeItem };
} {
  const importChannels = getImportChannels().filter(
    (c) =>
      c.isActive !== false &&
      c.importStatus !== "pending" &&
      c.importStatus !== "rejected"
  );
  const handle = params.chatUsername ? `@${params.chatUsername.replace(/^@/, "")}` : "";
  const matched = importChannels.find(
    (ic) =>
      (ic.chatId && ic.chatId === String(params.chatId)) ||
      (handle && ic.username.toLowerCase() === handle.toLowerCase())
  );
  if (!matched) {
    return { status: "unregistered" };
  }
  if (!isConfidentMoviePost(params.video, params.caption)) {
    return { status: "skipped_trailer_ad" };
  }
  if (params.video.file_unique_id) {
    const dup = findContentByFileUniqueId(params.video.file_unique_id);
    if (dup) {
      return { status: "duplicate", existing: { movie: dup.movie, episode: dup.episode } };
    }
  }
  const parsedCap = params.caption
    ? parseStructuredMovieCaption(params.caption)
    : undefined;
  const cleanFileName = params.video.file_name?.replace(/\.[^.]+$/, "").replace(/[._]+/g, " ") || "";
  const combinedText = `${params.caption || ""} ${cleanFileName}`.trim();
  const parsedCombined = parseStructuredMovieCaption(combinedText);
  const epHint = parseEpisodeHint(combinedText, parsedCap?.episodeNumber || 1, parsedCap?.season || 1);

  const hasSerialSignal =
    Boolean(params.aiIdentifiedMeta?.isSeries) ||
    parsedCap?.categoryId === "serial" ||
    parsedCombined.categoryId === "serial" ||
    /\b(?:serial|seriali|seriallar|sezon|mavsum|fasl|season|s\s*[-_.]?\s*\d{1,2}\s*[.\-_ ]*e\s*[-_.]?\s*\d{1,3})\b/i.test(
      combinedText
    );

  const rawCandidateTitle =
    params.aiIdentifiedMeta?.title?.trim() ||
    parsedCap?.title ||
    parsedCombined.title ||
    stripMovieTitleNoise(cleanFileName) ||
    "";

  const channelKey = String(params.chatId);
  if (isBareNumericOrTrivialTitle(rawCandidateTitle)) {
    const activeSeries = lastImportedSeriesByChannel.get(channelKey);
    if (activeSeries) {
      const parentMovie = getMovies(true).find((m) => m.id === activeSeries.movieId);
      if (parentMovie) {
        const bareNumMatch = rawCandidateTitle.match(/(\d{1,3})/);
        const inferredEp =
          epHint.episodeNumber > 0
            ? epHint.episodeNumber
            : bareNumMatch
              ? Number(bareNumMatch[1])
              : undefined;
        const attached = smartUpsertMovieOrPart({
          rawTitleOrCaption: `${parentMovie.title} ${epHint.season || activeSeries.season}-mavsum ${inferredEp || 1}-qism`,
          parentMovieId: parentMovie.id,
          categoryId: "serial",
          forceCategoryId: "serial",
          targetSeason: epHint.season || activeSeries.season || 1,
          targetEpisodeNumber: inferredEp,
          durationMin: Math.round((params.video.duration ?? 2700) / 60) || 45,
          telegramFileId: params.video.file_id,
          fileUniqueId: params.video.file_unique_id,
          fileName: params.video.file_name,
          caption: params.caption,
          actorName: params.actorName,
          aiDetectedSeries: true,
          seriesConfidence: "high",
        });
        bumpImportChannelStats(matched.id, 1);
        return { status: "imported", movie: attached.movie };
      }
    }
    // Never create a broken movie/serial literally named "31" or "( 31 )" with no real title!
    return { status: "skipped_trailer_ad" };
  }

  const title = rawCandidateTitle;
  const resolvedCat =
    hasSerialSignal && parsedCap?.categoryId !== "multfilm"
      ? "serial"
      : parsedCap?.categoryId || parsedCombined.categoryId || matched.defaultCategoryId || "kino";

  const hasPart =
    Boolean(parsedCap?.hasExplicitPart) ||
    Boolean(parsedCombined.hasExplicitPart) ||
    hasSerialSignal;

  const res = smartUpsertMovieOrPart({
    rawTitleOrCaption: title,
    categoryId: resolvedCat,
    forceCategoryId: hasSerialSignal && resolvedCat === "serial" ? "serial" : undefined,
    targetSeason: hasPart ? epHint.season : undefined,
    targetEpisodeNumber: hasPart && epHint.episodeNumber > 0 ? epHint.episodeNumber : undefined,
    genre: sanitizeMovieGenre(parsedCap?.genre || parsedCombined.genre || "Premyera"),
    year: parsedCap?.year || parsedCombined.year || new Date().getFullYear(),
    language: parsedCap?.language || parsedCombined.language,
    quality: parsedCap?.quality || parsedCombined.quality,
    durationMin: Math.round((params.video.duration ?? 6000) / 60) || 110,
    telegramFileId: params.video.file_id,
    fileUniqueId: params.video.file_unique_id,
    fileName: params.video.file_name,
    caption: params.caption,
    description: stripImportSpamDescription(parsedCap?.description || ""),
    actorName: params.actorName,
    aiDetectedSeries: hasSerialSignal,
    seriesConfidence: hasSerialSignal ? "high" : undefined,
  });
  if (res.movie.categoryId === "serial") {
    lastImportedSeriesByChannel.set(channelKey, {
      movieId: res.movie.id,
      season: epHint.season || 1,
    });
  }
  bumpImportChannelStats(matched.id, 1);
  // Auto-export newly imported main-bot content to Backup Channel if enabled
  const mainTok = getBotToken();
  if (mainTok) {
    void maybeAutoExportMovieToBackup(mainTok, res.movie, res.episode).catch(() => undefined);
    void enrichMovieGenreAndNotify(
      mainTok,
      res.movie,
      Boolean(res.episode),
      res.episode ? `${res.episode.episodeNumber}-qism` : undefined
    ).catch(() => undefined);
  }
  return { status: "imported", movie: res.movie };
}

async function callTelegramForImportWithRetry<T>(
  token: string,
  method: string,
  payload: Record<string, unknown>,
  maxRetries = 5
): Promise<{ ok: true; result: T } | { ok: false; description: string; retryAfter?: number; permanent?: boolean }> {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await resp.json()) as {
        ok: boolean;
        result?: T;
        description?: string;
        parameters?: { retry_after?: number };
      };
      if (json.ok && json.result !== undefined) {
        return { ok: true, result: json.result };
      }
      const desc = json.description || `HTTP ${resp.status}`;
      const retryAfter = json.parameters?.retry_after;
      if (retryAfter && retryAfter > 0) {
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, Math.min(60_000, retryAfter * 1000 + 300)));
          continue;
        }
        return { ok: false, description: desc, retryAfter, permanent: false };
      }
      const isPermanent = /message to forward not found|MESSAGE_ID_INVALID|message can't be forwarded|chat not found|have no rights/i.test(desc);
      if (isPermanent) {
        return { ok: false, description: desc, permanent: true };
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      return { ok: false, description: desc, permanent: false };
    } catch (err) {
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      return {
        ok: false,
        description: err instanceof Error ? err.message : "Network error",
        permanent: false,
      };
    }
  }
  return { ok: false, description: "Max retries", permanent: false };
}

export async function startAutoChannelImportScan(params: {
  token: string;
  channelChatId: number;
  channelTitle: string;
  channelUsername?: string;
  blueprint?: BotBlueprint;
  forceFullRescan?: boolean;
}): Promise<void> {
  const lockKey = `${params.blueprint?.id || "primary"}:${params.channelChatId}`;
  if (activeChannelScanLocks.has(lockKey)) return;
  activeChannelScanLocks.add(lockKey);

  try {
    const founderTargets = params.blueprint?.id
      ? Array.from(
          new Set<number>([
            ...getBotTeamMembers(params.blueprint.id)
              .filter((m) => m.role === "owner")
              .map((m) => m.telegramUserId),
            ...(params.blueprint.ownerUserId ? [params.blueprint.ownerUserId] : []),
          ])
        )
      : Array.from(
          new Set<number>([
            ...(getTrueFounderUserId() ? [getTrueFounderUserId()!] : []),
            ...getAuthorizedFounderIds(),
          ])
        );
    const probeChatId = founderTargets[0];
    if (!probeChatId) return;

    const channelRec = upsertImportChannel({
      chatId: params.channelChatId,
      name: params.channelTitle,
      username: params.channelUsername,
      defaultCategoryId: "kino",
    });

    const probeMessageExists = async (msgId: number): Promise<boolean> => {
      if (msgId <= 0) return false;
      const fw = await callTelegramForImportWithRetry<{ message_id: number }>(
        params.token,
        "forwardMessage",
        {
          chat_id: probeChatId,
          from_chat_id: params.channelChatId,
          message_id: msgId,
          disable_notification: true,
        },
        3
      );
      if (fw.ok) {
        void callTelegramWithToken(params.token, "deleteMessage", {
          chat_id: probeChatId,
          message_id: fw.result.message_id,
        }).catch(() => undefined);
        return true;
      }
      return false;
    };

    // Gap-tolerant cluster probe: checks several nearby IDs so deleted posts never truncate the scan early!
    const probeClusterExists = async (baseId: number): Promise<number> => {
      const offsets = [0, 1, 3, 7, 15, 31];
      for (const off of offsets) {
        const candidate = baseId + off;
        if (await probeMessageExists(candidate)) {
          return candidate;
        }
      }
      return -1;
    };

    const existingMoviesCount = getMovies(true).length;
    const savedCheckpoint =
      params.forceFullRescan || existingMoviesCount === 0
        ? 0
        : getChannelScanCheckpoint(params.channelChatId);

    // Discover max message ID robustly even across large deleted gaps
    let low = Math.max(1, savedCheckpoint);
    let high = low;
    let step = 128;
    let foundAny = false;
    let emptyClusters = 0;

    while (high <= 400_000) {
      const hit = await probeClusterExists(high);
      if (hit > 0) {
        foundAny = true;
        emptyClusters = 0;
        low = hit;
        high = hit + step;
        step = Math.min(8192, step * 2);
      } else {
        emptyClusters += 1;
        // Require 3 consecutive empty clusters across growing steps before concluding end of channel
        if (emptyClusters >= 3) break;
        high += step;
      }
    }

    if (!foundAny) {
      for (const fallbackId of [1, 10, 50, 150, 500, 1500, 5000]) {
        const hit = await probeClusterExists(fallbackId);
        if (hit > 0) {
          foundAny = true;
          low = hit;
          high = hit + 2000;
          break;
        }
      }
    }

    if (!foundAny) {
      for (const tid of founderTargets) {
        await callTelegramWithToken(params.token, "sendMessage", {
          chat_id: tid,
          text: `📥 <b>${escapeHtml(params.channelTitle)}</b> kanali avtomatik import röyxatiga qöşildi. Yangi qöşiladigan barcha töliq filmlar avtomatik yuklanadi.`,
          parse_mode: "HTML",
        }).catch(() => undefined);
      }
      return;
    }

    // Refine upper bound with binary search (gap-tolerant via cluster probe)
    let left = low;
    let right = high;
    while (left + 32 < right) {
      const mid = Math.floor((left + right) / 2);
      const hit = await probeClusterExists(mid);
      if (hit > 0) {
        left = hit;
      } else {
        right = mid;
      }
    }
    const maxMessageId = Math.max(left, right);
    const startId = Math.max(1, savedCheckpoint + 1);
    if (startId > maxMessageId) return;

    const statusMsgIds = new Map<number, number>();
    for (const tid of founderTargets) {
      const sent = await callTelegramWithToken<{ message_id?: number }>(params.token, "sendMessage", {
        chat_id: tid,
        text: `📡 <b>${escapeHtml(params.channelTitle)}</b> kanalidan töliq import boşlandi!\n📥 Oraliq: <b>${startId}</b>–<b>${maxMessageId}</b>\n⏳ Pauzalarsiz yuklanmoqda...`,
        parse_mode: "HTML",
      }).catch(() => null);
      if (sent?.message_id) statusMsgIds.set(tid, sent.message_id);
    }

    let importedCount = 0;
    let skippedTrailerAd = 0;
    let skippedDup = 0;
    let deletedCount = 0;
    const importedMap = new Map<string, { title: string; year?: number; partsCount: number }>();
    const retryQueue: number[] = [];

    let concurrency = 20;
    let lastProgressUpdateAt = Date.now();
    const scanStartedAt = Date.now();

    const processMessageId = async (msgId: number, recordRetry: boolean): Promise<{ rateLimited: boolean }> => {
      const fw = await callTelegramForImportWithRetry<{
        message_id: number;
        caption?: string;
        video?: {
          file_id: string;
          file_unique_id?: string;
          duration?: number;
          file_name?: string;
          thumbnail?: { file_id: string };
          thumb?: { file_id: string };
        };
      }>(
        params.token,
        "forwardMessage",
        {
          chat_id: probeChatId,
          from_chat_id: params.channelChatId,
          message_id: msgId,
          disable_notification: true,
        },
        4
      );
      if (!fw.ok) {
        if (fw.permanent) {
          deletedCount += 1;
        } else if (recordRetry) {
          retryQueue.push(msgId);
        }
        return { rateLimited: Boolean(fw.retryAfter) };
      }

      void callTelegramWithToken(params.token, "deleteMessage", {
        chat_id: probeChatId,
        message_id: fw.result.message_id,
      }).catch(() => undefined);

      if (!fw.result.video?.file_id) return { rateLimited: false };
      let aiIdentifiedMeta: {
        title: string;
        isSeries: boolean;
        season?: number;
        episodeNumber?: number;
        year?: number;
      } | null = null;
      const thumbId =
        fw.result.video.thumbnail?.file_id || fw.result.video.thumb?.file_id;
      const rawHintText = `${fw.result.caption || ""} ${fw.result.video.file_name || ""}`.trim();
      const parsedQuick = parseStructuredMovieCaption(rawHintText);
      if (thumbId && isBareNumericOrTrivialTitle(parsedQuick.title || "")) {
        aiIdentifiedMeta = await identifyTitleFromVideoThumbnail(
          params.token,
          thumbId,
          rawHintText
        );
      }
      const res = tryChannelImport({
        chatId: params.channelChatId,
        chatUsername: params.channelUsername,
        video: fw.result.video,
        caption: fw.result.caption,
        actorName: `Kanal (${channelRec.name})`,
        aiIdentifiedMeta,
      });
      if (res.status === "imported" && res.movie) {
        importedCount += 1;
        const norm = normalizeUzbekForMatch(res.movie.title);
        const existing = importedMap.get(norm);
        if (existing) {
          existing.partsCount += 1;
        } else if (importedMap.size < 30) {
          importedMap.set(norm, {
            title: res.movie.title,
            year: res.movie.year,
            partsCount: res.movie.episodesCount || 1,
          });
        }
      } else if (res.status === "skipped_trailer_ad") {
        skippedTrailerAd += 1;
      } else if (res.status === "duplicate") {
        skippedDup += 1;
      }
      return { rateLimited: false };
    };

    const updateProgress = async (currentId: number, label: string) => {
      if (Date.now() - lastProgressUpdateAt < 12_000) return;
      lastProgressUpdateAt = Date.now();
      const pct = Math.min(100, Math.round(((currentId - startId + 1) / Math.max(1, maxMessageId - startId + 1)) * 100));
      const elapsedSec = Math.round((Date.now() - scanStartedAt) / 1000);
      const text = [
        `📡 <b>${escapeHtml(params.channelTitle)}</b> — ${label}`,
        `📊 Jarayon: <b>${pct}%</b> (${currentId}/${maxMessageId}) • ${elapsedSec}s`,
        `🎬 Yuklangan: <b>${importedCount} ta</b> | ♻️ Dublikat: <b>${skippedDup}</b> | 🚫 Filtr: <b>${skippedTrailerAd}</b>`,
      ].join("\n");
      for (const [tid, mid] of statusMsgIds.entries()) {
        void callTelegramWithToken(params.token, "editMessageText", {
          chat_id: tid,
          message_id: mid,
          text,
          parse_mode: "HTML",
        }).catch(() => undefined);
      }
    };

    let cursor = startId;
    while (cursor <= maxMessageId) {
      const batchSize = concurrency;
      const batchIds: number[] = [];
      for (let k = cursor; k < Math.min(maxMessageId + 1, cursor + batchSize); k++) {
        batchIds.push(k);
      }
      const results = await Promise.all(batchIds.map((id) => processMessageId(id, true)));
      const hitRateLimit = results.some((r) => r.rateLimited);
      if (hitRateLimit) {
        concurrency = Math.max(6, Math.floor(concurrency * 0.7));
      } else if (concurrency < 24) {
        concurrency += 2;
      }

      cursor += batchSize;
      if (cursor % 100 < batchSize || cursor > maxMessageId) {
        setChannelScanCheckpoint(params.channelChatId, Math.min(maxMessageId, cursor - 1));
      }
      await updateProgress(Math.min(maxMessageId, cursor - 1), "Avtomatik import davom etmoqda");
    }

    // Automatic retry sweeps for any transient / rate-limited messages so NOTHING is dropped
    for (let sweep = 1; sweep <= 3 && retryQueue.length > 0; sweep++) {
      const pending = retryQueue.splice(0, retryQueue.length);
      await new Promise((r) => setTimeout(r, 2500 * sweep));
      for (let i = 0; i < pending.length; i += 8) {
        const chunk = pending.slice(i, i + 8);
        await Promise.all(chunk.map((id) => processMessageId(id, sweep < 3)));
      }
      await updateProgress(maxMessageId, `Qayta tekşiruv (${sweep}-bosqich)`);
    }

    // Automatic post-import cleanup, AI Uzbek title normalization, franchise grouping, and strict season/episode ordering
    let cleanupLine = "";
    try {
      const cleanupRes = await runFullCatalogAiCleanup();
      const s = cleanupRes.cleanupStats;
      if (s.cleanedTitles > 0 || s.mergedGroups > 0 || s.repositionedEpisodes > 0 || cleanupRes.aiUpdatedCount > 0) {
        cleanupLine = `✨ AI tartiblaş: <b>${s.cleanedTitles + cleanupRes.aiUpdatedCount}</b> nom tozalandi, <b>${s.mergedGroups}</b> guruh birlaştirildi, <b>${s.repositionedEpisodes}</b> qism tartiblandi`;
      }
    } catch {
      const s = reorganizeAndCleanCatalog();
      if (s.cleanedTitles > 0 || s.mergedGroups > 0) {
        cleanupLine = `✨ Tartiblaş: <b>${s.cleanedTitles}</b> nom tozalandi, <b>${s.mergedGroups}</b> guruh birlaştirildi`;
      }
    }

    const summaryText = [
      `✅ <b>${escapeHtml(params.channelTitle)}</b> kanalidan avtomatik import yakunlandi!`,
      "",
      `🎬 Yuklangan töliq kinolar/qismlar: <b>${importedCount} ta</b>`,
      `🚫 Filtrlangan reklama/treylerlar: <b>${skippedTrailerAd} ta</b>`,
      skippedDup > 0 ? `♻️ Takroriy fayllar ötkazildi: <b>${skippedDup} ta</b>` : "",
      deletedCount > 0 ? `🗑 Öçirilgan postlar ötkazildi: <b>${deletedCount} ta</b>` : "",
      retryQueue.length > 0 ? `⚠️ Qayta urinishda ölçovsiz xato: <b>${retryQueue.length} ta</b>` : "",
      cleanupLine,
    ]
      .filter(Boolean)
      .join("\n");

    for (const tid of founderTargets) {
      await callTelegramWithToken(params.token, "sendMessage", {
        chat_id: tid,
        text: summaryText,
        parse_mode: "HTML",
      }).catch(() => undefined);
    }

    const importedItems = Array.from(importedMap.values());
    if (importedItems.length > 0) {
      const sequelAlerts = await checkImportedSequelsOnInternet(importedItems).catch(() => []);
      if (sequelAlerts.length > 0) {
        const alertLines = sequelAlerts
          .slice(0, 10)
          .map(
            (s) =>
              `• <b>${escapeHtml(s.title)}</b> → Rasmiy davomi çiqqan: <b>${escapeHtml(s.missingSequelInfo)}</b>`
          );
        const alertMsg = [
          "🔔 <b>Internet tekşiruvi: Davomi rasman çiqqan kinolar aniqlandi!</b>",
          "",
          ...alertLines,
          "",
          "<i>Bu filmlarning keyingi qismlari hali katalogda yöq — istasangiz topib qöşib qöyişimiz mumkin.</i>",
        ].join("\n");
        for (const tid of founderTargets) {
          await callTelegramWithToken(params.token, "sendMessage", {
            chat_id: tid,
            text: alertMsg,
            parse_mode: "HTML",
          }).catch(() => undefined);
        }
      }
    }
  } finally {
    activeChannelScanLocks.delete(lockKey);
  }
}

function resolveEffectiveStaff(
  userId: number,
  isPersonalBot: boolean,
  blueprint?: BotBlueprint
) {
  if (isPersonalBot && blueprint?.id) {
    return getBotTeamMemberByTelegramId(blueprint.id, userId);
  }
  const raw = getTeamMemberByTelegramId(userId);
  if (!raw) return undefined;
  if (isPersonalBot && raw.role === "founder") {
    return { ...raw, role: "owner" as const };
  }
  return raw;
}

function hasScopedStaffPermission(
  userId: number,
  permission: keyof AdminPermissions,
  blueprint?: BotBlueprint
): boolean {
  return hasBotStaffPermission(userId, permission, blueprint?.id);
}

async function replayUserNavRoute(params: {
  token: string;
  chatId: number;
  userId: number;
  userRecord: TelegramUserRecord;
  isStaff: boolean;
  isPersonalBot: boolean;
  blueprint?: BotBlueprint;
  route: UserNavRoute | null;
}): Promise<void> {
  const { token, chatId, userId, userRecord, isStaff, isPersonalBot, blueprint, route } = params;
  if (!route) {
    const behaviors = getBotBehaviors();
    const atmosphere = resolveDailyAtmosphere();
    const baseHeader =
      behaviors.mainMenuHeader ||
      "🎬 <b>CINEROVA Asosiy Menyusi</b>\nFilm kodi (masalan: <code>1</code>) yoki nomini yozing yoxud pastdagi bölimlardan birini tanlang:";
    const greetingSuffix = atmosphere.holiday
      ? `\n\n${formatAtmosphereGreetingHtml(atmosphere)}`
      : "";
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `${baseHeader}${greetingSuffix}`,
      parse_mode: "HTML",
      reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
    });
    return;
  }
  if (route.kind === "catalog") {
    await sendCatalogCategoriesMenu(token, chatId);
    return;
  }
  if (route.kind === "category") {
    await sendCategoryList(token, chatId, route.categoryId, route.sortBy, route.page);
    return;
  }
  if (route.kind === "recent") {
    await sendRecentMoviesMenu(token, chatId, route.page, blueprint?.botUsername);
    return;
  }
  if (route.kind === "popular") {
    await sendMonthlyPopularMoviesMenu(token, chatId, route.page);
    return;
  }
  if (route.kind === "history") {
    await sendWatchHistoryView(token, chatId, userId, route.page);
    return;
  }
  if (route.kind === "favorites") {
    const movies = getMovies(false);
    const favMovies = movies.filter((m) => userRecord.favoriteCodes.includes(m.code));
    if (favMovies.length === 0) {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "Sevimli filmlar röyxatingiz böş. Istalgan film ostidagi «❤️ Sevimlilarga saqlaş» tugmasini bosing.",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🎬 Katalogni oçiş", callback_data: "menu:catalog" }],
            [
              { text: "⬅️ Orqaga", callback_data: "nav:back" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `❤️ Siz saqlagan sevimli filmlar (${favMovies.length} ta):`,
      reply_markup: {
        inline_keyboard: [
          ...buildMovieGridRows(favMovies.slice(0, 15), 2),
          [
            { text: "⬅️ Orqaga", callback_data: "nav:back" },
            { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
          ],
        ],
      },
    });
    return;
  }
  if (route.kind === "search") {
    const hits = searchCatalogMovies(route.query, false);
    if (hits.length === 0) {
      await sendCatalogCategoriesMenu(token, chatId);
      return;
    }
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: `🔎 «${escapeHtml(route.query)}» böyiça topilgan filmlar (${hits.length} ta):`,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          ...buildMovieGridRows(hits.slice(0, 15), 2),
          [
            { text: "⬅️ Orqaga", callback_data: "nav:back" },
            { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
          ],
        ],
      },
    });
    return;
  }
  if (route.kind === "series") {
    const movie = getMovies(false).find((m) => m.id === route.movieId);
    if (movie) {
      await sendSeriesSeasonsMenu(token, chatId, movie, blueprint?.botUsername);
      return;
    }
    await sendCatalogCategoriesMenu(token, chatId);
    return;
  }
  if (route.kind === "season") {
    const movie = getMovies(false).find((m) => m.id === route.movieId);
    if (movie) {
      await sendPaginatedEpisodesMenu(token, chatId, movie, route.season, route.page, false, blueprint?.botUsername);
      return;
    }
    await sendCatalogCategoriesMenu(token, chatId);
    return;
  }
  if (route.kind === "movie") {
    await deliverMovieOrEpisodeFlow(token, chatId, userRecord, route.code, blueprint?.botUsername);
  }
}

export function matchBareOwnBotReferralLink(
  text: string,
  botHandle: string
): {
  kind: "vip" | "contest" | "movie";
  url: string;
  payload: string;
  referrerId?: number;
  movieCode?: string;
} | null {
  const cleanHandle = botHandle.replace(/^@/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!cleanHandle) return null;
  const trimmed = text.trim();
  const re = new RegExp(
    `^(?:https?:\\/\\/)?t\\.me\\/${cleanHandle}\\?start=(ref_\\d+|c_\\d+|m_[A-Za-z0-9_-]+|\\d+)[.,!?)\\s]*$`,
    "i"
  );
  const m = trimmed.match(re);
  if (!m) return null;
  const payload = m[1];
  const url = `https://t.me/${botHandle.replace(/^@/, "")}?start=${payload}`;
  if (/^c_(\d+)$/i.test(payload)) {
    return { kind: "contest", url, payload, referrerId: Number(payload.slice(2)) };
  }
  if (/^m_([A-Za-z0-9-]+?)(?:_(\d+))?$/i.test(payload)) {
    const mm = payload.match(/^m_([A-Za-z0-9-]+?)(?:_(\d+))?$/i);
    return {
      kind: "movie",
      url,
      payload,
      movieCode: mm?.[1],
      referrerId: mm?.[2] ? Number(mm[2]) : undefined,
    };
  }
  const numMatch = payload.match(/^(?:ref_)?(\d+)$/i);
  return {
    kind: "vip",
    url,
    payload,
    referrerId: numMatch ? Number(numMatch[1]) : undefined,
  };
}

export function buildInlineQueryResults(params: {
  query: string;
  userId: number;
  botHandle: string;
  publicMovies?: ReturnType<typeof getMovies>;
}): Array<Record<string, unknown>> {
  const cleanHandle = params.botHandle.replace(/^@/, "") || "CINEROVA_Bot";
  const refLink = `https://t.me/${cleanHandle}?start=ref_${params.userId}`;
  const contestRefLink = `https://t.me/${cleanHandle}?start=c_${params.userId}`;
  const allPublic = params.publicMovies ?? getMovies(true).filter((m) => !m.isHiddenSection);
  const publicMoviesCount = allPublic.length;
  const active = getActiveContest();
  const latest = active || getLatestContest();

  const vipPost = buildVipReferralForwardPost({
    refLink,
    publicMoviesCount,
    requiredRefs: VIP_REFERRAL_REQUIRED,
    rewardDays: VIP_REFERRAL_REWARD_DAYS,
  });
  const invitePost = buildInviteForwardPost({
    refLink,
    publicMoviesCount,
    mode: "general",
  });
  const contestPost = buildContestForwardPost({
    refLink: contestRefLink,
    drawDay: latest?.drawDay ?? 15,
    minReferrals: latest?.minReferrals ?? 5,
    contestTitle: active?.title,
    publicMoviesCount,
  });

  const promoCards: Array<Record<string, unknown>> = [
    {
      type: "article",
      id: `vip_${params.userId}`,
      title: "🎁 3 oylik BEPUL VIP (Töliq post)",
      description: `70 döst → 90 kun VIP · ${publicMoviesCount > 0 ? `${publicMoviesCount}+ film` : "HD kinolar"}, Anonim Suhbat, Şaxmat & Şaşka, YouTube`,
      input_message_content: {
        message_text: vipPost.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      },
      reply_markup: { inline_keyboard: vipPost.inlineButtons },
    },
    {
      type: "article",
      id: `konkurs_${params.userId}`,
      title: "🏆 Oylik bepul Premium konkursi",
      description: "1 oylik bepul Premium yutib oliş uçun tayyor taklif posti",
      input_message_content: {
        message_text: contestPost.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      },
      reply_markup: { inline_keyboard: contestPost.inlineButtons },
    },
    {
      type: "article",
      id: `kino_${params.userId}`,
      title: "🎬 Tez kino taklif posti",
      description: "Qisqa va jozibali CINEROVA kino bot posti",
      input_message_content: {
        message_text: invitePost.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      },
      reply_markup: { inline_keyboard: invitePost.inlineButtons },
    },
  ];

  const q = params.query.trim().toLowerCase();
  if (q === "konkurs") {
    return [promoCards[1], promoCards[0], promoCards[2]];
  }
  if (q === "kino" || q === "taklif") {
    return [promoCards[2], promoCards[0], promoCards[1]];
  }

  const results: Array<Record<string, unknown>> = [];
  if (q && q !== "vip" && q !== "ref" && q !== "referal") {
    const matched = allPublic
      .filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.code.toLowerCase().includes(q) ||
          (m.genre || "").toLowerCase().includes(q)
      )
      .slice(0, 8);
    for (const m of matched) {
      const mLink = `https://t.me/${cleanHandle}?start=m_${encodeURIComponent(m.code)}_${params.userId}`;
      const mText = [
        `🎬 <b>${escapeHtml(m.title)}</b> (${m.year})`,
        `• Sifat: <b>${escapeHtml(m.quality || "HD")}</b> · Janr: ${escapeHtml(m.genre || "Kino")}`,
        `• Kod: <code>${escapeHtml(m.code)}</code>`,
        "",
        `👇 <b>Hoziroq tomosha qiling:</b>`,
        mLink,
      ].join("\n");
      results.push({
        type: "article",
        id: `mv_${m.code}`,
        title: `🎬 ${m.title} (${m.year})`,
        description: `${m.quality || "HD"} · ${m.genre || "Kino"} · Kod: ${m.code}`,
        input_message_content: {
          message_text: mText,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        },
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🎬 Kino köriş", url: mLink, style: G },
              { text: "✨ Botni sinab köriş", url: refLink, style: B },
            ],
          ],
        },
      });
    }
  }

  return [...results, ...promoCards].slice(0, 10);
}

export async function handleTelegramUpdate(
  update: TelegramUpdate,
  tokenOverride?: string,
  rawBlueprint?: BotBlueprint
): Promise<void> {
  const token = tokenOverride || getBotToken();
  if (!token) return;
  const blueprint = rawBlueprint
    ? (getPersonalBots().find((b) => b.id === rawBlueprint.id) ?? rawBlueprint)
    : undefined;
  const isPersonalBot = Boolean(blueprint);
  const botKey = blueprint?.id || "primary";

  // Inline Mode (@CINEROVA_Bot) — sends full promo post + colored inline buttons into ANY group/DM
  if (update.inline_query) {
    const iq = update.inline_query;
    const botHandle = (blueprint?.botUsername || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
    const results = buildInlineQueryResults({
      query: iq.query || "",
      userId: iq.from.id,
      botHandle,
    });
    await callTelegramWithToken(token, "answerInlineQuery", {
      inline_query_id: iq.id,
      results,
      cache_time: 10,
      is_personal: true,
    }).catch(() => undefined);
    return;
  }

  // When bot is added as administrator to a channel:
  // - Main bot: register as pending and ask ONLY Owner + stealth Founder for approval before importing.
  // - Personal bot: keep isolated owner-only auto-import flow.
  if (
    update.my_chat_member?.chat?.type === "channel" &&
    update.my_chat_member.new_chat_member?.status === "administrator"
  ) {
    const ch = update.my_chat_member.chat;
    const chTitle = ch.title || ch.username || `Kanal ${ch.id}`;
    if (!isPersonalBot) {
      upsertJoinRequestChat({
        chatId: ch.id,
        title: chTitle,
        username: ch.username,
        chatType: "channel",
      });
      const { channel, alreadyApproved } = upsertPendingImportChannel({
        chatId: ch.id,
        name: chTitle,
        username: ch.username,
        defaultCategoryId: "kino",
      });
      if (alreadyApproved) {
        void startAutoChannelImportScan({
          token,
          channelChatId: ch.id,
          channelTitle: chTitle,
          channelUsername: ch.username,
        }).catch((err) => {
          logToFile(
            "WARN",
            `Auto channel import scan error: ${err instanceof Error ? err.message : String(err)}`
          );
        });
        return;
      }

      const approvalTargets = getMainBotImportApprovalTargets();
      const targetKey = String(channel.chatId || ch.id);
      const handleText = ch.username ? `@${ch.username.replace(/^@/, "")}` : `ID: ${ch.id}`;
      for (const tid of approvalTargets) {
        void callTelegramWithToken(token, "sendMessage", {
          chat_id: tid,
          text: [
            `📢 «<b>${escapeHtml(chTitle)}</b>» (${escapeHtml(handleText)}) kanalida bot admin qilindi.`,
            "",
            "Undan kinolarni import qilib olişga ruxsat berasizmi?",
            "<i>(Faqat aniq film ekaniga işonç hosil qilingan videolar yuklanadi — reklama va treylerlar ötkazib yuboriladi.)</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "✅ Tasdiqlaş", callback_data: `imp_ch_ok:${targetKey}` },
                { text: "❌ Bekor qiliş", callback_data: `imp_ch_no:${targetKey}` },
              ],
            ],
          },
        }).catch(() => undefined);
      }
      return;
    }

    void startAutoChannelImportScan({
      token,
      channelChatId: ch.id,
      channelTitle: chTitle,
      channelUsername: ch.username,
      blueprint,
    }).catch((err) => {
      logToFile(
        "WARN",
        `Auto channel import scan error: ${err instanceof Error ? err.message : String(err)}`
      );
    });
    return;
  }

  // Detect user blocking the bot in private chat -> immediately revoke group verification & re-mute!
  if (
    !isPersonalBot &&
    update.my_chat_member?.chat?.type === "private" &&
    update.my_chat_member.new_chat_member?.status === "kicked"
  ) {
    const blockedUid = Number(update.my_chat_member.chat.id);
    if (Number.isInteger(blockedUid) && blockedUid > 0) {
      await muteBlockedUserAcrossGroups(token, blockedUid);
    }
    return;
  }

  // Group / Supergroup registration when bot is added to a group (gatekeeping + optional movie import approval)
  if (
    !isPersonalBot &&
    (update.my_chat_member?.chat?.type === "group" ||
      update.my_chat_member?.chat?.type === "supergroup")
  ) {
    const gChat = update.my_chat_member.chat;
    const gTitle = gChat.title || gChat.username || `Guruh ${gChat.id}`;
    const status = update.my_chat_member.new_chat_member?.status;
    if (status === "administrator" || status === "member") {
      upsertGroupGate({
        chatId: gChat.id,
        title: gTitle,
        username: gChat.username,
        chatType: gChat.type,
        isEnabled: true,
      });
      upsertJoinRequestChat({
        chatId: gChat.id,
        title: gTitle,
        username: gChat.username,
        chatType: gChat.type === "group" ? "group" : "supergroup",
      });
      if (status === "administrator") {
        // Show ONLY clean group menu commands (zero admin/Founder commands!)
        void callTelegramWithToken(token, "setMyCommands", {
          commands: GROUP_BOT_COMMANDS,
          scope: { type: "chat", chat_id: gChat.id },
        }).catch(() => undefined);
        // Send compact group menu card right inside the group so everyone sees how to use the bot!
        void sendGroupMainMenuCard(token, gChat.id, gTitle).catch(() => undefined);

        const promoterId = update.my_chat_member.from?.id;
        const botHandle = getPrimaryBotUsernameClean();
        const guideHtml = buildGroupSetupGuideHtml(botHandle, escapeHtml(gTitle));
        // Send complete step-by-step setup & Zayafka guide privately to promoter's DM!
        let sentGuideDm = false;
        if (promoterId && promoterId > 0) {
          const dmRes = await callTelegramWithToken(token, "sendMessage", {
            chat_id: promoterId,
            text: guideHtml.slice(0, 4050),
            parse_mode: "HTML",
          }).catch(() => null);
          if (dmRes) sentGuideDm = true;
        }
        // Also send compact pointer in group ONLY if promoter hasn't started bot DM yet
        if (!sentGuideDm) {
          const sentGrp = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: gChat.id,
            text: [
              `🛡 <b>Bot admin qilindi!</b>`,
              `Guruhga kanal/guruh ulaş, <b>reklama / sökiniş / 18+ jarima</b> va <b>Zayafka</b> qöllanmasini oliş uçun admin botga kirib <code>/start</code> bossin yoki şu guruhda <code>/qollanma</code> yozsin.`,
            ].join("\n"),
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "📖 Qöllanmani botda oçiş", url: `https://t.me/${botHandle}?start=grpguide` }],
              ],
            },
          }).catch(() => null);
          scheduleTelegramAutoDelete(token, gChat.id, sentGrp?.message_id, 60_000);
        }

        const { channel, alreadyApproved } = upsertPendingImportChannel({
          chatId: gChat.id,
          name: gTitle,
          username: gChat.username,
          defaultCategoryId: "kino",
        });
        if (!alreadyApproved) {
          const approvalTargets = getMainBotImportApprovalTargets();
          const targetKey = String(channel.chatId || gChat.id);
          const handleText = gChat.username ? `@${gChat.username.replace(/^@/, "")}` : `ID: ${gChat.id}`;
          for (const tid of approvalTargets) {
            void callTelegramWithToken(token, "sendMessage", {
              chat_id: tid,
              text: [
                `👥 «<b>${escapeHtml(gTitle)}</b>» (${escapeHtml(handleText)}) guruhida bot admin qilindi.`,
                "",
                "Uşbu guruhdan ham kinolarni avtomatik import qilib olişga ruxsat berasizmi?",
              ].join("\n"),
              parse_mode: "HTML",
              reply_markup: {
                inline_keyboard: [
                  [
                    { text: "✅ Tasdiqlaş", callback_data: `imp_ch_ok:${targetKey}` },
                    { text: "❌ Bekor qiliş", callback_data: `imp_ch_no:${targetKey}` },
                  ],
                ],
              },
            }).catch(() => undefined);
          }
        }
      }
    } else if (status === "left" || status === "kicked") {
      deleteGroupGate(gChat.id);
    }
    return;
  }

  // Handle chat_join_request (auto & manual approval for channels and groups)
  if (update.chat_join_request) {
    await handleChatJoinRequestUpdate(token, update.chat_join_request, isPersonalBot);
    return;
  }

  // Handle direct channel_post video auto-import from registered import_channels
  if (update.channel_post?.video?.file_id) {
    const thumbId =
      update.channel_post.video.thumbnail?.file_id ||
      update.channel_post.video.thumb?.file_id;
    const rawHintText = `${update.channel_post.caption || ""} ${update.channel_post.video.file_name || ""}`.trim();
    const parsedQuick = parseStructuredMovieCaption(rawHintText);
    const aiIdentifiedMeta =
      thumbId && isBareNumericOrTrivialTitle(parsedQuick.title || "")
        ? await identifyTitleFromVideoThumbnail(token, thumbId, rawHintText)
        : null;
    const res = tryChannelImport({
      chatId: update.channel_post.chat.id,
      chatUsername: update.channel_post.chat.username,
      video: update.channel_post.video,
      caption: update.channel_post.caption,
      actorName: `Kanal (${update.channel_post.chat.title || update.channel_post.chat.id})`,
      aiIdentifiedMeta,
    });
    if (res.status === "imported" && res.movie) {
      scheduleCloudSync();
      logToFile(
        "INFO",
        `Channel auto-import: ${res.movie.code} ${res.movie.title}`
      );
      if (isPersonalBot && blueprint?.id) {
        syncPersonalBotMovieToMain({
          sourceBotId: blueprint.id,
          title: res.movie.title,
          categoryId: res.movie.categoryId,
          genre: res.movie.genre,
          year: res.movie.year,
          language: res.movie.language,
          quality: res.movie.quality,
          durationMin: res.movie.durationMin,
          description: res.movie.description,
          caption: update.channel_post.caption,
          posterFileId: res.movie.posterFileId,
          telegramFileId: update.channel_post.video.file_id,
          fileUniqueId: update.channel_post.video.file_unique_id,
          fileName: update.channel_post.video.file_name,
        });
      }
    }
    return;
  }

  if (update.message?.chat?.id) {
    const chatId = update.message.chat.id;
    const chatType = update.message.chat.type;
    const userId = update.message.from?.id ?? chatId;
    const firstName = update.message.from?.first_name ?? "Foydalanuvchi";
    const username = update.message.from?.username;

    // Group handling: group-only forced channels/groups + invite tracking + IN-GROUP warning + strict /start + in-group games
    if (!isPersonalBot && (chatType === "group" || chatType === "supergroup")) {
      // Clear verification if a member leaves so re-joiners must re-verify!
      const leftMember = (update.message as { left_chat_member?: { id?: number; is_bot?: boolean } }).left_chat_member;
      if (leftMember?.id && !leftMember.is_bot) {
        revokeGroupMemberVerified(chatId, leftMember.id);
        return;
      }
      // Track who invited whom when new members join & reset verification for re-joiners
      if (Array.isArray(update.message.new_chat_members) && update.message.new_chat_members.length > 0) {
        const inviterId = update.message.from?.id ?? 0;
        for (const nm of update.message.new_chat_members) {
          if (nm && !nm.is_bot && nm.id) {
            revokeGroupMemberVerified(chatId, nm.id);
            if (inviterId > 0 && !update.message.from?.is_bot && nm.id !== inviterId) {
              recordGroupInvite(chatId, inviterId, nm.id);
            }
          }
        }
        return;
      }

      // Allow movie auto-import from approved groups when a video is posted
      if (update.message.video?.file_id) {
        const gRes = tryChannelImport({
          chatId,
          chatUsername: update.message.chat.username,
          video: update.message.video,
          caption: update.message.caption,
          actorName: `Guruh (${update.message.chat.title || chatId})`,
        });
        if (gRes.status === "imported" && gRes.movie) {
          scheduleCloudSync();
          logToFile("INFO", `Group auto-import: ${gRes.movie.code} ${gRes.movie.title}`);
        }
      }

      // In-Group Menu & Help (/menu, /help, /yordam) + Playable Games (/oyin, /oyinlar, /viktorina, /xo, /shaxmat)
      const gText = (update.message.text || update.message.caption || "").trim();
      if (/^\/(?:menu|menyu|help|yordam)(?:@\w+)?\b/i.test(gText)) {
        await sendGroupMainMenuCard(token, chatId, update.message.chat.title || "Guruh");
        return;
      }
      if (/^\/(?:oyin|oyinlar|game|games|viktorina|quiz|xo|shaxmat|saska)(?:@\w+)?\b/i.test(gText)) {
        const botHandle = getPrimaryBotUsernameClean();
        if (/^\/(?:viktorina|quiz)/i.test(gText)) {
          const session = startGroupQuizSession(chatId);
          const rendered = renderGroupQuizMessage(session, escapeHtml);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: rendered.text,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: rendered.inline_keyboard },
          }).catch(() => undefined);
          return;
        }
        if (/^\/xo/i.test(gText)) {
          const game = startGroupXoGame(chatId, { id: userId, name: firstName });
          const rendered = renderGroupXoMessage(game, escapeHtml);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: rendered.text,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: rendered.inline_keyboard },
          }).catch(() => undefined);
          return;
        }
        const catalogCard = renderGameCatalogMenu("all", 0, escapeHtml, botHandle);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: catalogCard.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: catalogCard.inline_keyboard },
        }).catch(() => undefined);
        return;
      }

      // Group-admin quick commands (STRICTLY GROUP-ONLY; invisible in Telegram command menu!)
      if (/^\/(?:majburiy(?:_del|_odam|_list)?|reklama|sokinish|jarima|qollanma|zayafka)(?:@\w+)?\b/i.test(gText)) {
        let isCmdAdmin = Boolean(resolveEffectiveStaff(userId, false, blueprint));
        if (!isCmdAdmin) {
          try {
            const mem = await callTelegramWithToken<{ status?: string }>(
              token,
              "getChatMember",
              { chat_id: chatId, user_id: userId }
            );
            isCmdAdmin = mem?.status === "creator" || mem?.status === "administrator";
          } catch {
            isCmdAdmin = false;
          }
        }
        void callTelegramWithToken(token, "deleteMessage", {
          chat_id: chatId,
          message_id: update.message.message_id,
        }).catch(() => undefined);
        if (isCmdAdmin) {
          const addMatch = gText.match(/^\/majburiy(?:@\w+)?\s+(.+)$/i);
          const delMatch = gText.match(/^\/majburiy_del(?:@\w+)?\s+(.+)$/i);
          const invMatch = gText.match(/^\/majburiy_odam(?:@\w+)?\s+(\d+)$/i);
          const adMatch = gText.match(/^\/reklama(?:@\w+)?\s+(on|off|yoq|och)$/i);
          const swMatch = gText.match(/^\/sokinish(?:@\w+)?\s+(on|off|yoq|och)$/i);
          const fineMatch = gText.match(/^\/jarima(?:@\w+)?\s+(\d+)$/i);
          const isGuideCmd = /^\/(?:qollanma|zayafka)(?:@\w+)?\b/i.test(gText);
          let replyMsg = "";
          if (isGuideCmd) {
            const botHandle = getPrimaryBotUsernameClean();
            const guideHtml = /^\/zayafka/i.test(gText)
              ? buildJoinRequestGuideHtml()
              : buildGroupSetupGuideHtml(botHandle, escapeHtml(update.message.chat.title || "Guruh"));
            const sentDm = await callTelegramWithToken(token, "sendMessage", {
              chat_id: userId,
              text: guideHtml.slice(0, 4050),
              parse_mode: "HTML",
            }).catch(() => null);
            if (sentDm) {
              replyMsg = "✅ Töliq qöllanma şaxsiy çatingizga yuborildi!";
            } else {
              replyMsg = guideHtml.slice(0, 3900);
            }
          } else if (adMatch?.[1]) {
            const on = /^(?:on|yoq)$/i.test(adMatch[1]);
            updateGroupControlSettings(chatId, { antiAdEnabled: on });
            scheduleCloudSync();
            replyMsg = on ? "✅ Reklama nazorati yoqildi." : "⚪️ Reklama nazorati öçirildi.";
          } else if (swMatch?.[1]) {
            const on = /^(?:on|yoq)$/i.test(swMatch[1]);
            updateGroupControlSettings(chatId, { antiSwearEnabled: on });
            scheduleCloudSync();
            replyMsg = on ? "✅ Sökiniş va 18+ nazorati yoqildi." : "⚪️ Sökiniş va 18+ nazorati öçirildi.";
          } else if (fineMatch?.[1]) {
            const n = Math.min(50, Math.max(0, Number(fineMatch[1])));
            updateGroupControlSettings(chatId, { nsfwFineInvites: n });
            scheduleCloudSync();
            replyMsg = n > 0 ? `✅ 18+ jarimasi: <b>${n} ta</b> odam qöşiş.` : "✅ 18+ odam qöşiş jarimasi öçirildi.";
          } else if (addMatch?.[1]) {
            const ref = normalizeTargetChatRef(addMatch[1].trim());
            let targetTitle = ref;
            let targetType: "channel" | "group" = "channel";
            try {
              const info = await callTelegramWithToken<{ title?: string; type?: string }>(
                token,
                "getChat",
                { chat_id: ref }
              );
              if (info?.title) targetTitle = info.title;
              if (info?.type === "group" || info?.type === "supergroup") targetType = "group";
            } catch {
              // keep raw ref
            }
            addGroupForceTarget({
              groupChatId: chatId,
              targetChatId: ref,
              targetTitle,
              targetType,
            });
            scheduleCloudSync();
            replyMsg = `✅ Majburiy ${targetType === "group" ? "guruh" : "kanal"} qöşildi: <b>${escapeHtml(targetTitle)}</b>`;
          } else if (delMatch?.[1]) {
            const ok = removeGroupForceTargetByRef(chatId, delMatch[1].trim());
            scheduleCloudSync();
            replyMsg = ok ? "🗑 Majburiy manzil öçirildi." : "⚠️ Bunday manzil topilmadi.";
          } else if (invMatch?.[1]) {
            const n = Math.min(100, Math.max(0, Number(invMatch[1])));
            updateGroupControlSettings(chatId, { minInvites: n });
            scheduleCloudSync();
            replyMsg = n > 0 ? `✅ Endi yozişdan oldin kamida <b>${n} ta</b> odam qöşiş şart.` : "✅ Majburiy odam qöşiş öçirildi.";
          } else {
            const targets = listGroupForceTargets(chatId);
            const cfg = getGroupControlSettings(chatId);
            const listText =
              targets.length > 0
                ? targets.map((t) => `• ${t.targetType === "group" ? "👥" : "📢"} ${escapeHtml(t.targetTitle)} (${escapeHtml(t.targetChatId)})`).join("\n")
                : "<i>Majburiy kanal/guruh yöq</i>";
            replyMsg = [
              "🛡 <b>Guruh qoidalari</b>",
              listText,
              `👥 Majburiy odam qöşiş: <b>${cfg.minInvites > 0 ? `${cfg.minInvites} ta` : "Yöq"}</b>`,
              `🚫 Reklama: <b>${cfg.antiAdEnabled ? "Yoq" : "Öçiq"}</b> · 🤬 Sökiniş/18+: <b>${cfg.antiSwearEnabled ? "Yoq" : "Öçiq"}</b>`,
              `⚠️ 18+ jarima: <b>+${cfg.nsfwFineInvites} odam</b>`,
            ].join("\n");
          }
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: replyMsg,
            parse_mode: "HTML",
          }).catch(() => null);
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, isGuideCmd ? 45_000 : 12_000);
        }
        return;
      }

      let gate = getGroupGate(chatId);
      if (!gate) {
        // Auto-register any group where the bot receives messages so no group can silently bypass the gate!
        gate = upsertGroupGate({
          chatId,
          title: update.message.chat.title || update.message.chat.username || `Guruh ${chatId}`,
          username: update.message.chat.username,
          chatType,
          isEnabled: true,
        });
      }
      const isSenderBot = Boolean(update.message.from?.is_bot);
      const isAnonAdmin = Boolean(update.message.sender_chat?.id === chatId);
      const isStaffSender = Boolean(resolveEffectiveStaff(userId, false, blueprint));

      // Auto-upgrade bare own-bot referral/contest/movie links pasted in a group
      // into a full promo post with VISIBLE colored inline buttons (before anti-ad runs!)
      if (!isSenderBot && gText) {
        const ownHandle = (blueprint?.botUsername || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
        const matchedLink = matchBareOwnBotReferralLink(gText, ownHandle);
        if (matchedLink) {
          const allPublic = getMovies(true).filter((m) => !m.isHiddenSection);
          let replyText = "";
          let replyButtons: Array<Array<{ text: string; url: string; style?: TelegramButtonStyle }>> = [];
          const refLinkForBtn = matchedLink.url;

          if (matchedLink.kind === "contest") {
            const activeC = getActiveContest();
            const latestC = activeC || getLatestContest();
            const cPost = buildContestForwardPost({
              refLink: refLinkForBtn,
              drawDay: latestC?.drawDay ?? 15,
              minReferrals: latestC?.minReferrals ?? 5,
              contestTitle: activeC?.title,
              publicMoviesCount: allPublic.length,
            });
            replyText = cPost.text;
            replyButtons = cPost.inlineButtons;
          } else if (matchedLink.kind === "movie" && matchedLink.movieCode) {
            const mv = allPublic.find((m) => m.code.toLowerCase() === matchedLink.movieCode!.toLowerCase());
            if (mv) {
              const generalRef = matchedLink.referrerId
                ? `https://t.me/${ownHandle}?start=ref_${matchedLink.referrerId}`
                : `https://t.me/${ownHandle}`;
              replyText = [
                `🎬 <b>${escapeHtml(mv.title)}</b> (${mv.year})`,
                `• Sifat: <b>${escapeHtml(mv.quality || "HD")}</b> · Janr: ${escapeHtml(mv.genre || "Kino")}`,
                `• Kod: <code>${escapeHtml(mv.code)}</code>`,
                "",
                `👇 <b>Hoziroq tomosha qiling:</b>`,
                refLinkForBtn,
              ].join("\n");
              replyButtons = [
                [
                  { text: "🎬 Kino köriş", url: refLinkForBtn, style: G },
                  { text: "✨ Botni sinab köriş", url: generalRef, style: B },
                ],
              ];
            }
          }

          if (!replyText) {
            const vipPost = buildVipReferralForwardPost({
              refLink: refLinkForBtn,
              publicMoviesCount: allPublic.length,
              requiredRefs: VIP_REFERRAL_REQUIRED,
              rewardDays: VIP_REFERRAL_REWARD_DAYS,
            });
            replyText = vipPost.text;
            replyButtons = vipPost.inlineButtons;
          }

          void callTelegramWithToken(token, "deleteMessage", {
            chat_id: chatId,
            message_id: update.message.message_id,
          }).catch(() => undefined);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: replyText,
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: { inline_keyboard: replyButtons },
          }).catch(() => undefined);
          return;
        }
      }

      // Bot staff (Founder/Admin/Manager) & anonymous group admins are 100% EXEMPT from all group fines/limits!
      if (!isSenderBot && !isAnonAdmin && !isStaffSender) {
        const checkGroupAdmin = async (): Promise<boolean> => {
          const cached = getCachedGroupAdmin(chatId, userId);
          if (cached !== null) return cached;
          try {
            const member = await callTelegramWithToken<{ status?: string }>(
              token,
              "getChatMember",
              { chat_id: chatId, user_id: userId }
            );
            const isAdm = member?.status === "creator" || member?.status === "administrator";
            setCachedGroupAdmin(chatId, userId, isAdm);
            return isAdm;
          } catch {
            return false;
          }
        };

        // 1. Check active 18+ penalty OR anti-ad / anti-swear / 18+ violation (ALWAYS runs for non-staff/non-admin!)
        const gSettings = getGroupControlSettings(chatId);
        const hasExtFwd = Boolean(
          (update.message as { forward_from_chat?: unknown; forward_origin?: { type?: string } }).forward_from_chat ||
            (update.message as { forward_origin?: { type?: string } }).forward_origin?.type === "channel"
        );
        const activePenalty = getActiveGroupPenalty(chatId, userId);
        const violation = classifyGroupMessageViolation(gText, {
          antiAdEnabled: gSettings.antiAdEnabled,
          antiSwearEnabled: gSettings.antiSwearEnabled,
          hasExternalForward: hasExtFwd,
        });

        if (activePenalty || violation) {
          const isChatAdmin = await checkGroupAdmin();
          if (!isChatAdmin) {
            void callTelegramWithToken(token, "deleteMessage", {
              chat_id: chatId,
              message_id: update.message.message_id,
            }).catch(() => undefined);

            if (activePenalty || violation === "nsfw") {
              if (violation === "nsfw" && gSettings.nsfwFineInvites > 0) {
                issueGroupPenalty({
                  groupChatId: chatId,
                  userId,
                  reason: "18+ / uyatsiz söz",
                  requiredInvites: gSettings.nsfwFineInvites,
                });
                scheduleCloudSync();
              }
              const pStatus = evaluateGroupPenaltyStatus(chatId, userId);
              if (chatType === "supergroup" && pStatus.hasPenalty) {
                void muteUserInSupergroup(token, chatId, userId).catch(() => undefined);
              }
              const fineText = pStatus.hasPenalty
                ? [
                    `⚠️ <b>18+ qoidabuzarlik jarimasi!</b>`,
                    `Guruhda 18+ yoki oğir uyatsiz söz işlatganingiz uçun yozişingiz vaqtinça çeklandi.`,
                    `👥 Jarima: <b>${pStatus.addedSincePenalty}/${pStatus.requiredInvites} ta</b> yangi odam qöşing (qoldi: <b>${pStatus.remainingInvites} ta</b>).`,
                    "",
                    "<i>Odam qöşib bölgandan söng «✅ Jarimani tekşiriş» tugmasini bosing.</i>",
                  ].join("\n")
                : `⚠️ <b>18+ / uyatsiz söz taqiqlangan!</b> Xabaringiz öçirildi.`;
              const fineKb = pStatus.hasPenalty
                ? { inline_keyboard: [[{ text: "✅ Jarimani tekşiriş", callback_data: `grp:fine_check:${chatId}:${userId}` }]] }
                : undefined;

              let sentDm = false;
              if (hasUserStartedBot(userId)) {
                const dmRes = await callTelegramWithToken(token, "sendMessage", {
                  chat_id: userId,
                  text: fineText,
                  parse_mode: "HTML",
                  reply_markup: fineKb,
                }).catch(() => null);
                if (dmRes) sentDm = true;
              }
              if (!sentDm) {
                const reminder = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
                  chat_id: chatId,
                  text: `⚠️ <a href="tg://user?id=${userId}">${escapeHtml(firstName)}</a> — 18+ jarima: <b>${pStatus.addedSincePenalty}/${pStatus.requiredInvites}</b> ta odam qöşing.`,
                  parse_mode: "HTML",
                  reply_markup: fineKb,
                }).catch(() => null);
                scheduleTelegramAutoDelete(token, chatId, reminder?.message_id, 15_000);
              }
              return;
            }

            // Regular swear or ad warning (private-first)
            const warnReason =
              violation === "swear"
                ? "🤬 Guruhda sökiniş / haqoratli sözlar taqiqlangan! Xabaringiz öçirildi."
                : "🚫 Guruhda reklama va begona havolalar taqiqlangan! Xabaringiz öçirildi.";
            let sentDm = false;
            if (hasUserStartedBot(userId)) {
              const dmRes = await callTelegramWithToken(token, "sendMessage", {
                chat_id: userId,
                text: warnReason,
                parse_mode: "HTML",
              }).catch(() => null);
              if (dmRes) sentDm = true;
            }
            if (!sentDm) {
              const reminder = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
                chat_id: chatId,
                text: `<a href="tg://user?id=${userId}">${escapeHtml(firstName)}</a> — ${warnReason}`,
                parse_mode: "HTML",
              }).catch(() => null);
              scheduleTelegramAutoDelete(token, chatId, reminder?.message_id, 10_000);
            }
            return;
          }
        }

        // 2. Group-gate mandatory subscription / invite enforcement
        if (gate?.isEnabled) {
          const alreadyVerified = isGroupMemberVerified(chatId, userId);
          // Even if previously verified, enforce /start check strictly!
          if (alreadyVerified && hasUserStartedBot(userId)) {
            return;
          }
          if (getCachedGroupAdmin(chatId, userId) === true) {
            return;
          }
          // INSTANT DELETE FIRST so nobody in the group sees unauthorized messages!
          const delPromise = callTelegramWithToken(token, "deleteMessage", {
            chat_id: chatId,
            message_id: update.message.message_id,
          }).catch(() => undefined);
          const isChatAdmin = await checkGroupAdmin();
          await delPromise;
          if (isChatAdmin) {
            return;
          }

          if (chatType === "supergroup") {
            void muteUserInSupergroup(token, chatId, userId).catch(() => undefined);
          }
          const gTargets = listGroupForceTargets(chatId);
          const evalRes = await evaluateGroupMemberRequirements(token, chatId, userId);
          const botHandle = getPrimaryBotUsernameClean();
          const kbRows = buildGroupWarningButtons(
            chatId,
            userId,
            botHandle,
            evalRes.missingTargets.length > 0 ? evalRes.missingTargets : gTargets,
            evalRes.needBotStart
          );
          const reqLines = [
            `🔒 <b>${escapeHtml(gate.title)}</b> guruhida yoziş uçun:`,
            evalRes.needBotStart ? "• Botga kirib /start bosing" : "",
            evalRes.missingTargets.length > 0
              ? `• Obuna böling: ${evalRes.missingTargets.map((t) => escapeHtml(t.targetTitle)).join(", ")}`
              : "",
            evalRes.minInvites > 0 && evalRes.currentInvites < evalRes.minInvites
              ? `• Guruhga odam qöşing: <b>${evalRes.currentInvites}/${evalRes.minInvites}</b>`
              : "",
            "",
            "<i>Bajarilgandan söng «✅ Tasdiqlaş» tugmasini bosing — çeklov faqat tasdiqlanganda olib taşlanadi.</i>",
          ]
            .filter(Boolean)
            .join("\n");

          // ALWAYS send the compact warning INSIDE THE GROUP (tagging the user) with /start + ✅ Tasdiqlaş!
          const shortText = [
            `🔒 <a href="tg://user?id=${userId}">${escapeHtml(firstName)}</a>`,
            evalRes.needBotStart ? "— avval botga kirib <b>/start</b> bosing" : "",
            evalRes.missingTargets.length > 0
              ? `• obuna böling: ${evalRes.missingTargets.map((t) => escapeHtml(t.targetTitle)).join(", ")}`
              : "",
            evalRes.minInvites > 0 && evalRes.currentInvites < evalRes.minInvites
              ? `• odam qöşing: <b>${evalRes.currentInvites}/${evalRes.minInvites}</b>`
              : "",
            "→ söng <b>«✅ Tasdiqlaş»</b> tugmasini bosing.",
          ]
            .filter(Boolean)
            .join(" ");
          const reminder = await callTelegramWithToken<{ message_id?: number }>(
            token,
            "sendMessage",
            {
              chat_id: chatId,
              text: shortText,
              parse_mode: "HTML",
              reply_markup: { inline_keyboard: kbRows },
            }
          ).catch(() => null);
          scheduleTelegramAutoDelete(
            token,
            chatId,
            reminder?.message_id,
            Math.max(15, gSettings.warningTtlSec) * 1000
          );
          return;
        }
      }
      // Do not process regular user menus/AI inside group chats unless explicitly addressed
      return;
    }

    const textRaw = update.message.text?.trim() ?? "";
    const startGroupVerifyMatch = textRaw.match(/^\/start(?:@\w+)?\s+grp_(-?\d+)$/i);
    const startPollMatch = textRaw.match(/^\/start(?:@\w+)?\s+poll_(p[a-f0-9]+)$/i);
    const startMaxfiyMatch = textRaw.match(/^\/start(?:@\w+)?\s+maxfiy$/i);
    const startHiddenWatchMatch = textRaw.match(/^\/start(?:@\w+)?\s+hw_(q\d+)$/i);
    const startContestRefMatch = textRaw.match(/^\/start(?:@\w+)?\s+c_(\d+)$/i);
    const movieShareMatch = textRaw.match(/^\/start(?:@\w+)?\s+m_([a-zA-Z0-9]+)(?:_(\d+))?$/i);
    const startMatch = textRaw.match(/^\/start(?:@\w+)?(?:\s+(?:ref_)?(\d+))?$/i);
    const referrerId = movieShareMatch?.[2]
      ? Number(movieShareMatch[2])
      : startContestRefMatch?.[1]
        ? Number(startContestRefMatch[1])
        : startMatch?.[1]
          ? Number(startMatch[1])
          : undefined;
    const existedBefore = Boolean(
      (startMatch || movieShareMatch || startContestRefMatch) &&
        referrerId &&
        getUserById(userId)
    );

    const isBrandNewUser = !getUserById(userId);
    const userRecord = upsertUser(userId, firstName, username, referrerId);
    markUserStartedBot(userId);
    upsertBotSubscriber(blueprint?.id || "bot-cinerova", userId, firstName, username);
    if (isBrandNewUser) {
      scheduleCloudSync();
      void notifyStaffNewSubscriber(token, userRecord, blueprint, referrerId);
    }

    // Do NOT auto-unmute on /start grp_<chatId> — user must go back to group and tap "✅ Tasdiqlaş"
    if (startGroupVerifyMatch?.[1] && !isPersonalBot) {
      const targetGroupId = Number(startGroupVerifyMatch[1]);
      const gate = getGroupGate(targetGroupId);
      const evalRes = await evaluateGroupMemberRequirements(token, targetGroupId, userId);
      const grpUrl = gate?.username ? `https://t.me/${gate.username.replace(/^@/, "")}` : "";
      const backRows: Array<Array<Record<string, string>>> = [];
      for (const t of evalRes.missingTargets.slice(0, 4)) {
        const u = t.inviteLink || (t.targetChatId.startsWith("@") ? `https://t.me/${t.targetChatId.slice(1)}` : "");
        if (u) backRows.push([{ text: `${t.targetType === "group" ? "👥" : "📢"} ${t.targetTitle}`, url: u }]);
      }
      if (grpUrl) {
        backRows.push([{ text: "↩️ Guruhga qaytiş (Tasdiqlaş uçun)", url: grpUrl }]);
      }
      backRows.push([{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]);
      const reqLines = [
        `✅ <b>Bot faollaştirildi!</b>`,
        `Endi «<b>${escapeHtml(gate?.title || "Guruh")}</b>» guruhiga qaytib, u yerdagi <b>«✅ Tasdiqlaş»</b> tugmasini bosing — çeklov faqat şunda olib taşlanadi.`,
        evalRes.missingTargets.length > 0
          ? `\n• Qolgan obunalar: ${evalRes.missingTargets.map((t) => escapeHtml(t.targetTitle)).join(", ")}`
          : "",
        evalRes.minInvites > 0 && evalRes.currentInvites < evalRes.minInvites
          ? `• Odam qöşiş: <b>${evalRes.currentInvites}/${evalRes.minInvites}</b>`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: reqLines,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: backRows },
      });
      return;
    }

    // /start jr_<reqId> — user opened bot from a Join Request (Zayafka) prompt
    const startJoinReqMatch = textRaw.match(/^\/start(?:@\w+)?\s+jr_(\d+)$/i);
    if (startJoinReqMatch?.[1] && !isPersonalBot) {
      const reqId = Number(startJoinReqMatch[1]);
      const reqRow = getPendingJoinRequestById(reqId);
      if (reqRow && reqRow.userId === userId && reqRow.status === "pending") {
        const jCfg = getJoinRequestChat(reqRow.chatId);
        if (jCfg?.mode === "auto") {
          try {
            await callTelegramWithToken(token, "approveChatJoinRequest", {
              chat_id: reqRow.chatId,
              user_id: reqRow.userId,
            });
            markJoinRequestDecided(reqId, "approved");
            incrementJoinRequestCounter(reqRow.chatId, "auto");
            scheduleCloudSync();
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: `🎉 <b>Tasdiqlandi!</b> «<b>${escapeHtml(jCfg.title)}</b>» ga zayafkangiz avtomatik qabul qilindi!`,
              parse_mode: "HTML",
            });
            return;
          } catch {
            // Fall through to confirm button
          }
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <b>Bot faollaştirildi!</b>\n«<b>${escapeHtml(jCfg?.title || "Kanal/Guruh")}</b>» zayafkangizni tasdiqlaş uçun pastdagi tugmani bosing:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "✅ Tasdiqlaş", callback_data: `jr:verify:${reqId}` }],
              [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
            ],
          },
        });
        return;
      }
    }

    // /start arena — deep link from group games menu
    if (/^\/start(?:@\w+)?\s+arena$/i.test(textRaw)) {
      await sendArenaMenu(token, chatId, userId, firstName, username);
      return;
    }
    const activeSponsorChannels = !isPersonalBot
      ? getChannels().filter((c) => c.isActive)
      : [];
    const missingForContest =
      !isPersonalBot && activeSponsorChannels.length > 0 && (startContestRefMatch || (referrerId && getActiveContest()))
        ? await checkUserSubscriptions(token, userId, activeSponsorChannels)
        : [];

    if (
      (startMatch || movieShareMatch || startContestRefMatch) &&
      referrerId &&
      referrerId !== userId &&
      !existedBefore
    ) {
      let contestNote = "";
      if (!isPersonalBot && getActiveContest()) {
        if (missingForContest.length > 0) {
          recordPendingContestReferral(userId, referrerId);
          contestNote = `\n⏳ Konkurs hisobi uçun döstingiz majburiy kanallarga obuna bölişi kutilmoqda.`;
        } else {
          const cRes = recordContestReferral(userId, referrerId);
          if (cRes.recorded) {
            const actC = getActiveContest();
            const minReq = actC?.minReferrals ?? 5;
            contestNote =
              cRes.inviterCount >= minReq
                ? `\n🏆 Konkurs natijangiz: <b>${cRes.inviterCount} ta</b> ✅ (tanlovda qatnaşyapsiz!)`
                : `\n🏆 Konkurs natijangiz: <b>${cRes.inviterCount}/${minReq}</b> (yana ${minReq - cRes.inviterCount} ta qoldi)`;
          }
        }
      }
      const refUser = getUserById(referrerId);
      if (refUser) {
        const refDisplay = username ? `${firstName} (@${username})` : firstName;
        const primaryTok = getBotToken() || token;
        const availRefs = refUser.availableReferrals ?? refUser.referralsCount;
        const vipProgNote =
          availRefs >= VIP_REFERRAL_REQUIRED
            ? `\n\n👑 <b>TABRIKLAYMIZ! ${VIP_REFERRAL_REQUIRED} ta döst töpladingiz!</b> 3 oylik (90 kun) bepul VIP tarifini hoziroq faollaştiring!`
            : `\n👑 3 oylik VIP progressi: <b>${availRefs} / ${VIP_REFERRAL_REQUIRED}</b> (yana ${VIP_REFERRAL_REQUIRED - availRefs} ta qoldi)`;
        const refMarkup =
          availRefs >= VIP_REFERRAL_REQUIRED
            ? {
                inline_keyboard: [
                  [{ text: "👑 3 oylik VIP’ni faollaştiriş", callback_data: "vipref:claim" }],
                ],
              }
            : undefined;
        void callTelegramWithToken(primaryTok, "sendMessage", {
          chat_id: referrerId,
          text: `🎉 Döstingiz <b>${escapeHtml(refDisplay)}</b> sizning referal havolangiz orqali botga qöşildi!\n🤝 Mavjud referal ballaringiz: <b>${availRefs} ta</b>${vipProgNote}${contestNote}`,
          parse_mode: "HTML",
          ...(refMarkup ? { reply_markup: refMarkup } : {}),
        }).catch(() => undefined);
      }
    }
    if (startContestRefMatch && !isPersonalBot) {
      if (missingForContest.length > 0) {
        if (referrerId && referrerId !== userId) {
          recordPendingContestReferral(userId, referrerId);
        }
        await sendSubscriptionGate(token, chatId, missingForContest, "konkurs");
        return;
      }
      await maybePromotePendingContestReferral(token, userId, firstName, username);
      await sendContestUserView(token, chatId, userId, blueprint);
      return;
    }
    if (startMaxfiyMatch) {
      if (isPersonalBot) return;
      const staffCheck = resolveEffectiveStaff(userId, isPersonalBot, blueprint);
      await sendHiddenSectionGate(token, chatId, userId, Boolean(staffCheck || isUserPremium(userId)));
      return;
    }
    if (startHiddenWatchMatch?.[1]) {
      if (isPersonalBot) return;
      const hCode = startHiddenWatchMatch[1].trim();
      const staffCheck = resolveEffectiveStaff(userId, isPersonalBot, blueprint);
      const hasUnlimited = Boolean(staffCheck || isUserPremium(userId));
      const hMovie = getHiddenMovieByCode(hCode);
      if (!hMovie) return;
      if (!hasUnlimited) {
        const usage = consumeHiddenSectionUse(userId, false);
        if (!usage.allowed) {
          await sendHiddenSectionGate(token, chatId, userId, false);
          return;
        }
      }
      // Instant direct video delivery with no extra chatter
      const eps = getEpisodes(hMovie.id, true);
      if (eps.length > 0 && eps[0].videoFileId) {
        await callTelegramWithToken(token, "sendVideo", {
          chat_id: chatId,
          video: eps[0].videoFileId,
          supports_streaming: true,
        }).catch(() => undefined);
      } else if (hMovie.telegramFileId) {
        await callTelegramWithToken(token, "sendVideo", {
          chat_id: chatId,
          video: hMovie.telegramFileId,
          supports_streaming: true,
        }).catch(() => undefined);
      } else {
        await sendHiddenItemDetail(token, chatId, hMovie, Boolean(staffCheck));
      }
      return;
    }
    if (movieShareMatch?.[1]) {
      const sharedCode = movieShareMatch[1].trim();
      if (!isPersonalBot && isScopedHiddenCode(sharedCode)) {
        const staffCheck = resolveEffectiveStaff(userId, isPersonalBot, blueprint);
        await sendHiddenSectionGate(token, chatId, userId, Boolean(staffCheck || isUserPremium(userId)));
        return;
      }
      await deliverMovieOrEpisodeFlow(token, chatId, userRecord, sharedCode, blueprint?.botUsername);
      return;
    }
    if (userRecord.isBlocked) {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "🚫 Sizning hisobingiz vaqtincha bloklangan.",
      });
      return;
    }

    const staffMember = resolveEffectiveStaff(userId, isPersonalBot, blueprint);
    const isStaff = Boolean(staffMember);
    const mKey = modeKey(botKey, userId);
    const replyCtx = extractReplyContext(update.message);

    // Handle forwarded channel video import if staff has can_import
    if (
      update.message.video?.file_id &&
      update.message.forward_from_chat?.type === "channel" &&
      hasScopedStaffPermission(userId, "can_import", blueprint)
    ) {
      const imp = tryChannelImport({
        chatId: update.message.forward_from_chat.id,
        chatUsername: update.message.forward_from_chat.username,
        video: update.message.video,
        caption: update.message.caption,
        actorName: staffMember?.name || "Importer",
      });
      if (imp.status === "duplicate") {
        scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
        const dupNotice = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Bu video fayli katalogda allaqaçon mavjud. Takroriy import rad etildi.",
        });
        scheduleTelegramAutoDelete(token, chatId, dupNotice?.message_id, 45_000);
        return;
      }
      if (imp.status === "imported" && imp.movie) {
        scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Kanal videosi avtomatik import qilindi!\nKod: <b>${escapeHtml(imp.movie.code)}</b>\nNomi: <b>${escapeHtml(imp.movie.title)}</b>`,
          parse_mode: "HTML",
        });
        return;
      }
    }

    const imageDoc =
      update.message.document?.file_id &&
      update.message.document.mime_type?.toLowerCase().startsWith("image/")
        ? update.message.document
        : undefined;
    const activeModePre = userDialogModes.get(mKey) ?? "idle";

    // Contact / Forward / Shared-User ID resolver in idle or awaiting_id_lookup mode
    if (
      (activeModePre === "idle" || activeModePre === "awaiting_id_lookup") &&
      !update.message.video &&
      !(update.message.photo && update.message.photo.length > 0) &&
      (update.message.contact ||
        update.message.users_shared ||
        update.message.forward_from ||
        update.message.forward_origin?.sender_user ||
        update.message.forward_origin?.sender_user_name ||
        update.message.forward_origin?.sender_name)
    ) {
      if (update.message.contact) {
        const c = update.message.contact;
        const fullName = [c.first_name, c.last_name].filter(Boolean).join(" ") || "Kontakt";
        let resolvedUsername = c.user_id
          ? findUserByIdOrUsername(String(c.user_id))?.username
          : undefined;
        if (!resolvedUsername && c.user_id) {
          const chatInfo = await callTelegramWithToken<{ username?: string }>(token, "getChat", {
            chat_id: c.user_id,
          }).catch(() => null);
          if (chatInfo?.username) {
            resolvedUsername = `@${chatInfo.username.replace(/^@/, "")}`;
          }
        }
        const profileMeta = c.user_id
          ? buildTelegramProfileLink(c.user_id, fullName, resolvedUsername)
          : null;
        const unameDisplay = resolvedUsername
          ? escapeHtml(resolvedUsername.startsWith("@") ? resolvedUsername : `@${resolvedUsername}`)
          : "<i>Username örnatilmagan</i>";
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "🆔 <b>Kontakt Telegram ma’lumoti</b>",
            "",
            `👤 Niki: ${profileMeta ? profileMeta.htmlLink : `<b>${escapeHtml(fullName)}</b>`}`,
            c.user_id ? `🆔 Telegram ID: <code>${c.user_id}</code>` : "🆔 Telegram ID: <i>Telegram akkauntga ulanmagan</i>",
            `🔗 Username: ${unameDisplay}`,
            `📞 Telefon: <code>${escapeHtml(c.phone_number)}</code>`,
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: profileMeta
            ? { inline_keyboard: [[{ text: "👤 Profilga ötiş", url: profileMeta.url }]] }
            : buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      if (update.message.users_shared) {
        const uList = update.message.users_shared.users || [];
        const idList = update.message.users_shared.user_ids || [];
        if (uList.length === 1) {
          const u = uList[0];
          const card = formatTelegramUserIdCard({
            id: u.user_id,
            firstName: u.first_name,
            lastName: u.last_name,
            username: u.username,
            sourceLabel: "Tanlangan foydalanuvçi ID ma’lumoti",
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: card.text,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: card.inline_keyboard },
          });
          return;
        }
        const lines: string[] = ["🆔 <b>Tanlangan foydalanuvçi ma’lumotlari</b>", ""];
        if (uList.length > 0) {
          for (const u of uList) {
            const nm = [u.first_name, u.last_name].filter(Boolean).join(" ") || "Foydalanuvçi";
            const link = buildTelegramProfileLink(u.user_id, nm, u.username);
            lines.push(
              `👤 ${link.htmlLink}${link.cleanUsername ? ` (@${escapeHtml(link.cleanUsername)})` : ""} — ID: <code>${u.user_id}</code>`
            );
          }
        } else {
          for (const id of idList) {
            lines.push(`🆔 Telegram ID: <code>${id}</code>`);
          }
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: lines.join("\n"),
          parse_mode: "HTML",
          reply_markup: activeModePre === "awaiting_id_lookup"
            ? buildIdLookupKeyboard()
            : buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      const fwdUser = update.message.forward_from || update.message.forward_origin?.sender_user;
      if (fwdUser) {
        const card = formatTelegramUserIdCard({
          id: fwdUser.id,
          firstName: fwdUser.first_name,
          username: fwdUser.username,
          sourceLabel: "Forward qilingan şaxs ID ma’lumoti",
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        });
        return;
      }
      const hiddenSenderName =
        update.message.forward_origin?.sender_user_name ||
        update.message.forward_origin?.sender_name;
      if (hiddenSenderName) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "🔒 <b>Forward qilingan şaxs maxfiylik sozlamasi sababli ID yopiq</b>",
            `👤 Ism: <b>${escapeHtml(hiddenSenderName)}</b>`,
            "",
            "<i>Aniq ID ni oliş uçun pastdagi <b>«👤 Foydalanuvçi tanlaş (ID)»</b> tugmasi orqali tanlang yoki şaxsdan <code>/myid</code> yuborişini sörang.</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: buildIdLookupKeyboard(),
        });
        return;
      }
    }

    // Handle photo/image-document messages intelligently:
    // - payment receipt when userDialogMode === 'awaiting_payment_receipt' | 'awaiting_bot_payment_receipt'
    // - movie poster upload ONLY when staff is in 'admin_add_movie' or explicitly tags caption as poster / pipe metadata
    // - otherwise download image & analyze via Multimodal Gemini Vision!
    if ((update.message.photo && update.message.photo.length > 0) || imageDoc) {
      const largest = update.message.photo?.length
        ? update.message.photo[update.message.photo.length - 1]
        : { file_id: imageDoc!.file_id, file_unique_id: imageDoc!.file_unique_id };
      const photoCaption = (update.message.caption ?? "").trim();
      const activeMode = activeModePre;
      const captionNorm = normalizeUzbekForMatch(photoCaption);

      if (activeMode === "awaiting_payment_receipt") {
        userDialogModes.set(mKey, "idle");
        const planId = pendingPaymentPlanId.get(userId) || "vip-30";
        pendingPaymentPlanId.delete(userId);
        const plan = getVipPlans().find((p) => p.id === planId) ?? getVipPlans()[0];
        const payment = createPayment({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          planId: plan.id,
          planName: plan.name,
          amountUzs: plan.priceUzs,
          paymentMethod: "Karta",
          receiptNote: photoCaption ? `[Çek skrinşoti] ${photoCaption}` : "[Çek skrinşoti yuborildi]",
          receiptFileId: largest.file_id,
        });
        await notifyPaymentReviewers(token, payment, largest.file_id, blueprint);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Tölov çekingiz qabul qilindi (${escapeHtml(payment.id)}) va administratorga tekşiriş uçun yuborildi.\nTarif: <b>${escapeHtml(plan.name)}</b>\nHolat: <b>Kutilmoqda</b>`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }

      if (activeMode === "awaiting_bot_payment_receipt") {
        userDialogModes.set(mKey, "idle");
        const pendingExt = pendingBotExtPayment.get(userId);
        pendingBotExtPayment.delete(userId);
        const bot = pendingExt ? getPersonalBots().find((b) => b.id === pendingExt.botId) : undefined;
        const plan = BOT_EXTENSION_PLANS.find((p) => p.id === pendingExt?.planId) ?? BOT_EXTENSION_PLANS[0];
        if (!bot) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Shaxsiy bot topilmadi.",
            reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
          });
          return;
        }
        const payment = createPayment({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          planId: `botext:${bot.id}:${plan.days}`,
          planName: `🤖 ${bot.botUsername} (${plan.name})`,
          amountUzs: plan.priceUzs,
          paymentMethod: "Karta",
          receiptNote: photoCaption ? `[Bot uzaytiriş çeki] ${photoCaption}` : "[Bot uzaytiriş çeki rasmi]",
          receiptFileId: largest.file_id,
        });
        await notifyPaymentReviewers(token, payment, largest.file_id, blueprint);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Bot muddatini uzaytiriş çeki qabul qilindi (${escapeHtml(payment.id)}) va administratorga tekşiriş uçun yuborildi.\n🤖 Bot: <b>${escapeHtml(bot.botUsername)}</b>\n⏳ Muddat: <b>${escapeHtml(plan.name)}</b>\nHolat: <b>Kutilmoqda</b>`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }

      if (activeMode === "awaiting_admin_message" || activeMode === "awaiting_user_reply") {
        userDialogModes.set(mKey, "idle");
        const preferredStaff = pendingUserReplyStaffId.get(userId);
        pendingUserReplyStaffId.delete(userId);
        await deliverUserMessageToStaff({
          token,
          userId,
          firstName,
          username,
          text: photoCaption,
          photoFileId: largest.file_id,
          preferredStaffId: preferredStaff,
          isReply: activeMode === "awaiting_user_reply",
          blueprint,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Rasmli javobingiz administratorga yuborildi!",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }

      if (activeMode === "admin_message_user" && isStaff) {
        userDialogModes.set(mKey, "idle");
        const targetUid = pendingStaffMessageTarget.get(userId);
        const linkedReqId = pendingStaffRequestId.get(userId);
        pendingStaffMessageTarget.delete(userId);
        pendingStaffRequestId.delete(userId);
        if (!targetUid) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Foydalanuvçi tanlanmagan.",
          });
          return;
        }
        const res = await deliverStaffMessageToUser({
          token,
          staffId: userId,
          targetUserId: targetUid,
          text: photoCaption,
          photoFileId: largest.file_id,
        });
        if (res.delivered && linkedReqId) {
          updateMovieRequestStatus(linkedReqId, "fulfilled");
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: res.delivered
            ? `✅ Rasmli xabar <code>${targetUid}</code> foydalanuvçisiga yuborildi.`
            : `❌ Xabar yuborib bölmadi: ${escapeHtml(res.error || "Foydalanuvçi botni bloklagan")}`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }

      // Direct Telegram swipe-reply with photo to a support thread
      if (activeMode === "idle" && update.message.reply_to_message?.message_id) {
        const route = findSupportRouteByMessage(chatId, update.message.reply_to_message.message_id);
        if (route && route.direction === "staff_to_user") {
          await deliverUserMessageToStaff({
            token,
            userId,
            firstName,
            username,
            text: photoCaption,
            photoFileId: largest.file_id,
            preferredStaffId: route.staffUserId,
            isReply: true,
            blueprint,
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "✅ Rasmli javobingiz administratorga yuborildi!",
          });
          return;
        }
        if (route && route.direction === "user_to_staff" && isStaff) {
          const res = await deliverStaffMessageToUser({
            token,
            staffId: userId,
            targetUserId: route.userId,
            text: photoCaption,
            photoFileId: largest.file_id,
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: res.delivered
              ? `✅ Rasmli javobingiz <code>${route.userId}</code> ga yuborildi.`
              : `❌ Yuborib bölmadi: ${escapeHtml(res.error || "Xato")}`,
            parse_mode: "HTML",
          });
          return;
        }
      }

      // Handle staff uploading a poster photo for a regular catalog movie
      if (
        activeMode === "admin_movie_poster" &&
        hasScopedStaffPermission(userId, "can_movies", blueprint)
      ) {
        const targetMovieId = pendingMoviePosterTarget.get(userId);
        pendingMoviePosterTarget.delete(userId);
        userDialogModes.set(mKey, "idle");
        if (targetMovieId && setMoviePosterFileId(targetMovieId, largest.file_id)) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "✅ Film posteri (rasmi) yangilandi!",
            reply_markup: {
              inline_keyboard: [
                [{ text: "✏️ Filmga qaytiş", callback_data: `adm_edit:${targetMovieId}` }],
              ],
            },
          });
          return;
        }
      }

      // Handle staff uploading a crisp HD poster photo for a /maxfiy item
      if (
        !isPersonalBot &&
        activeMode === "admin_hidden_poster" &&
        hasScopedStaffPermission(userId, "can_movies", blueprint)
      ) {
        const targetMovieId = pendingHiddenPosterMovieId.get(userId);
        pendingHiddenPosterMovieId.delete(userId);
        userDialogModes.set(mKey, "idle");
        if (targetMovieId && setMoviePosterFileId(targetMovieId, largest.file_id)) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "✅ Maxfiy kontent rasmi (poster) yangilandi! Endi veb-katalogda va botda tiniq körinadi.",
            reply_markup: {
              inline_keyboard: [
                [{ text: "🎬 Kontentni oçiş", callback_data: `hidden:item:${targetMovieId}` }],
              ],
            },
          });
          return;
        }
      }

      // Broadcast photo capture when admin is drafting a broadcast
      if (
        (activeMode === "admin_broadcast") &&
        hasScopedStaffPermission(userId, "can_broadcast", blueprint)
      ) {
        const draft = pendingBroadcastDraft.get(userId);
        if (draft) {
          draft.messageType = "photo";
          draft.fileId = largest.file_id;
          draft.message = photoCaption || draft.title || "CINEROVA yangiligi";
          pendingBroadcastDraft.set(userId, draft);
          userDialogModes.set(mKey, "idle");
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "🖼 Rasm qabul qilindi! Xabar yuborişga tayyor.\n\nPastdagi tugma orqali xabar ostiga inlayn tugma qöşişingiz yoki darhol yuborişingiz mumkin:",
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "🔗 Inlayn tugma qöşiş", callback_data: "adm:bc_add_btn" }],
                [{ text: "🚀 Hozir yuboriş", callback_data: "adm:bc_send" }],
                [{ text: "❌ Bekor qiliş", callback_data: "adm:home" }],
              ],
            },
          });
          return;
        }
      }

      if (
        !isPersonalBot &&
        activeMode === "admin_hidden_upload" &&
        hasScopedStaffPermission(userId, "can_movies", blueprint)
      ) {
        pendingAdminPosterFileId.set(userId, largest.file_id);
        userDialogModes.set(mKey, "admin_hidden_upload");
        const target = pendingHiddenUploadTarget.get(userId);
        const hiddenCat = target?.categoryId
          ? getHiddenCategories().find((c) => c.id === target.categoryId)
          : getHiddenCategories()[0];
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🖼 Maxfiy kontent plakati biriktirildi!${hiddenCat ? ` (Bölim: <b>${escapeHtml(hiddenCat.name)}</b>)` : ""}\n\nEndi şu rasm bilan saqlanadigan video faylni yuboring.`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "✅ Yakunlaş", callback_data: "hidden:upload_done" }]],
          },
        });
        return;
      }

      const isExplicitPoster =
        hasScopedStaffPermission(userId, "can_movies", blueprint) &&
        (activeMode === "admin_add_movie" ||
          (/^(?:poster|plakat|afisha|afişa)\s*[:=-]/i.test(captionNorm) &&
            !/(ochir|olib tashla|tahrir|ozgartir|nima bol|tushun)/i.test(captionNorm)) ||
          (photoCaption.includes("|") &&
            !/(ochir|olib tashla|sahifa|menyu|tugma|banner)/i.test(captionNorm)));

      if (isExplicitPoster && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        pendingAdminPosterFileId.set(userId, largest.file_id);
        userDialogModes.set(mKey, "admin_add_movie");
        const chosenCatId = pendingAdminCategoryId.get(userId);
        const chosenCat = chosenCatId ? getCategories().find((c) => c.id === chosenCatId) : undefined;
        if (chosenCat) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `🖼 Plakat biriktirildi! (Bölim: <b>${escapeHtml(chosenCat.name)}</b>)\n\nEndi video fayl (1 ta yoki köp) yoxud film nomini yuboring:`,
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [
                  { text: "📂 Bölimni almaştiriş", callback_data: "adm:add_movie" },
                  { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
                ],
              ],
            },
          });
        } else {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "🖼 Plakat rasmi biriktirildi! Endi film joylanadigan bölimni tanlang:",
            parse_mode: "HTML",
            reply_markup: buildAdminCategoryPickerMarkup(),
          });
        }
        return;
      }

      const imgData = await downloadTelegramFileAsBase64(token, largest.file_id);
      if (!imgData) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Rasmni yuklab olişda muammo yuz berdi. Iltimos, qayta urinib köring.",
        });
        return;
      }

      if (
        activeMode === "awaiting_movie_find" ||
        (!isStaff && activeMode === "idle")
      ) {
        userDialogModes.set(mKey, "idle");
        await handleIdentifyMediaFlow({
          token,
          chatId,
          images: [{ mimeType: imgData.mimeType, base64: imgData.base64 }],
          captionHint: photoCaption || undefined,
        });
        return;
      }

      const aiRes = await withTypingIndicator(token, chatId, () =>
        runUnifiedAiTurn({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          message:
            photoCaption ||
            (isStaff
              ? "Uşbu rasm/skrinşotda nima körsatilganini tahlil qiling va kerakli amalni bajaring."
              : "Uşbu rasmdagi kino qaysi film ekanini katalogdan topib bering."),
          forceSozlashMode: activeMode === "sozlash_ai",
          openChatMode: activeMode === "ai_chat",
          replyTo: replyCtx,
          currentMenu: describeCurrentNavMenu(botKey, userId, activeMode),
          imageBase64: imgData.base64,
          imageMimeType: imgData.mimeType,
          isPersonalBot,
          personalBotId: blueprint?.id,
        })
      );
      if (aiRes.sozlashActive) {
        userDialogModes.set(mKey, "sozlash_ai");
      }
      await sendAiResponseToTelegram(token, chatId, aiRes);
      return;
    }

    // Forwarded Telegram Story — Bot API never exposes story media/file_id
    if (update.message.story) {
      userDialogModes.set(mKey, "idle");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "⚠️ Telegram Bot API uzatilgan istoriya (Story) videolarining faylini botga bermaydi. Kino yoki serialni aniqlash uçun oddiy video parça (20 MB gaça) yoki rasm (skrinşot) yuboring.",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🎯 Kino topiş", callback_data: "media:find" }],
            [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
          ],
        },
      });
      return;
    }

    // Animation (GIF/MP4) & Video Note (circle video) movie identification
    if (update.message.animation?.file_id || update.message.video_note?.file_id) {
      const avMode = userDialogModes.get(mKey) ?? "idle";
      if (
        avMode === "awaiting_movie_find" ||
        !hasScopedStaffPermission(userId, "can_movies", blueprint)
      ) {
        const fId =
          update.message.animation?.file_id || update.message.video_note?.file_id || "";
        userDialogModes.set(mKey, "idle");
        await handleClipIdentificationFromTelegramFile({
          token,
          chatId,
          fileId: fId,
          captionHint: update.message.caption?.trim() || undefined,
          kind: "video",
          ext: "mp4",
        });
        return;
      }
    }

    // Document video files (e.g. Unigram/Desktop sending uncompressed clips) & Founder DB restore
    if (update.message.document?.file_id) {
      const docMime = (update.message.document.mime_type || "").toLowerCase();
      const docName = (update.message.document.file_name || "").toLowerCase();
      const docCaptionRaw = (update.message.caption || "").trim();
      const isFounderActor =
        !isPersonalBot && (isTrueFounder(userId) || isAuthorizedFounderId(userId));
      const isRestoreCaption = /^\/(?:restore|tiklash)(?:@\w+)?\b/i.test(docCaptionRaw);
      const isSqliteDoc =
        /\.(db|sqlite|sqlite3)$/i.test(docName) ||
        docMime.includes("sqlite");
      const isJsonBackupDoc = /\.json$/i.test(docName) || docMime.includes("json");
      if (isFounderActor && isJsonBackupDoc && (isRestoreCaption || docName.includes("cinerova-"))) {
        const waitMsg = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⏳ Founder JSON zaxira fayli tekşirilmoqda va tiklanmoqda...",
        });
        try {
          const fileInfo = await callTelegramWithToken<{ file_path?: string; file_size?: number }>(
            token,
            "getFile",
            { file_id: update.message.document.file_id }
          );
          if (!fileInfo?.file_path) throw new Error("Telegram fayl manzilini bermadi.");
          if ((fileInfo.file_size || 0) > 25 * 1024 * 1024) throw new Error("Fayl hajmi 25 MB dan katta.");
          const dlRes = await fetch(`https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`);
          if (!dlRes.ok) throw new Error(`HTTP ${dlRes.status}`);
          const rawJson = await dlRes.text();
          const res = restoreFromUploadedArchiveJson(rawJson);
          if (!res.ok) throw new Error(res.error || "Tiklab bölmadi.");
          scheduleCloudSync();
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            parse_mode: "HTML",
            text:
              `✅ <b>Founder zaxirasidan tiklandi!</b>\n\n` +
              `🎬 Kinolar: <b>${res.moviesRestored}</b>\n` +
              `📺 Qismlar: <b>${res.episodesRestored}</b>\n` +
              `📜 Köriş tarixi: <b>${res.historyRestored}</b>`,
          });
        } catch (err) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ JSON zaxirani tiklaşda xato: ${err instanceof Error ? err.message : String(err)}`,
          });
        } finally {
          if (waitMsg?.message_id) {
            void callTelegramWithToken(token, "deleteMessage", { chat_id: chatId, message_id: waitMsg.message_id }).catch(() => undefined);
          }
        }
        return;
      }
      if (isFounderActor && isRestoreCaption && isSqliteDoc) {
        const waitMsg = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⏳ Zaxira fayl tekşirilmoqda va baza tiklanmoqda...",
        });
        try {
          const fileInfo = await callTelegramWithToken<{ file_path?: string; file_size?: number }>(
            token,
            "getFile",
            { file_id: update.message.document.file_id }
          );
          if (!fileInfo?.file_path) {
            throw new Error("Telegram fayl manzilini bermadi.");
          }
          if ((fileInfo.file_size || 0) > 25 * 1024 * 1024) {
            throw new Error("Fayl hajmi 25 MB dan katta.");
          }
          const dlRes = await fetch(`https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`);
          if (!dlRes.ok) {
            throw new Error(`Faylni yuklab olişda xato (HTTP ${dlRes.status}).`);
          }
          const buf = Buffer.from(await dlRes.arrayBuffer());
          const restored = await restoreDatabaseFromBuffer(buf);
          if (!restored.ok) {
            throw new Error(restored.error || "Bazani tiklab bölmadi.");
          }
          const cloudNote = restored.cloudSynced
            ? "\n☁️ Bulut (PostgreSQL) ham yangilandi."
            : "";
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            parse_mode: "HTML",
            text:
              `✅ <b>Baza muvaffaqiyatli tiklandi!</b>\n\n` +
              `👥 Foydalanuvçilar: <b>${restored.usersCount ?? 0}</b>\n` +
              `🎬 Kinolar/seriallar: <b>${restored.moviesCount ?? 0}</b>${cloudNote}`,
          });
        } catch (err) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `⚠️ Tiklaş amalga oşmadi: ${err instanceof Error ? err.message : String(err)}`,
          });
        } finally {
          if (waitMsg?.message_id) {
            await callTelegramWithToken(token, "deleteMessage", {
              chat_id: chatId,
              message_id: waitMsg.message_id,
            }).catch(() => {});
          }
        }
        return;
      }
      const isDocVideo =
        docMime.startsWith("video/") || /\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(docName);
      const docMode = userDialogModes.get(mKey) ?? "idle";
      if (
        isDocVideo &&
        (docMode === "awaiting_movie_find" ||
          (docMode === "idle" &&
            !hasScopedStaffPermission(userId, "can_movies", blueprint)))
      ) {
        userDialogModes.set(mKey, "idle");
        await handleClipIdentificationFromTelegramFile({
          token,
          chatId,
          fileId: update.message.document.file_id,
          captionHint: update.message.caption?.trim() || update.message.document.file_name || undefined,
          kind: "video",
          ext: "mp4",
        });
        return;
      }
      if (
        isDocVideo &&
        docMode === "idle" &&
        !update.message.caption?.trim() &&
        hasScopedStaffPermission(userId, "can_movies", blueprint)
      ) {
        await handleClipIdentificationFromTelegramFile({
          token,
          chatId,
          fileId: update.message.document.file_id,
          captionHint: update.message.document.file_name || undefined,
          kind: "video",
          ext: "mp4",
        });
        return;
      }
    }

    // Support thread video forwarding / direct video replies
    if (update.message.video?.file_id) {
      const vidMode = userDialogModes.get(mKey) ?? "idle";
      const vidCaption = update.message.caption?.trim() ?? "";
      if (vidMode === "awaiting_admin_message" || vidMode === "awaiting_user_reply") {
        userDialogModes.set(mKey, "idle");
        const preferredStaff = pendingUserReplyStaffId.get(userId);
        pendingUserReplyStaffId.delete(userId);
        await deliverUserMessageToStaff({
          token,
          userId,
          firstName,
          username,
          text: vidCaption,
          videoFileId: update.message.video.file_id,
          preferredStaffId: preferredStaff,
          isReply: vidMode === "awaiting_user_reply",
          blueprint,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Video javobingiz administratorga yuborildi!",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      if (vidMode === "admin_message_user" && isStaff) {
        userDialogModes.set(mKey, "idle");
        const targetUid = pendingStaffMessageTarget.get(userId);
        const linkedReqId = pendingStaffRequestId.get(userId);
        pendingStaffMessageTarget.delete(userId);
        pendingStaffRequestId.delete(userId);
        if (targetUid) {
          const res = await deliverStaffMessageToUser({
            token,
            staffId: userId,
            targetUserId: targetUid,
            text: vidCaption,
            videoFileId: update.message.video.file_id,
          });
          if (res.delivered && linkedReqId) {
            updateMovieRequestStatus(linkedReqId, "fulfilled");
          }
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: res.delivered
              ? `✅ Video xabar <code>${targetUid}</code> foydalanuvçisiga yuborildi.`
              : `❌ Yuborib bölmadi: ${escapeHtml(res.error || "Xato")}`,
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
          });
          return;
        }
      }
      if (vidMode === "idle" && update.message.reply_to_message?.message_id) {
        const route = findSupportRouteByMessage(chatId, update.message.reply_to_message.message_id);
        if (route && route.direction === "staff_to_user") {
          await deliverUserMessageToStaff({
            token,
            userId,
            firstName,
            username,
            text: vidCaption,
            videoFileId: update.message.video.file_id,
            preferredStaffId: route.staffUserId,
            isReply: true,
            blueprint,
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "✅ Video javobingiz administratorga yuborildi!",
          });
          return;
        }
        if (route && route.direction === "user_to_staff" && isStaff) {
          const res = await deliverStaffMessageToUser({
            token,
            staffId: userId,
            targetUserId: route.userId,
            text: vidCaption,
            videoFileId: update.message.video.file_id,
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: res.delivered
              ? `✅ Video javobingiz <code>${route.userId}</code> ga yuborildi.`
              : `❌ Yuborib bölmadi: ${escapeHtml(res.error || "Xato")}`,
            parse_mode: "HTML",
          });
          return;
        }
      }
    }

    // Handle broadcast video capture when admin is drafting broadcast
    if (
      update.message.video?.file_id &&
      (userDialogModes.get(mKey) ?? "idle") === "admin_broadcast" &&
      hasScopedStaffPermission(userId, "can_broadcast", blueprint)
    ) {
      const draft = pendingBroadcastDraft.get(userId);
      if (draft) {
        draft.messageType = "video";
        draft.fileId = update.message.video.file_id;
        draft.message = update.message.caption?.trim() || draft.title || "CINEROVA videosi";
        pendingBroadcastDraft.set(userId, draft);
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🎥 Video qabul qilindi! Xabar yuborişga tayyor.\n\nPastdagi tugma orqali xabar ostiga inlayn tugma qöşişingiz yoki darhol yuborişingiz mumkin:",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "🔗 Inlayn tugma qöşiş", callback_data: "adm:bc_add_btn" }],
              [{ text: "🚀 Hozir yuboriş", callback_data: "adm:bc_send" }],
              [{ text: "❌ Bekor qiliş", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
    }

    // Handle in-section /maxfiy video upload (main bot + staff ONLY)
    if (
      !isPersonalBot &&
      update.message.video?.file_id &&
      (userDialogModes.get(mKey) ?? "idle") === "admin_hidden_upload" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const target = pendingHiddenUploadTarget.get(userId);
      const hiddenCats = getHiddenCategories();
      const targetCatId = target?.categoryId || hiddenCats[0]?.id;
      const targetHiddenCat = targetCatId
        ? hiddenCats.find((c) => c.id === targetCatId)
        : undefined;
      if (!targetCatId || !targetHiddenCat) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Avval yaşirin bölim yarating (Katalog vositalari → Tugmalar boşqaruvi).",
        });
        return;
      }
      const rawCap =
        update.message.caption?.trim() ||
        (update.message.video.file_name || "Maxfiy video").replace(/\.[^.]+$/, "");
      const explicitPosterId = pendingAdminPosterFileId.get(userId);
      const vidThumbId =
        explicitPosterId ||
        update.message.video.thumbnail?.file_id ||
        update.message.video.thumb?.file_id;
      if (explicitPosterId) {
        pendingAdminPosterFileId.delete(userId);
      }
      const saved = smartUpsertMovieOrPart({
        rawTitleOrCaption: rawCap,
        parentMovieId: target?.parentMovieId,
        categoryId: targetCatId,
        forceCategoryId: targetCatId,
        isHiddenSection: true,
        posterFileId: vidThumbId,
        durationMin: Math.round((update.message.video.duration ?? 600) / 60) || 10,
        telegramFileId: update.message.video.file_id,
        fileUniqueId: update.message.video.file_unique_id,
        fileName: update.message.video.file_name,
        caption: update.message.caption,
        addedById: userId,
        actorName: staffMember?.name || "Admin",
      });
      if (vidThumbId && !saved.movie.posterFileId) {
        setMoviePosterFileId(saved.movie.id, vidThumbId);
        saved.movie.posterFileId = vidThumbId;
      }
      scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `✅ Maxfiy bölimda saqlandi: <b>${escapeHtml(saved.movie.title)}</b> (<code>${escapeHtml(saved.movie.code)}</code>)`,
          saved.episode ? `📺 Qism: <b>${saved.episode.season}-fasl ${saved.episode.episodeNumber}-qism</b>` : "",
          `🖼 Rasm: <b>${saved.movie.posterFileId ? "✅ Biriktirildi" : "Avto muqova"}</b> · 🎞 Video: <b>✅ Saqlandi</b>`,
          "<i>Yana rasm/video yuborishingiz yoki «✅ Yakunlaş» tugmasini bosishingiz mumkin.</i>",
        ]
          .filter(Boolean)
          .join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🎬 Kontentni oçiş", callback_data: `hidden:item:${saved.movie.id}` }],
            [{ text: "✅ Yakunlaş", callback_data: "hidden:upload_done" }],
          ],
        },
      });
      return;
    }

    // Handle missing-slot episode insertion (e.g. adding 3-qism to an existing movie days later)
    // Handle replacing an existing movie's video while preserving its code
    if (
      update.message.video?.file_id &&
      (userDialogModes.get(mKey) ?? "idle") === "admin_movie_replace_video" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const targetId = pendingMovieReplaceTarget.get(userId);
      pendingMovieReplaceTarget.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (targetId) {
        const updated = replaceMovieVideo({
          movieId: targetId,
          telegramFileId: update.message.video.file_id,
          fileUniqueId: update.message.video.file_unique_id,
          fileName: update.message.video.file_name,
          actorName: staffMember?.name || "Admin",
        });
        if (updated) {
          scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `✅ <b>${escapeHtml(updated.title)}</b> (Kod: ${escapeHtml(updated.code)}) videosi muvaffaqiyatli almaştirildi!`,
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "✏️ Filmga qaytiş", callback_data: `adm_edit:${updated.id}` }],
              ],
            },
          });
          return;
        }
      }
    }

    if (
      update.message.video?.file_id &&
      (userDialogModes.get(mKey) ?? "idle") === "admin_insert_slot_ep" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const slot = pendingSlotTarget.get(userId);
      if (slot) {
        const hint = parseEpisodeHint(
          update.message.caption || update.message.video.file_name,
          slot.episodeNumber || 1,
          slot.season
        );
        const epNum = slot.episodeNumber || hint.episodeNumber;
        const sNum = slot.season || hint.season;
        const res = smartUpsertMovieOrPart({
          rawTitleOrCaption: update.message.caption || `${epNum}-qism`,
          parentMovieId: slot.movieId,
          targetSeason: sNum,
          targetEpisodeNumber: epNum,
          durationMin: Math.round((update.message.video.duration ?? 2700) / 60) || 45,
          telegramFileId: update.message.video.file_id,
          fileUniqueId: update.message.video.file_unique_id,
          fileName: update.message.video.file_name,
          caption: update.message.caption,
          addedById: userId,
          actorName: staffMember?.name || "Admin",
        });
        pendingSlotTarget.delete(userId);
        userDialogModes.set(mKey, "idle");
        scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
        const gaps = analyzeSeriesGaps(res.movie.id);
        const presentText = gaps.seasons.map((s) => `${s.seasonNumber}-fasl: [${s.presentRanges}]`).join(", ");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <b>${sNum}-fasl ${epNum}-qism</b> öz örniga joylandi!\n🎬 Film: <b>${escapeHtml(res.movie.title)}</b> (${escapeHtml(res.movie.code)})\n📊 Tartib: ${escapeHtml(presentText)}`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "📺 Qismlarni köriş", callback_data: `series:${res.movie.id}` }],
              [{ text: "✏️ Filmga qaytiş", callback_data: `adm_edit:${res.movie.id}` }],
            ],
          },
        });
        return;
      }
    }

    // Handle batch multi-episode upload queue for staff (works for ANY movie, up to 200 items)
    if (
      update.message.video?.file_id &&
      (userDialogModes.get(mKey) ?? "idle") === "admin_batch_episodes" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const targetSeriesId = pendingBatchSeriesId.get(userId);
      if (targetSeriesId) {
        const list = pendingBatchEpisodeItems.get(userId) ?? [];
        const existingMax = getEpisodes(targetSeriesId, true)
          .filter((e) => e.season === 1)
          .reduce((mx, e) => Math.max(mx, e.episodeNumber), 0);
        const hint = parseEpisodeHint(
          update.message.caption || update.message.video.file_name,
          existingMax + list.length + 1,
          1
        );
        list.push({
          season: hint.season,
          episodeNumber: hint.episodeNumber,
          title: `${hint.episodeNumber}-qism`,
          videoFileId: update.message.video.file_id,
          fileUniqueId: update.message.video.file_unique_id,
          fileName: update.message.video.file_name,
          caption: update.message.caption,
          durationMin: Math.round((update.message.video.duration ?? 2700) / 60) || 45,
        });
        pendingBatchEpisodeItems.set(userId, list);
        scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
        const batchNotice = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `📥 Navbatga qöşildi (<b>${list.length} ta video</b>): ${hint.season}-fasl <b>${hint.episodeNumber}-qism</b>.\nYana video yuboring (9, 10, 20, 100+ ta) yoki saqlaş tugmasini bosing:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: `✅ ${list.length} ta qismni saqlaş`, callback_data: "adm:batch_commit" }],
              [{ text: "❌ Bekor qiliş", callback_data: "adm:batch_cancel" }],
            ],
          },
        });
        if (list.length > 1) {
          scheduleTelegramAutoDelete(token, chatId, batchNotice?.message_id, 25_000);
        }
        return;
      }
    }

    // Handle bulk DISTINCT movies queue (1, 9, 10, 20, 100+ separate movies)
    if (
      update.message.video?.file_id &&
      (userDialogModes.get(mKey) ?? "idle") === "admin_bulk_movies" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      if (update.message.video.file_unique_id) {
        const dup = findContentByFileUniqueId(update.message.video.file_unique_id);
        if (dup) {
          scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
          const dupMsg = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `⚠️ Bu video katalogda allaqachon mavjud: <b>${escapeHtml(dup.movie.code)} · ${escapeHtml(dup.movie.title)}</b>${dup.episode ? ` (${dup.episode.episodeNumber}-qism)` : ""}. Ötkazib yuborildi.`,
            parse_mode: "HTML",
          });
          scheduleTelegramAutoDelete(token, chatId, dupMsg?.message_id, 45_000);
          return;
        }
      }
      const queue = pendingAdminVideoQueue.get(userId) ?? [];
      queue.push({
        fileId: update.message.video.file_id,
        fileUniqueId: update.message.video.file_unique_id,
        duration: update.message.video.duration,
        fileName: update.message.video.file_name,
        caption: update.message.caption?.trim(),
      });
      pendingAdminVideoQueue.set(userId, queue);
      scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
      const parsedCap = update.message.caption
        ? parseStructuredMovieCaption(update.message.caption)
        : undefined;
      const previewName =
        parsedCap?.title ||
        update.message.video.file_name?.replace(/\.[^.]+$/, "") ||
        `Video ${queue.length}`;
      const qText = `📦 Navbatda <b>${queue.length} ta video</b> (Sönggisi: <i>${escapeHtml(previewName)}</i>)\n\nYana videolar yuboring yoki hammasini saqlang:`;
      const qMarkup = {
        inline_keyboard: [
          [{ text: `✅ ${queue.length} tasini alohida kino qilib saqlaş`, callback_data: "adm:q_as_movies" }],
          [{ text: `📺 ${queue.length} tasini bitta kinoga qism qilib saqlaş`, callback_data: "adm:q_as_series" }],
          [{ text: "🗑 Navbatni tozalaş", callback_data: "adm:q_clear" }],
        ],
      };
      const prevQ = pendingQueueBatchMsg.get(chatId);
      if (prevQ && Date.now() - prevQ.updatedAt < 5 * 60_000) {
        try {
          await callTelegramWithToken(token, "editMessageText", {
            chat_id: chatId,
            message_id: prevQ.messageId,
            text: qText,
            parse_mode: "HTML",
            reply_markup: qMarkup,
          });
          pendingQueueBatchMsg.set(chatId, { messageId: prevQ.messageId, updatedAt: Date.now() });
          return;
        } catch {
          // Fallback to new message
        }
      }
      const sentQ = await callTelegramWithToken<{ message_id: number }>(token, "sendMessage", {
        chat_id: chatId,
        text: qText,
        parse_mode: "HTML",
        reply_markup: qMarkup,
      });
      if (sentQ?.message_id) {
        pendingQueueBatchMsg.set(chatId, { messageId: sentQ.message_id, updatedAt: Date.now() });
      }
      return;
    }

    // Movie identification from video clip (for regular users, explicit find mode, or idle short clip sent by staff)
    if (update.message.video?.file_id) {
      const vidIdentifyMode = userDialogModes.get(mKey) ?? "idle";
      const vidCaptionText = (update.message.caption || "").trim();
      const vidDuration = update.message.video.duration ?? 0;
      const explicitFindMode = vidIdentifyMode === "awaiting_movie_find";
      const looksLikeFindClipForStaff =
        vidIdentifyMode === "idle" &&
        !pendingAdminCategoryId.get(userId) &&
        !pendingAdminPosterFileId.get(userId) &&
        !vidCaptionText.includes("|") &&
        ((vidDuration > 0 && vidDuration <= 90 && !vidCaptionText) ||
          /(?:qaysi\s+kino|qaysi\s+film|qaysi\s+serial|topib\s+ber)/i.test(
            vidCaptionText
          ));
      if (
        explicitFindMode ||
        looksLikeFindClipForStaff ||
        (!hasScopedStaffPermission(userId, "can_movies", blueprint) &&
          vidIdentifyMode !== "awaiting_admin_message" &&
          vidIdentifyMode !== "awaiting_user_reply")
      ) {
        userDialogModes.set(mKey, "idle");
        await handleClipIdentificationFromTelegramFile({
          token,
          chatId,
          fileId: update.message.video.file_id,
          captionHint: vidCaptionText || undefined,
          kind: "video",
          ext: "mp4",
        });
        return;
      }
    }

    // Handle video upload from authorized staff (single, smart caption, or multi-video queue)
    if (update.message.video?.file_id && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      if (update.message.video.file_unique_id) {
        const dup = findContentByFileUniqueId(update.message.video.file_unique_id);
        if (dup) {
          scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);
          const dupCard = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `⚠️ Bu video fayli katalogda allaqachon mavjud:\n🎬 <b>${escapeHtml(dup.movie.code)} · ${escapeHtml(dup.movie.title)}</b>${dup.episode ? ` (${dup.episode.season}-fasl ${dup.episode.episodeNumber}-qism)` : ""}`,
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: `👁 Kartani köriş (${dup.movie.code})`, callback_data: `movie:${dup.movie.code}` }],
                [{ text: "✏️ Tahrirlaş", callback_data: `adm_edit:${dup.movie.id}` }],
              ],
            },
          });
          scheduleTelegramAutoDelete(token, chatId, dupCard?.message_id, 60_000);
          return;
        }
      }

      const caption = (update.message.caption ?? "").trim();
      const chosenCatId = pendingAdminCategoryId.get(userId);
      const videoFileName = update.message.video.file_name;
      const videoThumbId =
        update.message.video.thumbnail?.file_id || update.message.video.thumb?.file_id;
      const activePosterId = pendingAdminPosterFileId.get(userId);
      const curMode = userDialogModes.get(mKey) ?? "idle";
      const hasStructuredOrAutoSave =
        Boolean(caption) &&
        (chosenCatId === "auto" ||
          Boolean(chosenCatId) ||
          caption.includes("|") ||
          /(?:nomi|janr|yil|qism|fasl|mavsum)\s*[:=-]|\b\d{1,3}\s*-?\s*(?:qism|fasl|mavsum)\b/i.test(caption) ||
          curMode === "admin_add_movie");

      // Delete uploaded/forwarded video from chat history IMMEDIATELY (before slow AI calls!)
      scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 0);

      // If video uploaded WITH caption (or pipe/structured metadata), AI classifies & saves immediately!
      if (caption && hasStructuredOrAutoSave) {
        let catId = chosenCatId || "auto";
        let rawTitle = caption;
        let genre = "";
        let year: number | undefined;
        let accessTier: "free" | "vip" = "free";
        let desc = "";

        if (caption.includes("|")) {
          const parts = caption.split("|").map((p) => p.trim());
          rawTitle = parts[0] || caption;
          if (parts[1] && getCategories().some((c) => c.id === parts[1].toLowerCase())) {
            catId = parts[1].toLowerCase();
          }
          if (parts[2]) genre = parts[2];
          if (parts[3] && Number(parts[3])) year = Number(parts[3]);
          if (parts[4]?.toLowerCase() === "vip") accessTier = "vip";
          if (parts[5]) desc = parts[5];
        }

        let imgBase64: string | undefined;
        let imgMime: string | undefined;
        const visualFileId = activePosterId || videoThumbId;
        if (visualFileId && (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)) {
          const dl = await downloadTelegramFileAsBase64(token, visualFileId).catch(() => null);
          if (dl) {
            imgBase64 = dl.base64;
            imgMime = dl.mimeType;
          }
        }

        const aiClass = await withTypingIndicator(token, chatId, () =>
          classifyAndNormalizeUploadedMedia({
            rawTitleOrCaption: rawTitle,
            fileName: videoFileName,
            requestedCategoryId: catId,
            imageBase64: imgBase64,
            imageMimeType: imgMime,
            enableWebSearch: true,
          })
        );

        const epHintForSave =
          aiClass.hasExplicitPart && aiClass.episodeNumber
            ? ` ${aiClass.season && aiClass.season > 1 ? `${aiClass.season}-fasl ` : ""}${aiClass.episodeNumber}-qism`
            : "";

        const result = smartUpsertMovieOrPart({
          rawTitleOrCaption: `${aiClass.canonicalTitle}${epHintForSave}`,
          categoryId: catId === "auto" ? aiClass.categoryId : catId,
          forceCategoryId: catId === "auto" ? aiClass.categoryId : catId,
          originalTitle: aiClass.originalTitle,
          genre: genre || aiClass.genre || "Drama",
          year: year || aiClass.year,
          accessTier,
          description: desc || aiClass.description || undefined,
          durationMin: Math.round((update.message.video.duration ?? 5400) / 60) || 90,
          posterFileId: activePosterId,
          telegramFileId: update.message.video.file_id,
          fileUniqueId: update.message.video.file_unique_id,
          fileName: update.message.video.file_name,
          caption,
          addedById: userId,
          actorName: staffMember?.name || "Admin",
          deferAutoPromoteAbove10: true,
          aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
          seriesConfidence: aiClass.confidence,
        });

        pendingAdminVideo.delete(userId);
        pendingAdminPosterFileId.delete(userId);
        userDialogModes.set(mKey, "admin_add_movie");
        void notifySubscribersForNewMedia(
          token,
          result.movie,
          Boolean(result.episode),
          result.episode ? `${result.episode.episodeNumber}-qism` : undefined
        ).catch(() => undefined);
        await sendMovieSaveResultWithSerialGuard({
          token,
          chatId,
          result,
          rawInputTitle: rawTitle,
          aiMeta: aiClass,
        });
        return;
      }

      // Accumulate in queue if admin sends captionless videos (1, 10, 50, 200+ unlimited)
      const vidItem: PendingAdminVideoItem = {
        fileId: update.message.video.file_id,
        fileUniqueId: update.message.video.file_unique_id,
        duration: update.message.video.duration,
        fileName: update.message.video.file_name,
        caption,
        thumbnailFileId: videoThumbId,
      };
      pendingAdminVideo.set(userId, vidItem);
      const qList = pendingAdminVideoQueue.get(userId) ?? [];
      qList.push(vidItem);
      pendingAdminVideoQueue.set(userId, qList);
      userDialogModes.set(mKey, "admin_add_movie");
      scheduleImportedMediaCleanup(token, chatId, update.message.message_id, update.message.chat?.type, 1500);

      if (qList.length > 1) {
        const qText = `🎥 Navbatda <b>${qList.length} ta video</b> yiğildi!\n\nUmumiy nomini yozib yuboring (masalan: <i>Aleks</i> yoki <i>Qasoskorlar</i>) — AI nomini töğirlab, bölim va qismlarga avtomatik joylaydi — yoxud pastdan tanlang:`;
        const qMarkup = {
          inline_keyboard: [
            [{ text: `🤖 ${qList.length} tasini AI bilan saralab saqlaş`, callback_data: "adm:q_as_smart" }],
            [{ text: `📺 ${qList.length} tasini bitta kinoga qism qilib saqlaş`, callback_data: "adm:q_as_series" }],
            [{ text: `📦 ${qList.length} tasini alohida saqlaş`, callback_data: "adm:q_as_movies" }],
            [
              { text: "🗑 Tozalaş", callback_data: "adm:q_clear" },
              { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
            ],
          ],
        };
        const prevQ = pendingQueueBatchMsg.get(chatId);
        if (prevQ && Date.now() - prevQ.updatedAt < 5 * 60_000) {
          try {
            await callTelegramWithToken(token, "editMessageText", {
              chat_id: chatId,
              message_id: prevQ.messageId,
              text: qText,
              parse_mode: "HTML",
              reply_markup: qMarkup,
            });
            pendingQueueBatchMsg.set(chatId, { messageId: prevQ.messageId, updatedAt: Date.now() });
            return;
          } catch {
            // Fallback to new message
          }
        }
        const sentQ = await callTelegramWithToken<{ message_id: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: qText,
          parse_mode: "HTML",
          reply_markup: qMarkup,
        });
        if (sentQ?.message_id) {
          pendingQueueBatchMsg.set(chatId, { messageId: sentQ.message_id, updatedAt: Date.now() });
        }
        return;
      }

      const activeLabel =
        !chosenCatId || chosenCatId === "auto"
          ? "🤖 Avtomatik AI saralaş"
          : getCategories().find((c) => c.id === chosenCatId)?.name || chosenCatId;
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🎥 Video qabul qilindi! (Rejim: <b>${escapeHtml(activeLabel)}</b>)\n\nEndi film yoki qism nomini yozib yuboring (masalan: <i>Qasoskorlar</i> yoki <i>Aleks 1-qism</i>), yoxud ketma-ket yana istalgança video tashlayvering:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📂 Bölimni almaştiriş", callback_data: "adm:add_movie" },
              { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
            ],
          ],
        },
      });
      return;
    }

    if (!textRaw) {
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "Iltimos, kino kodini (masalan: 101) yoki film nomini matn ko‘rinishida yuboring.",
      });
      return;
    }

    if (startMatch) {
      userDialogModes.set(mKey, "idle");
      clearUserNavStack(mKey);
      setSozlashSessionActive(userId, false);
      pendingAdminCategoryId.delete(userId);
      pendingAdminVideo.delete(userId);
      pendingAdminVideoQueue.delete(userId);
      pendingAdminPosterFileId.delete(userId);
      pendingSlotTarget.delete(userId);
      pendingBroadcastDraft.delete(userId);
      pendingVipTargetUser.delete(userId);
      pendingSwapTargetAdmin.delete(userId);
      pendingPlanEditId.delete(userId);
      pendingPlanCreateTier.delete(userId);
      const behaviors = getBotBehaviors();
      if (behaviors.skipWelcomeBanner) {
        const atmosphere = resolveDailyAtmosphere();
        const baseHeader =
          behaviors.mainMenuHeader ||
          "🎬 <b>CINEROVA Asosiy Menyusi</b>\nQuyidagi bölimlardan birini tanlang yoki töğridan-töğri kino kodi yuboring:";
        const greetingSuffix = atmosphere.holiday
          ? `\n\n${formatAtmosphereGreetingHtml(atmosphere)}`
          : `\n\n${atmosphere.seasonEmoji} <i>${atmosphere.seasonNameUz}</i>`;
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `${baseHeader}${greetingSuffix}`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
      } else {
        await sendWelcomeBanner(token, chatId, blueprint);
      }
      return;
    }

    if (/^\/myid(?:@\w+)?$/i.test(textRaw)) {
      const card = formatTelegramUserIdCard({
        id: userId,
        firstName,
        username,
        sourceLabel: "Sizning Telegram ID ma’lumotingiz",
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: card.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: card.inline_keyboard },
      });
      return;
    }

    const idCmdMatch = textRaw.match(/^\/id(?:@\w+)?(?:\s+(.+))?$/i);
    if (idCmdMatch) {
      const arg = (idCmdMatch[1] || "").trim();
      if (!arg) {
        userDialogModes.set(mKey, "awaiting_id_lookup");
        await sendIdLookupPrompt(token, chatId);
        return;
      }
      // Inline lookup: /id @username | /id https://t.me/username | /id 123456
      const cleanArg = arg
        .replace(/^https?:\/\/(?:t\.me|telegram\.me)\//i, "")
        .replace(/^t\.me\//i, "")
        .split(/[?/]/)[0]
        .trim();
      const dbMatch = findUserByIdOrUsername(cleanArg);
      if (dbMatch && dbMatch.foundInDb) {
        const card = formatTelegramUserIdCard({
          id: dbMatch.id,
          firstName: dbMatch.name,
          username: dbMatch.username,
          sourceLabel: "Topilgan Telegram ID ma’lumoti",
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        });
        return;
      }
      const chatTarget = /^-?\d+$/.test(cleanArg)
        ? Number(cleanArg)
        : `@${cleanArg.replace(/^@/, "")}`;
      const chatInfo = await callTelegramWithToken<{
        id: number;
        first_name?: string;
        last_name?: string;
        title?: string;
        username?: string;
        type?: string;
      }>(token, "getChat", { chat_id: chatTarget }).catch(() => null);
      if (chatInfo?.id) {
        const card = formatTelegramUserIdCard({
          id: chatInfo.id,
          firstName: chatInfo.first_name || chatInfo.title || cleanArg,
          lastName: chatInfo.last_name,
          username: chatInfo.username,
          sourceLabel: "Telegram ID ma’lumoti",
          typeLabel: chatInfo.type,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        });
        return;
      }
      userDialogModes.set(mKey, "awaiting_id_lookup");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `⚠️ <code>${escapeHtml(arg)}</code> Telegram Bot API orqali topilmadi.`,
          "<i>Telegram begona şaxsiy profillarni @username orqali oçiq bermaydi. Aniq ID ni biliş uçun pastdagi <b>«👤 Foydalanuvçi tanlaş (ID)»</b> tugmasi orqali tanlang yoki o‘sha odamdan xabar forward qiling!</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: buildIdLookupKeyboard(),
      });
      return;
    }

    // Hidden /jadval command protected by staff permissions
    if (/^\/jadval(?:@\w+)?$/i.test(textRaw)) {
      if (!isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Kino kodlari jadvali faqat vakolatli xodimlar (Owner, Admin) uçun oçiq.",
        });
        return;
      }
      await sendMovieCodesTable(token, chatId, staffMember?.role || "admin");
      return;
    }

    // /buyruqlar command — Public commands table (excludes all Founder commands)
    if (/^\/(?:buyruqlar|commands)(?:@\w+)?$/i.test(textRaw)) {
      await sendPublicCommandsTable(token, chatId, isStaff);
      return;
    }

    // /top command — Movie / series identification from photo or video clip
    if (/^\/(?:top|find)(?:@\w+)?$/i.test(textRaw)) {
      userDialogModes.set(mKey, "awaiting_movie_find");
      await sendMovieFindPrompt(token, chatId);
      return;
    }

    // /maxfiy command — MAIN BOT ONLY, ALWAYS confirms before entry (states limits clearly)
    if (/^\/maxfiy(?:@\w+)?$/i.test(textRaw)) {
      if (isPersonalBot) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Bu buyruq uşbu botda mavjud emas.",
        });
        return;
      }
      userDialogModes.set(mKey, "idle");
      const hasUnlimited = Boolean(isStaff || isUserPremium(userId));
      await sendHiddenSectionGate(token, chatId, userId, hasUnlimited);
      return;
    }

    // /oyin, /games, /shaxmat, /shashka, /chat commands — open Arena Mini App menu
    if (/^\/(?:oyin|oyinlar|games|arena|shaxmat|saxmat|şaxmat|shashka|saska|şaşka|chat|çat|suhbat)(?:@\w+)?$/i.test(textRaw)) {
      userDialogModes.set(mKey, "idle");
      await sendArenaMenu(token, chatId, userId, firstName, username);
      return;
    }

    // /sovga — Daily seasonal/holiday mystery gift box
    if (/^\/(?:sovga|gift|quti)(?:@\w+)?$/i.test(textRaw)) {
      const gift = claimDailyGiftBox(userId, firstName);
      const kb: Array<Array<Record<string, unknown>>> = [];
      if (gift.recommendedMovie) {
        kb.push([{ text: `▶️ ${gift.recommendedMovie.title} köriş`, callback_data: `movie:${gift.recommendedMovie.code}` }]);
      }
      kb.push([{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `<b>${escapeHtml(gift.boxTitleUz)}</b>\n\n<b>${escapeHtml(gift.rewardTitleUz)}</b>\n${escapeHtml(gift.rewardBodyUz)}`,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: kb },
      });
      return;
    }

    // /youtube — Open in-bot YouTube Web App (works on both main bot and personal bots!)
    if (/^\/(?:youtube|yt)(?:@\w+)?$/i.test(textRaw)) {
      const appUrl = resolvePublicAppUrl();
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "🟥 <b>YouTube — bot içida</b>\nPastdagi tugmani bosing — videolar, qidiriş, saqlanganlar va proxy oqim rejimi bitta oynada oçiladi:",
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🟥 YouTube", web_app: { url: `${appUrl}/youtube` } }],
            [{ text: "✨ İmkoniyatlar", callback_data: "eng:hub" }],
          ],
        },
      });
      return;
    }

    // /start grpguide — send complete group & Zayafka guide privately
    if (/^\/start\s+grpguide$/i.test(textRaw)) {
      const guideHtml = buildGroupSetupGuideHtml(getPrimaryBotUsernameClean());
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: guideHtml.slice(0, 4050),
        parse_mode: "HTML",
      });
      return;
    }

    // /ovoz [kod1 kod2 kod3] — Create watch-together poll for friends
    const pollCmdMatch = textRaw.match(/^\/(?:ovoz|poll)(?:@\w+)?(?:\s+(.+))?$/i);
    if (pollCmdMatch || startPollMatch) {
      if (startPollMatch?.[1]) {
        const pv = getWatchPollView(startPollMatch[1]);
        if (pv) {
          const msg = renderWatchPollMessage(pv, blueprint?.botUsername);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: msg.text,
            parse_mode: "HTML",
            reply_markup: msg.reply_markup,
          });
          return;
        }
      }
      const rawCodes = (pollCmdMatch?.[1] || "").split(/[\s,;]+/).filter(Boolean);
      const created = createWatchPoll({ creatorId: userId, creatorName: firstName, movieCodes: rawCodes });
      if (!created) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "👥 So‘rovnoma uçun katalogda kamida 2 ta film bölişi kerak.\nMasalan: <code>/ovoz 1 2 3</code>",
          parse_mode: "HTML",
        });
        return;
      }
      const msg = renderWatchPollMessage(created, blueprint?.botUsername);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: msg.text,
        parse_mode: "HTML",
        reply_markup: msg.reply_markup,
      });
      return;
    }

    // /obuna — Manage new-episode & favorite genre notifications
    if (/^\/(?:obuna|eslatma|subs)(?:@\w+)?$/i.test(textRaw)) {
      const subs = getUserSubscriptions(userId);
      const gRows: Array<Array<Record<string, string>>> = [];
      for (let i = 0; i < SUBSCRIPTION_GENRES.length; i += 2) {
        gRows.push(
          SUBSCRIPTION_GENRES.slice(i, i + 2).map((g) => ({
            text: `${subs.genreKeys.includes(g.key) ? "✅ " : "🔔 "}${g.labelUz}`,
            callback_data: `sub_gn:${g.key}`,
          }))
        );
      }
      gRows.push([{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🔔 <b>Bildirişnomalar va obunalar</b>\n\nSevimli janringizni belgilang — yangi film qöşilsa bot darhol xabar beradi!\nFaol film eslatmalari: <b>${subs.movieCodes.length}</b> ta`,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: gRows },
      });
      return;
    }

    // /konkurs command — MAIN BOT ONLY (gated behind mandatory sponsor channels)
    if (/^\/(?:konkurs|contest|tanlov)(?:@\w+)?$/i.test(textRaw)) {
      if (isPersonalBot) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Bu buyruq uşbu botda mavjud emas.",
        });
        return;
      }
      userDialogModes.set(mKey, "idle");
      const activeChannels = getChannels().filter((c) => c.isActive);
      if (activeChannels.length > 0) {
        const missing = await checkUserSubscriptions(token, userId, activeChannels);
        if (missing.length > 0) {
          await sendSubscriptionGate(token, chatId, missing, "konkurs");
          return;
        }
        await maybePromotePendingContestReferral(token, userId, firstName, username);
      }
      await sendContestUserView(token, chatId, userId, blueprint);
      return;
    }

    const normTextRaw = normalizeUzbekForMatch(textRaw);

    if (
      /^\/admin(?:@\w+)?$/i.test(textRaw) ||
      normTextRaw === normalizeUzbekForMatch("🛡 Boshqaruv paneli")
    ) {
      userDialogModes.set(mKey, "idle");
      setSozlashSessionActive(userId, false);
      pendingAdminCategoryId.delete(userId);
      pendingAdminVideo.delete(userId);
      pendingAdminVideoQueue.delete(userId);
      pendingAdminPosterFileId.delete(userId);
      pendingSlotTarget.delete(userId);
      pendingBroadcastDraft.delete(userId);
      pendingVipTargetUser.delete(userId);
      pendingSwapTargetAdmin.delete(userId);
      pendingPlanEditId.delete(userId);
      pendingPlanCreateTier.delete(userId);
      if (!isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔒 Boşqaruv paneliga kiriş uçun Owner «Jamoa va Adminlar» bölimiga uşbu ID raqamingizni qöşişi kerak:\n\n<code>${userId}</code>`,
          parse_mode: "HTML",
        });
        return;
      }
      await sendAdminHome(token, chatId, userId, isPersonalBot, blueprint);
      return;
    }

    if (
      normTextRaw === normalizeUzbekForMatch("❌ Bekor qilish") ||
      normTextRaw === normalizeUzbekForMatch("Bekor qilish") ||
      normTextRaw === normalizeUzbekForMatch("✅ Yakunlash") ||
      normTextRaw === normalizeUzbekForMatch("Yakunlash")
    ) {
      const prevMode = userDialogModes.get(mKey) ?? "idle";
      userDialogModes.set(mKey, "idle");
      setSozlashSessionActive(userId, false);
      pendingAdminCategoryId.delete(userId);
      pendingAdminVideo.delete(userId);
      pendingAdminVideoQueue.delete(userId);
      pendingAdminPosterFileId.delete(userId);
      pendingPaymentPlanId.delete(userId);
      pendingBotExtPayment.delete(userId);
      pendingSlotTarget.delete(userId);
      pendingBroadcastDraft.delete(userId);
      pendingVipTargetUser.delete(userId);
      pendingSwapTargetAdmin.delete(userId);
      pendingPlanEditId.delete(userId);
      pendingPlanCreateTier.delete(userId);
      pendingStaffMessageTarget.delete(userId);
      pendingStaffRequestId.delete(userId);
      pendingUserReplyStaffId.delete(userId);

      if (
        staffMember &&
        (prevMode === "admin_team_add" || prevMode === "admin_transfer_owner" || prevMode === "admin_team_swap")
      ) {
        await sendAdminTeamMenu(token, chatId, staffMember.role, blueprint);
        return;
      }
      if (staffMember && prevMode === "admin_channel_add") {
        await sendAdminChannelsMenu(token, chatId, staffMember.role);
        return;
      }
      if (staffMember && (prevMode === "admin_edit_plan" || prevMode === "admin_add_plan")) {
        await sendAdminPlansEditMenu(token, chatId);
        return;
      }
      if (staffMember && (prevMode === "admin_grant_vip" || prevMode === "admin_revoke_vip" || prevMode === "admin_revoke_vip_tier" || prevMode === "admin_revoke_premium_tier" || prevMode === "admin_edit_card" || prevMode === "admin_edit_bank")) {
        await sendAdminVipHub(token, chatId);
        return;
      }
      if (staffMember && prevMode === "admin_batch_episodes") {
        await sendAdminCatalogToolsMenu(token, chatId);
        return;
      }
      if (staffMember && (prevMode.startsWith("admin_") || prevMode === "founder_add_target" || prevMode === "founder_allow_add")) {
        await sendAdminHome(token, chatId, userId, isPersonalBot, blueprint);
        return;
      }
      if (prevMode === "ai_chat") {
        await sendAiHubMenu(token, chatId, userId, isStaff);
        return;
      }
      if (prevMode === "awaiting_request" || prevMode === "awaiting_admin_message" || prevMode === "awaiting_bot_token") {
        await sendUserProfileHub({ token, chatId, userId, userRecord, staffMember: staffMember ?? null, blueprint });
        return;
      }
      if (prevMode === "awaiting_payment_receipt" || prevMode === "awaiting_bot_payment_receipt") {
        await sendPremiumMenu(token, chatId, userId, blueprint);
        return;
      }

      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "Bekor qilindi. <b>CINEROVA Asosiy Menyusi</b>dasiz:",
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    // Dynamic bot pages (/instagram, reply keyboard page buttons, etc.) & custom modules
    const dynamicPage = getBotPageBySlugOrCommand(textRaw);
    if (dynamicPage) {
      userDialogModes.set(mKey, "idle");
      await sendBotPage(token, chatId, dynamicPage);
      return;
    }
    const dynamicMod = getBotBehaviors().customModules.find(
      (m) => m.isActive && m.command && m.command.toLowerCase() === textRaw.toLowerCase()
    );
    if (dynamicMod) {
      userDialogModes.set(mKey, "idle");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: dynamicMod.replyHtml,
        parse_mode: "HTML",
      });
      return;
    }

    const behaviorsForMenu = getBotBehaviors();
    const ovRevNorm = new Map(
      Object.entries(behaviorsForMenu.buttonOverrides || {}).map(([k, v]) => [
        normalizeUzbekForMatch(v),
        normalizeUzbekForMatch(k),
      ])
    );
    const stripMenuSymbols = (s: string) =>
      s.replace(/^(?:[^\p{L}\p{N}]|\uFE0F|\u200D)+\s*/u, "").trim();
    const canonicalMenuNorm = ovRevNorm.get(normTextRaw) || normTextRaw;
    const strippedMenuNorm = stripMenuSymbols(canonicalMenuNorm);
    const MENU_CANONICAL_MAP = new Map<string, string>([
      [normalizeUzbekForMatch("🔎 Qidiriş"), "🔎 Qidiriş"],
      [normalizeUzbekForMatch("🔎 Kod / Nom qidiriş"), "🔎 Qidiriş"],
      [normalizeUzbekForMatch("🔎 Kino qidirish"), "🔎 Qidiriş"],
      [normalizeUzbekForMatch("🎬 Katalog"), "🎬 Katalog"],
      [normalizeUzbekForMatch("🎬 Katalog (Filmlar)"), "🎬 Katalog"],
      [normalizeUzbekForMatch("🎬 Kino katalogi"), "🎬 Katalog"],
      [normalizeUzbekForMatch("🆕 Premyeralar"), "🆕 Yangilar"],
      [normalizeUzbekForMatch("🆕 Yangilar"), "🆕 Yangilar"],
      [normalizeUzbekForMatch("🆕 Yangilari"), "🆕 Yangilar"],
      [normalizeUzbekForMatch("🔥 Eng maşhurlar"), "🔥 Eng maşhurlar"],
      [normalizeUzbekForMatch("🔥 Eng maşhurlari"), "🔥 Eng maşhurlar"],
      [normalizeUzbekForMatch("❤️ Sevimlilar"), "❤️ Sevimlilar"],
      [normalizeUzbekForMatch("📜 Ko‘rish tarixi"), "📜 Köriş tarixi"],
      [normalizeUzbekForMatch("👑 Premium"), "👑 Premium"],
      [normalizeUzbekForMatch("👑 Premium obuna"), "👑 Premium"],
      [normalizeUzbekForMatch("👑 Premium imkoniyatlar"), "👑 Premium"],
      [normalizeUzbekForMatch("📝 Kino buyurtma"), "📝 Kino buyurtma"],
      [normalizeUzbekForMatch("🤖 Shaxsiy bot ochish"), "🤖 Şaxsiy bot oçiş"],
      [normalizeUzbekForMatch("🤖 Kino bot yaratish"), "🤖 Şaxsiy bot oçiş"],
      [normalizeUzbekForMatch("🤖 AI Yordamchi"), "🤖 AI Yordamçi"],
      [normalizeUzbekForMatch("👤 Profil va Aloqa"), "👤 Profil va Aloqa"],
      [normalizeUzbekForMatch("👤 Profilim va Hisob"), "👤 Profil va Aloqa"],
      [normalizeUzbekForMatch("👤 Profilim"), "👤 Profil va Aloqa"],
      [normalizeUzbekForMatch("📊 Statistika"), "📊 Statistika"],
      [normalizeUzbekForMatch("📜 Buyruqlar jadvali"), "📜 Buyruqlar jadvali"],
      [normalizeUzbekForMatch("Buyruqlar jadvali"), "📜 Buyruqlar jadvali"],
      [normalizeUzbekForMatch("♟ Öyinlar va Çat"), "♟ Öyinlar va Çat"],
      [normalizeUzbekForMatch("♟ O'yinlar va Chat"), "♟ Öyinlar va Çat"],
      [normalizeUzbekForMatch("🎮 O'yinlar va Chat"), "♟ Öyinlar va Çat"],
      [normalizeUzbekForMatch("O'yinlar"), "♟ Öyinlar va Çat"],
      [normalizeUzbekForMatch("✨ İmkoniyatlar"), "✨ İmkoniyatlar"],
      [normalizeUzbekForMatch("✨ Imkoniyatlar"), "✨ İmkoniyatlar"],
      [normalizeUzbekForMatch("✨ İmkomiyatlar"), "✨ İmkoniyatlar"],
      [normalizeUzbekForMatch("Imkoniyatlar"), "✨ İmkoniyatlar"],
      [normalizeUzbekForMatch("🎁 Referal (VIP)"), "🎁 Referal (VIP)"],
      [normalizeUzbekForMatch("Referal (VIP)"), "🎁 Referal (VIP)"],
      [normalizeUzbekForMatch("🎁 Referal"), "🎁 Referal (VIP)"],
      [normalizeUzbekForMatch("Referal"), "🎁 Referal (VIP)"],
      [normalizeUzbekForMatch("Bepul VIP"), "🎁 Referal (VIP)"],
      [normalizeUzbekForMatch("ℹ️ Yordam va Aloqa"), "ℹ️ Yordam va Aloqa"],
      [normalizeUzbekForMatch("⚙️ Sozlamalar"), "ℹ️ Yordam va Aloqa"],
    ]);
    // Also index stripped text (without emoji) so seasonal/holiday decorated buttons route identically
    const MENU_STRIPPED_MAP = new Map<string, string>();
    for (const [k, v] of MENU_CANONICAL_MAP.entries()) {
      const sk = stripMenuSymbols(k);
      if (sk && !MENU_STRIPPED_MAP.has(sk)) MENU_STRIPPED_MAP.set(sk, v);
    }
    const resolvedCanonical =
      MENU_CANONICAL_MAP.get(canonicalMenuNorm) || MENU_STRIPPED_MAP.get(strippedMenuNorm);
    const canonicalTextRaw = resolvedCanonical || textRaw;

    if (resolvedCanonical) {
      userDialogModes.set(mKey, "idle");
      setSozlashSessionActive(userId, false);
    }

    // Secret Founder Backup & Restore Commands (/backup, /zaxira, /restore, /tiklash)
    const backupCmdMatch = textRaw.match(/^\/(?:backup|zaxira)(?:@\w+)?$/i);
    if (backupCmdMatch) {
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Noma’lum buyruq. Asosiy menyudan foydalaning.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "⏳ Zaxira nusxa tayyorlanmoqda...",
      });
      const stBefore = getCloudBackupStatus();
      let cloudLine = "☁️ PostgreSQL bulut: <b>ulanmagan</b> (<code>DATABASE_URL</code> qöşilmagan)";
      if (stBefore.cloudConfigured) {
        const syncRes = await syncSnapshotToCloud({ force: true });
        if (syncRes.synced) {
          cloudLine = `☁️ PostgreSQL bulut: <b>sinxronlandi</b> (${((syncRes.sizeBytes || 0) / 1024).toFixed(1)} KB)`;
        } else if (syncRes.error) {
          cloudLine = `⚠️ PostgreSQL bulut xatosi: <code>${escapeHtml(syncRes.error.slice(0, 120))}</code>`;
        } else {
          cloudLine = "☁️ PostgreSQL bulut: <b>faol</b>";
        }
      }
      const tgRes = await sendTelegramDatabaseBackup({
        token,
        chatId,
        reason: "Qölda olingan zaxira",
      });
      if (!tgRes.ok) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text: `⚠️ Telegram zaxira yuborilmadi: <code>${escapeHtml(tgRes.error || "xato")}</code>\n${cloudLine}`,
        });
        return;
      }
      const stAfter = getCloudBackupStatus();
      const lastCloudLabel = stAfter.lastCloudSyncAt
        ? formatTashkentDateTime(new Date(stAfter.lastCloudSyncAt))
        : "—";
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `✅ <b>Zaxira nusxa yuborildi!</b>\n` +
          `${cloudLine}\n` +
          `🕒 Oxirgi bulut sinxron: <b>${lastCloudLabel}</b>\n` +
          `📅 Oxirgi kunlik Telegram zaxira: <b>${stAfter.lastTelegramBackupDate || "—"}</b>`,
      });
      return;
    }

    const fndRestoreCmdMatch = textRaw.match(/^\/(?:founder_restore|savat)(?:@\w+)?$/i);
    if (fndRestoreCmdMatch) {
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        return;
      }
      await sendFounderTrashOrRestoreMenu(token, chatId, /^\/founder_restore/i.test(textRaw) ? "restore" : "hub");
      return;
    }

    const restoreCmdMatch = textRaw.match(/^\/(?:restore|tiklash)(?:@\w+)?$/i);
    if (restoreCmdMatch) {
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Noma’lum buyruq. Asosiy menyudan foydalaning.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      const repliedDoc = update.message.reply_to_message?.document;
      if (!repliedDoc?.file_id) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text:
            `↩️ Bazani tiklaş uçun:\n` +
            `• Avval yuborilgan <code>cinerova_backup_...db</code> faylga <b>javoban (Reply)</b> <code>/restore</code> yozing,\n` +
            `• yoki <code>.db</code> faylni izohiga <code>/restore</code> deb yuboring.`,
        });
        return;
      }
      const waitMsg = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
        chat_id: chatId,
        text: "⏳ Zaxira fayl tekşirilmoqda va baza tiklanmoqda...",
      });
      try {
        const fileInfo = await callTelegramWithToken<{ file_path?: string; file_size?: number }>(
          token,
          "getFile",
          { file_id: repliedDoc.file_id }
        );
        if (!fileInfo?.file_path) {
          throw new Error("Telegram fayl manzilini bermadi.");
        }
        if ((fileInfo.file_size || 0) > 25 * 1024 * 1024) {
          throw new Error("Fayl hajmi 25 MB dan katta.");
        }
        const dlRes = await fetch(`https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`);
        if (!dlRes.ok) {
          throw new Error(`Faylni yuklab olişda xato (HTTP ${dlRes.status}).`);
        }
        const buf = Buffer.from(await dlRes.arrayBuffer());
        const restored = await restoreDatabaseFromBuffer(buf);
        if (!restored.ok) {
          throw new Error(restored.error || "Bazani tiklab bölmadi.");
        }
        const cloudNote = restored.cloudSynced
          ? "\n☁️ Bulut (PostgreSQL) ham yangilandi."
          : "";
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text:
            `✅ <b>Baza muvaffaqiyatli tiklandi!</b>\n\n` +
            `👥 Foydalanuvçilar: <b>${restored.usersCount ?? 0}</b>\n` +
            `🎬 Kinolar/seriallar: <b>${restored.moviesCount ?? 0}</b>${cloudNote}`,
        });
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ Tiklaş amalga oşmadi: ${err instanceof Error ? err.message : String(err)}`,
        });
      } finally {
        if (waitMsg?.message_id) {
          await callTelegramWithToken(token, "deleteMessage", {
            chat_id: chatId,
            message_id: waitMsg.message_id,
          }).catch(() => {});
        }
      }
      return;
    }

    // Secret Founder Commands (/founder, /founderadd) — strictly blocked on personal bots
    const founderCmdMatch = textRaw.match(/^\/founder(?:@\w+)?(?:\s+(.*))?$/i);
    if (founderCmdMatch) {
      scheduleTelegramAutoDelete(token, chatId, update.message.message_id, 5 * 60_000);
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Noma’lum buyruq. Asosiy menyudan foydalaning.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      const fArg = normalizeUzbekForMatch((founderCmdMatch[1] || "").trim());
      userDialogModes.set(mKey, "idle");
      if (fArg === "owner" || fArg === "admin" || fArg === "vip" || fArg === "user") {
        setFounderStealthRole({
          founderId: userId,
          role: fArg,
        });
        setFounderElevation(userId, false);
        const nowStaff = Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint));
        const label =
          fArg === "owner"
            ? "👑 Owner"
            : fArg === "admin"
              ? "🛡 Admin"
              : fArg === "vip"
                ? "💎 VIP"
                : "👤 Oddiy foydalanuvçi";
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `🎭 Yaşirin rolingiz yangilandi: <b>${label}</b>.\nMaxfiy nazoratni qayta yoqiş uçun: <code>/founder</code>`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(nowStaff, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      setFounderElevation(userId, true);
      await sendFounderStealthHub(token, chatId, userId, 10 * 60_000);
      return;
    }

    const founderAddMatch = textRaw.match(/^\/founderadd(?:@\w+)?(?:\s+(.*))?$/i);
    if (founderAddMatch) {
      scheduleTelegramAutoDelete(token, chatId, update.message.message_id, 5 * 60_000);
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Noma’lum buyruq. Asosiy menyudan foydalaning.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      const arg = (founderAddMatch[1] || "").trim();
      if (arg) {
        const { targetUser, customName } = parseStaffTargetInput(
          arg,
          update.message.forward_from
        );
        if (!targetUser) {
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Foydalanuvçi topilmadi. Botga /start bosgan şaxsning <code>@username</code> ini yoki Telegram ID sini kiriting.",
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "cancel_mode" }]],
            },
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
          return;
        }
        try {
          const res = transferTrueFounder({
            actorId: userId,
            targetTelegramUserId: targetUser.id,
            targetName: customName || targetUser.name,
            targetUsername: targetUser.username,
          });
          userDialogModes.set(mKey, "idle");
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.newFounder.telegramUserId,
            text: "🛡 Sizga tizimning maxfiy <b>FOUNDER</b> vakolati ötkazildi! Faollaştiriş uçun <code>/founder</code> buyruğini yuboring.",
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(true, false, res.newFounder.telegramUserId),
          }).catch(() => undefined);
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `✅ Founder vakolati <b>${escapeHtml(res.newFounder.name)}</b> (ID: <code>${res.newFounder.telegramUserId}</code>${res.newFounder.username ? `, ${escapeHtml(res.newFounder.username)}` : ""}) ga ötkazildi!`,
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(
              Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint)),
              isPersonalBot,
              userId
            ),
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        } catch (err) {
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Founderni ötkazib bölmadi.")}`,
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        }
        return;
      }
      userDialogModes.set(mKey, "founder_add_target");
      const candidateRows = buildTeamCandidateRows("fnd:add_pick", [userId]);
      const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "🔄 <b>Yangi Founder tayinlaş (/founderadd)</b>",
          "",
          "Yangi Founder qilinadigan şaxsni quyidan tanlang YOKI uning <code>@username</code> ini / Telegram ID sini yuboring (yoxud xabarini forward qiling):",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            ...candidateRows,
            [{ text: "❌ Bekor qiliş", callback_data: "cancel_mode" }],
          ],
        },
      });
      scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
      return;
    }

    // /add command — lets administrators bind/update their @username & public admin contact link
    const addCmdMatch = textRaw.match(/^\/add(?:@\w+)?(?:\s+(.*))?$/i);
    if (addCmdMatch) {
      if (!staffMember) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 /add buyruği faqat bot administratorlari uçun.",
        });
        return;
      }
      const arg = (addCmdMatch[1] || "").trim();
      const targetAddMatch = arg.match(/^(\d{5,15})\s+@?([a-zA-Z0-9_]{4,32})(?:\s+(.+))?$/);
      if (targetAddMatch && (staffMember.role === "founder" || staffMember.role === "owner")) {
        const tId = Number(targetAddMatch[1]);
        const tHandle = `@${targetAddMatch[2]}`;
        const tName = targetAddMatch[3]?.trim();
        if (!isPersonalBot && tId === getTrueFounderUserId() && staffMember.role !== "founder") {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "🔒 Bu foydalanuvçini tahrirlab bölmaydi.",
          });
          return;
        }
        try {
          if (isPersonalBot && blueprint?.id) {
            const existingBotStaff = getBotTeamMemberByTelegramId(blueprint.id, tId);
            if (!existingBotStaff) {
              addOrUpdateBotTeamMember(blueprint.id, {
                telegramUserId: tId,
                name: tName || findUserByIdOrUsername(String(tId))?.name || `Admin ${tId}`,
                username: tHandle,
                role: "admin",
                actorName: staffMember.name,
              });
            }
            const updated = updateStaffUsername(tId, tHandle, blueprint.id);
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: `✅ Administrator havolasi saqlandi!\n👤 Admin: <b>${escapeHtml(updated.member.name)}</b> (<code>${tId}</code>)\n🔗 Telegram: ${escapeHtml(updated.member.username || tHandle)}\n🌐 Bot aloqa linki: ${escapeHtml(updated.supportHandle || tHandle)}`,
              parse_mode: "HTML",
            });
          } else {
            const existingStaff = getTeamMemberByTelegramId(tId);
            if (!existingStaff) {
              addOrUpdateTeamMember({
                telegramUserId: tId,
                name: tName || findUserByIdOrUsername(String(tId))?.name || `Admin ${tId}`,
                username: tHandle,
                role: "admin",
                actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
              });
            }
            const updated = updateStaffUsername(tId, tHandle);
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: `✅ Administrator havolasi saqlandi!\n👤 Admin: <b>${escapeHtml(updated.member.name)}</b> (<code>${tId}</code>)\n🔗 Telegram: ${escapeHtml(updated.member.username || tHandle)}\n🌐 Bot aloqa linki: ${escapeHtml(updated.supportHandle || tHandle)}`,
              parse_mode: "HTML",
            });
          }
        } catch (err) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Havolani saqlab bölmadi.")}`,
          });
        }
        return;
      }

      if (arg) {
        try {
          const res = updateStaffUsername(userId, arg, isPersonalBot ? blueprint?.id : undefined);
          userDialogModes.set(mKey, "idle");
          const linkTarget = (res.supportHandle || res.member.username || arg).replace(/^@/, "");
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `✅ Sizning administrator havolangiz yangilandi: <b>${escapeHtml(res.member.username || "")}</b>\n🔗 Botdagi faol admin linki: https://t.me/${escapeHtml(linkTarget)}`,
            parse_mode: "HTML",
          });
        } catch (err) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Username noto‘g‘ri.")}`,
          });
        }
        return;
      }

      userDialogModes.set(mKey, "admin_set_username");
      const quickBtns: Array<Array<Record<string, string>>> = [];
      if (username) {
        quickBtns.push([
          { text: `✅ @${username} ni qöyiş`, callback_data: "adm:use_my_uname" },
        ]);
      }
      quickBtns.push([{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "🔗 <b>Admin aloqa linki (/add)</b>",
          "",
          "Botdagi «💬 Administratorga yoziş» tugmasi sizga ulanişi uçun faqat Telegram <b>@username</b> ingizni yuboring (masalan: <code>@alisher_uz</code> yoki <code>alisher_uz</code>).",
          "",
          "<i>Boshqa heç narsa kerak emas — şuning özi yetarli!</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: quickBtns },
      });
      return;
    }

    // Exclusive AI /sozlash command (Founder & Owner only; handled strictly by AI)
    const isSozlashCommand = /^\/sozlash(?:@\w+)?(?:\s|$)/i.test(textRaw);
    if (isSozlashCommand) {
      if (!staffMember || (staffMember.role !== "founder" && staffMember.role !== "owner")) {
        userDialogModes.set(mKey, "idle");
        setSozlashSessionActive(userId, false);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 /sozlash buyruği faqat Owner vakolati bilan AI orqali işlaydi.",
        });
        return;
      }
      const replyImg = await downloadReplyPhotoIfNeeded(token, update.message);
      const aiRes = await withTypingIndicator(token, chatId, () =>
        runUnifiedAiTurn({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          message: textRaw,
          forceSozlashMode: true,
          replyTo: replyCtx,
          currentMenu: describeCurrentNavMenu(botKey, userId, activeMode),
          imageBase64: replyImg?.base64,
          imageMimeType: replyImg?.mimeType,
          isPersonalBot,
          personalBotId: blueprint?.id,
        })
      );
      userDialogModes.set(mKey, aiRes.sozlashActive ? "sozlash_ai" : "idle");
      await sendAiResponseToTelegram(token, chatId, aiRes);
      return;
    }

    if (/^\/ai(?:@\w+)?$/i.test(textRaw) || canonicalTextRaw === "🤖 AI Yordamçi") {
      userDialogModes.set(mKey, "ai_chat");
      await sendAiHubMenu(token, chatId, userId, isStaff);
      return;
    }

    const activeMode = userDialogModes.get(mKey) ?? "idle";

    if (
      activeMode === "founder_add_target" &&
      !isPersonalBot &&
      (isTrueFounder(userId) || isAuthorizedFounderId(userId))
    ) {
      userDialogModes.set(mKey, "idle");
      scheduleTelegramAutoDelete(token, chatId, update.message.message_id, 5 * 60_000);
      const { targetUser, customName } = parseStaffTargetInput(
        textRaw,
        update.message.forward_from
      );
      if (!targetUser) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Foydalanuvçi topilmadi. Botga /start bosgan şaxsning <code>@username</code> ini yoki Telegram ID sini kiriting:",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "cancel_mode" }]],
          },
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      try {
        const res = transferTrueFounder({
          actorId: userId,
          targetTelegramUserId: targetUser.id,
          targetName: customName || targetUser.name,
          targetUsername: targetUser.username,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: res.newFounder.telegramUserId,
          text: "🛡 Sizga tizimning maxfiy <b>FOUNDER</b> vakolati ötkazildi! Faollaştiriş uçun <code>/founder</code> buyruğini yuboring.",
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(true, false, res.newFounder.telegramUserId),
        }).catch(() => undefined);
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Founder vakolati <b>${escapeHtml(res.newFounder.name)}</b> (ID: <code>${res.newFounder.telegramUserId}</code>${res.newFounder.username ? `, ${escapeHtml(res.newFounder.username)}` : ""}) ga ötkazildi!`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(
            Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint)),
            isPersonalBot,
            userId
          ),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
      } catch (err) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Founderni ötkazib bölmadi.")}`,
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
      }
      return;
    }

    if (
      activeMode === "founder_allow_add" &&
      !isPersonalBot &&
      (isTrueFounder(userId) || isAuthorizedFounderId(userId))
    ) {
      userDialogModes.set(mKey, "idle");
      scheduleTelegramAutoDelete(token, chatId, update.message.message_id, 5 * 60_000);
      const rawNum = Number(textRaw.trim());
      const parsed =
        Number.isInteger(rawNum) && rawNum > 0
          ? { id: rawNum }
          : parseStaffTargetInput(textRaw, update.message.forward_from).targetUser;
      if (!parsed || !Number.isInteger(parsed.id) || parsed.id <= 0) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Töri raqamli Telegram ID kiriting (masalan: <code>8744954482</code>):",
          parse_mode: "HTML",
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      try {
        addAuthorizedFounderId(userId, parsed.id);
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <code>${parsed.id}</code> Founder ruxsatlar röyxatiga qöşildi.`,
          parse_mode: "HTML",
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        await sendFounderStealthHub(token, chatId, userId, 10 * 60_000);
      } catch (err) {
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Qöşib bölmadi.")}`,
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
      }
      return;
    }

    if (activeMode === "sozlash_ai") {
      if (!staffMember || (staffMember.role !== "founder" && staffMember.role !== "owner")) {
        userDialogModes.set(mKey, "idle");
        setSozlashSessionActive(userId, false);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 /sozlash buyruği faqat Owner vakolati bilan AI orqali işlaydi.",
        });
        return;
      }
      const replyImg = await downloadReplyPhotoIfNeeded(token, update.message);
      const aiRes = await withTypingIndicator(token, chatId, () =>
        runUnifiedAiTurn({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          message: textRaw,
          forceSozlashMode: true,
          replyTo: replyCtx,
          currentMenu: describeCurrentNavMenu(botKey, userId, activeMode),
          imageBase64: replyImg?.base64,
          imageMimeType: replyImg?.mimeType,
          isPersonalBot,
          personalBotId: blueprint?.id,
        })
      );
      userDialogModes.set(mKey, aiRes.sozlashActive ? "sozlash_ai" : "idle");
      await sendAiResponseToTelegram(token, chatId, aiRes);
      return;
    }

    if (activeMode === "ai_chat" || /^\/ai(?:@\w+)?\s+/i.test(textRaw)) {
      const queryText = textRaw.replace(/^\/ai(?:@\w+)?\s+/i, "").trim();
      const replyImg = await downloadReplyPhotoIfNeeded(token, update.message);
      const aiRes = await withTypingIndicator(token, chatId, () =>
        runUnifiedAiTurn({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          message: queryText,
          openChatMode: true,
          replyTo: replyCtx,
          currentMenu: describeCurrentNavMenu(botKey, userId, activeMode),
          imageBase64: replyImg?.base64,
          imageMimeType: replyImg?.mimeType,
          isPersonalBot,
          personalBotId: blueprint?.id,
        })
      );
      if (aiRes.sozlashActive) {
        userDialogModes.set(mKey, "sozlash_ai");
      }
      await sendAiResponseToTelegram(token, chatId, {
        ...aiRes,
        showExitAiButton: true,
      });
      return;
    }

    if (activeMode === "awaiting_report_reason") {
      userDialogModes.set(mKey, "idle");
      const targetCode = pendingReportCode.get(userId);
      pendingReportCode.delete(userId);
      const rep = createUserReport({
        userId,
        userName: username ? `${firstName} (@${username})` : firstName,
        movieCode: targetCode,
        reason: textRaw,
      });
      if (isPersonalBot && blueprint?.id) {
        const owners = resolveDefaultStaffRecipients(blueprint);
        for (const oid of owners) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: oid,
            text: `⚠️ <b>Yangi kino şikoyati</b>\n\n🎬 Kod: <code>${escapeHtml(targetCode || "?")}</code>\n👤 ${escapeHtml(rep.userName)}: ${escapeHtml(rep.reason)}`,
            parse_mode: "HTML",
          }).catch(() => undefined);
        }
      } else {
        await notifyFounderCriticalAlert(
          "Yangi kino shikoyati",
          `${targetCode || "?"} bo‘yicha ${rep.userName}: ${rep.reason}`
        );
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "✅ Shikoyatingiz qabul qilindi va mas’ul administratorga yuborildi. Rahmat!",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (activeMode === "awaiting_request") {
      userDialogModes.set(mKey, "idle");
      const senderLabel = username ? `${firstName} (@${username})` : firstName;
      const reqItem = addMovieRequest(
        userId,
        username ? `@${username}` : firstName,
        textRaw
      );
      await notifyMovieRequestToStaff(token, reqItem, senderLabel, blueprint);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Buyurtmangiz qabul qilindi va darhol administratorga yuborildi: «${escapeHtml(textRaw)}».\n\nTez orada sizga javob beriladi!`,
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (activeMode === "awaiting_bot_token") {
      if (isPersonalBot) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Şaxsiy bot yaratiş faqat asosiy botda amalga oşiriladi.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      const candidateTok = textRaw.trim();
      try {
        const verified = await verifyTelegramBotToken(candidateTok);
        const created = createPersonalBotRecord({
          ownerUserId: userId,
          ownerName: username ? `${firstName} (@${username})` : firstName,
          botName: verified.firstName,
          botUsername: verified.username,
          rawToken: candidateTok,
        });
        userDialogModes.set(mKey, "idle");
        void startPersonalBotWorker(created, candidateTok);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            `🎉 <b>Tabriklaymiz!</b>`,
            `🤖 <b>${escapeHtml(created.botName)}</b> (${escapeHtml(created.botUsername)}) muvaffaqiyatli ulandi va <b>90 kun</b> muddatga işga tuşirildi!`,
            "",
            `📅 Tugash sanasi: <b>${new Date(created.expiresAt).toLocaleDateString("uz-UZ")}</b>`,
            "<i>Endi botingizni quyidagi menyu orqali boşqarişingiz mumkin.</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: `⚙️ ${created.botUsername} boşqaruvi`, callback_data: `mybot:${created.id}` }],
              [{ text: "🤖 Şaxsiy botlarim", callback_data: "menu:personal_bots" }],
            ],
          },
        });
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Bot tokeni tasdiqlanmadi.")}\n\n@BotFather dan olingan haqiqiy tokenni qayta yuboring yoki bekor qiling:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "menu:personal_bots" }]],
          },
        });
      }
      return;
    }

    if (activeMode === "admin_set_username" && isStaff) {
      try {
        const res = updateStaffUsername(userId, textRaw, isPersonalBot ? blueprint?.id : undefined);
        userDialogModes.set(mKey, "idle");
        const linkTarget = (res.supportHandle || res.member.username || "").replace(/^@/, "");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Sizning administrator havolangiz yangilandi: <b>${escapeHtml(res.member.username || "")}</b>\n🔗 Botdagi faol admin linki: https://t.me/${escapeHtml(linkTarget)}`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Username noto‘g‘ri.")}\nMasalan: <code>@alisher_uz</code>`,
          parse_mode: "HTML",
        });
      }
      return;
    }

    if (
      activeMode === "admin_edit_card" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const cleaned = textRaw.trim();
      if (cleaned.length < 8) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Karta raqami va egasining ismini töliq yozing (masalan: <code>8600 1234 5678 9012 (Ali V.)</code>):",
          parse_mode: "HTML",
        });
        return;
      }
      if (!isPersonalBot && staffMember.role !== "founder" && isLockedByFounder("settings:paymentCardInfo")) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🛡 Tölov kartasi tizim qoidasi bilan himoyalangan.",
        });
        return;
      }
      userDialogModes.set(mKey, "idle");
      const synced = applyQuickCardUpdateToSettings(cleaned);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Yangi tölov kartasi bazada saqlandi va faollaştirildi:\n🏦 <b>${escapeHtml(synced.updatedCard.label)}</b>\n💳 <code>${escapeHtml(synced.updatedCard.cardNumber || "")}</code> (${escapeHtml(synced.updatedCard.holderName || "CINEROVA")})`,
        parse_mode: "HTML",
      });
      await sendAdminVipHub(token, chatId);
      return;
    }

    if (
      activeMode === "admin_edit_bank" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const bankId = pendingBankEditId.get(userId);
      pendingBankEditId.delete(userId);
      userDialogModes.set(mKey, "idle");
      const slot: "national" | "visa" | undefined =
        bankId === "visa" ? "visa" : bankId === "national" ? "national" : undefined;
      const parts = textRaw.split("|").map((p) => p.trim()).filter(Boolean);
      if (parts.length === 0) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Karta raqamini yuboring (masalan: <code>8600 1234 5678 9012 | Ali V.</code>).",
          parse_mode: "HTML",
        });
        return;
      }
      const synced = applyQuickCardUpdateToSettings(
        parts.slice(0, 2).join(" | "),
        slot
      );
      if (parts[2]) {
        const nextMethods = synced.methods.map((m) =>
          m.id === synced.updatedCard.id ? { ...m, paymentLink: parts[2] } : m
        );
        updateBotSettings({ bankMethods: nextMethods });
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ <b>${escapeHtml(synced.updatedCard.label)}</b> ma’lumotlari yangilandi va bazada faollaştirildi!\n💳 <code>${escapeHtml(synced.updatedCard.cardNumber || "")}</code> (${escapeHtml(synced.updatedCard.holderName || "CINEROVA")})`,
        parse_mode: "HTML",
      });
      await sendAdminBankMethodsMenu(token, chatId);
      return;
    }

    if (
      activeMode === "admin_edit_plan" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const planId = pendingPlanEditId.get(userId);
      pendingPlanEditId.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (!planId) {
        await sendAdminPlansEditMenu(token, chatId);
        return;
      }
      const parts = textRaw.split("|").map((p) => p.trim()).filter(Boolean);
      let nextPrice: number | undefined;
      let nextDays: number | undefined;
      let nextName: string | undefined;
      let nextTier: "vip" | "premium" | undefined;

      for (const part of parts) {
        const low = part.toLowerCase();
        if (low === "vip" || low === "premium") {
          nextTier = low as "vip" | "premium";
          continue;
        }
        if (/^\d[\d\s.,]*$/.test(part)) {
          const val = Number(part.replace(/[^\d]/g, ""));
          if (val >= 1000 && nextPrice === undefined) {
            nextPrice = val;
          } else if (val > 0 && val < 1000 && nextDays === undefined) {
            nextDays = val;
          } else if (val > 0 && nextPrice === undefined) {
            nextPrice = val;
          }
          continue;
        }
        if (!nextName) nextName = part;
      }

      if (!nextPrice && !nextDays && !nextName && !nextTier) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Narx yoki ma’lumotni yuboring (masalan: <code>35000</code> yoki <code>35000 | 30 | VIP 1 oy</code>).",
          parse_mode: "HTML",
        });
        return;
      }
      const updated = updateVipPlanDetails(planId, {
        ...(nextPrice !== undefined ? { priceUzs: nextPrice } : {}),
        ...(nextDays !== undefined ? { durationDays: nextDays } : {}),
        ...(nextName ? { name: nextName } : {}),
        ...(nextTier ? { tier: nextTier } : {}),
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: updated
          ? `✅ Tarif yangilandi: ${updated.tier === "vip" ? "👑 VIP" : "⭐ Premium"} · <b>${escapeHtml(updated.name)}</b> — <b>${updated.priceUzs.toLocaleString("ru-RU")} söm</b> (${updated.durationDays} kun)`
          : "⚠️ Tarif topilmadi.",
        parse_mode: "HTML",
      });
      await sendAdminPlanDetailMenu(token, chatId, planId);
      return;
    }

    if (
      activeMode === "admin_add_plan" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const targetTier = pendingPlanCreateTier.get(userId) || "premium";
      pendingPlanCreateTier.delete(userId);
      userDialogModes.set(mKey, "idle");
      const parts = textRaw.split("|").map((p) => p.trim()).filter(Boolean);
      const priceDigits = Number((parts[0] || textRaw).replace(/[^\d]/g, ""));
      const daysDigits = parts[1] ? Number(parts[1].replace(/[^\d]/g, "")) : 30;
      const safeDays = Number.isFinite(daysDigits) && daysDigits > 0 ? daysDigits : 30;
      const customName =
        parts[2] ||
        `${targetTier === "vip" ? "VIP" : "Premium"} ${safeDays} kun`;
      if (!Number.isFinite(priceDigits) || priceDigits < 1000) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Yangi tarif narxini kiriting (kamida 1000 söm, masalan: <code>39000</code> yoki <code>39000 | 30 | Premium 1 oy</code>).",
          parse_mode: "HTML",
        });
        return;
      }
      const created = upsertVipPlan({
        name: customName,
        tier: targetTier,
        durationDays: safeDays,
        priceUzs: priceDigits,
        durationLabel: `${safeDays} kun`,
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Yangi tarif yaratildi: ${created.tier === "vip" ? "👑 VIP" : "⭐ Premium"} · <b>${escapeHtml(created.name)}</b> — <b>${created.priceUzs.toLocaleString("ru-RU")} söm</b> (${created.durationDays} kun)`,
        parse_mode: "HTML",
      });
      await sendAdminPlanDetailMenu(token, chatId, created.id);
      return;
    }

    if (
      activeMode === "admin_cat_wiz_name" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const cleanName = textRaw.trim();
      if (cleanName.length < 2) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Tugma nomini kiriting (kamida 2 ta belgi, masalan: <code>🎭 Drama</code>).",
          parse_mode: "HTML",
        });
        return;
      }
      const prev = pendingCatWizard.get(userId) || {};
      pendingCatWizard.set(userId, { ...prev, name: cleanName });
      userDialogModes.set(mKey, "admin_cat_wiz_desc");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `2/3-qadam: <b>«${escapeHtml(cleanName)}»</b> tugmasi nima maqsadda yaratilmoqda? Qisqa izoh yozing:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "⏭ İzohsiz davom etiş", callback_data: "adm:cat_wiz_skip_desc" }]],
        },
      });
      return;
    }

    if (
      activeMode === "admin_cat_wiz_desc" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const prev = pendingCatWizard.get(userId) || {};
      pendingCatWizard.set(userId, { ...prev, description: textRaw.trim() });
      userDialogModes.set(mKey, "idle");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `3/3-qadam: <b>«${escapeHtml(prev.name || "Yangi tugma")}»</b> köriniş holatini tanlang:`,
          `• İzoh: <i>${escapeHtml(textRaw.trim())}</i>`,
          prev.parentId ? `• Joylaşuvi: <b>«${escapeHtml(prev.parentId)}» içida</b>` : `• Joylaşuvi: <b>Asosiy katalog</b>`,
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "👁 Barçaga körinsin", callback_data: "adm_cat_wiz_fin:public" }],
            ...(!isPersonalBot
              ? [[{ text: "🙈 Yaşirin holatda (/maxfiy)", callback_data: "adm_cat_wiz_fin:hidden" }]]
              : []),
          ],
        },
      });
      return;
    }

    if (
      activeMode === "admin_cat_rename" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const targetId = pendingCatRenameId.get(userId);
      pendingCatRenameId.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (!targetId) return;
      const updated = renameCategory(targetId, textRaw.trim());
      if (updated) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Tugma nomi yangilandi: <b>${escapeHtml(updated.name)}</b>`,
          parse_mode: "HTML",
        });
      }
      await sendAdminCategoryButtonsMenu(token, chatId, isPersonalBot);
      return;
    }

    if (
      activeMode === "admin_movie_rename" &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const target = pendingMovieRenameTarget.get(userId);
      pendingMovieRenameTarget.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (!target) return;
      const newName = textRaw.replace(/\s+/g, " ").trim();
      if (!newName) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Film nomi böş bölişi mumkin emas.",
        });
        return;
      }
      const res = renameMovieOrEpisode({
        movieId: target.movieId,
        episodeId: target.episodeId,
        newTitle: newName,
        actorName: staffMember?.name || "Admin",
      });
      if (!res.movie) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Film topilmadi.",
        });
        return;
      }
      appendAiSessionTurn(
        userId,
        "assistant",
        `Film nomi yangilandi: «${res.movie.title}» (Kod: ${res.movie.code})`,
        { menuContext: `Film kartasi: ${res.movie.title} (Kod: ${res.movie.code})` }
      );
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Nom yangilandi!\n🎬 <b>${escapeHtml(res.episode ? res.episode.title : res.movie.title)}</b> (Kod: ${escapeHtml(res.movie.code)})`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "👁 Kartani ochiş", callback_data: `movie:${res.movie.code}` },
              { text: "✏️ Tahrirlaş", callback_data: `adm_edit:${res.movie.id}` },
            ],
          ],
        },
      });
      return;
    }

    if (activeMode === "admin_backup_channel" && staffMember && !isPersonalBot) {
      userDialogModes.set(mKey, "idle");
      const rawRef = textRaw.trim();
      if (!rawRef) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Iltimos, kanal @username, https://t.me/... havola yoki -100... ID kiriting.",
        });
        return;
      }
      const saved = setBackupExportConfig({ channelRef: rawRef });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Zaxira kanal saqlandi: <code>${escapeHtml(saved.channelRef)}</code>\n\nBotni uşbu kanalga <b>admin</b> qilib qöying va pastdagi «▶️ START — Eksportni boşlaş» tugmasini bosing.`,
        parse_mode: "HTML",
      });
      await sendAdminBackupHub(token, chatId);
      return;
    }

    if (activeMode === "awaiting_hidden_code") {
      if (isPersonalBot) {
        userDialogModes.set(mKey, "idle");
        return;
      }
      const hasUnlimited = Boolean(isStaff || isUserPremium(userId));
      if (!isHiddenSessionActive(mKey) && !hasUnlimited) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⏱ Maxfiy bölim 25 daqiqa ötgani uçun avtomatik yopildi. Qaytadan kiriş uçun /maxfiy buyruğini bosing.",
          reply_markup: {
            inline_keyboard: [[{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]],
          },
        });
        return;
      }
      const tier = getUserSubscriptionTier(userId);
      const sq = consumeHiddenSearchUse(userId, tier, Boolean(isStaff));
      if (!sq.allowed) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "🔎 <b>Kunlik maxfiy qidiruv limitingiz tugadi!</b>",
            "",
            `Siz bugun <b>${sq.limit}/${sq.limit}</b> ta qidiruvdan foydalandingiz.`,
            "Limitni oşiriş uçun <b>⭐ Premium (50/kun)</b> yoki <b>👑 VIP (250/kun)</b> tarifni faollaştiring.",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "👑 Premium / VIP tarifga ötiş", callback_data: "vip_info" }],
              [{ text: "⬅️ Maxfiy bölim", callback_data: "hidden:home" }],
            ],
          },
        });
        return;
      }
      const cleanCode = textRaw.replace(/^#/, "").trim();
      if (!isScopedHiddenCode(cleanCode)) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Maxfiy bölimda faqat <code>q1, q2, q3...</code> körinişidagi kodlardan foydalaning.",
          parse_mode: "HTML",
        });
        return;
      }
      const hMovie = getHiddenMovieByCode(cleanCode);
      if (!hMovie) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ <code>${escapeHtml(cleanCode)}</code> kodli maxfiy kontent topilmadi.`,
          parse_mode: "HTML",
        });
        return;
      }
      userDialogModes.set(mKey, "idle");
      await sendHiddenItemDetail(token, chatId, hMovie, isStaff);
      return;
    }

    if (activeMode === "awaiting_id_lookup") {
      if (textRaw === "⬅️ Bekor qiliş" || /^\/cancel$/i.test(textRaw)) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Asosiy menyuga qaytdingiz.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      const cleanArg = textRaw
        .replace(/^https?:\/\/(?:t\.me|telegram\.me)\//i, "")
        .replace(/^t\.me\//i, "")
        .split(/[?/]/)[0]
        .trim();
      if (!cleanArg) {
        await sendIdLookupPrompt(token, chatId);
        return;
      }
      const dbMatch = findUserByIdOrUsername(cleanArg);
      if (dbMatch && dbMatch.foundInDb) {
        const card = formatTelegramUserIdCard({
          id: dbMatch.id,
          firstName: dbMatch.name,
          username: dbMatch.username,
          sourceLabel: "Topilgan Telegram ID ma’lumoti",
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        });
        return;
      }
      const chatTarget = /^-?\d+$/.test(cleanArg)
        ? Number(cleanArg)
        : `@${cleanArg.replace(/^@/, "")}`;
      const chatInfo = await callTelegramWithToken<{
        id: number;
        first_name?: string;
        last_name?: string;
        title?: string;
        username?: string;
        type?: string;
      }>(token, "getChat", { chat_id: chatTarget }).catch(() => null);
      if (chatInfo?.id) {
        const card = formatTelegramUserIdCard({
          id: chatInfo.id,
          firstName: chatInfo.first_name || chatInfo.title || cleanArg,
          lastName: chatInfo.last_name,
          username: chatInfo.username,
          sourceLabel: "Telegram ID ma’lumoti",
          typeLabel: chatInfo.type,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `⚠️ <code>${escapeHtml(textRaw)}</code> Telegram Bot API orqali topilmadi.`,
          "<i>Telegram begona şaxsiy profillarni @username orqali oçiq bermaydi. Aniq ID ni oliş uçun pastdagi <b>«👤 Foydalanuvçi tanlaş (ID)»</b> tugmasini bosing yoki o‘sha odamdan xabar forward qiling!</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: buildIdLookupKeyboard(),
      });
      return;
    }

    if (activeMode === "awaiting_admin_message" || activeMode === "awaiting_user_reply") {
      userDialogModes.set(mKey, "idle");
      const preferredStaff = pendingUserReplyStaffId.get(userId);
      pendingUserReplyStaffId.delete(userId);
      await deliverUserMessageToStaff({
        token,
        userId,
        firstName,
        username,
        text: textRaw,
        preferredStaffId: preferredStaff,
        isReply: activeMode === "awaiting_user_reply",
        blueprint,
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text:
          activeMode === "awaiting_user_reply"
            ? "✅ Javobingiz administratorga yuborildi!"
            : "✅ Xabaringiz administratorga yuborildi. Tez orada javob beriladi!",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (activeMode === "admin_pick_msg_user" && isStaff) {
      const { targetUser } = parseStaffTargetInput(textRaw, update.message.forward_from);
      if (!targetUser) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Foydalanuvçi topilmadi. Telegram ID (masalan: <code>642819201</code>) yoki <code>@username</code> yuboring yoxud uning xabarini forward qiling:",
          parse_mode: "HTML",
        });
        return;
      }
      pendingStaffMessageTarget.set(userId, targetUser.id);
      userDialogModes.set(mKey, "admin_message_user");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✉️ <b>${escapeHtml(targetUser.name)}</b>${targetUser.username ? ` (${escapeHtml(targetUser.username)})` : ""} (ID: <code>${targetUser.id}</code>) ga yuboriladiğan xabarni yozing (matn, rasm yoki video yuborişingiz mumkin):`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
        },
      });
      return;
    }

    if (activeMode === "admin_message_user" && isStaff) {
      userDialogModes.set(mKey, "idle");
      const targetUid = pendingStaffMessageTarget.get(userId);
      const linkedReqId = pendingStaffRequestId.get(userId);
      pendingStaffMessageTarget.delete(userId);
      pendingStaffRequestId.delete(userId);
      if (!targetUid) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Xabar yuboriladiğan foydalanuvçi topilmadi.",
        });
        return;
      }
      const res = await deliverStaffMessageToUser({
        token,
        staffId: userId,
        targetUserId: targetUid,
        text: textRaw,
      });
      if (res.delivered && linkedReqId) {
        updateMovieRequestStatus(linkedReqId, "fulfilled");
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: res.delivered
          ? `✅ Javobingiz <code>${targetUid}</code> foydalanuvçisiga yetkazildi! U javob qaytarsa sizga xabar keladi.`
          : `❌ Foydalanuvçiga xabar yuborib bölmadi: ${escapeHtml(res.error || "Bot bloklangan yoki /start bosilmagan")}`,
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (activeMode === "admin_group_force_target" && isStaff) {
      const targetGroupId = pendingGroupForceTargetChatId.get(userId);
      pendingGroupForceTargetChatId.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (!targetGroupId) {
        await sendAdminGroupsTable(token, chatId);
        return;
      }
      const fwdChat = update.message.forward_from_chat;
      const rawRef = fwdChat
        ? fwdChat.username
          ? `@${fwdChat.username}`
          : String(fwdChat.id)
        : normalizeTargetChatRef(textRaw);
      if (!rawRef) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Töğri kanal/guruh manzilini yuboring (masalan: <code>@kanalim</code> yoki post forward qiling).",
          parse_mode: "HTML",
        });
        return;
      }
      let targetTitle = fwdChat?.title || rawRef;
      let targetType: "channel" | "group" =
        fwdChat?.type === "group" || fwdChat?.type === "supergroup" ? "group" : "channel";
      if (!fwdChat) {
        try {
          const info = await callTelegramWithToken<{ title?: string; type?: string }>(
            token,
            "getChat",
            { chat_id: rawRef }
          );
          if (info?.title) targetTitle = info.title;
          if (info?.type === "group" || info?.type === "supergroup") targetType = "group";
        } catch {
          // keep ref
        }
      }
      addGroupForceTarget({
        groupChatId: targetGroupId,
        targetChatId: rawRef,
        targetTitle,
        targetType,
      });
      scheduleCloudSync();
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Majburiy ${targetType === "group" ? "guruh" : "kanal"} qöşildi: <b>${escapeHtml(targetTitle)}</b> (<code>${escapeHtml(rawRef)}</code>)`,
        parse_mode: "HTML",
      });
      await sendAdminGroupDetailPanel(token, chatId, targetGroupId);
      return;
    }

    if (activeMode === "awaiting_bookmark_input") {
      const target = pendingBookmarkTarget.get(userId);
      pendingBookmarkTarget.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (!target) {
        await sendEngagementHub(token, chatId);
        return;
      }
      const parsed = parseBookmarkInputText(textRaw);
      if (!parsed) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Töxtagan vaqtingizni yozing (masalan: <code>23:15</code> yoki <code>1-fasl 4-qism 23:15</code>).",
          parse_mode: "HTML",
        });
        return;
      }
      const saved = saveWatchBookmark({
        userId,
        movieCode: target.movieCode,
        movieTitle: target.movieTitle,
        season: parsed.season ?? target.season,
        episode: parsed.episode ?? target.episode,
        timestampText: parsed.timestampText,
      });
      scheduleCloudSync();
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🔖 Saqlandi! <b>${escapeHtml(saved.movieTitle)}</b>\n${saved.season}-fasl, ${saved.episode}-qism · <code>${escapeHtml(saved.timestampText)}</code>`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "▶️ Filmga qaytiş", callback_data: `movie:${saved.movieCode}` },
              { text: "🔖 Barcha xatçöplar", callback_data: "eng:bookmarks" },
            ],
          ],
        },
      });
      return;
    }

    if (activeMode === "awaiting_payment_receipt") {
      userDialogModes.set(mKey, "idle");
      const planId = pendingPaymentPlanId.get(userId) || "vip-30";
      pendingPaymentPlanId.delete(userId);
      const plan = getVipPlans().find((p) => p.id === planId) ?? getVipPlans()[0];
      const payment = createPayment({
        userId,
        userName: username ? `${firstName} (@${username})` : firstName,
        planId: plan.id,
        planName: plan.name,
        amountUzs: plan.priceUzs,
        paymentMethod: "Karta",
        receiptNote: textRaw,
      });
      await notifyPaymentReviewers(token, payment, undefined, blueprint);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Tölov sörovingiz qabul qilindi (${escapeHtml(payment.id)}) va administratorga tekşiriş uçun yuborildi.\nTarif: <b>${escapeHtml(plan.name)}</b>\nHolat: <b>Kutilmoqda</b>`,
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (activeMode === "awaiting_bot_payment_receipt") {
      userDialogModes.set(mKey, "idle");
      const pendingExt = pendingBotExtPayment.get(userId);
      pendingBotExtPayment.delete(userId);
      const bot = pendingExt ? getPersonalBots().find((b) => b.id === pendingExt.botId) : undefined;
      const plan = BOT_EXTENSION_PLANS.find((p) => p.id === pendingExt?.planId) ?? BOT_EXTENSION_PLANS[0];
      if (!bot) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Shaxsiy bot topilmadi.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      const payment = createPayment({
        userId,
        userName: username ? `${firstName} (@${username})` : firstName,
        planId: `botext:${bot.id}:${plan.days}`,
        planName: `🤖 ${bot.botUsername} (${plan.name})`,
        amountUzs: plan.priceUzs,
        paymentMethod: "Karta",
        receiptNote: textRaw,
      });
      await notifyPaymentReviewers(token, payment, undefined, blueprint);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Bot muddatini uzaytiriş sörovingiz qabul qilindi (${escapeHtml(payment.id)}) va administratorga tekşiriş uçun yuborildi.\n🤖 Bot: <b>${escapeHtml(bot.botUsername)}</b>\n⏳ Muddat: <b>${escapeHtml(plan.name)}</b>\nHolat: <b>Kutilmoqda</b>`,
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (activeMode === "admin_add_movie" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const chosenCatId = pendingAdminCategoryId.get(userId) || "auto";
      const hasPipe = textRaw.includes("|");
      const qVideos = pendingAdminVideoQueue.get(userId) ?? [];

      if (qVideos.length > 1) {
        // Admin sent multiple captionless videos and typed a movie/series title -> classify & group 1..N!
        const visualFileId = pendingAdminPosterFileId.get(userId) || qVideos[0].thumbnailFileId;
        let imgBase64: string | undefined;
        let imgMime: string | undefined;
        if (visualFileId && (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)) {
          const dl = await downloadTelegramFileAsBase64(token, visualFileId).catch(() => null);
          if (dl) {
            imgBase64 = dl.base64;
            imgMime = dl.mimeType;
          }
        }
        const aiClass = await withTypingIndicator(token, chatId, () =>
          classifyAndNormalizeUploadedMedia({
            rawTitleOrCaption: textRaw.trim(),
            fileName: qVideos[0].fileName,
            requestedCategoryId: chosenCatId,
            imageBase64: imgBase64,
            imageMimeType: imgMime,
            enableWebSearch: true,
          })
        );

        const effectiveCat = chosenCatId === "auto" ? aiClass.categoryId : chosenCatId;
        const firstRes = smartUpsertMovieOrPart({
          rawTitleOrCaption: `${aiClass.canonicalTitle} 1-qism`,
          categoryId: effectiveCat,
          forceCategoryId: chosenCatId === "auto" ? aiClass.categoryId : chosenCatId,
          originalTitle: aiClass.originalTitle,
          genre: aiClass.genre,
          year: aiClass.year,
          description: aiClass.description,
          durationMin: qVideos[0].duration ? Math.round(qVideos[0].duration / 60) || 45 : 45,
          posterFileId: pendingAdminPosterFileId.get(userId),
          telegramFileId: qVideos[0].fileId,
          fileUniqueId: qVideos[0].fileUniqueId,
          fileName: qVideos[0].fileName,
          caption: qVideos[0].caption,
          addedById: userId,
          actorName: staffMember?.name || "Admin",
          deferAutoPromoteAbove10: true,
          aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
          seriesConfidence: aiClass.confidence,
        });
        if (qVideos.length > 1) {
          for (let i = 1; i < qVideos.length; i++) {
            const v = qVideos[i];
            const hint = parseEpisodeHint(v.caption || v.fileName, i + 1, 1);
            smartUpsertMovieOrPart({
              rawTitleOrCaption: `${firstRes.movie.title} ${hint.season > 1 ? `${hint.season}-fasl ` : ""}${hint.episodeNumber}-qism`,
              parentMovieId: firstRes.movie.id,
              targetSeason: hint.season,
              targetEpisodeNumber: hint.episodeNumber,
              categoryId: effectiveCat,
              durationMin: v.duration ? Math.round(v.duration / 60) || 45 : 45,
              telegramFileId: v.fileId,
              fileUniqueId: v.fileUniqueId,
              fileName: v.fileName,
              caption: v.caption,
              addedById: userId,
              actorName: staffMember?.name || "Admin",
              deferAutoPromoteAbove10: true,
              aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
              seriesConfidence: aiClass.confidence,
            });
          }
        }
        pendingAdminVideo.delete(userId);
        pendingAdminVideoQueue.delete(userId);
        pendingAdminPosterFileId.delete(userId);
        const latestMovie = getMovies(true).find((m) => m.id === firstRes.movie.id) || firstRes.movie;
        const epTotal = latestMovie.episodesCount || getEpisodes(latestMovie.id, true).length || qVideos.length;
        const needsSerialConfirm =
          latestMovie.categoryId === "kino" &&
          (epTotal > 10 ||
            ((aiClass.isLikelySeries || aiClass.mediaKind === "serial") &&
              !isMovieSerialPromptSuppressed(latestMovie.id)));
        await sendMovieSaveResultWithSerialGuard({
          token,
          chatId,
          result: {
            mode: "series_created_with_episode",
            movie: latestMovie,
            episode: firstRes.episode,
            needsSerialConfirm,
            serialConfirmReason:
              epTotal > 10 ? "exceeded_10_parts" : needsSerialConfirm ? "ai_detected_series" : undefined,
          },
          rawInputTitle: textRaw,
          aiMeta: aiClass,
        });
        return;
      }

      let rawTitle = textRaw;
      let catId = chosenCatId || "auto";
      let genre = "";
      let year: number | undefined;
      let accessTier: "free" | "vip" = "free";
      let desc = "";

      if (hasPipe) {
        const parts = textRaw.split("|").map((p) => p.trim());
        rawTitle = parts[0] || textRaw;
        if (parts[1] && getCategories().some((c) => c.id === parts[1].toLowerCase())) {
          catId = parts[1].toLowerCase();
        }
        if (parts[2]) genre = parts[2];
        if (parts[3] && Number(parts[3])) year = Number(parts[3]);
        if (parts[4]?.toLowerCase() === "vip") accessTier = "vip";
        if (parts[5]) desc = parts[5];
      }

      if (!rawTitle.trim()) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Film yoki qism nomini yozib yuboring:",
        });
        return;
      }

      const attachedVid = pendingAdminVideo.get(userId);
      const attachedPoster = pendingAdminPosterFileId.get(userId);
      const visualFileId = attachedPoster || attachedVid?.thumbnailFileId;
      let imgBase64: string | undefined;
      let imgMime: string | undefined;
      if (visualFileId && (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)) {
        const dl = await downloadTelegramFileAsBase64(token, visualFileId).catch(() => null);
        if (dl) {
          imgBase64 = dl.base64;
          imgMime = dl.mimeType;
        }
      }

      const aiClass = await withTypingIndicator(token, chatId, () =>
        classifyAndNormalizeUploadedMedia({
          rawTitleOrCaption: rawTitle,
          fileName: attachedVid?.fileName,
          requestedCategoryId: catId,
          imageBase64: imgBase64,
          imageMimeType: imgMime,
          enableWebSearch: true,
        })
      );

      const epHintForSave =
        aiClass.hasExplicitPart && aiClass.episodeNumber
          ? ` ${aiClass.season && aiClass.season > 1 ? `${aiClass.season}-fasl ` : ""}${aiClass.episodeNumber}-qism`
          : "";

      const result = smartUpsertMovieOrPart({
        rawTitleOrCaption: `${aiClass.canonicalTitle}${epHintForSave}`,
        categoryId: catId === "auto" ? aiClass.categoryId : catId,
        forceCategoryId: catId === "auto" ? aiClass.categoryId : catId,
        originalTitle: aiClass.originalTitle,
        genre: genre || aiClass.genre || "Drama",
        year: year || aiClass.year,
        accessTier,
        description: desc || aiClass.description || undefined,
        durationMin: attachedVid?.duration
          ? Math.round(attachedVid.duration / 60) || 105
          : 105,
        posterFileId: attachedPoster,
        telegramFileId: attachedVid?.fileId,
        fileUniqueId: attachedVid?.fileUniqueId,
        fileName: attachedVid?.fileName,
        caption: attachedVid?.caption,
        addedById: userId,
        actorName: staffMember?.name || "Admin",
        deferAutoPromoteAbove10: true,
        aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
        seriesConfidence: aiClass.confidence,
      });

      pendingAdminVideo.delete(userId);
      pendingAdminVideoQueue.delete(userId);
      pendingAdminPosterFileId.delete(userId);
      await sendMovieSaveResultWithSerialGuard({
        token,
        chatId,
        result,
        rawInputTitle: rawTitle,
        aiMeta: aiClass,
      });
      return;
    }

    if (activeMode === "admin_insert_slot_ep" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const slot = pendingSlotTarget.get(userId);
      const numMatch = textRaw.match(/^(\d{1,2})\s*[-x:]?\s*(\d{1,3})$/) || textRaw.match(/(\d{1,3})/);
      if (slot && numMatch) {
        if (numMatch[2]) {
          slot.season = Math.max(1, Number(numMatch[1]));
          slot.episodeNumber = Math.max(1, Number(numMatch[2]));
        } else {
          slot.episodeNumber = Math.max(1, Number(numMatch[1]));
        }
        pendingSlotTarget.set(userId, slot);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `📥 Tayyor: <b>${slot.season}-fasl ${slot.episodeNumber}-qism</b>.\nEndi şu qismning video faylini yuboring (avtomatik tartibdagi öz örniga joylanadi):`,
          parse_mode: "HTML",
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "Qism raqamini yuboring (masalan: <code>3</code> yoki <code>2-fasl 3-qism</code>) yoxud töğridan-töğri video fayl yuboring:",
        parse_mode: "HTML",
      });
      return;
    }

    if (
      activeMode === "admin_channel_add" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      userDialogModes.set(mKey, "idle");
      const parts = textRaw.split("|").map((p) => p.trim());
      const rawUser = parts[0] || "";
      const handleMatch = rawUser.match(/(?:https?:\/\/t\.me\/|@)?([A-Za-z0-9_]{4,})/);
      if (!handleMatch?.[1]) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Kanal username’i topilmadi. Masalan: <code>@cinerova_kanal | Rasmiy Kanal</code>",
          parse_mode: "HTML",
        });
        return;
      }
      const handle = `@${handleMatch[1]}`;
      const chName = parts[1] || handle;
      const invite = parts[2] || `https://t.me/${handleMatch[1]}`;
      const saved = upsertSponsorChannel({
        name: chName,
        username: handle,
        inviteLink: invite,
        isActive: true,
        actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
      });
      if (!isPersonalBot && staffMember.role === "founder") {
        recordFounderDirective(
          `channel:${saved.username.toLowerCase()}`,
          `Kanal ${saved.username} qöşildi`
        );
      }
      await sendAdminChannelsMenu(token, chatId, staffMember.role);
      return;
    }

    if (
      activeMode === "admin_team_add" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      userDialogModes.set(mKey, "idle");
      const { targetUser, customName } = parseStaffTargetInput(
        textRaw,
        update.message.forward_from
      );
      if (!targetUser) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Foydalanuvçi topilmadi. Botga /start bosgan şaxsning <code>@username</code> ini yoki Telegram ID sini kiriting yoxud xabarini forward qiling:",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:team" }]],
          },
        });
        return;
      }
      try {
        const added =
          isPersonalBot && blueprint?.id
            ? addOrUpdateBotTeamMember(blueprint.id, {
                name: customName || targetUser.name,
                telegramUserId: targetUser.id,
                username: targetUser.username,
                role: "admin",
                actorName: staffMember.name,
              })
            : addOrUpdateTeamMember({
                name: customName || targetUser.name,
                telegramUserId: targetUser.id,
                username: targetUser.username,
                role: "admin",
                actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
              });
        let delivered = false;
        try {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: added.telegramUserId,
            text: "🛡 Sizga botning <b>Admin</b> vakolati berildi!\nBoşqaruv panelini oçiş uçun quyidagi <b>«🛡 Boşqaruv paneli»</b> tugmasini bosing yoki /admin yuboring.",
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(true, isPersonalBot, added.telegramUserId),
          });
          delivered = true;
        } catch {
          delivered = false;
        }
        const warnText = buildUnverifiedIdWarning(
          added.telegramUserId,
          delivered,
          targetUser.foundInDb
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <b>${escapeHtml(added.name)}</b> (ID: <code>${added.telegramUserId}</code>${added.username ? `, ${escapeHtml(added.username)}` : ""}) ADMIN etib tayinlandi!${warnText}`,
          parse_mode: "HTML",
        });
        await sendAdminMemberDetailMenu(token, chatId, added.id, blueprint);
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Admin qöşib bölmadi.")}`,
        });
      }
      return;
    }

    if (
      activeMode === "admin_team_swap" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      userDialogModes.set(mKey, "idle");
      const oldUid = pendingSwapTargetAdmin.get(userId);
      pendingSwapTargetAdmin.delete(userId);
      if (!oldUid) return;
      const { targetUser, customName } = parseStaffTargetInput(
        textRaw,
        update.message.forward_from
      );
      const newName = customName || targetUser?.name || "";
      if (!targetUser || !newName) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Foydalanuvçi topilmadi. Yangi adminning <code>@username</code> ini yoki Telegram ID sini kiriting yoxud xabarini forward qiling:",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:team" }]],
          },
        });
        return;
      }
      try {
        const res =
          isPersonalBot && blueprint?.id
            ? replaceBotAdminMember(blueprint.id, {
                actorName: staffMember.name,
                oldAdminTelegramUserId: oldUid,
                newTelegramUserId: targetUser.id,
                newName,
                newUsername: targetUser.username,
              })
            : replaceAdminMember({
                actorId: userId,
                actorRole: staffMember.role,
                actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
                oldAdminTelegramUserId: oldUid,
                newTelegramUserId: targetUser.id,
                newName,
                newUsername: targetUser.username,
              });
        let delivered = false;
        try {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.newAdmin.telegramUserId,
            text: "🛡 Sizga botning <b>Admin</b> vakolati berildi!\nBoşqaruv panelini oçiş uçun quyidagi <b>«🛡 Boşqaruv paneli»</b> tugmasini bosing yoki /admin yuboring.",
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(true, isPersonalBot, res.newAdmin.telegramUserId),
          });
          delivered = true;
        } catch {
          delivered = false;
        }
        const warnText = buildUnverifiedIdWarning(
          res.newAdmin.telegramUserId,
          delivered,
          targetUser.foundInDb
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔄 Admin almaştirildi: <b>${escapeHtml(res.removedAdmin.name)}</b> → <b>${escapeHtml(res.newAdmin.name)}</b> (ID: <code>${res.newAdmin.telegramUserId}</code>).${warnText}`,
          parse_mode: "HTML",
        });
        await sendAdminTeamMenu(token, chatId, staffMember.role, blueprint);
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Almaştirib bölmadi.")}`,
        });
      }
      return;
    }

    if (
      activeMode === "admin_transfer_owner" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      userDialogModes.set(mKey, "idle");
      const { targetUser, customName } = parseStaffTargetInput(
        textRaw,
        update.message.forward_from
      );
      const newName = customName || targetUser?.name || "";
      if (!targetUser || !newName) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Foydalanuvçi topilmadi. Yangi Ownerning <code>@username</code> ini yoki Telegram ID sini kiriting yoxud xabarini forward qiling:",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:team" }]],
          },
        });
        return;
      }
      try {
        const res =
          isPersonalBot && blueprint?.id
            ? transferBotOwnership(blueprint.id, {
                actorId: userId,
                actorName: staffMember.name,
                targetTelegramUserId: targetUser.id,
                targetName: newName,
                targetUsername: targetUser.username,
              })
            : transferOwnership({
                actorId: userId,
                actorRole: staffMember.role,
                actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
                targetTelegramUserId: targetUser.id,
                targetName: newName,
                targetUsername: targetUser.username,
                demotePreviousTo: "user",
              });
        let delivered = false;
        try {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.newOwner.telegramUserId,
            text: `👑 Tabriklaymiz! Sizga botning töliq <b>Owner (Ega)</b> vakolati topşirildi.\nBoşqariş uçun quyidagi <b>«🛡 Boşqaruv paneli»</b> tugmasini bosing yoki /admin yuboring.`,
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(true, isPersonalBot, res.newOwner.telegramUserId),
          });
          delivered = true;
        } catch {
          delivered = false;
        }
        const warnText = buildUnverifiedIdWarning(
          res.newOwner.telegramUserId,
          delivered,
          targetUser.foundInDb
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `👑 Egalik (Owner) muvaffaqiyatli ötkazildi!\nYangi Owner: <b>${escapeHtml(res.newOwner.name)}</b> (ID: <code>${res.newOwner.telegramUserId}</code>${res.newOwner.username ? `, ${escapeHtml(res.newOwner.username)}` : ""})${warnText}`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(
            Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint)),
            isPersonalBot,
            userId
          ),
        });
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Egalikni ötkazib bölmadi.")}`,
        });
      }
      return;
    }

    if (activeMode === "admin_broadcast" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
      const draft = pendingBroadcastDraft.get(userId) ?? {
        audience: "all",
        title: "CINEROVA E’loni",
        message: "",
        messageType: "text",
      };
      draft.message = textRaw;
      pendingBroadcastDraft.set(userId, draft);
      userDialogModes.set(mKey, "idle");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `📝 Xabar tayyor (${
          draft.scope === "all_platform"
            ? "🌐 Butun platforma"
            : draft.scope === "channels"
              ? "📢 Kanallar"
              : draft.scope === "bots"
                ? "🤖 Botlar"
                : "👤 Foydalanuvçilar"
        } · ${draft.audience === "vip" ? "👑 VIP" : draft.audience === "free" ? "🆓 Oddiy" : "👥 Barcha"}):\n\n<i>${escapeHtml(textRaw.slice(0, 350))}</i>\n\nPastdagi tugma orqali xabar ostiga inlayn tugma qöşişingiz yoki darhol yuborişingiz mumkin:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🔗 Inlayn tugma qöşiş", callback_data: "adm:bc_add_btn" }],
            [{ text: "🚀 Hozir yuboriş", callback_data: "adm:bc_send" }],
            [{ text: "❌ Bekor qiliş", callback_data: "adm:home" }],
          ],
        },
      });
      return;
    }

    if (activeMode === "admin_broadcast_btn_label" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
      const draft = pendingBroadcastDraft.get(userId);
      if (!draft) {
        userDialogModes.set(mKey, "idle");
        return;
      }
      const btnLabel = textRaw.trim().slice(0, 64);
      if (!btnLabel) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Tugma nomi böş bölmasin. Iltimos, tugma nomini yozib yuboring (masalan: <i>Kanalga qöşiliş</i>):",
          parse_mode: "HTML",
        });
        return;
      }
      draft.buttonText = btnLabel;
      pendingBroadcastDraft.set(userId, draft);
      userDialogModes.set(mKey, "admin_broadcast_btn_url");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🔗 <b>2-qadam:</b> Endi «<b>${escapeHtml(btnLabel)}</b>» tugmasi uçun havolani (<code>https://t.me/...</code>, <code>@kanal</code>) yoki kino kodini (masalan: <code>1</code>) yuboring:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
        },
      });
      return;
    }

    if (activeMode === "admin_broadcast_btn_url" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
      const draft = pendingBroadcastDraft.get(userId);
      if (!draft) {
        userDialogModes.set(mKey, "idle");
        return;
      }
      const parsedTarget = normalizeBroadcastButtonUrl(textRaw);
      if (!parsedTarget) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Töri havola (<code>https://t.me/...</code> yoki <code>@kanal</code>) yoxud raqamli kino kodini (masalan: <code>1</code>) kiriting:",
          parse_mode: "HTML",
        });
        return;
      }
      if (parsedTarget.kind === "movie") {
        draft.movieCode = parsedTarget.code;
        draft.buttonUrl = undefined;
      } else {
        draft.buttonUrl = parsedTarget.url;
        draft.movieCode = undefined;
      }
      pendingBroadcastDraft.set(userId, draft);
      userDialogModes.set(mKey, "idle");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "✅ <b>Inlayn tugma xabarga biriktirildi!</b>",
          "",
          `🏷 Tugma nomi: <b>${escapeHtml(draft.buttonText || "🔗 Oçiş")}</b>`,
          parsedTarget.kind === "movie"
            ? `🎬 Kino kodi: <code>${escapeHtml(parsedTarget.code)}</code>`
            : `🔗 Havola: <code>${escapeHtml(parsedTarget.url)}</code>`,
          "",
          "Hamma foydalanuvçilarga yuboriş uçun «🚀 Hozir yuboriş» tugmasini bosing:",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🚀 Hozir yuboriş", callback_data: "adm:bc_send" }],
            [{ text: "✏️ Tugmani özgartiriş", callback_data: "adm:bc_add_btn" }],
            [{ text: "❌ Bekor qiliş", callback_data: "adm:home" }],
          ],
        },
      });
      return;
    }

    if (activeMode === "admin_broadcast_btn" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
      const draft = pendingBroadcastDraft.get(userId);
      if (!draft) {
        userDialogModes.set(mKey, "idle");
        return;
      }
      if (textRaw.includes("|")) {
        const [btnLbl, btnUrl] = textRaw.split("|").map((s) => s.trim());
        const normalized = btnUrl ? normalizeBroadcastButtonUrl(btnUrl) : null;
        if (btnLbl && normalized) {
          draft.buttonText = btnLbl;
          if (normalized.kind === "movie") {
            draft.movieCode = normalized.code;
          } else {
            draft.buttonUrl = normalized.url;
          }
        }
      } else {
        const normalized = normalizeBroadcastButtonUrl(textRaw);
        if (normalized?.kind === "url") {
          draft.buttonText = draft.buttonText || "🔗 Havolani oçiş";
          draft.buttonUrl = normalized.url;
        } else if (normalized?.kind === "movie") {
          draft.movieCode = normalized.code;
        }
      }
      pendingBroadcastDraft.set(userId, draft);
      userDialogModes.set(mKey, "idle");
      const result = await broadcastToTelegramUsers({
        title: draft.title,
        message: draft.message,
        messageType: draft.messageType,
        telegramFileId: draft.fileId,
        movieCode: draft.movieCode,
        buttonText: draft.buttonText,
        buttonUrl: draft.buttonUrl,
        audience: draft.audience,
        scope: draft.scope,
        targetChannelId: draft.targetChannelId,
        primaryBotId: blueprint?.id,
      });
      pendingBroadcastDraft.delete(userId);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `📢 Ommaviy xabar yuborildi:\n✅ Yetkazildi: <b>${result.delivered}</b>\n🚫 Bloklaganlar: <b>${result.blocked}</b>\n⚠️ Xatolar: <b>${result.failed}</b>`,
        parse_mode: "HTML",
      });
      return;
    }

    if (
      activeMode === "admin_grant_vip" &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      userDialogModes.set(mKey, "idle");
      const fwd = update.message.forward_from;
      const found = fwd
        ? { id: fwd.id, name: fwd.first_name || "Foydalanuvchi", username: fwd.username }
        : findUserByIdOrUsername(textRaw);
      if (!found) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Foydalanuvçi topilmadi. Telegram ID (masalan: <code>642819201</code>), <code>@username</code> yuboring yoki xabarini forward qiling:",
          parse_mode: "HTML",
        });
        return;
      }
      pendingVipTargetUser.set(userId, {
        userId: found.id,
        label: found.username ? `${found.name} (${found.username})` : `${found.name} (${found.id})`,
      });
      const plans = getVipPlans();
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `👑 Tanlangan foydalanuvçi: <b>${escapeHtml(found.name)}</b> (ID: <code>${found.id}</code>)\n\nQaysi muddatga Premium faollaştirasiz?`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "⚡ 3 kun (Sinov)", callback_data: `adm_vip_dur:${found.id}:custom_3` }, { text: "⚡ 7 kun (Sinov)", callback_data: `adm_vip_dur:${found.id}:custom_7` }],
            ...plans.map((p) => [
              {
                text: `👑 ${p.name} (${p.durationLabel})`,
                callback_data: `adm_vip_dur:${found.id}:${p.id}`,
              },
            ]),
            [{ text: "❌ Bekor qiliş", callback_data: "adm:vip_hub" }],
          ],
        },
      });
      return;
    }

    if (
      (activeMode === "admin_revoke_vip" ||
        activeMode === "admin_revoke_vip_tier" ||
        activeMode === "admin_revoke_premium_tier") &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const requiredTier: "vip" | "premium" | null =
        activeMode === "admin_revoke_vip_tier"
          ? "vip"
          : activeMode === "admin_revoke_premium_tier"
            ? "premium"
            : null;
      const tierTitle = requiredTier === "vip" ? "VIP" : requiredTier === "premium" ? "Premium" : "Premium/VIP";
      userDialogModes.set(mKey, "idle");
      const fwd = update.message.forward_from;
      const found = fwd
        ? { id: fwd.id, name: fwd.first_name || "Foydalanuvchi", username: fwd.username }
        : findUserByIdOrUsername(textRaw);
      if (!found) {
        userDialogModes.set(mKey, activeMode);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ Foydalanuvçi topilmadi. <b>${tierTitle}</b> obunasini bekor qiliş uçun Telegram ID (masalan: <code>642819201</code>), <code>@username</code> yuboring yoki xabarini forward qiling:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:vip_hub" }]],
          },
        });
        return;
      }
      const idLabel = found.username ? `${found.username.startsWith("@") ? found.username : `@${found.username}`} (${found.id})` : String(found.id);
      if (requiredTier) {
        const activeSub = getManagedActiveVipSubscribers().find((s) => s.userId === found.id);
        if (!activeSub) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `ℹ️ <code>${escapeHtml(idLabel)}</code> foydalanuvçisida faol <b>${tierTitle}</b> obunasi yöq.`,
            parse_mode: "HTML",
          });
          await sendAdminVipListView(token, chatId);
          return;
        }
        if (activeSub.tier !== requiredTier) {
          const actualLabel = activeSub.tier === "vip" ? "VIP" : "Premium";
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `⚠️ <code>${escapeHtml(idLabel)}</code> da faol <b>${tierTitle}</b> obunasi yöq — unda <b>${actualLabel}</b> obuna faol. Öşa bölim orqali bekor qiling.`,
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: `🚫 ${actualLabel}ni bekor qiliş`,
                    callback_data: `adm_vip_rev:${activeSub.tier}:${found.id}`,
                  },
                ],
                [{ text: "⬅️ VIP markazi", callback_data: "adm:vip_hub" }],
              ],
            },
          });
          return;
        }
      }
      revokePremium(
        found.id,
        staffMember.role === "founder" ? "Tizim" : staffMember.name
      );
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🚫 <code>${escapeHtml(idLabel)}</code> ning <b>${tierTitle}</b> obunasi bekor qilindi.`,
        parse_mode: "HTML",
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: found.id,
        text: `ℹ️ CINEROVA <b>${tierTitle}</b> obunangiz administrator tomonidan bekor qilindi.`,
        parse_mode: "HTML",
      }).catch(() => undefined);
      await sendAdminVipListView(token, chatId);
      return;
    }

    // Direct Telegram swipe-reply (reply_to_message) routing for two-way support threads
    if (
      activeMode === "idle" &&
      update.message.reply_to_message?.message_id &&
      !textRaw.startsWith("/") &&
      !MENU_CANONICAL_MAP.has(canonicalMenuNorm)
    ) {
      const route = findSupportRouteByMessage(chatId, update.message.reply_to_message.message_id);
      if (route && route.direction === "staff_to_user") {
        await deliverUserMessageToStaff({
          token,
          userId,
          firstName,
          username,
          text: textRaw,
          preferredStaffId: route.staffUserId,
          isReply: true,
          blueprint,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Javobingiz administratorga yuborildi!",
        });
        return;
      }
      if (route && route.direction === "user_to_staff" && isStaff) {
        const res = await deliverStaffMessageToUser({
          token,
          staffId: userId,
          targetUserId: route.userId,
          text: textRaw,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: res.delivered
            ? `✅ Javobingiz <code>${route.userId}</code> foydalanuvçisiga yuborildi!`
            : `❌ Yuborib bölmadi: ${escapeHtml(res.error || "Bot bloklangan")}`,
          parse_mode: "HTML",
        });
        return;
      }
      const repSummary = `${replyCtx?.text || ""} ${replyCtx?.caption || ""}`;
      if (!isStaff && replyCtx?.fromBot && /Administrator xabari/i.test(repSummary)) {
        await deliverUserMessageToStaff({
          token,
          userId,
          firstName,
          username,
          text: textRaw,
          isReply: true,
          blueprint,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Javobingiz administratorga yuborildi!",
        });
        return;
      }
    }

    // Menu buttons
    if (canonicalTextRaw === "🔎 Qidiriş") {
      userDialogModes.set(mKey, "awaiting_search");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "🔎 Qaysi filmni izlayapsiz? Film kodi (masalan: <code>1</code>) yoki nomini yozib yuboring:",
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "❌ Bekor qiliş", callback_data: "cancel_mode" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }

    if (canonicalTextRaw === "🎬 Katalog") {
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "catalog" });
      await sendCatalogCategoriesMenu(token, chatId);
      return;
    }

    if (canonicalTextRaw === "🆕 Yangilar") {
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "recent", page: 1 });
      await sendRecentMoviesMenu(token, chatId, 1, blueprint?.botUsername);
      return;
    }

    if (canonicalTextRaw === "🔥 Eng maşhurlar") {
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "popular", page: 1 });
      await sendMonthlyPopularMoviesMenu(token, chatId, 1);
      return;
    }

    if (canonicalTextRaw === "❤️ Sevimlilar") {
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "favorites" });
      const movies = getMovies(false);
      const favMovies = movies.filter((m) => userRecord.favoriteCodes.includes(m.code));
      if (favMovies.length === 0) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Sevimli filmlar röyxatingiz böş. Istalgan film ostidagi «❤️ Sevimlilarga saqlaş» tugmasini bosing.",
          reply_markup: {
            inline_keyboard: [
              [{ text: "🎬 Katalogni oçiş", callback_data: "menu:catalog" }],
              [
                { text: "⬅️ Orqaga", callback_data: "nav:back" },
                { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
              ],
            ],
          },
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `❤️ Siz saqlagan sevimli filmlar (${favMovies.length} ta):`,
        reply_markup: {
          inline_keyboard: [
            ...buildMovieGridRows(favMovies.slice(0, 15), 2),
            [
              { text: "⬅️ Orqaga", callback_data: "nav:back" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }

    if (canonicalTextRaw === "📜 Köriş tarixi") {
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "history", page: 1 });
      await sendWatchHistoryView(token, chatId, userId, 1);
      return;
    }

    if (canonicalTextRaw === "👑 Premium") {
      await sendPremiumMenu(token, chatId, userId, blueprint);
      return;
    }

    if (canonicalTextRaw === "🤖 Şaxsiy bot oçiş") {
      if (isPersonalBot) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Şaxsiy bot yaratish faqat asosiy @CINEROVA_Bot da mavjud.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      await sendPersonalBotsMenu(token, chatId, userId);
      return;
    }

    if (canonicalTextRaw === "♟ Öyinlar va Çat") {
      await sendArenaMenu(token, chatId, userId, firstName, username);
      return;
    }

    if (canonicalTextRaw === "✨ İmkoniyatlar") {
      await sendEngagementHub(token, chatId);
      return;
    }

    if (
      canonicalTextRaw === "🎁 Referal (VIP)" ||
      /^\/(?:referal|ref)(?:@\w+)?$/i.test(textRaw.trim())
    ) {
      await sendVipReferralHub(token, chatId, userId, blueprint);
      return;
    }

    if (canonicalTextRaw === "📝 Kino buyurtma") {
      userDialogModes.set(mKey, "awaiting_request");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "📝 Qaysi film yoki serialni katalogga qöşişimizni xohlaysiz? Nomini (yoki yilini) yozib yuboring:",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "❌ Bekor qiliş", callback_data: "cancel_mode" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }

    if (canonicalTextRaw === "👤 Profil va Aloqa" || canonicalTextRaw === "ℹ️ Yordam va Aloqa") {
      await sendUserProfileHub({
        token,
        chatId,
        userId,
        userRecord,
        staffMember: staffMember ?? null,
        blueprint,
      });
      return;
    }

    if (canonicalTextRaw === "📊 Statistika") {
      const stats = computePlatformStats();
      const activeVips = getManagedActiveVipSubscribers().length;
      const lines = [
        "📊 <b>CINEROVA Platforma Statistikasi</b>",
        "",
        `👥 Jami foydalanuvçilar: <b>${stats.totalUsers}</b>`,
        `📈 Bugun: <b>+${stats.joinedToday}</b>`,
        ` Hafta: <b>+${stats.joinedWeek}</b>`,
        ` Oy: <b>+${stats.joinedMonth}</b>`,
        `⚡ Faol (7 kun): <b>${stats.activeUsers}</b>`,
        ` 👑 Faol VIP/Premium: <b>${activeVips}</b>`,
        `🎬 Kinolar: <b>${stats.totalMovies}</b>`,
        ` 🎨 Multfilmlar: <b>${stats.totalCartoons}</b>`,
        `📺 Seriallar: <b>${stats.totalSeries}</b>`,
        ` 📦 Boşqa: <b>${stats.totalOther}</b>`,
        `👁 Jami tomoşalar: <b>${stats.totalMovieViews}</b>`,
      ];
      if (staffMember) {
        lines.push(
          "",
          "🛡 <b>Vakolatli Boşqaruv Körsatkiçlari:</b>",
          ...(!isPersonalBot
            ? [`🤖 Şaxsiy botlar: <b>${stats.activePersonalBotsCount}</b> faol / <b>${stats.expiredPersonalBotsCount}</b> tugagan`]
            : []),
          `📢 Reklama: <b>${stats.totalAdImpressions}</b> köriş / <b>${stats.totalAdClicks}</b> bosiş`
        );
      } else {
        const historyCount = getEnrichedWatchHistory(userId, 1, 1).total;
        lines.push(
          "",
          "👤 <b>Şaxsiy körsatkiçlaringiz:</b>",
          `🔎 Qidiruv sörovlari: <b>${userRecord.requestsCount}</b>`,
          ` 📜 Tomoşalar: <b>${historyCount}</b>`,
          `❤️ Sevimlilar: <b>${userRecord.favoriteCodes.length}</b>`,
          ` 🤝 Taklif qilingan döstlar: <b>${userRecord.referralsCount}</b>`
        );
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]],
        },
      });
      return;
    }

    if (canonicalTextRaw === "📜 Buyruqlar jadvali") {
      await sendPublicCommandsTable(token, chatId, isStaff);
      return;
    }

    // Blind chat appeal reason submission mode
    if (!isPersonalBot && activeMode === "bchat_appeal_reason" && textRaw && !textRaw.startsWith("/")) {
      const reportId = pendingBlindChatAppealReportId.get(userId);
      userDialogModes.set(mKey, "idle");
      pendingBlindChatAppealReportId.delete(userId);
      if (!reportId) return;
      const appRes = submitBlindChatAppeal(reportId, userId, textRaw);
      if (!appRes.ok || !appRes.report) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ ${appRes.errorUz || "Ariza yuborilmadi."}`,
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "✅ <b>Arizangiz vakolatli şaxslarga yuborildi!</b>",
          "",
          `• Ariza kodi: <code>${appRes.report.id}</code>`,
          "• Yozişuv tarixingiz nuqtasigaça yuborildi.",
          "• Agar <b>35 daqiqa</b> içida admin körib çiqmasa, <b>AI özi tahlil qilib</b> adolatli xulosa çiqaradi.",
          "• Agar haq bölib çiqsangiz, jarimangiz yeçiladi va şikoyat qilgan odamga uriladi.",
        ].join("\n"),
        parse_mode: "HTML",
      });
      await notifyStaffBlindChatCase(
        token,
        appRes.report,
        "📝 <b>YANGI ARIZA — Jarimani yeçiş sörovi (Anonim çat)</b>",
        true
      );
      return;
    }

    // Active 5-minute Anonymous Blind Chat relay (main bot private chats only)
    if (
      !isPersonalBot &&
      activeMode === "idle" &&
      textRaw &&
      !textRaw.startsWith("/") &&
      !MENU_CANONICAL_MAP.has(canonicalMenuNorm)
    ) {
      const activeBlind = getActiveBlindChatForUser(userId);
      if (activeBlind) {
        if (Date.now() >= activeBlind.endsAt) {
          const ended = finishBlindChatSession(activeBlind.id, "timer");
          if (ended) await sendBlindChatDecisionPrompt(token, ended);
          return;
        }
        const safety = checkBlindChatMessageSafety(textRaw);
        if (!safety.allowed) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: safety.warningUz || "⚠️ Bu xabar xavfsizlik sababli yuborilmadi.",
            parse_mode: "HTML",
          });
          return;
        }
        const partnerId = getBlindChatPartner(activeBlind, userId);
        if (partnerId) {
          const loggedMsg = recordBlindChatMessage({
            sessionId: activeBlind.id,
            senderId: userId,
            text: textRaw,
          });
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: partnerId,
            text: `💬 <i>Notaniş:</i> ${escapeHtml(textRaw)}`,
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [
                  { text: "⏹ Töxtatiş", callback_data: "bchat:end" },
                  {
                    text: "⚠️ Şikoyat",
                    callback_data: `bchat:report:${activeBlind.id}:${loggedMsg.id}`,
                    style: "danger",
                  },
                ],
              ],
            },
          }).catch(() => null);
          if (!sent?.message_id) {
            finishBlindChatSession(activeBlind.id, "manual");
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: "ℹ️ Suhbatdoşingiz botni töxtatdi. Suhbat yakunlandi.",
              reply_markup: {
                inline_keyboard: [
                  [{ text: "🔄 Keyingi odam", callback_data: "bchat:menu", style: "success" }],
                ],
              },
            });
          }
        }
        return;
      }
    }

    if (activeMode === "awaiting_movie_find") {
      userDialogModes.set(mKey, "idle");
      const catalogHits = searchCatalogMovies(textRaw, false);
      if (catalogHits.length > 0) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔎 «${escapeHtml(textRaw)}» böyiça katalogda topildi (${catalogHits.length} ta):`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...buildMovieGridRows(catalogHits.slice(0, 12), 2),
              [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
            ],
          },
        });
        return;
      }
      await sendMovieFindPrompt(token, chatId);
      return;
    }

    // Explicit awaiting_search mode handler
    const cleanCode = textRaw.replace(/^#/, "").trim();
    const byCode = getMovieByCode(cleanCode, false);
    const byEp = getEpisodeByCode(cleanCode);

    if (activeMode === "awaiting_search") {
      userDialogModes.set(mKey, "idle");
      if (byCode || byEp || /^\d{1,6}$/.test(cleanCode)) {
        clearUserNavStack(mKey);
        pushUserNavRoute(mKey, { kind: "movie", code: cleanCode });
        await deliverMovieOrEpisodeFlow(token, chatId, userRecord, cleanCode, blueprint?.botUsername);
        return;
      }
      const searchHits = searchCatalogMovies(textRaw, false);
      if (searchHits.length > 0) {
        clearUserNavStack(mKey);
        pushUserNavRoute(mKey, { kind: "search", query: textRaw });
        appendAiSessionTurn(
          userId,
          "assistant",
          `Qidiruv natijalari («${textRaw}»): ${searchHits.slice(0, 6).map((m) => `${m.code} ${m.title}`).join(", ")}`
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔎 «${escapeHtml(textRaw)}» böyiça topilgan filmlar (${searchHits.length} ta):`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...buildMovieGridRows(searchHits.slice(0, 15), 2),
              [
                { text: "⬅️ Orqaga", callback_data: "nav:back" },
                { text: "🎬 Katalog (Filmlar)", callback_data: "menu:catalog" },
              ],
              [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
            ],
          },
        });
        return;
      }
      const searchAiRes = await withTypingIndicator(token, chatId, () =>
        runUnifiedAiTurn({
          userId,
          userName: username ? `${firstName} (@${username})` : firstName,
          message: textRaw,
          replyTo: replyCtx,
          currentMenu: describeCurrentNavMenu(botKey, userId, activeMode),
          isPersonalBot,
          personalBotId: blueprint?.id,
        })
      );
      await sendAiResponseToTelegram(token, chatId, searchAiRes);
      return;
    }

    // Bare movie code delivery (even on reply if user typed an explicit code)
    if (byCode || byEp || /^\d{1,6}$/.test(cleanCode)) {
      userDialogModes.set(mKey, "idle");
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "movie", code: cleanCode });
      await deliverMovieOrEpisodeFlow(token, chatId, userRecord, cleanCode, blueprint?.botUsername);
      return;
    }

    // When replying to a message, preserve conversational context and route through Unified AI instead of flat title matching
    const looksLikeManagement =
      /(ochir|qosh|tayinla|tuz|tekshir|statistika|hisobot|admin|owner|founder|kanal|reklama|tolov|shaxsiy bot|tartibga|birlashtir|royxat|salom|yordam|nimalar|audit|xato|shikoyat|xabar yubor|sozlama|tahrir|ozgartir|korsat|premyera qil|vip qil|sahifa|instagram|tiktok|youtube|menyu|tugma|tarif|yarat|och|yashir|banner|atvet|shuni|buni|uni|osha)/i.test(
        normTextRaw
      );
    const directMatches =
      replyCtx || looksLikeManagement
        ? []
        : searchCatalogMovies(textRaw, false);
    if (directMatches.length > 0) {
      userDialogModes.set(mKey, "idle");
      clearUserNavStack(mKey);
      pushUserNavRoute(mKey, { kind: "search", query: textRaw });
      appendAiSessionTurn(
        userId,
        "assistant",
        `Qidiruv natijalari («${textRaw}»): ${directMatches.slice(0, 6).map((m) => `${m.code} ${m.title}`).join(", ")}`
      );
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🔎 «${escapeHtml(textRaw)}» böyiça topilgan filmlar:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            ...buildMovieGridRows(directMatches.slice(0, 15), 2),
            [
              { text: "⬅️ Orqaga", callback_data: "nav:back" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }

    // All remaining conversational/management/vision/reply messages go through Unified AI Turn (with history + replyTo)
    const replyImg = await downloadReplyPhotoIfNeeded(token, update.message);
    const aiRes = await withTypingIndicator(token, chatId, () =>
      runUnifiedAiTurn({
        userId,
        userName: username ? `${firstName} (@${username})` : firstName,
        message: textRaw,
        replyTo: replyCtx,
        currentMenu: describeCurrentNavMenu(botKey, userId, activeMode),
        imageBase64: replyImg?.base64,
        imageMimeType: replyImg?.mimeType,
        isPersonalBot,
        personalBotId: blueprint?.id,
      })
    );
    if (aiRes.sozlashActive) {
      userDialogModes.set(mKey, "sozlash_ai");
    } else {
      userDialogModes.set(mKey, "idle");
    }
    await sendAiResponseToTelegram(token, chatId, aiRes);
    return;
  }

  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat?.id ?? cq.from.id;
    const userId = cq.from.id;
    const data = cq.data ?? "";
    const staffMember = resolveEffectiveStaff(userId, isPersonalBot, blueprint);
    const isStaff = Boolean(staffMember);
    const mKey = modeKey(botKey, userId);

    const userRecord = upsertUser(
      userId,
      cq.from.first_name ?? "Foydalanuvchi",
      cq.from.username
    );
    upsertBotSubscriber(
      blueprint?.id || "bot-cinerova",
      userId,
      cq.from.first_name ?? "Foydalanuvchi",
      cq.from.username
    );

    await callTelegramWithToken(token, "answerCallbackQuery", {
      callback_query_id: cq.id,
    }).catch(() => undefined);

    const shouldDeleteMenuBeforeRender =
      data === "nav:back" ||
      data === "cancel_mode" ||
      data === "contact_admin" ||
      data === "start_request" ||
      data === "create_bot" ||
      data === "vip_info" ||
      data === "vip_guide" ||
      data === "vip_web_pay" ||
      data === "partner_info" ||
      data === "clear_history" ||
      data.startsWith("menu:") ||
      data.startsWith("cat:") ||
      data.startsWith("cat_page:") ||
      data.startsWith("cat_sort:") ||
      data.startsWith("recent_page:") ||
      data.startsWith("pop_page:") ||
      data.startsWith("hist_page:") ||
      data.startsWith("series:") ||
      data.startsWith("season:") ||
      data.startsWith("ep_page:") ||
      data.startsWith("page:") ||
      data.startsWith("report_movie:") ||
      data.startsWith("user_reply_staff:") ||
      data.startsWith("mybot") ||
      data.startsWith("pbots:") ||
      data.startsWith("ai:") ||
      data.startsWith("fnd:") ||
      data.startsWith("adm:") ||
      data.startsWith("adm_") ||
      data.startsWith("hidden:") ||
      data.startsWith("media:") ||
      data.startsWith("req_");

    if (shouldDeleteMenuBeforeRender) {
      await tryDeleteClickedMenu(token, cq, true);
    }

    if (data === "nav:back") {
      userDialogModes.set(mKey, "idle");
      const targetRoute = popUserNavRoute(mKey);
      await replayUserNavRoute({
        token,
        chatId,
        userId,
        userRecord,
        isStaff,
        isPersonalBot,
        blueprint,
        route: targetRoute,
      });
      return;
    }

    if (data === "cancel_mode") {
      const prevMode = userDialogModes.get(mKey) ?? "idle";
      userDialogModes.set(mKey, "idle");
      setSozlashSessionActive(userId, false);
      pendingAdminCategoryId.delete(userId);
      pendingAdminVideo.delete(userId);
      pendingAdminVideoQueue.delete(userId);
      pendingAdminPosterFileId.delete(userId);
      pendingPaymentPlanId.delete(userId);
      pendingBotExtPayment.delete(userId);
      pendingSlotTarget.delete(userId);
      pendingBroadcastDraft.delete(userId);
      pendingVipTargetUser.delete(userId);
      pendingSwapTargetAdmin.delete(userId);
      pendingPlanEditId.delete(userId);
      pendingPlanCreateTier.delete(userId);
      pendingStaffMessageTarget.delete(userId);
      pendingStaffRequestId.delete(userId);
      pendingUserReplyStaffId.delete(userId);

      if (
        staffMember &&
        (prevMode === "admin_team_add" || prevMode === "admin_transfer_owner" || prevMode === "admin_team_swap")
      ) {
        await sendAdminTeamMenu(token, chatId, staffMember.role, blueprint);
        return;
      }
      if (staffMember && prevMode === "admin_channel_add") {
        await sendAdminChannelsMenu(token, chatId, staffMember.role);
        return;
      }
      if (staffMember && (prevMode === "admin_edit_plan" || prevMode === "admin_add_plan")) {
        await sendAdminPlansEditMenu(token, chatId);
        return;
      }
      if (staffMember && (prevMode === "admin_grant_vip" || prevMode === "admin_revoke_vip" || prevMode === "admin_revoke_vip_tier" || prevMode === "admin_revoke_premium_tier" || prevMode === "admin_edit_card" || prevMode === "admin_edit_bank")) {
        await sendAdminVipHub(token, chatId);
        return;
      }
      if (staffMember && prevMode === "admin_batch_episodes") {
        await sendAdminCatalogToolsMenu(token, chatId);
        return;
      }
      if (staffMember && (prevMode.startsWith("admin_") || prevMode === "founder_add_target" || prevMode === "founder_allow_add")) {
        await sendAdminHome(token, chatId, userId, isPersonalBot, blueprint);
        return;
      }
      if (prevMode === "ai_chat") {
        await sendAiHubMenu(token, chatId, userId, isStaff);
        return;
      }
      if (prevMode === "awaiting_request" || prevMode === "awaiting_admin_message" || prevMode === "awaiting_bot_token") {
        await sendUserProfileHub({ token, chatId, userId, userRecord, staffMember: staffMember ?? null, blueprint });
        return;
      }
      if (prevMode === "awaiting_payment_receipt" || prevMode === "awaiting_bot_payment_receipt") {
        await sendPremiumMenu(token, chatId, userId, blueprint);
        return;
      }

      const behaviors = getBotBehaviors();
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text:
          behaviors.mainMenuHeader ||
          "❌ Jarayon bekor qilindi. <b>CINEROVA Asosiy Menyusi</b>dasiz:",
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (data === "ai:chat") {
      userDialogModes.set(mKey, "ai_chat");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "💬 <b>AI Erkin Savol-Javob (ChatGPT) rejimi faol!</b>",
          "",
          "Istalgan mavzuda savol bering — fan, dasturlaş, tarix, biznes, matn yoziş, maslahat yoki kino tavsiyalari böyiça darhol javob beraman:",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "⏸ AI rejimini vaqtinça faolsizlantiriş",
                callback_data: "ai:exit_temp",
              },
            ],
          ],
        },
      });
      return;
    }

    if (data === "ai:image") {
      userDialogModes.set(mKey, "idle");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "Kechirasiz, men rasm yarata olmayman. Lekin kinolar qidiriş, maslahat oliş yoki istalgan savolingizga javob berişda yordam bera olaman.",
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "💬 AI Savol-javob", callback_data: "ai:chat" }],
            [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
          ],
        },
      });
      return;
    }

    if (data === "ai:exit_temp") {
      userDialogModes.set(mKey, "idle");
      setSozlashSessionActive(userId, false);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "⏸ <b>AI rejimi vaqtinça faolsizlantirildi.</b>\n\nEndi odatiy katalog va tugmalardan foydalanişingiz mumkin. Qayta yoqiş uçun «🤖 AI Yordamçi» tugmasini bosing.",
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (data === "media:find") {
      userDialogModes.set(mKey, "awaiting_movie_find");
      await sendMovieFindPrompt(token, chatId);
      return;
    }

    if (data.startsWith("fnd:")) {
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        return;
      }
      if (data === "fnd:home") {
        setFounderElevation(userId, true);
        await sendFounderStealthHub(token, chatId, userId, 10 * 60_000);
        return;
      }
      if (data === "fnd:activate") {
        setFounderElevation(userId, true);
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "⚡ <b>Founder yaşirin qobilyati faollaştirildi!</b>\n\nEndi barcha maxfiy nazorat va boşqaruv imkoniyatlari yoqilgan.",
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(true, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      if (
        data === "fnd:self_owner" ||
        data === "fnd:self_admin" ||
        data === "fnd:self_vip" ||
        data === "fnd:self_user"
      ) {
        const targetStealth =
          data === "fnd:self_owner"
            ? "owner"
            : data === "fnd:self_admin"
              ? "admin"
              : data === "fnd:self_vip"
                ? "vip"
                : "user";
        setFounderStealthRole({ founderId: userId, role: targetStealth });
        setFounderElevation(userId, false);
        const nowStaff = Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint));
        const label =
          targetStealth === "owner"
            ? "👑 Owner"
            : targetStealth === "admin"
              ? "🛡 Admin"
              : targetStealth === "vip"
                ? "💎 VIP"
                : "👤 Oddiy foydalanuvçi";
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Yaşirin rol muvaffaqiyatli belgilandi: <b>${label}</b>.\nMaxfiy nazoratni qayta oçiş uçun istalgan vaqt <code>/founder</code> yuboring.`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(nowStaff, isPersonalBot, userId),
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        if (nowStaff) {
          await sendAdminHome(token, chatId, userId, isPersonalBot, blueprint);
        }
        return;
      }
      if (data === "fnd:allow_add") {
        userDialogModes.set(mKey, "founder_allow_add");
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: "🔑 <b>Founder ruxsatlar röyxatiga yangi ID qöşiş</b>\n\nFounder vakolatini çakira olişi mumkin bölgan şaxsning Telegram ID raqamini yuboring (masalan: <code>8744954482</code>):",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "fnd:home" }]],
          },
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      if (data.startsWith("fnd:allow_del:")) {
        const remId = Number(data.slice("fnd:allow_del:".length));
        try {
          removeAuthorizedFounderId(userId, remId);
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `🗑 <code>${remId}</code> Founder ruxsatlar röyxatidan olib taşlandi.`,
            parse_mode: "HTML",
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        } catch (err) {
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Olib taşlab bölmadi.")}`,
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        }
        await sendFounderStealthHub(token, chatId, userId, 10 * 60_000);
        return;
      }
      if (data === "fnd:add_prompt") {
        userDialogModes.set(mKey, "founder_add_target");
        const candidateRows = buildTeamCandidateRows("fnd:add_pick", [userId]);
        const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "🔄 <b>Yangi Founder tayinlaş (/founderadd)</b>",
            "",
            "Yangi Founder qilinadigan şaxsni quyidan tanlang YOKI uning <code>@username</code> ini / Telegram ID sini yuboring (yoxud xabarini forward qiling):",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...candidateRows,
              [{ text: "❌ Bekor qiliş", callback_data: "fnd:home" }],
            ],
          },
        });
        scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        return;
      }
      if (data.startsWith("fnd:add_pick:")) {
        const targetUid = Number(data.slice("fnd:add_pick:".length));
        userDialogModes.set(mKey, "idle");
        const picked = findUserByIdOrUsername(String(targetUid));
        if (!picked) {
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Foydalanuvçi topilmadi.",
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
          return;
        }
        try {
          const res = transferTrueFounder({
            actorId: userId,
            targetTelegramUserId: picked.id,
            targetName: picked.name,
            targetUsername: picked.username,
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.newFounder.telegramUserId,
            text: "🛡 Sizga tizimning maxfiy <b>FOUNDER</b> vakolati ötkazildi! Faollaştiriş uçun <code>/founder</code> buyruğini yuboring.",
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(true, false, res.newFounder.telegramUserId),
          }).catch(() => undefined);
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `✅ Founder vakolati <b>${escapeHtml(res.newFounder.name)}</b> (ID: <code>${res.newFounder.telegramUserId}</code>) ga ötkazildi!`,
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(
              Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint)),
              isPersonalBot,
              userId
            ),
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        } catch (err) {
          const sent = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Founderni ötkazib bölmadi.")}`,
          });
          scheduleTelegramAutoDelete(token, chatId, sent?.message_id, 10 * 60_000);
        }
        return;
      }
    }

    if (data === "menu:commands") {
      await sendPublicCommandsTable(token, chatId, isStaff);
      return;
    }

    // Group menu guide callbacks (accessible inside group chats)
    if (data === "grp:guide" || data === "grp:jr_guide") {
      const botHandle = getPrimaryBotUsernameClean();
      const guideHtml =
        data === "grp:jr_guide"
          ? buildJoinRequestGuideHtml()
          : buildGroupSetupGuideHtml(
              botHandle,
              escapeHtml((cq.message?.chat as { title?: string } | undefined)?.title || "Guruh")
            );
      const dmRes = await callTelegramWithToken(token, "sendMessage", {
        chat_id: userId,
        text: guideHtml.slice(0, 4050),
        parse_mode: "HTML",
      }).catch(() => null);
      if (dmRes) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "✅ Töliq qöllanma şaxsiy çatingizga yuborildi!",
          show_alert: true,
        }).catch(() => undefined);
      } else {
        const sentGrp = await callTelegramWithToken<{ message_id?: number }>(token, "sendMessage", {
          chat_id: chatId,
          text: guideHtml.slice(0, 3900),
          parse_mode: "HTML",
        }).catch(() => null);
        scheduleTelegramAutoDelete(token, chatId, sentGrp?.message_id, 45_000);
      }
      return;
    }

    // In-group 30-game catalog & live multi-player / solo / bot engines
    if (data.startsWith("gc:f:")) {
      const parts = data.split(":");
      const filter = (parts[2] || "all") as GroupGameFilter;
      const page = Number(parts[3] || 0);
      const botHandle = getPrimaryBotUsernameClean();
      const card = renderGameCatalogMenu(filter, page, escapeHtml, botHandle);
      if (cq.message?.message_id) {
        const edited = await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        }).catch(() => null);
        if (edited) return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: card.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: card.inline_keyboard },
      }).catch(() => undefined);
      return;
    }
    if (data.startsWith("gc:i:")) {
      const gameId = data.slice("gc:i:".length);
      const card = renderGameDetailCard(gameId);
      if (!card) return;
      if (cq.message?.message_id) {
        const edited = await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        }).catch(() => null);
        if (edited) return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: card.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: card.inline_keyboard },
      }).catch(() => undefined);
      return;
    }
    if (data.startsWith("gc:s:")) {
      const gameId = data.slice("gc:s:".length);
      if (gameId === "xo_duel") {
        const game = startGroupXoGame(chatId, { id: userId, name: cq.from.first_name || "Öyinçi" });
        const rendered = renderGroupXoMessage(game, escapeHtml);
        if (cq.message?.message_id) {
          const edited = await callTelegramWithToken(token, "editMessageText", {
            chat_id: chatId,
            message_id: cq.message.message_id,
            text: rendered.text,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: rendered.inline_keyboard },
          }).catch(() => null);
          if (edited) return;
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: rendered.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rendered.inline_keyboard },
        }).catch(() => undefined);
        return;
      }
      const card = startCatalogGameSession(
        gameId,
        chatId,
        { id: userId, name: cq.from.first_name || "Öyinçi" },
        escapeHtml
      );
      if (!card) return;
      if (cq.message?.message_id) {
        const edited = await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: card.inline_keyboard },
        }).catch(() => null);
        if (edited) return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: card.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: card.inline_keyboard },
      }).catch(() => undefined);
      return;
    }
    if (data.startsWith("gx2:")) {
      const parts = data.split(":");
      const sId = parts[1] || "";
      const arg = parts.slice(2).join(":");
      const res = handleCatalogGameAction(
        sId,
        arg,
        { id: userId, name: cq.from.first_name || "Öyinçi" },
        escapeHtml
      );
      if (res.alert) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: res.alert,
          show_alert: true,
        }).catch(() => undefined);
      }
      if (res.card && cq.message?.message_id) {
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: res.card.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: res.card.inline_keyboard },
        }).catch(() => undefined);
      }
      return;
    }

    // In-group playable game callbacks (Quiz, X va O, Dice) — edit existing card cleanly to prevent spam stacking!
    if (data === "gg:dice") {
      await callTelegramWithToken(token, "sendDice", { chat_id: chatId, emoji: "🎲" }).catch(() => undefined);
      return;
    }
    if (data === "gq:new") {
      const session = startGroupQuizSession(chatId);
      const rendered = renderGroupQuizMessage(session, escapeHtml);
      const msgMarkup = (
        cq.message as
          | { reply_markup?: { inline_keyboard?: Array<Array<{ callback_data?: string }>> } }
          | undefined
      )?.reply_markup;
      const isFromGameCard = Boolean(
        msgMarkup?.inline_keyboard?.flat().some((b) => /^(?:gq:|gx:|gg:)/.test(String(b.callback_data || "")))
      );
      if (isFromGameCard && cq.message?.message_id) {
        const edited = await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: rendered.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rendered.inline_keyboard },
        }).catch(() => null);
        if (edited) return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: rendered.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: rendered.inline_keyboard },
      }).catch(() => undefined);
      return;
    }
    if (data.startsWith("gq:a:")) {
      const parts = data.split(":");
      const gId = parts[2] || "";
      const optIdx = Number(parts[3] ?? -1);
      const res = answerGroupQuiz(gId, userId, cq.from.first_name || "A’zo", optIdx);
      if (res.status === "missing") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu viktorina tugagan. Yangisini boşlang!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (res.status === "already") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu savolga allaqaçon javob berdingiz!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text:
          res.status === "correct"
            ? "✅ Töğri javob! +10 ball!"
            : `❌ Xato! Töğri javob: ${res.correctOption || ""}`,
        show_alert: true,
      }).catch(() => undefined);
      if (res.session && cq.message?.message_id) {
        const rendered = renderGroupQuizMessage(res.session, escapeHtml);
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: rendered.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rendered.inline_keyboard },
        }).catch(() => undefined);
      }
      return;
    }
    if (data.startsWith("gq:n:")) {
      const gId = data.slice("gq:n:".length);
      const session = advanceGroupQuiz(gId);
      if (session && cq.message?.message_id) {
        const rendered = renderGroupQuizMessage(session, escapeHtml);
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: rendered.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rendered.inline_keyboard },
        }).catch(() => undefined);
      }
      return;
    }
    if (data === "gx:new") {
      const game = startGroupXoGame(chatId, { id: userId, name: cq.from.first_name || "Öyinçi" });
      const rendered = renderGroupXoMessage(game, escapeHtml);
      const msgMarkup = (
        cq.message as
          | { reply_markup?: { inline_keyboard?: Array<Array<{ callback_data?: string }>> } }
          | undefined
      )?.reply_markup;
      const isFromGameCard = Boolean(
        msgMarkup?.inline_keyboard?.flat().some((b) => /^(?:gq:|gx:|gg:)/.test(String(b.callback_data || "")))
      );
      if (isFromGameCard && cq.message?.message_id) {
        const edited = await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: rendered.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rendered.inline_keyboard },
        }).catch(() => null);
        if (edited) return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: rendered.text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: rendered.inline_keyboard },
      }).catch(() => undefined);
      return;
    }
    if (data.startsWith("gx:m:")) {
      const parts = data.split(":");
      const gId = parts[2] || "";
      const cellIdx = Number(parts[3] ?? -1);
      const res = playGroupXoMove(gId, userId, cq.from.first_name || "Öyinçi", cellIdx);
      if (res.status === "missing") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Öyin topilmadi. Yangisini boşlang!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (res.status === "finished") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu öyin tugagan! «🔄 Yana öynaş» ni bosing.",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (res.status === "occupied") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu katak band!",
        }).catch(() => undefined);
        return;
      }
      if (res.status === "not_your_turn") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Hozir raqibingizning navbati!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (res.status === "spectator") {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu öyinda 2 kişi band. Yangisini boşlang!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (res.game && cq.message?.message_id) {
        const rendered = renderGroupXoMessage(res.game, escapeHtml);
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: rendered.text,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: rendered.inline_keyboard },
        }).catch(() => undefined);
      }
      return;
    }

    // Zayafka (Join Request) strict user confirmation callback
    if (data.startsWith("jr:verify:")) {
      const reqId = Number(data.slice("jr:verify:".length));
      const reqRow = getPendingJoinRequestById(reqId);
      if (!reqRow) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu zayafka topilmadi yoki allaqaçon körib çiqilgan.",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (reqRow.userId !== userId && !isStaff) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Bu tugma faqat zayafka yuborgan foydalanuvçi uçun!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      // STRICT: reject if user has NOT started the bot!
      if (!hasUserStartedBot(reqRow.userId)) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "❌ Avval botga kirib /start bosing, söngra qayta «✅ Tasdiqlaş» tugmasini bosing!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      const jCfg = getJoinRequestChat(reqRow.chatId);
      if (jCfg?.mode === "auto") {
        try {
          await callTelegramWithToken(token, "approveChatJoinRequest", {
            chat_id: reqRow.chatId,
            user_id: reqRow.userId,
          });
          markJoinRequestDecided(reqId, "approved");
          incrementJoinRequestCounter(reqRow.chatId, "auto");
          scheduleCloudSync();
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "✅ Tasdiqlandi! Zayafkangiz qabul qilindi.",
            show_alert: true,
          }).catch(() => undefined);
        } catch (err) {
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: `❌ ${err instanceof Error ? err.message : "Xatolik"}`.slice(0, 180),
            show_alert: true,
          }).catch(() => undefined);
        }
        return;
      }
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "✅ Bot faollaştirildi! Zayafkangiz adminga tasdiqlaş uçun tayyor.",
        show_alert: true,
      }).catch(() => undefined);
      return;
    }

    if (data.startsWith("grp:verify:")) {
      const parts = data.split(":");
      const targetGroupId = Number(parts[2]);
      const targetUserId = Number(parts[3]);
      if (targetUserId && userId !== targetUserId && !isStaff) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "⚠️ Bu tugma faqat ogohlantirilgan foydalanuvçi uçun!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      // STRICT: NEVER verify or unmute if user has NOT started the bot!
      if (!hasUserStartedBot(userId)) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "❌ Bekor qilindi! Avval botga kirib /start bosing, söngra qayta «✅ Tasdiqlaş» tugmasini bosing.",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      const gate = getGroupGate(targetGroupId);
      const evalRes = await evaluateGroupMemberRequirements(token, targetGroupId, userId);
      if (!evalRes.ok) {
        const missingParts: string[] = [];
        if (evalRes.needBotStart) {
          missingParts.push("Botga kirib /start bosing");
        }
        if (evalRes.missingTargets.length > 0) {
          missingParts.push(
            `Obuna böling: ${evalRes.missingTargets.map((m) => m.targetTitle).join(", ")}`
          );
        }
        if (evalRes.minInvites > 0 && evalRes.currentInvites < evalRes.minInvites) {
          missingParts.push(
            `Odam qöşing: ${evalRes.currentInvites}/${evalRes.minInvites}`
          );
        }
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: `❌ Hali bajarilmadi:\n${missingParts.join("\n")}`.slice(0, 195),
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      markGroupMemberVerified(targetGroupId, userId);
      scheduleCloudSync();
      await unmuteUserInGroup(token, targetGroupId, userId, gate?.chatType || "supergroup");
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "✅ Tasdiqlandi! Çeklov olib taşlandi, endi guruhda yoza olasiz.",
        show_alert: true,
      }).catch(() => undefined);
      if (cq.message?.message_id) {
        void callTelegramWithToken(token, "deleteMessage", {
          chat_id: chatId,
          message_id: cq.message.message_id,
        }).catch(() => undefined);
      }
      return;
    }

    if (data === "menu:main") {
      userDialogModes.set(mKey, "idle");
      clearUserNavStack(mKey);
      setSozlashSessionActive(userId, false);
      const behaviors = getBotBehaviors();
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: behaviors.mainMenuHeader || "🎬 <b>CINEROVA Asosiy Menyusi</b>\nFilm kodi (masalan: <code>1</code>) yoki nomini yozing yoxud pastdagi bölimlardan birini tanlang:",
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      return;
    }

    if (data === "menu:catalog") {
      pushUserNavRoute(mKey, { kind: "catalog" });
      await sendCatalogCategoriesMenu(token, chatId);
      return;
    }

    if (data.startsWith("grp:fine_check:")) {
      const parts = data.split(":");
      const targetGroupId = Number(parts[2]);
      const targetUserId = Number(parts[3]);
      if (targetUserId && userId !== targetUserId && !isStaff) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "⚠️ Bu tugma faqat jarima berilgan foydalanuvçi uçun!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      const pStatus = evaluateGroupPenaltyStatus(targetGroupId, targetUserId || userId);
      if (pStatus.hasPenalty && pStatus.remainingInvites > 0) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: `❌ Hali bajarilmadi: ${pStatus.addedSincePenalty}/${pStatus.requiredInvites} ta odam qöşildi (qoldi: ${pStatus.remainingInvites} ta).`,
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      clearGroupPenalty(targetGroupId, targetUserId || userId);
      scheduleCloudSync();
      const gate = getGroupGate(targetGroupId);
      await unmuteUserInGroup(token, targetGroupId, targetUserId || userId, gate?.chatType || "supergroup");
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "✅ Jarima bajarildi! Çeklov olib taşlandi.",
        show_alert: true,
      }).catch(() => undefined);
      if (cq.message?.message_id) {
        void callTelegramWithToken(token, "deleteMessage", {
          chat_id: chatId,
          message_id: cq.message.message_id,
        }).catch(() => undefined);
      }
      return;
    }

    if (data === "eng:hub") {
      await sendEngagementHub(token, chatId);
      return;
    }

    if (data === "eng:passport" || data === "eng:top_viewers") {
      const pp = getKinoPassport(userId);
      const top = getBiMonthlyViewerLeaderboard(10);
      const barLen = 10;
      const filled = Math.max(0, Math.min(barLen, Math.round((pp.progressPercent / 100) * barLen)));
      const bar = `${"▰".repeat(filled)}${"▱".repeat(barLen - filled)}`;
      const lines = [
        `${pp.levelBadge} <b>Kino-Pasport</b>`,
        "",
        `• Daraja: <b>${pp.levelNumber}-daraja</b> · Maqom: <b>${pp.levelTitleUz}</b>`,
        `• Jami körilganlar: <b>${pp.totalWatched} ta</b>`,
        `• 2 oylik mavsum (${pp.biMonthlyLabelUz}): <b>${pp.biMonthlyWatched} ta</b>${pp.biMonthlyRank ? ` (<b>#${pp.biMonthlyRank}</b>-örin)` : ""}`,
        `• Keyingi maqom (<b>${pp.nextLevelTitleUz}</b>): ${pp.totalWatched}/${pp.nextLevelTarget}`,
        `  <code>${bar}</code> ${pp.progressPercent}%`,
        "",
        "🎁 <b>Har 2 oyda Top 3 mukofot:</b>",
        "🥇 1-örin — <b>1 oylik (30 kun) Premium</b>",
        "🥈 2-örin — <b>15 kunlik Premium</b>",
        "🥉 3-örin — <b>10 kunlik Premium</b>",
        "",
        "📈 <i>Daraja va maqom çeksiz ösib boradi: Tomoşaçi → Kinoman → Rejissyor → Afsona → Kino Ustasi → Oltin Tomoşaçi → Akademik → Kino Qiroli → Super Yulduz → Mutlaq Afsona I, II, III...</i>",
      ];
      if (top.length > 0) {
        lines.push("", `<b>🏆 ${pp.biMonthlyLabelUz} — Top tomoşaçilar:</b>`);
        top.forEach((item) => {
          const medal = item.rank === 1 ? "🥇" : item.rank === 2 ? "🥈" : item.rank === 3 ? "🥉" : `${item.rank}.`;
          const prize = item.rank === 1 ? " · <i>(30 kun Premium)</i>" : item.rank === 2 ? " · <i>(15 kun Premium)</i>" : item.rank === 3 ? " · <i>(10 kun Premium)</i>" : "";
          lines.push(`${medal} ${item.levelBadge} ${escapeHtml(item.displayName)} — <b>${item.watchedCount} ta</b>${prize}`);
        });
      } else {
        lines.push("", "<i>Bot haqiqiy körişlarni avtomatik hisoblaydi (tez ötib ketilganlar kirmaydi).</i>");
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🔄 Yangilaş", callback_data: "eng:passport" }],
            [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
          ],
        },
      });
      return;
    }

    if (data === "eng:bookmarks") {
      const bms = listWatchBookmarks(userId, 15);
      const lines = ["🔖 <b>Köriş xatçöplari (Töxtagan joylarim)</b>", ""];
      const kb: Array<Array<Record<string, unknown>>> = [];
      if (bms.length === 0) {
        lines.push("<i>Hozirça xatçöp yöq. Istalgan film yoki serial kartasidagi «🔖 Töxtagan joyim» tugmasini bosing.</i>");
      } else {
        bms.forEach((b, i) => {
          lines.push(
            `${i + 1}. <b>${escapeHtml(b.movieTitle)}</b> — ${b.season}-fasl, ${b.episode}-qism · <code>${escapeHtml(b.timestampText)}</code>`
          );
          kb.push([
            { text: `▶️ ${b.movieTitle.slice(0, 20)} (${b.timestampText})`, callback_data: `movie:${b.movieCode}` },
            { text: "🗑", callback_data: `bm:del:${b.movieCode}` },
          ]);
        });
      }
      kb.push([{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }]);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: kb },
      });
      return;
    }

    if (data.startsWith("bm:open:")) {
      const parts = data.split(":");
      const mvCode = parts[2] || "";
      const season = Math.max(1, Number(parts[3] || 1));
      const episode = Math.max(1, Number(parts[4] || 1));
      const mv = getMovieByCode(mvCode, true);
      if (!mv) return;
      pendingBookmarkTarget.set(userId, {
        movieCode: mv.code,
        movieTitle: mv.title,
        season,
        episode,
      });
      userDialogModes.set(mKey, "awaiting_bookmark_input");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `🔖 <b>${escapeHtml(mv.title)}</b> (${season}-fasl, ${episode}-qism)`,
          "",
          "Qaysi daqiqada töxtadingiz? Pastdagi tezkor tugmani bosing yoki öz vaqtingizni yozib yuboring (masalan: <code>23:15</code> yoki <code>1-fasl 4-qism 23:15</code>):",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "00:15", callback_data: `bm:q:${mv.code}:${season}:${episode}:00:15` },
              { text: "00:30", callback_data: `bm:q:${mv.code}:${season}:${episode}:00:30` },
              { text: "00:45", callback_data: `bm:q:${mv.code}:${season}:${episode}:00:45` },
            ],
            [
              { text: "01:00", callback_data: `bm:q:${mv.code}:${season}:${episode}:01:00` },
              { text: "01:15", callback_data: `bm:q:${mv.code}:${season}:${episode}:01:15` },
              { text: "01:30", callback_data: `bm:q:${mv.code}:${season}:${episode}:01:30` },
            ],
            [{ text: "❌ Bekor qiliş", callback_data: "cancel_mode" }],
          ],
        },
      });
      return;
    }

    if (data.startsWith("bm:q:")) {
      const parts = data.split(":");
      const mvCode = parts[2] || "";
      const season = Math.max(1, Number(parts[3] || 1));
      const episode = Math.max(1, Number(parts[4] || 1));
      const tsText = parts.slice(5).join(":") || "00:15";
      const mv = getMovieByCode(mvCode, true);
      pendingBookmarkTarget.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (mv) {
        saveWatchBookmark({
          userId,
          movieCode: mv.code,
          movieTitle: mv.title,
          season,
          episode,
          timestampText: tsText,
        });
        scheduleCloudSync();
      }
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: `🔖 Saqlandi: ${season}-fasl, ${episode}-qism · ${tsText}`,
        show_alert: true,
      }).catch(() => undefined);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🔖 Xatçöp saqlandi: <b>${escapeHtml(mv?.title || mvCode)}</b> (${season}-fasl, ${episode}-qism · <code>${escapeHtml(tsText)}</code>)`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "▶️ Davom etiş", callback_data: `movie:${mvCode}` },
              { text: "🔖 Xatçöplarim", callback_data: "eng:bookmarks" },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("bm:del:")) {
      const mvCode = data.slice("bm:del:".length);
      deleteWatchBookmark(userId, mvCode);
      scheduleCloudSync();
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "🗑 Xatçöp öçirildi.",
      }).catch(() => undefined);
      const bms = listWatchBookmarks(userId, 15);
      const lines = ["🔖 <b>Köriş xatçöplari (Töxtagan joylarim)</b>", ""];
      const kb: Array<Array<Record<string, unknown>>> = [];
      if (bms.length === 0) {
        lines.push("<i>Hozirça xatçöp yöq.</i>");
      } else {
        bms.forEach((b, i) => {
          lines.push(
            `${i + 1}. <b>${escapeHtml(b.movieTitle)}</b> — ${b.season}-fasl, ${b.episode}-qism · <code>${escapeHtml(b.timestampText)}</code>`
          );
          kb.push([
            { text: `▶️ ${b.movieTitle.slice(0, 20)} (${b.timestampText})`, callback_data: `movie:${b.movieCode}` },
            { text: "🗑", callback_data: `bm:del:${b.movieCode}` },
          ]);
        });
      }
      kb.push([{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }]);
      if (cq.message?.message_id) {
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: lines.join("\n"),
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: kb },
        }).catch(() => undefined);
      }
      return;
    }

    if (data === "eng:gift") {
      const gift = claimDailyGiftBox(userId, cq.from.first_name || "A’zo");
      const kb: Array<Array<Record<string, unknown>>> = [];
      if (gift.recommendedMovie) {
        kb.push([{ text: `▶️ ${gift.recommendedMovie.title} köriş`, callback_data: `movie:${gift.recommendedMovie.code}` }]);
      }
      kb.push([{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }]);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `<b>${escapeHtml(gift.boxTitleUz)}</b>\n\n<b>${escapeHtml(gift.rewardTitleUz)}</b>\n${escapeHtml(gift.rewardBodyUz)}`,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: kb },
      });
      return;
    }

    if (data === "eng:poll_menu" || data.startsWith("poll_new:")) {
      const seedCode = data.startsWith("poll_new:") ? data.slice("poll_new:".length) : "";
      const created = createWatchPoll({
        creatorId: userId,
        creatorName: cq.from.first_name || "A’zo",
        movieCodes: seedCode ? [seedCode] : [],
      });
      if (!created) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "👥 So‘rovnoma uçun katalogda kamida 2 ta film bölişi kerak.",
        });
        return;
      }
      const msg = renderWatchPollMessage(created, blueprint?.botUsername);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: msg.text,
        parse_mode: "HTML",
        reply_markup: msg.reply_markup,
      });
      return;
    }

    if (data.startsWith("vote:")) {
      const parts = data.split(":");
      const pollId = parts[1] || "";
      const mvCode = parts[2] || "";
      const updated = castWatchPollVote(pollId, userId, mvCode);
      if (updated) {
        const msg = renderWatchPollMessage(updated, blueprint?.botUsername);
        if (cq.message?.message_id) {
          await callTelegramWithToken(token, "editMessageText", {
            chat_id: chatId,
            message_id: cq.message.message_id,
            text: msg.text,
            parse_mode: "HTML",
            reply_markup: msg.reply_markup,
          }).catch(() => undefined);
        }
      }
      return;
    }

    if (data === "eng:subs" || data.startsWith("sub_gn:")) {
      if (data.startsWith("sub_gn:")) {
        toggleGenreSubscription(userId, data.slice("sub_gn:".length));
      }
      const subs = getUserSubscriptions(userId);
      const gRows: Array<Array<Record<string, string>>> = [];
      for (let i = 0; i < SUBSCRIPTION_GENRES.length; i += 2) {
        gRows.push(
          SUBSCRIPTION_GENRES.slice(i, i + 2).map((g) => ({
            text: `${subs.genreKeys.includes(g.key) ? "✅ " : "🔔 "}${g.labelUz}`,
            callback_data: `sub_gn:${g.key}`,
          }))
        );
      }
      gRows.push([{ text: "⬅️ Katalog", callback_data: "menu:catalog" }]);
      const subText = `🔔 <b>Bildirişnomalar va obunalar</b>\n\nSevimli janringizni belgilang — yangi film qöşilsa bot darhol xabar beradi!\nFaol film eslatmalari: <b>${subs.movieCodes.length}</b> ta`;
      if (data.startsWith("sub_gn:") && cq.message?.message_id) {
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: subText,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: gRows },
        }).catch(() => undefined);
      } else {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: subText,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: gRows },
        });
      }
      return;
    }

    if (data.startsWith("bchat:")) {
      if (isPersonalBot) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "5 daqiqalik suhbat faqat asosiy CINEROVA botida işlaydi.",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      const isUnlimitedBlind = Boolean(isStaff || isUserPremium(userId));

      // ===== Moderation panel (authorized staff only!) =====
      if (data.startsWith("bchat:mod:")) {
        if (!isStaff) {
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "Bu bölim faqat vakolatli şaxslar uçun!",
            show_alert: true,
          }).catch(() => undefined);
          return;
        }
        if (data.startsWith("bchat:mod:list:")) {
          const rawFilter = data.slice("bchat:mod:list:".length);
          const filter =
            rawFilter === "all" || rawFilter === "resolved" ? rawFilter : "pending";
          await sendBlindChatModPanel(token, chatId, filter, cq.message?.message_id);
          return;
        }
        if (data.startsWith("bchat:mod:view:")) {
          const rid = data.slice("bchat:mod:view:".length);
          const rep = getBlindChatReportById(rid);
          if (!rep) return;
          const badge =
            rep.status === "appealed"
              ? "📝 <b>ARIZA — Körib çiqiş kutilmoqda</b>"
              : rep.status === "open"
                ? "⚠️ <b>ŞİKOYAT — Körib çiqiş kutilmoqda</b>"
                : rep.status === "reversed" || rep.status === "ai_reversed"
                  ? "↩️ <b>HAL QİLİNGAN — Asossiz (jarima şikoyatçiga ötdi)</b>"
                  : "✅ <b>HAL QİLİNGAN — Asosli (jarima öz kuçida)</b>";
          const headerLines = [
            badge,
            "",
            `• Kod: <code>${rep.id}</code>`,
            `• 🔵 <b>Şikoyatçi:</b> ${formatBlindChatStaffUserLine(rep.reporterId)}`,
            `• 🔴 <b>Ayblanuvçi:</b> ${formatBlindChatStaffUserLine(rep.accusedId)}`,
            `• ⚠️ <b>Xabar:</b> ${rep.reportedText ? `«${escapeHtml(rep.reportedText)}»` : "<i>(belgilanmagan)</i>"}`,
            ...(rep.appealText ? [`• 📝 <b>Ariza:</b> «${escapeHtml(rep.appealText)}»`] : []),
            ...(rep.reviewedBy ? [`• 🛡 <b>Körib çiqdi:</b> ${escapeHtml(rep.reviewedBy)}`] : []),
            ...(rep.reviewedNote ? [`• 💬 <b>Xulosa:</b> ${escapeHtml(rep.reviewedNote)}`] : []),
          ];
          const isPending = rep.status === "open" || rep.status === "appealed";
          await sendBlindChatTranscriptChunks(token, chatId, rep, headerLines.join("\n"), {
            inline_keyboard: isPending
              ? [
                  [
                    { text: "✅ Asosli (jarima qolsin)", callback_data: `bchat:mod:uphold:${rep.id}`, style: "danger" },
                  ],
                  [
                    { text: "↩️ Asossiz — jarima şikoyatçiga!", callback_data: `bchat:mod:reverse:${rep.id}`, style: "success" },
                  ],
                  [{ text: "⬅️ Röyxatga qaytiş", callback_data: "bchat:mod:list:pending" }],
                ]
              : [[{ text: "⬅️ Röyxatga qaytiş", callback_data: "bchat:mod:list:all" }]],
          });
          return;
        }
        if (data.startsWith("bchat:mod:transcript:")) {
          const rid = data.slice("bchat:mod:transcript:".length);
          const rep = getBlindChatReportById(rid);
          if (!rep) return;
          await sendBlindChatTranscriptChunks(
            token,
            chatId,
            rep,
            `📜 <b>Anonim çat tarixi</b> · <code>${rep.id}</code>\n🔵 Şikoyatçi: ${formatBlindChatStaffUserLine(rep.reporterId)}\n🔴 Ayblanuvçi: ${formatBlindChatStaffUserLine(rep.accusedId)}`
          );
          return;
        }
        if (data.startsWith("bchat:mod:uphold:")) {
          const rid = data.slice("bchat:mod:uphold:".length);
          const reviewer = cq.from?.first_name ? `${cq.from.first_name} (Admin)` : `Admin ${userId}`;
          const res = resolveBlindChatReport({
            reportId: rid,
            verdict: "uphold",
            reviewerLabel: reviewer,
            noteUz: "Vakolatli şaxs yozişuv tarixini tekşirib, şikoyatni asosli deb topdi.",
            isAi: false,
          });
          if (!res.ok || !res.report) {
            await callTelegramWithToken(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: "Bu şikoyat allaqaçon hal qilingan.",
              show_alert: true,
            }).catch(() => undefined);
            return;
          }
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "✅ Şikoyat asosli deb topildi.",
            show_alert: true,
          }).catch(() => undefined);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.report.accusedId,
            text: `✅ <b>Arizangiz körib çiqildi (${escapeHtml(reviewer)}):</b>\nYozişuv tarixi tekşirildi — şikoyat asosli deb topildi va jarima öz kuçida qoldi.`,
            parse_mode: "HTML",
          }).catch(() => undefined);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.report.reporterId,
            text: "✅ <b>Şikoyatingiz tasdiqlandi.</b>\nVakolatli şaxslar suhbat tarixini tekşirib, şikoyatingizni asosli deb topdi. Rahmat!",
            parse_mode: "HTML",
          }).catch(() => undefined);
          await sendBlindChatModPanel(token, chatId, "pending");
          return;
        }
        if (data.startsWith("bchat:mod:reverse:")) {
          const rid = data.slice("bchat:mod:reverse:".length);
          const reviewer = cq.from?.first_name ? `${cq.from.first_name} (Admin)` : `Admin ${userId}`;
          const res = resolveBlindChatReport({
            reportId: rid,
            verdict: "reverse",
            reviewerLabel: reviewer,
            noteUz: "Heç qanday nomaqbul söz topilmadi — jarima yeçildi va asossiz şikoyat qilgan tomonga urildi.",
            isAi: false,
          });
          if (!res.ok || !res.report) {
            await callTelegramWithToken(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: "Bu şikoyat allaqaçon hal qilingan.",
              show_alert: true,
            }).catch(() => undefined);
            return;
          }
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "↩️ Jarima yeçildi va şikoyat qilgan odamga urildi!",
            show_alert: true,
          }).catch(() => undefined);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.report.accusedId,
            text: [
              "🎉 <b>Arizangiz qanoatlantirildi!</b>",
              "",
              `Vakolatli şaxs (${escapeHtml(reviewer)}) yozişuv tarixini tekşirdi — sizda heç qanday nomaqbul söz topilmadi.`,
              "✅ Jarimangiz darhol olib taşlandi va asossiz şikoyat qilgan odamga urildi!",
            ].join("\n"),
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "🔥 Suhbatga qaytiş", callback_data: "bchat:menu", style: "success" }],
              ],
            },
          }).catch(() => undefined);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: res.report.reporterId,
            text: [
              "🚫 <b>Asossiz şikoyat uçun jarima!</b>",
              "",
              "Yozişuv tarixi vakolatli şaxslar tomonidan tekşirildi — suhbatdoşingiz qoidani buzmagan.",
              "Yolğon / asossiz şikoyat yuborganingiz sababli 5 daqiqalik suhbat sizga <b>24 soatga</b> bloklandi!",
            ].join("\n"),
            parse_mode: "HTML",
          }).catch(() => undefined);
          await sendBlindChatModPanel(token, chatId, "pending");
          return;
        }
        return;
      }

      // ===== Profile onboarding (Gender -> Age Bracket -> Preferred Gender) =====
      if (data === "bchat:profile_reset") {
        upsertBlindChatProfile(userId, { gender: null, ageGroup: null, preferredGender: null });
        await sendBlindChatOnboardingStep(token, chatId, userId, cq.message?.message_id);
        return;
      }
      if (data.startsWith("bchat:set_gender:")) {
        const g = normalizeBlindChatGender(data.slice("bchat:set_gender:".length));
        if (!g) return;
        upsertBlindChatProfile(userId, { gender: g });
        await sendBlindChatOnboardingStep(token, chatId, userId, cq.message?.message_id);
        return;
      }
      if (data.startsWith("bchat:set_age:")) {
        const a = normalizeBlindChatAgeGroup(data.slice("bchat:set_age:".length));
        if (!a) return;
        upsertBlindChatProfile(userId, { ageGroup: a });
        await sendBlindChatOnboardingStep(token, chatId, userId, cq.message?.message_id);
        return;
      }
      if (data.startsWith("bchat:set_pref:")) {
        const pref = normalizeBlindChatPreferredGender(data.slice("bchat:set_pref:".length));
        if (!pref) return;
        upsertBlindChatProfile(userId, { preferredGender: pref });
        await sendBlindChatMenu(token, chatId, userId, isUnlimitedBlind, cq.message?.message_id);
        return;
      }

      if (data === "bchat:menu") {
        await sendBlindChatMenu(token, chatId, userId, isUnlimitedBlind);
        return;
      }
      if (data === "bchat:cancel") {
        leaveBlindChatQueue(userId);
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Navbatdan çiqdingiz.",
        }).catch(() => undefined);
        await sendBlindChatMenu(token, chatId, userId, isUnlimitedBlind, cq.message?.message_id);
        return;
      }
      if (data === "bchat:end") {
        const active = getActiveBlindChatForUser(userId);
        if (!active) {
          await sendBlindChatMenu(token, chatId, userId, isUnlimitedBlind, cq.message?.message_id);
          return;
        }
        const ended = finishBlindChatSession(active.id, "manual");
        if (ended) {
          await sendBlindChatDecisionPrompt(token, ended, "⏹ <b>Suhbat yakunlandi!</b>");
        }
        return;
      }
      if (data.startsWith("bchat:go:")) {
        const myProfile = getBlindChatProfile(userId);
        if (!isBlindChatProfileComplete(myProfile)) {
          await sendBlindChatOnboardingStep(token, chatId, userId, cq.message?.message_id);
          return;
        }
        const chosenInterest = data.slice("bchat:go:".length);
        const res = enqueueOrMatchBlindChat({
          userId,
          interest: chosenInterest,
          isUnlimited: isUnlimitedBlind,
        });
        if (res.status === "banned" || res.status === "already_active") {
          await sendBlindChatMenu(token, chatId, userId, isUnlimitedBlind, cq.message?.message_id);
          return;
        }
        if (res.status === "limit_reached") {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: [
              `🎟 <b>Bugungi bepul limit tugadi (${res.used}/${res.limit}).</b>`,
              "",
              "Ertaga yana 5 ta bepul anonim suhbat oçiladi yoki <b>Premium / VIP</b> bilan çeksiz suhbatlaşing!",
            ].join("\n"),
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "👑 Premium / VIP", callback_data: "menu:vip", style: "primary" }],
                [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
              ],
            },
          });
          return;
        }
        if (res.status === "waiting") {
          await sendBlindChatMenu(token, chatId, userId, isUnlimitedBlind, cq.message?.message_id);
          return;
        }
        const pA = getBlindChatProfile(res.session.userA);
        const pB = getBlindChatProfile(res.session.userB);
        for (const [uid, partnerProf] of [
          [res.session.userA, pB],
          [res.session.userB, pA],
        ] as const) {
          const startText = [
            "🔥 <b>Suhbatdoş topildi!</b>",
            "",
            `• Suhbatdoş: <b>${getBlindChatGenderLabel(partnerProf.gender)}</b>, ${getBlindChatAgeLabel(partnerProf.ageGroup)}`,
            `• Mavzu: <b>${getBlindChatInterestLabel(res.interest)}</b>`,
            "• Vaqt: <b>5 daqiqa</b> (1 daqiqa qolganda ogohlantiramiz)",
            "• İsm va @username yopiq — faqat ikkingiz ham 👍 bossangiz oçiladi",
            "• Har bir kelgan xabar ostida <b>⏹ Töxtatiş</b> va <b>⚠️ Şikoyat</b> tugmalari çiqadi",
            "",
            "<i>Salom deb yozib boşlang!</i>",
          ].join("\n");
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: uid,
            text: startText,
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [
                  { text: "⏹ Suhbatni tugatiş", callback_data: "bchat:end" },
                  { text: "⚠️ Şikoyat", callback_data: `bchat:report:${res.session.id}`, style: "danger" },
                ],
              ],
            },
          }).catch(() => undefined);
        }
        return;
      }
      if (data.startsWith("bchat:like:")) {
        const sid = data.slice("bchat:like:".length);
        const out = recordBlindChatDecision(sid, userId, true);
        if (out.state === "not_found") return;
        if (out.state === "already_decided") {
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "Tanlovingiz allaqaçon saqlangan.",
          }).catch(() => undefined);
          return;
        }
        if (out.state === "waiting_partner") {
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "👍 Saqlandi! Suhbatdoşingiz javobini kutyapmiz...",
            show_alert: true,
          }).catch(() => undefined);
          return;
        }
        if (out.state === "revealed") {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: userId,
            text: [
              "🎉 <b>İkkingiz ham bir-biringizga yoqdingiz!</b>",
              "",
              `Suhbatdoşingiz profili:\n${buildBlindChatRevealLine(out.partnerId)}`,
            ].join("\n"),
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "🔄 Yana suhbatlaşiş", callback_data: "bchat:menu", style: "success" }],
              ],
            },
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: out.partnerId,
            text: [
              "🎉 <b>İkkingiz ham bir-biringizga yoqdingiz!</b>",
              "",
              `Suhbatdoşingiz profili:\n${buildBlindChatRevealLine(userId)}`,
            ].join("\n"),
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "🔄 Yana suhbatlaşiş", callback_data: "bchat:menu", style: "success" }],
              ],
            },
          }).catch(() => undefined);
          return;
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "ℹ️ Suhbatdoşingiz bu safar kontakt oçişni tanlamadi. Heç qisi yöq — yangi odam bilan sinab köring!",
          reply_markup: {
            inline_keyboard: [
              [{ text: "🔄 Keyingi odam", callback_data: "bchat:menu", style: "success" }],
            ],
          },
        });
        return;
      }
      if (data.startsWith("bchat:skip:")) {
        const sid = data.slice("bchat:skip:".length);
        const out = recordBlindChatDecision(sid, userId, false);
        if (out.state === "not_found") return;
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⏭ Suhbat izsiz yopildi. Yangi suhbatdoş tanlaşingiz mumkin:",
          reply_markup: {
            inline_keyboard: [
              [{ text: "🔄 Keyingi odam", callback_data: "bchat:menu", style: "success" }],
              [{ text: "⬅️ İmkoniyatlar", callback_data: "eng:hub" }],
            ],
          },
        });
        if (out.state === "closed" && out.partnerId) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: out.partnerId,
            text: "ℹ️ Suhbatdoşingiz keyingi suhbatga ötdi. Yangi suhbatdoş topişingiz mumkin!",
            reply_markup: {
              inline_keyboard: [
                [{ text: "🔄 Keyingi odam", callback_data: "bchat:menu", style: "success" }],
              ],
            },
          }).catch(() => undefined);
        }
        return;
      }
      if (data.startsWith("bchat:report:")) {
        const parts = data.slice("bchat:report:".length).split(":");
        const sid = parts[0];
        const msgId = parts[1] || null;
        const rep = reportBlindChatPartner(sid, userId, Date.now(), msgId);
        if (!rep.ok || !rep.partnerId || !rep.report) return;
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "⚠️ Şikoyat qabul qilindi. Suhbat yopildi.",
          show_alert: true,
        }).catch(() => undefined);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "✅ <b>Şikoyatingiz qabul qilindi va vakolatli şaxslarga yuborildi.</b>",
            "Suhbat darhol yopildi va bu odam bilan qayta ulanmaysiz.",
            "<i>Eslatma: agar şikoyatingiz asossiz deb topilsa, jarima sizga qöllaniladi.</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "🔄 Keyingi odam", callback_data: "bchat:menu", style: "success" }],
            ],
          },
        });
        const offendingLine = rep.report.reportedText
          ? `\n\n⚠️ <b>Şikoyat qilingan xabaringiz:</b>\n«${escapeHtml(rep.report.reportedText)}»`
          : "";
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: rep.partnerId,
          text: [
            rep.banned
              ? "🚫 <b>Takroriy şikoyatlar sababli</b> 5 daqiqalik suhbat siz uçun <b>24 soatga</b> bloklandi."
              : "⚠️ Suhbatdoşingiz sizning xabaringiz ustidan şikoyat yubordi va suhbat yopildi (yana 1 şikoyatda 24 soatlik blok).",
            offendingLine,
            "",
            "<i>Agar sizda heç qanday noqbul söz bölmasa, quyidagi tugma orqali ariza yuboring — vakolatli şaxslar yoki 35 daqiqada AI tekşirib jarimani yeçadi va şikoyat qiluvçiga uradi.</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "📝 Ariza yuboriş (jarimani yeçiş)",
                  callback_data: `bchat:appeal:${rep.report.id}`,
                  style: "primary",
                },
              ],
            ],
          },
        }).catch(() => undefined);

        // Immediately notify authorized staff with BOTH users & transcript button
        void notifyStaffBlindChatCase(
          token,
          rep.report,
          "⚠️ <b>YANGİ ŞİKOYAT — Anonim çat</b>",
          false
        );
        return;
      }
      if (data.startsWith("bchat:appeal:")) {
        const rid = data.slice("bchat:appeal:".length);
        const rep = getBlindChatReportById(rid);
        if (!rep || rep.accusedId !== userId) {
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: "Bu şikoyat böyiça ariza yuborib bölmaydi.",
            show_alert: true,
          }).catch(() => undefined);
          return;
        }
        if (rep.status !== "open") {
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text:
              rep.status === "appealed"
                ? "Arizangiz allaqaçon yuborilgan va körib çiqilmoqda!"
                : "Bu şikoyat allaqaçon körib çiqilgan.",
            show_alert: true,
          }).catch(() => undefined);
          return;
        }
        pendingBlindChatAppealReportId.set(userId, rid);
        userDialogModes.set(mKey, "bchat_appeal_reason");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "📝 <b>Ariza yuboriş (jarimani yeçiş)</b>",
            "",
            rep.reportedText
              ? `Şikoyat qilingan xabar: «${escapeHtml(rep.reportedText)}»\n`
              : "",
            "Qisqača tushuntirib yozing — nega bu şikoyat nohaq deb hisoblaysiz?",
            "<i>Sizning xabaringiz bilan birga ikkovingizning töliq yozişuv tarixingiz nuqtasigaça vakolatli şaxslarga yuboriladi. 35 daqiqa içida körib çiqilmasa, AI özi tahlil qilib xulosa çiqaradi.</i>",
          ].join("\n"),
          parse_mode: "HTML",
        });
        return;
      }
      return;
    }

    if (data.startsWith("sub_mv:")) {
      const mvCode = data.slice("sub_mv:".length);
      const nowSub = toggleMovieSubscription(userId, mvCode);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: nowSub
          ? `🔔 <b>Eslatma yoqildi!</b>\n#${escapeHtml(mvCode)} ga yangi qism qöşilsa darhol xabar beramiz.`
          : `🔕 #${escapeHtml(mvCode)} uçun eslatma öçirildi.`,
        parse_mode: "HTML",
      });
      return;
    }

    if (data === "menu:premieres") {
      pushUserNavRoute(mKey, { kind: "recent", page: 1 });
      await sendRecentMoviesMenu(token, chatId, 1, blueprint?.botUsername);
      return;
    }

    if (data === "menu:profile_refresh") {
      await sendUserProfileHub({
        token,
        chatId,
        userId,
        userRecord,
        staffMember: staffMember ?? null,
        blueprint,
        editMessageId: cq.message?.message_id,
      });
      return;
    }

    if (data === "menu:personal_bots") {
      if (isPersonalBot) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Şaxsiy bot yaratiş faqat asosiy @CINEROVA_Bot da mavjud.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      await sendPersonalBotsMenu(token, chatId, userId);
      return;
    }

    if (data === "pbots:referral") {
      if (isPersonalBot) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Referal dasturi faqat asosiy @CINEROVA_Bot da mavjud.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      await sendPersonalBotReferralView(token, chatId, userId);
      return;
    }

    if (data === "pbots:all_list") {
      if (isPersonalBot) return;
      await sendAllCreatedBotsListView(token, chatId, userId);
      return;
    }

    if (data === "pbots:my_list") {
      if (isPersonalBot) return;
      await sendMyCreatedBotsProjectView(token, chatId, userId);
      return;
    }

    if (data.startsWith("imp_ch_ok:") || data.startsWith("imp_ch_no:")) {
      if (isPersonalBot) return;
      if (!isImportApprovalAuthorized(userId)) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⛔ Bu amalni faqat bot egasi tasdiqlay oladi.",
        });
        return;
      }
      const approve = data.startsWith("imp_ch_ok:");
      const targetKey = data.slice(approve ? "imp_ch_ok:".length : "imp_ch_no:".length);
      const updated = setImportChannelApproval(targetKey, approve ? "approved" : "rejected");
      if (!updated) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Kanal topilmadi yoki öçirilgan.",
        });
        return;
      }
      const statusText = approve
        ? `✅ «<b>${escapeHtml(updated.name)}</b>» (${escapeHtml(updated.username)}) kanalidan kinolar importi <b>tasdiqlandi</b>!\nAvtomatik yuklaş boşlandi (faqat aniq filmlar qabul qilinadi, reklama va treylerlar filtrlanadi).`
        : `❌ «<b>${escapeHtml(updated.name)}</b>» (${escapeHtml(updated.username)}) kanalidan kinolar importi <b>bekor qilindi</b>. Heç qanday video yuklanmaydi.`;
      if (cq.message?.message_id) {
        await callTelegramWithToken(token, "editMessageText", {
          chat_id: chatId,
          message_id: cq.message.message_id,
          text: statusText,
          parse_mode: "HTML",
        }).catch(() => undefined);
      } else {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: statusText,
          parse_mode: "HTML",
        });
      }
      if (approve) {
        const numericChatId = Number(updated.chatId || targetKey);
        if (Number.isFinite(numericChatId) && numericChatId !== 0) {
          void startAutoChannelImportScan({
            token,
            channelChatId: numericChatId,
            channelTitle: updated.name,
            channelUsername: updated.username,
          }).catch((err) => {
            logToFile(
              "WARN",
              `Approved channel import scan error: ${err instanceof Error ? err.message : String(err)}`
            );
          });
        }
      }
      return;
    }

    if (data === "contact_admin") {
      userDialogModes.set(mKey, "awaiting_admin_message");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "💬 Administratorga xabaringizni yoki savolingizni yozib yuboring:",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "❌ Bekor qiliş", callback_data: "cancel_mode" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("page:")) {
      const slug = data.slice("page:".length);
      const pg = getBotPageBySlugOrCommand(slug);
      if (pg) {
        await sendBotPage(token, chatId, pg);
      } else {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Sahifa topilmadi yoki vaqtinça o‘chirilgan.",
        });
      }
      return;
    }

    if (data.startsWith("cat:")) {
      const catId = data.slice("cat:".length);
      if (catId === "recent_3d") {
        pushUserNavRoute(mKey, { kind: "recent", page: 1 });
        await sendRecentMoviesMenu(token, chatId, 1, blueprint?.botUsername);
        return;
      }
      if (catId === "popular_month") {
        pushUserNavRoute(mKey, { kind: "popular", page: 1 });
        await sendMonthlyPopularMoviesMenu(token, chatId, 1);
        return;
      }
      pushUserNavRoute(mKey, { kind: "category", categoryId: catId, sortBy: "new", page: 1 });
      await sendCategoryList(token, chatId, catId, "new", 1);
      return;
    }

    // Organic Growth & Contest callbacks (main bot only for contest)
    if (data === "konkurs:open" || data.startsWith("konkurs:")) {
      if (isPersonalBot) return;
      const activeChannels = getChannels().filter((c) => c.isActive);
      if (data === "konkurs:join_confirm") {
        if (activeChannels.length > 0) {
          const missing = await checkUserSubscriptions(token, userId, activeChannels);
          if (missing.length > 0) {
            await sendSubscriptionGate(token, chatId, missing, "konkurs");
            return;
          }
          await maybePromotePendingContestReferral(
            token,
            userId,
            cq.from.first_name ?? "Foydalanuvçi",
            cq.from.username
          );
        }
        const activeC = getActiveContest();
        if (activeC) {
          enrollUserInContest(activeC.id, userId);
        }
        await sendContestUserView(token, chatId, userId, blueprint, "hub");
        return;
      }
      const secMap: Record<string, "hub" | "rules" | "leaderboard" | "top" | "chance" | "ref"> = {
        "konkurs:open": "hub",
        "konkurs:rules": "rules",
        "konkurs:leaderboard": "leaderboard",
        "konkurs:top": "top",
        "konkurs:chance": "chance",
        "konkurs:ref": "ref",
      };
      const sec = secMap[data] || "hub";
      await sendContestUserView(token, chatId, userId, blueprint, sec);
      return;
    }

    if (data === "growth:share") {
      const botHandle = (blueprint?.botUsername || getPrimaryBotUsernameClean() || "CINEROVA_Bot").replace(/^@/, "");
      const refLink = `https://t.me/${botHandle}?start=ref_${userId}`;
      const publicMoviesCount = getMovies(true).filter((m) => !m.isHiddenSection).length;
      const forwardPost = buildInviteForwardPost({
        refLink,
        publicMoviesCount,
        mode: "general",
      });
      // 1) Pure forward-ready promo post (colored URL buttons preserved when forwarded)
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: forwardPost.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: forwardPost.inlineButtons,
        },
      });
      // 2) Short personal status & inline/copy shortcuts
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "👆 <b>Yuqoridagi postni töğridan-töğri forward qiling yoki pastdan 1 bosişda guruhga yuboring!</b>",
          "",
          `👥 Siz taklif qilgan jonli foydalanuvçilar: <b>${userRecord.referralsCount} ta</b>`,
          "<i>Post ichidagi havola va rangli tugmalar sizning şaxsiy referalingizga ulangan.</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📤 Guruhga yuboriş (İnlayn)", switch_inline_query: "kino", style: G },
              { text: "📋 Postni nusxalaş", copy_text: { text: forwardPost.copyText }, style: B },
            ],
            [
              { text: "⬅️ Profilga qaytiş", callback_data: "menu:profile" },
              { text: "🏠 Asosiy menyu", callback_data: "menu:main" },
            ],
          ],
        },
      });
      return;
    }

    if (data === "mybot_ref_post") {
      await sendPersonalBotReferralView(token, chatId, userId);
      return;
    }

    if (data === "vipref:open") {
      await sendVipReferralHub(token, chatId, userId, blueprint);
      return;
    }

    if (data === "vipref:top") {
      await sendVipReferralTop(token, chatId, userId);
      return;
    }

    if (data === "vipref:claim") {
      const claimRes = redeemReferralsForVipReward(userId);
      if (!claimRes.ok || !claimRes.expiresAt) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ ${escapeHtml(claimRes.reason || "Hali yetarli referal töplanmagan.")}`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "🎁 Referal postim (Forward)", callback_data: "vipref:open" }],
              [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
            ],
          },
        });
        return;
      }
      const expStr = new Date(claimRes.expiresAt).toLocaleDateString("uz-UZ");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "🎉👑 <b>TABRIKLAYMIZ! 3 OYLIK VIP FAOLLAŞTIRILDI!</b>",
          "",
          `• Sarflangan referallar: <b>${claimRes.requiredReferrals} ta</b>`,
          `• Muddat: <b>+${claimRes.days} kun (3 oy)</b>`,
          `• Tugash sanasi: <b>${expStr}</b>`,
          `• Qolgan referal balansi: <b>${claimRes.remainingReferrals} ta</b>`,
          "",
          "<i>Cheksiz qidiruv, cheksiz sevimlilar va barcha VIP imkoniyatlar oçildi! Yana 70 ta döst qöşib muddatni uzaytirişingiz mumkin.</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
      });
      const founderId = getTrueFounderUserId();
      if (founderId && founderId !== userId) {
        const who = cq.from.username
          ? `${cq.from.first_name ?? "Foydalanuvchi"} (@${cq.from.username})`
          : cq.from.first_name ?? `ID ${userId}`;
        void callTelegramWithToken(getBotToken() || token, "sendMessage", {
          chat_id: founderId,
          text: `👑 <b>Referal VIP faollaştirildi!</b>\nFoydalanuvchi: <b>${escapeHtml(who)}</b> (<code>${userId}</code>)\n${claimRes.requiredReferrals} ta döst → <b>+${claimRes.days} kun VIP</b> (gacha: ${expStr})`,
          parse_mode: "HTML",
        }).catch(() => undefined);
      }
      return;
    }

    // /maxfiy hidden section callbacks — MAIN BOT ONLY
    if (data.startsWith("hidden:")) {
      if (isPersonalBot) return;
      const hasUnlimited = Boolean(isStaff || isUserPremium(userId));
      if (data === "hidden:confirm_enter") {
        const res = consumeHiddenSectionUse(userId, hasUnlimited);
        if (!res.allowed) {
          await sendHiddenSectionGate(token, chatId, userId, false);
          return;
        }
        openHiddenSession(mKey);
        await sendHiddenSectionHome(token, chatId, userId, hasUnlimited, isStaff, mKey);
        return;
      }
      if (!isHiddenSessionActive(mKey) && !hasUnlimited) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⏱ Maxfiy bölim 25 daqiqa ötgani uçun avtomatik yopildi yoki hali oçilmagan.",
          reply_markup: {
            inline_keyboard: [[{ text: "🔐 Qaytadan kiriş", callback_data: "hidden:confirm_enter" }], [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }]],
          },
        });
        return;
      }
      if (data === "hidden:home") {
        if (hasUnlimited && !hiddenSectionUnlocked.has(mKey)) openHiddenSession(mKey);
        await sendHiddenSectionHome(token, chatId, userId, hasUnlimited, isStaff, mKey);
        return;
      }
      if (data.startsWith("hidden:poster:") && isStaff) {
        const targetMovieId = data.slice("hidden:poster:".length);
        pendingHiddenPosterMovieId.set(userId, targetMovieId);
        userDialogModes.set(mKey, "admin_hidden_poster");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🖼 Uşbu maxfiy kontent uçun tiniq poster (rasm) yuboring:",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: `hidden:item:${targetMovieId}` }]],
          },
        });
        return;
      }
      if (data === "hidden:search") {
        userDialogModes.set(mKey, "awaiting_hidden_code");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔎 Maxfiy bölim kodini yozing (masalan: <code>q1</code>):",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "⬅️ Orqaga", callback_data: "hidden:home" }]],
          },
        });
        return;
      }
      if (data === "hidden:upload_done") {
        pendingHiddenUploadTarget.delete(userId);
        userDialogModes.set(mKey, "idle");
        await sendHiddenSectionHome(token, chatId, userId, hasUnlimited, isStaff);
        return;
      }
      if (data === "hidden:upload_pick" && isStaff) {
        const hCats = getHiddenCategories();
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "➕ Video yuklaş uçun yaşirin bölimni tanlang:",
          reply_markup: {
            inline_keyboard: [
              ...hCats.map((c) => [
                { text: `📁 ${c.name}`, callback_data: `hidden:upload:${c.id}` },
              ]),
              [{ text: "⬅️ Maxfiy bölim", callback_data: "hidden:home" }],
            ],
          },
        });
        return;
      }
      if (data.startsWith("hidden:upload:") && isStaff) {
        const parts = data.slice("hidden:upload:".length).split(":");
        const targetCatId = parts[0];
        const parentMovieId = parts[1] || undefined;
        pendingHiddenUploadTarget.set(userId, { categoryId: targetCatId, parentMovieId });
        userDialogModes.set(mKey, "admin_hidden_upload");
        const cat = findCategoryByIdOrName(targetCatId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `📤 <b>Maxfiy bölimda video yuklaş rejimi</b>\nBölim: <b>${escapeHtml(cat?.name || targetCatId)}</b>\n\nEndi video fayllarni yuboring (nomi va izoh bilan). Barcha yuklangan videolar faqat <code>q*</code> kodlari bilan şu maxfiy bölimda saqlanadi.`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "✅ Yakunlaş", callback_data: "hidden:upload_done" }]],
          },
        });
        return;
      }
      if (data.startsWith("hidden:cat:")) {
        const parts = data.slice("hidden:cat:".length).split(":");
        const targetCatId = parts[0];
        if (targetCatId === "all") {
          await sendHiddenSectionHome(token, chatId, userId, hasUnlimited, isStaff, mKey);
          return;
        }
        const pageNum = Math.max(1, Number(parts[1] || 1));
        await sendHiddenCategoryList(token, chatId, targetCatId, pageNum, isStaff);
        return;
      }
      if (data.startsWith("hidden:item:")) {
        const movieId = data.slice("hidden:item:".length);
        const hMovie = getHiddenSectionMovies().find((m) => m.id === movieId);
        if (!hMovie) {
          await callTelegramWithToken(token, "sendMessage", { chat_id: chatId, text: "Kontent topilmadi." });
          return;
        }
        await sendHiddenItemDetail(token, chatId, hMovie, isStaff);
        return;
      }
      if (data.startsWith("hidden:sea:")) {
        const parts = data.slice("hidden:sea:".length).split(":");
        const movieId = parts[0];
        const seasonNum = Math.max(1, Number(parts[1] || 1));
        const pageNum = Math.max(1, Number(parts[2] || 1));
        const hMovie = getHiddenSectionMovies().find((m) => m.id === movieId);
        if (!hMovie) return;
        await sendHiddenItemDetail(token, chatId, hMovie, isStaff, seasonNum, pageNum);
        return;
      }
      if (data.startsWith("hidden:ep:")) {
        const epId = data.slice("hidden:ep:".length);
        const hiddenMovies = getHiddenSectionMovies();
        for (const hm of hiddenMovies) {
          const ep = getEpisodes(hm.id, true).find((e) => e.id === epId);
          if (ep) {
            await sendHiddenVideoOrFallback(token, chatId, hm, ep);
            return;
          }
        }
        await callTelegramWithToken(token, "sendMessage", { chat_id: chatId, text: "Qism topilmadi." });
        return;
      }
      return;
    }

    if (data.startsWith("recent_page:")) {
      const pageNum = Number(data.slice("recent_page:".length)) || 1;
      replaceCurrentNavRoute(mKey, { kind: "recent", page: pageNum });
      await sendRecentMoviesMenu(token, chatId, pageNum, blueprint?.botUsername);
      return;
    }

    if (data.startsWith("pop_page:")) {
      const pageNum = Number(data.slice("pop_page:".length)) || 1;
      replaceCurrentNavRoute(mKey, { kind: "popular", page: pageNum });
      await sendMonthlyPopularMoviesMenu(token, chatId, pageNum);
      return;
    }

    if (data.startsWith("cat_sort:")) {
      const [, catId, sortMode] = data.split(":");
      if (sortMode === "views") {
        pushUserNavRoute(mKey, { kind: "popular", page: 1 });
        await sendMonthlyPopularMoviesMenu(token, chatId, 1);
      } else {
        pushUserNavRoute(mKey, { kind: "recent", page: 1 });
        await sendRecentMoviesMenu(token, chatId, 1, blueprint?.botUsername);
      }
      return;
    }

    if (data.startsWith("cat_page:")) {
      const [, catId, sortMode, pageStr] = data.split(":");
      const resolvedSort = sortMode === "views" ? "views" : "new";
      const pageNum = Number(pageStr) || 1;
      replaceCurrentNavRoute(mKey, { kind: "category", categoryId: catId, sortBy: resolvedSort, page: pageNum });
      await sendCategoryList(token, chatId, catId, resolvedSort, pageNum);
      return;
    }

    if (data.startsWith("hist_page:")) {
      const pageNum = Number(data.slice("hist_page:".length)) || 1;
      replaceCurrentNavRoute(mKey, { kind: "history", page: pageNum });
      await sendWatchHistoryView(token, chatId, userId, pageNum);
      return;
    }

    if (data.startsWith("report_movie:")) {
      const code = data.slice("report_movie:".length).replace(/^#/, "");
      pendingReportCode.set(userId, code);
      userDialogModes.set(mKey, "awaiting_report_reason");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `⚠️ ${escapeHtml(code)} kodli film bo‘yicha qanday muammo bor? (masalan: video ochilmayapti, ovoz yo‘q, noto‘g‘ri qism). Matn yozing:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "cancel_mode" }]],
        },
      });
      return;
    }

    if (data.startsWith("ai_conf:") || data.startsWith("ai_canc:")) {
      if (!staffMember || (staffMember.role !== "founder" && staffMember.role !== "owner")) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 AI amallarini tasdiqlash faqat Owner uchun ruxsat etilgan.",
        });
        return;
      }
      const modId = data.split(":")[1];
      const decision = data.startsWith("ai_conf:") ? "approved" : "rejected";
      try {
        const res = resolveModerationItem(
          modId,
          decision,
          staffMember.role === "founder" ? "Tizim" : staffMember.name
        );
        const safeRes = redactFounderMetadataForViewer(
          staffMember.role,
          res.executionResult
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text:
            decision === "approved"
              ? `✅ Tasdiqlandi va bajarildi:\n${escapeHtml(safeRes)}`
              : `❌ So‘rov rad etildi: ${escapeHtml(res.item.title)}`,
          parse_mode: "HTML",
        });
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Tasdiqlashda xatolik.")}`,
          parse_mode: "HTML",
        });
      }
      return;
    }

    if (data.startsWith("series:")) {
      const movieId = data.slice("series:".length);
      const movie = getMovies(false).find((m) => m.id === movieId);
      if (!movie) return;
      const eps = getEpisodes(movie.id, false);
      const uniqueSeasons = Array.from(new Set(eps.map((e) => e.season))).sort((a, b) => a - b);
      if (uniqueSeasons.length > 1) {
        pushUserNavRoute(mKey, { kind: "series", movieId: movie.id });
      } else {
        pushUserNavRoute(mKey, { kind: "season", movieId: movie.id, season: uniqueSeasons[0] || 1, page: 1 });
      }
      await sendSeriesSeasonsMenu(token, chatId, movie, blueprint?.botUsername);
      return;
    }

    if (data.startsWith("season:")) {
      const [, movieId, seasonStr, pageStr] = data.split(":");
      const seasonNum = Number(seasonStr) || 1;
      const pageNum = Number(pageStr) || 1;
      const movie = getMovies(false).find((m) => m.id === movieId);
      if (!movie) return;
      pushUserNavRoute(mKey, { kind: "season", movieId, season: seasonNum, page: pageNum });
      await sendPaginatedEpisodesMenu(token, chatId, movie, seasonNum, pageNum, false, blueprint?.botUsername);
      return;
    }

    if (data.startsWith("ep_page:")) {
      const [, movieId, seasonStr, pageStr] = data.split(":");
      const seasonNum = Number(seasonStr) || 1;
      const pageNum = Number(pageStr) || 1;
      const movie = getMovies(false).find((m) => m.id === movieId);
      if (!movie) return;
      replaceCurrentNavRoute(mKey, { kind: "season", movieId, season: seasonNum, page: pageNum });
      await sendPaginatedEpisodesMenu(token, chatId, movie, seasonNum, pageNum, false, blueprint?.botUsername);
      return;
    }

    if (data.startsWith("watch:")) {
      const code = data.slice("watch:".length).replace(/^#/, "");
      await playMovieOrEpisodeVideo(token, chatId, userRecord, code, blueprint?.botUsername);
      return;
    }

    if (data.startsWith("ep:") || data.startsWith("movie:")) {
      const code = (data.includes(":") ? data.split(":")[1] : data).replace(/^#/, "");
      pushUserNavRoute(mKey, { kind: "movie", code });
      await deliverMovieOrEpisodeFlow(token, chatId, userRecord, code, blueprint?.botUsername);
      return;
    }

    if (data.startsWith("watched:")) {
      const pp = getKinoPassport(userId);
      await callTelegramWithToken(token, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: `ℹ️ «Kördim» tugmasi endi kerak emas — bot haqiqiy körişlarni avtomatik hisoblaydi! (Kino-Pasport: ${pp.totalWatched} ta)`,
        show_alert: true,
      }).catch(() => undefined);
      return;
    }

    if (data === "clear_history") {
      const batch = moveUserWatchHistoryToTrash(userId);
      if (!batch) {
        clearWatchHistory(userId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🗑 Köriş tarixingiz allaqachon böş.",
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text: `🗑 Köriş tarixingiz tozalandi (<b>${batch.historyCount} ta</b> yozuv).\n♻️ <b>3 kun</b> içida qaytarishingiz mumkin:`,
        reply_markup: {
          inline_keyboard: [
            [{ text: "♻️ Tozalangan tarixni qaytariş", callback_data: `restore_my_history:${batch.id}` }],
            [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
          ],
        },
      });
      return;
    }

    if (data.startsWith("restore_my_history:")) {
      const batchId = data.slice("restore_my_history:".length);
      const res = restoreUserWatchHistoryFromTrash(userId, batchId || undefined);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text: res.ok
          ? `♻️ <b>${res.restoredCount} ta</b> tarix yozuvi muvaffaqiyatli qaytarildi!`
          : "⚠️ Qaytariş muddati tugagan yoki saqlangan nusxa topilmadi.",
      });
      return;
    }

    if (data.startsWith("fnd:trash_") || data.startsWith("fnd:restore_")) {
      if (isPersonalBot || (!isTrueFounder(userId) && !isAuthorizedFounderId(userId))) {
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "Faqat Founder uçun!",
          show_alert: true,
        }).catch(() => undefined);
        return;
      }
      if (data === "fnd:trash_hub") {
        await sendFounderTrashOrRestoreMenu(token, chatId, "hub");
        return;
      }
      if (data === "fnd:restore_list") {
        await sendFounderTrashOrRestoreMenu(token, chatId, "restore");
        return;
      }
      if (data === "fnd:trash_confirm") {
        const allMovies = getMovies(false);
        const histCnt = Number(
          (getDb().prepare("SELECT COUNT(*) AS c FROM history").get() as { c?: number } | undefined)?.c || 0
        );
        const usersCnt = Number(
          (getDb().prepare("SELECT COUNT(*) AS c FROM users").get() as { c?: number } | undefined)?.c || 0
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text: [
            "⚠️ <b>TASDIQLAŞ — Botni 0 ga tozalaş</b>",
            "",
            `• Kinolar (<b>${allMovies.length} ta</b>), qismlar va tarix (<b>${histCnt} ta</b>) <b>hozir srazi 0 ga tuşiriladi</b>.`,
            `• Obunaçilar soni (<b>${usersCnt} ta</b>) va bot keşi ham <b>0 ga tozalanadi</b>.`,
            `• Töliq zaxira <b>3 kunlik savat + doimiy Founder arxivida</b> saqlanadi (istalgan vaqt qayta tiklay olasiz).`,
          ].join("\n"),
          reply_markup: {
            inline_keyboard: [
              [{ text: "🗑 HA, HAMMASINI 0 GA TOZALAŞ", callback_data: "fnd:trash_execute", style: "danger" }],
              [{ text: "❌ Bekor qiliş", callback_data: "fnd:trash_hub" }],
            ],
          },
        });
        return;
      }
      if (data === "fnd:trash_execute") {
        const { batch, archive } = moveGlobalMoviesAndHistoryToTrash(userId);
        clearAllRuntimeCaches();
        await syncSnapshotToCloud({ force: true, allowEmptyOverwrite: true }).catch(() => undefined);
        const snap = getRecoveryArchiveSnapshot(archive.id);
        if (snap) {
          void sendTrashArchiveDocumentToFounder(
            token,
            chatId,
            archive.id,
            snap,
            `🔐 Bot 0 ga tozalanishidan oldingi töliq zaxira (${batch.moviesCount} kino, ${batch.episodesCount} qism)`
          );
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text: [
            "🧹 <b>Bot muvaffaqiyatli 0 ga tozalandi!</b>",
            "",
            `• Aktiv kinolar: <b>0 ta</b> (savatda: ${batch.moviesCount} ta)`,
            `• Aktiv obunaçilar: <b>0 ta</b>`,
            `• Aktiv köriş tarixi: <b>0 ta</b> · Keş tozalandi`,
            `• 3 kunlik savat muddati: <b>${formatRemainingTrashTimeUz(batch.purgeAt)}</b>`,
            `• Doimiy Founder zaxira ID: <code>${archive.id}</code>`,
            "",
            "<i>Yangi kinolarni bemalol noldan qöşişingiz mumkin.</i>",
          ].join("\n"),
          reply_markup: {
            inline_keyboard: [
              [{ text: "♻️ Eski holatga qaytariş", callback_data: `fnd:restore_do:${batch.id}`, style: "primary" }],
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data.startsWith("fnd:trash_export:")) {
        const targetId = data.slice("fnd:trash_export:".length);
        const snap = getTrashBatchSnapshot(targetId) || getRecoveryArchiveSnapshot(targetId);
        if (!snap) {
          await callTelegramWithToken(token, "sendMessage", { chat_id: chatId, text: "⚠️ Zaxira topilmadi." });
          return;
        }
        await sendTrashArchiveDocumentToFounder(token, chatId, targetId, snap, "Founder talabi böyiça zaxira nusxa");
        return;
      }
      if (data === "fnd:trash_snapshot_now") {
        const arc = saveFounderRecoveryArchive(
          `Qölda saqlangan nusxa (${formatTashkentDateTime(new Date())})`,
          "manual"
        );
        const snap = getRecoveryArchiveSnapshot(arc.id);
        if (snap) {
          await sendTrashArchiveDocumentToFounder(token, chatId, arc.id, snap, "Qölda olingan Founder zaxirasi");
        }
        return;
      }
      if (data.startsWith("fnd:restore_do:")) {
        const targetId = data.slice("fnd:restore_do:".length);
        const res = restoreFromGlobalTrashOrArchive(targetId);
        if (res.ok) scheduleCloudSync();
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          parse_mode: "HTML",
          text: res.ok
            ? [
                "♻️ <b>Barcha ma’lumotlar muvaffaqiyatli tiklandi!</b>",
                `🎬 Kinolar: <b>${res.moviesRestored}</b>`,
                `📺 Qismlar: <b>${res.episodesRestored}</b>`,
                `📜 Tarix: <b>${res.historyRestored}</b>`,
              ].join("\n")
            : "❌ Zaxira topilmadi yoki tiklab bölmadi.",
          reply_markup: { inline_keyboard: [[{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]] },
        });
        return;
      }
      return;
    }

    if (data.startsWith("ad_click:")) {
      const adId = data.slice("ad_click:".length);
      const ad = trackAdClick(adId);
      if (ad) {
        const target =
          ad.adType === "channel_ad" && ad.targetChannel
            ? `https://t.me/${ad.targetChannel.replace(/^@/, "")}`
            : sanitizeHttpUrl(ad.linkUrl);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `📢 <b>${escapeHtml(ad.title)}</b>\n\n${escapeHtml(ad.text)}${target ? `\n\n🔗 ${escapeHtml(target)}` : ""}`,
          parse_mode: "HTML",
        });
      }
      return;
    }

    if (data.startsWith("cbtn:")) {
      const btnId = data.slice("cbtn:".length);
      const btn = getCustomButtons().find((b) => b.id === btnId);
      if (btn) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: btn.actionValue,
        });
      }
      return;
    }

    if (data.startsWith("check_sub:")) {
      const code = data.slice("check_sub:".length);
      const activeChannels = getChannels().filter((c) => c.isActive);
      const missing = await checkUserSubscriptions(token, userId, activeChannels);
      if (missing.length > 0) {
        await sendSubscriptionGate(token, chatId, missing, code || undefined);
        return;
      }
      if (!isPersonalBot) {
        await maybePromotePendingContestReferral(
          token,
          userId,
          cq.from.first_name ?? "Foydalanuvçi",
          cq.from.username
        );
      }
      if (code === "konkurs") {
        if (!isPersonalBot) {
          await sendContestUserView(token, chatId, userId, blueprint);
        }
      } else if (code) {
        await deliverMovieOrEpisodeFlow(token, chatId, userRecord, code, blueprint?.botUsername);
      } else {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Obunangiz tasdiqlandi! Endi film kodini yuborishingiz mumkin.",
        });
      }
      return;
    }

    if (data.startsWith("fav:")) {
      const code = data.slice("fav:".length).replace(/^#/, "");
      const res = toggleFavorite(userId, code);
      if (res.limitReached) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ Sevimlilar limiti to‘ldi (${res.limit} ta). Cheksiz saqlash uchun 👑 VIP yoki kengaytirilgan Premium tarifini faollashtiring.`,
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: res.saved
          ? `❤️ ${code} kodli film sevimlilaringizga saqlandi.`
          : `💔 ${code} kodli film sevimlilardan olib tashlandi.`,
      });
      return;
    }

    if (data.startsWith("req_movie:")) {
      const codeOrText = data.slice("req_movie:".length).replace(/^#/, "");
      const senderLabel = cq.from.username
        ? `${cq.from.first_name ?? "Foydalanuvçi"} (@${cq.from.username})`
        : cq.from.first_name ?? "Foydalanuvçi";
      const reqItem = addMovieRequest(
        userId,
        cq.from.username ? `@${cq.from.username}` : cq.from.first_name ?? "Foydalanuvchi",
        `Kod sörovi: ${codeOrText}`
      );
      await notifyMovieRequestToStaff(token, reqItem, senderLabel, blueprint);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "✅ Buyurtmangiz darhol administratorga yuborildi!",
      });
      return;
    }

    if (data === "id_lookup") {
      userDialogModes.set(mKey, "awaiting_id_lookup");
      await sendIdLookupPrompt(token, chatId);
      return;
    }

    if (data === "start_request") {
      userDialogModes.set(mKey, "awaiting_request");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "📝 Qaysi filmni qo‘shishimizni xohlaysiz? Film nomini yozib yuboring:",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "cancel_mode" }]],
        },
      });
      return;
    }

    if (data === "create_bot") {
      if (isPersonalBot) {
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Şaxsiy bot yaratiş faqat asosiy @CINEROVA_Bot da mavjud.",
          reply_markup: buildMainReplyKeyboard(isStaff, isPersonalBot, userId),
        });
        return;
      }
      userDialogModes.set(mKey, "awaiting_bot_token");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "🚀 <b>Yangi şaxsiy kino bot ulaş</b>",
          "",
          "@BotFather dan olgan bot tokeningizni şu yerga yuboring:",
          "<i>Namuna:</i> <code>1234567890:AAH...</code>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "menu:personal_bots" }]],
        },
      });
      return;
    }

    if (data.startsWith("user_reply_staff:")) {
      const routeTok = data.slice("user_reply_staff:".length);
      const route = getSupportRouteByToken(routeTok);
      if (route) {
        pendingUserReplyStaffId.set(userId, route.staffUserId);
      } else {
        pendingUserReplyStaffId.delete(userId);
      }
      userDialogModes.set(mKey, "awaiting_user_reply");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "↩️ Administratorga javobingizni yozing (matn, rasm yoki video yuborişingiz mumkin):",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "menu:main" }]],
        },
      });
      return;
    }

    // Personal bot owner interactive panel
    if (data.startsWith("mybot:")) {
      const botId = data.slice("mybot:".length);
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Siz faqat o‘z shaxsiy botingizni boshqarishingiz mumkin.",
        });
        return;
      }
      await sendPersonalBotManageCard(token, chatId, userId, bot);
      return;
    }

    if (data.startsWith("mybot_ext_pay:")) {
      const botId = data.slice("mybot_ext_pay:".length);
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Ruxsat rad etildi.",
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `💳 <b>${escapeHtml(bot.botUsername)} muddatini tölov orqali uzaytiriş</b>`,
          `📅 Joriy tugash sanasi: <b>${new Date(bot.expiresAt).toLocaleDateString("uz-UZ")}</b>`,
          "",
          "Qaysi muddatga uzaytirmoqchisiz? Paketni tanlang:",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            ...BOT_EXTENSION_PLANS.map((p) => [
              {
                text: `⏳ ${p.name} — ${p.priceUzs.toLocaleString("ru-RU")} söm`,
                callback_data: `mybot_pay_plan:${bot.id}:${p.id}`,
              },
            ]),
            [{ text: "⬅️ Orqaga", callback_data: `mybot:${bot.id}` }],
          ],
        },
      });
      return;
    }

    if (data.startsWith("mybot_pay_plan:")) {
      const [, botId, planId] = data.split(":");
      const bot = getPersonalBots().find((b) => b.id === botId);
      const plan = BOT_EXTENSION_PLANS.find((p) => p.id === planId);
      if (!bot || !plan) return;
      if (bot.ownerUserId !== userId && !isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Ruxsat rad etildi.",
        });
        return;
      }
      pendingBotExtPayment.set(userId, { botId: bot.id, planId: plan.id });
      userDialogModes.set(mKey, "awaiting_bot_payment_receipt");
      const rawCard = (getBotSettings().paymentCardInfo || bot.paymentCardInfo || "").trim();
      const hasRealCard = Boolean(rawCard && rawCard !== "8600 0000 1234 5678");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `💳 <b>${escapeHtml(bot.botUsername)} — ${escapeHtml(plan.name)}</b>`,
          `💰 Summa: <b>${plan.priceUzs.toLocaleString("ru-RU")} söm</b>`,
          "",
          hasRealCard
            ? `Uşbu kartaga tölov qiling: <code>${escapeHtml(rawCard)}</code>`
            : "Tölov kartasi malumotini oliş uçun «💬 Administratorga yoziş» tugmasini bosing.",
          "",
          "Tölov qilgandan söng <b>tölov çeki skrinşotini</b> yoki <b>çek raqamini</b> şu yerga yuboring:",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            ...(hasRealCard ? [] : [[buildAdminContactButton(bot.supportUsername)]]),
            [{ text: "❌ Bekor qiliş", callback_data: `mybot:${bot.id}` }],
          ],
        },
      });
      return;
    }

    if (data.startsWith("mybot_ext_ref:")) {
      const botId = data.slice("mybot_ext_ref:".length);
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Ruxsat rad etildi.",
        });
        return;
      }
      await sendPersonalBotReferralExtensionMenu(token, chatId, userId, bot);
      return;
    }

    if (data.startsWith("mybot_ref_redeem:")) {
      const [, botId, tierId] = data.split(":");
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Faqat bot egasi referal ballarini sarflay oladi.",
        });
        return;
      }
      const res = redeemReferralsForBotExtension({
        userId: bot.ownerUserId,
        botId: bot.id,
        tierId,
      });
      if (!res.ok || !res.bot || !res.tier) {
        const botHandle = getPrimaryBotUsernameClean();
        const refLink = `https://t.me/${botHandle}?start=${userId}`;
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ ${escapeHtml(res.reason || "Referal yetarli emas.")}\n\n🔗 Taklif havolangiz: <code>${escapeHtml(refLink)}</code>`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "📢 Taklif posti (Forward)", callback_data: "mybot_ref_post" }],
              [{ text: "⬅️ Orqaga", callback_data: `mybot_ext_ref:${bot.id}` }],
            ],
          },
        });
        return;
      }
      const rawTok = getPersonalBotTokenById(res.bot.id);
      if (rawTok) {
        void startPersonalBotWorker(res.bot, rawTok);
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `🎉 <b>Tabriklaymiz!</b>`,
          `🤖 <b>${escapeHtml(res.bot.botUsername)}</b> muddati referal orqali <b>+${res.tier.days} kun</b> ga uzaytirildi!`,
          `📅 Yangi tugash sanasi: <b>${new Date(res.bot.expiresAt).toLocaleDateString("uz-UZ")}</b>`,
          `🤝 Qolgan referal balansingiz: <b>${res.remainingReferrals} ta</b>`,
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "⚙️ Bot boşqaruvi", callback_data: `mybot:${res.bot.id}` }]],
        },
      });
      return;
    }

    if (data.startsWith("mybot_del_confirm:")) {
      const botId = data.slice("mybot_del_confirm:".length);
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) return;
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `⚠️ Rostdan ham <b>${escapeHtml(bot.botUsername)}</b> botini öçirmoqçimisiz?`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🗑 Ha, öçiriş", callback_data: `mybot_del_yes:${bot.id}` },
              { text: "❌ Bekor qiliş", callback_data: `mybot:${bot.id}` },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("mybot_del_yes:")) {
      const botId = data.slice("mybot_del_yes:".length);
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) return;
      stopPersonalBotWorker(bot.id);
      deletePersonalBotRecord(bot.id, userId, isStaff);
      resolveBotErrorsByBotId(
        bot.id,
        cq.from.username ? `@${cq.from.username}` : cq.from.first_name || `ID ${userId}`,
        bot.botUsername
      );
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🗑 <b>${escapeHtml(bot.botUsername)}</b> muvaffaqiyatli öçirildi.`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "🤖 Şaxsiy botlarim", callback_data: "menu:personal_bots" }]],
        },
      });
      return;
    }

    if (data.startsWith("mybot_toggle:")) {
      const botId = data.slice("mybot_toggle:".length);
      const bot = getPersonalBots().find((b) => b.id === botId);
      if (!bot) return;
      if (bot.ownerUserId !== userId && !isStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Ruxsat rad etildi.",
        });
        return;
      }
      if (!bot.isActive && bot.expiresAt <= Date.now()) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ <b>${escapeHtml(bot.botUsername)}</b> muddati tugagan. Işga tuşiriş uçun tölov yoki referal orqali muddatini uzaytiring:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "💳 Tölov orqali uzaytiriş", callback_data: `mybot_ext_pay:${bot.id}` },
                { text: "🤝 Referal orqali uzaytiriş", callback_data: `mybot_ext_ref:${bot.id}` },
              ],
            ],
          },
        });
        return;
      }
      const next = !bot.isActive;
      const updated = setPersonalBotActive(bot.id, userId, isStaff, next);
      if (updated) {
        if (next) {
          const raw = getPersonalBotTokenById(updated.id);
          if (raw) void startPersonalBotWorker(updated, raw);
        } else {
          stopPersonalBotWorker(updated.id);
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `${escapeHtml(updated.botUsername)} holati yangilandi: <b>${next ? "Faol" : "To‘xtatilgan"}</b>`,
          parse_mode: "HTML",
        });
      }
      return;
    }

    if (data === "vip_info") {
      await sendPremiumMenu(token, chatId, userId, blueprint);
      return;
    }

    if (data === "prem_back") {
      await sendPremiumMenu(token, chatId, userId, blueprint, {
        messageId: cq.message?.message_id,
      });
      return;
    }

    if (data.startsWith("prem_tier:")) {
      const t = data.slice("prem_tier:".length);
      const nextTier: "free" | "premium" | "vip" =
        t === "free" ? "free" : t === "premium" ? "premium" : "vip";
      await sendPremiumMenu(token, chatId, userId, blueprint, {
        messageId: cq.message?.message_id,
        selectedTier: nextTier,
      });
      return;
    }

    if (data.startsWith("prem_plan:")) {
      const planId = data.slice("prem_plan:".length);
      const plan = getVipPlans().find((p) => p.id === planId);
      await sendPremiumMenu(token, chatId, userId, blueprint, {
        messageId: cq.message?.message_id,
        selectedTier: plan?.tier === "vip" ? "vip" : "premium",
        selectedPlanId: planId,
      });
      return;
    }

    if (data === "vip_guide") {
      await sendVipPremiumGuide(token, chatId, userId);
      return;
    }

    if (data === "vip_web_pay") {
      const selPlan = pendingPremiumSelection.get(userId)?.planId || "vip-30";
      await sendPremiumCheckoutCardStep({
        token,
        chatId,
        userId,
        planId: selPlan,
        blueprint,
        messageId: cq.message?.message_id,
      });
      return;
    }

    if (data.startsWith("prem_checkout:") || data.startsWith("buy_prem:")) {
      const planId = data.startsWith("prem_checkout:")
        ? data.slice("prem_checkout:".length)
        : data.slice("buy_prem:".length);
      pendingPaymentPlanId.set(userId, planId);
      await sendPremiumCheckoutCardStep({
        token,
        chatId,
        userId,
        planId,
        blueprint,
        messageId: cq.message?.message_id,
      });
      return;
    }

    if (data.startsWith("pay_send_proof:")) {
      const planId = data.slice("pay_send_proof:".length);
      const plan = getVipPlans().find((p) => p.id === planId) ?? getVipPlans()[0];
      pendingPaymentPlanId.set(userId, plan?.id || planId);
      userDialogModes.set(mKey, "awaiting_payment_receipt");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `📩 <b>Tölov skrenşoti va xabar yuboriş</b>`,
          "",
          `📦 Tarif: <b>${escapeHtml(plan?.name || "VIP")}</b> — <b>${(plan?.priceUzs || 49000).toLocaleString("ru-RU")} söm</b>`,
          "",
          "📸 Endi shu yerga tölov çekining <b>rasmini (skrenşotini)</b> yuboring (xohlasangiz rasm ostiga qisqa xabar yoki çek raqamini ham yozishingiz mumkin).",
          "<i>Tekşirilgandan söng obunangiz avtomatik faollaşadi.</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "vip_info" }]],
        },
      });
      return;
    }

    if (data === "partner_info") {
      const settings = getBotSettings();
      const pubHandle = getPublicAdminSupportHandle(blueprint?.supportUsername);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `💼 <b>Reklama va hamkorlik</b>\n\n${escapeHtml(settings.adContactMessage)}${pubHandle ? `\n\nAloqa: ${escapeHtml(pubHandle)}` : ""}`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [buildAdminContactButton(blueprint?.supportUsername)],
            [{ text: "🏠 Asosiy menyu", callback_data: "menu:main" }],
          ],
        },
      });
      return;
    }

    // Staff Panel Callbacks (Role & Permission guarded — include adm_contest:, adm_grp_tog:, adm_ch_pick:)
    if (
      (data.startsWith("adm:") ||
        data.startsWith("adm_contest:") ||
        data.startsWith("adm_grp_") ||
        data.startsWith("adm_jr_") ||
        data.startsWith("adm_ch_pick:")) &&
      isStaff
    ) {
      if (data === "adm:home") {
        userDialogModes.set(mKey, "idle");
        pendingStaffMessageTarget.delete(userId);
        pendingStaffRequestId.delete(userId);
        pendingGroupForceTargetChatId.delete(userId);
        await sendAdminHome(token, chatId, userId, isPersonalBot, blueprint);
        return;
      }
      if (data === "adm:platform_bot" && isStaff) {
        await sendInBotPlatformHub(token, chatId, userId, isPersonalBot, blueprint);
        return;
      }
      const isTopStaff = staffMember?.role === "founder" || staffMember?.role === "owner";
      if (data === "adm:groups" && !isPersonalBot && isTopStaff) {
        await sendAdminGroupsTable(token, chatId);
        return;
      }
      if (data.startsWith("adm_grp_cfg:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_cfg:".length);
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data.startsWith("adm_grp_tog:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_tog:".length);
        toggleGroupGate(gId);
        scheduleCloudSync();
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data.startsWith("adm_grp_bot:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_bot:".length);
        const cur = getGroupControlSettings(gId);
        updateGroupControlSettings(gId, { requireBotStart: !cur.requireBotStart });
        scheduleCloudSync();
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data.startsWith("adm_grp_ad:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_ad:".length);
        const cur = getGroupControlSettings(gId);
        updateGroupControlSettings(gId, { antiAdEnabled: !cur.antiAdEnabled });
        scheduleCloudSync();
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data.startsWith("adm_grp_sw:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_sw:".length);
        const cur = getGroupControlSettings(gId);
        updateGroupControlSettings(gId, { antiSwearEnabled: !cur.antiSwearEnabled });
        scheduleCloudSync();
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data.startsWith("adm_grp_guide:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_guide:".length);
        const gate = getGroupGate(gId);
        const html = buildGroupSetupGuideHtml(getPrimaryBotUsernameClean(), gate ? escapeHtml(gate.title) : undefined);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: html.slice(0, 4050),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "⬅️ Guruh sozlamalari", callback_data: `adm_grp_cfg:${gId}` }]],
          },
        });
        return;
      }
      if (data.startsWith("adm_grp_inv:") && !isPersonalBot && isTopStaff) {
        const parts = data.split(":");
        const gId = parts[1] || "";
        const n = Number(parts[2] || 0);
        updateGroupControlSettings(gId, { minInvites: n });
        scheduleCloudSync();
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data.startsWith("adm_grp_add:") && !isPersonalBot && isTopStaff) {
        const gId = data.slice("adm_grp_add:".length);
        pendingGroupForceTargetChatId.set(userId, gId);
        userDialogModes.set(mKey, "admin_group_force_target");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "➕ Majburiy qiliş kerak bölgan <b>kanal</b> yoki <b>guruh</b> havolasini/username’ini yuboring (masalan: <code>@kanalim</code>) yoki öşa yerdan bitta xabar forward qiling:\n<i>(Bu qoida faqat şu guruhda işlaydi, botning içida emas.)</i>",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: `adm_grp_cfg:${gId}` }]],
          },
        });
        return;
      }
      if (data.startsWith("adm_grp_del:") && !isPersonalBot && isTopStaff) {
        const parts = data.split(":");
        const gId = parts[1] || "";
        const tId = Number(parts[2] || 0);
        removeGroupForceTargetById(gId, tId);
        scheduleCloudSync();
        await sendAdminGroupDetailPanel(token, chatId, gId);
        return;
      }
      if (data === "adm:join_reqs" && !isPersonalBot && isTopStaff) {
        await sendAdminJoinRequestsPanel(token, chatId);
        return;
      }
      if (data === "adm_jr_guide" && !isPersonalBot && isTopStaff) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: buildJoinRequestGuideHtml(),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "⬅️ Zayafkalar paneli", callback_data: "adm:join_reqs" }]],
          },
        });
        return;
      }
      if (data.startsWith("adm_jr_mode:") && !isPersonalBot && isTopStaff) {
        const parts = data.split(":");
        const cId = parts[1] || "";
        const origin = parts[2] || "jr";
        const gate = getGroupGate(cId);
        if (!getJoinRequestChat(cId) && gate) {
          upsertJoinRequestChat({
            chatId: cId,
            title: gate.title,
            username: gate.username,
            chatType: gate.chatType === "group" ? "group" : "supergroup",
            mode: "auto",
          });
        } else {
          cycleJoinRequestChatMode(cId);
        }
        scheduleCloudSync();
        if (origin === "grp") {
          await sendAdminGroupDetailPanel(token, chatId, cId);
        } else {
          await sendAdminJoinRequestsPanel(token, chatId);
        }
        return;
      }
      if (data.startsWith("adm_jr_ok:") && !isPersonalBot && isTopStaff) {
        const reqId = Number(data.slice("adm_jr_ok:".length));
        const reqRow = getPendingJoinRequestById(reqId);
        if (reqRow && reqRow.status === "pending") {
          // STRICT: Manual approval ALSO requires the user to have started the bot first!
          if (!hasUserStartedBot(reqRow.userId)) {
            await callTelegramWithToken(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: "❌ Bekor qilindi! Bu foydalanuvçi hali botga /start bosmagan. Avval botga /start bossin!",
              show_alert: true,
            }).catch(() => undefined);
            return;
          }
          try {
            await callTelegramWithToken(token, "approveChatJoinRequest", {
              chat_id: reqRow.chatId,
              user_id: reqRow.userId,
            });
            markJoinRequestDecided(reqId, "approved");
            scheduleCloudSync();
            await callTelegramWithToken(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: `✅ ${reqRow.firstName} qabul qilindi!`,
            }).catch(() => undefined);
          } catch (err) {
            await callTelegramWithToken(token, "answerCallbackQuery", {
              callback_query_id: cq.id,
              text: `❌ ${err instanceof Error ? err.message : "Xatolik"}`.slice(0, 180),
              show_alert: true,
            }).catch(() => undefined);
          }
        }
        await sendAdminJoinRequestsPanel(token, chatId);
        return;
      }
      if (data.startsWith("adm_jr_no:") && !isPersonalBot && isTopStaff) {
        const reqId = Number(data.slice("adm_jr_no:".length));
        const reqRow = getPendingJoinRequestById(reqId);
        if (reqRow && reqRow.status === "pending") {
          try {
            await callTelegramWithToken(token, "declineChatJoinRequest", {
              chat_id: reqRow.chatId,
              user_id: reqRow.userId,
            });
          } catch {
            // still mark declined locally if already expired
          }
          markJoinRequestDecided(reqId, "declined");
          scheduleCloudSync();
          await callTelegramWithToken(token, "answerCallbackQuery", {
            callback_query_id: cq.id,
            text: `❌ ${reqRow.firstName} rad etildi.`,
          }).catch(() => undefined);
        }
        await sendAdminJoinRequestsPanel(token, chatId);
        return;
      }
      if (data === "adm_jr_all:approve" && !isPersonalBot && isTopStaff) {
        const pend = listPendingJoinRequests(undefined, 50);
        let okCount = 0;
        let skippedNoStart = 0;
        for (const r of pend) {
          if (!hasUserStartedBot(r.userId)) {
            skippedNoStart++;
            continue;
          }
          try {
            await callTelegramWithToken(token, "approveChatJoinRequest", {
              chat_id: r.chatId,
              user_id: r.userId,
            });
            markJoinRequestDecided(r.id, "approved");
            okCount++;
          } catch {
            // skip expired/already-approved
          }
        }
        scheduleCloudSync();
        await callTelegramWithToken(token, "answerCallbackQuery", {
          callback_query_id: cq.id,
          text:
            skippedNoStart > 0
              ? `✅ ${okCount} ta qabul qilindi. ⏳ ${skippedNoStart} ta botga /start bosmagani uçun kutmoqda.`
              : `✅ ${okCount} ta zayafka qabul qilindi!`,
          show_alert: true,
        }).catch(() => undefined);
        await sendAdminJoinRequestsPanel(token, chatId);
        return;
      }
      if (data === "adm:catalog_tools" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        await sendAdminCatalogToolsMenu(token, chatId);
        return;
      }
      if (
        data === "adm:vip_hub" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendAdminVipHub(token, chatId);
        return;
      }
      if (
        data === "adm:bank_cards" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendAdminBankMethodsMenu(token, chatId);
        return;
      }
      if (
        data === "adm:edit_plans" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendAdminPlansEditMenu(token, chatId);
        return;
      }
      if (
        data === "adm:edit_card" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        userDialogModes.set(mKey, "admin_edit_card");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `💳 <b>Tölov kartasini özgartiriş</b>\n\nJoriy karta: <code>${escapeHtml(getBotSettings().paymentCardInfo || "Yo‘q")}</code>\n\nYangi karta raqami va egasining ismini yuboring (masalan: <code>8600 1234 5678 9012 (Ali V.)</code>):`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:vip_hub" }]],
          },
        });
        return;
      }
      if (data === "adm:set_my_link") {
        userDialogModes.set(mKey, "admin_set_username");
        const qBtns: Array<Array<Record<string, string>>> = [];
        if (cq.from.username) {
          qBtns.push([
            { text: `✅ @${cq.from.username} ni qöyiş`, callback_data: "adm:use_my_uname" },
          ]);
        }
        qBtns.push([{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "🔗 <b>Admin aloqa linki (/add)</b>",
            "",
            "Botdagi «💬 Administratorga yoziş» tugmasi sizga ulanişi uçun faqat Telegram <b>@username</b> ingizni yuboring (masalan: <code>@alisher_uz</code> yoki <code>alisher_uz</code>).",
            "",
            "<i>Boshqa heç narsa kerak emas — şuning özi yetarli!</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: qBtns },
        });
        return;
      }
      if (data === "adm:use_my_uname") {
        if (!cq.from.username) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Telegram akkauntingizda @username sozlanmagan. Iltimos, avval Telegram sozlamalaridan username örnating yoki qölda yozing:",
          });
          return;
        }
        const res = updateStaffUsername(
          userId,
          cq.from.username,
          isPersonalBot ? blueprint?.id : undefined
        );
        userDialogModes.set(mKey, "idle");
        const linkTarget = (res.supportHandle || res.member.username || cq.from.username).replace(/^@/, "");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Havolangiz saqlandi: <b>${escapeHtml(res.member.username || "")}</b>\n🔗 Botdagi faol admin linki: https://t.me/${escapeHtml(linkTarget)}`,
          parse_mode: "HTML",
        });
        return;
      }
      if (data === "adm:jadval" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        await sendMovieCodesTable(token, chatId, staffMember?.role || "admin");
        return;
      }
      if (data === "adm:add_movie" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        userDialogModes.set(mKey, "admin_add_movie");
        pendingAdminCategoryId.set(userId, "auto");
        pendingAdminVideoQueue.delete(userId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "➕ <b>Kino / Qism qöşiş (AI Aqlli Saralaş)</b>",
            "",
            "Istalgan miqdorda (1 ta, 10 ta, 50 ta, 200+ ta) video, rasm/plakat yoki matn yuboring!",
            "Bot va AI har bir faylni rasm, janr, nom va qismiga qarab avtomatik filtrlab töğri bölim (Kino, Multfilm, Serial) va tartibga joylaydi.",
            "",
            "Xohlasangiz pastdan aniq bölimni belgilashingiz ham mumkin:",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: buildAdminCategoryPickerMarkup(),
        });
        return;
      }
      if (data === "adm:bulk_movies" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        userDialogModes.set(mKey, "admin_add_movie");
        pendingAdminCategoryId.set(userId, "auto");
        pendingAdminVideoQueue.delete(userId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "➕ <b>Aqlli yuklaş faol!</b>\n\nEndi istalgança (1, 10, 50, 200+ ta) videolarni ketma-ket yuboring yoki forward qiling — bot hammasini avtomatik filtrlab saqlaydi:",
          parse_mode: "HTML",
          reply_markup: buildAdminCategoryPickerMarkup(),
        });
        return;
      }
      if (
        (data === "adm:q_as_smart" || data === "adm:q_as_movies" || data === "adm:q_as_series") &&
        hasScopedStaffPermission(userId, "can_movies", blueprint)
      ) {
        const queue = pendingAdminVideoQueue.get(userId) ?? [];
        if (queue.length === 0) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "Saqlaş uçun video navbati böş.",
          });
          return;
        }
        const catId = pendingAdminCategoryId.get(userId) || "auto";
        const actorName = staffMember?.name || "Admin";
        pendingAdminVideoQueue.delete(userId);
        pendingAdminVideo.delete(userId);
        pendingAdminPosterFileId.delete(userId);
        userDialogModes.set(mKey, "admin_add_movie");

        if (data === "adm:q_as_series") {
          const firstMeta = queue[0].caption
            ? parseStructuredMovieCaption(queue[0].caption)
            : undefined;
          const baseName =
            firstMeta?.title ||
            queue[0].fileName?.replace(/\.[^.]+$/, "") ||
            `Köpqismli Kontent ${Date.now().toString().slice(-4)}`;
          const aiClass = await withTypingIndicator(token, chatId, () =>
            classifyAndNormalizeUploadedMedia({
              rawTitleOrCaption: baseName,
              fileName: queue[0].fileName,
              requestedCategoryId: catId,
              enableWebSearch: true,
            })
          );
          const effectiveCat = catId === "auto" ? aiClass.categoryId : catId;
          const firstRes = smartUpsertMovieOrPart({
            rawTitleOrCaption: `${aiClass.canonicalTitle} 1-qism`,
            categoryId: effectiveCat,
            forceCategoryId: catId === "auto" ? aiClass.categoryId : catId,
            originalTitle: aiClass.originalTitle,
            genre: firstMeta?.genre || aiClass.genre,
            year: firstMeta?.year || aiClass.year,
            language: firstMeta?.language,
            description: firstMeta?.description || aiClass.description,
            durationMin: queue[0].duration ? Math.round(queue[0].duration / 60) || 45 : 45,
            telegramFileId: queue[0].fileId,
            fileUniqueId: queue[0].fileUniqueId,
            fileName: queue[0].fileName,
            caption: queue[0].caption,
            addedById: userId,
            actorName,
            deferAutoPromoteAbove10: true,
            aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
            seriesConfidence: aiClass.confidence,
          });
          for (let idx = 1; idx < queue.length; idx++) {
            const v = queue[idx];
            const hint = parseEpisodeHint(v.caption || v.fileName, idx + 1, 1);
            smartUpsertMovieOrPart({
              rawTitleOrCaption: `${firstRes.movie.title} ${hint.season > 1 ? `${hint.season}-fasl ` : ""}${hint.episodeNumber}-qism`,
              parentMovieId: firstRes.movie.id,
              targetSeason: hint.season,
              targetEpisodeNumber: hint.episodeNumber,
              categoryId: effectiveCat,
              durationMin: v.duration ? Math.round(v.duration / 60) || 45 : 45,
              telegramFileId: v.fileId,
              fileUniqueId: v.fileUniqueId,
              fileName: v.fileName,
              caption: v.caption,
              addedById: userId,
              actorName,
              deferAutoPromoteAbove10: true,
              aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
              seriesConfidence: aiClass.confidence,
            });
          }
          const latestMovie = getMovies(true).find((m) => m.id === firstRes.movie.id) || firstRes.movie;
          const finalEps = latestMovie.episodesCount || getEpisodes(latestMovie.id, true).length;
          const needsSerialConfirm =
            latestMovie.categoryId === "kino" &&
            (finalEps > 10 ||
              ((aiClass.isLikelySeries || aiClass.mediaKind === "serial") &&
                !isMovieSerialPromptSuppressed(latestMovie.id)));
          await sendMovieSaveResultWithSerialGuard({
            token,
            chatId,
            result: {
              mode: "series_created_with_episode",
              movie: latestMovie,
              episode: firstRes.episode,
              needsSerialConfirm,
              serialConfirmReason:
                finalEps > 10 ? "exceeded_10_parts" : needsSerialConfirm ? "ai_detected_series" : undefined,
            },
            rawInputTitle: baseName,
            aiMeta: aiClass,
          });
          return;
        }

        const savedList: MovieItem[] = [];
        const serialWarnings: MovieItem[] = [];
        for (let i = 0; i < queue.length; i++) {
          const item = queue[i];
          const rawLabel =
            item.caption ||
            item.fileName?.replace(/\.[^.]+$/, "") ||
            `Film ${Date.now().toString().slice(-4)}-${i + 1}`;
          const aiClass =
            data === "adm:q_as_smart"
              ? await classifyAndNormalizeUploadedMedia({
                  rawTitleOrCaption: rawLabel,
                  fileName: item.fileName,
                  requestedCategoryId: catId,
                  enableWebSearch: queue.length <= 15,
                })
              : undefined;
          const res = smartUpsertMovieOrPart({
            rawTitleOrCaption: aiClass
              ? `${aiClass.canonicalTitle}${aiClass.hasExplicitPart && aiClass.episodeNumber ? ` ${aiClass.episodeNumber}-qism` : ""}`
              : rawLabel,
            categoryId: catId === "auto" ? aiClass?.categoryId || "kino" : catId,
            forceCategoryId: catId === "auto" && aiClass ? aiClass.categoryId : catId === "auto" ? undefined : catId,
            originalTitle: aiClass?.originalTitle,
            genre: aiClass?.genre,
            year: aiClass?.year,
            description: aiClass?.description,
            durationMin: item.duration ? Math.round(item.duration / 60) || 90 : 90,
            telegramFileId: item.fileId,
            fileUniqueId: item.fileUniqueId,
            fileName: item.fileName,
            caption: item.caption,
            addedById: userId,
            actorName,
            deferAutoPromoteAbove10: true,
            aiDetectedSeries: aiClass ? aiClass.isLikelySeries || aiClass.mediaKind === "serial" : false,
            seriesConfidence: aiClass?.confidence,
          });
          if (!savedList.some((m) => m.id === res.movie.id)) {
            savedList.push(res.movie);
          }
          if (res.needsSerialConfirm && !serialWarnings.some((m) => m.id === res.movie.id)) {
            serialWarnings.push(res.movie);
          }
        }
        const previewLines = savedList
          .slice(0, 15)
          .map((m) => `• <b>${escapeHtml(m.code)}</b> — ${escapeHtml(m.title)} (${escapeHtml(categoryNameUz(m.categoryId))})`)
          .join("\n");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <b>${savedList.length} ta kontent</b> aqlli filtr bilan saqlandi:\n\n${previewLines}${savedList.length > 15 ? `\n<i>...va yana ${savedList.length - 15} ta</i>` : ""}`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "📂 Bölimni almaştiriş", callback_data: "adm:add_movie" },
                { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
              ],
            ],
          },
        });
        if (serialWarnings.length > 0) {
          const warnButtons = serialWarnings.slice(0, 6).map((warnM) => [
            { text: `✅ ${warnM.title} → Serial`, callback_data: `adm_mv_toseries:${warnM.id}` },
            { text: `❌ Qoldiriş`, callback_data: `adm_mv_keep:${warnM.id}` },
          ]);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text:
              serialWarnings.length === 1
                ? `⚠️ <b>«${escapeHtml(serialWarnings[0].title)}»</b> (Kod: ${escapeHtml(serialWarnings[0].code)}) aslida <b>Serial</b>ga öxşayapti. Uni <b>Seriallar</b> bölimiga ötkazaymi?`
                : `⚠️ Quyidagi <b>${serialWarnings.length} ta</b> kontent aslida <b>Serial</b>ga öxşayapti. Qaysilarini <b>Seriallar</b> bölimiga ötkazay?`,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: warnButtons },
          });
        }
        return;
      }
      if (data === "adm:q_clear") {
        pendingAdminVideoQueue.delete(userId);
        pendingAdminVideo.delete(userId);
        pendingQueueBatchMsg.delete(chatId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🗑 Video navbati tozalandi.",
        });
        return;
      }

      if (data === "adm:cat_btns" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        await sendAdminCategoryButtonsMenu(token, chatId, isPersonalBot);
        return;
      }
      if (data === "adm:cat_wiz_skip_desc" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const prev = pendingCatWizard.get(userId) || {};
        pendingCatWizard.set(userId, { ...prev, description: `${prev.name || "Yangi bölim"} uçun kontentlar.` });
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `3/3-qadam: <b>«${escapeHtml(prev.name || "Yangi tugma")}»</b> köriniş holatini tanlang:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "👁 Barçaga körinsin", callback_data: "adm_cat_wiz_fin:public" }],
              ...(!isPersonalBot
                ? [[{ text: "🙈 Yaşirin holatda (/maxfiy)", callback_data: "adm_cat_wiz_fin:hidden" }]]
                : []),
            ],
          },
        });
        return;
      }
      if (data === "adm:cat_hide_list" && hasScopedStaffPermission(userId, "can_movies", blueprint) && !isPersonalBot) {
        const visibleCats = getCategories().filter((c) => !c.isHidden);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🙈 Yaşiriş uçun tugmani tanlang:",
          reply_markup: {
            inline_keyboard: [
              ...visibleCats.map((c) => [
                { text: `🙈 ${c.name}${c.parentId ? ` (${c.parentId})` : ""}`, callback_data: `adm_cat_hide:${c.id}` },
              ]),
              [{ text: "⬅️ Orqaga", callback_data: "adm:cat_btns" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:cat_rename_list" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const allCats = isPersonalBot ? getCategories().filter((c) => !c.isHidden) : getCategories();
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✏️ Nomini özgartiriş uçun tugmani tanlang:",
          reply_markup: {
            inline_keyboard: [
              ...allCats.map((c) => [
                { text: `✏️ ${c.name}${c.isHidden ? " (yaşirin)" : ""}`, callback_data: `adm_cat_ren:${c.id}` },
              ]),
              [{ text: "⬅️ Orqaga", callback_data: "adm:cat_btns" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:cat_hidden_list" && hasScopedStaffPermission(userId, "can_movies", blueprint) && !isPersonalBot) {
        const hiddenCats = getHiddenCategories();
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text:
            hiddenCats.length > 0
              ? "🔓 Qayta körinişga çiqariş uçun yaşirilgan tugmani bosing:"
              : "Hozirça yaşirilgan tugma yöq.",
          reply_markup: {
            inline_keyboard: [
              ...hiddenCats.map((c) => [
                { text: `👁 ${c.name} (Tiklaş)`, callback_data: `adm_cat_show:${c.id}` },
              ]),
              [{ text: "⬅️ Orqaga", callback_data: "adm:cat_btns" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:add_done" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        userDialogModes.set(mKey, "idle");
        pendingAdminCategoryId.delete(userId);
        pendingAdminVideo.delete(userId);
        pendingAdminVideoQueue.delete(userId);
        pendingAdminPosterFileId.delete(userId);
        activeUploadBatchMsg.delete(chatId);
        pendingQueueBatchMsg.delete(chatId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Kino qöşiş jarayoni yakunlandi.",
        });
        await sendAdminHome(token, chatId, userId, isPersonalBot, blueprint);
        return;
      }
      if (data === "adm:edit_list" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const list = getMovies(true).slice(0, 12);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: list.length === 0 ? "Katalog hozirça böş." : "✏️ Tahrirlaş, qism qöşiş yoki öçiriş uçun filmni tanlang:",
          reply_markup: {
            inline_keyboard: [
              ...list.map((m) => [
                {
                  text: `${m.code} · ${m.title}${(m.episodesCount || 0) > 0 ? ` (${m.episodesCount} qism)` : ""} (${m.isPublished === false ? "Nofaol" : "Faol"})`,
                  callback_data: `adm_edit:${m.id}`,
                },
              ]),
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:broadcast" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
        if (isPersonalBot) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "📢 <b>Habar yuboriş</b>\n\nKimlarga yuborişni tanlang:",
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: "👥 Barcha obunaçilarga", callback_data: "adm:bc_aud:main_bot:all" }],
                [
                  { text: "👑 Faqat Premium (VIP)", callback_data: "adm:bc_aud:main_bot:vip" },
                  { text: "🆓 Faqat Oddiy", callback_data: "adm:bc_aud:main_bot:free" },
                ],
                [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
              ],
            },
          });
          return;
        }
        const chCount = listBotAdminChannels().length;
        const botCount = getAllRunnablePersonalBots().length;
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "📢 <b>Habar yuboriş bölimi</b>",
            "",
            "Qayerga xabar yuborişni tanlang:",
            "• <b>Foydalanuvçilarga</b> — asosiy bot azolariga",
            `• <b>Kanallarga</b> — bot admin bölgan kanallarga (${chCount} ta)`,
            `• <b>Botlarga</b> — yaratilgan şaxsiy botlarga (${botCount} ta)`,
            "• <b>Platformaga</b> — hamma azolar, adminlar, botlar va kanallarga!",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "👤 Foydalanuvçilarga", callback_data: "adm:bc_scope:main_bot" },
                { text: `📢 Kanallarga (${chCount})`, callback_data: "adm:bc_scope:channels" },
              ],
              [
                { text: `🤖 Botlarga (${botCount})`, callback_data: "adm:bc_scope:bots" },
                { text: "🌐 Platformaga", callback_data: "adm:bc_scope:all_platform" },
              ],
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data.startsWith("adm:bc_scope:") && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
        const rawScope = data.slice("adm:bc_scope:".length);
        const scope: BroadcastScope =
          isPersonalBot
            ? "main_bot"
            : rawScope === "channels" || rawScope === "bots" || rawScope === "all_platform"
              ? rawScope
              : "main_bot";

        if (scope === "channels") {
          const chs = listBotAdminChannels();
          if (chs.length === 0) {
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: "⚠️ Bot hozirça heç qaysi kanalda admin emas. Avval botni kanalga admin qiling.",
              reply_markup: { inline_keyboard: [[{ text: "⬅️ Orqaga", callback_data: "adm:broadcast" }]] },
            });
            return;
          }
          const chRows = chs.slice(0, 15).map((c) => [
            { text: `📢 ${c.name} (${c.username})`, callback_data: `adm:bc_ch_pick:${c.key}` },
          ]);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "📢 <b>Kanallarga xabar yuboriş</b>\n\nBarcha kanallarga yoki bitta kanalni tanlang:",
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [
                [{ text: `📣 Barcha admin kanallarga (${chs.length})`, callback_data: "adm:bc_ch_pick:ALL" }],
                ...chRows,
                [{ text: "⬅️ Orqaga", callback_data: "adm:broadcast" }],
              ],
            },
          });
          return;
        }

        if (scope === "bots") {
          pendingBroadcastDraft.set(userId, {
            audience: "all",
            scope: "bots",
            title: "CINEROVA E’loni",
            message: "",
            messageType: "text",
          });
          userDialogModes.set(mKey, "admin_broadcast");
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "🤖 <b>Botlarga xabar yuboriş</b>\n\nBarcha şaxsiy botlar egalari va obunaçilariga yuboriladigan matn, rasm yoki videoni yuboring:",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]] },
          });
          return;
        }

        const scopeTitle =
          scope === "all_platform" ? "🌐 Butun platformaga yuboriş" : "👤 Foydalanuvçilarga yuboriş";
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `<b>${scopeTitle}</b>\n\nAuditoriyani tanlang:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "👥 Barcha foydalanuvçilarga", callback_data: `adm:bc_aud:${scope}:all` }],
              [
                { text: "👑 Faqat Premium (VIP)", callback_data: `adm:bc_aud:${scope}:vip` },
                { text: "🆓 Faqat Oddiy", callback_data: `adm:bc_aud:${scope}:free` },
              ],
              [{ text: "⬅️ Orqaga", callback_data: "adm:broadcast" }],
            ],
          },
        });
        return;
      }
      if (data.startsWith("adm:bc_ch_pick:") && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
        const key = data.slice("adm:bc_ch_pick:".length);
        const isAll = key === "ALL";
        const ch = isAll
          ? undefined
          : listBotAdminChannels().find((c) => c.key === key || c.id === key || c.chatId === key);
        pendingBroadcastDraft.set(userId, {
          audience: "all",
          scope: "channels",
          targetChannelId: isAll ? undefined : ch?.chatId || ch?.username || key,
          title: "CINEROVA E’loni",
          message: "",
          messageType: "text",
        });
        userDialogModes.set(mKey, "admin_broadcast");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `📢 Kanal maqsadi: <b>${isAll ? "Barcha admin kanallar" : escapeHtml(ch?.name || key)}</b>\n\nEndi kanalga yuboriladigan matn, rasm (izohi bilan) yoki videoni yuboring:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
          },
        });
        return;
      }
      if (data.startsWith("adm:bc_aud:") && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
        const parts = data.slice("adm:bc_aud:".length).split(":");
        const rawScope = parts.length >= 2 ? parts[0] : "main_bot";
        const scope: BroadcastScope =
          !isPersonalBot && (rawScope === "all_platform" || rawScope === "channels" || rawScope === "bots")
            ? rawScope
            : "main_bot";
        const aud = (parts.length >= 2 ? parts[1] : parts[0]) as "all" | "free" | "vip";
        pendingBroadcastDraft.set(userId, {
          audience: aud,
          scope,
          title: "CINEROVA E’loni",
          message: "",
          messageType: "text",
        });
        userDialogModes.set(mKey, "admin_broadcast");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `📢 Kölami: <b>${scope === "all_platform" ? "🌐 Butun platforma (azolar, adminlar, botlar, kanallar)" : "👤 Foydalanuvçilar"}</b> · Auditoriya: <b>${aud === "vip" ? "👑 VIP" : aud === "free" ? "🆓 Oddiy" : "👥 Barcha"}</b>\n\nEndi xabar matnini, rasmni (izohi bilan) yoki videoni (izohi bilan) yuboring:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
          },
        });
        return;
      }
      if (data === "adm:bc_add_btn" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
        const draft = pendingBroadcastDraft.get(userId);
        if (!draft || !draft.message) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "Avval yuboriladigan xabar matni yoki mediasini kiriting.",
          });
          return;
        }
        userDialogModes.set(mKey, "admin_broadcast_btn_label");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🏷 <b>1-qadam:</b> Inlayn tugma uçun nom yuboring (masalan: <i>Kanalga qöşiliş</i> yoki <i>Tomosha qiliş</i>):",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
          },
        });
        return;
      }
      if (data === "adm:bc_send" && hasScopedStaffPermission(userId, "can_broadcast", blueprint)) {
        const draft = pendingBroadcastDraft.get(userId);
        pendingBroadcastDraft.delete(userId);
        userDialogModes.set(mKey, "idle");
        if (!draft || !draft.message) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "Yuboriş uçun xabar topilmadi.",
          });
          return;
        }
        const result = await broadcastToTelegramUsers({
          title: draft.title,
          message: draft.message,
          messageType: draft.messageType,
          telegramFileId: draft.fileId,
          movieCode: draft.movieCode,
          buttonText: draft.buttonText,
          buttonUrl: draft.buttonUrl,
          audience: draft.audience,
          scope: draft.scope,
          targetChannelId: draft.targetChannelId,
          primaryBotId: blueprint?.id,
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `📢 Xabar yuborildi:\n✅ Yetkazildi: <b>${result.delivered}</b>${result.channelsDelivered ? `\n📡 Kanallarga: <b>${result.channelsDelivered}</b>` : ""}${result.botsDelivered ? `\n🤖 Botlarga: <b>${result.botsDelivered}</b>` : ""}\n🚫 Bloklaganlar: <b>${result.blocked}</b>\n⚠️ Xatolar: <b>${result.failed}</b>`,
          parse_mode: "HTML",
        });
        return;
      }
      if (
        data === "adm:grant_vip" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        userDialogModes.set(mKey, "admin_grant_vip");
        const founderId = getTrueFounderUserId();
        const recentUsers = getAllUsers()
          .filter((u) => u.role !== "founder" && u.id !== founderId)
          .slice(0, 6);
        const uButtons = recentUsers.map((u) => [
          {
            text: `👤 ${u.firstName}${u.username ? ` (${u.username})` : ""} · ${u.id}`,
            callback_data: `adm_vip_pick:${u.id}`,
          },
        ]);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "👑 <b>Premium beriş</b>\n\nFoydalanuvçining Telegram ID raqamini (masalan <code>642819201</code>) yoki <code>@username</code> ini yuboring, xabarini forward qiling yoxud pastdan tanlang:",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...uButtons,
              [{ text: "👑 Faol VIP a’zolar röyxati", callback_data: "adm:vip_list" }],
              [
                { text: "❌ Bekor qiliş", callback_data: "adm:vip_hub" },
                { text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" },
              ],
            ],
          },
        });
        return;
      }
      if (
        (data === "adm:revoke_vip" ||
          data === "adm:revoke_vip_tier:vip" ||
          data === "adm:revoke_vip_tier:premium") &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        const tierFilter: "vip" | "premium" | null =
          data === "adm:revoke_vip_tier:vip"
            ? "vip"
            : data === "adm:revoke_vip_tier:premium"
              ? "premium"
              : null;
        userDialogModes.set(
          mKey,
          tierFilter === "vip"
            ? "admin_revoke_vip_tier"
            : tierFilter === "premium"
              ? "admin_revoke_premium_tier"
              : "admin_revoke_vip"
        );
        const tierTitle = tierFilter === "vip" ? "VIP" : tierFilter === "premium" ? "Premium" : "VIP/Premium";
        const activeSubs = getManagedActiveVipSubscribers().filter((s) =>
          tierFilter ? s.tier === tierFilter : true
        );
        const sButtons = activeSubs.slice(0, 8).map((s) => [
          {
            text: `🚫 ${s.username ? (s.username.startsWith("@") ? s.username : `@${s.username}`) : "—"} · ${s.userId} (${s.tier === "vip" ? "VIP" : "Premium"})`,
            callback_data: `adm_vip_rev:${s.tier}:${s.userId}`,
          },
        ]);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text:
            activeSubs.length === 0
              ? `🚫 <b>${tierTitle} obunasini bekor qiliş</b>\n\n<i>Hozirça faol ${tierTitle} obunaçilari yöq.</i>\n\nXohlasangiz tekşiriş uçun foydalanuvçi ID yoki <code>@username</code> yuboring:`
              : `🚫 <b>${tierTitle} obunasini bekor qiliş</b>\n\nFaol <b>${tierTitle}</b> obunasi bekor qilinadigan foydalanuvçining Telegram ID raqamini yoki <code>@username</code> ini yuboring, xabarini forward qiling yoxud pastdan tanlang:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...sButtons,
              [{ text: "📋 Faol obunaçilar jadvali", callback_data: "adm:vip_list" }],
              [
                { text: "❌ Bekor qiliş", callback_data: "adm:vip_hub" },
                { text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" },
              ],
            ],
          },
        });
        return;
      }
      if (
        data === "adm:vip_list" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendAdminVipListView(token, chatId);
        return;
      }
      if (
        (data === "adm:contest" || data.startsWith("adm_contest:")) &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        if (isPersonalBot) return;
        if (data === "adm:contest") {
          await sendAdminContestView(token, chatId);
          return;
        }
        if (data === "adm_contest:start") {
          const nowParts = getTashkentDateParts();
          const created = startMonthlyContest({
            monthKey: nowParts.monthKey,
            title: `Oylik Konkurs (${nowParts.monthKey})`,
            minReferrals: 5,
            drawDay: 15,
            prizeDays: 30,
          });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `🚀 <b>${escapeHtml(created.title)}</b> boşlandi!\n\n📅 Avto-tanlov: har oyning <b>${created.drawDay}-sanasi</b>\n🎯 Minimum şart: <b>${created.minReferrals} ta</b> jonli döst\n🎁 Sovğa: <b>1 oylik (${created.prizeDays} kun) bepul ⭐ Premium</b>`,
            parse_mode: "HTML",
          });
          await sendAdminContestView(token, chatId);
          return;
        }
        if (data === "adm_contest:stop") {
          const stopped = stopMonthlyContest(
            staffMember.role === "founder" ? "Founder" : staffMember.name
          );
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: stopped
              ? `⛔️ <b>${escapeHtml(stopped.title)}</b> töxtatildi.`
              : "⚠️ Hozirda faol konkurs mavjud emas.",
            parse_mode: "HTML",
          });
          await sendAdminContestView(token, chatId);
          return;
        }
        if (data === "adm_contest:finish") {
          const outcome = finishContestAndAwardWinner({
            autoDrawn: false,
            grantedBy: staffMember.role === "founder" ? "Konkurs (Admin)" : staffMember.name,
          });
          if (!outcome.contest) {
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: "⚠️ Hozirda faol konkurs mavjud emas.",
            });
          } else if (outcome.winner) {
            const bc = await announceContestWinner(
              outcome.contest,
              outcome.winner,
              outcome.expiresAt
            );
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: [
                `🎯 <b>${escapeHtml(outcome.contest.title)} yakunlandi!</b>`,
                `🏅 Ğolib: ${formatContestWinnerLabel(outcome.winner)} (ID: <code>${outcome.winner.userId}</code>)`,
                `🤝 Takliflar: <b>${outcome.winner.referralsCount} ta</b>`,
                `🎁 <b>1 oylik bepul Premium</b> avtomatik berildi va ğolibga xabar yuborildi.`,
                bc ? `📢 E’lon yuborildi: <b>${bc.delivered}</b> ta foydalanuvçiga.` : "",
              ]
                .filter(Boolean)
                .join("\n"),
              parse_mode: "HTML",
            });
          } else {
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: `⚪ <b>${escapeHtml(outcome.contest.title)}</b> yakunlandi, biroq kamida <b>${outcome.contest.minReferrals} ta</b> referal qilgan ishtirokçi topilmadi.`,
              parse_mode: "HTML",
            });
          }
          await sendAdminContestView(token, chatId);
          return;
        }
        if (data === "adm_contest:announce_latest") {
          const latest = getLatestContest();
          if (latest?.winnerUserId) {
            const bc = await announceContestWinner(latest, {
              userId: latest.winnerUserId,
              firstName: latest.winnerName || `Foydalanuvçi ${latest.winnerUserId}`,
              username: latest.winnerUsername,
              referralsCount: getUserContestCount(latest.id, latest.winnerUserId),
              isEligible: true,
            });
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: bc
                ? `📢 Ğolib haqidagi e’lon <b>${bc.delivered}</b> ta foydalanuvçiga yetkazildi!`
                : "⚠️ E’lon yuborişda xatolik.",
              parse_mode: "HTML",
            });
          }
          await sendAdminContestView(token, chatId);
          return;
        }
      }
      if (
        data === "adm:admin_channels" &&
        !isPersonalBot &&
        isImportApprovalAuthorized(userId)
      ) {
        await sendAdminChannelsTable(token, chatId);
        return;
      }
      if (
        data.startsWith("adm_ch_pick:") &&
        !isPersonalBot &&
        isImportApprovalAuthorized(userId)
      ) {
        const key = data.slice("adm_ch_pick:".length);
        const ch = listBotAdminChannels().find(
          (c) => c.key === key || c.id === key || c.chatId === key
        );
        if (!ch) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Kanal topilmadi.",
          });
          return;
        }
        const targetKey = ch.chatId || ch.id;
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            `📡 <b>${escapeHtml(ch.name)}</b> (${escapeHtml(ch.username)})`,
            `Holati: <b>${ch.importStatus === "approved" ? "✅ Tasdiqlangan" : ch.importStatus === "rejected" ? "❌ Rad etilgan" : "⏳ Kutilmoqda"}</b>`,
            `Yuklangan filmlar: <b>${ch.totalImported} ta</b>`,
            "",
            "Uşbu kanaldan filmlar yuklansinmi?",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "✅ Tasdiqlaş va yuklaş", callback_data: `imp_ch_ok:${targetKey}` },
                { text: "❌ Bekor qiliş", callback_data: `imp_ch_no:${targetKey}` },
              ],
              ...(hasScopedStaffPermission(userId, "can_broadcast", blueprint)
                ? [[{ text: "📢 Shu kanalga xabar yuboriş", callback_data: `adm:bc_ch_pick:${ch.key}` }]]
                : []),
              [{ text: "⬅️ Kanallar jadvali", callback_data: "adm:admin_channels" }],
            ],
          },
        });
        return;
      }
      if (
        data === "adm:channels" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendAdminChannelsMenu(token, chatId, staffMember.role, isPersonalBot);
        return;
      }
      if (
        data === "adm:ch_toggle_global" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        if (
          !isPersonalBot &&
          staffMember.role !== "founder" &&
          isLockedByFounder("settings:requireSubscription")
        ) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "🛡 Majburiy obuna sozlamasi tizim qoidasi bilan himoyalangan.",
          });
          return;
        }
        const cur = getBotSettings();
        updateBotSettings({ requireSubscription: !cur.requireSubscription });
        await sendAdminChannelsMenu(token, chatId, staffMember.role, isPersonalBot);
        return;
      }
      if (
        data === "adm:ch_add" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        userDialogModes.set(mKey, "admin_channel_add");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "➕ <b>Majburiy obuna kanali qöşiş</b>\n\nKanalni şu formatda yuboring:\n<code>@kanal_username | Kanal nomi</code>\n<i>(Botni öşa kanalga admin qilişni unutmang!)</i>",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:channels" }]],
          },
        });
        return;
      }
      if (
        data === "adm:sozlash" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        const aiRes = await withTypingIndicator(token, chatId, () =>
          runUnifiedAiTurn({
            userId,
            userName: cq.from.username ? `${cq.from.first_name || "Staff"} (@${cq.from.username})` : cq.from.first_name || "Staff",
            message: "/sozlash",
            forceSozlashMode: true,
            isPersonalBot,
            personalBotId: blueprint?.id,
          })
        );
        userDialogModes.set(mKey, aiRes.sozlashActive ? "sozlash_ai" : "idle");
        await sendAiResponseToTelegram(token, chatId, aiRes);
        return;
      }
      if (
        data === "adm:payments" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        const pendingPayments = getPayments()
          .filter((p) => p.status === "pending")
          .slice(0, 10);
        if (pendingPayments.length === 0) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "✅ Hozirça kutilayotgan tölovlar yöq.",
            reply_markup: {
              inline_keyboard: [[{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]],
            },
          });
          return;
        }
        const summaryLines = pendingPayments.map(
          (p) =>
            `• <code>${escapeHtml(p.id)}</code> — ${escapeHtml(p.userName)} (ID: <code>${p.userId}</code>) · ${escapeHtml(p.planName)} · <b>${p.amountUzs.toLocaleString("ru-RU")} söm</b>\n  İzoh: ${escapeHtml(p.receiptNote || "—")}`
        );
        const payRows: Array<Array<Record<string, string>>> = [];
        for (const p of pendingPayments) {
          payRows.push([
            {
              text: `✅ Tasdiqlaş: ${p.userName.slice(0, 18)} (${p.amountUzs.toLocaleString("ru-RU")})`,
              callback_data: `adm_pay_ok:${p.id}`,
            },
            {
              text: "❌ Rad etiş",
              callback_data: `adm_pay_no:${p.id}`,
            },
          ]);
        }
        payRows.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `💳 <b>Kutilayotgan tölovlar (${pendingPayments.length}):</b>\n\n${summaryLines.join("\n")}`,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: payRows },
        });
        return;
      }
      if (
        data === "adm:team" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendAdminTeamMenu(token, chatId, staffMember.role, blueprint);
        return;
      }
      if (
        data === "adm:team_add" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        userDialogModes.set(mKey, "admin_team_add");
        const existingStaffIds = (
          isPersonalBot && blueprint?.id ? getBotTeamMembers(blueprint.id) : getTeamMembers()
        ).map((m) => m.telegramUserId);
        const candidateRows = buildTeamCandidateRows("adm_pick_admin", existingStaffIds);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "➕ <b>Yangi Admin tayinlaş</b>",
            "",
            candidateRows.length > 0
              ? "Quyidagi foydalanuvçilardan birini tanlang YOKI uning faqat <code>@username</code> ini yo Telegram ID sini yozing (yoxud xabarini forward qiling):"
              : "Admin qilinadigan şaxsning <code>@username</code> ini yoki Telegram ID sini yozing (yoxud xabarini forward qiling):",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...candidateRows,
              [
                { text: "❌ Bekor qiliş", callback_data: "adm:team" },
                { text: "⬅️ Jamoa röyxati", callback_data: "adm:team" },
              ],
            ],
          },
        });
        return;
      }
      if (
        data === "adm:transfer_owner" &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        userDialogModes.set(mKey, "admin_transfer_owner");
        const currentOwnerIds = (
          isPersonalBot && blueprint?.id ? getBotTeamMembers(blueprint.id) : getTeamMembers()
        )
          .filter((m) => m.role === "owner")
          .map((m) => m.telegramUserId);
        const candidateRows = buildTeamCandidateRows("adm_pick_owner", currentOwnerIds);
        const selfOwnerRow =
          !isPersonalBot && isTrueFounder(userId)
            ? [[{ text: "👑 Özimni Owner qiliş", callback_data: "fnd:self_owner" }]]
            : [];
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "👑 <b>Egalikni (Owner) ötkaziş / almaştiriş</b>",
            "",
            candidateRows.length > 0
              ? "Quyidan yangi Ownerni tanlang YOKI uning faqat <code>@username</code> ini yo Telegram ID sini yozing (yoxud xabarini forward qiling):"
              : "Yangi Eganing <code>@username</code> ini yoki Telegram ID sini yozing (yoxud xabarini forward qiling):",
            "<i>(Qölda yozganda bitta @username yoki ID kiritiş kifoya; ID biliş uçun foydalanuvçi botga /myid yuborişi mumkin.)</i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...selfOwnerRow,
              ...candidateRows,
              [
                { text: "❌ Bekor qiliş", callback_data: "adm:team" },
                { text: "⬅️ Jamoa röyxati", callback_data: "adm:team" },
              ],
            ],
          },
        });
        return;
      }
      if (data === "adm:ai_clean_titles" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✨ <b>Katalog nomlari AI orqali tozalanmoqda va tartiblanmoqda...</b>\nBiroz kuting.",
          parse_mode: "HTML",
        });
        const res = await runFullCatalogAiCleanup();
        const s = res.cleanupStats;
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            "✅ <b>Katalog töliq tartibga solindi!</b>",
            "",
            `🧹 Tozalangan nomlar: <b>${s.cleanedTitles} ta</b>`,
            `🤖 AI töğrilagan nomlar: <b>${res.aiUpdatedCount} ta</b>`,
            `📦 Birlaştirilgan kino/serial guruhlari: <b>${s.mergedGroups} ta</b> (${s.mergedMoviesRemoved} ta ortiqça qator olib taşlandi)`,
            `📂 Mavsum/qism böyiça tartiblangan qismlar: <b>${s.repositionedEpisodes} ta</b>`,
            s.dedupedEpisodes > 0 ? `♻️ Olib taşlangan dublikatlar: <b>${s.dedupedEpisodes} ta</b>` : "",
          ]
            .filter(Boolean)
            .join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "⬅️ Katalog vositalari", callback_data: "adm:catalog_tools" }]],
          },
        });
        return;
      }
      if (
        (data === "adm:backup_hub" ||
          data === "adm:backup_set_channel" ||
          data === "adm:backup_toggle_auto" ||
          data === "adm:backup_start" ||
          data === "adm:backup_stop" ||
          data === "adm:backup_reset") &&
        !isPersonalBot &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        if (data === "adm:backup_hub") {
          await sendAdminBackupHub(token, chatId);
          return;
        }
        if (data === "adm:backup_set_channel") {
          userDialogModes.set(mKey, "admin_backup_channel");
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "🔗 <b>Zaxira kanal havolasini yuboring:</b>\n\nMasalan: <code>@zaxira_kanal</code>, <code>https://t.me/zaxira_kanal</code> yoki <code>-1001234567890</code>\n<i>(Avval botni uşbu kanalga admin qilib qöying!)</i>",
            parse_mode: "HTML",
            reply_markup: {
              inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:backup_hub" }]],
            },
          });
          return;
        }
        if (data === "adm:backup_toggle_auto") {
          const cur = getBackupExportConfig();
          setBackupExportConfig({ autoEnabled: !cur.autoEnabled });
          await sendAdminBackupHub(token, chatId);
          return;
        }
        if (data === "adm:backup_reset") {
          const cur = getBackupExportConfig();
          clearBackupExportHistory(cur.channelRef || undefined);
          await sendAdminBackupHub(token, chatId);
          return;
        }
        if (data === "adm:backup_stop") {
          const active = activeBackupExports.get("main");
          if (active) active.stopRequested = true;
          await sendAdminBackupHub(token, chatId);
          return;
        }
        if (data === "adm:backup_start") {
          void runBackupChannelExport(token, chatId).catch(() => undefined);
          return;
        }
      }
      if (data === "adm:missing_movies" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const rep = buildMissingMoviesReport();
        const sections: string[] = ["📋 <b>Botga yetişmayotgan kinolar röyxati</b>"];
        if (rep.episodeGaps.length > 0) {
          sections.push(
            "\n<b>📺 Qismlari yetişmayotgan seriallar / kinolar:</b>\n" +
              rep.episodeGaps
                .map((g, i) => `${i + 1}. <code>${escapeHtml(g.code)}</code> <b>${escapeHtml(g.title)}</b> — ${escapeHtml(g.missingSummary)}`)
                .join("\n")
          );
        }
        if (rep.franchiseMissing.length > 0) {
          sections.push(
            "\n<b>🎬 Franşizalardagi yöq qismlar:</b>\n" +
              rep.franchiseMissing
                .map((f, i) => `${i + 1}. <b>${escapeHtml(f.franchiseTitle)}:</b> ${escapeHtml(f.missingParts.slice(0, 4).join(", "))}${f.missingParts.length > 4 ? ` (+${f.missingParts.length - 4})` : ""}`)
                .join("\n")
          );
        }
        if (rep.requestedMissing.length > 0) {
          sections.push(
            "\n<b>🙋 Foydalanuvçilar söragan (yetişmayotgan):</b>\n" +
              rep.requestedMissing
                .map((r, i) => `${i + 1}. ${escapeHtml(r.title)}${r.count > 1 ? ` (${r.count}×)` : ""}`)
                .join("\n")
          );
        }
        if (
          rep.episodeGaps.length === 0 &&
          rep.franchiseMissing.length === 0 &&
          rep.requestedMissing.length === 0
        ) {
          sections.push("\n✅ Hozirça yetişmayotgan kinolar yoki böş qismlar aniqlanmadi!");
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: sections.join("\n").slice(0, 3900),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "🔄 Yangilaş", callback_data: "adm:missing_movies" },
                { text: "🔍 Qismlar böşliği", callback_data: "adm:gaps" },
              ],
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:gaps" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const multiPart = getMovies(true).filter(
          (m) => m.categoryId === "serial" || (m.episodesCount || 0) > 0 || getEpisodes(m.id, true).length > 0
        );
        if (multiPart.length === 0) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "Katalogda hali köp qismli kinolar/seriallar mavjud emas.",
            reply_markup: {
              inline_keyboard: [[{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]],
            },
          });
          return;
        }
        const reportLines = multiPart.slice(0, 10).map((s) => {
          const rep = analyzeSeriesGaps(s.id);
          const seas = rep.seasons
            .map(
              (se) =>
                `  • ${se.title}: [${se.presentRanges}]${se.missingNumbers.length > 0 ? ` ❌ yetişmayotgan: ${se.missingNumbers.join(", ")}` : " ✅ töliq"}`
            )
            .join("\n");
          return `📺 <b>${escapeHtml(s.code)} · ${escapeHtml(s.title)}</b> (${rep.totalEpisodes} qism)\n${seas}`;
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔍 <b>Qismlar tartibi va böşliq tahlili:</b>\n\n${reportLines.join("\n\n")}`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...multiPart
                .filter((s) => analyzeSeriesGaps(s.id).allMissingCount > 0)
                .slice(0, 5)
                .map((s) => [
                  {
                    text: `📥 ${s.code} · ${s.title} ga qism qöşiş`,
                    callback_data: `adm_add_slot:${s.id}`,
                  },
                ]),
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:batch_ep" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const allM = getMovies(true);
        if (allM.length === 0) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "Avval kamida bitta kino yoki serial qöşing.",
            reply_markup: {
              inline_keyboard: [[{ text: "➕ Yangi kino qöşiş", callback_data: "adm:add_movie" }], [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]],
            },
          });
          return;
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "📺 Qismlarni içiga joylaş uçun filmni tanlang:",
          reply_markup: {
            inline_keyboard: [
              ...allM.slice(0, 12).map((s) => [
                {
                  text: `📺 ${s.code} · ${s.title}${(s.episodesCount || 0) > 0 ? ` (${s.episodesCount} qism)` : ""}`,
                  callback_data: `adm_batch_sel:${s.id}`,
                },
              ]),
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:batch_commit" && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
        const seriesId = pendingBatchSeriesId.get(userId);
        const items = pendingBatchEpisodeItems.get(userId) ?? [];
        pendingBatchSeriesId.delete(userId);
        pendingBatchEpisodeItems.delete(userId);
        userDialogModes.set(mKey, "idle");
        if (!seriesId || items.length === 0) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "Saqlash uchun video navbati bo‘sh.",
          });
          return;
        }
        const batchRes = batchAddEpisodes({
          movieId: seriesId,
          items,
          replaceExisting: false,
          actorName: staffMember?.name || "Admin",
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Ketma-ket yuklash yakunlandi!\n• Qo‘shildi: <b>${batchRes.added.length}</b> ta qism\n• Takror tufayli o‘tkazib yuborildi: <b>${batchRes.conflicts.length}</b> ta`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "📺 Qismlarni köriş", callback_data: `series:${seriesId}` }],
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:batch_cancel") {
        pendingBatchSeriesId.delete(userId);
        pendingBatchEpisodeItems.delete(userId);
        userDialogModes.set(mKey, "idle");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "❌ Ketma-ket yuklash bekor qilindi.",
        });
        await sendAdminCatalogToolsMenu(token, chatId);
        return;
      }
      if (
        (data === "adm:stats" || data === "adm:daily_report") &&
        (staffMember?.role === "founder" || staffMember?.role === "owner")
      ) {
        await sendConciseStatsView(token, chatId, staffMember.role, isPersonalBot);
        return;
      }
      if (data === "adm:msg_user") {
        userDialogModes.set(mKey, "admin_pick_msg_user");
        const candidateRows = buildTeamCandidateRows("adm_msg_user", []);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✉️ <b>Foydalanuvçiga xabar yuboriş</b>\n\nQuyidan tanlang yoki Telegram ID / <code>@username</code> yuboring (yoxud xabarini forward qiling):",
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              ...candidateRows,
              [{ text: "❌ Bekor qiliş", callback_data: "adm:home" }],
            ],
          },
        });
        return;
      }
      if (data === "adm:errors" && !isPersonalBot && staffMember?.role === "founder") {
        await sendSystemErrorsView(token, chatId);
        return;
      }
      if (data === "adm:requests") {
        const pending = getMovieRequests()
          .filter((r) => r.status === "pending")
          .slice(0, 8);
        if (pending.length === 0) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "✅ Hozirça kutilayotgan kino buyurtmalari yöq.",
            reply_markup: {
              inline_keyboard: [[{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]],
            },
          });
          return;
        }
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "📝 Kutilayotgan buyurtmalar:",
          reply_markup: {
            inline_keyboard: [
              ...pending.map((r) => [
                {
                  text: `✅ ${r.queryText} (${r.userName})`,
                  callback_data: `adm_done:${r.id}`,
                },
              ]),
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
      }
      return;
    }

    // Channel callbacks
    if (
      (data.startsWith("adm_ch_tog:") ||
        data.startsWith("adm_ch_del:") ||
        data.startsWith("adm_ch_locked:")) &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const chId = data.split(":")[1];
      const ch = getChannels().find((c) => c.id === chId);
      if (!ch) return;
      const locked =
        !isPersonalBot &&
        staffMember.role !== "founder" &&
        (isLockedByFounder(`channel:${ch.id}`) ||
          isLockedByFounder(`channel:${ch.username.toLowerCase()}`));
      if (locked || data.startsWith("adm_ch_locked:")) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🛡 Ushbu kanal tizim qoidasi bilan himoyalangan.",
        });
        return;
      }
      if (data.startsWith("adm_ch_tog:")) {
        upsertSponsorChannel({
          ...ch,
          isActive: !ch.isActive,
          actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
        });
      } else if (data.startsWith("adm_ch_del:")) {
        deleteSponsorChannel(
          ch.id,
          staffMember.role === "founder" ? "Tizim" : staffMember.name
        );
      }
      await sendAdminChannelsMenu(token, chatId, staffMember.role, isPersonalBot);
      return;
    }

    // Team detail / permissions / swap / remove callbacks
    if (
      (data.startsWith("adm_tm:") ||
        data.startsWith("adm_tm_p:") ||
        data.startsWith("adm_tm_del_ask:") ||
        data.startsWith("adm_tm_del:") ||
        data.startsWith("adm_tm_swap:")) &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const parts = data.split(":");
      const memberId = parts[1];
      const teamPool =
        isPersonalBot && blueprint?.id ? getBotTeamMembers(blueprint.id) : getTeamMembers();
      const target = teamPool.find((m) => m.id === memberId);
      if (!target || target.role === "founder") {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Xodim topilmadi.",
        });
        return;
      }
      if (
        !isPersonalBot &&
        staffMember.role !== "founder" &&
        isLockedByFounder(`team:${target.telegramUserId}`)
      ) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🛡 Ushbu xodim tizim qoidasi bilan himoyalangan.",
        });
        return;
      }
      if (data.startsWith("adm_tm:")) {
        await sendAdminMemberDetailMenu(token, chatId, target.id, blueprint);
        return;
      }
      if (data.startsWith("adm_tm_p:")) {
        const permKey = parts[2] as "can_movies" | "can_import" | "can_broadcast" | "can_ads";
        const nextPerms = {
          ...target.permissions,
          [permKey]: !target.permissions[permKey],
        };
        if (isPersonalBot && blueprint?.id) {
          updateBotMemberPermissions(blueprint.id, target.id, nextPerms);
        } else {
          updateMemberPermissions(
            target.id,
            nextPerms,
            staffMember.role === "founder" ? "Tizim" : staffMember.name
          );
        }
        await sendAdminMemberDetailMenu(token, chatId, target.id, blueprint);
        return;
      }
      if (data.startsWith("adm_tm_del_ask:")) {
        const isOwnerTarget = target.role === "owner";
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: isOwnerTarget
            ? `⚠️ <b>${escapeHtml(target.name)}</b> (ID: <code>${target.telegramUserId}</code>) ni <b>Bot Egasi (Owner)</b> lavozimidan olib taşlaşni (udalit) tasdiqlaysizmi?`
            : `⚠️ <b>${escapeHtml(target.name)}</b> (ID: <code>${target.telegramUserId}</code>) ni admin lavozimidan olib taşlaşni tasdiqlaysizmi?`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "✅ Ha, udalit qiliş", callback_data: `adm_tm_del:${target.id}` },
                { text: "❌ Bekor qiliş", callback_data: "adm:team" },
              ],
            ],
          },
        });
        return;
      }
      if (data.startsWith("adm_tm_del:")) {
        const wasOwner = target.role === "owner";
        if (isPersonalBot && blueprint?.id) {
          removeBotTeamMemberById(blueprint.id, target.id);
        } else {
          removeTeamMemberById(
            target.id,
            staffMember.role === "founder" ? "Tizim" : staffMember.name
          );
        }
        const botBrand =
          isPersonalBot && blueprint?.botUsername ? blueprint.botUsername : "CINEROVA";
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: target.telegramUserId,
          text: wasOwner
            ? `⚠️ Sizning <b>${escapeHtml(botBrand)}</b> botidagi <b>Owner</b> vakolatingiz olib taşlandi.`
            : `⚠️ Sizning <b>${escapeHtml(botBrand)}</b> botidagi <b>Admin</b> vakolatingiz olib taşlandi.`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(false, isPersonalBot, target.telegramUserId),
        }).catch(() => undefined);

        const stillStaff = resolveEffectiveStaff(userId, isPersonalBot, blueprint);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: wasOwner
            ? `🗑 <b>${escapeHtml(target.name)}</b> (ID: <code>${target.telegramUserId}</code>) Bot Egasi (Owner) lavozimidan öçirildi!`
            : `🗑 <b>${escapeHtml(target.name)}</b> admin lavozimidan olib taşlandi.`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(Boolean(stillStaff), isPersonalBot, userId),
        });
        if (stillStaff && (stillStaff.role === "founder" || stillStaff.role === "owner")) {
          await sendAdminTeamMenu(token, chatId, stillStaff.role, blueprint);
        }
        return;
      }
      if (data.startsWith("adm_tm_swap:")) {
        pendingSwapTargetAdmin.set(userId, target.telegramUserId);
        userDialogModes.set(mKey, "admin_team_swap");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔄 <b>${escapeHtml(target.name)}</b> (${target.telegramUserId}) örniga tayinlanadigan yangi adminning faqat <code>@username</code> ini yoki Telegram ID sini yozing (yoxud xabarini forward qiling):`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:team" }]],
          },
        });
        return;
      }
    }

    if (
      (data.startsWith("adm_pick_admin:") || data.startsWith("adm_pick_owner:")) &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const targetUid = Number(data.split(":")[1]);
      userDialogModes.set(mKey, "idle");
      const picked = findUserByIdOrUsername(String(targetUid));
      if (!picked || !Number.isInteger(picked.id) || picked.id <= 0) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Tanlangan foydalanuvçi topilmadi.",
        });
        return;
      }
      const botBrand =
        isPersonalBot && blueprint?.botUsername ? blueprint.botUsername : "CINEROVA";
      if (data.startsWith("adm_pick_admin:")) {
        try {
          const added =
            isPersonalBot && blueprint?.id
              ? addOrUpdateBotTeamMember(blueprint.id, {
                  name: picked.name,
                  telegramUserId: picked.id,
                  username: picked.username,
                  role: "admin",
                  actorName: staffMember.name,
                })
              : addOrUpdateTeamMember({
                  name: picked.name,
                  telegramUserId: picked.id,
                  username: picked.username,
                  role: "admin",
                  actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
                });
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: added.telegramUserId,
            text: `🛡 Sizga <b>${escapeHtml(botBrand)}</b> botining <b>Admin</b> vakolati berildi!\nBoşqaruv panelini oçiş uçun quyidagi <b>«🛡 Boşqaruv paneli»</b> tugmasini bosing yoki /admin yuboring.`,
            parse_mode: "HTML",
            reply_markup: buildMainReplyKeyboard(true, isPersonalBot, added.telegramUserId),
          }).catch(() => undefined);
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `✅ <b>${escapeHtml(added.name)}</b> (ID: <code>${added.telegramUserId}</code>${added.username ? `, ${escapeHtml(added.username)}` : ""}) ADMIN etib tayinlandi!`,
            parse_mode: "HTML",
          });
          await sendAdminMemberDetailMenu(token, chatId, added.id, blueprint);
        } catch (err) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Admin tayinlab bölmadi.")}`,
          });
        }
        return;
      }
      try {
        const res =
          isPersonalBot && blueprint?.id
            ? transferBotOwnership(blueprint.id, {
                actorId: userId,
                actorName: staffMember.name,
                targetTelegramUserId: picked.id,
                targetName: picked.name,
                targetUsername: picked.username,
              })
            : transferOwnership({
                actorId: userId,
                actorRole: staffMember.role,
                actorName: staffMember.role === "founder" ? "Tizim" : staffMember.name,
                targetTelegramUserId: picked.id,
                targetName: picked.name,
                targetUsername: picked.username,
                demotePreviousTo: "user",
              });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: res.newOwner.telegramUserId,
          text: `👑 Tabriklaymiz! Sizga <b>${escapeHtml(botBrand)}</b> botining töliq Owner (Ega) vakolati topşirildi.\nBoşqariş uçun quyidagi <b>«🛡 Boşqaruv paneli»</b> tugmasini bosing yoki /admin yuboring.`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(true, isPersonalBot, res.newOwner.telegramUserId),
        }).catch(() => undefined);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `👑 Egalik (Owner) muvaffaqiyatli ötkazildi!\nYangi Owner: <b>${escapeHtml(res.newOwner.name)}</b> (ID: <code>${res.newOwner.telegramUserId}</code>${res.newOwner.username ? `, ${escapeHtml(res.newOwner.username)}` : ""})`,
          parse_mode: "HTML",
          reply_markup: buildMainReplyKeyboard(
            Boolean(resolveEffectiveStaff(userId, isPersonalBot, blueprint)),
            isPersonalBot,
            userId
          ),
        });
      } catch (err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ ${escapeHtml(err instanceof Error ? err.message : "Egalikni ötkazib bölmadi.")}`,
        });
      }
      return;
    }

    // VIP grant callbacks
    if (
      (data.startsWith("adm_vip_pick:") ||
        data.startsWith("adm_vip_dur:") ||
        data.startsWith("adm_vip_ext:") ||
        data.startsWith("adm_vip_rev:")) &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      if (data.startsWith("adm_vip_rev:")) {
        const rest = data.slice("adm_vip_rev:".length);
        let reqTier: "vip" | "premium" | null = null;
        let targetUid = 0;
        if (rest.startsWith("vip:")) {
          reqTier = "vip";
          targetUid = Number(rest.slice("vip:".length));
        } else if (rest.startsWith("premium:")) {
          reqTier = "premium";
          targetUid = Number(rest.slice("premium:".length));
        } else {
          targetUid = Number(rest);
        }
        const activeSub = getManagedActiveVipSubscribers().find((s) => s.userId === targetUid);
        const tierLabel = reqTier === "vip" ? "VIP" : reqTier === "premium" ? "Premium" : activeSub?.tier === "vip" ? "VIP" : "Premium";
        if (reqTier && activeSub && activeSub.tier !== reqTier) {
          const actualLabel = activeSub.tier === "vip" ? "VIP" : "Premium";
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: `⚠️ <code>${targetUid}</code> da faol <b>${tierLabel}</b> obunasi yöq (unda <b>${actualLabel}</b> faol).`,
            parse_mode: "HTML",
          });
          await sendAdminVipListView(token, chatId);
          return;
        }
        revokePremium(
          targetUid,
          staffMember.role === "founder" ? "Tizim" : staffMember.name
        );
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `❌ <code>${targetUid}</code> foydalanuvçining <b>${tierLabel}</b> obunasi bekor qilindi.`,
          parse_mode: "HTML",
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: targetUid,
          text: `ℹ️ CINEROVA <b>${tierLabel}</b> obunangiz administrator tomonidan bekor qilindi.`,
          parse_mode: "HTML",
        }).catch(() => undefined);
        await sendAdminVipListView(token, chatId);
        return;
      }
      if (data.startsWith("adm_vip_ext:")) {
        const targetUid = Number(data.slice("adm_vip_ext:".length));
        const exp = grantPremium(
          targetUid,
          "vip-30",
          staffMember.role === "founder" ? "Tizim" : staffMember.name,
          false,
          "Admin +30 kun uzaytirdi"
        );
        const expDate = new Date(exp).toLocaleDateString("uz-UZ");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <code>${targetUid}</code> VIP obunasi <b>+30 kun</b>ga uzaytirildi (${expDate} gaça)!`,
          parse_mode: "HTML",
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: targetUid,
          text: `🎉 CINEROVA 👑 Premium obunangiz +30 kunga uzaytirildi (${expDate} gaça).`,
          parse_mode: "HTML",
        }).catch(() => undefined);
        await sendAdminVipListView(token, chatId);
        return;
      }
      if (data.startsWith("adm_vip_pick:")) {
        const targetUid = Number(data.slice("adm_vip_pick:".length));
        userDialogModes.set(mKey, "idle");
        const u = findUserByIdOrUsername(String(targetUid));
        const plans = getVipPlans();
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `👑 Foydalanuvçi: <b>${escapeHtml(u?.name || String(targetUid))}</b> (ID: <code>${targetUid}</code>)\n\nTarifni tanlang:`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "⚡ 3 kun (Sinov)", callback_data: `adm_vip_dur:${targetUid}:custom_3` },
                { text: "⚡ 7 kun (Sinov)", callback_data: `adm_vip_dur:${targetUid}:custom_7` },
              ],
              ...plans.map((p) => [
                {
                  text: `👑 ${p.name} (${p.durationLabel})`,
                  callback_data: `adm_vip_dur:${targetUid}:${p.id}`,
                },
              ]),
              [{ text: "❌ Bekor qiliş", callback_data: "adm:vip_hub" }],
            ],
          },
        });
        return;
      }
      if (data.startsWith("adm_vip_dur:")) {
        const [, uidStr, planKey] = data.split(":");
        const targetUid = Number(uidStr);
        userDialogModes.set(mKey, "idle");
        pendingVipTargetUser.delete(userId);
        let exp: number;
        let label = "30 kun";
        if (planKey === "custom_3" || planKey === "custom_7") {
          const days = planKey === "custom_3" ? 3 : 7;
          grantPremium(
            targetUid,
            "vip-30",
            staffMember.role === "founder" ? "Tizim" : staffMember.name,
            false,
            `${days} kunlik sinov VIP`
          );
          const db = (await import("./database.ts")).getDb();
          exp = Date.now() + days * 86400_000;
          db.prepare("UPDATE premium SET expires_at = ? WHERE user_id = ?").run(exp, targetUid);
          label = `${days} kun (Sinov)`;
        } else {
          const plan = getVipPlans().find((p) => p.id === planKey);
          exp = grantPremium(
            targetUid,
            planKey,
            staffMember.role === "founder" ? "Tizim" : staffMember.name,
            true,
            "Admin tomonidan berilgan"
          );
          label = plan ? `${plan.name} (${plan.durationLabel})` : planKey;
        }
        const expDate = new Date(exp).toLocaleDateString("uz-UZ");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `👑 <code>${targetUid}</code> foydalanuvçiga <b>${escapeHtml(label)}</b> Premium faollaştirildi (${expDate} gaça)!`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "👑 VIP a’zolar röyxati", callback_data: "adm:vip_list" }],
              [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
            ],
          },
        });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: targetUid,
          text: `🎉 Tabriklaymiz! Sizga <b>${escapeHtml(label)}</b> CINEROVA 👑 Premium obunasi taqdim etildi (${expDate} gaça).`,
          parse_mode: "HTML",
        }).catch(() => undefined);
        return;
      }
    }

    // Bank cards and plans callbacks for Founder/Owner
    if (
      (data.startsWith("adm_bank_mode:") ||
        data.startsWith("adm_bank_tog:") ||
        data.startsWith("adm_bank_edit:") ||
        data.startsWith("adm_plan_edit:") ||
        data.startsWith("adm_plan_open:") ||
        data.startsWith("adm_plan_tier:") ||
        data.startsWith("adm_plan_days:") ||
        data.startsWith("adm_plan_del:") ||
        data.startsWith("adm_plan_add:")) &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      if (data.startsWith("adm_bank_mode:")) {
        const mode = data.slice("adm_bank_mode:".length);
        const settings = getBotSettings();
        const methods = (
          settings.bankMethods && settings.bankMethods.length > 0
            ? settings.bankMethods
            : DEFAULT_UZBEK_BANK_METHODS
        ).map((b) => ({
          ...b,
          isActive:
            mode === "both"
              ? true
              : mode === "national"
                ? b.id === "national"
                : b.id === "visa",
        }));
        const firstActive = methods.find((b) => b.isActive);
        updateBotSettings({
          bankMethods: methods,
          ...(firstActive
            ? { paymentCardInfo: `${firstActive.cardNumber} (${firstActive.label})` }
            : {}),
        });
        await sendAdminBankMethodsMenu(token, chatId);
        return;
      }
      if (data.startsWith("adm_bank_tog:")) {
        const bankId = data.slice("adm_bank_tog:".length);
        const settings = getBotSettings();
        const methods = (
          settings.bankMethods && settings.bankMethods.length > 0
            ? settings.bankMethods
            : DEFAULT_UZBEK_BANK_METHODS
        ).map((b) => (b.id === bankId ? { ...b, isActive: !b.isActive } : { ...b }));
        const firstActive = methods.find((b) => b.isActive);
        updateBotSettings({
          bankMethods: methods,
          ...(firstActive
            ? { paymentCardInfo: `${firstActive.cardNumber} (${firstActive.label})` }
            : {}),
        });
        await sendAdminBankMethodsMenu(token, chatId);
        return;
      }
      if (data.startsWith("adm_bank_edit:")) {
        const bankId = data.slice("adm_bank_edit:".length);
        const settings = getBotSettings();
        const methods =
          settings.bankMethods && settings.bankMethods.length > 0
            ? settings.bankMethods
            : DEFAULT_UZBEK_BANK_METHODS;
        const targetBank = methods.find((b) => b.id === bankId);
        if (!targetBank) return;
        pendingBankEditId.set(userId, bankId);
        userDialogModes.set(mKey, "admin_edit_bank");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            `✏️ <b>${escapeHtml(targetBank.label)} kartasini tahrirlaş</b>`,
            `Joriy karta: <code>${escapeHtml(targetBank.cardNumber || "Yo‘q")}</code> (${escapeHtml(targetBank.holderName || "CINEROVA")})`,
            "",
            "Yangi malumotni şu formatda yuboring:",
            "<code>8600 1234 5678 9012 | Karta Egasi</code>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:bank_cards" }]],
          },
        });
        return;
      }
      if (data.startsWith("adm_plan_open:")) {
        const planId = data.slice("adm_plan_open:".length);
        await sendAdminPlanDetailMenu(token, chatId, planId);
        return;
      }
      if (data.startsWith("adm_plan_tier:")) {
        const planId = data.slice("adm_plan_tier:".length);
        const plan = getVipPlans().find((p) => p.id === planId);
        if (!plan) return;
        const nextTier: "vip" | "premium" = plan.tier === "vip" ? "premium" : "vip";
        updateVipPlanDetails(plan.id, { tier: nextTier });
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🔄 <b>${escapeHtml(plan.name)}</b> toifasi <b>${nextTier === "vip" ? "👑 VIP" : "⭐ Premium"}</b> ga almaştirildi!`,
          parse_mode: "HTML",
        });
        if ((cq.message?.text || "").includes("Tarif Sozlamalari")) {
          await sendAdminPlanDetailMenu(token, chatId, plan.id);
        } else {
          await sendAdminPlansEditMenu(token, chatId);
        }
        return;
      }
      if (data.startsWith("adm_plan_days:")) {
        const [, planId, daysStr] = data.split(":");
        const days = Math.max(1, Number(daysStr) || 30);
        const updated = updateVipPlanDetails(planId, {
          durationDays: days,
          durationLabel: `${days} kun`,
        });
        if (updated) {
          await sendAdminPlanDetailMenu(token, chatId, updated.id);
        } else {
          await sendAdminPlansEditMenu(token, chatId);
        }
        return;
      }
      if (data.startsWith("adm_plan_del:")) {
        const planId = data.slice("adm_plan_del:".length);
        const allPlans = getVipPlans();
        if (allPlans.length <= 1) {
          await callTelegramWithToken(token, "sendMessage", {
            chat_id: chatId,
            text: "⚠️ Kamida bitta faol tarif qolişi kerak.",
          });
          return;
        }
        const targetPlan = allPlans.find((p) => p.id === planId);
        deleteVipPlan(planId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `🗑 Tarif öçirildi: <b>${escapeHtml(targetPlan?.name || planId)}</b>`,
          parse_mode: "HTML",
        });
        await sendAdminPlansEditMenu(token, chatId);
        return;
      }
      if (data.startsWith("adm_plan_add:")) {
        const rawTier = data.slice("adm_plan_add:".length);
        const targetTier: "vip" | "premium" = rawTier === "vip" ? "vip" : "premium";
        pendingPlanCreateTier.set(userId, targetTier);
        userDialogModes.set(mKey, "admin_add_plan");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            `➕ <b>Yangi ${targetTier === "vip" ? "👑 VIP" : "⭐ Premium"} tarif qöşiş</b>`,
            "",
            "Quyidagi formatda yuboring:",
            "<code>Tarif nomi | Narx | Kunlar</code>",
            "<i>Masalan:</i> <code>VIP 30 kun | 49000 | 30</code>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:edit_plans" }]],
          },
        });
        return;
      }
      if (data.startsWith("adm_plan_edit:")) {
        const planId = data.slice("adm_plan_edit:".length);
        const plan = getVipPlans().find((p) => p.id === planId);
        if (!plan) return;
        pendingPlanEditId.set(userId, planId);
        userDialogModes.set(mKey, "admin_edit_plan");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: [
            `📝 <b>${escapeHtml(plan.name)}</b> tarifini tahrirlaş`,
            `🏷 Toifa: <b>${plan.tier === "vip" ? "👑 VIP" : "⭐ Premium"}</b>`,
            `💰 Joriy narx: <b>${plan.priceUzs.toLocaleString("ru-RU")} söm</b> · Muddat: <b>${plan.durationDays} kun</b>`,
            "",
            "Yangi narxni (yoki narx | kunlar | nom) yuboring:",
            "<i>Masalan: <code>45000</code> yoki <code>45000 | 30 | VIP 1 oy</code></i>",
          ].join("\n"),
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: `adm_plan_open:${plan.id}` }]],
          },
        });
        return;
      }
    }

    // Missing episode slot helper callback
    if (data.startsWith("adm_add_slot:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_add_slot:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      const gaps = analyzeSeriesGaps(movieId);
      const missingInfo = gaps.seasons
        .filter((s) => s.missingNumbers.length > 0)
        .map((s) => `${s.seasonNumber}-fasl yetişmayotgan: ${s.missingNumbers.join(", ")}`)
        .join("\n");
      const firstMissingSeason = gaps.seasons.find((s) => s.missingNumbers.length > 0);
      pendingSlotTarget.set(userId, {
        movieId,
        season: firstMissingSeason?.seasonNumber || 1,
        episodeNumber: firstMissingSeason?.missingNumbers[0],
      });
      userDialogModes.set(mKey, "admin_insert_slot_ep");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `📥 <b>${escapeHtml(m.title)}</b> (Kod: ${escapeHtml(m.code)}) — qism qöşiş`,
          missingInfo ? `\n🔍 ${escapeHtml(missingInfo)}` : "",
          firstMissingSeason?.missingNumbers[0]
            ? `\nHozir video yuborsangiz avtomatik <b>${firstMissingSeason.seasonNumber}-fasl ${firstMissingSeason.missingNumbers[0]}-qism</b> sifatida tartibdagi öz örniga joylanadi (yoki qism raqamini yozing, masalan: <code>3</code>):`
            : "\nQism raqamini yozing (masalan: <code>3</code>) yoki video yuboring:",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_msg_user:") && isStaff) {
      const targetUid = Number(data.slice("adm_msg_user:".length));
      if (!Number.isFinite(targetUid) || targetUid <= 0) return;
      const targetInfo = findUserByIdOrUsername(String(targetUid));
      pendingStaffMessageTarget.set(userId, targetUid);
      pendingStaffRequestId.delete(userId);
      userDialogModes.set(mKey, "admin_message_user");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✉️ <b>${escapeHtml(targetInfo?.name || String(targetUid))}</b>${targetInfo?.username ? ` (${escapeHtml(targetInfo.username)})` : ""} (ID: <code>${targetUid}</code>) ga yuboriladiğan xabarni yozing (matn, rasm yoki video yuborişingiz mumkin):`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_err_fix:") && !isPersonalBot && staffMember?.role === "founder") {
      const errId = data.slice("adm_err_fix:".length);
      const err = getBotErrors(50).find((e) => e.id === errId);
      if (!err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Xato topilmadi yoki allaqaçon yopilgan.",
        });
        return;
      }
      const { bot } = findPersonalBotForError(err);
      if (bot) {
        const rawTok = getPersonalBotTokenById(bot.id);
        if (rawTok) {
          try {
            await verifyTelegramBotToken(rawTok);
            if (bot.expiresAt <= Date.now()) {
              updatePersonalBotRuntimeStatus(bot.id, "expired", "Muddati tugagan");
              await callTelegramWithToken(token, "sendMessage", {
                chat_id: chatId,
                text: `⚠️ <b>${escapeHtml(bot.botUsername)}</b> tokeni işlayapti, lekin bot muddati tugagan (${new Date(bot.expiresAt).toLocaleDateString("uz-UZ")}).\nEgasiga xabar berişingiz yoki öçirişingiz mumkin:`,
                parse_mode: "HTML",
                reply_markup: {
                  inline_keyboard: [
                    [
                      { text: "✉️ Egasiga yoziş", callback_data: `adm_msg_user:${bot.ownerUserId}` },
                      { text: "🗑 Botni öçiriş", callback_data: `adm_err_delbot:${err.id}` },
                    ],
                  ],
                },
              });
              return;
            }
            const revived = setPersonalBotActive(bot.id, null, true, true);
            if (revived) {
              touchPersonalBotStarted(revived.id);
              void startPersonalBotWorker(revived, rawTok);
            }
            resolveBotErrorsByBotId(bot.id, "Tizim", bot.botUsername);
            resolveBotError(err.id, "Tizim");
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: `✅ <b>${escapeHtml(bot.botUsername)}</b> tokeni qayta tekşirildi — yaroqli! Bot qayta işga tuşirildi va xato yopildi.`,
              parse_mode: "HTML",
              reply_markup: {
                inline_keyboard: [[{ text: "🩺 Xatolar röyxati", callback_data: "adm:errors" }]],
              },
            });
            return;
          } catch {
            updatePersonalBotRuntimeStatus(bot.id, "invalid_token", "Token bekor qilingan yoki yaroqsiz");
            await callTelegramWithToken(token, "sendMessage", {
              chat_id: chatId,
              text: [
                `❌ <b>${escapeHtml(bot.botUsername)}</b> tokeni Telegram tarafdan hali ham yaroqsiz (bekor qilingan).`,
                `👤 Egasi: <b>${escapeHtml(bot.ownerName)}</b> (ID: <code>${bot.ownerUserId}</code>)`,
                "",
                "Botni öçirişingiz (Udalet) yoki egasiga yangi token söraş uçun yozişingiz mumkin:",
              ].join("\n"),
              parse_mode: "HTML",
              reply_markup: {
                inline_keyboard: [
                  [
                    { text: "✉️ Egasiga yoziş", callback_data: `adm_msg_user:${bot.ownerUserId}` },
                    { text: "🗑 Botni öçiriş (Udalet)", callback_data: `adm_err_delbot:${err.id}` },
                  ],
                  [{ text: "✅ Xatoni yopiş", callback_data: `adm_err_res:${err.id}` }],
                ],
              },
            });
            return;
          }
        }
      }
      resolveBotError(err.id, "Tizim");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Xato hal etildi deb belgilandi: <code>${escapeHtml(err.id)}</code>`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "🩺 Xatolar röyxati", callback_data: "adm:errors" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_err_delbot:") && !isPersonalBot && staffMember?.role === "founder") {
      const errId = data.slice("adm_err_delbot:".length);
      const err = getBotErrors(50).find((e) => e.id === errId);
      if (!err) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Xato topilmadi.",
        });
        return;
      }
      const { bot, ownerUser } = findPersonalBotForError(err);
      if (!bot) {
        resolveBotError(err.id, "Tizim");
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "✅ Mos şaxsiy bot bazadan allaqaçon öçirilgan ekan. Xato yopildi.",
        });
        return;
      }
      stopPersonalBotWorker(bot.id);
      deletePersonalBotRecord(bot.id, null, true);
      resolveBotErrorsByBotId(bot.id, "Tizim", bot.botUsername);
      resolveBotError(err.id, "Tizim");
      const ownerLabel = ownerUser
        ? `${ownerUser.firstName}${ownerUser.username ? ` (${ownerUser.username})` : ""}`
        : bot.ownerName;
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🗑 Yaroqsiz şaxsiy bot <b>${escapeHtml(bot.botUsername)}</b> öçirildi va barcha tegişli xatolar yopildi.\n👤 Egasi: <b>${escapeHtml(ownerLabel)}</b> (ID: <code>${bot.ownerUserId}</code>)`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "✉️ Egasiga sababini yoziş", callback_data: `adm_msg_user:${bot.ownerUserId}` }],
            [{ text: "🩺 Qolgan xatolar", callback_data: "adm:errors" }],
          ],
        },
      });
      return;
    }

    if (data.startsWith("adm_err_res:") && !isPersonalBot && staffMember?.role === "founder") {
      const errId = data.slice("adm_err_res:".length);
      resolveBotError(errId, "Tizim");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "✅ Xato yopildi.",
        reply_markup: {
          inline_keyboard: [[{ text: "🩺 Qolgan xatolar", callback_data: "adm:errors" }]],
        },
      });
      return;
    }

    if (
      (data.startsWith("adm_pay_ok:") || data.startsWith("adm_pay_no:")) &&
      (staffMember?.role === "founder" || staffMember?.role === "owner")
    ) {
      const payId = data.split(":")[1];
      const nextStatus = data.startsWith("adm_pay_ok:") ? "approved" : "rejected";
      const updated = updatePaymentStatus(
        payId,
        nextStatus,
        staffMember.role === "founder" ? "Tizim" : staffMember.name
      );
      if (!updated) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `⚠️ ${escapeHtml(payId)} tölovi topilmadi.`,
          parse_mode: "HTML",
        });
        return;
      }
      const isBotExt = updated.planId.startsWith("botext:");
      let extendedBot: BotBlueprint | undefined;
      if (isBotExt && nextStatus === "approved") {
        const [, extBotId] = updated.planId.split(":");
        extendedBot = getPersonalBots().find((b) => b.id === extBotId);
        if (extendedBot) {
          const rawTok = getPersonalBotTokenById(extendedBot.id);
          if (rawTok) void startPersonalBotWorker(extendedBot, rawTok);
        }
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text:
          nextStatus === "approved"
            ? isBotExt
              ? `✅ Bot uzaytiriş tölovi tasdiqlandi: <b>${escapeHtml(updated.userName)}</b> (${escapeHtml(updated.planName)})${extendedBot ? ` — ${new Date(extendedBot.expiresAt).toLocaleDateString("uz-UZ")} gaça faollaşdi!` : ""}`
              : `✅ Tölov tasdiqlandi: <b>${escapeHtml(updated.userName)}</b> (${escapeHtml(updated.planName)}) — Obuna faollaşdi!`
            : `❌ Tölov rad etildi: <b>${escapeHtml(updated.userName)}</b> (${escapeHtml(updated.id)}).`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "⬅️ Tölovlar röyxati", callback_data: "adm:payments" }]],
        },
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: updated.userId,
        text:
          nextStatus === "approved"
            ? isBotExt
              ? `🎉 Tabriklaymiz! Tölovingiz tasdiqlandi va <b>${escapeHtml(updated.planName)}</b> muddati${extendedBot ? ` <b>${new Date(extendedBot.expiresAt).toLocaleDateString("uz-UZ")}</b> gaça` : ""} uzaytirildi!`
              : `🎉 Tabriklaymiz! Tölovingiz tasdiqlandi va <b>${escapeHtml(updated.planName)}</b> obunangiz faollaştirildi.`
            : `⚠️ Uzr, ${escapeHtml(updated.id)} tölov sörovingiz tasdiqlanmadi. Tafsilotlar uçun administratorga murojaat qiling.`,
        parse_mode: "HTML",
        ...(isBotExt && extendedBot && nextStatus === "approved"
          ? {
              reply_markup: {
                inline_keyboard: [
                  [{ text: "⚙️ Bot boşqaruvi", callback_data: `mybot:${extendedBot.id}` }],
                ],
              },
            }
          : {}),
      }).catch(() => undefined);
      return;
    }

    if (data.startsWith("adm_cat_wiz:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      pendingCatWizard.set(userId, { parentId: "boshqa" });
      userDialogModes.set(mKey, "admin_cat_wiz_name");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "1/3-qadam: Yangi tugma nomini va stikerini yuboring (avtomatik «Boşqa» içiga tuşadi):\nMasalan: <code>🎭 Drama</code> yoki <code>🎌 Anime</code>",
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:cat_btns" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_cat_wiz_fin:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const vis = data.slice("adm_cat_wiz_fin:".length);
      const draft = pendingCatWizard.get(userId);
      pendingCatWizard.delete(userId);
      userDialogModes.set(mKey, "idle");
      if (!draft?.name) {
        await sendAdminCategoryButtonsMenu(token, chatId, isPersonalBot);
        return;
      }
      const makeHidden = !isPersonalBot && vis === "hidden";
      const created = addCategory({
        name: draft.name,
        description: draft.description,
        parentId: makeHidden ? null : "boshqa",
        isHidden: makeHidden,
      });
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Yangi tugma yaratildi: <b>${escapeHtml(created.name)}</b>\nJoylaşuvi: <b>${created.isHidden ? "🙈 Yaşirin (/maxfiy)" : "📦 «Boşqa» içida"}</b>\nHolati: <b>${created.isHidden ? "🙈 Yaşirin (/maxfiy)" : "👁 Barçaga körinadi"}</b>`,
        parse_mode: "HTML",
      });
      await sendAdminCategoryButtonsMenu(token, chatId, isPersonalBot);
      return;
    }

    if (data.startsWith("adm_cat_hide:") && hasScopedStaffPermission(userId, "can_movies", blueprint) && !isPersonalBot) {
      const catId = data.slice("adm_cat_hide:".length);
      const updated = setCategoryHidden(catId, true);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: updated
          ? `🙈 <b>${escapeHtml(updated.name)}</b> tugmasi yaşirildi va /maxfiy bölimiga ötkazildi.`
          : "Tugma topilmadi.",
        parse_mode: "HTML",
      });
      await sendAdminCategoryButtonsMenu(token, chatId, isPersonalBot);
      return;
    }

    if (data.startsWith("adm_cat_show:") && hasScopedStaffPermission(userId, "can_movies", blueprint) && !isPersonalBot) {
      const catId = data.slice("adm_cat_show:".length);
      const updated = setCategoryHidden(catId, false);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: updated
          ? `👁 <b>${escapeHtml(updated.name)}</b> tugmasi yana barçaga körinadigan qilib tiklandi.`
          : "Tugma topilmadi.",
        parse_mode: "HTML",
      });
      await sendAdminCategoryButtonsMenu(token, chatId, isPersonalBot);
      return;
    }

    if (data.startsWith("adm_cat_ren:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const catId = data.slice("adm_cat_ren:".length);
      const cat = findCategoryByIdOrName(catId);
      pendingCatRenameId.set(userId, catId);
      userDialogModes.set(mKey, "admin_cat_rename");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✏️ <b>${escapeHtml(cat?.name || catId)}</b> tugmasi uçun yangi nom yuboring:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:cat_btns" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_mv_toseries:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_toseries:".length);
      activeUploadBatchMsg.delete(chatId);
      const updated = setMovieCategoryDirect(
        movieId,
        "serial",
        staffMember?.name || "Admin"
      );
      if (updated) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ Tasdiqlandi! <b>«${escapeHtml(updated.title)}»</b> (Kod: ${escapeHtml(updated.code)}) endi <b>Seriallar</b> bölimiga ötkazildi!`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [
              [{ text: "📺 Qismlarni köriş", callback_data: `series:${updated.id}` }],
              [
                { text: "📂 Bölimni almaştiriş", callback_data: "adm:add_movie" },
                { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
              ],
            ],
          },
        });
      }
      return;
    }

    if (data.startsWith("adm_mv_keep:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_keep:".length);
      activeUploadBatchMsg.delete(chatId);
      setMovieSerialPromptDecision(movieId, "keep_kino");
      const existing = getMovies(true).find((m) => m.id === movieId);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `👌 Tushunarli! <b>«${escapeHtml(existing?.title || "Film")}»</b> özgartirilmadi va <b>Kinolar</b> bölimida qoldirildi.`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📂 Bölimni almaştiriş", callback_data: "adm:add_movie" },
              { text: "✅ Yakunlaş", callback_data: "adm:add_done" },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("adm_add_cat:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const catId = data.slice("adm_add_cat:".length);
      const isAuto = catId === "auto";
      const cat = isAuto ? null : getCategories().find((c) => c.id === catId);
      if (!isAuto && !cat) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "Tanlangan bo‘lim topilmadi.",
        });
        return;
      }
      if (!isAuto && cat?.isHidden) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🔒 Yaşirin bölimlarga faqat /maxfiy içidan kino qöşiş mumkin.",
        });
        return;
      }
      pendingAdminCategoryId.set(userId, isAuto ? "auto" : cat!.id);
      userDialogModes.set(mKey, "admin_add_movie");

      const pendingVid = pendingAdminVideo.get(userId);
      if (pendingVid?.caption) {
        const aiClass = await withTypingIndicator(token, chatId, () =>
          classifyAndNormalizeUploadedMedia({
            rawTitleOrCaption: pendingVid.caption!,
            fileName: pendingVid.fileName,
            requestedCategoryId: isAuto ? "auto" : cat!.id,
            enableWebSearch: true,
          })
        );
        const epHintForSave =
          aiClass.hasExplicitPart && aiClass.episodeNumber
            ? ` ${aiClass.season && aiClass.season > 1 ? `${aiClass.season}-fasl ` : ""}${aiClass.episodeNumber}-qism`
            : "";
        const result = smartUpsertMovieOrPart({
          rawTitleOrCaption: `${aiClass.canonicalTitle}${epHintForSave}`,
          categoryId: isAuto ? aiClass.categoryId : cat!.id,
          forceCategoryId: isAuto ? aiClass.categoryId : cat!.id,
          originalTitle: aiClass.originalTitle,
          genre: aiClass.genre,
          year: aiClass.year,
          description: aiClass.description,
          durationMin: pendingVid.duration ? Math.round(pendingVid.duration / 60) || 100 : 100,
          posterFileId: pendingAdminPosterFileId.get(userId),
          telegramFileId: pendingVid.fileId,
          fileUniqueId: pendingVid.fileUniqueId,
          fileName: pendingVid.fileName,
          caption: pendingVid.caption,
          addedById: userId,
          actorName: staffMember?.name || "Admin",
          deferAutoPromoteAbove10: true,
          aiDetectedSeries: aiClass.isLikelySeries || aiClass.mediaKind === "serial",
          seriesConfidence: aiClass.confidence,
        });
        pendingAdminVideo.delete(userId);
        pendingAdminVideoQueue.delete(userId);
        pendingAdminPosterFileId.delete(userId);
        await sendMovieSaveResultWithSerialGuard({
          token,
          chatId,
          result,
          rawInputTitle: pendingVid.caption,
          aiMeta: aiClass,
        });
        return;
      }

      const modeTitle = isAuto ? "🤖 Avtomatik AI saralaş" : cat!.name;
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          `📂 Tanlangan rejim: <b>${escapeHtml(modeTitle)}</b>`,
          "",
          pendingVid
            ? "🎥 Video tayyor! Endi film yoki qism nomini yozib yuboring:"
            : "Endi istalgan miqdorda (1 ta, 10 ta, 50 ta, 200+ ta) videolarni ketma-ket yuboring yoki forward qiling.",
          "",
          "<i>AI xato nomlarni töğirlaydi (masalan: Qasoskırlor → Qasoskorlar) va qismlarni bitta kontent içiga xatosiz tartiblaydi.</i>",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📂 Bo‘limni almashtirish", callback_data: "adm:add_movie" },
              { text: "✅ Yakunlash", callback_data: "adm:add_done" },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("adm_batch_sel:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const seriesId = data.slice("adm_batch_sel:".length);
      pendingBatchSeriesId.set(userId, seriesId);
      pendingBatchEpisodeItems.set(userId, []);
      userDialogModes.set(mKey, "admin_batch_episodes");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "📥 Endi ushbu film/serial qismlarining video fayllarini ketma-ket yuboring (1, 10, 100+ ta; captionda masalan <code>1-fasl 5-qism</code> yoki <code>S01E05</code> bo‘lsa avtomatik aniqlanadi):",
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:batch_cancel" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_edit:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_edit:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      const epsCount = getEpisodes(m.id, true).length;
      const catObj = getCategories().find((c) => c.id === m.categoryId);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✏️ <b>${escapeHtml(m.title)}</b> (Kod: ${escapeHtml(m.code)})\nKategoriya: <b>${escapeHtml(catObj?.name || m.categoryId)}</b> · Holat: ${m.isPublished === false ? "Nofaol" : "Faol"} · Tarif: ${m.accessTier === "vip" ? "Premium" : "Bepul"} · 👁 Körişlar: ${m.views}${epsCount > 0 ? ` · Qismlar: ${epsCount} ta` : ""}`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: m.isPublished === false ? "👁 Faollashtirish" : "⏸ Nofaol qilish",
                callback_data: `adm_tog_pub:${m.id}`,
              },
              {
                text: m.accessTier === "vip" ? "🆓 Bepul qilish" : "👑 Premium qilish",
                callback_data: `adm_tog_tier:${m.id}`,
              },
            ],
            [
              {
                text: "✏️ Nomini özgartiriş",
                callback_data: `adm_mv_ren:${m.id}`,
              },
              {
                text: "🤖 AI bilan nomlash",
                callback_data: `adm_mv_airen:${m.id}`,
              },
            ],
            [
              {
                text: "📂 Kategoriya / menyu",
                callback_data: `adm_mv_cat:${m.id}`,
              },
              {
                text: "🔄 Videoni almaştiriş",
                callback_data: `adm_mv_rep:${m.id}`,
              },
            ],
            [
              {
                text: "🖼 Rasm qöyiş",
                callback_data: `adm_mv_poster:${m.id}`,
              },
              {
                text: "📥 Yetişmayotgan qism",
                callback_data: `adm_add_slot:${m.id}`,
              },
            ],
            [
              {
                text: "📺 Köp qism yuklaş",
                callback_data: `adm_batch_sel:${m.id}`,
              },
              {
                text: "🗑 Öçiriş",
                callback_data: `adm_del_ask:${m.id}`,
              },
            ],
            [{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }],
          ],
        },
      });
      return;
    }

    if (data.startsWith("adm_mv_cat:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_cat:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      const cats = getCategories();
      const kb: Array<Array<Record<string, unknown>>> = [];
      for (let i = 0; i < cats.length; i += 2) {
        kb.push(
          cats.slice(i, i + 2).map((c) => ({
            text: `${c.id === m.categoryId ? "✅ " : ""}${c.isHidden ? "🔐 " : ""}${c.name}`,
            callback_data: `adm_mv_setcat:${m.id}:${c.id}`,
          }))
        );
      }
      kb.push([{ text: "❌ Bekor qiliş", callback_data: `adm_edit:${m.id}` }]);
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `📂 <b>${escapeHtml(m.title)}</b> uçun yangi kategoriya / menyuni tanlang:`,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: kb },
      });
      return;
    }

    if (data.startsWith("adm_mv_setcat:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const parts = data.split(":");
      const movieId = parts[1];
      const catId = parts.slice(2).join(":");
      const updated = setMovieCategoryDirect(movieId, catId, staffMember?.name || "Admin");
      if (updated) {
        const catObj = getCategories().find((c) => c.id === catId);
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: `✅ <b>${escapeHtml(updated.title)}</b> — «<b>${escapeHtml(catObj?.name || catId)}</b>» bölimiga köçirildi!`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "✏️ Filmga qaytiş", callback_data: `adm_edit:${updated.id}` }]],
          },
        });
      }
      return;
    }

    if (data.startsWith("adm_mv_rep:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_rep:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      pendingMovieReplaceTarget.set(userId, m.id);
      userDialogModes.set(mKey, "admin_movie_replace_video");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🔄 <b>${escapeHtml(m.title)}</b> (Kod: ${escapeHtml(m.code)}) uçun yangi video faylini yuboring:\n<i>(Film kodi saqlanib qoladi.)</i>`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: `adm_edit:${m.id}` }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_mv_poster:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_poster:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      pendingMoviePosterTarget.set(userId, m.id);
      userDialogModes.set(mKey, "admin_movie_poster");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `🖼 <b>${escapeHtml(m.title)}</b> uçun yangi poster (rasm) yuboring:`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: `adm_edit:${m.id}` }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_mv_ren:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_ren:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      pendingMovieRenameTarget.set(userId, { movieId: m.id });
      userDialogModes.set(mKey, "admin_movie_rename");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✏️ <b>${escapeHtml(m.title)}</b> (Kod: ${escapeHtml(m.code)}) uçun yangi nomni yozing:\n\n<i>Masalan: Qasoskorlar: Altronga qarşi</i>`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🤖 AI bilan nomlash", callback_data: `adm_mv_airen:${m.id}` },
              { text: "❌ Bekor qiliş", callback_data: `adm_edit:${m.id}` },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("adm_mv_airen:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_mv_airen:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      const oldTitle = m.title;
      const aiMeta = await withTypingIndicator(token, chatId, () =>
        classifyAndNormalizeUploadedMedia({
          rawTitleOrCaption: `${m.title} ${m.caption || ""} ${m.fileName || ""}`.trim(),
          fileName: m.fileName,
          requestedCategoryId: m.categoryId,
          enableWebSearch: true,
        })
      );
      const suggested =
        aiMeta?.canonicalTitle?.trim() ||
        suggestNormalizedMovieTitle(m.title)?.suggestedTitle?.trim() ||
        m.title;
      const cleanNew = suggested.replace(/\s+/g, " ").trim();
      const updated = renameMovieOrEpisode({
        movieId: m.id,
        newTitle: cleanNew,
        actorName: staffMember?.name || "AI",
      }).movie;
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "🤖 <b>AI nomini tekşirib yangiladi:</b>",
          `Eski: <s>${escapeHtml(oldTitle)}</s>`,
          `Yangi: <b>${escapeHtml(updated?.title || cleanNew)}</b> (Kod: ${escapeHtml(m.code)})`,
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "✏️ Qölda özgartiriş", callback_data: `adm_mv_ren:${m.id}` },
              { text: "👁 Kartani ochiş", callback_data: `movie:${m.code}` },
            ],
          ],
        },
      });
      return;
    }

    if (
      (data.startsWith("adm_tog_pub:") ||
        data.startsWith("adm_tog_tier:") ||
        data.startsWith("adm_tog_prem:")) &&
      hasScopedStaffPermission(userId, "can_movies", blueprint)
    ) {
      const [action, movieId] = data.split(":");
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      if (!isPersonalBot && staffMember?.role !== "founder" && isLockedByFounder(`movie:${movieId}`)) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🛡 Ushbu film tizimning himoyalangan direktivasi bilan qulflangan — o‘zgartirib bo‘lmaydi.",
        });
        return;
      }
      const updated = upsertMovie(
        {
          ...m,
          isPublished: action === "adm_tog_pub" ? m.isPublished === false : m.isPublished,
          accessTier:
            action === "adm_tog_tier"
              ? m.accessTier === "vip"
                ? "free"
                : "vip"
              : m.accessTier,
          isPremiere: action === "adm_tog_prem" ? !m.isPremiere : m.isPremiere,
        },
        staffMember?.role === "founder" ? "Tizim" : staffMember?.name || "Admin"
      );
      if (!isPersonalBot && staffMember?.role === "founder") {
        recordFounderDirective(
          `movie:${updated.id}`,
          `${updated.code} ${updated.title} kontenti tahrirlangan`
        );
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `✅ Yangilandi: ${updated.code} · ${escapeHtml(updated.title)}`,
        parse_mode: "HTML",
      });
      return;
    }

    if (data.startsWith("adm_del_ask:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_del_ask:".length);
      const m = getMovies(true).find((x) => x.id === movieId);
      if (!m) return;
      if (!isPersonalBot && staffMember?.role !== "founder" && isLockedByFounder(`movie:${movieId}`)) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🛡 Ushbu film tizimning himoyalangan direktivasi bilan qulflangan — o‘chirib bo‘lmaydi.",
        });
        return;
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: `⚠️ <b>${escapeHtml(m.title)}</b> (Kod: ${escapeHtml(m.code)}) kinoni o‘chirishni tasdiqlaysizmi? Barcha sevimli va tarix yozuvlari ham tozalanadi.`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "✅ Ha, o‘chirilsin", callback_data: `adm_del_yes:${m.id}` },
              { text: "❌ Bekor qilish", callback_data: "adm:home" },
            ],
          ],
        },
      });
      return;
    }

    if (data.startsWith("adm_del_yes:") && hasScopedStaffPermission(userId, "can_movies", blueprint)) {
      const movieId = data.slice("adm_del_yes:".length);
      if (!isPersonalBot && staffMember?.role !== "founder" && isLockedByFounder(`movie:${movieId}`)) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "🛡 Ushbu film tizimning himoyalangan direktivasi bilan qulflangan — o‘chirib bo‘lmaydi.",
        });
        return;
      }
      deleteMovieById(
        movieId,
        staffMember?.role === "founder" ? "Tizim" : staffMember?.name || "Admin"
      );
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "🗑 Kino katalogdan muvaffaqiyatli o‘chirildi.",
      });
      return;
    }

    if (data.startsWith("req_reply:") && isStaff) {
      const reqId = data.slice("req_reply:".length);
      const req = getMovieRequestById(reqId);
      if (!req) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: chatId,
          text: "⚠️ Buyurtma topilmadi.",
        });
        return;
      }
      pendingStaffMessageTarget.set(userId, req.userId);
      pendingStaffRequestId.set(userId, req.id);
      userDialogModes.set(mKey, "admin_message_user");
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: [
          "↩️ <b>Buyurtmaga javob (Atvet) qaytarish</b>",
          "",
          `👤 Foydalanuvçi: <b>${escapeHtml(req.userName)}</b> (ID: <code>${req.userId}</code>)`,
          `🎬 Buyurtma: «<b>${escapeHtml(req.queryText)}</b>»`,
          "",
          "Javobingizni yozing (matn, rasm yoki video yuborişingiz mumkin — darhol foydalanuvçiga yetkaziladi):",
        ].join("\n"),
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Bekor qiliş", callback_data: "adm:home" }]],
        },
      });
      return;
    }

    if (data.startsWith("adm_done:") && isStaff) {
      const reqId = data.slice("adm_done:".length);
      const req = getMovieRequestById(reqId);
      updateMovieRequestStatus(reqId, "fulfilled");
      if (req) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: req.userId,
          text: `✅ Xuşxabar! Siz buyurtma qilgan film bajarildi: «<b>${escapeHtml(req.queryText)}</b>». Endi bot orqali izlab tomoşa qilişingiz mumkin!`,
          parse_mode: "HTML",
        }).catch(() => undefined);
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "✅ Buyurtma bajarildi deb belgilandi va foydalanuvçiga xabar berildi.",
      });
      return;
    }

    if (data.startsWith("req_rej:") && isStaff) {
      const reqId = data.slice("req_rej:".length);
      const req = getMovieRequestById(reqId);
      updateMovieRequestStatus(reqId, "rejected");
      if (req) {
        await callTelegramWithToken(token, "sendMessage", {
          chat_id: req.userId,
          text: `ℹ️ Sizning «<b>${escapeHtml(req.queryText)}</b>» buyurtmangiz hozirça rad etildi (yoki topilmadi). Boşqa nom bilan qayta urinib körişingiz mumkin.`,
          parse_mode: "HTML",
        }).catch(() => undefined);
      }
      await callTelegramWithToken(token, "sendMessage", {
        chat_id: chatId,
        text: "❌ Buyurtma rad etildi va foydalanuvçiga xabar yuborildi.",
      });
      return;
    }
  }
}

// ---------- Personal Bot Worker Manager & Expiry Sweep ----------

export async function startPersonalBotWorker(
  blueprint: BotBlueprint,
  token: string
): Promise<void> {
  if (personalBotWorkers.has(blueprint.id)) return;
  if (blueprint.expiresAt <= Date.now()) {
    updatePersonalBotRuntimeStatus(blueprint.id, "expired", "90 kunlik muddat tugagan");
    return;
  }

  touchPersonalBotStarted(blueprint.id);
  const abort = new AbortController();
  const state = { abort, offset: 0, username: blueprint.botUsername };
  personalBotWorkers.set(blueprint.id, state);

  await callTelegramWithToken(token, "deleteWebhook", {
    drop_pending_updates: false,
  }).catch(() => undefined);

  let consecutiveErrors = 0;
  let consecutive401 = 0;

  const loop = async () => {
    while (!abort.signal.aborted) {
      try {
        const updates = await callTelegramWithToken<TelegramUpdate[]>(
          token,
          "getUpdates",
          {
            offset: state.offset,
            timeout: 20,
            allowed_updates: ["message", "callback_query", "inline_query", "channel_post", "my_chat_member", "chat_member", "chat_join_request"],
          },
          abort.signal
        );
        consecutiveErrors = 0;
        consecutive401 = 0;
        for (const upd of updates) {
          state.offset = Math.max(state.offset, upd.update_id + 1);
          const cId =
            upd.message?.chat?.id ??
            upd.callback_query?.message?.chat?.id ??
            upd.callback_query?.from?.id ??
            upd.channel_post?.chat?.id ??
            upd.my_chat_member?.chat?.id ??
            upd.chat_join_request?.chat?.id ??
            0;
          enqueueTelegramUpdate(`${blueprint.id}:${cId}`, async () => {
            await handleTelegramUpdate(upd, token, blueprint).catch((e) => {
              const msg = e instanceof Error ? e.message : String(e);
              logToFile("WARN", `[PersonalBot:${blueprint.botUsername}] update err: ${msg}`);
            });
          });
        }
      } catch (err) {
        if (abort.signal.aborted) break;
        const msg = err instanceof Error ? err.message : String(err);
        consecutiveErrors += 1;
        if (
          msg.toLowerCase().includes("401") ||
          msg.toLowerCase().includes("unauthorized")
        ) {
          consecutive401 += 1;
          if (consecutive401 >= 3) {
            updatePersonalBotRuntimeStatus(
              blueprint.id,
              "invalid_token",
              "Bot tokeni yaroqsiz (401 Unauthorized)"
            );
            recordBotError({
              botId: blueprint.id,
              module: "personal_bot",
              errorCode: "401_UNAUTHORIZED",
              message: `${blueprint.botUsername} tokeni bekor qilingan yoki yaroqsiz`,
              severity: "high",
            });
            await notifyFounderCriticalAlert(
              "Shaxsiy bot tokeni xatosi",
              `${blueprint.botUsername} tokeni yaroqsiz holatga keldi va to‘xtatildi.`
            );
            stopPersonalBotWorker(blueprint.id);
            break;
          }
        } else {
          consecutive401 = 0;
        }
        // Exponential backoff up to 30s — NEVER permanently stop or spam system alerts on transient glitches
        const backoffMs = Math.min(30_000, 2000 * Math.pow(1.6, Math.min(consecutiveErrors - 1, 6)));
        if (consecutiveErrors === 1 || consecutiveErrors % 10 === 0) {
          logToFile(
            "WARN",
            `[PersonalBot:${blueprint.botUsername}] transient polling err (#${consecutiveErrors}), retrying in ${Math.round(backoffMs / 1000)}s: ${msg}`
          );
        }
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }
  };
  void loop();
}

export function stopPersonalBotWorker(botId: string): void {
  const existing = personalBotWorkers.get(botId);
  if (existing) {
    existing.abort.abort();
    personalBotWorkers.delete(botId);
  }
}

export async function sweepExpiredPersonalBots(): Promise<void> {
  const primaryToken = getBotToken();
  const expired = getExpiredActivePersonalBots();

  for (const bot of expired) {
    stopPersonalBotWorker(bot.id);
    updatePersonalBotRuntimeStatus(bot.id, "expired", "90 kunlik muddat tugadi");
    appendLog({
      actionType: "bot",
      actorName: "Tizim",
      actorRole: "system",
      summary: `Shaxsiy bot muddati tugadi va to‘xtatildi: ${bot.botUsername}`,
    });
    if (
      primaryToken &&
      bot.ownerUserId &&
      markNotificationOnce({
        userId: bot.ownerUserId,
        notifType: "bot_expired",
        title: "Bot muddati tugadi",
        message: bot.botUsername,
        refKey: `bot_exp:${bot.id}:${Math.floor(bot.expiresAt / 86400_000)}`,
      })
    ) {
      await callTelegramWithToken(primaryToken, "sendMessage", {
        chat_id: bot.ownerUserId,
        text: `⏰ Shaxsiy kino botingiz <b>${escapeHtml(bot.botUsername)}</b>ning 90 kunlik amal qilish muddati tugadi va bot to‘xtatildi. Uzaytirish uchun administrator bilan bog‘laning.`,
        parse_mode: "HTML",
      }).catch(() => undefined);
    }
  }

  // Personal bot 3-day & 1-day reminders
  const now = Date.now();
  if (primaryToken) {
    for (const bot of getPersonalBots().filter((b) => b.isActive && b.expiresAt > now)) {
      const daysLeft = Math.ceil((bot.expiresAt - now) / 86400_000);
      if (daysLeft === 3 || daysLeft === 1) {
        const sentBefore = !markNotificationOnce({
          userId: bot.ownerUserId,
          notifType: `bot_rem_${daysLeft}d`,
          title: "Bot muddati ogohlantirishi",
          message: bot.botUsername,
          refKey: `bot_rem:${bot.id}:${daysLeft}d:${Math.floor(bot.expiresAt / 86400_000)}`,
        });
        if (!sentBefore) {
          await callTelegramWithToken(primaryToken, "sendMessage", {
            chat_id: bot.ownerUserId,
            text: `⏳ Eslatma: shaxsiy botingiz <b>${escapeHtml(bot.botUsername)}</b> muddati tugashiga <b>${daysLeft} kun</b> qoldi.`,
            parse_mode: "HTML",
          }).catch(() => undefined);
        }
      }
    }
  }

  // Premium expiry & reminders (3-day, 1-day)
  const overdueUsers = expireOverduePremiums();
  if (primaryToken) {
    for (const uid of overdueUsers) {
      if (
        markNotificationOnce({
          userId: uid,
          notifType: "premium_expired",
          title: "Premium tugadi",
          message: "Obuna muddati tugadi",
          refKey: `prem_exp:${uid}:${new Date().toISOString().slice(0, 10)}`,
        })
      ) {
        await callTelegramWithToken(primaryToken, "sendMessage", {
          chat_id: uid,
          text: "⏰ Sizning CINEROVA 👑 Premium obunangiz muddati tugadi. Imkoniyatlarni davom ettirish uchun «👑 Premium» bo‘limidan obunani yangilang.",
        }).catch(() => undefined);
      }
    }

    for (const daysAhead of [3, 1] as const) {
      for (const item of getExpiringPremiumUsersForReminder(daysAhead)) {
        if (
          markNotificationOnce({
            userId: item.userId,
            notifType: `premium_rem_${daysAhead}d`,
            title: "Premium eslatma",
            message: `${daysAhead} kun qoldi`,
            refKey: `prem_rem:${item.userId}:${daysAhead}d:${Math.floor(item.expiresAt / 86400_000)}`,
          })
        ) {
          await callTelegramWithToken(primaryToken, "sendMessage", {
            chat_id: item.userId,
            text: `👑 Eslatma: CINEROVA Premium obunangiz tugashiga <b>${daysAhead} kun</b> qoldi.`,
            parse_mode: "HTML",
          }).catch(() => undefined);
        }
      }
    }

    // Daily automated Founder report after 18:00 UTC once per day
    const todayDate = new Date().toISOString().slice(0, 10);
    const utcHour = new Date().getUTCHours();
    if (utcHour >= 18) {
      const latest = getDailyReports(1).find((r) => r.reportDate === todayDate);
      if (!latest?.sentToFounder) {
        await sendDailyReportToFounder(todayDate);
      }
    }
  }
}

export async function getTelegramStatus(appUrl: string): Promise<TelegramBotStatus> {
  const users = getAllUsers();
  const vips = getVipUserIds();
  const staffIds = getTeamMembers().map((m) => m.telegramUserId);
  const token = getBotToken();
  const founderEnvId = getTrueFounderUserId();

  if (!token) {
    return {
      configured: false,
      founderEnvId,
      bot: null,
      webhookUrl: "",
      pendingUpdateCount: 0,
      pollingActive: false,
      trackedUsersCount: users.length,
      vipUsersCount: vips.length,
      adminTelegramUserIds: staffIds,
      personalBotsActive: personalBotWorkers.size,
      lastError: null,
      appUrl,
    };
  }

  try {
    const me = await callTelegram<{
      id: number;
      first_name: string;
      username: string;
    }>("getMe");
    cachedBotUsername = `@${me.username}`;
    const webhookInfo = await callTelegram<{
      url?: string;
      pending_update_count?: number;
      last_error_message?: string;
    }>("getWebhookInfo");

    lastBotError = webhookInfo.last_error_message || lastBotError;

    return {
      configured: true,
      founderEnvId,
      bot: {
        id: me.id,
        firstName: me.first_name,
        username: `@${me.username}`,
      },
      webhookUrl: webhookInfo.url || "",
      pendingUpdateCount: webhookInfo.pending_update_count || 0,
      pollingActive,
      trackedUsersCount: users.length,
      vipUsersCount: vips.length,
      adminTelegramUserIds: staffIds,
      personalBotsActive: personalBotWorkers.size,
      lastError: lastBotError,
      appUrl,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Telegram API xatosi";
    lastBotError = message;
    return {
      configured: true,
      founderEnvId,
      bot: null,
      webhookUrl: "",
      pendingUpdateCount: 0,
      pollingActive,
      trackedUsersCount: users.length,
      vipUsersCount: vips.length,
      adminTelegramUserIds: staffIds,
      personalBotsActive: personalBotWorkers.size,
      lastError: message,
      appUrl,
    };
  }
}

export async function setupTelegramWebhook(appUrl: string): Promise<string> {
  stopTelegramPolling(true);
  const cleaned = appUrl.replace(/\/+$/, "");
  if (!cleaned.startsWith("https://")) {
    throw new Error("Webhook uchun HTTPS manzil talab qilinadi.");
  }
  const targetUrl = `${cleaned}/api/telegram/webhook`;
  await callTelegram("setWebhook", {
    url: targetUrl,
    secret_token: getWebhookSecret(),
    allowed_updates: ["message", "callback_query", "inline_query", "channel_post", "my_chat_member", "chat_member", "chat_join_request"],
  });
  lastBotError = null;
  return targetUrl;
}

export async function removeTelegramWebhook(): Promise<void> {
  await callTelegram("deleteWebhook", { drop_pending_updates: false });
}

export async function startTelegramPolling(): Promise<void> {
  if (pollingActive) return;
  setPollingEnabled(true);

  await callTelegram("deleteWebhook", { drop_pending_updates: false });
  pollingActive = true;
  lastBotError = null;
  pollingAbortController = new AbortController();

  const loop = async () => {
    while (pollingActive && pollingAbortController) {
      try {
        const updates = await callTelegram<TelegramUpdate[]>(
          "getUpdates",
          {
            offset: pollingOffset,
            timeout: 15,
            allowed_updates: ["message", "callback_query", "inline_query", "channel_post", "my_chat_member", "chat_member", "chat_join_request"],
          },
          pollingAbortController.signal
        );
        for (const upd of updates) {
          pollingOffset = Math.max(pollingOffset, upd.update_id + 1);
          const chatKey =
            upd.message?.chat?.id ??
            upd.callback_query?.message?.chat?.id ??
            upd.callback_query?.from?.id ??
            upd.channel_post?.chat?.id ??
            upd.my_chat_member?.chat?.id ??
            upd.chat_join_request?.chat?.id ??
            0;
          enqueueTelegramUpdate(`primary:${chatKey}`, async () => {
            try {
              await handleTelegramUpdate(upd);
            } catch (updErr) {
              lastBotError =
                updErr instanceof Error
                  ? updErr.message
                  : "Xabarni qayta ishlashda xatolik";
              logToFile("ERROR", `Primary bot update error: ${lastBotError}`);
            }
          });
        }
      } catch (err) {
        if (!pollingActive) break;
        lastBotError =
          err instanceof Error ? err.message : "Polling xatosi yuz berdi";
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  };
  void loop();
}

export function stopTelegramPolling(persistDisable = true): void {
  pollingActive = false;
  if (pollingAbortController) {
    pollingAbortController.abort();
    pollingAbortController = null;
  }
  if (persistDisable) {
    setPollingEnabled(false);
  }
}

async function ensurePrimaryBotConnectedAndPolling(): Promise<void> {
  if (primaryBotBootInFlight) return;
  const token = getBotToken();
  if (!token) return;
  primaryBotBootInFlight = true;
  try {
    const [meRes, webhookRes] = await Promise.all([
      callTelegram<{ username: string }>("getMe"),
      callTelegram<{ url?: string }>("getWebhookInfo"),
    ]);
    cachedBotUsername = `@${meRes.username}`;
    if (!primaryBotMetadataSynced) {
      primaryBotMetadataSynced = true;
      // Sync clean Uzbek search metadata (helps Telegram index kino/serial/multfilm queries)
      void Promise.allSettled([
        callTelegram("setMyShortDescription", {
          short_description: "🔥 HD kinolar, YouTube, 30+ öyin, Xatçöp va AI! 70 döst qöşib 3 oylik bepul VIP oling — hoziroq kiring!",
        }),
        // Stylish SUPERBOT "Bu bot nimalar qila oladi?" description (<=512 UTF-16 chars, zero ** asterisks)
        callTelegram("setMyDescription", {
          description:
            "🌌 𝗦𝗨𝗣𝗘𝗥𝗕𝗢𝗧 — 𝗡𝗶𝗺𝗮 𝗾𝗶𝗹𝗮 𝗼𝗹𝗮𝗱𝗶?\n\nBu şunçaki bot emas — köp funksiyali raqamli platforma!\n\n🌐 𝗜𝗷𝘁𝗶𝗺𝗼𝗶𝘆 — tarmoqlar va muloqot\n🎬 𝗞𝗶𝗻𝗼 — film, serial va multfilm\n🎮 𝗢‘𝘆𝗶𝗻 — qiziqarli öyin va duel\n🚀 𝗣𝗹𝗮𝘁𝗳𝗼𝗿𝗺𝗮 — hamma vosita bir joyda\n🤖 𝗔𝗾𝗹𝗹𝗶 — zamonaviy AI imkoniyatlar\n👤 𝗦𝗵𝗮𝘅𝘀𝗶𝘆 — profil va sozlamalar\n⭐ 𝗠𝗮𝘅𝘀𝘂𝘀 — eksklyuziv xizmatlar\n\n✨ Va bu hali hammasi emas!\n🔥 𝗢‘𝘇𝗶𝗻𝗴𝗶𝘇 𝗸𝗶𝗿𝗶𝗯 𝘀𝗶𝗻𝗮𝗯 𝗸𝗼‘𝗿𝗶𝗻𝗴!",
        }),
        syncTelegramMenuCommands(token),
      ]);
    }
    if (!webhookRes.url && getPollingEnabled() && !pollingActive) {
      await startTelegramPolling();
      console.log("CINEROVA Telegram bot polling started automatically.");
    }
  } catch (err) {
    lastBotError =
      err instanceof Error ? err.message : "Botni ishga tushirishda xatolik";
    logToFile("ERROR", `Boot polling failed: ${lastBotError}`);
  } finally {
    primaryBotBootInFlight = false;
  }
}

export async function initTelegramBotOnBoot(): Promise<void> {
  registerAiBroadcastDispatcher(broadcastToTelegramUsers);

  // Start background expiry sweep & personal bots without blocking primary bot polling startup
  void sweepExpiredPersonalBots().catch(() => undefined);
  if (!expirySweepInterval) {
    expirySweepInterval = setInterval(() => {
      void sweepExpiredPersonalBots();
    }, 3600_000);
  }

  // Monthly Contest auto-draw check (15th of every month, main bot only)
  void runContestAutoDrawIfDue().catch(() => undefined);
  if (!contestSweepInterval) {
    contestSweepInterval = setInterval(() => {
      void runContestAutoDrawIfDue().catch(() => undefined);
    }, 1800_000);
  }

  // One-time live clean reset requested by Founder (movies=0, subscribers=0, cache cleared; full snapshot preserved for Founder restore!)
  const isTestEnv = process.env.NODE_ENV === "test" || Boolean(process.env.NODE_TEST_CONTEXT);
  if (!isTestEnv) {
    try {
      const db = getDb();
      const alreadyReset = db
        .prepare("SELECT value_json FROM settings WHERE key = ?")
        .get("migration_fresh_zero_reset_v1") as { value_json?: string } | undefined;
      if (!alreadyReset) {
        const founderId = getAuthorizedFounderIds()[0] || 8744954482;
        const { batch, archive } = moveGlobalMoviesAndHistoryToTrash(founderId);
        clearAllRuntimeCaches();
        db.prepare(
          "INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)"
        ).run("migration_fresh_zero_reset_v1", "true");
        void syncSnapshotToCloud({ force: true, allowEmptyOverwrite: true }).catch(() => undefined);
        const bootToken = getBotToken();
        if (bootToken && (batch.moviesCount > 0 || batch.historyCount > 0)) {
          const snap = getRecoveryArchiveSnapshot(archive.id);
          if (snap) {
            setTimeout(() => {
              void sendTrashArchiveDocumentToFounder(
                bootToken,
                founderId,
                archive.id,
                snap,
                `🧹 Bot 0 ga tozalandi (${batch.moviesCount} kino, ${batch.episodesCount} qism zaxirada saqlandi).`
              );
            }, 6000);
          }
        }
      }
    } catch {
      // Never block bot boot
    }
  }

  // Non-blocking catalog cleanup & AI Uzbek title normalization on boot when movies exist
  setTimeout(() => {
    if (getMovies(true).length > 0) {
      void runFullCatalogAiCleanup().catch(() => undefined);
    }
  }, 8000);

  for (const { blueprint, token } of getAllRunnablePersonalBots()) {
    void startPersonalBotWorker(blueprint, token);
  }

  // Keep-alive watchdog: restart any active non-expired personal bot missing a worker
  if (!personalBotWatchdogInterval) {
    personalBotWatchdogInterval = setInterval(() => {
      for (const { blueprint, token } of getAllRunnablePersonalBots()) {
        if (!personalBotWorkers.has(blueprint.id) && blueprint.statusState !== "invalid_token") {
          void startPersonalBotWorker(blueprint, token).catch(() => undefined);
        }
      }
    }, 60_000);
  }

  // Keep-alive watchdog for primary bot so transient boot/network "fetch failed" never leaves it offline
  if (!primaryBotWatchdogInterval) {
    primaryBotWatchdogInterval = setInterval(() => {
      if (!pollingActive && getPollingEnabled() && getBotToken()) {
        void ensurePrimaryBotConnectedAndPolling();
      }
    }, 25_000);
    primaryBotWatchdogInterval.unref?.();
  }

  // Seasonal & holiday auto-greeting (fires once per holiday per year on peak day)
  if (!holidayGreetingInterval) {
    holidayGreetingInterval = setInterval(() => {
      void sendHolidayGreetingIfDue().catch(() => undefined);
    }, 6 * 3600_000);
    holidayGreetingInterval.unref?.();
  }

  // 3-day trash bin watcher (10-min pre-purge Founder archive & permanent purge)
  if (!trashArchiveInterval) {
    trashArchiveInterval = setInterval(() => {
      const tk = getBotToken();
      if (!tk) return;
      void processDueTrashBatches({
        sendPrePurgeWarningToFounder: async ({ founderId, batch, archive, snapshot, reportText }) => {
          await sendTrashArchiveDocumentToFounder(
            tk,
            founderId,
            archive.id,
            snapshot,
            `⏰ DIQQAT! 10 daqiqadan söng botdagi ${batch.moviesCount} ta kino butunlay öçiriladi!`,
            batch.id
          );
          await callTelegramWithToken(tk, "sendMessage", {
            chat_id: founderId,
            parse_mode: "HTML",
            text: `<b>⚠️ Avto-öçişga 10 daqiqa qoldi!</b>\n\n<pre>${escapeHtml(reportText.slice(0, 3200))}</pre>`,
            reply_markup: {
              inline_keyboard: [
                [{ text: "♻️ Hoziroq qaytariş", callback_data: `fnd:restore_do:${batch.id}`, style: "primary" }],
                [{ text: "🗂 Founder tiklaş menyusi", callback_data: "fnd:restore_list" }],
              ],
            },
          }).catch(() => undefined);
        },
        sendPurgedNoticeToFounder: async ({ founderId, batch, archiveId }) => {
          scheduleCloudSync();
          await callTelegramWithToken(tk, "sendMessage", {
            chat_id: founderId,
            parse_mode: "HTML",
            text: [
              `🗑 <b>3 kunlik muddat tugadi — aktiv katalog tozalandi.</b>`,
              `Öçirilgan: ${batch.moviesCount} kino, ${batch.episodesCount} qism, ${batch.historyCount} tarix.`,
              `🔐 Doimiy Founder zaxira ID: <code>${archiveId}</code>`,
            ].join("\n"),
            reply_markup: {
              inline_keyboard: [
                [{ text: "♻️ Hoziroq qayta tiklaş", callback_data: `fnd:restore_do:${archiveId}`, style: "primary" }],
              ],
            },
          }).catch(() => undefined);
        },
      }).catch(() => undefined);
      processAutoWatchConfirmations();
      try {
        const biAward = checkAndAwardBiMonthlyPassportRewards();
        if (!biAward.alreadyAwarded && biAward.awarded.length > 0) {
          for (const w of biAward.awarded) {
            const medal = w.rank === 1 ? "🥇" : w.rank === 2 ? "🥈" : "🥉";
            void callTelegramWithToken(tk, "sendMessage", {
              chat_id: w.userId,
              parse_mode: "HTML",
              text: [
                `${medal} <b>Tabriklaymiz, ${escapeHtml(w.displayName)}!</b>`,
                "",
                `Siz <b>${biAward.labelUz}</b> 2 oylik <b>Kino-Pasport</b> reytingida <b>#${w.rank}-örinni</b> egalladingiz (${w.watchedCount} ta film)!`,
                `🎁 Sizga avtomatik <b>${w.days} kunlik Premium</b> sovğa qilindi!`,
              ].join("\n"),
            }).catch(() => undefined);
          }
        }
      } catch {
        // safe fallback
      }
    }, 60_000);
    trashArchiveInterval.unref?.();
  }

  // 5-minute Anonymous Blind Chat timer sweep (1-minute warning & expiry decision prompt)
  if (!isTestEnv && !blindChatSweepInterval) {
    blindChatSweepInterval = setInterval(() => {
      const tk = getBotToken();
      if (!tk) return;
      try {
        const { oneMinWarnings, expiredSessions } = sweepExpiredBlindChatSessions();
        for (const s of oneMinWarnings) {
          for (const uid of [s.userA, s.userB]) {
            void callTelegramWithToken(tk, "sendMessage", {
              chat_id: uid,
              text: "⏳ <b>1 daqiqa qoldi!</b> Suhbat yoqsa, yakunida «👍 Yoqdi» tugmasini bosing.",
              parse_mode: "HTML",
            }).catch(() => undefined);
          }
        }
        for (const s of expiredSessions) {
          void sendBlindChatDecisionPrompt(tk, s);
        }

        // 35-minute automatic AI review for unresolved blind-chat appeals
        const dueAppeals = listDueAiAppealReports();
        for (const rep of dueAppeals) {
          if (aiBlindChatReviewInFlight.has(rep.id)) continue;
          aiBlindChatReviewInFlight.add(rep.id);
          void (async () => {
            try {
              const msgs = getBlindChatMessages(rep.sessionId, 200);
              const aiRes = await reviewBlindChatAppealWithAi({
                report: rep,
                messages: msgs,
              });
              const resolved = resolveBlindChatReport({
                reportId: rep.id,
                verdict: aiRes.verdict,
                reviewerLabel: aiRes.usedGemini ? "AI (Gemini · 35 daq.)" : "AI Tizimi (35 daq.)",
                noteUz: aiRes.reasonUz,
                isAi: true,
              });
              if (!resolved.ok || !resolved.report) return;
              if (aiRes.verdict === "reverse") {
                await callTelegramWithToken(tk, "sendMessage", {
                  chat_id: rep.accusedId,
                  text: [
                    "🤖 <b>AI 35 daqiqalik xulosa — Arizangiz qanoatlantirildi!</b>",
                    "",
                    escapeHtml(aiRes.reasonUz),
                    "✅ Jarimangiz olib taşlandi va asossiz şikoyat qilgan tomonga ötkazildi.",
                  ].join("\n"),
                  parse_mode: "HTML",
                }).catch(() => undefined);
                await callTelegramWithToken(tk, "sendMessage", {
                  chat_id: rep.reporterId,
                  text: [
                    "🤖 <b>AI 35 daqiqalik xulosa — Asossiz şikoyat jarimasi!</b>",
                    "",
                    escapeHtml(aiRes.reasonUz),
                    "🚫 Asossiz şikoyat yuborganingiz sababli 5 daqiqalik suhbat sizga <b>24 soatga</b> bloklandi.",
                  ].join("\n"),
                  parse_mode: "HTML",
                }).catch(() => undefined);
              } else {
                await callTelegramWithToken(tk, "sendMessage", {
                  chat_id: rep.accusedId,
                  text: [
                    "🤖 <b>AI 35 daqiqalik xulosa — Jarima öz kuçida qoldi</b>",
                    "",
                    escapeHtml(aiRes.reasonUz),
                  ].join("\n"),
                  parse_mode: "HTML",
                }).catch(() => undefined);
                await callTelegramWithToken(tk, "sendMessage", {
                  chat_id: rep.reporterId,
                  text: [
                    "🤖 <b>AI 35 daqiqalik xulosa — Şikoyatingiz asosli deb topildi</b>",
                    "",
                    escapeHtml(aiRes.reasonUz),
                  ].join("\n"),
                  parse_mode: "HTML",
                }).catch(() => undefined);
              }
              await notifyStaffBlindChatCase(
                tk,
                resolved.report,
                `🤖 <b>AI AVTO-XULOSA (35 daq.) — ${aiRes.verdict === "reverse" ? "Asossiz (qaytarildi)" : "Asosli (tasdiqlandi)"}</b>`,
                false
              );
            } finally {
              aiBlindChatReviewInFlight.delete(rep.id);
            }
          })();
        }
      } catch {
        // safe fallback
      }
    }, 15_000);
    blindChatSweepInterval.unref?.();
  }

  await ensurePrimaryBotConnectedAndPolling();
  setTimeout(() => {
    void sendHolidayGreetingIfDue().catch(() => undefined);
  }, 15_000);
}

let holidayGreetingInterval: ReturnType<typeof setInterval> | null = null;
let trashArchiveInterval: ReturnType<typeof setInterval> | null = null;

async function sendTrashArchiveDocumentToFounder(
  token: string,
  chatId: number,
  archiveId: string,
  snapshot: unknown,
  caption: string,
  restoreBatchId?: string
): Promise<void> {
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", caption.slice(0, 950));
  if (restoreBatchId) {
    form.append(
      "reply_markup",
      JSON.stringify({
        inline_keyboard: [[{ text: "♻️ Hoziroq qaytariş", callback_data: `fnd:restore_do:${restoreBatchId}` }]],
      })
    );
  }
  const dateTag = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(snapshot)], { type: "application/json" });
  form.append("document", blob, `cinerova-archive-${archiveId}-${dateTag}.json`);
  await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
    method: "POST",
    body: form,
  }).catch(() => undefined);
}

const GROUP_BOT_COMMANDS: Array<{ command: string; description: string }> = [
  { command: "menu", description: "Guruh menyusi va botdan foydalaniş" },
  { command: "oyin", description: "30 ta guruh öyinlari katalogi" },
  { command: "viktorina", description: "Kino Viktorinasini boşlaş" },
  { command: "xo", description: "2 kişilik X va O öyini" },
  { command: "qollanma", description: "Guruhni sozlaş qöllanmasi" },
  { command: "zayafka", description: "Zayafka qöllanmasi" },
];

function clearAllRuntimeCaches(): void {
  activeCatalogWindowMsgIds.clear();
  activeMovieCardMsgIds.clear();
  activeMovieVideoMsgIds.clear();
  userNavStacks.clear();
  userDialogModes.clear();
  groupAdminCache.clear();
}

async function sendGroupMainMenuCard(
  token: string,
  chatId: number | string,
  groupTitle = "Guruh"
): Promise<void> {
  const botHandle = getPrimaryBotUsernameClean();
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: [
      `🎬 <b>${escapeHtml(groupTitle)} — Guruh Menyusi</b>`,
      "",
      "Botdan şu guruhda qanday foydalaniş mumkin:",
      "• <b>/menu</b> — şu menyuni qayta oçiş",
      "• <b>/oyin</b> — öyinlar markazi",
      "• <b>/viktorina</b> — jonli Kino Viktorinasi",
      "• <b>/xo</b> — 2 kişilik X va O öyini",
      "• <b>/qollanma</b> — majburiy obuna, reklama va 18+ qoidalari",
      "• <b>/zayafka</b> — Zayafka (qo‘şiliş so‘rovlari) qöllanmasi",
      "",
      "<i>Kinolar va şaxsiy kabinet uçun pastdagi «🎬 Kinolar botiga ötiş» tugmasini bosing.</i>",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "🎮 30 ta öyin katalogi (Solo / Bot / 2–4 kişi)", callback_data: "gc:f:all:0", style: "primary" }],
        [
          { text: "🧠 Viktorina", callback_data: "gq:new" },
          { text: "❌⭕️ X va O", callback_data: "gx:new" },
        ],
        [
          { text: "🎲 Omad zari", callback_data: "gg:dice" },
          { text: "♟ Şaxmat / Şaşka", url: `https://t.me/${botHandle}?start=arena` },
        ],
        [
          { text: "📖 Guruh qöllanmasi", callback_data: "grp:guide" },
          { text: "📨 Zayafka qöllanmasi", callback_data: "grp:jr_guide" },
        ],
        [{ text: "🎬 Kinolar botiga ötiş", url: `https://t.me/${botHandle}` }],
      ],
    },
  }).catch(() => undefined);
}

async function sendFounderTrashOrRestoreMenu(
  token: string,
  chatId: number,
  mode: "hub" | "restore"
): Promise<void> {
  const active = getActiveGlobalTrashBatch();
  const batches = listGlobalTrashBatches(5);
  const archives = listFounderRecoveryArchives(8);
  const allMoviesCount = getMovies(false).length;
  const histCount = Number(
    (getDb().prepare("SELECT COUNT(*) AS c FROM history").get() as { c?: number } | undefined)?.c || 0
  );
  const usersCount = Number(
    (getDb().prepare("SELECT COUNT(*) AS c FROM users").get() as { c?: number } | undefined)?.c || 0
  );

  if (mode === "restore") {
    const lines = [
      "♻️ <b>Founder Tiklaş Markazi (Faqat sizga körinadi)</b>",
      "",
      "Quyidan istalgan zaxirani tanlab 1 tugma bilan tiklang yoki <code>cinerova-archive-*.json</code> faylni izohiga <code>/restore</code> yozib şu yerga yuboring:",
    ];
    const kb: Array<Array<Record<string, string>>> = [];
    for (const b of batches.slice(0, 3)) {
      const tag = b.status === "trashed" ? `⏳ ${formatRemainingTrashTimeUz(b.purgeAt)}` : b.status === "restored" ? "✅ tiklangan" : "🗑 öçirilgan";
      kb.push([
        {
          text: `♻️ Savat (${b.moviesCount} kino · ${tag})`,
          callback_data: `fnd:restore_do:${b.id}`,
        },
        { text: "📄 Fayl", callback_data: `fnd:trash_export:${b.id}` },
      ]);
    }
    for (const a of archives.slice(0, 5)) {
      const dt = new Date(a.createdAt).toLocaleDateString("uz-UZ");
      kb.push([
        {
          text: `🔐 ${a.moviesCount} kino (${dt})`,
          callback_data: `fnd:restore_do:${a.id}`,
        },
        { text: "📄 Fayl", callback_data: `fnd:trash_export:${a.id}` },
      ]);
    }
    kb.push([{ text: "⬅️ Orqaga", callback_data: "fnd:trash_hub" }]);
    await callTelegramWithToken(token, "sendMessage", {
      chat_id: chatId,
      text: lines.join("\n"),
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: kb },
    });
    return;
  }

  const lines = [
    "🧹 <b>Botni 0 ga tozalaş va 3 kunlik savat (Founder)</b>",
    "",
    `• Aktiv kinolar: <b>${allMoviesCount} ta</b>`,
    `• Aktiv obunaçilar: <b>${usersCount} ta</b>`,
    `• Aktiv köriş tarixi: <b>${histCount} ta</b>`,
  ];
  const kb: Array<Array<Record<string, string>>> = [];
  if (active) {
    lines.push(
      "",
      `⏳ <b>Faol 3 kunlik savat mavjud!</b>`,
      `• Savatda: <b>${active.moviesCount} kino</b> · <b>${active.episodesCount} qism</b> · <b>${active.historyCount} tarix</b>`,
      `• Avto-öçişga qoldi: <b>${formatRemainingTrashTimeUz(active.purgeAt)}</b>`,
      "<i>Öçişdan 10 daqiqa oldin töliq JSON fayl va hisobot Founderga yuboriladi.</i>"
    );
    kb.push([{ text: "♻️ Eski holatga qaytariş", callback_data: `fnd:restore_do:${active.id}`, style: "primary" }]);
    kb.push([{ text: "🧹 Yana 0 ga tozalaş (yangi ma’lumotlar)", callback_data: "fnd:trash_confirm", style: "danger" }]);
    kb.push([{ text: "📄 Hozir zaxira faylini oliş", callback_data: `fnd:trash_export:${active.id}` }]);
  } else {
    lines.push(
      "",
      "Bir tugma bilan botdagi <b>barcha kinolar, qismlar, tarix, obunaçilar va keşni 0 ga</b> tuşirib, 3 kunlik savat + doimiy Founder arxivida saqlashingiz mumkin."
    );
    kb.push([{ text: "🧹 Botni 0 ga tozalaş", callback_data: "fnd:trash_confirm", style: "danger" }]);
  }
  kb.push([
    { text: "💾 Hozir zaxira saqlaş", callback_data: "fnd:trash_snapshot_now" },
    { text: "♻️ Tiklaş ro‘yxati", callback_data: "fnd:restore_list" },
  ]);
  kb.push([{ text: "⬅️ Boşqaruv paneli", callback_data: "adm:home" }]);
  await callTelegramWithToken(token, "sendMessage", {
    chat_id: chatId,
    text: lines.join("\n"),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: kb },
  });
}

export async function sendHolidayGreetingIfDue(): Promise<{ sent: boolean; holidayId?: string }> {
  const atmosphere = resolveDailyAtmosphere();
  if (!atmosphere.holiday || !atmosphere.holiday.isPeakDay) {
    return { sent: false };
  }
  if (!getBotToken() || !pollingActive) {
    return { sent: false };
  }
  const guardKey = `holiday_greeting_sent_${atmosphere.year}_${atmosphere.holiday.id}`;
  const db = (await import("./database.ts")).getDb();
  const existing = db.prepare("SELECT value_json FROM settings WHERE key = ?").get(guardKey) as
    | { value_json: string }
    | undefined;
  if (existing) {
    return { sent: false, holidayId: atmosphere.holiday.id };
  }
  const subscribers = getAllUsers().filter((u) => !u.isBlocked);
  if (subscribers.length === 0) {
    return { sent: false, holidayId: atmosphere.holiday.id };
  }
  db.prepare("INSERT OR REPLACE INTO settings (key, value_json) VALUES (?, ?)").run(
    guardKey,
    JSON.stringify({ sentAt: Date.now(), dateKey: atmosphere.dateKey, recipients: subscribers.length })
  );
  await broadcastToTelegramUsers({
    title: atmosphere.holiday.broadcastTitleUz,
    message: atmosphere.holiday.broadcastBodyUz,
    audience: "all",
    scope: "main_bot",
  });
  logToFile("INFO", `Holiday greeting broadcasted: ${atmosphere.holiday.id} (${atmosphere.dateKey})`);
  return { sent: true, holidayId: atmosphere.holiday.id };
}

export async function broadcastToTelegramUsers(params: {
  title: string;
  message: string;
  messageType?: BroadcastMessageType;
  mediaUrl?: string;
  telegramFileId?: string;
  buttonText?: string;
  buttonUrl?: string;
  movieCode?: string;
  audience?: "all" | "free" | "vip";
  scope?: BroadcastScope;
  targetChannelId?: string;
  primaryBotId?: string;
}): Promise<{ delivered: number; failed: number; blocked: number; channelsDelivered?: number; botsDelivered?: number }> {
  const mainToken = getBotToken();
  const originPersonalBot =
    params.primaryBotId && params.primaryBotId !== "bot-cinerova"
      ? getAllRunnablePersonalBots().find((x) => x.blueprint.id === params.primaryBotId)
      : undefined;
  const originToken = originPersonalBot?.token || mainToken;
  if (!originToken) return { delivered: 0, failed: 0, blocked: 0, channelsDelivered: 0, botsDelivered: 0 };

  const audience = params.audience || "all";
  const scope: BroadcastScope = originPersonalBot
    ? "main_bot"
    : params.scope === "channels" || params.scope === "bots" || params.scope === "all_platform"
      ? params.scope
      : "main_bot";
  const vipSet = new Set(getVipUserIds());
  const cleanCode = params.movieCode?.replace(/^#/, "").trim();

  const rows: Array<Array<Record<string, string>>> = [];
  if (cleanCode) {
    rows.push([
      {
        text: params.buttonText?.trim() || `🎬 ${cleanCode} filmni oçiş`,
        callback_data: `movie:${cleanCode}`,
      },
    ]);
  }
  const safeBtnUrl = sanitizeHttpUrl(params.buttonUrl);
  if (params.buttonText && safeBtnUrl) {
    rows.push([{ text: params.buttonText, url: safeBtnUrl }]);
  }
  const replyMarkup = rows.length > 0 ? { inline_keyboard: rows } : undefined;
  const formattedText = `📢 <b>${escapeHtml(params.title)}</b>\n\n${escapeHtml(params.message)}`;
  const safeMediaUrl = sanitizeHttpUrl(params.mediaUrl);

  const sendViaToken = async (
    botTok: string,
    targetChatId: number | string,
    allowFileId: boolean,
    fallbackImage?: { base64: string; mimeType: string } | null
  ): Promise<void> => {
    const mediaParam = allowFileId && params.telegramFileId ? params.telegramFileId : safeMediaUrl;
    if (params.messageType === "photo" && (mediaParam || fallbackImage)) {
      if (mediaParam) {
        try {
          await callTelegramWithToken(botTok, "sendPhoto", {
            chat_id: targetChatId,
            photo: mediaParam,
            caption: formattedText,
            parse_mode: "HTML",
            reply_markup: replyMarkup,
          });
          return;
        } catch (err) {
          if (!fallbackImage) throw err;
        }
      }
      if (fallbackImage && typeof targetChatId === "number") {
        const sent = await sendBufferPhoto(
          botTok,
          targetChatId,
          fallbackImage.base64,
          fallbackImage.mimeType,
          formattedText,
          replyMarkup
        );
        if (sent) return;
      }
      await callTelegramWithToken(botTok, "sendMessage", {
        chat_id: targetChatId,
        text: formattedText,
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      return;
    }
    if (params.messageType === "video" && mediaParam) {
      try {
        await callTelegramWithToken(botTok, "sendVideo", {
          chat_id: targetChatId,
          video: mediaParam,
          caption: formattedText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        });
        return;
      } catch (err) {
        if (allowFileId) throw err;
        await callTelegramWithToken(botTok, "sendMessage", {
          chat_id: targetChatId,
          text: formattedText,
          parse_mode: "HTML",
          reply_markup: replyMarkup,
        });
        return;
      }
    }
    await callTelegramWithToken(botTok, "sendMessage", {
      chat_id: targetChatId,
      text: formattedText,
      parse_mode: "HTML",
      reply_markup: replyMarkup,
    });
  };

  let delivered = 0;
  let failed = 0;
  let blocked = 0;
  let channelsDelivered = 0;
  let botsDelivered = 0;

  if (originPersonalBot) {
    const subIds = getBotSubscriberUserIds(originPersonalBot.blueprint.id);
    const seenIds = new Set<number>();
    for (const uid of subIds) {
      if (seenIds.has(uid)) continue;
      seenIds.add(uid);
      const u = getUserById(uid);
      if (u?.isBlocked) continue;
      if (audience === "vip" && !vipSet.has(uid)) continue;
      if (audience === "free" && vipSet.has(uid)) continue;
      try {
        await sendViaToken(originPersonalBot.token, uid, true, null);
        delivered += 1;
      } catch (err) {
        const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
        if (msg.includes("403") || msg.includes("blocked") || msg.includes("deactivated")) {
          blocked += 1;
        } else {
          failed += 1;
        }
      }
      await new Promise((r) => setTimeout(r, 35));
    }
  } else {
    // 1. Main bot users + admins (for "main_bot" or "all_platform")
    if (scope === "main_bot" || scope === "all_platform") {
      const seenIds = new Set<number>();
      const users = getAllUsers();
      const targets: number[] = [];
      for (const u of users) {
        if (seenIds.has(u.id)) continue;
        seenIds.add(u.id);
        if (u.isBlocked) continue;
        if (audience === "vip" && !vipSet.has(u.id)) continue;
        if (audience === "free" && vipSet.has(u.id)) continue;
        targets.push(u.id);
      }
      // On full platform broadcast, guarantee every team admin/owner is included too
      if (scope === "all_platform") {
        for (const tm of getTeamMembers()) {
          if (tm.telegramUserId > 0 && !seenIds.has(tm.telegramUserId)) {
            seenIds.add(tm.telegramUserId);
            targets.push(tm.telegramUserId);
          }
        }
      }
      for (const uid of targets) {
        try {
          await sendViaToken(originToken, uid, true, null);
          delivered += 1;
        } catch (err) {
          const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
          if (msg.includes("403") || msg.includes("blocked") || msg.includes("deactivated")) {
            toggleUserBlock(uid, true);
            blocked += 1;
          } else {
            failed += 1;
          }
        }
        await new Promise((r) => setTimeout(r, 35));
      }
    }

    // 2. Personal bots (owners + subscribers) for "bots" or "all_platform"
    if (scope === "bots" || scope === "all_platform") {
      const childBots = getAllRunnablePersonalBots();
      const childImageFallback =
        params.messageType === "photo" && params.telegramFileId && childBots.length > 0
          ? await downloadTelegramFileAsBase64(originToken, params.telegramFileId).catch(() => null)
          : null;
      for (const { blueprint: childBot, token: childToken } of childBots) {
        const recipients = new Set<number>(getBotSubscriberUserIds(childBot.id));
        if (childBot.ownerUserId && childBot.ownerUserId > 0) {
          recipients.add(childBot.ownerUserId);
        }
        for (const uid of recipients) {
          const u = getUserById(uid);
          if (u?.isBlocked) continue;
          if (scope !== "bots" && audience === "vip" && !vipSet.has(uid)) continue;
          if (scope !== "bots" && audience === "free" && vipSet.has(uid)) continue;
          try {
            await sendViaToken(childToken, uid, false, childImageFallback);
            delivered += 1;
            botsDelivered += 1;
          } catch (err) {
            const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
            if (msg.includes("403") || msg.includes("blocked") || msg.includes("deactivated")) {
              blocked += 1;
            } else {
              failed += 1;
            }
          }
          await new Promise((r) => setTimeout(r, 35));
        }
      }
    }

    // 3. Bot admin channels for "channels" or "all_platform"
    if (scope === "channels" || scope === "all_platform") {
      const adminChs = listBotAdminChannels();
      const targetFilter = params.targetChannelId?.trim();
      const channelTargets = targetFilter
        ? adminChs.filter(
            (c) =>
              c.key === targetFilter ||
              c.id === targetFilter ||
              c.chatId === targetFilter ||
              c.username.toLowerCase() === targetFilter.toLowerCase()
          )
        : adminChs;
      const seenCh = new Set<string>();
      for (const ch of channelTargets) {
        const dest = (ch.chatId || ch.username || "").trim();
        if (!dest || dest.startsWith("@channel_")) continue;
        if (seenCh.has(dest.toLowerCase())) continue;
        seenCh.add(dest.toLowerCase());
        try {
          await sendViaToken(originToken, dest, true, null);
          delivered += 1;
          channelsDelivered += 1;
        } catch {
          failed += 1;
        }
        await new Promise((r) => setTimeout(r, 40));
      }
    }
  }

  const scopeLabel =
    scope === "all_platform"
      ? "Butun platforma"
      : scope === "channels"
        ? "Kanallar"
        : scope === "bots"
          ? "Botlar"
          : "Foydalanuvçilar";

  appendLog({
    actionType: "broadcast",
    actorName: "Admin",
    actorRole: "admin",
    summary: `Ommaviy xabar «${params.title}» (${scopeLabel}, ${audience}) — yetkazildi: ${delivered}, kanallar: ${channelsDelivered}, botlar: ${botsDelivered}, blok: ${blocked}, xato: ${failed}`,
  });
  return { delivered, failed, blocked, channelsDelivered, botsDelivered };
}
