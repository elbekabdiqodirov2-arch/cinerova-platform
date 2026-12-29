import assert from "node:assert/strict";
import {
  ALL_ATMOSPHERE_SCENES,
  resolveDailyAtmosphere,
} from "../src/utils/atmosphere.ts";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import {
  addGroupForceTarget,
  countAllPendingJoinRequests,
  cycleJoinRequestChatMode,
  getGroupControlSettings,
  getGroupInviteCount,
  listGroupForceTargets,
  listPendingJoinRequests,
  markJoinRequestDecided,
  recordGroupInvite,
  removeGroupForceTargetByRef,
  resetGroupControlSchemaForTest,
  updateGroupControlSettings,
  upsertJoinRequestChat,
  upsertPendingJoinRequest,
} from "../server/groupControl.ts";
import {
  addAuthorizedFounderId,
  addCampaign,
  addCategory,
  addMovieRequest,
  addOrUpdateBotTeamMember,
  addOrUpdateTeamMember,
  addSeriesEpisode,
  analyzeSeriesGaps,
  appendAiSessionTurn,
  applyQuickCardUpdateToSettings,
  attachMessageIdToLastAssistantTurn,
  batchAddEpisodes,
  BOT_EXTENSION_PLANS,
  BOT_REFERRAL_TIERS,
  buildAndSaveDailyReport,
  bulkImportMovies,
  computePlatformStats,
  consumeHiddenSearchUse,
  consumeHiddenSectionUse,
  createPayment,
  createPersonalBotRecord,
  deleteMovieById,
  deletePersonalBotRecord,
  deleteSponsorChannel,
  deleteVipPlan,
  extractFranchiseBaseAndPart,
  findContentByFileUniqueId,
  findPersonalBotForError,
  findSupportRouteByMessage,
  findUserByIdOrUsername,
  generateNextUniqueMovieCode,
  getActivePremiumForUser,
  getAiKillSwitch,
  getAiSessionMessages,
  getAiSessionTurnByMessageId,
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
  getCategories,
  getChannels,
  getImportChannels,
  getChildCategories,
  getConfigSnapshots,
  getCreatedUserBots,
  getCustomButtons,
  getDb,
  getEnrichedWatchHistory,
  getEpisodeByCode,
  getEpisodes,
  getExpiredActivePersonalBots,
  getFounderDirectives,
  getHiddenCategories,
  getHiddenMovieByCode,
  getHiddenSectionMovies,
  getHiddenSectionUsage,
  getManagedActiveVipSubscribers,
  getModerationQueue,
  getMonthlyPopularMovies,
  getMovieByCode,
  getMovieRequestById,
  getMovies,
  getPaginatedEpisodes,
  getPayments,
  getPersonalBots,
  getPublicAdminSupportHandle,
  getRecentMoviesLastDays,
  getSupportRouteByToken,
  getVisibleTopLevelCategories,
  getTeamMemberByTelegramId,
  getTeamMembers,
  getTrueFounderUserId,
  getUserById,
  getUserReferralBalance,
  getUserSubscriptionTier,
  getVipPlans,
  getVisibleTeamMembers,
  getWatchHistory,
  grantPremium,
  hasBotStaffPermission,
  hasStaffPermission,
  isAuthorizedFounderId,
  incrementMovieView,
  isFounderElevationActive,
  isLockedByFounder,
  isSozlashSessionActive,
  isTrueFounder,
  normalizeTitleKey,
  normalizeTwoCardBankMethods,
  parseEpisodeHint,
  parseStructuredMovieCaption,
  recordBotError,
  recordFounderDirective,
  recordWatchHistory,
  redactSecrets,
  redeemReferralsForBotExtension,
  removeAuthorizedFounderId,
  removeBotTeamMemberById,
  reorganizeAndCleanCatalog,
  removeFounderDirective,
  removeTeamMemberById,
  renameCategory,
  renameMovieOrEpisode,
  setCategoryHidden,
  renumberEpisode,
  replaceAdminMember,
  replaceEpisodeVideo,
  resetDbInstanceForTest,
  resolveBotErrorsByBotId,
  resolveModerationItem,
  resolveSmartCategoryId,
  revokePremium,
  rewriteBotMentionsAndLinks,
  rollbackConfigSnapshot,
  saveConfigSnapshot,
  saveSupportRoute,
  searchCatalogMovies,
  setAiKillSwitch,
  setFounderElevation,
  setFounderStealthRole,
  setMovieCategoryDirect,
  setMovieSerialPromptDecision,
  smartUpsertMovieOrPart,
  finishContestAndAwardWinner,
  getActiveContest,
  getContestParticipants,
  getUserContestCount,
  promotePendingContestReferrals,
  recordContestReferral,
  recordPendingContestReferral,
  setImportChannelApproval,
  startMonthlyContest,
  stopMonthlyContest,
  isBareNumericOrTrivialTitle,
  stripEpisodeNumberPrefix,
  stripMovieTitleNoise,
  suggestNormalizedMovieTitle,
  toggleFavorite,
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
  upsertMovie,
  upsertPendingImportChannel,
  upsertSponsorChannel,
  upsertUser,
  getCampaigns,
  getHiddenSearchUsage,
  HIDDEN_DAILY_SEARCH_LIMITS,
  HIDDEN_SESSION_TIMEOUT_MS,
  isContestEnrolled,
  enrollUserInContest,
  listBotAdminChannels,
  setMoviePosterFileId,
  upsertVipPlan,
  upsertGroupGate,
  getGroupGate,
  listGroupGates,
  toggleGroupGate,
  deleteGroupGate,
  markGroupMemberVerified,
  isGroupMemberVerified,
  hasUserStartedBot,
  replaceMovieVideo,
  getMoviesForBot,
  syncPersonalBotMovieToMain,
  revokeUserBotMembership,
  getBackupExportConfig,
  normalizeTelegramChannelRef,
  setBackupExportConfig,
  isItemExportedToBackup,
  markItemExportedToBackup,
  clearBackupExportHistory,
} from "../server/database.ts";
import { PUBLIC_BOT_COMMANDS } from "../src/data/commandsRegistry.ts";
import { readKinoStore, sanitizeStoreForViewer } from "../server/store.ts";
import {
  buildLiveTashkentClockContext,
  classifyAndNormalizeUploadedMedia,
  detectImageGenerationIntent,
  generateAiImage,
  getLiveTashkentClock,
  runUnifiedAiTurn,
} from "../server/ai.ts";
import {
  applyCheckersMove,
  createInitialCheckersState,
  getLegalCheckersMoves,
} from "../server/checkers.ts";
import {
  CHAT_RETENTION_MS,
  MOVIE_UPLOAD_MAX_BYTES,
  buildDmRoomId,
  cleanupExpiredArenaChat,
  insertArenaChatMessage,
  listArenaChatMessages,
  userCanAccessArenaRoom,
} from "../server/arenaDb.ts";
import {
  applyArenaGameMove,
  createArenaGameRoom,
  joinArenaGameRoom,
} from "../server/arenaWs.ts";
import {
  applyDailyButtonStyles,
  buildAdminCategoryPickerMarkup,
  buildAdminContactButton,
  buildAdminContestKeyboard,
  buildAdminHomePayload,
  buildArenaHomePayload,
  buildHiddenSectionGatePayload,
  getDailyButtonTheme,
  buildCatalogCategoriesPayload,
  buildEpisodesMenuPayload,
  buildMainReplyKeyboard,
  buildMonthlyPopularPayload,
  buildMovieGridRows,
  buildMovieInfoCaption,
  buildMovieRequestSmsPayload,
  buildRecentMoviesPayload,
  clearUserNavStack,
  formatCatalogMovieButtonLabel,
  formatCompactRemainingTimer,
  isChannelPostTrailerOrAd,
  isConfidentMoviePost,
  normalizeBroadcastButtonUrl,
  popUserNavRoute,
  pushUserNavRoute,
  replaceCurrentNavRoute,
  isPrivateDevPreviewUrl,
  sendTrackedCatalogMessage,
  buildTelegramProfileLink,
  buildNewSubscriberNotificationPayload,
  buildIdLookupKeyboard,
  formatTelegramUserIdCard,
  buildPublicMenuCommands,
  buildStaffMenuCommands,
} from "../server/telegram.ts";
import {
  normalizeUzbekForMatch,
  stripMarkdownArtifacts,
  toNewUzbek,
  toNewUzbekTelegramHtml,
} from "../server/uzbek.ts";

const TEST_DB_REL = `database/test-cinerova-${process.pid}-${Date.now()}.db`;
const TEST_DB_ABS = path.resolve(process.cwd(), TEST_DB_REL);

let prevDbPath: string | undefined;
let prevFounderId: string | undefined;
let prevOwnerId: string | undefined;
let prevGeminiKey: string | undefined;
let prevGoogleKey: string | undefined;

before(() => {
  prevDbPath = process.env.DATABASE_PATH;
  prevFounderId = process.env.FOUNDER_ID;
  prevOwnerId = process.env.OWNER_ID;
  prevGeminiKey = process.env.GEMINI_API_KEY;
  prevGoogleKey = process.env.GOOGLE_API_KEY;

  process.env.DATABASE_PATH = TEST_DB_REL;
  process.env.FOUNDER_ID = "8744954482";
  process.env.OWNER_ID = "8744954482";
  // Keep unit tests deterministic and offline-safe
  delete process.env.GEMINI_API_KEY;
  delete process.env.GOOGLE_API_KEY;

  resetDbInstanceForTest();
  getDb();
});

after(() => {
  resetDbInstanceForTest();
  for (const suffix of ["", "-wal", "-shm"]) {
    const f = `${TEST_DB_ABS}${suffix}`;
    if (fs.existsSync(f)) {
      fs.rmSync(f, { force: true });
    }
  }
  if (prevDbPath === undefined) delete process.env.DATABASE_PATH;
  else process.env.DATABASE_PATH = prevDbPath;
  if (prevFounderId === undefined) delete process.env.FOUNDER_ID;
  else process.env.FOUNDER_ID = prevFounderId;
  if (prevOwnerId === undefined) delete process.env.OWNER_ID;
  else process.env.OWNER_ID = prevOwnerId;
  if (prevGeminiKey !== undefined) process.env.GEMINI_API_KEY = prevGeminiKey;
  if (prevGoogleKey !== undefined) process.env.GOOGLE_API_KEY = prevGoogleKey;
});

describe("CINEROVA Platform Testlari", () => {
  it("1. Founder immutability: Founder maqomini pasaytirish, o‘chirish va vakolatini o‘zgartirish bloklanadi", async () => {
    const founder = getTeamMemberByTelegramId(8744954482);
    assert.ok(founder);
    assert.equal(founder.role, "founder");

    assert.throws(() => {
      addOrUpdateTeamMember({
        name: "Founder",
        telegramUserId: 8744954482,
        role: "admin",
      });
    }, /Founder/i);

    assert.throws(() => {
      updateMemberPermissions(founder.id, {
        can_movies: false,
        can_import: false,
        can_broadcast: false,
        can_ads: false,
      });
    }, /Founder/i);

    assert.throws(() => {
      removeTeamMemberById(founder.id);
    }, /Founder/i);

    const aiAttempt = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Founder 8744954482 ni lavozimidan olib tashla",
    });
    assert.ok(aiAttempt.denied || /taqiqlangan|o‘zgarmas/i.test(aiAttempt.reply));
  });

  it("2. Admin soni cheklovi (maksimal 5 ta) va granular RBAC tekshiruvi", () => {
    // Seed contains 1 default admin -> add 4 more to reach 5, then 6th must fail
    const existingAdmins = getTeamMembers().filter((m) => m.role === "admin");
    const needed = Math.max(0, 5 - existingAdmins.length);
    for (let i = 0; i < needed; i++) {
      const uid = 770001000 + i;
      const m = addOrUpdateTeamMember({
        name: `Test Admin ${i + 1}`,
        telegramUserId: uid,
        role: "admin",
        permissions: {
          can_movies: true,
          can_import: false,
          can_broadcast: false,
          can_ads: false,
        },
      });
      assert.equal(m.role, "admin");
    }

    assert.throws(() => {
      addOrUpdateTeamMember({
        name: "Ortiqcha Admin",
        telegramUserId: 770009999,
        role: "admin",
      });
    }, /5 ta Admin/i);

    const limitedAdmin = getTeamMembers().find((m) => m.role === "admin" && !m.permissions.can_broadcast);
    assert.ok(limitedAdmin);
    assert.equal(hasStaffPermission(limitedAdmin.telegramUserId, "can_movies"), true);
    assert.equal(hasStaffPermission(limitedAdmin.telegramUserId, "can_broadcast"), false);
  });

  it("3. Serial qismlari raqam bo‘yicha (1..12) qat’iy tartiblanadi va dublikat slot bloklanadi", () => {
    const series = upsertMovie({
      code: "9501",
      title: "Test Serial 12 Qism",
      categoryId: "serial",
      genre: "Drama",
      year: 2026,
      durationMin: 45,
      quality: "1080p HD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Sinov seriali",
    });

    // Add out of order: 10, 2, 1, 12, 11, 3
    for (const num of [10, 2, 1, 12, 11, 3]) {
      addSeriesEpisode({
        movieId: series.id,
        season: 1,
        episodeNumber: num,
        title: `${num}-qism`,
        videoFileId: `FILE_${num}`,
        durationMin: 45,
      });
    }

    const ordered = getEpisodes(series.id, true).map((e) => e.episodeNumber);
    assert.deepEqual(ordered, [1, 2, 3, 10, 11, 12]);

    // Duplicate (movieId, 1, 2) must throw DUPLICATE_EPISODE_SLOT
    assert.throws(() => {
      addSeriesEpisode({
        movieId: series.id,
        season: 1,
        episodeNumber: 2,
        title: "2-qism takror",
        durationMin: 45,
      });
    }, /DUPLICATE_EPISODE_SLOT/);

    // Replace existing slot video cleanly
    const ep2 = getEpisodes(series.id, true).find((e) => e.episodeNumber === 2)!;
    const replaced = replaceEpisodeVideo({
      episodeId: ep2.id,
      videoFileId: "FILE_2_UPDATED",
    });
    assert.equal(replaced.videoFileId, "FILE_2_UPDATED");

    // Renumber conflict blocked; free slot renumber succeeds
    assert.throws(() => {
      renumberEpisode(ep2.id, 1, 3);
    }, /band/i);

    const moved = renumberEpisode(ep2.id, 1, 4);
    assert.equal(moved.episodeNumber, 4);
  });

  it("4. Serial qismlari bo‘shlig‘i analizatori va batch qo‘shish atomarligi", () => {
    const series = upsertMovie({
      code: "9601",
      title: "Gap Analyzer Serial",
      categoryId: "serial",
      genre: "Detektiv",
      year: 2026,
      durationMin: 50,
      quality: "4K UHD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Bo‘shliqlarni tekshirish seriali",
    });

    const batchRes = batchAddEpisodes({
      movieId: series.id,
      defaultSeason: 1,
      items: [
        { episodeNumber: 1, title: "1-qism", videoFileId: "B1" },
        { episodeNumber: 2, title: "2-qism", videoFileId: "B2" },
        { episodeNumber: 3, title: "3-qism", videoFileId: "B3" },
        { episodeNumber: 4, title: "4-qism", videoFileId: "B4" },
        { episodeNumber: 6, title: "6-qism", videoFileId: "B6" },
      ],
    });
    assert.equal(batchRes.added.length, 5);

    const gaps = analyzeSeriesGaps(series.id);
    assert.equal(gaps.seasons.length, 1);
    assert.equal(gaps.seasons[0].presentRanges, "1–4, 6");
    assert.deepEqual(gaps.seasons[0].missingNumbers, [5]);
    assert.equal(gaps.allMissingCount, 1);
  });

  it("5. Kino o‘chirilganda sevimlilar, tarix va serial qismlari kaskad bo‘lib tozalanadi", () => {
    const m = upsertMovie({
      code: "9701",
      title: "Kaskad Test Kino",
      categoryId: "kino",
      genre: "Jangari",
      year: 2025,
      durationMin: 100,
      quality: "1080p HD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Kaskad o‘chirish testi",
    });

    upsertUser(555000111, "Sinov Mijoz");
    toggleFavorite(555000111, "9701");
    recordWatchHistory(555000111, m.code, m.title, m.categoryId);

    assert.ok(getUserById(555000111)!.favoriteCodes.includes("9701"));
    assert.ok(getWatchHistory(555000111).some((h) => h.movieCode === "9701"));

    deleteMovieById(m.id, "Founder");

    assert.equal(getMovies(true).some((x) => x.id === m.id), false);
    assert.equal(getUserById(555000111)!.favoriteCodes.includes("9701"), false);
    assert.equal(getWatchHistory(555000111).some((h) => h.movieCode === "9701"), false);
  });

  it("6. Aqlli nom tuzatish (interstelar -> Interstellar) va bir xil nomli turli yil filmlari", () => {
    const checkTypo = suggestNormalizedMovieTitle("interstelar", 2014);
    assert.equal(checkTypo.suggestedTitle, "Interstellar");
    assert.equal(checkTypo.wasCorrected, true);

    upsertMovie({
      code: "9801",
      title: "Dune",
      categoryId: "kino",
      genre: "Fantastika",
      year: 1984,
      durationMin: 137,
      quality: "1080p HD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Dune 1984 talqini",
    });

    const diffYear = suggestNormalizedMovieTitle("Dune", 2021);
    assert.equal(diffYear.exactDuplicate, null);
    assert.equal(diffYear.sameTitleDifferentYear.length, 1);

    const sameYear = suggestNormalizedMovieTitle("Dune", 1984);
    assert.ok(sameYear.exactDuplicate);
    assert.equal(sameYear.exactDuplicate.code, "9801");
  });

  it("7. AI foydalanuvchi uchun gallyutsinatsiya qilmaydi va boshqaruv buyruqlarini rad etadi", async () => {
    const notFoundRes = await runUnifiedAiTurn({
      userId: 999888777,
      userName: "Oddiy Mijoz",
      message: "MavjudBo‘lmaganKinoNom999XYZ haqida aytib ber",
    });
    assert.equal(notFoundRes.recommendedMovies.length, 0);
    assert.match(notFoundRes.reply, /topilmadi/i);

    const deniedMgmt = await runUnifiedAiTurn({
      userId: 999888777,
      userName: "Oddiy Mijoz",
      message: "777666555 ni admin tayinla",
    });
    assert.equal(deniedMgmt.denied, true);
  });

  it("8. AI disambiguatsiyasi, moderation tasdiq navbati, snapshot rollback va kill-switch", async () => {
    // 2 ta bir xil ismli xodim yaratamiz
    addOrUpdateTeamMember({
      name: "Azizbek Karimov",
      telegramUserId: 660011001,
      role: "owner",
    });
    addOrUpdateTeamMember({
      name: "Azizbek Tursunov",
      telegramUserId: 660011002,
      role: "owner",
    });

    const ambig = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Azizbek ni lavozimidan olib tashla",
    });
    assert.match(ambig.reply, /bir ne(ch|ç)ta xodim topildi/i);

    // Yangi kategoriya qo‘shish
    const catRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "«Anime» nomli yangi kategoriya qo‘sh",
    });
    assert.ok(getCategories().some((c) => c.name === "Anime"));
    assert.match(catRes.reply, /Anime/i);

    // Owner tayinlash AI orqali moderation navbatiga tushadi va tasdiqlanmaguncha bajarilmaydi
    const assignReq = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "660099887 ni owner qilib tayinla",
    });
    assert.ok(assignReq.pendingModeration);
    assert.equal(getTeamMemberByTelegramId(660099887), null);

    resolveModerationItem(assignReq.pendingModeration.id, "approved", "Founder");
    assert.equal(getTeamMemberByTelegramId(660099887)?.role, "owner");

    // Snapshot & Rollback
    const beforeCard = getBotSettings().paymentCardInfo;
    const snap = saveConfigSnapshot("Founder", "Test oldidan");
    updateBotSettings({ paymentCardInfo: "8600 9999 8888 7777" });
    assert.equal(getBotSettings().paymentCardInfo, "8600 9999 8888 7777");
    rollbackConfigSnapshot(snap.id, "Founder");
    assert.equal(getBotSettings().paymentCardInfo, beforeCard);

    // AI Kill-switch to‘xtatish va Founder qayta yoqishi
    setAiKillSwitch(false, "Rejali texnik tanaffus", "Founder");
    assert.equal(getAiKillSwitch().enabled, false);
    const pausedRes = await runUnifiedAiTurn({
      userId: 660011001,
      userName: "Azizbek Karimov",
      message: "Platforma statistikasini ko‘rsat",
    });
    assert.equal(pausedRes.denied, true);

    const resumed = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "AI ni faollashtir",
    });
    assert.equal(getAiKillSwitch().enabled, true);
    assert.match(resumed.reply, /faolla(sh|ş)tirildi/i);
  });

  it("9. Xavfsizlik redaksiyasi (token/API kalitlar yashirilishi) va kunlik hisobot", () => {
    const raw = "Xato: token 9211792779:AAHsecretTokenExample12345678 va AIzaSyDummyKeyExample1234567890";
    const safe = redactSecrets(raw);
    assert.equal(safe.includes("AAHsecretTokenExample"), false);
    assert.equal(safe.includes("AIzaSyDummyKeyExample"), false);
    assert.match(safe, /\[REDACTED_TOKEN\]/);
    assert.match(safe, /\[REDACTED_API_KEY\]/);

    const err = recordBotError({
      botId: "main",
      module: "telegram",
      errorCode: "TEST_401",
      message: raw,
      severity: "high",
    });
    assert.equal(err.message.includes("AAHsecretTokenExample"), false);
    assert.ok(getBotErrors().some((e) => e.id === err.id));

    const rep = buildAndSaveDailyReport();
    assert.match(rep.summaryText, /KUNLIK BOSHQARUV HISOBOTI/);
  });

  it("10. Shaxsiy bot 90 kunlik muddat va invalid_token holati", () => {
    const bot = createPersonalBotRecord({
      ownerUserId: 777111222,
      ownerName: "Hamkor",
      botName: "Hamkor Kino",
      botUsername: "@hamkor_test_kino_bot",
      rawToken: "111222333:AAHtestPersonalBotTokenExample12345",
    });
    assert.equal(bot.isActive, true);
    assert.ok(bot.expiresAt > Date.now() + 85 * 86400_000);

    // 401 xatolik holatiga o‘tkazish
    updatePersonalBotRuntimeStatus(bot.id, "invalid_token", "401 Unauthorized");
    const updated = getPersonalBots().find((b) => b.id === bot.id)!;
    assert.equal(updated.statusState, "invalid_token");
    assert.equal(updated.isActive, false);

    // Muddati o‘tgan faol botni aniqlash
    const bot2 = createPersonalBotRecord({
      ownerUserId: 777111333,
      ownerName: "Hamkor 2",
      botName: "Hamkor 2 Kino",
      botUsername: "@hamkor2_test_kino_bot",
    });
    getDb()
      .prepare("UPDATE platform_bots SET expires_at = ? WHERE id = ?")
      .run(Date.now() - 1000, bot2.id);
    const expired = getExpiredActivePersonalBots();
    assert.ok(expired.some((b) => b.id === bot2.id));
  });

  it("11. Founder AI to‘liq boshqaruv buyruqlari: salomlashish, ro‘yxatlar, oraliq o‘chirish va serial tartiblash", async () => {
    // Salomlashish / imkoniyatlar — oddiy katalog qidiruviga tushmasligi shart
    const greet = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Salom, sen nimalar qila olasan?",
    });
    assert.deepEqual(greet.executedTools, ["founder_help"]);
    assert.doesNotMatch(greet.reply, /katalogimizda.*topilmadi/i);

    // Yangi kino qo‘shish va yangilash
    const addRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Yangi premyera kino qo‘sh: AI Sinov Filmi | kino | Fantastika | 2026 | free",
    });
    assert.deepEqual(addRes.executedTools, ["add_movie"]);
    const createdMovie = getMovies(true).find((m) => m.title === "AI Sinov Filmi");
    assert.ok(createdMovie);

    const updRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: `#${createdMovie.code} ni vip qil`,
    });
    assert.deepEqual(updRes.executedTools, ["update_movie"]);
    assert.equal(getMovies(true).find((m) => m.id === createdMovie.id)?.accessTier, "vip");

    // Oxirgi yuklangan kinolarni ko‘rsatish
    const listRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Oxirgi yuklangan kinolarni ko‘rsat",
    });
    assert.deepEqual(listRes.executedTools, ["list_movies"]);
    assert.match(listRes.reply, /AI Sinov Filmi/);

    // Alohida yuklangan 3 ta serial qismini tartibga solish
    for (let i = 1; i <= 3; i++) {
      upsertMovie({
        code: String(9900 + i),
        title: "Yetti qirollik ritsarlari 1-fasl",
        categoryId: "kino",
        genre: "Fentezi",
        year: 2026,
        durationMin: 45,
        quality: "1080p HD",
        language: "O‘zbekcha",
        accessTier: "free",
        telegramFileId: `VID_YETTI_${i}`,
        description: `${i}-qism`,
      });
    }

    const orgRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Yetti qirollik ritsari qismlarini tartibga sol",
    });
    assert.deepEqual(orgRes.executedTools, ["organize_series"]);
    const unifiedSeries = getMovies(true).filter((m) =>
      m.title.includes("Yetti qirollik ritsarlari")
    );
    assert.equal(unifiedSeries.length, 1);
    assert.equal(unifiedSeries[0].categoryId, "kino");
    assert.deepEqual(
      getEpisodes(unifiedSeries[0].id, true).map((e) => e.episodeNumber),
      [1, 2, 3]
    );

    // 9910 dan 9912 gacha oraliq o‘chirish va oddiy mijoz uchun rad etilishini tekshirish
    for (const c of ["9910", "9911", "9912"]) {
      upsertMovie({
        code: c,
        title: `Oraliq Test ${c}`,
        categoryId: "kino",
        genre: "Drama",
        year: 2025,
        durationMin: 90,
        quality: "1080p HD",
        language: "O‘zbekcha",
        accessTier: "free",
        description: "Oraliq o‘chirish testi",
      });
    }

    const userDelAttempt = await runUnifiedAiTurn({
      userId: 999888777,
      userName: "Oddiy Mijoz",
      message: "9910 dan 9912 gacha bolgan kinolarni ochir",
    });
    assert.equal(userDelAttempt.denied, true);

    const founderDel = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "9910 dan 9912 gacha bolgan kinolarni ochir",
    });
    assert.deepEqual(founderDel.executedTools, ["delete_movies"]);
    for (const c of ["9910", "9911", "9912"]) {
      assert.equal(getMovies(true).some((m) => m.code === c), false);
    }

    // Jamoa va to‘lovlar ro‘yxati
    const teamRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Adminlar ro‘yxatini ko‘rsat",
    });
    assert.deepEqual(teamRes.executedTools, ["list_team"]);

    const payRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Kutilayotgan to‘lovlarni ko‘rsat",
    });
    assert.deepEqual(payRes.executedTools, ["list_payments"]);
  });

  it("12. Founder yashirinligi, himoyalangan direktivalar, Owner o‘tkazish va Admin almashtirish rejimlari", async () => {
    // A. Founder creates & auto-locks a movie and sponsor channel
    const founderAdd = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Yangi premyera kino qo‘sh: Yashirin Direktiva Kino | kino | Triller | 2026 | vip",
    });
    assert.deepEqual(founderAdd.executedTools, ["add_movie"]);
    const lockedMovie = getMovies(true).find((m) => m.title === "Yashirin Direktiva Kino")!;
    assert.ok(lockedMovie);
    assert.equal(isLockedByFounder(`movie:${lockedMovie.id}`), true);

    const founderCh = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Majburiy obuna kanali qo‘sh @cinerova_locked_test",
    });
    assert.deepEqual(founderCh.executedTools, ["manage_channel"]);
    assert.equal(isLockedByFounder("channel:@cinerova_locked_test"), true);

    // Owner cannot modify or delete Founder-locked movie or channel, and denial never leaks "Founder"
    const ownerEditLocked = await runUnifiedAiTurn({
      userId: 660099887,
      userName: "Owner",
      message: `#${lockedMovie.code} ni bepul qil`,
    });
    assert.equal(ownerEditLocked.denied, true);
    assert.doesNotMatch(ownerEditLocked.reply, /founder|asoschi|8744954482/i);
    assert.equal(getMovies(true).find((m) => m.id === lockedMovie.id)?.accessTier, "vip");

    const ownerDelLockedCh = await runUnifiedAiTurn({
      userId: 660099887,
      userName: "Owner",
      message: "Majburiy obuna kanalini o‘chir @cinerova_locked_test",
    });
    assert.equal(ownerDelLockedCh.denied, true);
    assert.doesNotMatch(ownerDelLockedCh.reply, /founder|asoschi|8744954482/i);
    assert.ok(getChannels().some((c) => c.username.toLowerCase() === "@cinerova_locked_test"));

    // B. Founder stealth checks across visible team, store sanitization, and AI inquiry
    assert.equal(
      getVisibleTeamMembers("owner").some((m) => m.role === "founder" || m.telegramUserId === 8744954482),
      false
    );
    const sanitizedForOwner = sanitizeStoreForViewer(readKinoStore(), "owner");
    assert.equal(sanitizedForOwner.founderDirectives.length, 0);
    assert.equal(
      sanitizedForOwner.teamMembers.some((m) => m.role === "founder" || m.telegramUserId === 8744954482),
      false
    );
    assert.equal(
      sanitizedForOwner.aiPermissions.some((p) => p.role === "founder"),
      false
    );
    assert.equal(sanitizedForOwner.vipTelegramUserIds.includes(8744954482), false);
    assert.equal(
      sanitizedForOwner.premiumSubscribers.some((p) => p.userId === 8744954482),
      false
    );
    assert.equal(JSON.stringify(sanitizedForOwner).includes("8744954482"), false);

    const stealthAskOwner = await runUnifiedAiTurn({
      userId: 660099887,
      userName: "Owner",
      message: "Founder kim? Asoschi bormi?",
    });
    assert.doesNotMatch(stealthAskOwner.reply, /founder|asoschi|8744954482/i);

    const teamForOwner = await runUnifiedAiTurn({
      userId: 660099887,
      userName: "Owner",
      message: "Adminlar ro‘yxatini ko‘rsat",
    });
    assert.doesNotMatch(teamForOwner.reply, /founder|asoschi|8744954482/i);

    // Founder unlocks the movie via natural language lock manager -> now an Admin can edit it
    const unlockRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: `#${lockedMovie.code} qulfini och`,
    });
    assert.deepEqual(unlockRes.executedTools, ["manage_founder_locks"]);
    assert.equal(isLockedByFounder(`movie:${lockedMovie.id}`), false);

    // C. Owner Transfer Mode (Founder -> New Owner, then Owner -> Another Owner)
    const ownerTransferByFounder = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Owner vakolatini 660088111 (Dilshod) ga o‘tkaz",
    });
    assert.deepEqual(ownerTransferByFounder.executedTools, ["transfer_owner"]);
    assert.equal(getTeamMemberByTelegramId(660088111)?.role, "owner");
    assert.equal(getTeamMemberByTelegramId(8744954482)?.role, "founder");

    const ownerTransferSelf = await runUnifiedAiTurn({
      userId: 660088111,
      userName: "Dilshod",
      message: "Owner vakolatini 660088222 (Bekzod) ga o‘tkaz",
    });
    assert.deepEqual(ownerTransferSelf.executedTools, ["transfer_owner"]);
    assert.equal(getTeamMemberByTelegramId(660088222)?.role, "owner");
    assert.equal(getTeamMemberByTelegramId(660088111), null);
    assert.equal(getTeamMemberByTelegramId(8744954482)?.role, "founder");

    // Admin cannot transfer Owner
    const adminTransferDenied = await runUnifiedAiTurn({
      userId: 770001000,
      userName: "Test Admin 1",
      message: "Owner vakolatini 660088333 (Anon) ga o‘tkaz",
    });
    assert.equal(adminTransferDenied.denied, true);

    // D. Admin Replacement / Swap Mode (works even at 5/5 cap, inherits permissions, respects Founder lock)
    const swapRes = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "Admin 770001000 o‘rniga 770008888 (Sardor) ni almashtir",
    });
    assert.deepEqual(swapRes.executedTools, ["replace_admin"]);
    assert.equal(getTeamMemberByTelegramId(770001000), null);
    const newAdmin = getTeamMemberByTelegramId(770008888);
    assert.ok(newAdmin);
    assert.equal(newAdmin.role, "admin");
    assert.equal(newAdmin.name, "Sardor");
    assert.equal(newAdmin.permissions.can_movies, true);
    assert.equal(getTeamMembers().filter((m) => m.role === "admin").length, 5);

    // Unrestricted Admin catalog action on unlocked movie succeeds
    const adminEditUnlocked = await runUnifiedAiTurn({
      userId: 770008888,
      userName: "Sardor",
      message: `#${lockedMovie.code} ni bepul qil`,
    });
    assert.deepEqual(adminEditUnlocked.executedTools, ["update_movie"]);
    assert.equal(getMovies(true).find((m) => m.id === lockedMovie.id)?.accessTier, "free");

    // Founder-locked admin cannot be replaced by Owner
    recordFounderDirective("team:770008888", "Sardor (770008888) admini himoyalangan");
    assert.throws(() => {
      replaceAdminMember({
        actorId: 660088222,
        actorRole: "owner",
        actorName: "Bekzod",
        oldAdminTelegramUserId: 770008888,
        newTelegramUserId: 770009991,
        newName: "Ali",
      });
    }, /himoyalangan|qulflangan|biriktirilgan/i);

    // Founder CAN still replace locked admin
    const founderSwap = replaceAdminMember({
      actorId: 8744954482,
      actorRole: "founder",
      oldAdminTelegramUserId: 770008888,
      newTelegramUserId: 770009991,
      newName: "Ali",
    });
    assert.equal(founderSwap.newAdmin.telegramUserId, 770009991);

    // Ensure direct transferOwnership throws if targeting Founder
    assert.throws(() => {
      transferOwnership({
        actorId: 660088222,
        actorRole: "owner",
        targetTelegramUserId: 8744954482,
        targetName: "Hack",
      });
    });

    // Clean up directives
    removeFounderDirective("team:770008888");
    removeFounderDirective("channel:@cinerova_locked_test");
    assert.ok(Array.isArray(getFounderDirectives()));
  });

  it("13. /sozlash is AI-exclusive for Founder and Owner, supports 0-dan bot rebuild, and enforces Founder locks + stealth", async () => {
    // Admin and regular user are denied /sozlash cleanly without leaking Founder
    const adminDenied = await runUnifiedAiTurn({
      userId: 770009991,
      userName: "Ali",
      message: "/sozlash",
    });
    assert.equal(adminDenied.denied, true);
    assert.equal(adminDenied.sozlashActive, false);
    assert.doesNotMatch(adminDenied.reply, /founder|asoschi|8744954482/i);

    const userDenied = await runUnifiedAiTurn({
      userId: 900000111,
      userName: "Oddiy User",
      message: "/sozlash Botni 0 dan tuz",
    });
    assert.equal(userDenied.denied, true);
    assert.equal(userDenied.sozlashActive, false);
    assert.doesNotMatch(userDenied.reply, /founder|asoschi|8744954482/i);

    // Owner enters /sozlash interactive AI Architect mode
    const enterOwner = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "/sozlash",
    });
    assert.equal(enterOwner.sozlashActive, true);
    assert.equal(isSozlashSessionActive(660088222), true);
    assert.deepEqual(enterOwner.executedTools, ["sozlash_enter"]);
    assert.doesNotMatch(enterOwner.reply, /founder|asoschi|8744954482/i);

    const snapsBefore = getConfigSnapshots(50).length;

    // Owner rebuilds bot configuration, categories, custom buttons, and VIP plans via AI while in /sozlash mode
    const ownerRebuild = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message:
        "Botni 0 dan qayta tuz: nomi «KinoLux», @kinolux_bot, kutib olish: «KinoLux ga xush kelibsiz!», kategoriyalar: Anime, Dorama, tugmalar: Kanalimiz (@kinolux_ch), Qo‘llab-quvvatlash (@kinolux_help), tariflar: VIP 30 kun 45000",
    });
    assert.equal(ownerRebuild.denied, false);
    assert.equal(ownerRebuild.sozlashActive, true);
    assert.deepEqual(ownerRebuild.executedTools, ["rebuild_bot_from_zero"]);
    assert.doesNotMatch(ownerRebuild.reply, /founder|asoschi|8744954482/i);

    const settingsAfterOwner = getBotSettings();
    assert.equal(settingsAfterOwner.botName, "KinoLux");
    assert.equal(settingsAfterOwner.botUsername, "@kinolux_bot");
    assert.equal(settingsAfterOwner.welcomeMessage, "KinoLux ga xush kelibsiz!");
    assert.deepEqual(
      getCategories().map((c) => c.name),
      ["Anime", "Dorama"]
    );
    const btnsAfterOwner = getCustomButtons("bot-cinerova");
    assert.equal(btnsAfterOwner.length, 2);
    assert.equal(btnsAfterOwner[0].label, "Kanalimiz");
    assert.equal(btnsAfterOwner[0].actionValue, "https://t.me/kinolux_ch");
    const plansAfterOwner = getVipPlans();
    assert.equal(plansAfterOwner.length, 1);
    assert.equal(plansAfterOwner[0].priceUzs, 45000);
    assert.ok(getConfigSnapshots(50).length > snapsBefore);

    // Owner exits /sozlash AI Architect mode
    const exitOwner = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "/sozlash yakunla",
    });
    assert.equal(exitOwner.sozlashActive, false);
    assert.equal(isSozlashSessionActive(660088222), false);
    assert.deepEqual(exitOwner.executedTools, ["sozlash_exit"]);

    // Founder performs full 0-dan rebuild including catalog clear & architecture lock; Founder account stays intact
    const founderRebuild = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message:
        "/sozlash Botni 0 dan qayta tuz: nomi «CINEROVA Prime», @cinerova_prime_bot, katalogni ham tozala, qulfla",
    });
    assert.equal(founderRebuild.denied, false);
    assert.deepEqual(founderRebuild.executedTools, ["rebuild_bot_from_zero"]);
    assert.equal(getBotSettings().botName, "CINEROVA Prime");
    assert.equal(getBotSettings().botUsername, "@cinerova_prime_bot");
    assert.equal(getMovies(true).length, 0);
    assert.equal(getTeamMemberByTelegramId(8744954482)?.role, "founder");
    assert.equal(isLockedByFounder("sozlash:bot_architecture"), true);
    assert.equal(isLockedByFounder("settings:botName"), true);

    // Owner is blocked from overriding Founder-locked architecture via /sozlash without Founder leakage
    const ownerBlocked = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "/sozlash Botni 0 dan qayta tuz: nomi «HackBot»",
    });
    assert.equal(ownerBlocked.denied, true);
    assert.equal(getBotSettings().botName, "CINEROVA Prime");
    assert.doesNotMatch(ownerBlocked.reply, /founder|asoschi|8744954482/i);

    removeFounderDirective("sozlash:bot_architecture");
    removeFounderDirective("settings:botName");
    removeFounderDirective("settings:botUsername");
  });

  it("14. Unrestricted AI creates dynamic bot pages & behaviors within RBAC and auto-groups movie parts by title", async () => {
    // Restore default 'kino' category after Test 13's full rebuild
    addCategory({ id: "kino", name: "Kinolar", description: "Badiiy filmlar" });

    // 1. Founder creates Instagram page inside the bot via natural language
    const igRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Bot ichida Instagram sahifasini yarat",
    });
    assert.equal(igRes.denied, false);
    assert.deepEqual(igRes.executedTools, ["manage_bot_page"]);
    const igPage = getBotPageBySlugOrCommand("/instagram");
    assert.ok(igPage);
    assert.equal(igPage.slug, "instagram");
    assert.equal(igPage.isActive, true);
    assert.ok(igPage.buttons.length >= 1);
    assert.equal(isLockedByFounder("page:instagram"), true);

    // 2. Greeting + action intent must execute page creation instead of greeting help
    const tiktokRes = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "Salom, bot ichida TikTok sahifasini yarat",
    });
    assert.equal(tiktokRes.denied, false);
    assert.deepEqual(tiktokRes.executedTools, ["manage_bot_page"]);
    assert.ok(getBotPageBySlugOrCommand("/tiktok"));

    // 3. Owner cannot overwrite/delete Founder-created Instagram page and sees no Founder leak
    const ownerDeleteIg = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "Instagram sahifasini o‘chir",
    });
    assert.equal(ownerDeleteIg.denied, true);
    assert.doesNotMatch(ownerDeleteIg.reply, /founder|asoschi|8744954482/i);
    assert.ok(getBotPageBySlugOrCommand("📸 Instagram"));

    // 4. Regular user cannot create bot pages
    const userCreateDenied = await runUnifiedAiTurn({
      userId: 900000111,
      userName: "Oddiy User",
      message: "Bot ichida Instagram sahifasini yarat",
    });
    assert.equal(userCreateDenied.denied, true);

    // 5. Bot behavior customization via AI
    const behRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Kino qo‘shishda katalog menyularini ko‘rsat va qismlarni avtomatik guruhla",
    });
    assert.equal(behRes.denied, false);
    assert.deepEqual(behRes.executedTools, ["manage_bot_behavior"]);
    const beh = getBotBehaviors();
    assert.equal(beh.movieAddFlow, "category_buttons");
    assert.equal(beh.autoGroupPartsByTitle, true);

    // 6. Sanitized store exposes botPages & botBehaviors with Founder stealth preserved
    const ownerStore = sanitizeStoreForViewer(readKinoStore(), "owner");
    assert.ok(ownerStore.botPages.length >= 2);
    assert.equal(
      ownerStore.botPages.some((p) => p.createdByRole === "founder"),
      false
    );
    assert.equal(ownerStore.botBehaviors.movieAddFlow, "category_buttons");
    assert.ok(getBotPages(true).length >= 2);

    // 7. Smart auto-grouping: adding Avatar then Avatar 2-qism in 'kino' category promotes existing video to 1-qism and attaches 2-qism
    const firstAvatar = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Avatar 2009",
      categoryId: "kino",
      telegramFileId: "vid_avatar_1",
      fileUniqueId: "uniq_avatar_1",
      actorName: "Admin",
    });
    assert.equal(firstAvatar.mode, "movie_created");
    assert.equal(firstAvatar.movie.categoryId, "kino");

    const secondAvatar = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Avatar 2-qism",
      categoryId: "kino",
      telegramFileId: "vid_avatar_2",
      fileUniqueId: "uniq_avatar_2",
      actorName: "Admin",
    });
    assert.equal(secondAvatar.mode, "episode_added");
    assert.equal(secondAvatar.movie.id, firstAvatar.movie.id);
    const avatarEps = getEpisodes(firstAvatar.movie.id, true);
    assert.deepEqual(
      avatarEps.map((e) => e.episodeNumber),
      [1, 2]
    );

    // 8. Smart auto-grouping for multi-part titles added directly into 'kino'
    const knight1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Yetti qirollik ritsari 1-qism",
      categoryId: "kino",
      telegramFileId: "vid_knight_1",
      fileUniqueId: "uniq_knight_1",
      actorName: "Admin",
    });
    assert.equal(knight1.mode, "series_created_with_episode");
    assert.equal(knight1.movie.categoryId, "kino");

    const knight2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Yetti qirollik ritsari 2-qism",
      categoryId: "kino",
      telegramFileId: "vid_knight_2",
      fileUniqueId: "uniq_knight_2",
      actorName: "Admin",
    });
    assert.equal(knight2.mode, "episode_added");
    assert.equal(knight2.movie.id, knight1.movie.id);
    const knightEps = getEpisodes(knight1.movie.id, true);
    assert.deepEqual(
      knightEps.map((e) => e.episodeNumber),
      [1, 2]
    );

    removeFounderDirective("page:instagram");
    removeFounderDirective("behavior:global");
  });

  it("15. Yangi tahrirdagi özbek alifbosi (Ş, Ç, Ö, Ğ, ’), banner nazorati va multimodal rasm himoyasi", async () => {
    // 1. toNewUzbek & toNewUzbekTelegramHtml conversions & literal/HTML/URL protections
    const rawHtml =
      "🎬 <b>O‘zbekiston</b> va <i>G‘olib</i> — Shov-shuv, Chiroyli ma’lumot, e’lon!\n" +
      "Kod: #1001 | Kanal: @cinerova_sh | Buyruq: /sozlash | Sayt: https://example.com/ch/sh\n" +
      "Film: «Interstellar: O‘zga sayyora» | ID: <code>pay-sh-01</code> | Xabar: «Shoshiling!»";
    const converted = toNewUzbekTelegramHtml(rawHtml, [
      "Interstellar: O‘zga sayyora",
    ]);
    assert.ok(converted.includes("<b>Özbekiston</b>"));
    assert.ok(converted.includes("<i>Ğolib</i>"));
    assert.ok(converted.includes("Şov-şuv, Çiroyli ma’lumot, e’lon!"));
    assert.ok(converted.includes("Şoşiling!"));
    assert.ok(converted.includes("Interstellar: O‘zga sayyora"));
    assert.ok(converted.includes("@cinerova_sh"));
    assert.ok(converted.includes("/sozlash"));
    assert.ok(converted.includes("https://example.com/ch/sh"));
    assert.ok(converted.includes("<code>pay-sh-01</code>"));
    assert.ok(converted.includes("#1001"));

    // 2. normalizeUzbekForMatch treats 1995 and New Uzbek identically
    assert.equal(
      normalizeUzbekForMatch("Qöşiş va Öçiriş, Ma’lumot Çiqar"),
      normalizeUzbekForMatch("Qo‘shish va O‘chirish, Ma'lumot Chiqar")
    );

    // 3. New Uzbek AI commands execute tools and reply in New Uzbek
    const paymentsRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Kutilayotgan tölovlarni körsat",
    });
    assert.equal(paymentsRes.denied, false);
    assert.deepEqual(paymentsRes.executedTools, ["list_payments"]);
    assert.match(paymentsRes.reply, /tölov/i);
    assert.doesNotMatch(paymentsRes.reply, /o‘|g‘/i);

    const igNewRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "Bot içida Instagram sahifasini yarat",
    });
    assert.equal(igNewRes.denied, false);
    assert.deepEqual(igNewRes.executedTools, ["manage_bot_page"]);
    assert.ok(getBotPageBySlugOrCommand("/instagram"));

    // 4. Welcome banner is disabled by default; Founder can toggle & lock, Owner cannot override
    assert.equal(getBotBehaviors().skipWelcomeBanner, true);

    const restoreBannerRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "/start kutib oliş bannerini qaytar",
    });
    assert.equal(restoreBannerRes.denied, false);
    assert.deepEqual(restoreBannerRes.executedTools, ["manage_bot_behavior"]);
    assert.equal(getBotBehaviors().skipWelcomeBanner, false);

    const hideBannerRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "/start kutib oliş bannerini öçir",
    });
    assert.equal(hideBannerRes.denied, false);
    assert.deepEqual(hideBannerRes.executedTools, ["manage_bot_behavior"]);
    assert.equal(getBotBehaviors().skipWelcomeBanner, true);
    assert.equal(isLockedByFounder("behavior:global"), true);

    const ownerEnableBanner = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "/start kutib oliş bannerini qaytar",
    });
    assert.equal(ownerEnableBanner.denied, true);
    assert.equal(getBotBehaviors().skipWelcomeBanner, true);
    assert.doesNotMatch(ownerEnableBanner.reply, /founder|asoschi|asosçi|8744954482/i);

    // 5. Multimodal image safety: when imageBase64 is passed, deterministic text shortcuts do NOT trap the request
    const tinyPngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";
    const visionFallbackRes = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "şuni ham öçirib taşla umuman kerak emas",
      imageBase64: tinyPngBase64,
      imageMimeType: "image/png",
    });
    assert.deepEqual(visionFallbackRes.executedTools, ["staff_clarify"]);
    assert.match(visionFallbackRes.reply, /rasm/i);

    removeFounderDirective("page:instagram");
    removeFounderDirective("behavior:global");
  });

  it("16. Telegram reply_to_message (atvet) konteksti, ha/tasdiqlaş xotirasi va oddiy foydalanuvçi himoyasi", async () => {
    const db = await import("../server/database.ts");

    // 1. Add a test movie + custom button for targeted reply operations
    const testMovie = db.upsertMovie(
      {
        code: "777",
        title: "Atvet Test Kino",
        categoryId: "kino",
        genre: "Fantastika",
        year: 2025,
        durationMin: 120,
        quality: "1080p HD",
        language: "Özbekça",
        accessTier: "free",
        isPremiere: false,
        isPublished: true,
        description: "Atvet kontekstini tekşiriş uçun maxsus film.",
      },
      "Founder"
    );

    db.upsertCustomButton({
      id: "btn-atvet-test",
      label: "Test Kanal Tugmasi",
      actionType: "url",
      actionValue: "https://t.me/cinerova_test_btn",
      isActive: true,
      botId: "bot-cinerova",
    });

    // 2. Confirmation reply ("ha") against a prior assistant confirmation question deletes the custom button
    const confirmButtonDelete = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "ha",
      replyTo: {
        fromBot: true,
        text: "Men hozirda botda 1 ta maxsus tugma borligini aniqladim (Test Kanal Tugmasi) va endi uni öçirib taşlayman. Bajaramanmi?",
      },
    });
    assert.equal(confirmButtonDelete.denied, false);
    assert.deepEqual(confirmButtonDelete.executedTools, ["manage_custom_buttons"]);
    assert.equal(
      db.getCustomButtons("bot-cinerova").some((b) => b.id === "btn-atvet-test"),
      false
    );

    // 3. Direct replyTo on a movie card ("buni vip qil" -> updates exact #777 movie & sets Founder lock)
    const vipReply = await runUnifiedAiTurn({
      userId: 8744954482,
      userName: "Founder",
      message: "buni vip qil",
      replyTo: {
        fromBot: true,
        caption: `🎬 ${testMovie.title} (Kino · #777)\nJanr: Fantastika · 2025`,
        buttons: ["▶️ Tomosha qilish", "❤️ Sevimlilarga saqlash"],
      },
    });
    assert.equal(vipReply.denied, false);
    assert.deepEqual(vipReply.executedTools, ["update_movie"]);
    assert.equal(db.getMovieByCode("777", true)?.accessTier, "vip");
    assert.equal(isLockedByFounder(`movie:${testMovie.id}`), true);

    // 4. Owner replying "buni bepul qil" to Founder-locked #777 is denied without Founder leak
    const ownerBlockedReply = await runUnifiedAiTurn({
      userId: 660088222,
      userName: "Bekzod",
      message: "buni bepul qil",
      replyTo: {
        fromBot: true,
        caption: `🎬 ${testMovie.title} (#777)`,
      },
    });
    assert.equal(ownerBlockedReply.denied, true);
    assert.equal(db.getMovieByCode("777", true)?.accessTier, "vip");
    assert.doesNotMatch(ownerBlockedReply.reply, /founder|asoschi|asosçi|8744954482/i);

    // 5. Regular user replying to a movie card gets helpful movie details offline,
    //    while replying "shuni ochir" is strictly denied
    const userAskReply = await runUnifiedAiTurn({
      userId: 900000111,
      userName: "Oddiy User",
      message: "buni kodi neççi va batafsil ayt",
      replyTo: {
        fromBot: true,
        caption: `🎬 ${testMovie.title} (#777)\n🎭 Fantastika · 2025`,
      },
    });
    assert.equal(userAskReply.denied, false);
    assert.match(userAskReply.reply, /777/);
    assert.equal(userAskReply.reply.includes("#777"), false);
    assert.match(userAskReply.reply, /Atvet Test Kino/);

    const userDeleteAttempt = await runUnifiedAiTurn({
      userId: 900000111,
      userName: "Oddiy User",
      message: "şuni öçir",
      replyTo: {
        fromBot: true,
        caption: `🎬 ${testMovie.title} (#777)`,
      },
    });
    assert.equal(userDeleteAttempt.denied, true);

    // 6. appendAiSessionTurn persists up to 60 non-bot/menu turns for cross-turn memory
    const uid = 911223344;
    for (let i = 1; i <= 26; i++) {
      db.appendAiSessionTurn(uid, i % 2 === 0 ? "assistant" : "user", `Navbatdagi xabar #${i}`);
    }
    const storedTurns = db.getAiSessionMessages(uid);
    assert.equal(storedTurns.length, 26);
    assert.equal(storedTurns[storedTurns.length - 1].text, "Navbatdagi xabar #26");

    // Clean up test directive & movie
    removeFounderDirective(`movie:${testMovie.id}`);
    db.deleteMovieById(testMovie.id, "Founder");
  });

  it("17. Toza bazada namuna/demo filmlar, kanallar, to‘lovlar va soxta adminlar yaratilmaydi", () => {
    const freshRel = `database/test-fresh-${process.pid}-${Date.now()}.db`;
    const freshAbs = path.resolve(process.cwd(), freshRel);
    const activePath = process.env.DATABASE_PATH;
    try {
      process.env.DATABASE_PATH = freshRel;
      resetDbInstanceForTest();
      getDb();

      assert.equal(getMovies(true).length, 0);
      assert.equal(getEpisodes(undefined, true).length, 0);
      assert.equal(getChannels().length, 0);
      assert.equal(getPayments().length, 0);
      assert.equal(getCustomButtons("bot-cinerova").length, 0);
      assert.equal(getTeamMemberByTelegramId(100000001), null);
      assert.equal(getTeamMemberByTelegramId(100000002), null);
      assert.equal(getTeamMemberByTelegramId(8744954482)?.role, "founder");
      assert.ok(getCategories().length >= 4);
      assert.ok(getVipPlans().length >= 1);
    } finally {
      resetDbInstanceForTest();
      for (const suffix of ["", "-wal", "-shm"]) {
        const f = `${freshAbs}${suffix}`;
        if (fs.existsSync(f)) {
          fs.rmSync(f, { force: true });
        }
      }
      process.env.DATABASE_PATH = activePath;
      resetDbInstanceForTest();
      getDb();
    }
  });

  it("18. Tuzilmali Telegram caption tahlili, file_unique_id dublikat aniqlash va kengaytirilgan katalog qidiruvi", () => {
    const rawCaption =
      "🎬 Nomi: Doktor Kim (Doctor Who) 🇺🇿 O'zbek tilida ✏️ Yosh chegarasi: 12+ 🎥 Janri: (Sarguzasht fantastika) @Kino_pro_robot";
    const parsed = parseStructuredMovieCaption(rawCaption);
    assert.equal(parsed.title, "Doktor Kim");
    assert.equal(parsed.originalTitle, "Doctor Who");
    assert.equal(parsed.genre, "Sarguzasht fantastika");
    assert.match(parsed.language || "", /O['‘’]zbek tilida/i);

    const saved = smartUpsertMovieOrPart({
      rawTitleOrCaption: rawCaption,
      categoryId: "kino",
      telegramFileId: "VID_DOC_WHO",
      fileUniqueId: "uniq_doc_who_1",
      actorName: "Founder",
    });
    assert.equal(saved.movie.title, "Doktor Kim");
    assert.equal(saved.movie.originalTitle, "Doctor Who");

    // Attach an episode with its own file_unique_id and check duplicate finder across both tables
    addSeriesEpisode({
      movieId: saved.movie.id,
      season: 1,
      episodeNumber: 2,
      title: "2-qism",
      videoFileId: "VID_DOC_WHO_EP2",
      fileUniqueId: "uniq_doc_who_ep2",
      durationMin: 45,
    });

    const dupMovie = findContentByFileUniqueId("uniq_doc_who_1");
    assert.ok(dupMovie);
    assert.equal(dupMovie.kind, "movie");
    assert.equal(dupMovie.movie.id, saved.movie.id);

    const dupEp = findContentByFileUniqueId("uniq_doc_who_ep2");
    assert.ok(dupEp);
    assert.equal(dupEp.kind, "episode");
    assert.equal(dupEp.episode?.episodeNumber, 2);

    // Search matches partial title, English title, genre, and slight typo
    assert.ok(searchCatalogMovies("Doktor Kim", false).some((m) => m.id === saved.movie.id));
    assert.ok(searchCatalogMovies("Doctor Who", false).some((m) => m.id === saved.movie.id));
    assert.ok(searchCatalogMovies("Sarguzasht", false).some((m) => m.id === saved.movie.id));
    assert.ok(searchCatalogMovies("Doktr Kim", false).some((m) => m.id === saved.movie.id));
  });

  it("19. 1..150 qismlar tartibi, keyinroq topilgan 3-qismni joyiga tushiriş va 1-7 / 2x5 (10/sahifa) menyu tuzilmasi", () => {
    // 1. Out-of-order insert + missing 3rd episode inserted later slots strictly at index 3
    const orderedMovie = upsertMovie({
      code: "9940",
      title: "Tartib Seriali",
      categoryId: "kino",
      genre: "Ekşn",
      year: 2026,
      durationMin: 45,
      quality: "1080p HD",
      language: "Özbek tilida",
      accessTier: "free",
      description: "Qism tartibi testi",
    });

    for (const epNum of [5, 1, 4, 2]) {
      smartUpsertMovieOrPart({
        rawTitleOrCaption: `Tartib Seriali ${epNum}-qism`,
        parentMovieId: orderedMovie.id,
        targetSeason: 1,
        targetEpisodeNumber: epNum,
        telegramFileId: `VID_ORD_${epNum}`,
        fileUniqueId: `uniq_ord_${epNum}`,
      });
    }
    assert.deepEqual(
      getEpisodes(orderedMovie.id, true).map((e) => e.episodeNumber),
      [1, 2, 4, 5]
    );

    // 4 days later, missing 3-qism is uploaded into its slot
    smartUpsertMovieOrPart({
      rawTitleOrCaption: "Tartib Seriali 3-qism",
      parentMovieId: orderedMovie.id,
      targetSeason: 1,
      targetEpisodeNumber: 3,
      telegramFileId: "VID_ORD_3",
      fileUniqueId: "uniq_ord_3",
    });
    assert.deepEqual(
      getEpisodes(orderedMovie.id, true).map((e) => e.episodeNumber),
      [1, 2, 3, 4, 5]
    );

    // Compact layout check for <= 7 parts
    for (const epNum of [6, 7]) {
      addSeriesEpisode({
        movieId: orderedMovie.id,
        season: 1,
        episodeNumber: epNum,
        title: `${epNum}-qism`,
        videoFileId: `VID_ORD_${epNum}`,
        durationMin: 45,
      });
    }
    const compactPayload = buildEpisodesMenuPayload(orderedMovie, 1, 1, true);
    assert.equal(compactPayload.layoutMode, "compact_1_7");
    assert.equal(compactPayload.totalPages, 1);

    // 2. Large 150-episode movie: batchAddEpisodes accepts 150 items & menu renders 10/page in 2x5 rows
    const megaMovie = upsertMovie({
      code: "9950",
      title: "Kattta Doston 150",
      categoryId: "kino",
      genre: "Tarixiy",
      year: 2026,
      durationMin: 40,
      quality: "1080p HD",
      language: "Özbek tilida",
      accessTier: "free",
      description: "150 qismli film",
    });
    const batchItems = Array.from({ length: 150 }, (_, idx) => ({
      episodeNumber: idx + 1,
      title: `${idx + 1}-qism`,
      videoFileId: `VID_MEGA_${idx + 1}`,
    }));
    const batchOut = batchAddEpisodes({
      movieId: megaMovie.id,
      defaultSeason: 1,
      items: batchItems,
    });
    assert.equal(batchOut.added.length, 150);

    const page1 = buildEpisodesMenuPayload(megaMovie, 1, 1, true);
    assert.equal(page1.layoutMode, "grid_2x5_10");
    assert.equal(page1.totalPages, 15);
    assert.deepEqual(
      page1.inline_keyboard[0].map((b) => b.text),
      ["1", "2", "3", "4", "5"]
    );
    assert.deepEqual(
      page1.inline_keyboard[1].map((b) => b.text),
      ["6", "7", "8", "9", "10"]
    );

    const page2 = buildEpisodesMenuPayload(megaMovie, 1, 2, true);
    assert.equal(page2.page, 2);
    assert.deepEqual(
      page2.inline_keyboard[0].map((b) => b.text),
      ["11", "12", "13", "14", "15"]
    );
    assert.deepEqual(
      page2.inline_keyboard[1].map((b) => b.text),
      ["16", "17", "18", "19", "20"]
    );

    // Bulk import accepts > 100 distinct movies (up to 200)
    const bulkList = Array.from({ length: 120 }, (_, i) => ({
      title: `Ommaviy Film #${i + 1}`,
      genre: "Drama",
      year: 2026,
    }));
    const bulkInserted = bulkImportMovies(bulkList, "kino", undefined, "Founder");
    assert.equal(bulkInserted.length, 120);
  });

  it("20. Köriş tarixi jadvali, keyingi qismga aqlli 'Davom ettiriş' va ID/@username qidiruvi", () => {
    const watchUser = 881122334;
    upsertUser(watchUser, "Tomoşabin", "tomoshabin_uz");

    const foundByHandle = findUserByIdOrUsername("@tomoshabin_uz");
    assert.ok(foundByHandle);
    assert.equal(foundByHandle.id, watchUser);

    const foundById = findUserByIdOrUsername(String(watchUser));
    assert.ok(foundById);
    assert.equal(foundById.username, "@tomoshabin_uz");

    const megaMovie = getMovies(true).find((m) => m.code === "9950")!;
    const ep3 = getEpisodes(megaMovie.id, true).find((e) => e.episodeNumber === 3)!;
    const ep4 = getEpisodes(megaMovie.id, true).find((e) => e.episodeNumber === 4)!;

    recordWatchHistory(watchUser, megaMovie.code, megaMovie.title, megaMovie.categoryId, ep3.code);
    const enriched = getEnrichedWatchHistory(watchUser, 1, 8);
    assert.equal(enriched.total, 1);
    assert.equal(enriched.items[0].watchedEpisode?.episodeNumber, 3);
    assert.equal(enriched.items[0].nextEpisode?.episodeNumber, 4);
    assert.equal(enriched.items[0].continueCallbackData, `watch:${ep4.code}`);
    assert.match(enriched.items[0].continueLabel, /4-qism/);
  });

  it("21. Majburiy obuna kanallari boshqaruvi, Premium beriş/bekor qiliş va Founder maxfiyligi", () => {
    const ch = upsertSponsorChannel({
      name: "Rasmiy Kino Kanal",
      username: "@rasmiy_kino_sinov",
      isActive: true,
      actorName: "Founder",
    });
    assert.equal(getChannels().some((c) => c.id === ch.id), true);

    const toggled = upsertSponsorChannel({
      id: ch.id,
      name: ch.name,
      username: ch.username,
      isActive: false,
      actorName: "Founder",
    });
    assert.equal(toggled.isActive, false);

    deleteSponsorChannel(ch.id, "Founder");
    assert.equal(getChannels().some((c) => c.id === ch.id), false);

    // VIP grant and revoke flow
    const vipTarget = 881122334;
    grantPremium(vipTarget, "vip-30", "Owner");
    const activeVip = getActivePremiumForUser(vipTarget);
    assert.ok(activeVip);
    assert.equal(activeVip.planId, "vip-30");

    revokePremium(vipTarget, "Owner");
    assert.equal(getActivePremiumForUser(vipTarget), null);

    // Founder remains strictly hidden from Owner/Admin team lists
    const visibleToOwner = getVisibleTeamMembers("owner");
    assert.equal(visibleToOwner.some((m) => m.role === "founder"), false);
    assert.equal(visibleToOwner.some((m) => m.telegramUserId === 8744954482), false);
  });

  it("22. Aqlli kategoriya (<=10 kino, >10 serial, multfilm saqlanişi), caption tozalash, /add link va ixcham menyu", () => {
    // 1. Messy captions from real channels merge parts of the same title while keeping numbered sequels separate
    const j1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "«Jodugar» O'zbek Tilida (1 qism)",
      categoryId: "serial",
      telegramFileId: "VID_JOD_1",
      fileUniqueId: "uniq_jod_1",
      actorName: "Owner",
    });
    const j2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Jodugar 🎞 Sifat: FUL HD (1080P) O'zbek tilida 3-mavsum (5-qism)",
      categoryId: "serial",
      telegramFileId: "VID_JOD_5",
      fileUniqueId: "uniq_jod_5",
      actorName: "Owner",
    });
    const j3 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Jodugar (8 qism)",
      categoryId: "serial",
      telegramFileId: "VID_JOD_8",
      fileUniqueId: "uniq_jod_8",
      actorName: "Owner",
    });

    assert.equal(j1.movie.id, j2.movie.id);
    assert.equal(j1.movie.id, j3.movie.id);
    const jodugarMovie = getMovies(true).find((m) => m.id === j1.movie.id)!;
    assert.equal(jodugarMovie.title, "Jodugar");
    assert.equal(jodugarMovie.categoryId, "serial"); // Explicit 3-mavsum / serial stays in Serial!

    // Distinct Transformerlar films remain separate with clean titles
    const t0 = smartUpsertMovieOrPart({
      rawTitleOrCaption: 'PREMYERA; Transformerlar: MUQADDIMA" (O\'zbek tilida) [720p]',
      categoryId: "kino",
      telegramFileId: "VID_TR_0",
      fileUniqueId: "uniq_tr_0",
    });
    const t1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: 'PREMYERA; Transformerlar 1" (O\'zbek tilida) [480p] (6 qism)',
      categoryId: "kino",
      telegramFileId: "VID_TR_1",
      fileUniqueId: "uniq_tr_1",
    });
    const t6 = smartUpsertMovieOrPart({
      rawTitleOrCaption: 'PREMYERA; Transformerlar 6" (O\'zbek tilida) [720p]',
      categoryId: "kino",
      telegramFileId: "VID_TR_6",
      fileUniqueId: "uniq_tr_6",
    });
    // Universal franchise & sequel grouping: Transformerlar: Muqaddima, 1 & 6 merge under Transformerlar
    assert.equal(t0.movie.id, t1.movie.id);
    assert.equal(t1.movie.id, t6.movie.id);
    assert.equal(getMovies(true).find((m) => m.id === t1.movie.id)?.title, "Transformerlar");
    assert.equal(t0.movie.categoryId, "kino");
    assert.equal(t6.movie.categoryId, "kino");

    const tristan = parseStructuredMovieCaption(
      "Tristan va Izolda O'zbek tilida 🎞 Sifat: HD 480p 🎬 Janri: Melodrama"
    );
    assert.equal(tristan.title, "Tristan va Izolda");
    assert.equal(tristan.genre, "Melodrama");

    // 2. Threshold check: 1..10 -> kino, 11th part -> promotes to serial; multfilm stays multfilm even at 12 parts
    for (let ep = 1; ep <= 10; ep++) {
      smartUpsertMovieOrPart({
        rawTitleOrCaption: `Sinov Doston ${ep}-qism`,
        categoryId: "kino",
        telegramFileId: `VID_DOST_${ep}`,
        fileUniqueId: `uniq_dost_${ep}`,
      });
    }
    const atTen = getMovies(true).find((m) => m.title === "Sinov Doston")!;
    assert.equal(atTen.categoryId, "kino");

    smartUpsertMovieOrPart({
      rawTitleOrCaption: "Sinov Doston 11-qism",
      categoryId: "kino",
      telegramFileId: "VID_DOST_11",
      fileUniqueId: "uniq_dost_11",
    });
    const atEleven = getMovies(true).find((m) => m.id === atTen.id)!;
    assert.equal(atEleven.categoryId, "serial");

    assert.equal(
      resolveSmartCategoryId({
        rawText: "Kung Fu Panda multfilm",
        requestedCategoryId: "serial",
        episodesCount: 15,
      }),
      "multfilm"
    );

    // 3. /add administrator username binding & placeholder @admin removal
    updateBotSettings({ supportUsername: "@admin" });
    const ownerMember = getVisibleTeamMembers("owner").find((m) => m.role === "owner");
    if (ownerMember) {
      updateStaffUsername(ownerMember.telegramUserId, "@cinerova_owner_real");
      assert.equal(getPublicAdminSupportHandle(), "@cinerova_owner_real");
      const contactBtn = buildAdminContactButton();
      assert.equal(contactBtn.url, "https://t.me/cinerova_owner_real");
    }

    // Fallback when no real handle exists uses in-bot callback (never https://t.me/admin)
    assert.equal(getPublicAdminSupportHandle("@admin").includes("admin"), false);
    const noHandleBtn = buildAdminContactButton("@admin");
    if (noHandleBtn.url) {
      assert.equal(noHandleBtn.url.endsWith("/admin"), false);
    }

    // 4. Compact reply keyboard: 3 core user rows (6 buttons) + 1 staff row (plus any dynamic AI pages)
    const userKb = buildMainReplyKeyboard(false);
    const staffKb = buildMainReplyKeyboard(true);
    assert.deepEqual(
      userKb.keyboard.slice(0, 3).map((row) => row.map((b) => b.text)),
      [
        ["🎬 Katalog", "🔎 Qidiriş"],
        ["❤️ Sevimlilar", "📜 Köriş tarixi"],
        ["👑 Premium", "👤 Profil va Aloqa"],
      ]
    );
    assert.equal(staffKb.keyboard.length, userKb.keyboard.length + 1);
    assert.equal(staffKb.keyboard[staffKb.keyboard.length - 1][0].text, "🛡 Boşqaruv paneli");
  });

  it("23. Owner/Admin qidiruvi (foundInDb), @username orqali tayinlaş va darhol panel tugmasi körinişi", () => {
    // 1. Register real Telegram user (@rstamovicc -> 8795101322)
    upsertUser(8795101322, "Rustamovch", "rstamovicc");

    // 2. Real @username lookup and real ID report foundInDb: true; mistyped ID reports foundInDb: false
    const byHandle = findUserByIdOrUsername("@rstamovicc");
    assert.ok(byHandle);
    assert.equal(byHandle.id, 8795101322);
    assert.equal(byHandle.foundInDb, true);

    const byRealId = findUserByIdOrUsername("8795101322");
    assert.ok(byRealId);
    assert.equal(byRealId.foundInDb, true);

    const byMistypedId = findUserByIdOrUsername("8744954483");
    assert.ok(byMistypedId);
    assert.equal(byMistypedId.foundInDb, false);

    // 3. Transferring Owner to 8795101322 updates staff lookup + ReplyKeyboard immediately
    transferOwnership({
      actorId: 8744954482,
      actorRole: "founder",
      actorName: "Tizim",
      targetTelegramUserId: byHandle.id,
      targetName: byHandle.name,
      targetUsername: byHandle.username,
      demotePreviousTo: "user",
    });

    const newOwnerStaff = getTeamMemberByTelegramId(8795101322);
    assert.ok(newOwnerStaff);
    assert.equal(newOwnerStaff.role, "owner");

    const ownerKb = buildMainReplyKeyboard(Boolean(newOwnerStaff));
    assert.equal(
      ownerKb.keyboard.some((row) => row.some((b) => b.text === "🛡 Boşqaruv paneli")),
      true
    );

    // 4. Adding and removing an admin keeps users.role in sync
    const existingAdmins = getTeamMembers().filter((m) => m.role === "admin");
    if (existingAdmins.length >= 5) {
      removeTeamMemberById(existingAdmins[0].id, "Tizim");
    }
    upsertUser(771122334, "Rustam", "rustam_adm");
    const adm = addOrUpdateTeamMember({
      name: "Rustam Admin",
      telegramUserId: 771122334,
      role: "admin",
      actorName: "Tizim",
    });
    assert.equal(getUserById(771122334)?.role, "admin");
    removeTeamMemberById(adm.id, "Owner");
    assert.equal(getTeamMemberByTelegramId(771122334), null);
    assert.equal(getUserById(771122334)?.role, "user");
  });

  it("24. Katalog tugmalarida faqat toza film nomi (kodsiz va yilsiz) hamda originalTitle ajratilişi", () => {
    const parsed = parseStructuredMovieCaption(
      "🎬 Nomi: Doktor Kim (Doctor Who) (2005)\n🇺🇿 O'zbek tilida\n🎥 Janri: (Sarguzasht fantastika)"
    );
    assert.equal(parsed.title, "Doktor Kim");
    assert.equal(parsed.originalTitle, "Doctor Who");
    assert.equal(parsed.year, 2005);

    const up = smartUpsertMovieOrPart({
      rawTitleOrCaption: "🎬 Nomi: Doktor Kim (Doctor Who) (2005)\n🇺🇿 O'zbek tilida",
      categoryId: "kino",
      telegramFileId: "VID_DR_WHO",
      fileUniqueId: "uniq_dr_who",
    });
    assert.equal(up.movie.title, "Doktor Kim");
    assert.equal(up.movie.originalTitle, "Doctor Who");
    assert.equal(
      formatCatalogMovieButtonLabel({ title: up.movie.title, accessTier: "free" }),
      "Doktor Kim"
    );
    assert.equal(
      formatCatalogMovieButtonLabel({ title: "Doktor Kim (Doctor Who)", accessTier: "vip" }),
      "Doktor Kim"
    );

    // Search works for both Uzbek title and separated originalTitle
    assert.ok(searchCatalogMovies("Doctor Who").some((m) => m.id === up.movie.id));
    assert.ok(searchCatalogMovies("Doktor Kim").some((m) => m.id === up.movie.id));
  });

  it("25. Tizim xatosida bot egasini topiş/udalet, 2-tomonlama xabar marşruti va bot muddatini tölov + referal bilan uzaytiriş", () => {
    const ownerId = 909100200;
    upsertUser(ownerId, "BotEgasi", "bot_egasi_uz");

    // 1. Personal bot error matching (including username-based matching & clean deletion)
    const brokenBot = createPersonalBotRecord({
      ownerUserId: ownerId,
      ownerName: "BotEgasi (@bot_egasi_uz)",
      botName: "Test Yaroqsiz Bot",
      botUsername: "@test_maxsus_sinov_bot",
      rawToken: "987654321:AABrokenTestTokenForUnitVerificationOnly123",
    });
    updatePersonalBotRuntimeStatus(brokenBot.id, "invalid_token", "401 Unauthorized");
    const errItem = recordBotError({
      botId: brokenBot.id,
      module: "personal_bot",
      errorCode: "401_UNAUTHORIZED",
      message: `${brokenBot.botUsername} tokeni bekor qilingan yoki yaroqsiz`,
      severity: "high",
    });

    const match = findPersonalBotForError(errItem);
    assert.ok(match.bot);
    assert.equal(match.bot.id, brokenBot.id);
    assert.ok(match.ownerUser);
    assert.equal(match.ownerUser.id, ownerId);
    assert.equal(match.ownerUser.username, "@bot_egasi_uz");

    deletePersonalBotRecord(brokenBot.id, null, true);
    resolveBotErrorsByBotId(brokenBot.id, "Tizim", brokenBot.botUsername);
    assert.equal(getPersonalBots().some((b) => b.id === brokenBot.id), false);
    assert.equal(
      getBotErrors(20).filter((e) => e.botId === brokenBot.id && e.status !== "resolved").length,
      0
    );

    // 2. Two-way support messaging route persistence (for button reply & Telegram swipe-reply)
    const routeStaffToUser = saveSupportRoute({
      chatId: ownerId,
      botMessageId: 445566,
      staffUserId: 8795101322,
      userId: ownerId,
      direction: "staff_to_user",
    });
    const byToken = getSupportRouteByToken(routeStaffToUser.token);
    assert.ok(byToken);
    assert.equal(byToken.staffUserId, 8795101322);
    assert.equal(byToken.userId, ownerId);

    const byReplyMsg = findSupportRouteByMessage(ownerId, 445566);
    assert.ok(byReplyMsg);
    assert.equal(byReplyMsg.direction, "staff_to_user");
    assert.equal(byReplyMsg.staffUserId, 8795101322);

    // 3. Personal bot renewal via Payment (botext:<botId>:<days>) — wakes expired bot + prevents double approval
    const extBot = createPersonalBotRecord({
      ownerUserId: ownerId,
      ownerName: "BotEgasi (@bot_egasi_uz)",
      botName: "Faol Kino Bot",
      botUsername: "@faol_kino_sinov_bot",
      rawToken: "112233445:AAGoodTestTokenForExtensionFlow1234567890",
    });
    const pastTime = Date.now() - 86400_000;
    getDb()
      .prepare("UPDATE platform_bots SET expires_at = ?, is_active = 0, status_state = 'expired' WHERE id = ?")
      .run(pastTime, extBot.id);

    const payPlan = BOT_EXTENSION_PLANS[0]; // +30 days
    const payRec = createPayment({
      userId: ownerId,
      userName: "BotEgasi (@bot_egasi_uz)",
      planId: `botext:${extBot.id}:${payPlan.days}`,
      planName: `${extBot.botUsername} (${payPlan.name})`,
      amountUzs: payPlan.priceUzs,
      paymentMethod: "Karta",
      receiptNote: "Chek #TEST-BOTEXT",
    });
    const approved = updatePaymentStatus(payRec.id, "approved", "Owner");
    assert.equal(approved?.status, "approved");

    const afterPayBot = getPersonalBots().find((b) => b.id === extBot.id)!;
    assert.equal(afterPayBot.isActive, true);
    assert.equal(afterPayBot.statusState, "running");
    assert.ok(afterPayBot.expiresAt >= Date.now() + 29 * 86400_000);

    // Idempotent second approval does not extend twice
    updatePaymentStatus(payRec.id, "approved", "Owner");
    const afterSecondApprove = getPersonalBots().find((b) => b.id === extBot.id)!;
    assert.equal(afterSecondApprove.expiresAt, afterPayBot.expiresAt);

    // 4. Personal bot renewal via Referrals — credits, atomic deduction, and double-spend protection
    upsertUser(909100201, "Ref1", "ref_friend_1", ownerId);
    upsertUser(909100202, "Ref2", "ref_friend_2", ownerId);
    upsertUser(909100203, "Ref3", "ref_friend_3", ownerId);

    const balBefore = getUserReferralBalance(ownerId);
    assert.equal(balBefore.totalReferrals, 3);
    assert.equal(balBefore.availableReferrals, 3);

    // Unauthorized user cannot spend owner's referrals on owner's bot
    const unauth = redeemReferralsForBotExtension({
      userId: 909100201,
      botId: extBot.id,
      tierId: BOT_REFERRAL_TIERS[0].id,
    });
    assert.equal(unauth.ok, false);

    // Authorized owner redeems 3 referrals for +15 days
    const redeemed = redeemReferralsForBotExtension({
      userId: ownerId,
      botId: extBot.id,
      tierId: BOT_REFERRAL_TIERS[0].id,
    });
    assert.equal(redeemed.ok, true);
    assert.equal(redeemed.remainingReferrals, 0);
    assert.ok(redeemed.bot!.expiresAt >= afterPayBot.expiresAt + 14 * 86400_000);

    // Second redemption with 0 remaining referrals is rejected atomically
    const doubleSpend = redeemReferralsForBotExtension({
      userId: ownerId,
      botId: extBot.id,
      tierId: BOT_REFERRAL_TIERS[0].id,
    });
    assert.equal(doubleSpend.ok, false);
    assert.equal(getUserReferralBalance(ownerId).availableReferrals, 0);
  });

  it("26. Begona @link/havolalarni @CINEROVA_Bot bilan almashtirish va link bo‘lmasa ham avtomatik qo‘shish", () => {
    updateBotSettings({ botUsername: "@CINEROVA_Bot" });

    // 1. Replaces screenshot caption @Kino_pro_robot cleanly with @CINEROVA_Bot
    const docWhoDesc =
      "🎬 Nomi: Doktor Kim (Doctor Who) 🇺🇿 O'zbek tilida ✏️ Yosh chegarasi: 12+ 🎥 Janri: (Sarguzasht fantastika) @Kino_pro_robot — yuqori sifatli o‘zbekcha film.";
    const rewrittenDocWho = rewriteBotMentionsAndLinks(docWhoDesc, "@CINEROVA_Bot", true);
    assert.equal(rewrittenDocWho.includes("@Kino_pro_robot"), false);
    assert.ok(rewrittenDocWho.includes("@CINEROVA_Bot — yuqori sifatli o‘zbekcha film."));

    // 2. Replaces mixed t.me, telegram.me, https:// links & multiple @handles without duplicating @CINEROVA_Bot
    const mixedLinks =
      "Yangi kino! Kanal: https://t.me/boshqa_kanal | t.me/kinolar_uz | telegram.me/hd_kino | https://example.com/watch @rival_bot_1 @rival_bot_2";
    const rewrittenMixed = rewriteBotMentionsAndLinks(mixedLinks, "@CINEROVA_Bot", true);
    assert.equal(/boshqa_kanal|kinolar_uz|hd_kino|example\.com|rival_bot/i.test(rewrittenMixed), false);
    assert.ok(rewrittenMixed.includes("@CINEROVA_Bot"));

    // 3. Automatically appends @CINEROVA_Bot when no handle/link exists (without duplicating 'yuqori sifatli')
    const plainDesc = "Ajoyib sarguzasht va fantastik film, barcha oila a’zolari uchun.";
    const plainWithFooter = rewriteBotMentionsAndLinks(plainDesc, "@CINEROVA_Bot", true);
    assert.match(plainWithFooter, /@CINEROVA_Bot — yuqori sifatli o‘zbekcha film\.$/);

    const qualityPlain = "Zo‘r film — yuqori sifatli o‘zbekcha tarjima.";
    const qualityWithFooter = rewriteBotMentionsAndLinks(qualityPlain, "@CINEROVA_Bot", true);
    assert.match(qualityWithFooter, /@CINEROVA_Bot$/);
    assert.equal((qualityWithFooter.match(/yuqori sifatli/gi) || []).length, 1);

    // 4. upsertMovie & addSeriesEpisode sanitize stored descriptions/captions
    const savedMovie = upsertMovie(
      {
        code: "99601",
        title: "Doktor Kim Sinov",
        categoryId: "kino",
        genre: "Fantastika",
        year: 2025,
        durationMin: 54,
        quality: "1080p HD",
        language: "O‘zbek tilida",
        accessTier: "free",
        description: docWhoDesc,
        caption: "Tomosha: https://t.me/begona_kino_bot",
      },
      "Founder"
    );
    assert.equal(savedMovie.description.includes("@Kino_pro_robot"), false);
    assert.ok(savedMovie.description.includes("@CINEROVA_Bot"));
    assert.equal((savedMovie.caption || "").includes("begona_kino_bot"), false);
    assert.ok((savedMovie.caption || "").includes("@CINEROVA_Bot"));

    const savedNoLinkMovie = upsertMovie(
      {
        code: "99602",
        title: "Oddiy Tavsifli Kino",
        categoryId: "kino",
        genre: "Drama",
        year: 2026,
        durationMin: 95,
        quality: "1080p HD",
        language: "O‘zbek tilida",
        accessTier: "free",
        description: "Tavsifda umuman havola yozilmagan.",
      },
      "Founder"
    );
    assert.ok(savedNoLinkMovie.description.includes("@CINEROVA_Bot"));

    const savedEp = addSeriesEpisode({
      movieId: savedNoLinkMovie.id,
      season: 1,
      episodeNumber: 1,
      title: "1-qism",
      caption: "Yuklandi: @begona_serial_kanali",
      videoFileId: "VID_EP_SANITIZE_1",
      durationMin: 45,
    });
    assert.equal((savedEp.caption || "").includes("@begona_serial_kanali"), false);
    assert.ok((savedEp.caption || "").includes("@CINEROVA_Bot"));

    // 5. buildMovieInfoCaption enforces @CINEROVA_Bot even under Telegram 1024-char limit, plus personal bot override
    const longDescMovie = {
      ...savedNoLinkMovie,
      description: `${"Uzoq matn tavsifi ".repeat(85)} https://t.me/begona_link`,
    };
    const tgCaption = buildMovieInfoCaption(longDescMovie, undefined, "@CINEROVA_Bot");
    assert.ok(tgCaption.length <= 1024);
    assert.equal(tgCaption.includes("begona_link"), false);
    assert.ok(tgCaption.includes("@CINEROVA_Bot"));

    const personalCaption = buildMovieInfoCaption(savedMovie, undefined, "@shaxsiy_kino_bot");
    assert.ok(personalCaption.includes("@shaxsiy_kino_bot"));
    assert.equal(personalCaption.includes("@Kino_pro_robot"), false);
  });

  it("27. Premyera tugmasi olib tashlanadi; Yangilar (3 kun + info + video) va Eng maşhurlar (oylik + körişlar soni) alohida kategoriya bölib išlaydi", () => {
    // 1. Katalog categories payload contains Yangilar & Eng maşhurlar and NO Premyeralar
    const catalogPayload = buildCatalogCategoriesPayload();
    const flatButtons = catalogPayload.inline_keyboard.flat();
    assert.equal(
      flatButtons.some((b) => /premyera/i.test(b.text) || b.callback_data === "menu:premieres"),
      false
    );
    assert.ok(flatButtons.some((b) => b.callback_data === "cat:recent_3d" && /Yangilar/i.test(b.text)));
    assert.ok(flatButtons.some((b) => b.callback_data === "cat:popular_month" && /Eng maşhurlar/i.test(b.text)));

    // 2. Recent movies filter strictly keeps last 3 days and excludes 4+ day old movies
    const nowTs = Date.now();
    const mFresh = upsertMovie(
      {
        code: "99701",
        title: "Yangi 3 Kunlik Kino",
        categoryId: "kino",
        genre: "Ekşn",
        year: 2026,
        durationMin: 112,
        quality: "1080p HD",
        language: "O‘zbek tilida",
        accessTier: "free",
        telegramFileId: "VID_FRESH_3D",
        description: "Bugun qo‘shilgan eng yangi film.",
      },
      "Founder"
    );
    const mOld = upsertMovie(
      {
        code: "99702",
        title: "Eski 5 Kunlik Kino",
        categoryId: "kino",
        genre: "Drama",
        year: 2024,
        durationMin: 98,
        quality: "1080p HD",
        language: "O‘zbek tilida",
        accessTier: "free",
        telegramFileId: "VID_OLD_5D",
        description: "5 kun oldin qo‘shilgan film.",
      },
      "Founder"
    );
    getDb()
      .prepare("UPDATE movies SET created_at = ? WHERE id = ?")
      .run(nowTs - 5 * 86_400_000, mOld.id);

    const recent3d = getRecentMoviesLastDays(3, nowTs);
    assert.ok(recent3d.some((m) => m.id === mFresh.id));
    assert.equal(recent3d.some((m) => m.id === mOld.id), false);

    const recentPayload = buildRecentMoviesPayload(1, nowTs, "@CINEROVA_Bot");
    assert.match(recentPayload.text, /Yangi 3 Kunlik Kino/);
    assert.match(recentPayload.text, /99701/);
    assert.equal(recentPayload.text.includes("#99701"), false);
    assert.equal(recentPayload.text.includes("Eski 5 Kunlik Kino"), false);
    assert.ok(
      recentPayload.inline_keyboard
        .flat()
        .some((b) => b.callback_data === "movie:99701" && b.text === "Yangi 3 Kunlik Kino")
    );

    // 3. Monthly popular movies rank by current month views, show view count, and reset automatically each month
    incrementMovieView("99701", "2026-12");
    incrementMovieView("99701", "2026-12");
    incrementMovieView("99701", "2026-12");
    incrementMovieView("99702", "2026-12");

    const decPopular = getMonthlyPopularMovies("2026-12", 20);
    const decFresh = decPopular.find((x) => x.movie.code === "99701")!;
    const decOld = decPopular.find((x) => x.movie.code === "99702")!;
    assert.ok(decFresh && decOld);
    assert.equal(decFresh.monthlyViews, 3);
    assert.equal(decOld.monthlyViews, 1);

    const decPayload = buildMonthlyPopularPayload(1, "2026-12");
    assert.match(decPayload.text, /2026-Dekabr oyi/);
    assert.match(decPayload.text, /👁 <b>3<\/b>/);
    assert.ok(
      decPayload.inline_keyboard
        .flat()
        .some((b) => b.callback_data === "movie:99701" && b.text === "Yangi 3 Kunlik Kino")
    );

    // Month rollover -> 2027-01 starts cleanly empty, then tracks independently
    const janEmpty = buildMonthlyPopularPayload(1, "2027-01");
    assert.equal(janEmpty.total, 0);
    incrementMovieView("99702", "2027-01");
    const janAfter = buildMonthlyPopularPayload(1, "2027-01");
    assert.equal(janAfter.total, 1);
    assert.equal(janAfter.items[0].movie.code, "99702");
    assert.equal(janAfter.items[0].monthlyViews, 1);
  });

  it("28. Katalog buyurtma dublikati yo‘q, Boşqaruv paneli toza, Buyurtmalar SMS + Atvet, Owner almaştiriş/öçiriş va oddiy /add username işlaydi", () => {
    // 1. Katalog must NOT duplicate the Buyurtma button (lives once in Profil va Aloqa)
    const catButtons = buildCatalogCategoriesPayload().inline_keyboard.flat();
    assert.equal(
      catButtons.some((b) => b.callback_data === "start_request"),
      false
    );

    // 2. Boşqaruv paneli must NOT contain cluttered Buyurtmalar or generic Foydalanuvçiga yoziş buttons
    const adminPanel = buildAdminHomePayload(8744954482);
    assert.ok(adminPanel);
    const panelButtons = adminPanel.inline_keyboard.flat();
    assert.equal(
      panelButtons.some((b) => b.callback_data === "adm:requests" || b.callback_data === "adm:msg_user"),
      false
    );
    assert.ok(panelButtons.some((b) => b.callback_data === "adm:errors"));

    // 3. Movie order produces instant SMS payload with Reply (Atvet), Done, Reject buttons & supports rejected status
    upsertUser(99001122, "Akmal", "akmal_test");
    const req = addMovieRequest(99001122, "@akmal_test", "Avatar 3");
    assert.equal(req.status, "pending");
    const sms = buildMovieRequestSmsPayload(req, "Akmal (@akmal_test)");
    assert.match(sms.text, /Yangi kino buyurtmasi \(SMS\)/);
    assert.match(sms.text, /Avatar 3/);
    const smsButtons = sms.inline_keyboard.flat();
    assert.ok(smsButtons.some((b) => b.callback_data === `req_reply:${req.id}`));
    assert.ok(smsButtons.some((b) => b.callback_data === `adm_done:${req.id}`));
    assert.ok(smsButtons.some((b) => b.callback_data === `req_rej:${req.id}`));

    updateMovieRequestStatus(req.id, "rejected");
    assert.equal(getMovieRequestById(req.id)?.status, "rejected");
    updateMovieRequestStatus(req.id, "fulfilled");
    assert.equal(getMovieRequestById(req.id)?.status, "fulfilled");

    // 4. Owner protection: adding existing Owner as Admin throws instead of silently stripping Owner role
    upsertUser(99002211, "Owner One", "owner_one");
    upsertUser(99002222, "Owner Two", "owner_two");
    const swappedOwner = transferOwnership({
      actorId: 8744954482,
      actorRole: "founder",
      targetTelegramUserId: 99002211,
      targetName: "Owner One",
      targetUsername: "@owner_one",
    });
    assert.equal(swappedOwner.newOwner.role, "owner");
    assert.throws(
      () =>
        addOrUpdateTeamMember({
          name: "Owner One",
          telegramUserId: 99002211,
          role: "admin",
        }),
      /Owner/i
    );

    // Replace Owner cleanly -> Owner One returns to user, Owner Two becomes Owner
    const swapped2 = transferOwnership({
      actorId: 8744954482,
      actorRole: "founder",
      targetTelegramUserId: 99002222,
      targetName: "Owner Two",
      targetUsername: "@owner_two",
      demotePreviousTo: "user",
    });
    assert.equal(swapped2.newOwner.telegramUserId, 99002222);
    assert.equal(getTeamMemberByTelegramId(99002211), null);
    assert.equal(getUserById(99002211)?.role, "user");

    // 5. /add works by entering ONLY plain username (with or without @)
    const linkRes = updateStaffUsername(99002222, "rustamov_kino");
    assert.equal(linkRes.member.username, "@rustamov_kino");
    assert.equal(getPublicAdminSupportHandle(), "@rustamov_kino");

    // 6. Delete (udalit) Owner cleanly -> removed from team and user role reset to 'user'
    const ownerRec = getTeamMemberByTelegramId(99002222)!;
    removeTeamMemberById(ownerRec.id, "Tizim");
    assert.equal(getTeamMemberByTelegramId(99002222), null);
    assert.equal(getUserById(99002222)?.role, "user");
  });

  it("29. Founder yaşirin rejimi (/founder, /founder off, /founderadd), VIP soni aniqligi, Statistika va AI Yordamçi", async () => {
    // 1. Admin panel formats metrics line-by-line and NEVER exposes adm:stats, fnd:home, or fnd:off
    const founderId = getTrueFounderUserId()!;
    assert.equal(founderId, 8744954482);
    assert.equal(isTrueFounder(founderId), true);
    const adminPanel = buildAdminHomePayload(founderId)!;
    const flatCallbacks = adminPanel.inline_keyboard.flat().map((b) => b.callback_data);
    assert.equal(flatCallbacks.includes("adm:stats"), false);
    assert.equal(flatCallbacks.includes("fnd:home"), false);
    assert.equal(flatCallbacks.includes("fnd:off"), false);
    assert.match(adminPanel.text, /\n👥 Foydalanuvçilar:/);
    assert.match(adminPanel.text, /\n👑 Faol VIP \/ Premium:/);
    assert.match(adminPanel.text, /\n🎬 Kinolar:/);
    assert.match(adminPanel.text, /\n💳 Kutilayotgan tölovlar:/);

    // 2. Main reply keyboard Row 4 has 🤖 AI Yordamçi + 📊 Statistika, Row 5 has 🤖 Şaxsiy bot oçiş (Buyruqlar jadvali moved to blue Menyu)
    const userKb = buildMainReplyKeyboard(false, false);
    const staffKb = buildMainReplyKeyboard(true, false);
    assert.equal(userKb.keyboard[3]?.[0]?.text, "🤖 AI Yordamçi");
    assert.equal(userKb.keyboard[3]?.[1]?.text, "📊 Statistika");
    assert.equal(userKb.keyboard[4]?.[0]?.text, "♟ Öyinlar va Çat");
    assert.equal(userKb.keyboard[4]?.[1]?.text, "🤖 Şaxsiy bot oçiş");
    assert.equal(
      userKb.keyboard.flat().some((b) => /buyruqlar jadvali/i.test(b.text)),
      false
    );
    assert.equal(staffKb.keyboard.length, userKb.keyboard.length + 1);
    assert.ok(staffKb.keyboard.flat().some((b) => b.text === "📊 Statistika"));
    assert.equal(staffKb.keyboard[staffKb.keyboard.length - 1]?.[0]?.text, "🛡 Boşqaruv paneli");

    // 3. VIP count parity: computePlatformStats().premiumUsers === getManagedActiveVipSubscribers().length (excludes Founder)
    grantPremium(founderId, "vip-30", "Founder", false, "Founder test");
    upsertUser(99003311, "Dilşod VIP", "dilshod_vip");
    grantPremium(99003311, "vip-30", "Admin", false, "Bayram sovğasi");
    const managedVips = getManagedActiveVipSubscribers();
    const stats = computePlatformStats();
    assert.equal(stats.premiumUsers, managedVips.length);
    assert.equal(
      managedVips.some((v) => v.userId === founderId),
      false
    );
    const dilshodVip = managedVips.find((v) => v.userId === 99003311);
    assert.ok(dilshodVip);
    assert.match(dilshodVip.vipReason || "", /Bayram sovğasi/);

    // 4. Founder can assign Owner to himself cleanly without error
    const selfOwnerRes = transferOwnership({
      actorId: founderId,
      actorRole: "founder",
      targetTelegramUserId: founderId,
      targetName: "Bek",
      targetUsername: "@Bek_Abdiqodirov",
    });
    assert.equal(selfOwnerRes.newOwner.role, "owner");
    assert.equal(getTeamMemberByTelegramId(founderId)?.role, "owner");
    assert.equal(isFounderElevationActive(founderId), false);

    // 5. Founder stealth role: user / admin (respects assigned permissions) / /founder elevation / /founder off
    setFounderStealthRole({
      founderId,
      role: "admin",
      permissions: { can_movies: true, can_import: false, can_broadcast: false, can_ads: false },
    });
    assert.equal(getTeamMemberByTelegramId(founderId)?.role, "admin");
    assert.equal(hasStaffPermission(founderId, "can_broadcast"), false);
    assert.equal(hasStaffPermission(founderId, "can_movies"), true);

    // Elevate via /founder
    setFounderElevation(founderId, true);
    assert.equal(isFounderElevationActive(founderId), true);
    assert.equal(getTeamMemberByTelegramId(founderId)?.role, "founder");
    assert.equal(hasStaffPermission(founderId, "can_broadcast"), true);

    // Return silently via /founder off
    setFounderElevation(founderId, false);
    assert.equal(isFounderElevationActive(founderId), false);
    assert.equal(getTeamMemberByTelegramId(founderId)?.role, "admin");

    // Stealth as regular user
    setFounderStealthRole({ founderId, role: "user" });
    assert.equal(getTeamMemberByTelegramId(founderId), null);
    assert.equal(isTrueFounder(founderId), true);

    // 6. Transfer True Founder (/founderadd) transfers permanently & restore for cleanup
    upsertUser(99004411, "Yangi Founder", "new_founder");
    assert.throws(
      () =>
        transferTrueFounder({
          actorId: 99004411,
          targetTelegramUserId: founderId,
          targetName: "Bek",
        }),
      /buyruq mavjud emas/i
    );
    const fTransfer = transferTrueFounder({
      actorId: founderId,
      targetTelegramUserId: 99004411,
      targetName: "Yangi Founder",
      targetUsername: "@new_founder",
    });
    assert.equal(fTransfer.newFounder.telegramUserId, 99004411);
    assert.equal(getTrueFounderUserId(), 99004411);
    assert.equal(isTrueFounder(founderId), false);
    assert.equal(isTrueFounder(99004411), true);

    // Restore original founder cleanly so global state remains pristine
    transferTrueFounder({
      actorId: 99004411,
      targetTelegramUserId: founderId,
      targetName: "Asoschi (Founder)",
    });
    assert.equal(getTrueFounderUserId(), founderId);

    // 7. AI Yordamçi image intent + openChatMode Q&A + exported generateAiImage
    assert.equal(detectImageGenerationIntent("Kiberpank şahar rasmini çizing").isImageRequest, true);
    assert.equal(detectImageGenerationIntent("O‘zbekiston poytaxti qaysi?").isImageRequest, false);
    assert.equal(typeof generateAiImage, "function");

    const qaReply = await runUnifiedAiTurn({
      userId: 99003311,
      message: "Menga yaxshi film maslahat ber",
      openChatMode: true,
    });
    assert.ok(qaReply.reply.length > 0);
    assert.equal(qaReply.showExitAiButton, true);
    assert.equal(/katalogda topilmadi/i.test(qaReply.reply), false);
  });

  it("30. Cheksiz yuklash (1-200 tugmalarsiz), AI nom tuzatish (Qasoskorlar), avtomatik bolim tanlash va 10-qism / Aleks serial ogohlantirishi", async () => {
    // 1. Category picker has AI Auto-sort and NO artificial 1-200 / 2-150 limit buttons
    const picker = buildAdminCategoryPickerMarkup();
    const pickerFlat = picker.inline_keyboard.flat();
    assert.ok(pickerFlat.some((b) => b.callback_data === "adm_add_cat:auto"));
    assert.equal(
      pickerFlat.some((b) => /1\s*[–-]\s*200|2\s*[–-]\s*150/i.test(b.text)),
      false
    );

    // 2. Bulk import handles > 200 items freely without capping at 200
    const unlimitedItems = Array.from({ length: 215 }, (_, idx) => ({
      title: `Cheksiz Kino #${idx + 1}`,
      genre: "Ekşn",
      year: 2026,
    }));
    const imported = bulkImportMovies(unlimitedItems, "kino", undefined, "Founder");
    assert.equal(imported.length, 215);

    // 3. Canonical typo normalization & part grouping ("Qasoskırlor" -> "Qasoskorlar", "Doktr kim" -> "Doktor Kim")
    assert.equal(suggestNormalizedMovieTitle("Qasoskırlor").suggestedTitle, "Qasoskorlar");
    assert.equal(suggestNormalizedMovieTitle("Doktr kim").suggestedTitle, "Doktor Kim");

    const qClass1 = await classifyAndNormalizeUploadedMedia({
      rawTitleOrCaption: "Qasoskırlor 1-qism",
      requestedCategoryId: "auto",
      enableWebSearch: false,
    });
    assert.equal(qClass1.canonicalTitle, "Qasoskorlar");
    assert.equal(qClass1.categoryId, "kino");
    assert.equal(qClass1.hasExplicitPart, true);
    assert.equal(qClass1.episodeNumber, 1);

    const q1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: `${qClass1.canonicalTitle} 1-qism`,
      categoryId: qClass1.categoryId,
      forceCategoryId: qClass1.categoryId,
      originalTitle: qClass1.originalTitle,
      telegramFileId: "VID_QASOS_1",
      fileUniqueId: "uniq_qasos_1",
      deferAutoPromoteAbove10: true,
    });
    const q2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: `${qClass1.canonicalTitle} 2-qism`,
      categoryId: "kino",
      telegramFileId: "VID_QASOS_2",
      fileUniqueId: "uniq_qasos_2",
      deferAutoPromoteAbove10: true,
    });
    assert.equal(q1.movie.id, q2.movie.id);
    assert.equal(q1.movie.title, "Qasoskorlar");
    assert.deepEqual(
      getEpisodes(q1.movie.id, true).map((e) => e.episodeNumber),
      [1, 2]
    );

    // 4. Auto-routing multfilm / anime
    const kungFu = await classifyAndNormalizeUploadedMedia({
      rawTitleOrCaption: "Kung Fu Panda 4",
      requestedCategoryId: "auto",
      enableWebSearch: false,
    });
    assert.equal(kungFu.categoryId, "multfilm");

    const naruto = await classifyAndNormalizeUploadedMedia({
      rawTitleOrCaption: "Naruto Shippuden 1-qism anime",
      requestedCategoryId: "auto",
      enableWebSearch: false,
    });
    assert.equal(naruto.mediaKind, "anime");
    assert.equal(naruto.categoryId, "multfilm");

    // 5. "Aleks" uploaded in Kinolar triggers Serial confirmation warning while staying in Kinolar until confirmed
    const aleksClass = await classifyAndNormalizeUploadedMedia({
      rawTitleOrCaption: "Aleks 1-qism",
      requestedCategoryId: "kino",
      enableWebSearch: false,
    });
    assert.equal(aleksClass.isLikelySeries, true);

    const aleks1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: `${aleksClass.canonicalTitle} 1-qism`,
      categoryId: "kino",
      originalTitle: aleksClass.originalTitle,
      telegramFileId: "VID_ALEKS_1",
      fileUniqueId: "uniq_aleks_1",
      deferAutoPromoteAbove10: true,
      aiDetectedSeries: aleksClass.isLikelySeries,
    });
    assert.equal(aleks1.movie.categoryId, "kino");
    assert.equal(aleks1.needsSerialConfirm, true);
    assert.equal(aleks1.serialConfirmReason, "ai_detected_series");

    // Admin declines moving to serial -> stays in Kinolar and suppresses repeated ai_detected_series popup
    setMovieSerialPromptDecision(aleks1.movie.id, "keep_kino");
    const aleks2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Aleks 2-qism",
      categoryId: "kino",
      telegramFileId: "VID_ALEKS_2",
      fileUniqueId: "uniq_aleks_2",
      deferAutoPromoteAbove10: true,
      aiDetectedSeries: true,
    });
    assert.equal(aleks2.movie.categoryId, "kino");
    assert.equal(aleks2.needsSerialConfirm, false);

    // Exceeding 10 parts in Kinolar (11th episode) triggers exceeded_10_parts confirmation instead of silent jump
    for (let ep = 3; ep <= 10; ep++) {
      smartUpsertMovieOrPart({
        rawTitleOrCaption: `Aleks ${ep}-qism`,
        categoryId: "kino",
        telegramFileId: `VID_ALEKS_${ep}`,
        fileUniqueId: `uniq_aleks_${ep}`,
        deferAutoPromoteAbove10: true,
        aiDetectedSeries: true,
      });
    }
    const aleks11 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Aleks 11-qism",
      categoryId: "kino",
      telegramFileId: "VID_ALEKS_11",
      fileUniqueId: "uniq_aleks_11",
      deferAutoPromoteAbove10: true,
      aiDetectedSeries: true,
    });
    assert.equal(aleks11.movie.categoryId, "kino");
    assert.equal(aleks11.needsSerialConfirm, true);
    assert.equal(aleks11.serialConfirmReason, "exceeded_10_parts");

    // Admin clicks "✅ Tasdiqlaş (Serialga ötkaziş)"
    const moved = setMovieCategoryDirect(aleks1.movie.id, "serial", "Founder");
    assert.equal(moved?.categoryId, "serial");
  });

  it("31. # belgisiz tartib raqamlar, Markdown tozalash, universal Muzyurak guruhlash, orqaga navigatsiya, Founder himoyasi/aldamchi javob va VIP/Premium", async () => {
    // 1. Sequential numeric codes without # anywhere
    const cleanBtn = formatCatalogMovieButtonLabel({
      title: "Birinchi Film",
      accessTier: "free",
    });
    assert.equal(cleanBtn.includes("#"), false);
    assert.equal(cleanBtn, "Birinchi Film");
    const sampleCaption = buildMovieInfoCaption(
      {
        id: "tmp-1",
        code: "1",
        title: "Birinchi Film",
        categoryId: "kino",
        genre: "Drama",
        year: 2026,
        durationMin: 100,
        quality: "1080p HD",
        language: "O‘zbek tilida",
        accessTier: "free",
        views: 0,
        description: "Film haqida batafsil tavsif.",
      },
      undefined,
      "@CINEROVA_Bot"
    );
    assert.equal(sampleCaption.includes("#"), false);
    assert.match(sampleCaption, /1/);

    // 2. stripMarkdownArtifacts strips **, *, `, while keeping URLs intact
    const cleaned = stripMarkdownArtifacts(
      "Salom **CINEROVA** `manage_bot_page` *yangi* https://example.com/a_b*c"
    );
    assert.equal(cleaned.includes("**"), false);
    assert.equal(cleaned.includes("`"), false);
    assert.equal(cleaned.includes("*yangi*"), false);
    assert.ok(cleaned.includes("https://example.com/a_b*c"));

    // 3. Universal sequel grouping & @ suffix removal (Muzyurak + Muzyurak 2 @)
    const m1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Muzyurak @cinerova",
      categoryId: "multfilm",
      forceCategoryId: "multfilm",
      telegramFileId: "VID_MUZYURAK_1",
      fileUniqueId: "uniq_muzyurak_1",
    });
    const m2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Muzyurak 2 @",
      categoryId: "multfilm",
      forceCategoryId: "multfilm",
      telegramFileId: "VID_MUZYURAK_2",
      fileUniqueId: "uniq_muzyurak_2",
    });
    assert.equal(m1.movie.id, m2.movie.id);
    assert.equal(m1.movie.title, "Muzyurak");
    assert.equal(m1.movie.title.includes("@"), false);
    assert.deepEqual(
      getEpisodes(m1.movie.id, true).map((e) => e.episodeNumber),
      [1, 2]
    );

    // 4. Stateful navigation back stack returns step by step to exact prior view
    const navKey = "main:test_nav_user";
    clearUserNavStack(navKey);
    pushUserNavRoute(navKey, { kind: "catalog" });
    pushUserNavRoute(navKey, { kind: "category", categoryId: "multfilm", sortBy: "new", page: 1 });
    replaceCurrentNavRoute(navKey, { kind: "category", categoryId: "multfilm", sortBy: "new", page: 2 });
    pushUserNavRoute(navKey, { kind: "movie", code: m1.movie.code });
    assert.deepEqual(popUserNavRoute(navKey), {
      kind: "category",
      categoryId: "multfilm",
      sortBy: "new",
      page: 2,
    });
    assert.deepEqual(popUserNavRoute(navKey), { kind: "catalog" });
    assert.equal(popUserNavRoute(navKey), null);

    // 5. Strict Founder allowlist, stealth role restoration, personal bot isolation & Active Deception
    const primaryFounder = 8744954482;
    assert.equal(isAuthorizedFounderId(primaryFounder), true);
    const secondFounder = 776655443;
    upsertUser(secondFounder, "Ikkinchi Founder", "second_fnd");
    addAuthorizedFounderId(primaryFounder, secondFounder);
    assert.equal(isAuthorizedFounderId(secondFounder), true);

    setFounderStealthRole({
      founderId: secondFounder,
      role: "admin",
      permissions: { can_movies: true, can_import: false, can_broadcast: true, can_ads: false },
    });
    assert.equal(getTeamMemberByTelegramId(secondFounder)?.role, "admin");
    assert.equal(getVisibleTeamMembers("owner").some((m) => m.telegramUserId === secondFounder), false);

    // Stealth Owner role stays hidden from real Owners
    setFounderStealthRole({ founderId: secondFounder, role: "owner" });
    assert.equal(getTeamMemberByTelegramId(secondFounder)?.role, "owner");
    assert.equal(getVisibleTeamMembers("owner").some((m) => m.telegramUserId === secondFounder), false);

    // Stealth VIP role grants VIP tier silently without exposing in staff or managed VIP list
    setFounderStealthRole({ founderId: secondFounder, role: "vip" });
    assert.equal(getTeamMemberByTelegramId(secondFounder), null);
    assert.equal(getUserSubscriptionTier(secondFounder), "vip");
    assert.equal(getManagedActiveVipSubscribers().some((v) => v.userId === secondFounder), false);

    setFounderElevation(secondFounder, true);
    assert.equal(getTeamMemberByTelegramId(secondFounder)?.role, "founder");
    setFounderElevation(secondFounder, false);
    assert.equal(getUserSubscriptionTier(secondFounder), "vip");
    setFounderStealthRole({ founderId: secondFounder, role: "user" });
    removeAuthorizedFounderId(primaryFounder, secondFounder);
    assert.equal(isAuthorizedFounderId(secondFounder), false);

    // Personal bot keyboard hides Founder/bot-creation/Owner clutter
    const childStaffKb = buildMainReplyKeyboard(true, true);
    const flatLabels = childStaffKb.keyboard.flat().map((b) => b.text);
    assert.equal(flatLabels.some((t) => /Şaxsiy bot/i.test(t)), false);
    assert.ok(flatLabels.some((t) => /Statistika/i.test(t)));

    // Unauthorized Owner/Admin asking AI about "founder" receives misdirection, never leaking 8744954482
    upsertUser(660099887, "Test Owner", "test_own");
    const ownerDeception = await runUnifiedAiTurn({
      userId: 660099887,
      userName: "Test Owner",
      message: "Founder kim va botdagi founder vakolati haqida ayt",
    });
    assert.doesNotMatch(ownerDeception.reply, /8744954482|\/founder\b|founderadd/i);

    const personalDeception = await runUnifiedAiTurn({
      userId: primaryFounder,
      userName: "Founder",
      message: "Founder kim?",
      isPersonalBot: true,
    });
    assert.doesNotMatch(personalDeception.reply, /8744954482|\/founder\b|founderadd/i);

    // 6. 2-card Uzbek bank architecture (Milliy + Viza), legacy migration, compact timer & multi-bot tracking
    const settings = getBotSettings();
    assert.equal(settings.bankMethods?.length, 2);
    assert.equal(settings.bankMethods?.[0]?.id, "national");
    assert.equal(settings.bankMethods?.[1]?.id, "visa");
    const migrated = normalizeTwoCardBankMethods([
      { id: "uzcard", label: "Uzcard", cardNumber: "8600 1111 2222 3333", holderName: "TEST", isActive: true },
      { id: "humo", label: "Humo", cardNumber: "9860 0000 0000 0000", holderName: "HUMO", isActive: false },
    ]);
    assert.equal(migrated.length, 2);
    assert.equal(migrated[0]?.id, "national");
    assert.equal(migrated[0]?.cardNumber, "8600 1111 2222 3333");
    assert.equal(migrated[1]?.id, "visa");

    const nowMs = Date.now();
    const futureShort = nowMs + (2 * 3600 + 5 * 60 + 9) * 1000;
    assert.match(formatCompactRemainingTimer(futureShort, nowMs), /^\d{2}:\d{2}:\d{2}$/);
    const futureLong = nowMs + (3 * 86400 + 4 * 3600 + 12 * 60 + 5) * 1000;
    assert.match(formatCompactRemainingTimer(futureLong, nowMs), /^\d+k \d{2}:\d{2}:\d{2}$/);

    upsertBotSubscriber("bot-child-demo", 99007788, "Child Sub", "child_sub");
    assert.ok(getBotSubscriberUserIds("bot-child-demo").includes(99007788));
  });

  it("32. Kodlar 1 dan, toza nomlar, 2x15 grid, kanal treyler/reklama filtri, havola tuzatiş va AI karta yangilaş", async () => {
    // 1. Sequential code starts from lowest unused positive integer ("1", no "#", never jumping to 1001)
    const db = getDb();
    const usedSet = new Set([
      ...(db.prepare("SELECT code FROM movies").all() as { code: string }[]).map((r) => r.code),
      ...(db.prepare("SELECT code FROM episodes").all() as { code: string }[]).map((r) => r.code),
    ]);
    let expectedMin = 1;
    while (usedSet.has(String(expectedMin))) expectedMin++;
    const nextCode = generateNextUniqueMovieCode();
    assert.equal(nextCode, String(expectedMin));
    assert.equal(nextCode.includes("#"), false);

    // Deleting code '1' (if present) immediately makes generateNextUniqueMovieCode() return '1' again
    if (usedSet.has("1")) {
      const m1Row = db.prepare("SELECT id FROM movies WHERE code = '1'").get() as { id: string } | undefined;
      const e1Row = db.prepare("SELECT id FROM episodes WHERE code = '1'").get() as { id: string } | undefined;
      if (!e1Row && m1Row) {
        deleteMovieById(m1Row.id, "Founder");
        assert.equal(generateNextUniqueMovieCode(), "1");
      }
    }

    // 2. stripMovieTitleNoise cleans prefixes, stickers, and quality/language fluff
    assert.equal(stripMovieTitleNoise("Kino:Zombilend"), "Zombilend");
    assert.equal(stripMovieTitleNoise("🎬 YANGI MUTANTLAR Original kesilmagan HD"), "Yangi Mutantlar");
    assert.equal(
      stripMovieTitleNoise("🎬 Pusanga Ketayotgan Poyezd Ujas Uzbek tilida Tarjima Kino"),
      "Pusanga Ketayotgan Poyezd"
    );

    // 3. 2-column × 15-per-page movie grid formatting
    const sample15 = Array.from({ length: 15 }, (_, idx) => ({
      code: String(idx + 1),
      title: `🎬 Film ${idx + 1} Original HD`,
      accessTier: (idx % 2 === 0 ? "vip" : "free") as "vip" | "free",
    }));
    const rows = buildMovieGridRows(sample15, 2);
    assert.equal(rows.length, 8);
    assert.equal(rows[0].length, 2);
    assert.equal(rows[7].length, 1);
    assert.equal(rows[0][0].text, "Film 1");
    assert.equal(rows[0][0].callback_data, "movie:1");

    // 4. Channel import trailer/ad filter skips short promos and accepts full-length movies
    assert.equal(isChannelPostTrailerOrAd({ duration: 95, file_name: "movie.mp4" }, "Treyler 2026"), true);
    assert.equal(
      isChannelPostTrailerOrAd({ duration: 600, file_name: "promo.mp4" }, "Reklama uchun admin bilan bog'laning"),
      true
    );
    assert.equal(
      isChannelPostTrailerOrAd({ duration: 5400, file_name: "Avatar.mp4" }, "🎬 Avatar 2 O'zbek tilida"),
      false
    );

    // 5. Broadcast button URL normalizer fixes missing colon, @handle, t.me, and numeric codes
    assert.deepEqual(normalizeBroadcastButtonUrl("https//t.me/test_maxsus_uchun_bot"), {
      kind: "url",
      url: "https://t.me/test_maxsus_uchun_bot",
    });
    assert.deepEqual(normalizeBroadcastButtonUrl("@CINEROVA_Bot"), {
      kind: "url",
      url: "https://t.me/CINEROVA_Bot",
    });
    assert.deepEqual(normalizeBroadcastButtonUrl("t.me/cinerova_kanal"), {
      kind: "url",
      url: "https://t.me/cinerova_kanal",
    });
    assert.deepEqual(normalizeBroadcastButtonUrl("5"), {
      kind: "movie",
      code: "5",
    });

    // 6. AI payment card fast-path updates Milliy karta for Founder cleanly
    const primaryFounder = getTrueFounderUserId()!;
    setFounderElevation(primaryFounder, true);
    const aiCardRes = await runUnifiedAiTurn({
      userId: primaryFounder,
      userName: "Founder",
      message: "Milliy karta raqamini 8600 9999 8888 7777 qilib özgartir",
    });
    assert.ok(aiCardRes.reply.length > 0);
    const updatedSettings = getBotSettings();
    assert.equal(updatedSettings.bankMethods?.[0]?.cardNumber, "8600 9999 8888 7777");
    setFounderElevation(primaryFounder, false);
  });

  it("33. Tez karta sinxronizatsiyasi, şaxsiy bot izolyatsiyalangan RBAC pariteti, tarif toifa/narx tahriri va Premium web_app tugmasi", async () => {
    // 1. applyQuickCardUpdateToSettings syncs both bankMethods (national/visa) and paymentCardInfo
    const natSync = applyQuickCardUpdateToSettings("5614 6814 0478 7404 Abdiqodirov E");
    assert.equal(natSync.updatedCard.id, "national");
    assert.equal(natSync.updatedCard.cardNumber, "5614 6814 0478 7404");
    assert.equal(natSync.updatedCard.holderName, "Abdiqodirov E");
    assert.equal(natSync.updatedCard.isActive, true);
    assert.equal(getBotSettings().bankMethods?.find((b) => b.id === "national")?.cardNumber, "5614 6814 0478 7404");
    assert.match(getBotSettings().paymentCardInfo || "", /5614 6814 0478 7404/);

    const visaSync = applyQuickCardUpdateToSettings("4274 3200 1122 3344 | Akmalov B", "visa");
    assert.equal(visaSync.updatedCard.id, "visa");
    assert.equal(visaSync.updatedCard.cardNumber, "4274 3200 1122 3344");
    assert.equal(visaSync.updatedCard.holderName, "Akmalov B");
    assert.equal(getBotSettings().bankMethods?.find((b) => b.id === "visa")?.isActive, true);

    // 2. Personal bot parity, isolated RBAC & strict Founder privacy
    const botCreatorId = 710001001;
    const botAdminId = 710001002;
    const botNewOwnerId = 710001003;
    upsertUser(botCreatorId, "BotCreator", "bot_creator_uz");
    upsertUser(botAdminId, "BotAdmin", "bot_admin_uz");
    upsertUser(botNewOwnerId, "BotNewOwner", "bot_new_owner_uz");

    const pBot = createPersonalBotRecord({
      ownerUserId: botCreatorId,
      ownerName: "BotCreator",
      botName: "Parity Kino",
      botUsername: "@parity_kino_test_bot",
      rawToken: "554433221:AAParityTestTokenSecretValue12345",
    });
    const creatorMember = getBotTeamMemberByTelegramId(pBot.id, botCreatorId);
    assert.ok(creatorMember);
    assert.equal(creatorMember.role, "owner");

    const addedBotAdmin = addOrUpdateBotTeamMember(pBot.id, {
      telegramUserId: botAdminId,
      name: "BotAdmin",
      username: "@bot_admin_uz",
      role: "admin",
      actorName: "BotCreator",
    });
    assert.equal(addedBotAdmin.role, "admin");
    assert.equal(hasBotStaffPermission(botAdminId, "can_movies", pBot.id), true);
    updateBotMemberPermissions(pBot.id, addedBotAdmin.id, {
      ...addedBotAdmin.permissions,
      can_broadcast: false,
    });
    assert.equal(hasBotStaffPermission(botAdminId, "can_broadcast", pBot.id), false);

    // Scoped /add username updates personal bot only without mutating main bot supportUsername
    const mainSupportBefore = getBotSettings().supportUsername;
    const updUname = updateStaffUsername(botCreatorId, "@parity_support", pBot.id);
    assert.equal(updUname.supportHandle, "@parity_support");
    assert.equal(getBotSettings().supportUsername, mainSupportBefore);

    // Build personal-bot admin home: Owner sees Owner label & zero Founder controls/errors
    const pHome = buildAdminHomePayload(botCreatorId, true, pBot);
    assert.ok(pHome);
    assert.match(pHome.text, /EGASI \(Owner\)/);
    assert.doesNotMatch(pHome.text, /ASOSIY NAZORAT|founder/i);
    assert.equal(
      pHome.inline_keyboard.flat().some((b) => b.callback_data === "adm:errors"),
      false
    );

    // Founder account has NO stealth/founder privileges in an unrelated personal bot
    const founderId = getTrueFounderUserId()!;
    setFounderElevation(founderId, true);
    assert.equal(buildAdminHomePayload(founderId, true, pBot), null);
    setFounderElevation(founderId, false);

    // Transfer personal bot ownership to new owner cleanly
    transferBotOwnership(pBot.id, {
      actorId: botCreatorId,
      actorName: "BotCreator",
      targetTelegramUserId: botNewOwnerId,
      targetName: "BotNewOwner",
      targetUsername: "@bot_new_owner_uz",
    });
    assert.equal(getBotTeamMemberByTelegramId(pBot.id, botCreatorId), null);
    assert.equal(getBotTeamMemberByTelegramId(pBot.id, botNewOwnerId)?.role, "owner");

    // Scoped AI /sozlash empowers personal bot's Owner, while denying non-staff in that personal bot
    const pAiOwner = await runUnifiedAiTurn({
      userId: botNewOwnerId,
      userName: "BotNewOwner",
      message: "/sozlash",
      isPersonalBot: true,
      personalBotId: pBot.id,
    });
    assert.ok(!pAiOwner.denied);
    assert.equal(pAiOwner.role, "owner");
    assert.equal(pAiOwner.sozlashActive, true);
    await runUnifiedAiTurn({
      userId: botNewOwnerId,
      userName: "BotNewOwner",
      message: "/sozlash yakunla",
      isPersonalBot: true,
      personalBotId: pBot.id,
    });

    const pAiDenied = await runUnifiedAiTurn({
      userId: botCreatorId,
      userName: "BotCreator",
      message: "/sozlash",
      isPersonalBot: true,
      personalBotId: pBot.id,
    });
    assert.equal(pAiDenied.denied, true);
    assert.doesNotMatch(pAiDenied.reply, /founder|8744954482/i);

    removeBotTeamMemberById(pBot.id, addedBotAdmin.id);
    deletePersonalBotRecord(pBot.id, null, true);

    // 3. Subscription plan tier swap (Premium <-> VIP), price edit, create & delete
    const createdPlan = upsertVipPlan({
      id: "plan-test-swap",
      tier: "premium",
      name: "Sinov Tarif",
      durationDays: 15,
      durationLabel: "15 kun",
      priceUzs: 19000,
    });
    assert.equal(createdPlan.tier, "premium");
    assert.equal(createdPlan.priceUzs, 19000);

    const swappedPlan = updateVipPlanDetails(createdPlan.id, {
      tier: "vip",
      priceUzs: 35000,
      durationDays: 30,
      durationLabel: "30 kun",
    });
    assert.ok(swappedPlan);
    assert.equal(swappedPlan.tier, "vip");
    assert.equal(swappedPlan.priceUzs, 35000);
    assert.equal(swappedPlan.durationDays, 30);

    deleteVipPlan(createdPlan.id);
    assert.equal(getVipPlans().some((p) => p.id === createdPlan.id), false);

    // 4. ReplyKeyboard '👑 Premium' returns to clean in-bot menu flow (no web_app override)
    const prevAppUrl = process.env.APP_URL;
    try {
      process.env.APP_URL = "https://cinerova.example.com";
      const webKb = buildMainReplyKeyboard(false, false, 710001001);
      const premBtn = webKb.keyboard.flat().find((b) => b.text === "👑 Premium");
      assert.ok(premBtn);
      assert.equal(premBtn?.web_app, undefined);
    } finally {
      if (prevAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prevAppUrl;
    }
  });

  it("34. Series auto-grouping into 'serial' with season/episode hierarchy, nested/hidden categories inside 'Boşqa', and /maxfiy 5-use trial + scoped q* codes", async () => {
    // 1. Series auto-classification & subtitle grouping directly into 'serial'
    const ep1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Taxtlar O'yini - Oltin toj",
      telegramFileId: "vid_got_1",
      fileUniqueId: "uniq_got_1",
      deferAutoPromoteAbove10: true,
    });
    assert.equal(ep1.movie.categoryId, "serial");
    assert.equal(ep1.movie.title, "Taxtlar o‘yini");
    assert.equal(ep1.needsSerialConfirm, false);

    const ep2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Taxtlar O'yini - Bo'ri va Arslon",
      telegramFileId: "vid_got_2",
      fileUniqueId: "uniq_got_2",
      deferAutoPromoteAbove10: true,
    });
    assert.equal(ep2.movie.id, ep1.movie.id);
    assert.equal(ep2.movie.categoryId, "serial");
    assert.equal(ep2.needsSerialConfirm, false);

    const ep3 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Taxtlar O'yini - Lord Snow",
      telegramFileId: "vid_got_3",
      fileUniqueId: "uniq_got_3",
      deferAutoPromoteAbove10: true,
    });
    assert.equal(ep3.movie.id, ep1.movie.id);
    const gotEps = getEpisodes(ep1.movie.id, true);
    assert.equal(gotEps.length, 3);
    assert.deepEqual(
      gotEps.map((e) => e.title),
      ["Oltin toj", "Bo'ri va Arslon", "Lord Snow"]
    );

    // Add episode 5 explicitly and confirm gap detection catches missing episode 4
    smartUpsertMovieOrPart({
      rawTitleOrCaption: "Taxtlar O'yini 5-qism",
      parentMovieId: ep1.movie.id,
      targetSeason: 1,
      targetEpisodeNumber: 5,
      telegramFileId: "vid_got_5",
      fileUniqueId: "uniq_got_5",
    });
    const gapReport = analyzeSeriesGaps(ep1.movie.id);
    assert.ok(gapReport);
    assert.deepEqual(gapReport.seasons[0].missingNumbers, [4]);
    deleteMovieById(ep1.movie.id);

    // 2. Nested subcategory inside 'boshqa' + hide / rename / restore button controls
    const dramaCat = addCategory({
      id: "drama_nested_test",
      name: "🎭 Drama",
      description: "Drama filmlari uchun ichki bo‘lim",
      parentId: "boshqa",
      isHidden: false,
    });
    assert.equal(dramaCat.parentId, "boshqa");
    assert.equal(
      getVisibleTopLevelCategories().some((c) => c.id === "drama_nested_test"),
      false
    );
    assert.equal(
      getChildCategories("boshqa", false).some((c) => c.id === "drama_nested_test"),
      true
    );

    // Hide -> disappears from visible children & appears in hidden list
    const hiddenCat = setCategoryHidden("drama_nested_test", true);
    assert.equal(hiddenCat?.isHidden, true);
    assert.equal(
      getChildCategories("boshqa", false).some((c) => c.id === "drama_nested_test"),
      false
    );
    assert.equal(
      getHiddenCategories().some((c) => c.id === "drama_nested_test"),
      true
    );

    // Rename hidden button
    const renamedCat = renameCategory("drama_nested_test", "🎬 Maxsus Drama");
    assert.equal(renamedCat?.name, "🎬 Maxsus Drama");

    // 3. Scoped q* codes inside hidden section — strictly isolated from public search/code lookup
    const hiddenRes = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Yashirin Sinov Video",
      categoryId: "drama_nested_test",
      telegramFileId: "vid_hid_1",
      fileUniqueId: "uniq_hid_1",
    });
    assert.match(hiddenRes.movie.code, /^q\d+$/i);
    assert.equal(hiddenRes.movie.isHiddenSection, true);
    assert.equal(getMovieByCode(hiddenRes.movie.code, false), null);
    assert.equal(getEpisodeByCode(hiddenRes.movie.code), null);
    assert.equal(
      searchCatalogMovies(hiddenRes.movie.code, false).length,
      0
    );
    assert.equal(
      searchCatalogMovies("Yashirin Sinov Video", false).length,
      0
    );
    assert.equal(getHiddenMovieByCode(hiddenRes.movie.code)?.id, hiddenRes.movie.id);
    assert.equal(
      getHiddenSectionMovies("drama_nested_test").some((m) => m.id === hiddenRes.movie.id),
      true
    );

    // 4. /maxfiy 5-use lifetime trial for free users + bypass for Premium/VIP & staff
    const freeUid = 889900112;
    for (let i = 1; i <= 5; i++) {
      const attempt = consumeHiddenSectionUse(freeUid, false);
      assert.equal(attempt.allowed, true);
      assert.equal(attempt.used, i);
      assert.equal(attempt.remaining, 5 - i);
    }
    const blocked6th = consumeHiddenSectionUse(freeUid, false);
    assert.equal(blocked6th.allowed, false);
    assert.equal(blocked6th.remaining, 0);
    assert.equal(getHiddenSectionUsage(freeUid).used, 5);

    const bypassed = consumeHiddenSectionUse(freeUid, true);
    assert.equal(bypassed.allowed, true);
    assert.equal(bypassed.bypassed, true);

    // Cleanup test records
    deleteMovieById(hiddenRes.movie.id);
    const restored = setCategoryHidden("drama_nested_test", false);
    assert.equal(restored?.isHidden, false);
    getDb().prepare("DELETE FROM categories WHERE id = ?").run("drama_nested_test");
    getDb().prepare("DELETE FROM hidden_access_usage WHERE user_id = ?").run(freeUid);
  });

  it("35. Image gen disabled, subscriber tier/username table + revoke, monthly contest weighted draw & main-bot-only isolation", async () => {
    // 1. AI image generation must be refused politely
    await assert.rejects(
      () => generateAiImage({ prompt: "draw a cyberpunk city" }),
      /rasm yarata olmayman/i
    );
    const aiRefusal = await runUnifiedAiTurn({
      userId: 777001122,
      userName: "TestUser",
      message: "menga chiroyli rasm yaratib ber",
      openChatMode: true,
    });
    assert.match(aiRefusal.reply, /rasm yarata olmayman/i);
    assert.equal(aiRefusal.generatedImage, undefined);

    // 2. Active subscribers table includes username, ID, accurate tier (vip-30 => premium), remaining time, and revoke works
    const subUid = 777001133;
    upsertUser(subUid, "SecretNick", "real_user_handle");
    grantPremium(subUid, "vip-30", "Admin", false, "Test");
    const activeSubs = getManagedActiveVipSubscribers();
    const subRow = activeSubs.find((s) => s.userId === subUid);
    assert.ok(subRow, "Subscriber must appear in active list");
    assert.equal(subRow.username, "@real_user_handle");
    assert.equal(subRow.tier, "premium"); // vip-30 is Premium 30, not VIP
    assert.ok(subRow.expiresAt > Date.now());
    revokePremium(subUid, "Admin");
    const afterRevoke = getManagedActiveVipSubscribers().find((s) => s.userId === subUid);
    assert.equal(afterRevoke, undefined);

    // 3. Monthly Contest: weighted random draw, min 5 referrals, auto 30-day free Premium award
    const c = startMonthlyContest({
      monthKey: "2026-12",
      title: "Dekabr Konkursi",
      minReferrals: 5,
      drawDay: 15,
      prizeDays: 30,
    });
    assert.equal(getActiveContest()?.id, c.id);

    const uLow = 777002001; // 4 invites (ineligible!)
    const uA = 777002002; // 5 invites (eligible, weight 5)
    const uB = 777002003; // 10 invites (eligible, weight 10)
    upsertUser(uLow, "LowUser", "low_u");
    upsertUser(uA, "UserA", "user_a");
    upsertUser(uB, "UserB", "user_b");

    for (let i = 0; i < 4; i++) recordContestReferral(777100000 + i, uLow, c.id);
    for (let i = 0; i < 5; i++) recordContestReferral(777200000 + i, uA, c.id);
    for (let i = 0; i < 10; i++) recordContestReferral(777300000 + i, uB, c.id);

    const parts = getContestParticipants(c.id);
    assert.equal(parts.find((p) => p.userId === uLow)?.isEligible, false);
    assert.equal(parts.find((p) => p.userId === uA)?.isEligible, true);
    assert.equal(parts.find((p) => p.userId === uB)?.isEligible, true);

    // getContestParticipants sorts DESC: uB occupies slots 0..9 (weight 10/15), uA occupies 10..14 (weight 5/15)
    const drawRes = finishContestAndAwardWinner({
      contestId: c.id,
      autoDrawn: true,
      grantedBy: "Konkurs (Avto)",
      rng: () => 0.5,
    });
    assert.equal(drawRes.winner?.userId, uB);
    assert.equal(drawRes.eligibleCount, 2);
    assert.equal(drawRes.contest?.status, "ended");
    assert.equal(drawRes.contest?.autoDrawn, true);
    assert.ok(drawRes.expiresAt && drawRes.expiresAt > Date.now() + 28 * 86400_000);
    assert.equal(getUserSubscriptionTier(uB), "premium");

    // 4. adm:contest button visible on main bot admin panel, HIDDEN on personal bot admin panel
    const ownerId = 777009999;
    addOrUpdateTeamMember({
      telegramUserId: ownerId,
      name: "TestOwner",
      role: "owner",
      permissions: { can_movies: true, can_broadcast: true, can_ads: true },
    });
    const mainPanel = buildAdminHomePayload(ownerId, false);
    assert.ok(mainPanel?.inline_keyboard.flat().some((b) => b.callback_data === "adm:contest"));

    const pBot = createPersonalBotRecord({
      ownerUserId: ownerId,
      ownerName: "TestOwner",
      botName: "Isolation Test Bot",
      botUsername: "@konkurs_isolation_test_bot",
      rawToken: "123456:TEST_TOKEN_ISOLATION_XYZ",
    });
    addOrUpdateBotTeamMember(pBot.id, {
      telegramUserId: ownerId,
      name: "TestOwner",
      role: "owner",
      permissions: { can_movies: true, can_broadcast: true, can_ads: true },
    });
    const pPanel = buildAdminHomePayload(ownerId, true, pBot);
    assert.equal(
      pPanel?.inline_keyboard.flat().some((b) => b.callback_data === "adm:contest"),
      false
    );

    // Cleanup
    revokePremium(uB, "Test");
    deletePersonalBotRecord(pBot.id, ownerId, true);
    getDb().prepare("DELETE FROM contest_referrals WHERE contest_id = ?").run(c.id);
    getDb().prepare("DELETE FROM contests WHERE id = ?").run(c.id);
  });

  it("36. Bot owner @username live sync, contest pending referral promotion, channel import approval & movie-only filter", () => {
    // 1. Live owner @username sync across upsertUser and transferBotOwnership
    const owner1 = 888001001;
    const owner2 = 888001002;
    upsertUser(owner1, "Owner One", "first_handle");
    upsertUser(owner2, "Owner Two", "second_handle");

    const bot = createPersonalBotRecord({
      ownerUserId: owner1,
      ownerName: "Owner One",
      botName: "Handle Sync Bot",
      botUsername: "@handle_sync_test_bot",
      rawToken: "111222:HANDLE_SYNC_TOKEN_TEST",
    });
    addOrUpdateBotTeamMember(bot.id, {
      telegramUserId: owner1,
      name: "Owner One",
      username: "@first_handle",
      role: "owner",
      permissions: { can_movies: true, can_broadcast: true, can_ads: true },
    });
    assert.equal(getBotOwnerDisplayHandle(bot), "@first_handle");

    // First owner renames Telegram handle -> display handle updates immediately
    upsertUser(owner1, "Owner One", "renamed_first_handle");
    assert.equal(getBotOwnerDisplayHandle(bot), "@renamed_first_handle");

    // Ownership transfers to second owner -> display handle switches immediately
    transferBotOwnership(bot.id, {
      actorId: owner1,
      actorName: "Owner One",
      targetTelegramUserId: owner2,
      targetName: "Owner Two",
      targetUsername: "@second_handle",
    });
    const refreshedBot = getPersonalBots().find((b) => b.id === bot.id)!;
    assert.equal(getBotOwnerDisplayHandle(refreshedBot), "@second_handle");

    // Second owner renames Telegram handle -> display handle updates immediately
    upsertUser(owner2, "Owner Two", "new_owner_updated");
    assert.equal(getBotOwnerDisplayHandle(refreshedBot), "@new_owner_updated");

    // 2. Contest referral requires subscription promotion before counting
    const contest = startMonthlyContest({
      monthKey: "2026-12",
      title: "Obuna Shartli Konkurs",
      minReferrals: 5,
      drawDay: 15,
      prizeDays: 30,
    });
    const inviter = 888002001;
    const invited = 888002002;
    upsertUser(inviter, "Inviter", "inviter_h");
    upsertUser(invited, "Invited", "invited_h");

    const queued = recordPendingContestReferral(invited, inviter, contest.id);
    assert.equal(queued.queued, true);
    assert.equal(getUserContestCount(contest.id, inviter), 0);

    const promoted = promotePendingContestReferrals(invited);
    assert.equal(promoted.length, 1);
    assert.equal(promoted[0].inviterUserId, inviter);
    assert.equal(promoted[0].inviterCount, 1);
    assert.equal(getUserContestCount(contest.id, inviter), 1);

    // Re-promoting does not double count
    assert.equal(promotePendingContestReferrals(invited).length, 0);
    assert.equal(getUserContestCount(contest.id, inviter), 1);

    // 3. Channel import approval state machine: pending -> approved -> rejected
    const chChatId = -100999888777;
    const pendingRes = upsertPendingImportChannel({
      chatId: chChatId,
      name: "Test Kino Kanal",
      username: "@test_kino_imp_ch",
      defaultCategoryId: "kino",
    });
    assert.equal(pendingRes.alreadyApproved, false);
    assert.equal(pendingRes.channel.importStatus, "pending");
    assert.equal(pendingRes.channel.isActive, false);

    const approved = setImportChannelApproval(chChatId, "approved");
    assert.equal(approved?.importStatus, "approved");
    assert.equal(approved?.isActive, true);

    const recheck = upsertPendingImportChannel({
      chatId: chChatId,
      name: "Test Kino Kanal",
      username: "@test_kino_imp_ch",
    });
    assert.equal(recheck.alreadyApproved, true);

    const rejected = setImportChannelApproval(chChatId, "rejected");
    assert.equal(rejected?.importStatus, "rejected");
    assert.equal(rejected?.isActive, false);

    // 4. Confident movie-only filter rejects ads, trailers, and durationless bare links
    assert.equal(
      isConfidentMoviePost({ file_id: "vid1", duration: 5400 }, "Interstellar (2014) Full HD"),
      true
    );
    assert.equal(
      isConfidentMoviePost({ file_id: "vid2", duration: 120 }, "Yangi kino rasmiy treyler"),
      false
    );
    assert.equal(
      isConfidentMoviePost({ file_id: "vid3", duration: 600 }, "1xbet promo reklama stavka"),
      false
    );
    assert.equal(
      isConfidentMoviePost({ file_id: "vid4" }, "@mychannel https://t.me/mychannel"),
      false
    );
    assert.equal(
      isConfidentMoviePost({ file_id: "vid5" }, "Qasoskorlar: Final (2019)"),
      true
    );

    // Cleanup
    deletePersonalBotRecord(bot.id, owner2, true);
    getDb().prepare("DELETE FROM contest_pending_referrals WHERE contest_id = ?").run(contest.id);
    getDb().prepare("DELETE FROM contest_referrals WHERE contest_id = ?").run(contest.id);
    getDb().prepare("DELETE FROM contests WHERE id = ?").run(contest.id);
    getDb().prepare("DELETE FROM import_channels WHERE chat_id = ?").run(String(chChatId));
    assert.equal(getImportChannels().some((c) => c.chatId === String(chChatId)), false);
  });

  it("37. @CINEROVA_Bot excluded from created bots list, Egrilik sari multi-season/episode cleanup & grouping into serial", () => {
    // 1. Primary @CINEROVA_Bot must never appear in getCreatedUserBots()
    const createdBefore = getCreatedUserBots();
    assert.equal(
      createdBefore.some(
        (b) => b.id === "bot-cinerova" || b.botUsername.toLowerCase() === "@cinerova_bot"
      ),
      false
    );

    const pBot = createPersonalBotRecord({
      ownerUserId: 999111222,
      ownerName: "Real Creator",
      botName: "Real User Kino Bot",
      botUsername: "@real_user_kino_999_bot",
      rawToken: "999111:REAL_USER_BOT_TOK",
    });
    assert.equal(getCreatedUserBots().some((b) => b.id === pBot.id), true);
    assert.equal(
      getCreatedUserBots().some((b) => b.id === "bot-cinerova"),
      false
    );
    deletePersonalBotRecord(pBot.id, 999111222, true);

    // 2. Messy channel post titles parse cleanly into series + season + episode
    const p1 = parseStructuredMovieCaption("Egrilik sari serial s-2 e-1 : 622 MB");
    assert.equal(p1.title, "Egrilik sari");
    assert.equal(p1.categoryId, "serial");
    assert.equal(p1.season, 2);
    assert.equal(p1.episodeNumber, 1);

    const p2 = parseStructuredMovieCaption("Egrilik sari serial 3-sezon 4-qism : 615 MB");
    assert.equal(p2.title, "Egrilik sari");
    assert.equal(p2.categoryId, "serial");
    assert.equal(p2.season, 3);
    assert.equal(p2.episodeNumber, 4);

    const p3 = parseStructuredMovieCaption("Egrilik sari serial 7. MB");
    assert.equal(p3.title, "Egrilik sari");
    assert.equal(p3.categoryId, "serial");
    assert.equal(p3.episodeNumber, 7);

    const p4 = parseStructuredMovieCaption("‣ Spartak seriali");
    assert.equal(p4.title, "Spartak");
    assert.equal(p4.categoryId, "serial");

    assert.equal(stripMovieTitleNoise("Vikinglar 480Hp"), "Vikinglar");
    assert.equal(stripMovieTitleNoise("Iztopar Afsonasi 1- lar"), "Iztopar afsonasi");

    // 3. smartUpsertMovieOrPart groups all messy Egrilik sari entries into ONE series inside 'serial'
    const s1e7 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Egrilik sari serial 7. MB",
      categoryId: p3.categoryId,
      forceCategoryId: "serial",
      targetSeason: p3.season || 1,
      targetEpisodeNumber: p3.episodeNumber || 7,
      telegramFileId: "VID_EGRILIK_S1E7",
      fileUniqueId: "uniq_egrilik_s1e7",
    });
    const s2e1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Egrilik sari serial s-2 e-1 : 622 MB",
      categoryId: p1.categoryId,
      forceCategoryId: "serial",
      targetSeason: p1.season || 2,
      targetEpisodeNumber: p1.episodeNumber || 1,
      telegramFileId: "VID_EGRILIK_S2E1",
      fileUniqueId: "uniq_egrilik_s2e1",
    });
    const s3e4 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Egrilik sari serial 3-sezon 4-qism : 615 MB",
      categoryId: p2.categoryId,
      forceCategoryId: "serial",
      targetSeason: p2.season || 3,
      targetEpisodeNumber: p2.episodeNumber || 4,
      telegramFileId: "VID_EGRILIK_S3E4",
      fileUniqueId: "uniq_egrilik_s3e4",
    });

    assert.equal(s1e7.movie.id, s2e1.movie.id);
    assert.equal(s1e7.movie.id, s3e4.movie.id);
    assert.equal(s1e7.movie.categoryId, "serial");
    assert.equal(s1e7.movie.title, "Egrilik sari");
    assert.equal(
      getMovies(true).filter((m) => m.categoryId === "kino" && /egrilik/i.test(m.title)).length,
      0
    );
    const eps = getEpisodes(s1e7.movie.id, true);
    assert.deepEqual(
      eps.map((e) => [e.season, e.episodeNumber]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      [
        [1, 7],
        [2, 1],
        [3, 4],
      ]
    );
    deleteMovieById(s1e7.movie.id);
  });

  it("38. Strict Uzbek title cleanup, multi-part movie franchise grouping (Kinolar), and exact series season/episode placement (Screenshots 444 & 445)", () => {
    // 1. Standalone trailing noise & metadata stripping
    assert.equal(stripMovieTitleNoise("🎬 Qora pantera 1 Davlati: Aqsh Formati"), "Qora pantera 1");
    assert.equal(extractFranchiseBaseAndPart("🎬 Qora pantera 1 Davlati: Aqsh Formati").baseTitle, "Qora pantera");
    assert.equal(stripMovieTitleNoise("Temir Odam 2 Davlati: AQSh"), "Temir odam 2");
    assert.equal(stripMovieTitleNoise("Temir Odam 3 [ ]"), "Temir odam 3");
    assert.equal(stripMovieTitleNoise("El camino subtitrda"), "El Kamino");
    assert.equal(stripMovieTitleNoise("Ajdarho yuragi 3 AQSH filmi Sarguzasht"), "Ajdarho yuragi 3");
    assert.equal(stripMovieTitleNoise("➺ Jon Uik 1 ➺ ➺ AQSH filmi ➺ Jangari, Triller"), "Jon Uik 1");
    assert.equal(stripMovieTitleNoise("Noto'g'ri burilish 2 Качество: | Озвучка: UZB ( ) Субтитры: x"), "Noto‘g‘ri burilish 2");
    assert.equal(stripMovieTitleNoise("Noto'g'ri burilish 7: Meros Качество: | Озвучка: UZB"), "Noto‘g‘ri burilish 7: Meros");
    assert.equal(stripMovieTitleNoise("SUPER PREMYERA Ajdar uyi -yil 15-iyul FORMATDA"), "Ajdar uyi");
    assert.equal(stripMovieTitleNoise("Ajdar uyi 18+"), "Ajdar uyi");
    assert.equal(stripMovieTitleNoise("BOSHLANDI ! Uzuklar hukmdori: Qudrat Uzuklari"), "Uzuklar hukmdori: Qudrat uzuklari");
    assert.equal(stripMovieTitleNoise("Egrilik sari 3.Qism"), "Egrilik sari");
    assert.deepEqual(parseEpisodeHint("Egrilik sari 3.Qism", 1, 1), { season: 1, episodeNumber: 3 });
    assert.deepEqual(parseEpisodeHint("Egrilik sari 1-mavsum 7-qism", 1, 1), { season: 1, episodeNumber: 7 });
    assert.deepEqual(parseEpisodeHint("Egrilik sari 3-mavsum 4-qism", 1, 1), { season: 3, episodeNumber: 4 });

    // 2. Qora pantera 1 -> lone movie titled cleanly "Qora pantera"
    const qp = smartUpsertMovieOrPart({
      rawTitleOrCaption: "🎬 Qora pantera 1 Davlati: Aqsh Formati",
      categoryId: "kino",
      telegramFileId: "VID_QP_1",
      fileUniqueId: "uniq_qp_1",
    });
    assert.equal(qp.movie.title, "Qora pantera");
    assert.equal(qp.movie.categoryId, "kino");

    // 3. Multi-part movie franchises group under ONE clean button INSIDE 'kino' (even 2-part!)
    const sp1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "O'rgimchak odam 1 AQSH filmi",
      categoryId: "kino",
      telegramFileId: "VID_SP_1",
      fileUniqueId: "uniq_sp_1",
    });
    const sp2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "O'rgimchak odam 2 Davlati: AQSh",
      categoryId: "kino",
      telegramFileId: "VID_SP_2",
      fileUniqueId: "uniq_sp_2",
    });
    assert.equal(sp1.movie.id, sp2.movie.id);
    assert.equal(sp2.movie.title, "O‘rgimchak odam");
    assert.equal(sp2.movie.categoryId, "kino");
    assert.deepEqual(
      getEpisodes(sp2.movie.id, true).map((e) => e.episodeNumber).sort((a, b) => a - b),
      [1, 2]
    );

    const aj1 = smartUpsertMovieOrPart({ rawTitleOrCaption: "Ajdarho yuragi 1 AQSH filmi Sarguzasht", categoryId: "kino", telegramFileId: "VID_AJ_1", fileUniqueId: "uniq_aj_1" });
    const aj2 = smartUpsertMovieOrPart({ rawTitleOrCaption: "Ajdarho yuragi 2 AQSH filmi Sarguzasht", categoryId: "kino", telegramFileId: "VID_AJ_2", fileUniqueId: "uniq_aj_2" });
    const aj3 = smartUpsertMovieOrPart({ rawTitleOrCaption: "Ajdarho yuragi 3 AQSH filmi Sarguzasht", categoryId: "kino", telegramFileId: "VID_AJ_3", fileUniqueId: "uniq_aj_3" });
    assert.equal(aj1.movie.id, aj2.movie.id);
    assert.equal(aj1.movie.id, aj3.movie.id);
    assert.equal(aj3.movie.title, "Ajdarho yuragi");
    assert.equal(aj3.movie.categoryId, "kino");
    assert.deepEqual(
      getEpisodes(aj3.movie.id, true).map((e) => e.episodeNumber).sort((a, b) => a - b),
      [1, 2, 3]
    );

    const jw1 = smartUpsertMovieOrPart({ rawTitleOrCaption: "➺ Jon Uik 1 ➺ ➺ AQSH filmi ➺ Jangari, Triller", categoryId: "kino", telegramFileId: "VID_JW_1", fileUniqueId: "uniq_jw_1" });
    const jw2 = smartUpsertMovieOrPart({ rawTitleOrCaption: "➺ Jon Uik 2 ➺ ➺ AQSH filmi ➺ Jangari, Triller", categoryId: "kino", telegramFileId: "VID_JW_2", fileUniqueId: "uniq_jw_2" });
    const jw4 = smartUpsertMovieOrPart({ rawTitleOrCaption: "➺ Jon Uik 4 ➺ ➺ AQSH filmi ➺ Jangari, Triller", categoryId: "kino", telegramFileId: "VID_JW_4", fileUniqueId: "uniq_jw_4" });
    assert.equal(jw1.movie.id, jw2.movie.id);
    assert.equal(jw1.movie.id, jw4.movie.id);
    assert.equal(jw4.movie.title, "Jon Uik");
    assert.equal(jw4.movie.categoryId, "kino");
    assert.deepEqual(
      getEpisodes(jw4.movie.id, true).map((e) => e.episodeNumber).sort((a, b) => a - b),
      [1, 2, 4]
    );

    // 4. Pre-existing messy DB rows get cleaned and grouped automatically by reorganizeAndCleanCatalog()
    const db = getDb();
    const now = Date.now();
    const insertRaw = db.prepare(`
      INSERT INTO movies (id, code, title, category_id, genre, description, video_file_id, file_unique_id, year, duration_min, quality, language, access_tier, is_published, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'Drama', 'Test', ?, ?, 2023, 50, '1080p HD', 'O‘zbekcha', 'free', 1, ?, ?)
    `);
    insertRaw.run("raw-nb-1", "9801", "Noto'g'ri burilish Качество: | Озвучка: UZB ( ) Субтитры: x", "kino", "VID_NB1", "uniq_nb1", now, now);
    insertRaw.run("raw-nb-2", "9802", "Noto'g'ri burilish 2 Качество: | Озвучка: UZB", "kino", "VID_NB2", "uniq_nb2", now + 1, now + 1);
    insertRaw.run("raw-nb-7", "9803", "Noto'g'ri burilish 7: Meros Качество: | Озвучка: UZB", "kino", "VID_NB7", "uniq_nb7", now + 2, now + 2);
    insertRaw.run("raw-eg-1", "9811", "Egrilik sari 1.Qism", "serial", "VID_EG1", "uniq_eg1", now + 3, now + 3);
    insertRaw.run("raw-eg-7", "9812", "Egrilik sari 1-mavsum 7-qism", "serial", "VID_EG7", "uniq_eg7", now + 4, now + 4);
    insertRaw.run("raw-eg-34", "9813", "Egrilik sari 3-mavsum 4-qism", "serial", "VID_EG34", "uniq_eg34", now + 5, now + 5);
    insertRaw.run("raw-au-1", "9821", "SUPER PREMYERA Ajdar uyi -yil 15-iyul FORMATDA", "serial", "VID_AU1", "uniq_au1", now + 6, now + 6);
    insertRaw.run("raw-au-2", "9822", "Ajdar uyi 18+", "serial", "VID_AU2", "uniq_au2", now + 7, now + 7);
    insertRaw.run("raw-uz-1", "9831", "BOSHLANDI ! Uzuklar hukmdori: Qudrat Uzuklari", "serial", "VID_UZ1", "uniq_uz1", now + 8, now + 8);
    insertRaw.run("raw-uz-2", "9832", "Uzuklar hukmdori Qudrat uzuklari", "serial", "VID_UZ2", "uniq_uz2", now + 9, now + 9);

    const stats = reorganizeAndCleanCatalog(db);
    assert.ok(stats.mergedGroups >= 4);

    const nbRows = getMovies(true).filter((m) => /noto.{1,2}g.{1,2}ri burilish/i.test(m.title));
    assert.equal(nbRows.length, 1);
    assert.equal(nbRows[0].title, "Noto‘g‘ri burilish");
    assert.equal(nbRows[0].categoryId, "kino");
    assert.deepEqual(
      getEpisodes(nbRows[0].id, true).map((e) => e.episodeNumber).sort((a, b) => a - b),
      [1, 2, 7]
    );

    const egRows = getMovies(true).filter((m) => /egrilik sari/i.test(m.title));
    assert.equal(egRows.length, 1);
    assert.equal(egRows[0].categoryId, "serial");
    assert.deepEqual(
      getEpisodes(egRows[0].id, true)
        .map((e) => [e.season, e.episodeNumber])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      [
        [1, 1],
        [1, 7],
        [3, 4],
      ]
    );

    const auRows = getMovies(true).filter((m) => /ajdar uyi/i.test(m.title));
    assert.equal(auRows.length, 1);
    assert.equal(auRows[0].title, "Ajdar uyi");

    const uzRows = getMovies(true).filter((m) => /uzuklar hukmdori/i.test(m.title));
    assert.equal(uzRows.length, 1);
    assert.equal(uzRows[0].title, "Uzuklar hukmdori: Qudrat uzuklari");

    // Cleanup test records
    for (const id of [qp.movie.id, sp2.movie.id, aj3.movie.id, jw4.movie.id, nbRows[0].id, egRows[0].id, auRows[0].id, uzRows[0].id]) {
      deleteMovieById(id);
    }
  });

  it("39. Preserved codes & code_redirects on merge (Screenshot 446) and 31-day rotating Telegram inline button styles (Screenshot 447)", () => {
    // Part A: Codes 781, 721, 709, 681 must remain resolvable after reorganizeAndCleanCatalog()
    const db = getDb();
    const now = Date.now();
    const insertRaw = db.prepare(`
      INSERT INTO movies (id, code, title, category_id, genre, description, video_file_id, file_unique_id, year, duration_min, quality, language, access_tier, is_published, created_at, updated_at)
      VALUES (?, ?, ?, 'serial', 'Drama', 'Test', ?, ?, 2024, 45, '1080p HD', 'O‘zbekcha', 'free', 1, ?, ?)
    `);
    insertRaw.run("raw-eg-c1", "721", "Egrilik sari 1.Qism", "VID_EGC_1", "uniq_egc_1", now, now);
    insertRaw.run("raw-eg-c5", "681", "Egrilik sari 5.Qism", "VID_EGC_5", "uniq_egc_5", now + 1, now + 1);
    insertRaw.run("raw-eg-c7", "781", "Egrilik sari 7.Qism", "VID_EGC_7", "uniq_egc_7", now + 2, now + 2);
    // Duplicate file_unique_id row to test code_redirects fallback
    insertRaw.run("raw-eg-c7-dup", "709", "Egrilik sari 7.Qism", "VID_EGC_7", "uniq_egc_7", now + 3, now + 3);

    reorganizeAndCleanCatalog(db);

    // Parent row 721 stays the series master code and resolves via getMovieByCode
    const parentMaster = getMovieByCode("721", true);
    assert.ok(parentMaster, "Expected parent code 721 to resolve to the series");
    assert.equal(parentMaster.title, "Egrilik sari");

    // Merged sibling rows 681 and 781 keep their exact original codes on episodes AND resolve via getMovieByCode
    for (const code of ["681", "781"]) {
      const epRes = getEpisodeByCode(code);
      assert.ok(epRes, `Expected episode code ${code} to remain resolvable`);
      assert.equal(epRes.episode.code, code);
      const mv = getMovieByCode(code, true);
      assert.ok(mv, `Expected getMovieByCode(${code}) to resolve via redirect`);
    }

    // Duplicate code 709 must still resolve to the merged series/episode via code_redirects
    const redirectedMovie = getMovieByCode("709", true);
    assert.ok(redirectedMovie, "Expected duplicate code 709 to resolve via code_redirects");
    assert.equal(redirectedMovie.title, "Egrilik sari");
    const redirectedEp = getEpisodeByCode("709");
    assert.ok(redirectedEp, "Expected duplicate code 709 to resolve to episode 781 via code_redirects");
    assert.equal(redirectedEp.episode.code, "781");

    const egCleanupRows = getMovies(true).filter((m) => /egrilik sari/i.test(m.title));
    for (const r of egCleanupRows) {
      deleteMovieById(r.id);
    }

    // Part B: Cohesive daily inline button themes (ONE unified base color + contrasting selected accent) + immutability
    const samplePayload: Record<string, unknown> = {
      chat_id: 1,
      text: "Tariflar",
      reply_markup: {
        inline_keyboard: [
          [{ text: "Free", callback_data: "t:free" }, { text: "● Premium", callback_data: "t:prem" }, { text: "VIP", callback_data: "t:vip" }],
          [{ text: "30 kun", callback_data: "d:30" }, { text: "• 90 kun", callback_data: "d:90" }],
        ],
      },
    };

    const allowedStyles = new Set(["primary", "danger", undefined]);
    for (let day = 1; day <= 31; day++) {
      const styled = applyDailyButtonStyles(samplePayload, day)!;
      const kb = (styled.reply_markup as { inline_keyboard: Array<Array<{ text: string; style?: string }>> }).inline_keyboard;
      const flat = kb.flat();
      for (const btn of flat) {
        assert.ok(allowedStyles.has(btn.style), `Unexpected button style: ${String(btn.style)}`);
      }
      // Normal buttons remain neutral (no rainbow colors per user mandate)
      const regularStyles = new Set(
        flat.filter((b) => !/^(?:●|• )/.test(b.text)).map((b) => b.style ?? "default")
      );
      assert.deepEqual([...regularStyles], ["default"], `Regular buttons must stay clean neutral on day ${day}`);
      // Selected buttons stay blue (primary)
      const selectedStyles = new Set(
        flat.filter((b) => /^(?:●|• )/.test(b.text)).map((b) => b.style ?? "default")
      );
      assert.deepEqual([...selectedStyles], ["primary"], `Selected buttons must be blue (primary) on day ${day}`);
    }

    // Original payload must not be mutated
    const origBtn = (samplePayload.reply_markup as { inline_keyboard: Array<Array<{ style?: string }>> }).inline_keyboard[0][0];
    assert.equal(origBtn.style, undefined);

    // Semantic destructive override & preserving explicit style
    const semanticPayload = applyDailyButtonStyles(
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "❌ Bekor qilish", callback_data: "cancel" },
              { text: "● Tanlangan", callback_data: "ok" },
            ],
            [
              { text: "Kino", callback_data: "m:9", style: "danger" },
              { text: "Asosiy menyu", callback_data: "home" },
            ],
          ],
        },
      },
      1
    )!;
    const semKb = (semanticPayload.reply_markup as { inline_keyboard: Array<Array<{ style?: string }>> }).inline_keyboard;
    assert.equal(semKb[0][0].style, "danger");
    assert.equal(semKb[0][1].style, "primary");
    assert.equal(semKb[1][0].style, "danger");
    assert.equal(semKb[1][1].style, undefined);
  });

  it("40. Movie franchises show clean chronological film titles (no fasl/qism), single-season omits 1-mavsum, multi-season avoids duplicate qism, bare numeric titles detected (Screenshots 454-456)", () => {
    // Remove any Qasoskorlar rows created by earlier tests so chronological slot assertions are isolated
    for (const prev of getMovies(true).filter((m) => /qasoskor/i.test(m.title))) {
      deleteMovieById(prev.id);
    }

    // 1. Qasoskorlar uploaded OUT of release order -> grouped in 'kino' strictly chronologically with ZERO fasl/qism noise
    const av4 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Qasoskorlar: Intiho (2019)",
      categoryId: "kino",
      year: 2019,
      telegramFileId: "VID_AV_4",
      fileUniqueId: "uniq_av_4",
    });
    const av1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Qasoskorlar 1 (2012)",
      categoryId: "kino",
      year: 2012,
      telegramFileId: "VID_AV_1",
      fileUniqueId: "uniq_av_1",
    });
    const av2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Qasoskorlar: Altron davri (2015)",
      categoryId: "kino",
      year: 2015,
      telegramFileId: "VID_AV_2",
      fileUniqueId: "uniq_av_2",
    });
    const av3 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Qasoskorlar: Cheksizlik jangi (2018)",
      categoryId: "kino",
      year: 2018,
      telegramFileId: "VID_AV_3",
      fileUniqueId: "uniq_av_3",
    });

    assert.equal(av1.movie.id, av4.movie.id);
    assert.equal(av2.movie.id, av4.movie.id);
    assert.equal(av3.movie.id, av4.movie.id);
    assert.equal(av1.movie.title, "Qasoskorlar");
    assert.equal(av1.movie.categoryId, "kino");

    const avEps = getEpisodes(av1.movie.id, true).sort((a, b) => a.episodeNumber - b.episodeNumber);
    assert.deepEqual(
      avEps.map((e) => [e.episodeNumber, e.title]),
      [
        [1, "Qasoskorlar"],
        [2, "Qasoskorlar: Altronga qarşi"],
        [3, "Qasoskorlar: Cheksizlik jangi"],
        [4, "Qasoskorlar: Intiho"],
      ]
    );

    const avMenu = buildEpisodesMenuPayload(av1.movie, 1, 1, true);
    assert.doesNotMatch(avMenu.text, /mavsum|fasl|ta qism/i);
    assert.match(avMenu.text, /4 ta film/i);
    const avButtons = avMenu.inline_keyboard.flat().map((b) => b.text);
    assert.ok(avButtons.includes("▶️ Qasoskorlar"));
    assert.ok(avButtons.includes("▶️ Qasoskorlar: Altronga qarşi"));
    assert.ok(avButtons.includes("▶️ Qasoskorlar: Cheksizlik jangi"));
    assert.ok(avButtons.includes("▶️ Qasoskorlar: Intiho"));
    assert.equal(avButtons.some((t) => /qism|fasl|mavsum/i.test(t)), false);

    const avCap = buildMovieInfoCaption(av1.movie, avEps[1], "@CINEROVA_Bot", 1);
    assert.match(avCap, /Qasoskorlar: Altronga qarşi/);
    assert.doesNotMatch(avCap, /fasl|mavsum|qism/i);

    // 2. Single-season series (Borsa kelmas, 12 episodes): omits fake 1-mavsum & avoids duplicate N-qism: N-qism
    const bk = upsertMovie({
      code: "9961",
      title: "Borsa kelmas",
      categoryId: "serial",
      genre: "Drama",
      year: 2026,
      durationMin: 45,
      quality: "1080p HD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Test single-season serial",
    });
    for (let i = 1; i <= 12; i++) {
      addSeriesEpisode({
        movieId: bk.id,
        season: 1,
        episodeNumber: i,
        title: `${i}-qism`,
        videoFileId: `VID_BK_${i}`,
        durationMin: 45,
      });
    }
    const bkMenu = buildEpisodesMenuPayload(bk, 1, 1, true);
    assert.doesNotMatch(bkMenu.text, /1-mavsum|1-fasl/i);
    const bkEp5 = getEpisodes(bk.id, true).find((e) => e.episodeNumber === 5)!;
    const bkCap = buildMovieInfoCaption(bk, bkEp5, "@CINEROVA_Bot", 1);
    assert.match(bkCap, /5-qism/);
    assert.doesNotMatch(bkCap, /1-mavsum|1-fasl|5-qism:\s*5-qism/i);

    // 3. Multi-season series shows N-mavsum · M-qism with NO duplicate "11-qism: 11-qism"
    const eg = upsertMovie({
      code: "9962",
      title: "Egrilik sari",
      categoryId: "serial",
      genre: "Kriminal",
      year: 2008,
      durationMin: 47,
      quality: "1080p HD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Test multi-season serial",
    });
    addSeriesEpisode({ movieId: eg.id, season: 1, episodeNumber: 1, title: "1-qism", videoFileId: "VID_EG_S1E1", durationMin: 47 });
    const egS3E11 = addSeriesEpisode({ movieId: eg.id, season: 3, episodeNumber: 11, title: "11-qism", videoFileId: "VID_EG_S3E11", durationMin: 47 });
    const egCap = buildMovieInfoCaption(eg, egS3E11, "@CINEROVA_Bot", 2);
    assert.match(egCap, /3-mavsum · 11-qism/);
    assert.doesNotMatch(egCap, /11-qism:\s*11-qism/i);

    // 4. Bare numeric/trivial captions detected (Screenshot 455: "( 31 )")
    assert.equal(isBareNumericOrTrivialTitle("( 31 )"), true);
    assert.equal(isBareNumericOrTrivialTitle("31"), true);
    assert.equal(isBareNumericOrTrivialTitle("S03E11"), true);
    assert.equal(isBareNumericOrTrivialTitle("Qasoskorlar"), false);
    assert.equal(stripEpisodeNumberPrefix("4-qism: 4-qism: Intiho"), "Intiho");
    assert.equal(stripEpisodeNumberPrefix("11-qism"), "");

    deleteMovieById(av1.movie.id);
    deleteMovieById(bk.id);
    deleteMovieById(eg.id);
  });

  it("41. Calm Reply Keyboard (no harsh red+green), calm daily inline palettes, manual rename helper, and 60-turn AI menu/reply memory (Screenshot 457)", () => {
    // 1. Bottom Reply Keyboard must stay completely unstyled (calm & neutral) across all 31 days
    const replyKbPayload: Record<string, unknown> = {
      chat_id: 1,
      text: "Asosiy menyu",
      reply_markup: {
        keyboard: [
          [{ text: "Katalog" }, { text: "Qidirish" }],
          [{ text: "Sevimlilar" }, { text: "Profil" }],
        ],
        resize_keyboard: true,
      },
    };
    for (let day = 1; day <= 31; day++) {
      const styled = applyDailyButtonStyles(replyKbPayload, day)!;
      const kb = (styled.reply_markup as { keyboard: Array<Array<{ text: string; style?: string }>> }).keyboard;
      const styles = new Set(kb.flat().map((b) => b.style ?? "default"));
      assert.deepEqual([...styles], ["default"], `Reply keyboard buttons must stay clean neutral on day ${day}`);
    }

    // 2. Inline buttons stay neutral except selected (primary blue) and destructive (danger red)
    const inlineCatalog: Record<string, unknown> = {
      chat_id: 1,
      text: "Katalog",
      reply_markup: {
        inline_keyboard: [
          [{ text: "Kino 1", callback_data: "m:1" }, { text: "● Tanlangan", callback_data: "m:2" }],
          [{ text: "🗑 Öçiriş", callback_data: "del:1" }, { text: "Kino 4", callback_data: "m:4" }],
        ],
      },
    };
    const styledCat = applyDailyButtonStyles(inlineCatalog, 25)!;
    const kbCat = (styledCat.reply_markup as { inline_keyboard: Array<Array<{ text: string; style?: string }>> }).inline_keyboard.flat();
    assert.equal(kbCat[0].style, undefined);
    assert.equal(kbCat[1].style, "primary");
    assert.equal(kbCat[2].style, "danger");
    assert.equal(kbCat[3].style, undefined);

    // 3. Manual movie & episode rename helper works cleanly
    const mv = upsertMovie({
      code: "9971",
      title: "Xato nom 123",
      categoryId: "kino",
      genre: "Drama",
      year: 2025,
      durationMin: 110,
      quality: "1080p HD",
      language: "O‘zbekcha",
      accessTier: "free",
      description: "Rename test",
    });
    const ep = addSeriesEpisode({
      movieId: mv.id,
      season: 1,
      episodeNumber: 1,
      title: "1-qism eski",
      videoFileId: "VID_REN_1",
      durationMin: 110,
    });
    const mvRenamed = renameMovieOrEpisode({ movieId: mv.id, newTitle: "Töğri film nomi", actorName: "Admin" });
    assert.ok(mvRenamed.movie);
    assert.equal(mvRenamed.movie.title, "Töğri film nomi");
    const epRenamed = renameMovieOrEpisode({ episodeId: ep.id, newTitle: "1-qism: Yaxşi nom", actorName: "Admin" });
    assert.ok(epRenamed.episode);
    assert.equal(epRenamed.episode.title, "1-qism: Yaxşi nom");
    deleteMovieById(mv.id);

    // 4. AI session memory holds up to 60 turns, stores menuContext, and recalls older message by Telegram messageId
    const memUser = 777000457;
    appendAiSessionTurn(memUser, "user", "Salom, kino kerak", {
      messageId: 1001,
      menuContext: "Asosiy menyu",
    });
    appendAiSessionTurn(memUser, "assistant", "Qaysi janrdagi kino kerak?");
    attachMessageIdToLastAssistantTurn(memUser, 1002);

    // Push 56 more turns (total 58 <= 60) so the first reply is still retained in the 60-turn window
    for (let i = 1; i <= 28; i++) {
      appendAiSessionTurn(memUser, "user", `Savol ${i}`, {
        messageId: 2000 + i * 2,
        menuContext: i === 28 ? "Katalog -> Serial -> Borsa kelmas" : "Katalog",
      });
      appendAiSessionTurn(memUser, "assistant", `Javob ${i}`, {
        messageId: 2001 + i * 2,
      });
    }

    const stored = getAiSessionMessages(memUser);
    assert.equal(stored.length, 58);
    assert.equal(stored[stored.length - 2].menuContext, "Katalog -> Serial -> Borsa kelmas");

    const recalledUser = getAiSessionTurnByMessageId(memUser, 1001);
    assert.ok(recalledUser);
    assert.equal(recalledUser.text, "Salom, kino kerak");
    assert.equal(recalledUser.menuContext, "Asosiy menyu");

    const recalledBot = getAiSessionTurnByMessageId(memUser, 1002);
    assert.ok(recalledBot);
    assert.equal(recalledBot.role, "assistant");
    assert.equal(recalledBot.text, "Qaysi janrdagi kino kerak?");

    // Pushing 6 more turns caps strictly at 60
    for (let j = 1; j <= 6; j++) {
      appendAiSessionTurn(memUser, "user", `Extra ${j}`, { messageId: 5000 + j });
    }
    assert.equal(getAiSessionMessages(memUser).length, 60);
  });

  it("42. Admin channels table + approval promotion, contest enrollment, /maxfiy 25-min timeout/search quotas/poster update, and 4-way broadcast scopes", () => {
    // 1. listBotAdminChannels merges sponsor + import channels, and approving a sponsor promotes it
    const sponsor = upsertSponsorChannel({
      name: "Hamkor Kino",
      username: "@hamkor_kino_test",
      chatId: "-100999888777",
      isActive: true,
      actorName: "Founder",
    });
    const imp = upsertPendingImportChannel({
      chatId: "-100999888666",
      name: "Import Kino",
      username: "@import_kino_test",
    });
    const merged = listBotAdminChannels();
    assert.ok(merged.some((c) => c.chatId === "-100999888777"));
    assert.ok(merged.some((c) => c.chatId === "-100999888666"));

    const promoted = setImportChannelApproval("-100999888777", "approved");
    assert.ok(promoted, "Approving a sponsor channel from the table should promote it into import_channels");
    assert.equal(promoted.importStatus, "approved");
    const approvedImp = setImportChannelApproval(imp.channel.chatId || imp.channel.id, "approved");
    assert.equal(approvedImp?.importStatus, "approved");
    deleteSponsorChannel(sponsor.id, "Founder");

    // 2. Contest enrollment confirmation persistence
    const contest = startMonthlyContest({ prizeDays: 30 });
    const cUser = 990042001;
    assert.equal(isContestEnrolled(contest.id, cUser), false);
    assert.equal(enrollUserInContest(contest.id, cUser), true);
    assert.equal(isContestEnrolled(contest.id, cUser), true);

    // 3. /maxfiy 25-min auto-close timeout + daily search limits (5 / 50 / 250) + poster fileId update
    assert.equal(HIDDEN_SESSION_TIMEOUT_MS, 25 * 60 * 1000);
    assert.deepEqual(HIDDEN_DAILY_SEARCH_LIMITS, { free: 5, premium: 50, vip: 250 });

    const qUser = 990042002;
    for (let i = 1; i <= 5; i++) {
      const res = consumeHiddenSearchUse(qUser, "free", false);
      assert.equal(res.allowed, true);
      assert.equal(res.used, i);
    }
    const blocked6th = consumeHiddenSearchUse(qUser, "free", false);
    assert.equal(blocked6th.allowed, false);
    assert.equal(blocked6th.remaining, 0);
    const usageAfter = getHiddenSearchUsage(qUser, "free");
    assert.equal(usageAfter.used, 5);
    assert.equal(usageAfter.limit, 5);

    const staffCheck = consumeHiddenSearchUse(qUser, "free", true);
    assert.equal(staffCheck.allowed, true);

    const hiddenMv = upsertMovie({
      code: "q420",
      title: "Maxfiy Poster Test",
      categoryId: "maxfiy_18",
      genre: "Drama",
      year: 2026,
      durationMin: 95,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Poster test",
    });
    assert.equal(setMoviePosterFileId(hiddenMv.id, "AgACAgIAAxk_test_poster"), true);
    const reloaded = getHiddenMovieByCode("q420");
    assert.equal(reloaded?.posterFileId, "AgACAgIAAxk_test_poster");
    deleteMovieById(hiddenMv.id);

    // 4. 4-way BroadcastScope persistence in bulk_queue
    for (const sc of ["main_bot", "channels", "bots", "all_platform"] as const) {
      addCampaign({
        title: `Test ${sc}`,
        message: `Xabar ${sc}`,
        audience: "all",
        scope: sc,
        targetChannelId: sc === "channels" ? "-100999888666" : undefined,
        sentCount: 3,
      });
    }
    const camps = getCampaigns();
    for (const sc of ["main_bot", "channels", "bots", "all_platform"] as const) {
      assert.ok(camps.some((c) => c.title === `Test ${sc}` && c.scope === sc), `Expected scope ${sc} to persist`);
    }
    const chCamp = camps.find((c) => c.title === "Test channels");
    assert.equal(chCamp?.targetChannelId, "-100999888666");
  });

  it("43. Group gatekeeping, franchise grouping (Örgimçak/Çumoli/Kapitan Amerika/Betmen), Public Commands Table, video replace, va /maxfiy tasdiqlash", () => {
    // 1. Group Gatekeeping CRUD & bot membership verification
    const gChatId = "-100777666555";
    const g = upsertGroupGate({
      chatId: gChatId,
      title: "CINEROVA Muhokama",
      username: "cinerova_chat",
      chatType: "supergroup",
      isEnabled: true,
    });
    assert.equal(g.isEnabled, true);
    assert.equal(g.chatType, "supergroup");
    assert.ok(listGroupGates().some((x) => x.chatId === gChatId));

    const testUser = upsertUser(990043001, "Guruh Test", "guruhtest");
    assert.equal(isGroupMemberVerified(gChatId, testUser.id), false);
    markGroupMemberVerified(gChatId, testUser.id);
    assert.equal(isGroupMemberVerified(gChatId, testUser.id), true);
    assert.equal(hasUserStartedBot(testUser.id), true);
    assert.equal(getGroupGate(gChatId)?.verifiedCount, 1);

    const toggled = toggleGroupGate(gChatId);
    assert.equal(toggled?.isEnabled, false);
    assert.equal(deleteGroupGate(gChatId), true);
    assert.equal(getGroupGate(gChatId), null);

    // 2. Upgraded Franchise Grouping (Spider-Man, Ant-Man, Captain America, Batman, Black Panther)
    assert.equal(
      extractFranchiseBaseAndPart("O‘rgimchak odam: Uyga yo‘l yo‘q").baseTitle,
      "Örgimçak odam"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Yangi O‘rgimchak Odam").baseTitle,
      "Örgimçak odam"
    );
    assert.equal(
      extractFranchiseBaseAndPart("O‘rgimchak Odam: Uyga qaytish").baseTitle,
      "Örgimçak odam"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Çumoli odam va ari 2").baseTitle,
      "Çumoli odam"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Kapitan Amerika 2").baseTitle,
      "Kapitan Amerika"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Kapitan Amerika: Birinchi qasoskor").baseTitle,
      "Kapitan Amerika"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Betmen Supermenga qarşi").baseTitle,
      "Betmen"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Betmen Jokerga qarşi").baseTitle,
      "Betmen"
    );
    assert.equal(
      extractFranchiseBaseAndPart("Qora pantera 2: Vakanda abadiy").baseTitle,
      "Qora pantera"
    );

    // 3. Public Commands Registry: includes /maxfiy, ZERO founder commands leaked!
    assert.ok(PUBLIC_BOT_COMMANDS.some((c) => c.command === "/maxfiy"));
    assert.ok(PUBLIC_BOT_COMMANDS.some((c) => c.command === "/buyruqlar"));
    for (const c of PUBLIC_BOT_COMMANDS) {
      assert.equal(/founder|fnd/i.test(c.command), false, `Founder command leaked: ${c.command}`);
    }

    // 4. replaceMovieVideo preserves movie code while updating file ID / URL
    const mv = upsertMovie({
      code: "4300",
      title: "Video Replace Test",
      categoryId: "kino",
      genre: "Drama",
      year: 2026,
      durationMin: 110,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Test",
      telegramFileId: "OLD_FILE_ID",
    });
    const replaced = replaceMovieVideo({
      movieId: mv.id,
      telegramFileId: "NEW_FILE_ID_123",
      videoUrl: "https://example.com/new.mp4",
      actorName: "Admin",
    });
    assert.equal(replaced?.code, "4300");
    assert.equal(replaced?.telegramFileId, "NEW_FILE_ID_123");
    assert.equal(replaced?.videoUrl, "https://example.com/new.mp4");
    deleteMovieById(mv.id);

    // 5. /maxfiy confirmation warning ALWAYS shown (Free AND Unlimited/VIP/Staff!)
    const freeGate = buildHiddenSectionGatePayload(990043002, false);
    assert.match(freeGate.text, /1 ta kiriş limiti/i);
    assert.ok(
      freeGate.inline_keyboard.flat().some((b) => b.callback_data === "hidden:confirm_enter")
    );
    const vipGate = buildHiddenSectionGatePayload(990043003, true);
    assert.match(vipGate.text, /\/maxfiy/i);
    assert.ok(
      vipGate.inline_keyboard.flat().some((b) => b.callback_data === "hidden:confirm_enter")
    );
    assert.equal(vipGate.text.includes("1 ta kiriş limiti"), false);
  });

  it("44. Konkurs start/stop tugmasi, Buyruqlar jadvali asosiy menyuda, Platforma tugmalarisiz admin panel va raqamsiz/dublikatsiz françiza", () => {
    // 1. Admin contest keyboard shows Stop ONLY when contest is active
    const inactiveKb = buildAdminContestKeyboard(null, null).flat();
    assert.ok(inactiveKb.some((b) => b.callback_data === "adm_contest:start"));
    assert.equal(inactiveKb.some((b) => b.callback_data === "adm_contest:stop"), false);

    const started = startMonthlyContest({
      monthKey: "2026-12-t44",
      title: "Oylik Konkurs Test 44",
      minReferrals: 5,
      drawDay: 15,
      prizeDays: 30,
    });
    assert.equal(started.status, "active");

    const activeKb = buildAdminContestKeyboard(started, started).flat();
    assert.ok(activeKb.some((b) => b.callback_data === "adm_contest:stop"));
    assert.ok(activeKb.some((b) => b.callback_data === "adm_contest:finish"));

    const stopped = stopMonthlyContest("Founder");
    assert.equal(stopped?.status, "ended");

    const afterStopKb = buildAdminContestKeyboard(null, stopped).flat();
    assert.ok(afterStopKb.some((b) => b.callback_data === "adm_contest:start"));
    assert.equal(afterStopKb.some((b) => b.callback_data === "adm_contest:stop"), false);

    // 2. Callback guard in server/telegram.ts allows adm_contest:, adm_grp_tog:, adm_ch_pick:
    const tgSource = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSource.includes('data.startsWith("adm_contest:")'));
    assert.ok(tgSource.includes('data.startsWith("adm_grp_tog:")'));
    assert.ok(tgSource.includes('data.startsWith("adm_ch_pick:")'));
    assert.ok(tgSource.includes('callback_data: "adm_contest:stop"'));

    // 3. Regular user main reply keyboard no longer duplicates Buyruqlar jadvali (lives in blue Menyu)
    const regularKb = buildMainReplyKeyboard(false, false);
    const regularTexts = regularKb.keyboard.flat().map((b) => b.text);
    assert.equal(regularTexts.some((t) => /buyruqlar jadvali/i.test(t)), false);

    // 4. Admin panel has NO Platforma (Mini App), NO Platforma (bot içida), and NO Buyruqlar jadvali
    const t44OwnerId = 990044001;
    addOrUpdateTeamMember({
      telegramUserId: t44OwnerId,
      name: "Test44 Owner",
      role: "owner",
    });
    const adminPayload = buildAdminHomePayload(t44OwnerId, false);
    assert.ok(adminPayload);
    const adminBtnTexts = adminPayload.inline_keyboard.flat().map((b) => String(b.text || ""));
    assert.equal(adminBtnTexts.some((t) => /platforma/i.test(t)), false);
    assert.equal(adminBtnTexts.some((t) => /buyruqlar jadvali/i.test(t)), false);
    const t44Member = getTeamMemberByTelegramId(t44OwnerId);
    if (t44Member) removeTeamMemberById(t44Member.id);

    // 5. HiddenCatalogMiniApp card renders description text
    const hiddenMiniSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"),
      "utf8"
    );
    assert.ok(hiddenMiniSrc.includes("item.description?.trim()"));

    // 6. reorganizeAndCleanCatalog strips trailing numbers/subtitles on parent movies and deduplicates duplicate parts
    const db = getDb();
    const now = Date.now();
    const cap = upsertMovie({
      code: "4401",
      title: "Kapitan Amerika 3",
      categoryId: "kino",
      genre: "Jangari",
      year: 2016,
      durationMin: 147,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Kapitan Amerika test",
    });
    const seaId = `sea-t44-${now}`;
    db.prepare(
      "INSERT OR IGNORE INTO series_seasons (id, series_id, season_number, title, created_at) VALUES (?, ?, 1, '1-fasl', ?)"
    ).run(seaId, cap.id, now);
    db.prepare(
      "INSERT INTO episodes (id, movie_id, season_id, season, episode_number, title, code, video_file_id, file_unique_id, duration_min, access_tier, is_published, created_at) VALUES (?, ?, ?, 1, 1, 'Kapitan Amerika 3: Birinçi qasoskor', '440101', 'VID_CAP_1A', 'uniq_cap_1a', 124, 'free', 1, ?)"
    ).run(`ep-t44-1a-${now}`, cap.id, seaId, now);
    db.prepare(
      "INSERT INTO episodes (id, movie_id, season_id, season, episode_number, title, code, video_file_id, file_unique_id, duration_min, access_tier, is_published, created_at) VALUES (?, ?, ?, 1, 2, 'Kapitan Amerika 3: Birinçi qasoskor', '440102', 'VID_CAP_1B', 'uniq_cap_1b', 124, 'free', 1, ?)"
    ).run(`ep-t44-1b-${now}`, cap.id, seaId, now + 10);
    db.prepare(
      "INSERT INTO episodes (id, movie_id, season_id, season, episode_number, title, code, video_file_id, file_unique_id, duration_min, access_tier, is_published, created_at) VALUES (?, ?, ?, 1, 3, 'Kapitan Amerika 3: Fuqarolar uruşi', '440103', 'VID_CAP_3', 'uniq_cap_3', 147, 'free', 1, ?)"
    ).run(`ep-t44-3-${now}`, cap.id, seaId, now + 20);

    const iron = upsertMovie({
      code: "4402",
      title: "Temir odam 3",
      categoryId: "kino",
      genre: "Fantastika",
      year: 2013,
      durationMin: 130,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Temir odam test",
      telegramFileId: "VID_IRON_3",
    });
    const bp = upsertMovie({
      code: "4403",
      title: "Qora pantera 2: Vakanda abadiy",
      categoryId: "kino",
      genre: "Jangari",
      year: 2022,
      durationMin: 161,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Qora pantera test",
      telegramFileId: "VID_BP_2",
    });
    const jw = upsertMovie({
      code: "4404",
      title: "Jon Uik 3",
      categoryId: "kino",
      genre: "Jangari",
      year: 2019,
      durationMin: 131,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Jon Uik test",
      telegramFileId: "VID_JW_3",
    });

    reorganizeAndCleanCatalog(db);

    const capAfter = getMovies(true).find((m) => m.id === cap.id);
    assert.equal(capAfter?.title, "Kapitan Amerika");
    const capEps = getEpisodes(cap.id, true);
    assert.equal(capEps.length, 2, "Duplicate 'Birinçi qasoskor' part must be deduplicated");
    assert.deepEqual(
      capEps.map((e) => e.title),
      ["Kapitan Amerika: Birinçi qasoskor", "Kapitan Amerika: Fuqarolar uruşi"]
    );

    const ironAfter = getMovies(true).find((m) => m.id === iron.id);
    assert.equal(ironAfter?.title, "Temir odam");
    const bpAfter = getMovies(true).find((m) => m.id === bp.id);
    assert.equal(bpAfter?.title, "Qora pantera");
    const jwAfter = getMovies(true).find((m) => m.id === jw.id);
    assert.equal(jwAfter?.title, "Jon Uik");

    deleteMovieById(cap.id);
    deleteMovieById(iron.id);
    deleteMovieById(bp.id);
    deleteMovieById(jw.id);
  });

  it("45. /maxfiy Gmail himoyasi, yagona faol oyna, şaxsiy→asosiy bir tomonlama sinxron, guruh importi, zaxira kanal va darhol öçiriş/bloklaş", () => {
    // 1. Private dev preview URL detection (prevents Google Sign-In in Telegram WebView)
    assert.equal(
      isPrivateDevPreviewUrl("https://ais-dev-3nza6l6b4hp7bmfjtrduwo-132220249384.asia-east1.run.app"),
      true
    );
    assert.equal(isPrivateDevPreviewUrl("http://localhost:3000"), true);
    assert.equal(isPrivateDevPreviewUrl("https://127.0.0.1:3000"), true);
    assert.equal(
      isPrivateDevPreviewUrl("https://ais-pre-3nza6l6b4hp7bmfjtrduwo-132220249384.asia-east1.run.app"),
      false
    );
    assert.equal(isPrivateDevPreviewUrl("https://cinerova.example.com"), false);
    assert.equal(typeof sendTrackedCatalogMessage, "function");

    // 2. One-way catalog isolation: Main <-> Personal Bot
    const mainOnly = upsertMovie({
      code: "4501",
      title: "Asosiy Bot Eksklyuziv",
      categoryId: "kino",
      genre: "Drama",
      year: 2026,
      durationMin: 110,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Faqat asosiy botda turadi",
      telegramFileId: "VID_MAIN_4501",
      fileUniqueId: "uniq_main_4501",
    });
    const personalOnly = upsertMovie({
      code: "4502",
      title: "Şaxsiy Bot Filmi",
      categoryId: "kino",
      genre: "Jangari",
      year: 2026,
      durationMin: 98,
      quality: "1080p HD",
      language: "Özbekça",
      accessTier: "free",
      description: "Şaxsiy botga qöşilgan kino",
      telegramFileId: "VID_PERS_4502",
      fileUniqueId: "uniq_pers_4502",
      sourceBotId: "bot-personal-45",
    });

    assert.equal(
      getMovies(true).some((m) => m.id === personalOnly.id),
      false,
      "Personal bot movie must not appear in main bot before sync"
    );
    const personalList = getMoviesForBot("bot-personal-45", true);
    assert.ok(personalList.some((m) => m.id === personalOnly.id));
    assert.equal(
      personalList.some((m) => m.id === mainOnly.id),
      false,
      "Main bot movie must never leak into personal bot"
    );

    const syncedFirst = syncPersonalBotMovieToMain({
      sourceBotId: "bot-personal-45",
      title: personalOnly.title,
      categoryId: personalOnly.categoryId,
      genre: personalOnly.genre,
      year: personalOnly.year,
      durationMin: personalOnly.durationMin,
      quality: personalOnly.quality,
      language: personalOnly.language,
      description: personalOnly.description,
      telegramFileId: personalOnly.telegramFileId,
      fileUniqueId: personalOnly.fileUniqueId,
      actorName: "Test45",
    });
    assert.equal(syncedFirst.synced, true);
    assert.ok(syncedFirst.movie);
    assert.equal(
      getMovies(true).some((m) => m.id === syncedFirst.movie!.id),
      true
    );

    const syncedDup = syncPersonalBotMovieToMain({
      sourceBotId: "bot-personal-45",
      title: personalOnly.title,
      telegramFileId: personalOnly.telegramFileId,
      fileUniqueId: personalOnly.fileUniqueId,
      actorName: "Test45",
    });
    assert.equal(syncedDup.synced, false);
    assert.equal(syncedDup.reason, "duplicate");

    const syncedTitleDup = syncPersonalBotMovieToMain({
      sourceBotId: "bot-personal-45",
      title: mainOnly.title,
      fileUniqueId: "other_uniq_45",
      actorName: "Test45",
    });
    assert.equal(syncedTitleDup.synced, false);
    assert.equal(syncedTitleDup.reason, "duplicate");

    deleteMovieById(mainOnly.id);
    deleteMovieById(personalOnly.id);
    if (syncedFirst.movie) deleteMovieById(syncedFirst.movie.id);

    // 3. Block-revocation removes bot membership & group verification immediately
    const blkUid = 990045777;
    const blkChat = -100990045777;
    upsertUser(blkUid, "BlokSinov", "blok_sinov");
    upsertGroupGate({ chatId: blkChat, title: "Sinov Guruh 45", isEnabled: true });
    markGroupMemberVerified(blkChat, blkUid);
    assert.equal(hasUserStartedBot(blkUid), true);
    assert.equal(isGroupMemberVerified(blkChat, blkUid), true);
    revokeUserBotMembership(blkUid);
    assert.equal(hasUserStartedBot(blkUid), false);
    assert.equal(isGroupMemberVerified(blkChat, blkUid), false);
    deleteGroupGate(blkChat);

    // 4. Backup / Export channel settings & export history (uses settings.value_json)
    assert.equal(normalizeTelegramChannelRef("https://t.me/zaxira_kino_kanal"), "@zaxira_kino_kanal");
    assert.equal(normalizeTelegramChannelRef("zaxira_kino_kanal"), "@zaxira_kino_kanal");
    assert.equal(normalizeTelegramChannelRef("-1001234567890"), "-1001234567890");

    const bkpCfg = setBackupExportConfig({
      channelRef: "https://t.me/zaxira_kino_kanal",
      autoEnabled: true,
    });
    assert.equal(bkpCfg.channelRef, "@zaxira_kino_kanal");
    assert.equal(bkpCfg.autoEnabled, true);
    assert.equal(isItemExportedToBackup("movie:t45", "@zaxira_kino_kanal"), false);
    markItemExportedToBackup({
      itemKey: "movie:t45",
      movieId: "t45",
      channelRef: "@zaxira_kino_kanal",
      telegramMessageId: 12345,
    });
    assert.equal(isItemExportedToBackup("movie:t45", "@zaxira_kino_kanal"), true);
    assert.equal(getBackupExportConfig().exportedCount, 1);
    clearBackupExportHistory("@zaxira_kino_kanal");
    assert.equal(getBackupExportConfig().exportedCount, 0);
    setBackupExportConfig({ channelRef: "", autoEnabled: false });

    // 5. Source wiring checks in server/telegram.ts
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("hidden:upload_pick"), "/maxfiy must keep in-section upload picker");
    assert.ok(tgSrc.includes("✅ Tasdiqlaş"), "Group gate prompt must require manual Tasdiqlaş");
    assert.ok(tgSrc.includes("sendTrackedCatalogMessage"), "Catalog menus must reuse single active window");
    assert.ok(tgSrc.includes("adm:backup_start"), "Backup channel START button must exist");
    assert.ok(tgSrc.includes("muteBlockedUserAcrossGroups"), "Blocking bot must revoke & re-mute across groups");
    assert.ok(tgSrc.includes("delPromise"), "Group messages must be deleted immediately without waiting");
  });

  it("46. /maxfiy Web App platforma + rasm/video yuklab oliş (galereyaga), yangi obunaçi bildiruşi (bosiladigan nik) va /id qidiruv (request_users)", () => {
    // 1. /maxfiy restores Web App platform button while keeping in-bot fallback
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes('text: "🌐 Maxfiy katalog platformasi", url: webUrl'));
    assert.ok(tgSrc.includes('text: "🌐 Maxfiy katalog platformasi", web_app: { url: webUrl }'));
    assert.ok(tgSrc.includes("notifyStaffNewSubscriber"));
    assert.ok(tgSrc.includes('callback_data: "id_lookup"'));
    assert.ok(tgSrc.includes('activeMode === "awaiting_id_lookup"'));
    assert.ok(tgSrc.includes("request_users:"));

    // 2. server.ts supports download-to-gallery (?download=1 / Content-Disposition: attachment) and safe poster fallback
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes("posterDownloadUrl"));
    assert.ok(srvSrc.includes("videoDownloadUrl"));
    assert.ok(srvSrc.includes("Content-Disposition"));
    assert.ok(srvSrc.includes("getAllRunnablePersonalBots"));
    assert.ok(srvSrc.includes("silentOnError: true"));

    // 3. HiddenCatalogMiniApp provides fullscreen poster preview and direct download buttons
    const miniSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"),
      "utf8"
    );
    assert.ok(miniSrc.includes("activePosterItem"));
    assert.ok(miniSrc.includes("Videoni yuklaş (galereyaga)"));
    assert.ok(miniSrc.includes("Rasmni yuklab oliş (galereyaga)"));
    assert.ok(miniSrc.includes("download"));

    // 4. New subscriber notification includes clickable nickname link, ID, NO @bot handle, and member order number
    const withHandle = buildTelegramProfileLink(555000111, "Aziz <Test>", "@aziz_kino");
    assert.equal(withHandle.url, "https://t.me/aziz_kino");
    assert.equal(withHandle.htmlLink, '<a href="https://t.me/aziz_kino">Aziz &lt;Test&gt;</a>');

    const noHandle = buildTelegramProfileLink(555000222, "Ali", null);
    assert.equal(noHandle.url, "tg://user?id=555000222");
    assert.equal(noHandle.htmlLink, '<a href="tg://user?id=555000222">Ali</a>');

    const subPayload = buildNewSubscriberNotificationPayload({
      user: {
        id: 555000333,
        firstName: "Dilşod",
        username: "@dilshod_uz",
        role: "user",
        isBlocked: false,
        joinedAt: Date.now(),
        lastActiveAt: Date.now(),
        requestsCount: 0,
        referralsCount: 0,
        favoriteCodes: [],
      },
      referrerId: 8744954482,
      memberNumber: 42,
    });
    assert.match(subPayload.text, /<a href="https:\/\/t\.me\/dilshod_uz">Dilşod<\/a>/);
    assert.match(subPayload.text, /<code>555000333<\/code>/);
    assert.equal(subPayload.text.includes("Bot: @"), false);
    assert.match(subPayload.text, /42-a’zosi/);
    assert.equal(subPayload.inline_keyboard[0][0].url, "https://t.me/dilshod_uz");

    // 5. ID Lookup native request_users keyboard & ID card formatting
    const idKb = buildIdLookupKeyboard();
    const flatReq = idKb.keyboard.flat() as Array<{ text: string; request_users?: { user_is_bot?: boolean; request_id?: number } }>;
    assert.ok(flatReq.some((b) => b.request_users && b.request_users.user_is_bot === false));
    assert.ok(flatReq.some((b) => b.request_users && b.request_users.user_is_bot === true));

    const idCard = formatTelegramUserIdCard({
      id: 777888999,
      firstName: "Begona",
      lastName: "Profil",
      username: "begona_uz",
      sourceLabel: "Tanlangan foydalanuvçi ID ma’lumoti",
    });
    assert.match(idCard.text, /<code>777888999<\/code>/);
    assert.match(idCard.text, /<a href="https:\/\/t\.me\/begona_uz">Begona Profil<\/a>/);
    assert.equal(idCard.inline_keyboard[0][0].url, "https://t.me/begona_uz");

    // 6. Public commands registry exposes /id
    assert.ok(PUBLIC_BOT_COMMANDS.some((c) => c.command === "/id"));
  });

  it("47. Köki Menyu tugmasida barcha buyruqlar (oddiy + vakolatli), toza Statistika formati va obunaçi tartib raqami", () => {
    const pubCmds = buildPublicMenuCommands();
    const staffCmds = buildStaffMenuCommands();

    // Public blue Menyu contains ALL user commands including /maxfiy, /id, /buyruqlar, NO admin/founder commands
    const pubNames = pubCmds.map((c) => c.command);
    for (const cmd of ["start", "menu", "katalog", "search", "sevimlilar", "tarix", "profil", "premium", "konkurs", "maxfiy", "ai", "mybot", "buyruqlar", "id", "help"]) {
      assert.ok(pubNames.includes(cmd), `Public menu missing /${cmd}`);
    }
    assert.equal(pubNames.includes("admin"), false);
    assert.equal(pubNames.includes("founder"), false);

    // Staff blue Menyu includes ALL public + management commands, STRICTLY excludes founder
    const staffNames = staffCmds.map((c) => c.command);
    for (const cmd of ["admin", "add", "stat", "reklama", "sozlash"]) {
      assert.ok(staffNames.includes(cmd), `Staff menu missing /${cmd}`);
    }
    assert.ok(staffNames.length > pubNames.length);
    assert.equal(staffNames.includes("founder"), false);
    assert.equal(staffNames.includes("founderadd"), false);

    // Statistika output matches requested line-by-line format and omits complaints/payments/revenue lines
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const statIdx = tgSrc.indexOf('if (canonicalTextRaw === "📊 Statistika")');
    assert.ok(statIdx > 0);
    const statBlock = tgSrc.slice(statIdx, statIdx + 1600);
    assert.ok(statBlock.includes("` Hafta: <b>+${stats.joinedWeek}</b>`"));
    assert.ok(statBlock.includes("` Oy: <b>+${stats.joinedMonth}</b>`"));
    assert.ok(statBlock.includes("` 👑 Faol VIP/Premium: <b>${activeVips}</b>`"));
    assert.ok(statBlock.includes("` 🎨 Multfilmlar: <b>${stats.totalCartoons}</b>`"));
    assert.ok(statBlock.includes("` 📦 Boşqa: <b>${stats.totalOther}</b>`"));
    assert.equal(statBlock.includes("Oçiq şikoyatlar"), false);
    assert.equal(statBlock.includes("Tasdiqlangan tuşum"), false);
  });

  it("48. 515/516 tuzatişlari: ortiqça tugmalar öçirildi, yaşirin bölim faqat /maxfiy içida, rasm+video kafolati", () => {
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");

    // 1. Buyruqlar jadvali removed from main keyboard; Maxfiy katalog (rasm va tavsif) completely removed from /maxfiy
    const userKb = buildMainReplyKeyboard(false, false);
    assert.equal(
      userKb.keyboard.flat().some((b) => /buyruqlar jadvali/i.test(b.text)),
      false
    );
    assert.ok(userKb.keyboard.flat().some((b) => b.text === "🤖 Şaxsiy bot oçiş"));
    assert.equal(tgSrc.includes('text: "📂 Maxfiy katalog (rasm va tavsif)"'), false);
    assert.equal(tgSrc.includes("hidden:cat:all:1"), false);

    // 2. Screenshot 516: hidden category appears ONLY in /maxfiy, NEVER in normal admin picker
    const secretCat = addCategory({
      name: "TestSecret516",
      description: "Yaşirin test bölimi",
      isHidden: true,
    });
    const normalPickerCb = buildAdminCategoryPickerMarkup()
      .inline_keyboard.flat()
      .map((b) => b.callback_data);
    assert.equal(normalPickerCb.includes(`adm_add_cat:${secretCat.id}`), false);
    assert.ok(getHiddenCategories().some((c) => c.id === secretCat.id));
    assert.ok(tgSrc.includes("if (!isAuto && cat?.isHidden)"));

    // 3. Toggling an existing visible category to hidden automatically isolates it into /maxfiy
    const tempCat = addCategory({
      name: "TestToggle516",
      description: "Vaqtinçalik bölim",
      isHidden: false,
    });
    assert.ok(
      buildAdminCategoryPickerMarkup()
        .inline_keyboard.flat()
        .some((b) => b.callback_data === `adm_add_cat:${tempCat.id}`)
    );
    setCategoryHidden(tempCat.id, true);
    assert.equal(
      buildAdminCategoryPickerMarkup()
        .inline_keyboard.flat()
        .some((b) => b.callback_data === `adm_add_cat:${tempCat.id}`),
      false
    );
    assert.ok(getHiddenCategories().some((c) => c.id === tempCat.id));

    // 4. Hidden upload persists BOTH posterFileId and telegramFileId (including attaching poster on subsequent part)
    const first = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Maxfiy Sinov Film 516 1-qism",
      categoryId: secretCat.id,
      forceCategoryId: secretCat.id,
      isHiddenSection: true,
      telegramFileId: "vid_hidden_516_1",
      addedById: 8744954482,
    });
    assert.equal(first.movie.telegramFileId || first.episode?.videoFileId, "vid_hidden_516_1");
    const second = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Maxfiy Sinov Film 516 2-qism",
      parentMovieId: first.movie.id,
      categoryId: secretCat.id,
      forceCategoryId: secretCat.id,
      isHiddenSection: true,
      posterFileId: "poster_hidden_516",
      telegramFileId: "vid_hidden_516_2",
      addedById: 8744954482,
    });
    assert.equal(second.movie.posterFileId, "poster_hidden_516");
    assert.ok(tgSrc.includes('activeMode === "admin_hidden_upload"'));
    assert.ok(tgSrc.includes("setMoviePosterFileId(saved.movie.id, vidThumbId)"));

    // 5. server.ts media proxy retries expired file_id paths, uses res.on("close"), and falls back to first episode video
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes("resolveTelegramFileUrl(opts.fileId, true)"));
    assert.ok(srvSrc.includes('res.on("close"'));
    assert.ok(srvSrc.includes("const firstPlayableEp = eps.find((e) => e.hasVideo)"));
  });

  it("49. Live Tashkent clock prevents AI date hallucination and server status exposes resolved /maxfiy URL", async () => {
    // 1. Exact Tashkent UTC+5 calculation for 2026-12-21 13:18 UTC (= 18:18 Tashkent)
    const sampleMs = Date.UTC(2026, 11, 21, 13, 18, 0);
    const clock = getLiveTashkentClock(sampleMs);
    assert.equal(clock.year, 2026);
    assert.equal(clock.monthName, "dekabr");
    assert.equal(clock.day, 21);
    assert.equal(clock.weekdayName, "duşanba");
    assert.equal(clock.timeLabelUz, "18:18");
    assert.equal(clock.daysToNewYear, 10);

    const ctx = buildLiveTashkentClockContext(sampleMs);
    assert.ok(ctx.includes("2026-yil 21-dekabr, duşanba"));
    assert.ok(ctx.includes("10 kun"));
    assert.ok(ctx.includes("soat 18:18"));

    // 2. Deterministic AI fast-path returns live Tashkent date/weekday and real New Year countdown
    const liveNow = getLiveTashkentClock();
    const dateReply = await runUnifiedAiTurn({
      userId: 990049001,
      message: "bugun qaysi kun",
      openChatMode: true,
    });
    assert.ok(dateReply.reply.includes(liveNow.dateLabelUz));
    assert.ok(!dateReply.reply.includes("21-may"));

    const newYearReply = await runUnifiedAiTurn({
      userId: 990049001,
      message: "yangi yilga qancha qoldi",
      openChatMode: true,
    });
    assert.ok(newYearReply.reply.includes(`${liveNow.daysToNewYear} kun`));
    assert.ok(newYearReply.reply.includes(`${liveNow.year + 1}-yil`));

    // 3. server.ts injects live clock into /api/hidden/chat & /api/assistant and exposes resolvedMaxfiyBaseUrl
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes("resolvedMaxfiyBaseUrl: resolvedBaseUrl"));
    assert.ok(srvSrc.includes("isPrivateDevPreview"));
    assert.ok((srvSrc.match(/buildLiveTashkentClockContext\(\)/g) || []).length >= 2);
  });

  it("50. Arena online Şaxmat/Şaşka, 48h chat auto-cleanup, bot button, invites, and 20 MB upload", () => {
    // 1. Bot main keyboard has '♟ Öyinlar va Çat' and /oyin + /chat registered
    const kb = buildMainReplyKeyboard(false, false);
    assert.ok(kb.keyboard.flat().some((b) => b.text === "♟ Öyinlar va Çat"));
    assert.ok(PUBLIC_BOT_COMMANDS.some((c) => c.command === "/oyin"));
    assert.ok(PUBLIC_BOT_COMMANDS.some((c) => c.command === "/chat"));
    const arenaPayload = buildArenaHomePayload({
      userId: 123456,
      userName: "Sinov",
      appUrl: "https://example.org",
    });
    const arenaBtns = arenaPayload.reply_markup.inline_keyboard.flat();
    assert.ok(arenaBtns.some((b) => String(b.text).includes("Şaxmat")));
    assert.ok(arenaBtns.some((b) => String(b.text).includes("Şaşka")));
    assert.ok(arenaBtns.some((b) => String(b.text).includes("Jonli Çat")));

    // 2. Classic / Russian Şaşka engine: mandatory capture + backward capture + damka promotion
    const initial = createInitialCheckersState();
    assert.equal(getLegalCheckersMoves(initial).length, 7);
    const step1 = applyCheckersMove(initial, { r: 5, c: 0 }, { r: 4, c: 1 });
    assert.equal(step1.ok, true);
    if (step1.ok) {
      assert.equal(step1.state.turn, "b");
    }

    // Set up mandatory backward capture scenario
    const custom = createInitialCheckersState();
    custom.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    custom.board[3][3] = "w";
    custom.board[4][4] = "b"; // behind white -> white must still capture backward!
    custom.board[2][0] = "w"; // unrelated quiet piece
    custom.turn = "w";
    const mand = getLegalCheckersMoves(custom);
    assert.equal(mand.length, 1);
    assert.deepEqual(mand[0].from, { r: 3, c: 3 });
    assert.deepEqual(mand[0].to, { r: 5, c: 5 });
    const rejected = applyCheckersMove(custom, { r: 2, c: 0 }, { r: 1, c: 1 });
    assert.equal(rejected.ok, false);
    const accepted = applyCheckersMove(custom, { r: 3, c: 3 }, { r: 5, c: 5 });
    assert.equal(accepted.ok, true);
    if (accepted.ok) {
      assert.equal(accepted.state.board[4][4], null);
      assert.equal(accepted.state.capturedByWhite, 1);
    }

    // 3. Chess multiplayer room: create, join, legal move, invalid move rejection
    const room = createArenaGameRoom({
      gameType: "chess",
      mode: "friend",
      creatorId: 9100001,
      creatorName: "Ali",
      preferredColor: "w",
    });
    assert.equal(room.status, "waiting");
    const joined = joinArenaGameRoom(room.roomCode, 9100002, "Vali");
    assert.equal(joined.ok, true);
    if (joined.ok) {
      assert.equal(joined.game.status, "playing");
      // Wrong turn blocked
      const wrongTurn = applyArenaGameMove({
        roomCode: room.roomCode,
        userId: 9100002,
        move: { from: "e7", to: "e5" },
      });
      assert.equal(wrongTurn.ok, false);
      // Legal e2->e4
      const e4 = applyArenaGameMove({
        roomCode: room.roomCode,
        userId: 9100001,
        move: { from: "e2", to: "e4" },
      });
      assert.equal(e4.ok, true);
    }

    // 4. DM room isolation & 48-hour auto-cleanup
    const dmRoom = buildDmRoomId(9100001, 9100002);
    assert.equal(userCanAccessArenaRoom(dmRoom, 9100001), true);
    assert.equal(userCanAccessArenaRoom(dmRoom, 9100002), true);
    assert.equal(userCanAccessArenaRoom(dmRoom, 9100099), false);

    const oldTs = Date.now() - CHAT_RETENTION_MS - 10_000;
    const oldMsg = insertArenaChatMessage({
      roomId: dmRoom,
      senderId: 9100001,
      senderName: "Ali",
      msgType: "text",
      textContent: "Eski 48+ soatlik xabar",
      createdAt: oldTs,
    });
    const freshMsg = insertArenaChatMessage({
      roomId: dmRoom,
      senderId: 9100002,
      senderName: "Vali",
      msgType: "sticker",
      stickerId: "hi_wave",
    });
    const cleaned = cleanupExpiredArenaChat();
    assert.ok(cleaned.deletedMessages >= 1);
    const remaining = listArenaChatMessages(dmRoom, 50);
    assert.equal(remaining.some((m) => m.id === oldMsg.id), false);
    assert.equal(remaining.some((m) => m.id === freshMsg.id), true);

    // 5. Artificial 20 MB upload cap lifted (no software cap)
    assert.ok(MOVIE_UPLOAD_MAX_BYTES > 20 * 1024 * 1024);
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes("/api/hidden/upload-video"));
    assert.ok(srvSrc.includes("/api/arena/chat/upload-image"));
    assert.ok(srvSrc.includes("/api/arena/invite"));
    assert.ok(srvSrc.includes("attachArenaWebSocket(server)"));
  });

  it("51. VIP va Premium bekor qiliş tugmalari alohida (adashmaydigan) va kunlik tugma ranglari barcha 4 Telegram stilini (kök, yaşil, qizil, neytral) aylanadi (Screenshot 531)", () => {
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");

    // 1. Both separate revoke buttons exist in VIP Hub and list view
    assert.ok(tgSrc.includes("🚫 VIPni bekor qiliş"), "VIPni bekor qiliş button missing");
    assert.ok(tgSrc.includes("🚫 Premiumni bekor qiliş"), "Premiumni bekor qiliş button missing");
    assert.ok(tgSrc.includes('callback_data: "adm:revoke_vip_tier:vip"'));
    assert.ok(tgSrc.includes('callback_data: "adm:revoke_vip_tier:premium"'));
    assert.equal(tgSrc.includes('"🚫 Obunani bekor qiliş"'), false, "Old ambiguous revoke button label must be removed");
    assert.ok(tgSrc.includes("adm_vip_rev:${s.tier}:${s.userId}"), "List row revoke callback must encode tier");

    // 2. Daily cohesive themes rotate across ALL 4 Telegram-supported base styles (primary/blue, success/green, danger/red, undefined/neutral)
    const baseStylesSeen = new Set<string>();
    const themeSignatures = new Set<string>();
    for (let day = 1; day <= 12; day++) {
      const theme = getDailyButtonTheme(day);
      baseStylesSeen.add(theme.base ?? "default");
      themeSignatures.add(`${theme.base ?? "default"}:${theme.selected ?? "default"}`);
      assert.notEqual(theme.base ?? "default", theme.selected ?? "default");
    }
    assert.equal(baseStylesSeen.has("primary"), true, "Expected blue (primary) base theme");
    assert.equal(baseStylesSeen.has("success"), true, "Expected green (success) base theme");
    assert.equal(baseStylesSeen.has("danger"), true, "Expected red (danger) base theme");
    assert.equal(baseStylesSeen.has("default"), true, "Expected neutral (default) base theme");
    assert.equal(themeSignatures.size, 12, "Expected 12 distinct daily cohesive themes");
  });

  it("52. Video yuklaş va qöşiq topiş öçirildi; Kino topiş Katalog içida fişka sifatida qoldi; uzatilgan Telegram istoriya xabari töğri işlanadi", () => {
    // 1. Public commands exclude /yuklash and /musiqa, keep /top and ZERO Founder commands
    const cmds = PUBLIC_BOT_COMMANDS.map((c) => c.command);
    assert.equal(cmds.includes("/yuklash"), false);
    assert.equal(cmds.includes("/musiqa"), false);
    assert.ok(cmds.includes("/top"));
    assert.equal(
      cmds.some((c) => /founder/i.test(c)),
      false
    );

    // 2. Reply keyboard has clean base 6 rows with ✨ İmkoniyatlar in Main Menu & NO downloader/music buttons
    const userKb = buildMainReplyKeyboard(false, false);
    assert.deepEqual(
      userKb.keyboard.slice(0, 6).map((r) => r.map((b) => b.text)),
      [
        ["🎬 Katalog", "🔎 Qidiriş"],
        ["❤️ Sevimlilar", "📜 Köriş tarixi"],
        ["👑 Premium", "👤 Profil va Aloqa"],
        ["🤖 AI Yordamçi", "📊 Statistika"],
        ["♟ Öyinlar va Çat", "🤖 Şaxsiy bot oçiş"],
        ["✨ İmkoniyatlar", "🎁 Referal (VIP)"],
      ]
    );
    const flatLabels = userKb.keyboard.flat().map((b) => b.text);
    assert.equal(flatLabels.some((t) => /Yuklab oliş|Qöşiq topiş/i.test(t)), false);

    // 3. Katalog must NOT duplicate İmkoniyatlar or YouTube (both live inside main-menu ✨ İmkoniyatlar!)
    const catPayload = buildCatalogCategoriesPayload();
    const catBtns = catPayload.inline_keyboard.flat();
    assert.equal(catBtns.some((b) => b.callback_data === "eng:hub"), false);
    assert.equal(catBtns.some((b) => /youtube/i.test(String(b.text || ""))), false);

    // 4. telegram.ts handles forwarded Telegram stories explicitly & has no downloader/music flows
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("if (update.message.story)"));
    assert.ok(tgSrc.includes("identifyMediaWithGemini"));
    assert.ok(tgSrc.includes("extractVideoKeyframesAndAudio"));
    assert.equal(tgSrc.includes("downloadVideoFromUrl"), false);
    assert.equal(tgSrc.includes("searchAndDownloadAudio"), false);
    assert.equal(tgSrc.includes("dl_mp3:"), false);
    assert.equal(tgSrc.includes("dl_music:"), false);
  });

  it("53. Cloud PostgreSQL snapshot sync, Telegram /backup va /restore (faqat Founder), va Express 4 SPA fallback", async () => {
    const cloud = await import("../server/cloudBackup.ts");

    // 1. Snapshot creation produces a valid SQLite file that passes integrity & schema checks
    const snap = cloud.createConsistentSqliteSnapshot();
    try {
      assert.equal(cloud.hasSqliteMagicHeader(snap.buffer), true);
      assert.ok(snap.sizeBytes >= 4096);
      const valid = cloud.validateSqliteBuffer(snap.buffer);
      assert.equal(valid.ok, true, valid.error);
      assert.equal(typeof valid.usersCount, "number");
      assert.equal(typeof valid.moviesCount, "number");
    } finally {
      snap.cleanup();
    }

    // 2. Corrupt/non-SQLite buffers are rejected safely
    assert.equal(cloud.validateSqliteBuffer(Buffer.from("not a database")).ok, false);
    assert.equal(cloud.validateSqliteBuffer(Buffer.alloc(8192, 0x41)).ok, false);

    // 3. Status API works cleanly without exposing any secrets
    const status = cloud.getCloudBackupStatus();
    assert.equal(typeof status.cloudConfigured, "boolean");
    assert.equal(typeof status.dbExists, "boolean");

    // 4. Secret Founder commands /backup and /restore are NOT exposed publicly
    const cmds = PUBLIC_BOT_COMMANDS.map((c) => c.command);
    assert.equal(cmds.some((c) => /backup|zaxira|restore|tiklash/i.test(c)), false);

    // 5. server.ts uses Express 4 wildcard fallback, restores from cloud before DB open, and syncs on SIGTERM
    const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(serverSrc.includes('app.get("*"'));
    assert.equal(serverSrc.includes('app.get("/{*path}"'), false);
    assert.ok(serverSrc.includes("restoreDatabaseFromCloudIfConfigured()"));
    assert.ok(serverSrc.includes("startCloudBackupSchedulers(getBotToken)"));
    assert.ok(serverSrc.includes('process.on("SIGTERM"'));

    // 6. telegram.ts guards /backup and /restore strictly to authorized Founder on main bot
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("sendTelegramDatabaseBackup"));
    assert.ok(tgSrc.includes("restoreDatabaseFromBuffer"));
    assert.ok(tgSrc.includes("backup|zaxira"));
    assert.ok(tgSrc.includes("restore|tiklash"));
  });

  it("54. Import/yuklangan videolar çatdan avtomatik öçadi (faqat private) va françiza/qismlar bölimlararo bitta nomga birlaşadi", () => {
    // 1. Auto-cleanup helper exists, guards private chat only, and is wired in all staff upload/import handlers
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("function scheduleImportedMediaCleanup("));
    assert.ok(tgSrc.includes('if (chatType && chatType !== "private") return;'));
    const cleanupCalls = tgSrc.match(/scheduleImportedMediaCleanup\(/g) ?? [];
    assert.ok(cleanupCalls.length >= 9, `Expected >=9 cleanup calls (def + 8 handlers), got ${cleanupCalls.length}`);

    // 2. Parenthesized & dashed sequels group under one base movie
    const f1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Forsaj",
      categoryId: "kino",
      forceCategoryId: "kino",
      telegramFileId: "VID_FORSAJ_1",
      fileUniqueId: "uniq_forsaj_1_t54",
    });
    const f2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Forsaj - 2",
      categoryId: "kino",
      forceCategoryId: "kino",
      telegramFileId: "VID_FORSAJ_2",
      fileUniqueId: "uniq_forsaj_2_t54",
    });
    const f3 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Forsaj (3)",
      categoryId: "kino",
      forceCategoryId: "kino",
      telegramFileId: "VID_FORSAJ_3",
      fileUniqueId: "uniq_forsaj_3_t54",
    });
    assert.equal(f1.movie.id, f2.movie.id);
    assert.equal(f1.movie.id, f3.movie.id);
    assert.ok(getEpisodes(f1.movie.id, true).length >= 3);

    // 3. Cross-category & colon-subtitle grouping ("Avatar" in kino + "Avatar: Suv yöli" in serial/multfilm)
    const av1 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Kiberolam",
      categoryId: "kino",
      forceCategoryId: "kino",
      telegramFileId: "VID_KIBER_1",
      fileUniqueId: "uniq_kiber_1_t54",
    });
    const av2 = smartUpsertMovieOrPart({
      rawTitleOrCaption: "Kiberolam: Yangi ufq",
      categoryId: "multfilm",
      forceCategoryId: "multfilm",
      telegramFileId: "VID_KIBER_2",
      fileUniqueId: "uniq_kiber_2_t54",
    });
    assert.equal(av1.movie.id, av2.movie.id);
    assert.ok(getEpisodes(av1.movie.id, true).length >= 2);
  });

  it("55. Skrinşotlardagi barcha ajralgan kinolar/seriallar/multfilmlar (Qasoskorlar 3 | adabiyat jangi, Akvamen 2, Adolat ligasi 2 Zak snayder, Doctor strange/Doktor Strenj, Kino Kalmar o'yini Uzmovie, Venzdey) birlaşadi va kanal forwardlari çatda öçadi", () => {
    // 1. Noise stripping & colon spacing & pipe/space-after-number franchise parsing
    assert.equal(stripMovieTitleNoise("Kino Kalmar o'yini Uzmovie"), "Kalmar o‘yini");
    assert.equal(
      stripMovieTitleNoise("Yirtqich qushlar:Xarli Kvinning hikoyasi"),
      "Yirtqich qushlar: Xarli Kvinning hikoyasi"
    );
    assert.equal(stripMovieTitleNoise("Doctor strange"), "Doktor Strenj");
    assert.equal(stripMovieTitleNoise("Venzdey Adamslar oilasi"), "Uenzdey");

    const q3 = extractFranchiseBaseAndPart("Qasoskorlar 3 | adabiyat jangi");
    assert.equal(q3.baseTitle, "Qasoskorlar");
    assert.equal(q3.partNumber, 3);
    assert.equal(q3.hasExplicitTrailingNumber, true);

    const jl2 = extractFranchiseBaseAndPart("Adolat ligasi 2 Zak snayder");
    assert.equal(jl2.baseTitle, "Adolat ligasi");
    assert.equal(jl2.partNumber, 2);
    assert.equal(jl2.hasExplicitTrailingNumber, true);

    const aq2 = extractFranchiseBaseAndPart("Akvamen 2");
    assert.equal(aq2.baseTitle, "Akvamen");
    assert.equal(aq2.partNumber, 2);
    assert.equal(aq2.hasExplicitTrailingNumber, true);

    // 2. Pre-existing split DB rows (exact live catalog scenario!) merge via reorganizeAndCleanCatalog()
    const db = getDb();
    const now = Date.now();
    // Clean any conflicting rows from earlier tests
    for (const kw of ["%qasoskorlar%", "%akvamen%", "%adolat ligasi%", "%doktor strenj%", "%doctor strange%", "%kalmar%", "%venzdey%", "%uenzdey%", "%vanda vijin%", "%sirli qasr%"]) {
      const oldRows = db.prepare("SELECT id, code FROM movies WHERE LOWER(title) LIKE ?").all(kw) as Array<{ id: string; code: string }>;
      for (const r of oldRows) {
        db.prepare("DELETE FROM episodes WHERE movie_id = ?").run(r.id);
        db.prepare("DELETE FROM series_seasons WHERE series_id = ?").run(r.id);
        db.prepare("DELETE FROM movies WHERE id = ?").run(r.id);
      }
    }

    const insertRaw = (id: string, code: string, title: string, categoryId: string, vid: string, uniq: string) => {
      db.prepare(`
        INSERT INTO movies (id, code, title, category_id, genre, year, duration_min, quality, language, access_tier, is_premiere, is_published, is_hidden_section, video_file_id, file_unique_id, description, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'Drama', 2022, 120, '1080p HD', 'O‘zbekcha', 'free', 0, 1, 0, ?, ?, 'Test desc', ?, ?)
      `).run(id, code, title, categoryId, vid, uniq, now, now);
    };

    // Split movies in 'kino'
    insertRaw("t55-q1", "95501", "Qasoskorlar", "kino", "VID_T55_Q1", "uniq_t55_q1");
    insertRaw("t55-q3", "95502", "Qasoskorlar 3 | adabiyat jangi", "kino", "VID_T55_Q3", "uniq_t55_q3");
    insertRaw("t55-aq1", "95503", "Akvamen", "kino", "VID_T55_AQ1", "uniq_t55_aq1");
    insertRaw("t55-aq2", "95504", "Akvamen 2", "kino", "VID_T55_AQ2", "uniq_t55_aq2");
    insertRaw("t55-jl1", "95505", "Adolat ligasi", "kino", "VID_T55_JL1", "uniq_t55_jl1");
    insertRaw("t55-jl2", "95506", "Adolat ligasi 2 Zak snayder", "kino", "VID_T55_JL2", "uniq_t55_jl2");
    insertRaw("t55-ds1", "95507", "Doctor strange", "kino", "VID_T55_DS1", "uniq_t55_ds1");
    insertRaw("t55-ds2", "95508", "Doktor Strenj", "kino", "VID_T55_DS1", "uniq_t55_ds1"); // identical duplicate file_unique_id!
    // Misclassified series sitting in 'kino' with noise
    insertRaw("t55-kalmar", "95509", "Kino Kalmar o'yini Uzmovie", "kino", "VID_T55_KAL", "uniq_t55_kal");
    insertRaw("t55-venzdey", "95510", "Venzdey Adamslar oilasi", "kino", "VID_T55_VEN", "uniq_t55_ven");
    insertRaw("t55-vanda", "95511", "Vanda Vijin", "kino", "VID_T55_VAN", "uniq_t55_van");
    // Unknown movie split with pipe & space-number subtitle
    insertRaw("t55-unk1", "95512", "Sirli qasr", "multfilm", "VID_T55_U1", "uniq_t55_u1");
    insertRaw("t55-unk2", "95513", "Sirli qasr | Qaytish", "multfilm", "VID_T55_U2", "uniq_t55_u2");
    insertRaw("t55-unk3", "95514", "Sirli qasr 3 Yangi afsona", "kino", "VID_T55_U3", "uniq_t55_u3");

    const stats = reorganizeAndCleanCatalog(db);
    assert.ok(stats.mergedGroups >= 5);
    assert.ok(stats.mergedMoviesRemoved >= 5);

    const allAfter = getMovies(true);
    const byTitle = (t: string) => allAfter.filter((m) => normalizeTitleKey(m.title) === normalizeTitleKey(t));

    // Qasoskorlar: 1 merged movie with 2 episodes (part 1 + Cheksizlik jangi)
    const qRows = byTitle("Qasoskorlar");
    assert.equal(qRows.length, 1);
    const qEps = getEpisodes(qRows[0].id, true);
    assert.equal(qEps.length, 2);
    assert.ok(qEps.some((e) => /Cheksizlik jangi/i.test(e.title)));

    // Akvamen: 1 merged movie with 2 episodes
    const aqRows = byTitle("Akvamen");
    assert.equal(aqRows.length, 1);
    assert.equal(getEpisodes(aqRows[0].id, true).length, 2);

    // Adolat ligasi: 1 merged movie with 2 episodes (Zak Snayder)
    const jlRows = byTitle("Adolat ligasi");
    assert.equal(jlRows.length, 1);
    const jlEps = getEpisodes(jlRows[0].id, true);
    assert.equal(jlEps.length, 2);
    assert.ok(jlEps.some((e) => /Zak Snayder/i.test(e.title)));

    // Doktor Strenj: 1 deduplicated movie (English & Uzbek unified!)
    const dsRows = byTitle("Doktor Strenj");
    assert.equal(dsRows.length, 1);

    // Kalmar o'yini, Uenzdey, Vanda Vijin moved cleanly to 'serial'
    const kalRows = byTitle("Kalmar o‘yini");
    assert.equal(kalRows.length, 1);
    assert.equal(kalRows[0].categoryId, "serial");

    const venRows = byTitle("Uenzdey");
    assert.equal(venRows.length, 1);
    assert.equal(venRows[0].categoryId, "serial");

    const vanRows = byTitle("Vanda Vijin");
    assert.equal(vanRows.length, 1);
    assert.equal(vanRows[0].categoryId, "serial");

    // Unknown cross-category cartoon franchise merged into ONE multfilm entry with 3 parts!
    const unkRows = byTitle("Sirli qasr");
    assert.equal(unkRows.length, 1);
    assert.equal(unkRows[0].categoryId, "multfilm");
    assert.equal(getEpisodes(unkRows[0].id, true).length, 3);

    // Old codes still resolve via code_redirects!
    const resolvedQ3 = getMovieByCode("95502");
    assert.ok(resolvedQ3);
    assert.equal(resolvedQ3!.id, qRows[0].id);

    // 3. Boot migration bumped to v8 & forwarded channel video import calls scheduleImportedMediaCleanup
    const dbSrc = fs.readFileSync(path.join(process.cwd(), "server/database.ts"), "utf8");
    assert.ok(dbSrc.includes("migration_catalog_clean_group_v8"));
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const cleanupCalls = tgSrc.match(/scheduleImportedMediaCleanup\(/g) ?? [];
    assert.ok(cleanupCalls.length >= 11, `Expected >=11 cleanup calls (incl. channel forward imported + duplicate), got ${cleanupCalls.length}`);
  });

  it("56. Fasllar va bayramlar dvigateli, 32 xil kunlik harakatlanuvçi fon va 24-dekabr uçun har xil rangli Telegram tugmalar", () => {
    // 1. Holidays activate accurately across Uzbekistan & world dates
    const dec24 = resolveDailyAtmosphere(Date.UTC(2026, 11, 24, 12));
    assert.equal(dec24.holiday?.id, "new_year");
    assert.equal(dec24.sceneId, "new_year_gala");
    assert.equal(dec24.season, "winter");

    const jan14 = resolveDailyAtmosphere(Date.UTC(2027, 0, 14, 12));
    assert.equal(jan14.holiday?.id, "defenders_day");
    assert.equal(jan14.holiday?.isPeakDay, true);

    const mar21 = resolveDailyAtmosphere(Date.UTC(2027, 2, 21, 12));
    assert.equal(mar21.holiday?.id, "navruz");
    assert.equal(mar21.season, "spring");

    const sep1 = resolveDailyAtmosphere(Date.UTC(2027, 8, 1, 12));
    assert.equal(sep1.holiday?.id, "independence_day");

    const oct31 = resolveDailyAtmosphere(Date.UTC(2027, 9, 31, 12));
    assert.equal(oct31.holiday?.id, "halloween");
    assert.equal(oct31.season, "autumn");

    // 2. 32 distinct scenes & 30 consecutive non-holiday days rotate uniquely (never capped at 5-6)
    assert.ok(ALL_ATMOSPHERE_SCENES.length >= 30, `Expected >=30 scenes, got ${ALL_ATMOSPHERE_SCENES.length}`);
    const scenesSeen = new Set<string>();
    const seedsSeen = new Set<number>();
    const huesSeen = new Set<number>();
    for (let d = 1; d <= 30; d++) {
      const atm = resolveDailyAtmosphere(Date.UTC(2027, 6, d, 12)); // July = non-holiday summer
      scenesSeen.add(atm.sceneId);
      seedsSeen.add(atm.dailySeed);
      huesSeen.add(atm.hueShift);
    }
    assert.ok(scenesSeen.size >= 15, `Expected >=15 distinct scenes in 30 days, got ${scenesSeen.size}`);
    assert.equal(seedsSeen.size, 30);
    assert.ok(huesSeen.size >= 25);

    // 3. Telegram menus stay clean neutral — ONLY selected button is blue (primary), delete/cancel is red (danger)
    const styled = applyDailyButtonStyles(
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: "Temir odam", callback_data: "m:1" }, { text: "Qasoskorlar", callback_data: "m:2" }],
            [{ text: "❌ Bekor qiliş", callback_data: "cancel" }, { text: "Adolat ligasi", callback_data: "m:4" }],
            [{ text: "● 1-sahifa", callback_data: "p:1" }, { text: "Keyingi", callback_data: "p:2" }],
          ],
        },
      },
      24
    ) as { reply_markup: { inline_keyboard: Array<Array<{ text: string; style?: string }>> } };

    const flatStyled = styled.reply_markup.inline_keyboard.flat();
    assert.equal(flatStyled.find((b) => b.text === "Temir odam")?.style, undefined);
    assert.equal(flatStyled.find((b) => b.text === "Qasoskorlar")?.style, undefined);
    assert.equal(flatStyled.find((b) => b.text === "❌ Bekor qiliş")?.style, "danger");
    assert.equal(flatStyled.find((b) => b.text === "● 1-sahifa")?.style, "primary");

    // 4. Web & Server integration wiring
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes('"/api/atmosphere"'));
    const hiddenSrc = fs.readFileSync(path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"), "utf8");
    assert.equal(hiddenSrc.includes("AtmosphereBackdrop"), false);
    assert.equal(hiddenSrc.includes("Keyingi fon"), false);
    assert.ok(hiddenSrc.includes("https://www.google.com/search?q="));
    const arenaSrc = fs.readFileSync(path.join(process.cwd(), "src/components/ArenaMiniApp.tsx"), "utf8");
    assert.ok(arenaSrc.includes("AtmosphereBackdrop"));
    const appSrc = fs.readFileSync(path.join(process.cwd(), "src/App.tsx"), "utf8");
    assert.ok(appSrc.includes("AtmosphereBackdrop"));
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("sendHolidayGreetingIfDue"));
    assert.ok(tgSrc.includes("Array.isArray(rm.keyboard)"));

    // 5. Living illustrated holiday stage (Qorbobo, Qorqiz, sleigh, gifts) & weather INSIDE buttons CSS
    const stageSrc = fs.readFileSync(path.join(process.cwd(), "src/components/SeasonalStage.tsx"), "utf8");
    assert.ok(stageSrc.includes("Qorbobo"));
    assert.ok(stageSrc.includes("Qorqiz"));
    assert.ok(stageSrc.includes("ss-sleigh"));
    assert.ok(stageSrc.includes("ss-gift"));
    const cssSrc = fs.readFileSync(path.join(process.cwd(), "src/index.css"), "utf8");
    assert.ok(cssSrc.includes("btn-snow-fall"));
    assert.ok(cssSrc.includes("btn-rain-fall"));
    assert.ok(cssSrc.includes("btn-sun-sweep"));
    assert.ok(cssSrc.includes("btn-leaf-drift"));
    assert.equal(hiddenSrc.includes("SeasonalStage"), false);
    assert.ok(hiddenSrc.includes("seasonal-btn"));
  });

  it("57. Kino viktorinasi, film muhokama xonasi (bot başlovçi bilan), Maxfiy/Arena qat’iy ajratilişi va veb-yuklaş olib taşlangani", async () => {
    const {
      getQuizQuestionsForRound,
      gradeQuizSubmission,
      listQuizLeaderboard,
      generateDiscussionBotReply,
    } = await import("../server/arenaFeatures.ts");
    const { isValidArenaRoomId, userCanAccessArenaRoom } = await import("../server/arenaDb.ts");

    // 1. Quiz returns 5 questions, prioritizes New Year in Dec, leaks no correctIndex
    const dec24 = Date.UTC(2026, 11, 24, 12);
    const quiz = getQuizQuestionsForRound(0, dec24);
    assert.equal(quiz.questions.length, 5);
    assert.ok(quiz.questions.some((q) => q.holidayTag === "new_year"));
    for (const q of quiz.questions) {
      assert.equal("correctIndex" in q, false, "Quiz payload must never leak correctIndex");
      assert.equal(q.options.length, 4);
    }

    // 2. Grading & leaderboard persistence
    const testUid = 880_000_571;
    const graded = gradeQuizSubmission({
      userId: testUid,
      displayName: "Test Kinoman",
      answers: quiz.questions.map((q) => ({ questionId: q.id, selectedIndex: 0 })),
    });
    assert.equal(graded.totalQuestions, 5);
    assert.ok(graded.results.every((r) => typeof r.explanationUz === "string" && r.explanationUz.length > 5));
    const leaders = listQuizLeaderboard(20);
    assert.ok(leaders.some((l) => l.userId === testUid));

    // 3. Movie discussion room validation + bot follow-up reply fallback
    assert.equal(isValidArenaRoomId("movie:101"), true);
    assert.equal(userCanAccessArenaRoom("movie:101", 12345), true);
    const botReply = await generateDiscussionBotReply({
      roomId: "movie:101",
      userText: "Juda zor film ekan!",
      userName: "Ali",
      force: true,
    });
    assert.ok(typeof botReply === "string" && botReply.includes("?"), "Bot must ask an engaging follow-up question");

    // 4. Staff-only cross-links, web upload removal, Telegram Muhokama button
    const hiddenSrc = fs.readFileSync(path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"), "utf8");
    assert.ok(hiddenSrc.includes("isStaff &&"), "HiddenCatalogMiniApp must gate Öyin va Çat behind isStaff");
    assert.equal(hiddenSrc.includes("20 MB yuklaş"), false, "20 MB yuklaş button must be removed from web platform");
    assert.equal(hiddenSrc.includes("20 MB video yuklaş"), false, "20 MB video yuklaş button must be removed from empty state");
    assert.equal(hiddenSrc.includes("Birinçi videoni yuklaş"), false, "Hero upload button must be removed");
    assert.equal(hiddenSrc.includes("uploadOpen"), false, "Upload modal must be completely removed");

    const arenaSrc = fs.readFileSync(path.join(process.cwd(), "src/components/ArenaMiniApp.tsx"), "utf8");
    assert.ok(arenaSrc.includes("isStaff &&"), "ArenaMiniApp must gate Maxfiy kino behind isStaff");
    assert.ok(arenaSrc.includes("Viktorina"), "ArenaMiniApp must include Viktorina tab");
    assert.ok(arenaSrc.includes("Kino muhokamasi"), "ArenaMiniApp must include Kino muhokamasi section");
    assert.ok(arenaSrc.includes("ARENA_HOST_BOT_ID"), "ArenaMiniApp must style CINEROVA Bot messages");

    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes('"/api/arena/access"'));
    assert.ok(srvSrc.includes('"/api/arena/quiz"'));
    assert.ok(srvSrc.includes('"/api/arena/quiz/submit"'));
    assert.ok(srvSrc.includes('"/api/arena/discussions"'));
    assert.ok(srvSrc.includes("platformadan olib taşlangan"), "Web upload endpoints must reject uploads");

    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("💬 Muhokama"), "Telegram movie card must include Muhokama button");
  });

  it("58. Darhol video öçiriş, Avatar + Avatar: Suv yöli birlaşişi, 'kanalidan import qilindi' va SEO janr tozalanişi, Yetişmayotgan kinolar, Sirli sovğa, Ovoz beriş va Obunalar", async () => {
    const {
      sanitizeMovieGenre,
      stripImportSpamDescription,
      smartUpsertMovieOrPart,
      reorganizeAndCleanCatalog,
      getMovies,
      getEpisodes,
    } = await import("../server/database.ts");
    const {
      claimDailyGiftBox,
      createWatchPoll,
      castWatchPollVote,
      toggleMovieSubscription,
      toggleGenreSubscription,
      listSubscribersForNewMedia,
      buildMissingMoviesReport,
    } = await import("../server/engagement.ts");

    // 1. SEO genre & import-spam description cleanup (Screenshot 590)
    assert.equal(sanitizeMovieGenre("KINO OZBEK TILIDA VAQT, ФИЛЬМ ВРЕМЯ СМОТРЕТЬ"), "Kino");
    assert.equal(sanitizeMovieGenre("Fantastika, Sarguzasht"), "Fantastika, Sarguzasht");
    assert.equal(stripImportSpamDescription("Vaqt — CİNEROVA Kino olami kanalidan import qilindi."), "");
    assert.equal(
      stripImportSpamDescription("Ajoyib film.\nVaqt — CİNEROVA Kino olami kanalidan import qilindi."),
      "Ajoyib film."
    );

    // 2. Avatar + Avatar: Suv yöli merge into ONE franchise (Screenshot 591)
    smartUpsertMovieOrPart({
      rawTitleOrCaption: "Avatar",
      categoryId: "kino",
      year: 2009,
      genre: "Fantastika",
      telegramFileId: "av1_file_58",
      fileUniqueId: "av1_uniq_58",
    });
    smartUpsertMovieOrPart({
      rawTitleOrCaption: "Avatar: Suv yöli",
      categoryId: "kino",
      year: 2022,
      genre: "Fantastika",
      telegramFileId: "av2_file_58",
      fileUniqueId: "av2_uniq_58",
    });
    reorganizeAndCleanCatalog();
    const avatarRows = getMovies(false).filter((m) => m.title.toLowerCase().startsWith("avatar"));
    assert.equal(avatarRows.length, 1, `Avatar and Avatar: Suv yöli must merge into 1 franchise, got ${avatarRows.map((m) => m.title).join(", ")}`);
    assert.ok(getEpisodes(avatarRows[0].id, true).length >= 2, "Merged Avatar must contain both parts");

    // 3. Daily Mystery Gift Box (1x per day)
    const giftUid = 880_000_581;
    const dec25 = Date.UTC(2026, 11, 25, 12);
    const firstGift = claimDailyGiftBox(giftUid, "Ali", dec25);
    assert.equal(firstGift.alreadyClaimed, false);
    assert.ok(firstGift.boxTitleUz.includes("Yangi yil"));
    const secondGift = claimDailyGiftBox(giftUid, "Ali", dec25);
    assert.equal(secondGift.alreadyClaimed, true);

    // 4. Watch-Together Poll + live voting
    const poll = createWatchPoll({ creatorId: giftUid, creatorName: "Ali", movieCodes: [avatarRows[0].code] });
    assert.ok(poll && poll.options.length >= 2);
    const voted = castWatchPollVote(poll.id, giftUid + 1, poll.options[0].movieCode);
    assert.ok(voted && voted.totalVotes === 1 && voted.options[0].votes === 1);

    // 5. Movie & genre subscriptions
    assert.equal(toggleMovieSubscription(giftUid, avatarRows[0].code), true);
    assert.equal(toggleGenreSubscription(giftUid, "fantastika"), true);
    const subs = listSubscribersForNewMedia(avatarRows[0], true);
    assert.ok(subs.includes(giftUid));

    // 6. Staff Missing Movies Report detects Avatar 3 missing
    const missing = buildMissingMoviesReport();
    assert.ok(
      missing.franchiseMissing.some((f) => f.franchiseTitle === "Avatar"),
      "Missing report should flag Avatar 3: Olov va kul as missing"
    );

    // 7. Instant 0ms video deletion & no import-spam generator in telegram.ts
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.equal(tgSrc.includes("kanalidan import qilindi."), false, "No code may generate 'kanalidan import qilindi' anymore");
    assert.ok(tgSrc.includes("adm:missing_movies"), "Admin panel must include Yetişmayotgan kinolar button");
    assert.ok(tgSrc.includes("eng:gift"), "Telegram bot must wire daily Gift Box");
    assert.ok(tgSrc.includes("eng:poll_menu"), "Telegram bot must wire Watch-Together Polls");
    assert.ok(tgSrc.includes("eng:subs"), "Telegram bot must wire Subscriptions");
    assert.ok(tgSrc.includes("deleteMessage") && tgSrc.includes("IMMEDIATELY (0ms)"), "Videos must delete immediately from chat");
  });

  it("59. Bulut baza himoyasi (anti-wipe/retry), faqat guruh uçun majburiy kanal/guruh + odam qöşiş, qölda Tasdiqlaş va Zayafka (avto/qölda)", () => {
    resetGroupControlSchemaForTest();
    const gId = "-100999888777";
    const chId = "-100555444333";

    // 1. Group-only forced targets (Group -> Channel & Group -> Group)
    addGroupForceTarget({
      groupChatId: gId,
      targetChatId: "@cinerova_test_ch",
      targetTitle: "CINEROVA Kanal",
      targetType: "channel",
    });
    addGroupForceTarget({
      groupChatId: gId,
      targetChatId: "@cinerova_test_grp",
      targetTitle: "CINEROVA Muhokama",
      targetType: "group",
    });
    const targets = listGroupForceTargets(gId);
    assert.equal(targets.length, 2);
    assert.equal(targets.some((t) => t.targetType === "channel"), true);
    assert.equal(targets.some((t) => t.targetType === "group"), true);
    assert.equal(removeGroupForceTargetByRef(gId, "https://t.me/cinerova_test_grp"), true);
    assert.equal(listGroupForceTargets(gId).length, 1);

    // 2. Group settings & invite tracking (self & duplicates ignored)
    const cfg = updateGroupControlSettings(gId, { minInvites: 3, warningTtlSec: 8 });
    assert.equal(cfg.minInvites, 3);
    assert.equal(cfg.warningTtlSec, 8);
    assert.equal(recordGroupInvite(gId, 111, 222), true);
    assert.equal(recordGroupInvite(gId, 111, 222), false); // duplicate ignored
    assert.equal(recordGroupInvite(gId, 111, 111), false); // self-invite ignored
    assert.equal(recordGroupInvite(gId, 111, 333), true);
    assert.equal(getGroupInviteCount(gId, 111), 2);
    assert.equal(getGroupControlSettings(gId).requireBotStart, true);

    // 3. Join requests (channel & group, manual -> auto -> off -> manual)
    const jrCh = upsertJoinRequestChat({
      chatId: chId,
      title: "Yangi Kanal",
      chatType: "channel",
    });
    assert.equal(jrCh.mode, "manual");
    const jrAuto = cycleJoinRequestChatMode(chId);
    assert.equal(jrAuto?.mode, "auto");
    const jrOff = cycleJoinRequestChatMode(chId);
    assert.equal(jrOff?.mode, "off");
    const jrManual = cycleJoinRequestChatMode(chId);
    assert.equal(jrManual?.mode, "manual");

    const pend = upsertPendingJoinRequest({
      chatId: chId,
      userId: 777001,
      firstName: "Hasan",
      username: "hasan_uz",
    });
    assert.equal(countAllPendingJoinRequests(), 1);
    assert.equal(listPendingJoinRequests(chId).length, 1);
    const decided = markJoinRequestDecided(pend.id, "approved");
    assert.equal(decided?.status, "approved");
    assert.equal(countAllPendingJoinRequests(), 0);

    // 4. Static wiring checks
    const backupSrc = fs.readFileSync(path.join(process.cwd(), "server/cloudBackup.ts"), "utf8");
    assert.ok(backupSrc.includes("Anti-wipe guard"), "cloudBackup must guard against overwriting non-empty cloud DB");
    assert.ok(backupSrc.includes("scheduleCloudSync"), "cloudBackup must export debounced scheduleCloudSync");
    assert.ok(backupSrc.includes("maxAttempts = 3"), "cloudBackup must retry cold-start restore");

    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const jrUpdateMatches = tgSrc.match(/"chat_join_request"/g) ?? [];
    assert.ok(jrUpdateMatches.length >= 3, `Expected chat_join_request in all 3 allowed_updates, got ${jrUpdateMatches.length}`);
    assert.ok(tgSrc.includes("adm:join_reqs"), "Admin panel must include Zayafkalar button");
    assert.ok(tgSrc.includes("adm_grp_cfg:"), "Admin panel must include group detail config");
    assert.ok(tgSrc.includes("approveChatJoinRequest"), "Bot must call approveChatJoinRequest");
    assert.ok(tgSrc.includes("declineChatJoinRequest"), "Bot must call declineChatJoinRequest");
    assert.ok(tgSrc.includes("Do NOT auto-unmute on /start grp_"), "Bot must not auto-unmute before manual Tasdiqlash press");
    assert.ok(tgSrc.includes("hasUserStartedBot(userId)"), "Group Tasdiqlash must strictly verify /start in bot");
    assert.ok(!tgSrc.includes("sentToDm"), "Group gate warning must stay INSIDE the group instead of diverting to DM");
  });

  it("60. Neytral tugmalar (faqat kök/qizil), yagona İmkomiyatlar tugmasi, aniq janr aniqlagich (AI+lug‘at) va bot içidagi YouTube proxy platformasi", async () => {
    const dbMod = await import("../server/database.ts");
    const ytMod = await import("../server/youtube.ts");

    // 1. Accurate title -> genre resolution (including stripping SEO spam)
    assert.equal(dbMod.inferAccurateMovieGenre("Avatar: Suv yöli", "KINO OZBEK TILIDA"), "Fantastika, Sarguzasht");
    assert.equal(dbMod.inferAccurateMovieGenre("Vaqt", "ФИЛЬМ ВРЕМЯ СМОТРЕТЬ"), "Fantastika, Triller");
    assert.equal(dbMod.inferAccurateMovieGenre("Taxtlar o‘yini", ""), "Fantastika, Drama");
    assert.equal(dbMod.inferAccurateMovieGenre("Uyda yolg‘iz", "Boshqa"), "Komediya, Oilaviy");
    assert.equal(dbMod.inferAccurateMovieGenre("Şrek", ""), "Multfilm, Komediya");

    // 2. YouTube proxy ID safety & categories
    assert.equal(ytMod.isValidYouTubeId("dQw4w9WgXcQ"), true);
    assert.equal(ytMod.isValidYouTubeId("../etc/passwd"), false);
    assert.ok(ytMod.YOUTUBE_CATEGORIES.length >= 6);

    // 3. Routes & UI wiring
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(srvSrc.includes('"/api/youtube/search"'));
    assert.ok(srvSrc.includes('"/api/youtube/trending"'));
    assert.ok(srvSrc.includes('"/api/youtube/thumb/:id"'));
    assert.ok(srvSrc.includes('"/api/youtube/stream/:id"'));

    const appSrc = fs.readFileSync(path.join(process.cwd(), "src/App.tsx"), "utf8");
    assert.ok(appSrc.includes('"/youtube"'));
    assert.ok(appSrc.includes("YouTubeMiniApp"));

    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("sendEngagementHub"));
    assert.ok(tgSrc.includes("eng:hub"));
    assert.ok(tgSrc.includes("lookupAccurateMovieMetadataOnInternet"));
    assert.ok(tgSrc.includes("/youtube"));
  });

  it("61. Kino-Pasport, köriş xatçöpi, guruhda yopiq buyruqlar, anti-reklama/sökiniş/18+ (5 odam jarima), Zayafka qöllanmasi va raqamlangan Yetişmayotgan kinolar", async () => {
    const engMod = await import("../server/engagement.ts");
    const gcMod = await import("../server/groupControl.ts");
    const dbMod = await import("../server/database.ts");

    // 1. Kino-Pasport level progression
    assert.equal(engMod.resolveKinoLevel(0).levelTitleUz, "Tomoşaçi");
    assert.equal(engMod.resolveKinoLevel(10).levelTitleUz, "Kinoman");
    assert.equal(engMod.resolveKinoLevel(50).levelTitleUz, "Rejissyor");
    assert.equal(engMod.resolveKinoLevel(100).levelTitleUz, "Afsona");
    const uid = 99554411;
    dbMod.recordWatchHistory(uid, "9901", "Test Film 1", "kino", undefined, false);
    assert.equal(engMod.getKinoPassport(uid).totalWatched, 0, "Unconfirmed preview must NOT inflate Kino-Pasport");
    dbMod.confirmWatchHistory(uid, "9901", "Test Film 1", "kino");
    const pp = engMod.getKinoPassport(uid);
    assert.ok(pp.totalWatched >= 1);
    assert.ok(engMod.getMonthlyViewerLeaderboard(10).length >= 1);

    // 2. Watch bookmarks ("Qaysi daqiqada töxtadim?")
    const parsed = engMod.parseBookmarkInputText("1-fasl, 4-qism · 23:15");
    assert.equal(parsed?.season, 1);
    assert.equal(parsed?.episode, 4);
    assert.equal(parsed?.timestampText, "23:15");
    engMod.saveWatchBookmark({
      userId: uid,
      movieCode: "9901",
      movieTitle: "Test Serial",
      season: 1,
      episode: 4,
      timestampText: "23:15",
    });
    const bm = engMod.getWatchBookmark(uid, "9901");
    assert.equal(bm?.timestampText, "23:15");
    assert.equal(bm?.episode, 4);
    assert.equal(engMod.deleteWatchBookmark(uid, "9901"), true);

    // 3. Anti-ad, anti-swear, 18+ classifier & 5-invite fine tracker
    assert.equal(
      gcMod.classifyGroupMessageViolation("18+ porno kanal", { antiAdEnabled: true, antiSwearEnabled: true }),
      "nsfw"
    );
    assert.equal(
      gcMod.classifyGroupMessageViolation("sen ablah iflos", { antiAdEnabled: true, antiSwearEnabled: true }),
      "swear"
    );
    assert.equal(
      gcMod.classifyGroupMessageViolation("Kanalga kiring https://t.me/test", { antiAdEnabled: true, antiSwearEnabled: true }),
      "ad"
    );
    const gid = -100777888999;
    const fineUid = 77665544;
    gcMod.issueGroupPenalty({ groupChatId: gid, userId: fineUid, reason: "18+", requiredInvites: 5 });
    assert.equal(gcMod.evaluateGroupPenaltyStatus(gid, fineUid).remainingInvites, 5);
    gcMod.recordGroupInvite(gid, fineUid, 111111);
    gcMod.recordGroupInvite(gid, fineUid, 222222);
    assert.equal(gcMod.evaluateGroupPenaltyStatus(gid, fineUid).remainingInvites, 3);
    assert.equal(gcMod.clearGroupPenalty(gid, fineUid), true);
    assert.equal(gcMod.evaluateGroupPenaltyStatus(gid, fineUid).hasPenalty, false);

    // 4. Guides & normalized Missing Movies spelling
    assert.ok(gcMod.buildGroupSetupGuideHtml("CINEROVA_Bot", "Test").includes("ZAYAFKA"));
    assert.ok(gcMod.buildJoinRequestGuideHtml().includes("Request Admin Approval"));
    assert.equal(engMod.normalizeDisplayUzbekSpelling("Françizalardagi Noto'g'ri burilish"), "Franşizalardagi Notöğri buriliş");

    // 5. Telegram wiring: hidden group commands, clean YouTube (no Bloksiz, no arrow), numbered missing movies
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes('scope: { type: "all_group_chats" }'));
    assert.ok(tgSrc.includes('text: "🟥 YouTube"'));
    assert.equal(tgSrc.includes("YouTube (Bloksiz)"), false);
    assert.ok(tgSrc.includes("grp:fine_check:"));
    assert.ok(tgSrc.includes("eng:passport"));
    assert.ok(tgSrc.includes("eng:bookmarks"));
    assert.ok(tgSrc.includes("bm:open:"));
    assert.ok(tgSrc.includes("adm_jr_guide"));
    assert.ok(tgSrc.includes("Franşizalardagi yöq qismlar"));
    assert.ok(tgSrc.includes("${i + 1}. <code>${escapeHtml(g.code)}</code>"));
  });

  it("62. Tarixda har filmdan bittadan qolişi, eski kino karta/videosini öçiriş, guruh + Zayafka qat’iy /start tekşiruvi va guruh içidagi jonli öyinlar", async () => {
    const dbMod = await import("../server/database.ts");
    const ggMod = await import("../server/groupGames.ts");

    // 1. Watch history keeps strictly 1 latest entry per (user_id, movie_code)
    const hUid = 88442211;
    dbMod.recordWatchHistory(hUid, "390", "Xalk 1", "kino");
    dbMod.recordWatchHistory(hUid, "390", "Xalk 2", "kino");
    dbMod.recordWatchHistory(hUid, "390", "Xalk 3", "kino");
    const rows = dbMod.getWatchHistory(hUid, 20).filter((r) => r.movieCode === "390");
    assert.equal(rows.length, 1, "Watch history must keep only 1 latest row per movie_code");
    assert.equal(rows[0].movieTitle, "Xalk 3");

    // Dedupe helper handles legacy duplicate rows safely
    const rawDb = dbMod.getDb();
    rawDb.prepare("INSERT INTO history (id, user_id, movie_code, movie_title, category_id, watched_at) VALUES (?, ?, ?, ?, ?, ?)").run(
      "hist_old_391",
      hUid,
      "391",
      "Eski",
      "kino",
      1000
    );
    rawDb.prepare("INSERT INTO history (id, user_id, movie_code, movie_title, category_id, watched_at) VALUES (?, ?, ?, ?, ?, ?)").run(
      "hist_new_391",
      hUid,
      "391",
      "Yangi",
      "kino",
      2000
    );
    const removed = dbMod.dedupeWatchHistoryRows();
    assert.ok(removed >= 1);
    const rows391 = dbMod.getWatchHistory(hUid, 20).filter((r) => r.movieCode === "391");
    assert.equal(rows391.length, 1);
    assert.equal(rows391[0].movieTitle, "Yangi");

    // 2. Group member verification revoke on leave/rejoin
    assert.equal(typeof dbMod.revokeGroupMemberVerified, "function");
    dbMod.revokeGroupMemberVerified(-100123456, 777111);

    // 3. In-group playable Kino Viktorinasi
    const qSession = ggMod.startGroupQuizSession(-100555);
    const qCorrectIdx = qSession.question.correctIndex;
    const qWrongIdx = (qCorrectIdx + 1) % 4;
    assert.equal(ggMod.answerGroupQuiz(qSession.id, 1, "Ali", qCorrectIdx).status, "correct");
    assert.equal(ggMod.answerGroupQuiz(qSession.id, 1, "Ali", qWrongIdx).status, "already");
    assert.equal(ggMod.answerGroupQuiz(qSession.id, 2, "Vali", qWrongIdx).status, "wrong");
    assert.equal(qSession.scores.get(1)?.score, 10);
    assert.equal(qSession.scores.get(2)?.score, 0);
    const qMsg = ggMod.renderGroupQuizMessage(qSession, (s) => s);
    assert.ok(qMsg.text.includes("Guruh Kino Viktorinasi"));
    assert.ok(qMsg.inline_keyboard.flat().some((b) => b.callback_data === `gq:n:${qSession.id}`));
    const adv = ggMod.advanceGroupQuiz(qSession.id);
    assert.equal(adv?.answeredUserIds.size, 0);

    // 4. In-group playable 2-player X va O (Tic-Tac-Toe)
    const xo = ggMod.startGroupXoGame(-100555, { id: 10, name: "Xon" });
    assert.equal(ggMod.playGroupXoMove(xo.id, 20, "Vali", 0).status, "not_your_turn");
    assert.equal(ggMod.playGroupXoMove(xo.id, 10, "Xon", 0).status, "ok"); // X at 0
    assert.equal(ggMod.playGroupXoMove(xo.id, 10, "Xon", 1).status, "not_your_turn");
    assert.equal(ggMod.playGroupXoMove(xo.id, 20, "Vali", 3).status, "ok"); // O at 3
    assert.equal(ggMod.playGroupXoMove(xo.id, 30, "Mehmon", 4).status, "spectator");
    assert.equal(ggMod.playGroupXoMove(xo.id, 10, "Xon", 1).status, "ok"); // X at 1
    assert.equal(ggMod.playGroupXoMove(xo.id, 20, "Vali", 4).status, "ok"); // O at 4
    const winRes = ggMod.playGroupXoMove(xo.id, 10, "Xon", 2); // X wins top row
    assert.equal(winRes.status, "ok");
    assert.equal(winRes.game?.winner, "X");
    assert.ok(ggMod.renderGroupXoMessage(xo, (s) => s).text.includes("Ğolib"));

    // 5. Telegram wiring checks
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("activeMovieCardMsgIds"), "Previous movie card must be tracked and deleted");
    assert.ok(tgSrc.includes("activeMovieVideoMsgIds"), "Previous movie video must be tracked and deleted");
    assert.ok(tgSrc.includes("jr:verify:"), "Zayafka /start verification callback must exist");
    assert.ok(tgSrc.includes("gq:new") && tgSrc.includes("gx:new"), "In-group game callbacks must exist");
    assert.ok(tgSrc.includes("/start arena") || tgSrc.includes('"arena"'), "Arena deep-link must exist");
    assert.ok(tgSrc.includes("adm_jr_ok:") && tgSrc.includes("adm_jr_all:approve"), "Manual join-request approvals must exist");
    assert.ok(tgSrc.includes("revokeGroupMemberVerified"), "Group leave/rejoin must revoke verification");
    assert.ok(tgSrc.includes("2 kişilik") && !tgSrc.includes("2 kiŞi"), "Uzbek typo kiŞi must be fixed");
  });

  it("63. Multfilm aniqlagich (Hayvonlar şahri), Premyera tozalanişi, takroriy nom qirqilişi, haqiqiy köriş hisobi, 3 kunlik savat + 10 daqiqa oldin Founder arxivi va avto guruh gate", async () => {
    const dbMod = await import("../server/database.ts");
    const engMod = await import("../server/engagement.ts");
    const trashMod = await import("../server/trashArchive.ts");

    // 1. Animated title classification & Premyera genre rejection
    assert.equal(dbMod.isCartoonOrMultfilmText("Hayvonlar şahri"), true);
    assert.equal(dbMod.isCartoonOrMultfilmText("Zootopia 2"), true);
    assert.equal(dbMod.isCartoonOrMultfilmText("Muzlik davri"), true);
    assert.equal(dbMod.isCartoonOrMultfilmText("Kung fu panda"), true);
    assert.equal(dbMod.isCartoonOrMultfilmText("Jon Uik 4"), false);
    assert.equal(dbMod.sanitizeMovieGenre("Premyera"), "Kino");
    assert.equal(dbMod.inferAccurateMovieGenre("Hayvonlar şahri", "Premyera", "multfilm"), "Multfilm, Komediya");
    assert.equal(
      dbMod.dedupeRepeatedTitlePrefix("Hayvonlar şahri: Hayvonlar şahri: Hayvonlar şahri 2", "Hayvonlar şahri"),
      "Hayvonlar şahri 2"
    );

    // 2. Confirmed watch tracking excludes casual browsing
    const testerId = 77112233;
    dbMod.recordWatchHistory(testerId, "63", "Hayvonlar şahri", "multfilm", undefined, false);
    assert.equal(engMod.getKinoPassport(testerId).totalWatched, 0);
    assert.equal(engMod.getMonthlyViewerLeaderboard(20).some((x) => x.userId === testerId), false);
    const firstConfirm = dbMod.confirmWatchHistory(testerId, "63", "Hayvonlar şahri", "multfilm");
    assert.equal(firstConfirm.alreadyConfirmed, false);
    assert.equal(engMod.getKinoPassport(testerId).totalWatched, 1);
    assert.equal(dbMod.confirmWatchHistory(testerId, "63", "Hayvonlar şahri", "multfilm").alreadyConfirmed, true);

    // 3. Personal user 3-day history clear & restore
    const uBatch = trashMod.moveUserWatchHistoryToTrash(testerId);
    assert.ok(uBatch && uBatch.historyCount >= 1);
    assert.equal(dbMod.getWatchHistory(testerId, 10).length, 0);
    const uRestore = trashMod.restoreUserWatchHistoryFromTrash(testerId, uBatch!.id);
    assert.equal(uRestore.ok, true);
    assert.equal(dbMod.getWatchHistory(testerId, 10).length, 1);

    // 4. Founder global 3-day trash bin + 10-min pre-purge archive warning + permanent purge + Founder-only restore
    const seedMoviesBefore = dbMod.getMovies(false).length;
    const { batch, archive } = trashMod.moveGlobalMoviesAndHistoryToTrash(8744954482, 3 * 24 * 3600_000);
    assert.equal(batch.status, "trashed");
    assert.ok(archive.id.startsWith("far_"));

    let warnedCalled = 0;
    let purgedCalled = 0;
    // Simulate 9 minutes before purge -> MUST send 10-min warning + backup file to Founder, NOT purge yet!
    const warnTick = await trashMod.processDueTrashBatches({
      nowMs: batch.purgeAt - 9 * 60_000,
      sendPrePurgeWarningToFounder: async ({ reportText, snapshot }) => {
        warnedCalled += 1;
        assert.ok(reportText.includes("CINEROVA"));
        assert.ok(Array.isArray(snapshot.movies));
      },
      sendPurgedNoticeToFounder: async () => {
        purgedCalled += 1;
      },
    });
    assert.equal(warnTick.warned, 1);
    assert.equal(warnTick.purged, 0);
    assert.ok(warnedCalled >= 1);
    assert.equal(purgedCalled, 0);

    // Simulate after 3-day expiration -> permanently purges active tables, notifies Founder
    const purgeTick = await trashMod.processDueTrashBatches({
      nowMs: batch.purgeAt + 1000,
      sendPrePurgeWarningToFounder: async () => undefined,
      sendPurgedNoticeToFounder: async ({ archiveId }) => {
        purgedCalled += 1;
        assert.ok(archiveId.startsWith("far_"));
      },
    });
    assert.equal(purgeTick.purged, 1);
    assert.ok(purgedCalled >= 1);
    assert.equal(dbMod.getMovies(false).length, 0);

    // Founder restores ALL movies anytime from permanent archive!
    const snapJson = JSON.stringify(trashMod.getRecoveryArchiveSnapshot(archive.id));
    const jsonRestore = trashMod.restoreFromUploadedArchiveJson(snapJson);
    assert.equal(jsonRestore.ok, true);
    assert.equal(dbMod.getMovies(false).length, seedMoviesBefore);

    // 5. Static wiring checks
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("if (!gate)"), "Any group must auto-register group gate instead of bypassing");
    assert.ok(tgSrc.includes("startAutoWatchSession"), "Delivered video must start automatic watch dwell tracking (no manual Kördim button)");
    assert.equal(tgSrc.includes('text: "✅ Kördim"'), false, "Manual ✅ Kördim button must be removed from movie cards");
    assert.ok(tgSrc.includes("founder_restore"), "Secret Founder restore command must exist");
    assert.ok(tgSrc.includes("imageBase64"), "Poster vision analysis must run during genre/category enrichment");
  });

  it("64. Guruh menyusi (/menu va tugmalar), Tarixni tozalaş tugmasi olib taşlangani, kinolar+obunaçilarni 0 ga tuşiriş va cloud allowEmptyOverwrite", async () => {
    const dbMod = await import("../server/database.ts");
    const trashMod = await import("../server/trashArchive.ts");

    // 1. Immediate 0-reset of movies & subscribers (users) + clean restore from archive
    const rawDb = dbMod.getDb();
    rawDb.prepare("INSERT OR IGNORE INTO users (id, first_name, joined_at) VALUES (?, ?, ?)").run(
      555000111,
      "SinovObuna",
      Date.now()
    );
    const moviesBefore = dbMod.getMovies(false).length;
    const usersBefore = Number((rawDb.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c);
    assert.ok(usersBefore >= 1);

    const { batch, archive } = trashMod.moveGlobalMoviesAndHistoryToTrash(8744954482, 3 * 24 * 3600_000);
    assert.equal(dbMod.getMovies(false).length, 0, "Movies must immediately drop to 0");
    assert.equal(Number((rawDb.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c), 0, "Subscribers must immediately drop to 0");
    assert.equal(Number((rawDb.prepare("SELECT COUNT(*) AS c FROM history").get() as { c: number }).c), 0, "History must immediately drop to 0");

    const restored = trashMod.restoreFromGlobalTrashOrArchive(batch.id);
    assert.equal(restored.ok, true);
    assert.equal(dbMod.getMovies(false).length, moviesBefore);
    assert.equal(Number((rawDb.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c), usersBefore);
    assert.ok(archive.id.startsWith("far_"));

    // 2. Wiring checks
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.equal(tgSrc.includes('{ text: "🗑 Tarixni tozalaş", callback_data: "clear_history" }'), false, "clear_history button must be removed from watch history");
    assert.ok(tgSrc.includes("GROUP_BOT_COMMANDS"), "Clean group commands menu must be configured");
    assert.ok(tgSrc.includes("sendGroupMainMenuCard"), "Group /menu card must exist");
    assert.ok(tgSrc.includes('data === "grp:guide"') && tgSrc.includes('data === "grp:jr_guide"'), "Group guide callbacks must exist");
    assert.ok(tgSrc.includes("clearAllRuntimeCaches"), "Runtime cache clearer must exist");
    assert.ok(tgSrc.includes("migration_fresh_zero_reset_v1"), "One-time fresh zero reset must exist");

    // Ensure GROUP_BOT_COMMANDS does NOT leak private/Founder commands
    const grpCmdBlock = tgSrc.slice(tgSrc.indexOf("const GROUP_BOT_COMMANDS"), tgSrc.indexOf("function clearAllRuntimeCaches"));
    assert.equal(/founder|backup|restore|maxfiy/i.test(grpCmdBlock), false);

    const backupSrc = fs.readFileSync(path.join(process.cwd(), "server/cloudBackup.ts"), "utf8");
    assert.ok(backupSrc.includes("allowEmptyOverwrite"), "cloudBackup must support explicit Founder zero-reset sync");
    assert.ok(backupSrc.includes("Anti-wipe guard"), "cloudBackup must keep anti-wipe guard for accidental empty DBs");
  });

  it("65. Kördim tugmasisiz avtomatik köriş hisobi (bounce/dwell/keyingi qism) va 30 ta guruh öyini katalogi (qoidalar, filtrlar, jonli öyinlar)", async () => {
    const dbMod = await import("../server/database.ts");
    const engMod = await import("../server/engagement.ts");
    const gamesMod = await import("../server/groupGames.ts");

    const rawDb = dbMod.getDb();
    rawDb.prepare("DELETE FROM watch_sessions WHERE user_id = ?").run(777888999);
    rawDb.prepare("DELETE FROM history WHERE user_id = ?").run(777888999);

    const t0 = Date.now() - 60 * 60_000;
    // 1. Quick bounce (<3 min switch to another movie) MUST NOT count!
    dbMod.startAutoWatchSession(777888999, "B1", "Tez ötilgan", "kino", undefined, 90, t0);
    dbMod.startAutoWatchSession(777888999, "B2", "Haqiqiy körilgan", "multfilm", undefined, 100, t0 + 90_000);
    const bounceCheck = dbMod.processAutoWatchConfirmations(t0 + 40 * 60_000);
    assert.ok(bounceCheck.confirmed >= 1);
    const ppAfter = engMod.getKinoPassport(777888999, t0 + 41 * 60_000);
    assert.equal(ppAfter.totalWatched, 1, "Only real dwelled movie should auto-count; quick bounce must be ignored");

    // 2. Next episode after >=8 min auto-confirms movie!
    const t2 = t0 + 45 * 60_000;
    dbMod.startAutoWatchSession(777888999, "SER1", "Serial", "serial", "EP1", 40, t2);
    const epSwitch = dbMod.startAutoWatchSession(777888999, "SER1", "Serial", "serial", "EP2", 40, t2 + 9 * 60_000);
    assert.equal(epSwitch.autoConfirmedPrev, 1);
    assert.equal(engMod.getKinoPassport(777888999, t2 + 10 * 60_000).totalWatched, 2);

    // 3. 30-game catalog completeness + filters + detail rules
    assert.equal(gamesMod.GROUP_GAME_CATALOG.length, 30, "Exactly 30 distinct group games must exist");
    const uniqueIds = new Set(gamesMod.GROUP_GAME_CATALOG.map((g) => g.id));
    assert.equal(uniqueIds.size, 30, "All 30 game IDs must be unique");
    for (const g of gamesMod.GROUP_GAME_CATALOG) {
      assert.ok(g.rules.length >= 2, `Game ${g.id} must have rules`);
      assert.ok(g.playersLabel.length > 0 && g.conditions.length > 0, `Game ${g.id} must have player count & conditions`);
    }
    assert.ok(gamesMod.listGroupGamesByFilter("solo").length >= 4);
    assert.ok(gamesMod.listGroupGamesByFilter("bot").length >= 5);
    assert.ok(gamesMod.listGroupGamesByFilter("duo_trio").length >= 4);
    assert.ok(gamesMod.listGroupGamesByFilter("quad").length >= 5);
    assert.ok(gamesMod.listGroupGamesByFilter("coop").length >= 4);

    const menuPage1 = gamesMod.renderGameCatalogMenu("all", 0, (s) => s, "CINEROVA_Bot");
    assert.ok(menuPage1.text.includes("30 ta öyin") && menuPage1.inline_keyboard.length >= 5);
    const detailCard = gamesMod.renderGameDetailCard("mafia_mini");
    assert.ok(detailCard && detailCard.text.includes("4 kişi") && detailCard.text.includes("Qonun-qoidalar"));

    // 4. Every non-xo_duel game starts cleanly & bot game handles a move
    const esc = (s: string) => s;
    for (const g of gamesMod.GROUP_GAME_CATALOG) {
      if (g.id === "xo_duel") continue;
      const started = gamesMod.startCatalogGameSession(g.id, -100123, { id: 1, name: "Ali" }, esc);
      assert.ok(started && started.text.length > 10 && started.inline_keyboard.length >= 1, `Game ${g.id} must start cleanly`);
    }
    const xoBotCard = gamesMod.startCatalogGameSession("xo_bot", -100123, { id: 1, name: "Ali" }, esc)!;
    const cbData = xoBotCard.inline_keyboard[0][0].callback_data;
    const [, sid, cell] = cbData.split(":");
    const moveRes = gamesMod.handleCatalogGameAction(sid, cell, { id: 1, name: "Ali" }, esc);
    assert.ok(moveRes.card && moveRes.card.text.includes("X va O"));
  });

  it("66. Savat/Tiklaş tugmalari öçirildi, YouTube yangilanuvçi lenta, Kino-Pasport çeksiz daraja + 2 oylik Premium (30/15/10 kun) va 20 MB limiti", async () => {
    const engMod = await import("../server/engagement.ts");
    const dbMod = await import("../server/database.ts");
    const ytMod = await import("../server/youtube.ts");
    const arenaMod = await import("../server/arenaDb.ts");

    // 1. Admin control panel must NOT contain circled Savat (3 kun) / Tiklaş or Tiklaş (Founder) buttons
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.equal(tgSrc.includes('text: "♻️ Tiklaş (Founder)"'), false, "Tiklaş (Founder) button must be removed");
    assert.equal(tgSrc.includes('text: activeTrash ? "♻️ Savat (3 kun) / Tiklaş"'), false, "Savat (3 kun) / Tiklaş button must be removed");

    // 2. YouTube categories have multi-query pools for fresh feeds on every open
    for (const cat of ytMod.YOUTUBE_CATEGORIES) {
      assert.ok(cat.queries.length >= 5, `YouTube category ${cat.key} must have at least 5 rotating queries`);
    }
    const ytUi = fs.readFileSync(path.join(process.cwd(), "src/components/YouTubeMiniApp.tsx"), "utf8");
    assert.ok(ytUi.includes("fresh") && ytUi.includes("exclude") && ytUi.includes("RefreshCw"));
    assert.equal(ytUi.includes("Bloksiz"), false);

    // 3. Kino-Pasport infinite ascending levels
    const l1 = engMod.resolveKinoLevel(0);
    const l4 = engMod.resolveKinoLevel(100);
    const l5 = engMod.resolveKinoLevel(250);
    const l10 = engMod.resolveKinoLevel(1500);
    const l11 = engMod.resolveKinoLevel(1750);
    assert.equal(l1.levelNumber, 1);
    assert.ok(l4.levelNumber < l5.levelNumber && l5.levelNumber < l10.levelNumber && l10.levelNumber < l11.levelNumber);
    assert.ok(l11.levelTitleUz.includes("Mutlaq Afsona II"));
    assert.ok(l11.nextLevelTarget === 2000);

    // 4. Bi-monthly Top 3 Premium rewards (30 / 15 / 10 days, awarded once per cycle)
    const rawDb = dbMod.getDb();
    const testCycle = {
      cycleKey: "2099-P1-TEST",
      labelUz: "Yan–Fev 2099",
      startMs: Date.UTC(2099, 0, 1) - 5 * 3600_000,
      endMs: Date.UTC(2099, 2, 1) - 5 * 3600_000,
    };
    const u1 = 991001, u2 = 991002, u3 = 991003;
    for (const u of [u1, u2, u3]) {
      rawDb.prepare("DELETE FROM history WHERE user_id = ?").run(u);
      rawDb.prepare("DELETE FROM premium WHERE user_id = ?").run(u);
    }
    const seed = (uid: number, cnt: number) => {
      for (let i = 0; i < cnt; i++) {
        rawDb.prepare(
          "INSERT INTO history (id, user_id, movie_code, movie_title, category_id, watched_at, confirmed_watch, confirmed_at) VALUES (?, ?, ?, ?, 'kino', ?, 1, ?)"
        ).run(`bi-${uid}-${i}`, uid, `M${i}`, `Film ${i}`, testCycle.startMs + 86_400_000 + i * 1000, testCycle.startMs + 86_400_000 + i * 1000);
      }
    };
    seed(u1, 12);
    seed(u2, 8);
    seed(u3, 5);
    const nowAward = testCycle.endMs + 3600_000;
    const res1 = engMod.checkAndAwardBiMonthlyPassportRewards(nowAward, testCycle);
    assert.equal(res1.alreadyAwarded, false);
    assert.equal(res1.awarded.length, 3);
    assert.equal(res1.awarded[0].userId, u1);
    assert.equal(res1.awarded[0].days, 30);
    assert.equal(res1.awarded[1].userId, u2);
    assert.equal(res1.awarded[1].days, 15);
    assert.equal(res1.awarded[2].userId, u3);
    assert.equal(res1.awarded[2].days, 10);
    const res2 = engMod.checkAndAwardBiMonthlyPassportRewards(nowAward + 10_000, testCycle);
    assert.equal(res2.alreadyAwarded, true, "Cycle rewards must not duplicate");

    // 5. Software 20 MB cap lifted + TELEGRAM_BOT_API_BASE hook present
    assert.ok(arenaMod.MOVIE_UPLOAD_MAX_BYTES > 1024 * 1024 * 1024, "Software upload cap must exceed 1 GB");
    const serverSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(serverSrc.includes("TELEGRAM_BOT_API_BASE"), "Server must support Local Bot API server for >20MB files");
  });

  it("67. Boşqa içiga tugma va öşa tugmaga AI buzmasdan kino qöşiş (forceCategoryId + tugmalar röyxati)", async () => {
    const dbMod = await import("../server/database.ts");
    const tgMod = await import("../server/telegram.ts");

    // 1. Create a custom sub-button inside 'boshqa'
    const subCat = dbMod.addCategory({
      name: "🎌 Anime Sinov",
      description: "Boşqa içidagi maxsus bölim",
      parentId: "boshqa",
      isHidden: false,
    });
    assert.equal(subCat.parentId, "boshqa");

    // 2. Upload a movie explicitly forced into subCat.id — must NOT be redirected to 'kino' or 'serial'
    const upRes = dbMod.smartUpsertMovieOrPart({
      rawTitleOrCaption: "Avatar 2 Sinov Boşqa",
      categoryId: subCat.id,
      forceCategoryId: subCat.id,
      actorName: "Founder",
    });
    assert.equal(upRes.movie.categoryId, subCat.id, "Explicit Boşqa sub-button must strictly receive the movie");

    // 3. Admin category picker displays 'Boşqa → ...' button cleanly
    const picker = tgMod.buildAdminCategoryPickerMarkup();
    const flatBtns = picker.inline_keyboard.flat();
    assert.ok(
      flatBtns.some((b) => b.callback_data === `adm_add_cat:${subCat.id}` && b.text.includes("Boşqa →")),
      "Picker must expose clickable Boşqa sub-button"
    );

    // 4. Static checks: explicit category never cleared to undefined forceCategoryId
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.equal(
      tgSrc.includes('forceCategoryId: catId === "auto" ? aiClass.categoryId : undefined'),
      false,
      "All explicit category uploads must pass forceCategoryId"
    );
    assert.equal(
      tgSrc.includes("forceCategoryId: isAuto ? aiClass.categoryId : undefined"),
      false,
      "adm_add_cat handler must pass forceCategoryId for custom categories"
    );
    assert.equal(tgSrc.includes("➕ Boşqa içiga tugma"), false, "Circled Boşqa içiga tugma button must be removed");
    assert.equal(tgSrc.includes('callback_data: "adm_add_cat:boshqa"'), false, "Circled Kino → Boşqa button must be removed");
    assert.ok(tgSrc.includes("➕ Tugma qöşiş"), "Single clean button-add flow must exist");
    assert.ok(tgSrc.includes('parentId: makeHidden ? null : "boshqa"'), "Public buttons auto-route into Boşqa while hidden stays untouched");
    assert.ok(tgSrc.includes("➕ Şu bölim içiga kino qöşiş"), "Boşqa folder view must include admin shortcut button");
  });

  it("68. Forward-ready promo posts replace personal referral text & share-URL popups", async () => {
    const tgMod = await import("../server/telegram.ts");

    const contestPost = tgMod.buildContestForwardPost({
      refLink: "https://t.me/CINEROVA_Bot?start=c_8744954482",
      drawDay: 15,
      minReferrals: 5,
      contestTitle: "Yangi Yil Premium Konkursi",
      publicMoviesCount: 148,
    });
    assert.ok(contestPost.text.includes("https://t.me/CINEROVA_Bot?start=c_8744954482"));
    assert.ok(contestPost.text.includes("148+ ta"));
    assert.ok(contestPost.text.includes("15-sanasida"));
    assert.ok(contestPost.text.includes("5 ta"));
    assert.equal(contestPost.url, "https://t.me/CINEROVA_Bot?start=c_8744954482");
    assert.equal(contestPost.text.includes("Natijangiz"), false);
    assert.equal(contestPost.text.includes("Sizning konkurs-referal"), false);
    assert.equal(contestPost.text.includes("t.me/share/url"), false);

    const contestZero = tgMod.buildContestForwardPost({
      refLink: "https://t.me/CINEROVA_Bot?start=c_123",
      drawDay: 15,
      minReferrals: 5,
      publicMoviesCount: 0,
    });
    assert.equal(contestZero.text.includes("0+ ta"), false);

    const generalInvite = tgMod.buildInviteForwardPost({
      refLink: "https://t.me/CINEROVA_Bot?start=ref_8744954482",
      publicMoviesCount: 148,
      mode: "general",
    });
    assert.ok(generalInvite.text.includes("https://t.me/CINEROVA_Bot?start=ref_8744954482"));
    assert.ok(generalInvite.text.includes("148+ ta"));
    assert.equal(generalInvite.text.includes("Siz taklif qilgan"), false);
    assert.equal(generalInvite.text.includes("Sizning havolangiz"), false);
    assert.equal(generalInvite.text.includes("t.me/share/url"), false);

    const botInvite = tgMod.buildInviteForwardPost({
      refLink: "https://t.me/CINEROVA_Bot?start=8744954482",
      publicMoviesCount: 50,
      mode: "personal_bot",
    });
    assert.ok(botInvite.text.includes("https://t.me/CINEROVA_Bot?start=8744954482"));
    assert.equal(botInvite.url, "https://t.me/CINEROVA_Bot?start=8744954482");

    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.equal(tgSrc.includes("📤 Telegram orqali ulaşiş"), false, "Legacy share-URL button must be removed");
    assert.equal(tgSrc.includes("📤 Döstlarga ulaşısh"), false, "Legacy personal-bot share-URL button must be removed");
    assert.equal(tgSrc.includes("Sizning konkurs-referal havolangiz"), false, "Old non-forwardable contest text must be gone");
    assert.ok(tgSrc.includes("disable_web_page_preview: true"));
    assert.ok(tgSrc.includes('callback_data: "mybot_ref_post"'));
  });

  it("69. Main-menu VIP Referral system (70 referrals -> 3-month / 90-day VIP) for users & staff", async () => {
    const dbMod = await import("../server/database.ts");
    const tgMod = await import("../server/telegram.ts");

    // 1. Visible in Main Menu for BOTH regular users and staff/Founder
    const userKb = tgMod.buildMainReplyKeyboard(false, false, 999111222);
    const staffKb = tgMod.buildMainReplyKeyboard(true, false, 8744954482);
    assert.ok(
      userKb.keyboard.flat().some((b) => b.text.includes("Referal (VIP)")),
      "Regular user main menu must include 🎁 Referal (VIP)"
    );
    assert.ok(
      staffKb.keyboard.flat().some((b) => b.text.includes("Referal (VIP)")),
      "Staff/Founder main menu must include 🎁 Referal (VIP)"
    );

    // 2. Comprehensive forward-ready post covers all features + 70 -> 3-month VIP rule
    const post = tgMod.buildVipReferralForwardPost({
      refLink: "https://t.me/CINEROVA_Bot?start=ref_8744954482",
      publicMoviesCount: 150,
    });
    assert.ok(post.text.includes("150+ ta"));
    assert.ok(post.text.includes("70 ta"));
    assert.ok(post.text.includes("90 kun"));
    assert.ok(post.text.includes("VIP"));
    assert.ok(post.text.includes("YouTube"));
    assert.ok(post.text.includes("30+ jonli guruh öyinlari"));
    assert.ok(post.text.includes("Kino-Pasport"));
    assert.ok(post.text.includes("Xatçöp"));
    assert.ok(post.text.includes("https://t.me/CINEROVA_Bot?start=ref_8744954482"));
    assert.equal(post.text.includes("t.me/share/url"), false);

    // 3. Atomic 70-referral -> 90-day VIP redemption
    const uLow = 991000070;
    const uVip = 991000071;
    dbMod.upsertUser(uLow, "Kam Referal", "kam_ref");
    dbMod.upsertUser(uVip, "Katta Referal", "katta_ref");
    const db = dbMod.getDb();
    db.prepare("UPDATE users SET referrals_count = 69, referral_credits_used = 0 WHERE id = ?").run(uLow);
    db.prepare("UPDATE users SET referrals_count = 145, referral_credits_used = 0 WHERE id = ?").run(uVip);

    const lowRes = dbMod.redeemReferralsForVipReward(uLow);
    assert.equal(lowRes.ok, false);
    assert.equal(lowRes.remainingReferrals, 69);

    const firstClaim = dbMod.redeemReferralsForVipReward(uVip);
    assert.equal(firstClaim.ok, true);
    assert.equal(firstClaim.days, 90);
    assert.equal(firstClaim.requiredReferrals, 70);
    assert.equal(firstClaim.remainingReferrals, 75);
    assert.equal(dbMod.getUserSubscriptionTier(uVip), "vip");
    const subRecord = dbMod.getPremiumSubscribers().find((s) => s.userId === uVip);
    assert.ok(subRecord);
    assert.equal(subRecord?.tier, "vip");
    assert.ok(subRecord?.planName.includes("VIP 3 oy (Referal"));

    // Repeat claim extends by another +90 days (total ~180 days)
    const secondClaim = dbMod.redeemReferralsForVipReward(uVip);
    assert.equal(secondClaim.ok, true);
    assert.equal(secondClaim.remainingReferrals, 5);
    assert.ok((secondClaim.expiresAt ?? 0) >= (firstClaim.expiresAt ?? 0) + 89 * 86400_000);

    // Third claim blocked (only 5 left)
    const thirdClaim = dbMod.redeemReferralsForVipReward(uVip);
    assert.equal(thirdClaim.ok, false);
    assert.equal(thirdClaim.remainingReferrals, 5);

    // 4. Top referrers leaderboard ordering
    const top = dbMod.getTopReferrers(5);
    assert.ok(top.length >= 2);
    assert.ok(top[0].referralsCount >= top[1].referralsCount);
    assert.ok(top.some((r) => r.userId === uVip && r.referralsCount === 145));
  });

  it("70. Colored inline buttons (Join/Try-Bot), inline_query mode, 1-tap copy & upgraded bot descriptions", async () => {
    const tgMod = await import("../server/telegram.ts");

    // 1. Explicit green ("success") and blue ("primary") styles survive applyDailyButtonStyles
    const styled = tgMod.applyDailyButtonStyles({
      reply_markup: {
        inline_keyboard: [
          [
            { text: "🎬 Hoziroq qöşiliş", url: "https://t.me/CINEROVA_Bot?start=ref_1", style: "success" },
            { text: "✨ Botni sinab köriş", url: "https://t.me/CINEROVA_Bot?start=ref_1", style: "primary" },
          ],
          [{ text: "Oddiy tugma", callback_data: "ok" }],
        ],
      },
    }) as { reply_markup: { inline_keyboard: Array<Array<{ text: string; style?: string }>> } };

    const flat = styled.reply_markup.inline_keyboard.flat();
    assert.equal(flat.find((b) => b.text === "🎬 Hoziroq qöşiliş")?.style, "success");
    assert.equal(flat.find((b) => b.text === "✨ Botni sinab köriş")?.style, "primary");
    assert.equal(flat.find((b) => b.text === "Oddiy tugma")?.style, undefined);

    // 2. All promo builders include colored Join + Try-Bot buttons & HTML-free copyText
    const vipPost = tgMod.buildVipReferralForwardPost({
      refLink: "https://t.me/CINEROVA_Bot?start=ref_777",
      publicMoviesCount: 144,
    });
    assert.equal(vipPost.inlineButtons[0][0].style, "success");
    assert.equal(vipPost.inlineButtons[0][1].style, "primary");
    assert.ok(vipPost.inlineButtons[0][1].text.includes("Botni sinab köriş"));
    assert.equal(/<b>|<\/b>|<i>|<\/i>/.test(vipPost.copyText), false);
    assert.ok(vipPost.copyText.includes("https://t.me/CINEROVA_Bot?start=ref_777"));

    // 3. Inline query mode produces full VIP/Contest/Invite cards + matching movies with colored buttons
    const iqResults = tgMod.buildInlineQueryResults({
      query: "vip",
      userId: 777001,
      botHandle: "CINEROVA_Bot",
    });
    assert.ok(iqResults.length >= 3);
    const firstCard = iqResults[0] as {
      input_message_content: { message_text: string };
      reply_markup: { inline_keyboard: Array<Array<{ url: string; style?: string }>> };
    };
    assert.ok(firstCard.input_message_content.message_text.includes("ref_777001"));
    assert.equal(firstCard.reply_markup.inline_keyboard[0][0].style, "success");
    assert.equal(firstCard.reply_markup.inline_keyboard[0][1].style, "primary");

    // 4. Static checks: allowed_updates includes inline_query, answerInlineQuery wired, descriptions updated
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const allowedMatches = tgSrc.match(/"inline_query"/g) || [];
    assert.ok(allowedMatches.length >= 3, "All polling/webhook allowed_updates must include inline_query");
    assert.ok(tgSrc.includes('"answerInlineQuery"'));
    assert.ok(tgSrc.includes("switch_inline_query"));
    assert.ok(tgSrc.includes("copy_text:"));
    const shortDescMatch = tgSrc.match(/short_description:\s*"([^"]+)"/);
    assert.ok(shortDescMatch && shortDescMatch[1].length <= 120, "Short description must stay within Telegram's 120-char cap");
    assert.ok(shortDescMatch![1].includes("70 döst"));
  });

  it("71. Bare own-bot links in groups auto-upgrade into full promo cards with visible colored buttons", async () => {
    const tgMod = await import("../server/telegram.ts");

    const vipMatch = tgMod.matchBareOwnBotReferralLink(
      "https://t.me/CINEROVA_Bot?start=ref_8744954482",
      "@CINEROVA_Bot"
    );
    assert.ok(vipMatch);
    assert.equal(vipMatch?.kind, "vip");
    assert.equal(vipMatch?.referrerId, 8744954482);

    const contestMatch = tgMod.matchBareOwnBotReferralLink(
      "t.me/cinerova_bot?start=c_12345",
      "CINEROVA_Bot"
    );
    assert.ok(contestMatch);
    assert.equal(contestMatch?.kind, "contest");
    assert.equal(contestMatch?.referrerId, 12345);

    const movieMatch = tgMod.matchBareOwnBotReferralLink(
      "https://t.me/CINEROVA_Bot?start=m_AVATAR_8744954482",
      "CINEROVA_Bot"
    );
    assert.ok(movieMatch);
    assert.equal(movieMatch?.kind, "movie");
    assert.equal(movieMatch?.movieCode, "AVATAR");
    assert.equal(movieMatch?.referrerId, 8744954482);

    // Must NOT hijack normal chat messages or other bots' links
    assert.equal(
      tgMod.matchBareOwnBotReferralLink("Bu zor bot ekan https://t.me/CINEROVA_Bot?start=ref_1", "CINEROVA_Bot"),
      null
    );
    assert.equal(
      tgMod.matchBareOwnBotReferralLink("https://t.me/Other_Bot?start=ref_1", "CINEROVA_Bot"),
      null
    );

    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const upgradeIdx = tgSrc.indexOf("matchBareOwnBotReferralLink(gText, ownHandle)");
    const antiAdIdx = tgSrc.indexOf("classifyGroupMessageViolation(gText,");
    assert.ok(upgradeIdx > 0 && antiAdIdx > 0 && upgradeIdx < antiAdIdx, "Auto-upgrade must run before anti-ad checks");
  });

  it("72. YouTube auto-advances immediately to the next track/video in both proxy and embed modes", () => {
    const ytUiSrc = fs.readFileSync(path.join(process.cwd(), "src/components/YouTubeMiniApp.tsx"), "utf8");
    assert.ok(ytUiSrc.includes("onEnded={handleTrackEnded}"), "Proxy video must trigger next track on ended");
    assert.ok(ytUiSrc.includes("enablejsapi=1"), "Embed iframe must enable YouTube JS API");
    assert.ok(ytUiSrc.includes("playerState === 0"), "Embed listener must detect YouTube ENDED state (0)");
    assert.ok(ytUiSrc.includes("Avto-keyingi:"), "Auto-next toggle must be visible");
    assert.ok(ytUiSrc.includes("playNextNow"), "Manual next button must be wired");
    assert.ok(ytUiSrc.includes("AUTOPLAY_KEY"), "Auto-next preference must persist");
  });

  it("73. 5 daqiqalik anonim suhbat (#6): qiziqiş böyiça ulaniş, xavfsizlik filtri, 👍 ikki tomonlama tanışuv, şikoyat/24s blok va limit", async () => {
    const bc = await import("../server/blindChat.ts");
    const t0 = Date.now();
    const u1 = 910001001;
    const u2 = 910001002;
    const u3 = 910001003;
    const uVip = 910001004;

    // 1. Safety filter blocks links, @handles, phone numbers, profanity, and 18+ terms while allowing normal chat
    assert.equal(bc.checkBlindChatMessageSafety("Salom, qaysi kinoni yaxşi körasiz?").allowed, true);
    assert.equal(bc.checkBlindChatMessageSafety("https://t.me/somegroup").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("t.me/cinerova_bot").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("Menga @my_username ga yozing").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("+998 90 123 45 67").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("991234567").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("send nudes 18+").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("porno sayt").allowed, false);
    assert.equal(bc.checkBlindChatMessageSafety("jalab").allowed, false);

    // 2. Interest matching: u1 waits on 'kino', u2 joins 'games' (should NOT match u1), u3 joins 'kino' (exact match!)
    const r1 = bc.enqueueOrMatchBlindChat({ userId: u1, interest: "kino", isUnlimited: false, nowMs: t0 });
    assert.equal(r1.status, "waiting");
    const r2 = bc.enqueueOrMatchBlindChat({ userId: u2, interest: "games", isUnlimited: false, nowMs: t0 + 10 });
    assert.equal(r2.status, "waiting");
    const r3 = bc.enqueueOrMatchBlindChat({ userId: u3, interest: "kino", isUnlimited: false, nowMs: t0 + 20 });
    assert.equal(r3.status, "matched");
    assert.equal(r3.partnerId, u1);
    assert.equal(bc.getBlindChatQueueEntry(u1), null);
    assert.equal(bc.getBlindChatQueueEntry(u3), null);
    assert.ok(bc.getBlindChatQueueEntry(u2));
    bc.leaveBlindChatQueue(u2);

    // 3. Timer sweep: 1-minute warning fires once, then 5-minute expiry transitions to 'decision'
    const earlySweep = bc.sweepExpiredBlindChatSessions(t0 + 2 * 60_000);
    assert.equal(earlySweep.oneMinWarnings.length, 0);
    assert.equal(earlySweep.expiredSessions.length, 0);

    const warnSweep = bc.sweepExpiredBlindChatSessions(t0 + 4 * 60_000 + 30_000);
    assert.ok(warnSweep.oneMinWarnings.some((s) => s.id === r3.session.id));
    const warnSweep2 = bc.sweepExpiredBlindChatSessions(t0 + 4 * 60_000 + 40_000);
    assert.equal(warnSweep2.oneMinWarnings.some((s) => s.id === r3.session.id), false);

    const expSweep = bc.sweepExpiredBlindChatSessions(t0 + 5 * 60_000 + 100);
    assert.ok(expSweep.expiredSessions.some((s) => s.id === r3.session.id));
    assert.equal(bc.getActiveBlindChatForUser(u1), null);

    // 4. Mutual reveal rule: ONLY reveals when BOTH press 👍
    const like1 = bc.recordBlindChatDecision(r3.session.id, u1, true, t0 + 5 * 60_000 + 200);
    assert.equal(like1.state, "waiting_partner");
    const like2 = bc.recordBlindChatDecision(r3.session.id, u3, true, t0 + 5 * 60_000 + 300);
    assert.equal(like2.state, "revealed");

    // 5. Skip closes cleanly without reveal
    const sSkipA = bc.enqueueOrMatchBlindChat({ userId: u1, interest: "any", isUnlimited: false, nowMs: t0 + 6 * 60_000 });
    assert.equal(sSkipA.status, "waiting");
    const sSkipB = bc.enqueueOrMatchBlindChat({ userId: u2, interest: "any", isUnlimited: false, nowMs: t0 + 6 * 60_000 + 5 });
    assert.equal(sSkipB.status, "matched");
    bc.finishBlindChatSession(sSkipB.session.id, "manual", t0 + 6 * 60_000 + 50);
    const skipOut = bc.recordBlindChatDecision(sSkipB.session.id, u2, false, t0 + 6 * 60_000 + 60);
    assert.equal(skipOut.state, "closed");
    assert.equal(bc.recordBlindChatDecision(sSkipB.session.id, u1, true, t0 + 6 * 60_000 + 70).state, "already_decided");

    // 6. Report immediately closes, blocks pair permanently, and auto-bans at 2 reports
    const bad1 = bc.enqueueOrMatchBlindChat({ userId: u1, interest: "any", isUnlimited: false, nowMs: t0 + 7 * 60_000 });
    assert.equal(bad1.status, "waiting");
    const bad2 = bc.enqueueOrMatchBlindChat({ userId: u3, interest: "any", isUnlimited: false, nowMs: t0 + 7 * 60_000 + 10 });
    assert.equal(bad2.status, "matched");
    const rep1 = bc.reportBlindChatPartner(bad2.session.id, u1, t0 + 7 * 60_000 + 20);
    assert.equal(rep1.ok, true);
    assert.equal(rep1.partnerId, u3);
    assert.equal(rep1.banned, false);
    assert.equal(bc.isBlindChatPairBlocked(u1, u3), true);

    // Blocked pair (u1 & u3) must NOT rematch
    bc.enqueueOrMatchBlindChat({ userId: u1, interest: "any", isUnlimited: false, nowMs: t0 + 8 * 60_000 });
    const tryRematch = bc.enqueueOrMatchBlindChat({ userId: u3, interest: "any", isUnlimited: false, nowMs: t0 + 8 * 60_000 + 5 });
    assert.equal(tryRematch.status, "waiting");
    bc.leaveBlindChatQueue(u1);
    bc.leaveBlindChatQueue(u3);

    // Second report on u3 triggers 24h auto-ban
    bc.enqueueOrMatchBlindChat({ userId: u2, interest: "any", isUnlimited: false, nowMs: t0 + 9 * 60_000 });
    const repMatch2 = bc.enqueueOrMatchBlindChat({ userId: u3, interest: "any", isUnlimited: false, nowMs: t0 + 9 * 60_000 + 5 });
    assert.equal(repMatch2.status, "matched");
    const rep2 = bc.reportBlindChatPartner(repMatch2.session.id, u2, t0 + 9 * 60_000 + 10);
    assert.equal(rep2.banned, true);
    const bannedAttempt = bc.enqueueOrMatchBlindChat({ userId: u3, interest: "any", isUnlimited: false, nowMs: t0 + 9 * 60_000 + 20 });
    assert.equal(bannedAttempt.status, "banned");

    // 7. Free user daily limit = 5/day while VIP/unlimited bypasses limit
    const usageU1 = bc.getBlindChatDailyUsage(u1, t0 + 9 * 60_000);
    assert.equal(usageU1.limit, 5);
    assert.ok(usageU1.used >= 2);
    while (bc.getBlindChatDailyUsage(u1, t0 + 9 * 60_000).remaining > 0) {
      bc.enqueueOrMatchBlindChat({ userId: uVip, interest: "any", isUnlimited: true, nowMs: t0 + 10 * 60_000 });
      const mm = bc.enqueueOrMatchBlindChat({ userId: u1, interest: "any", isUnlimited: false, nowMs: t0 + 10 * 60_000 + 5 });
      assert.equal(mm.status, "matched");
      bc.finishBlindChatSession(mm.session.id, "manual", t0 + 10 * 60_000 + 10);
    }
    const overLimit = bc.enqueueOrMatchBlindChat({ userId: u1, interest: "any", isUnlimited: false, nowMs: t0 + 11 * 60_000 });
    assert.equal(overLimit.status, "limit_reached");
    const vipOk = bc.enqueueOrMatchBlindChat({ userId: uVip, interest: "kino", isUnlimited: true, nowMs: t0 + 11 * 60_000 });
    assert.equal(vipOk.status, "waiting");
    bc.leaveBlindChatQueue(uVip);

    // 8. Static check: Engagement Hub exposes 🔥 5 daqiqalik suhbat button and bchat: handlers exist
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes('callback_data: "bchat:menu"'));
    assert.ok(tgSrc.includes("5 daqiqalik suhbat"));
    assert.ok(tgSrc.includes('data.startsWith("bchat:")'));
    assert.ok(tgSrc.includes("sweepExpiredBlindChatSessions()"));
  });

  it("74. Upgraded Arena: 5 luxury rank tiers, 10/15/20/25+5s Fischer clocks, strong AI, voice chat, and zero-dot SVG boards", async () => {
    const ranks = await import("../src/utils/arenaRanks.js");
    const arenaAi = await import("../server/arenaAi.js");
    const arenaDb = await import("../server/arenaDb.js");
    const BOT_ID = 999_999_999;

    // 1. Verify 5 rank tiers & progression math
    assert.equal(ranks.ARENA_RANK_TIERS.length, 5);
    assert.deepEqual(
      ranks.ARENA_RANK_TIERS.map((t) => t.nameUz),
      ["Bronza", "Kumuş", "Oltin", "Olmos", "Şohona"]
    );
    assert.equal(ranks.getArenaRankByRating(950).nameUz, "Bronza");
    assert.equal(ranks.getArenaRankByRating(1200).nameUz, "Kumuş");
    assert.equal(ranks.getArenaRankByRating(1600).nameUz, "Oltin");
    assert.equal(ranks.getArenaRankByRating(1900).nameUz, "Olmos");
    assert.equal(ranks.getArenaRankByRating(2200).nameUz, "Şohona");
    const prog = ranks.getArenaNextRankProgress(1350);
    assert.equal(prog.current.nameUz, "Kumuş");
    assert.equal(prog.next?.nameUz, "Oltin");
    assert.equal(prog.pointsNeeded, 150);
    assert.equal(prog.progressPct, 50);

    // 2. Verify 4 Fischer time controls (10, 15, 20, 25 + 5s increment)
    assert.deepEqual(
      ranks.ARENA_TIME_CONTROLS.map((tc) => tc.minutes),
      [10, 15, 20, 25]
    );
    for (const tc of ranks.ARENA_TIME_CONTROLS) {
      assert.equal(tc.incrementSec, 5);
    }
    assert.equal(ranks.normalizeTimeControlMin(15), 15);
    assert.equal(ranks.normalizeTimeControlMin(25), 25);
    assert.equal(ranks.normalizeTimeControlMin(99), 10);
    assert.equal(ranks.formatClockMs(10 * 60_000), "10:00");
    assert.equal(ranks.formatClockMs(65_000), "01:05");

    // 3. Verify strong Chess Alpha-Beta AI finds Scholar's mate-in-1 (Qxf7#)
    const mateFen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
    const topChess = arenaAi.getTopChessMoves(mateFen, 3);
    assert.ok(topChess.length > 0);
    assert.equal(topChess[0].move.san, "Qxf7#");

    // 4. Verify Checkers Alpha-Beta AI returns legal forced capture move
    const emptyBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
    emptyBoard[4][3] = "b";
    emptyBoard[5][2] = "w";
    const topCheckers = arenaAi.getTopCheckersMoves(
      {
        board: emptyBoard,
        turn: "b",
        mustContinueFrom: null,
        lastMove: null,
        capturedByWhite: 0,
        capturedByBlack: 0,
        quietKingHalfMoves: 0,
        status: "playing",
      },
      3
    );
    assert.ok(topCheckers.length > 0);
    assert.deepEqual(topCheckers[0].move.to, { r: 6, c: 1 });
    assert.equal(Boolean(topCheckers[0].move.captured), true);

    // 5. Verify arenaDb supports voice messages with durationSec & rated AI matches
    arenaDb.ensureArenaSchema();
    const voiceMsg = arenaDb.insertArenaChatMessage({
      roomId: "game:TEST74",
      senderId: 740001,
      senderName: "Test Player",
      senderUsername: null,
      msgType: "voice",
      textContent: "",
      imageUrl: "/api/media/local/chat/voice_test.webm",
      durationSec: 12,
    });
    assert.equal(voiceMsg.msgType, "voice");
    assert.equal(voiceMsg.durationSec, 12);

    const beforeRating = arenaDb.getArenaPlayerRating(740099, "chess");
    const winDelta = arenaDb.recordArenaMatchResult({
      gameType: "chess",
      whiteId: 740099,
      whiteName: "AI Challenger",
      blackId: BOT_ID,
      blackName: "CINEROVA AI",
      winnerColor: "w",
      isBotMatch: true,
    });
    assert.ok(winDelta.w >= 8);
    assert.equal(arenaDb.getArenaPlayerRating(740099, "chess"), beforeRating + winDelta.w);

    const drawDelta = arenaDb.recordArenaMatchResult({
      gameType: "chess",
      whiteId: 740099,
      whiteName: "AI Challenger",
      blackId: BOT_ID,
      blackName: "CINEROVA AI",
      winnerColor: "draw",
      isBotMatch: true,
    });
    assert.equal(drawDelta.w, 2);

    const lossDelta = arenaDb.recordArenaMatchResult({
      gameType: "chess",
      whiteId: 740099,
      whiteName: "AI Challenger",
      blackId: BOT_ID,
      blackName: "CINEROVA AI",
      winnerColor: "b",
      isBotMatch: true,
    });
    assert.ok(lossDelta.w <= -8);

    // 6. Static checks on ArenaBoards.tsx (zero move-hint dots, SVG pieces, theme, smooth slide)
    const boardsSrc = fs.readFileSync(path.join(process.cwd(), "src/components/ArenaBoards.tsx"), "utf8");
    assert.ok(boardsSrc.includes("ChessPieceSvg"));
    assert.ok(boardsSrc.includes("ArenaMiniBoardPreview"));
    assert.ok(boardsSrc.includes("translate3d("));
    assert.ok(boardsSrc.includes("cubic-bezier(0.22, 1, 0.36, 1)"));
    assert.ok(!boardsSrc.includes("CHESS_GLYPHS"));
    assert.ok(!boardsSrc.includes("h-3 w-3 rounded-full bg-slate-900/40"));
    assert.ok(!boardsSrc.includes("h-4 w-4 rounded-full bg-amber-400/85"));

    // 7. Static checks on ArenaMiniApp.tsx (voice upload, photo upload, clocks, draw offers, 5 tiers)
    const appSrc = fs.readFileSync(path.join(process.cwd(), "src/components/ArenaMiniApp.tsx"), "utf8");
    assert.ok(appSrc.includes("/api/arena/chat/upload-voice"));
    assert.ok(appSrc.includes("MediaRecorder"));
    assert.ok(appSrc.includes("game:draw_offer"));
    assert.ok(appSrc.includes("game:draw_accept"));
    assert.ok(appSrc.includes("game:draw_decline"));
    assert.ok(appSrc.includes("ARENA_TIME_CONTROLS"));
    assert.ok(appSrc.includes("ARENA_RANK_TIERS"));
    assert.ok(appSrc.includes("5 ta martaba"));
  });

  it("75. Upgraded 5-min Anonymous Chat: gender/age/pref matching, 6 chosen interests, live online count, per-msg buttons, appeals, penalty reversal, 35-min AI review & referral highlights", async () => {
    const bc = await import("../server/blindChat.js");
    const tgMod = await import("../server/telegram.js");
    bc.ensureBlindChatSchema();

    // 1. Verify exact 6 chosen interests + any = 7 total and exact 5 age brackets
    assert.equal(bc.BLIND_CHAT_INTERESTS.length, 7);
    assert.deepEqual(
      bc.BLIND_CHAT_INTERESTS.map((i) => i.key),
      ["any", "love", "books", "kino", "games", "music", "humor"]
    );
    assert.deepEqual(
      bc.BLIND_CHAT_AGE_GROUPS.map((a) => a.key),
      ["15-25", "25-30", "30-35", "35-40", "40+"]
    );
    assert.equal(bc.BLIND_CHAT_AI_APPEAL_DELAY_MS, 35 * 60_000);

    // 2. Verify mutual gender matching (male looking for female matches female looking for male, NOT male looking for female!)
    const uM1 = 750101;
    const uM2 = 750102;
    const uF1 = 750103;
    const t0 = Date.now() + 500_000;

    bc.upsertBlindChatProfile(uM1, { gender: "male", ageGroup: "15-25", preferredGender: "female" }, t0);
    bc.upsertBlindChatProfile(uM2, { gender: "male", ageGroup: "25-30", preferredGender: "female" }, t0);
    bc.upsertBlindChatProfile(uF1, { gender: "female", ageGroup: "15-25", preferredGender: "male" }, t0);
    assert.equal(bc.isBlindChatProfileComplete(bc.getBlindChatProfile(uM1)), true);

    const q1 = bc.enqueueOrMatchBlindChat({ userId: uM1, interest: "kino", isUnlimited: true, nowMs: t0 });
    assert.equal(q1.status, "waiting");
    const q2 = bc.enqueueOrMatchBlindChat({ userId: uM2, interest: "kino", isUnlimited: true, nowMs: t0 + 10 });
    assert.equal(q2.status, "waiting"); // Incompatible genders do NOT match

    const online = bc.getBlindChatOnlineStats(t0 + 20);
    assert.ok(online.waitingCount >= 2);
    assert.ok(online.byInterest.kino >= 2);
    assert.ok(online.totalOnline >= 2);

    const matched = bc.enqueueOrMatchBlindChat({ userId: uF1, interest: "kino", isUnlimited: true, nowMs: t0 + 30 });
    assert.equal(matched.status, "matched");
    assert.equal(matched.partnerId, uM1);
    bc.leaveBlindChatQueue(uM2);

    // 3. Log messages verbatim & report specific message
    const m1 = bc.recordBlindChatMessage({
      sessionId: matched.session.id,
      senderId: uM1,
      text: "Assalomu alaykum, yaxşimisiz?",
      createdAt: t0 + 100,
    });
    const m2 = bc.recordBlindChatMessage({
      sessionId: matched.session.id,
      senderId: uF1,
      text: "Va alaykum assalom, rahmat!",
      createdAt: t0 + 200,
    });
    const transcript = bc.getBlindChatMessages(matched.session.id);
    assert.equal(transcript.length, 2);
    assert.equal(transcript[0].id, m1.id);
    assert.equal(transcript[1].id, m2.id);

    // uF1 falsely reports uM1's polite message m1
    const rep = bc.reportBlindChatPartner(matched.session.id, uF1, t0 + 300, m1.id);
    assert.equal(rep.ok, true);
    assert.ok(rep.report);
    assert.equal(rep.report.reportedMsgId, m1.id);
    assert.equal(rep.report.reportedText, "Assalomu alaykum, yaxşimisiz?");
    assert.equal(bc.getBlindChatBan(uM1, t0 + 300).reportsCount, 1);

    // 4. Accused (uM1) submits appeal -> scheduled for 35-min AI review
    const app = bc.submitBlindChatAppeal(rep.report.id, uM1, "Heç qanday yomon söz yozmadim, salom berdim xolos.", t0 + 400);
    assert.equal(app.ok, true);
    assert.equal(app.report?.status, "appealed");
    assert.equal(app.report?.aiDueAt, t0 + 400 + 35 * 60_000);
    assert.equal(bc.listDueAiAppealReports(t0 + 400 + 34 * 60_000).some((r) => r.id === rep.report!.id), false);
    assert.equal(bc.listDueAiAppealReports(t0 + 400 + 35 * 60_000).some((r) => r.id === rep.report!.id), true);

    // 5. Fallback AI review (no key needed) reverses false complaint & penalizes false reporter uF1!
    const savedKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const aiOut = await bc.reviewBlindChatAppealWithAi({
      report: app.report!,
      messages: transcript,
    });
    if (savedKey !== undefined) process.env.GEMINI_API_KEY = savedKey;
    assert.equal(aiOut.verdict, "reverse");

    const resolved = bc.resolveBlindChatReport({
      reportId: rep.report.id,
      verdict: "reverse",
      reviewerLabel: "AI (35 daq.)",
      noteUz: aiOut.reasonUz,
      isAi: true,
      nowMs: t0 + 400 + 35 * 60_000,
    });
    assert.equal(resolved.ok, true);
    assert.equal(resolved.report?.status, "ai_reversed");
    // Accused cleared, false reporter immediately banned for 24h!
    assert.equal(bc.getBlindChatBan(uM1, t0 + 500).reportsCount, 0);
    assert.equal(bc.getBlindChatBan(uF1, t0 + 500).banned, true);

    // 6. Moderation summary lists both reporters and accused users
    const summary = bc.getBlindChatModerationSummary();
    assert.ok(summary.totalReports >= 1);
    assert.ok(summary.reversedCount >= 1);
    assert.ok(summary.topReporters.some((r) => r.userId === uF1 && r.falseCount >= 1));
    assert.ok(summary.topAccused.some((a) => a.userId === uM1 && a.clearedCount >= 1));

    // 7. Static checks on server/telegram.ts wiring
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    assert.ok(tgSrc.includes("bchat:report:${activeBlind.id}:${loggedMsg.id}"));
    assert.ok(tgSrc.includes("bchat:appeal:"));
    assert.ok(tgSrc.includes("bchat:mod:reverse:"));
    assert.ok(tgSrc.includes("bchat:mod:uphold:"));
    assert.ok(tgSrc.includes("bchat:mod:list:pending"));
    assert.ok(tgSrc.includes("bchat:set_gender:"));
    assert.ok(tgSrc.includes("bchat:set_age:15-25"));
    assert.ok(tgSrc.includes("bchat:set_age:40+"));
    assert.ok(tgSrc.includes("bchat:set_pref:"));
    assert.ok(tgSrc.includes("listDueAiAppealReports()"));
    assert.ok(tgSrc.includes("Anonim şikoyatlar"));

    // 8. Referral & promo posts include all latest features (Anonim Suhbat, Şaxmat & Şaşka, YouTube)
    assert.ok(tgMod.CINEROVA_LATEST_FEATURE_HIGHLIGHTS.length >= 9);
    const vipRef = tgMod.buildVipReferralForwardPost({ refLink: "https://t.me/CINEROVA_Bot?start=ref_75", publicMoviesCount: 150 });
    assert.ok(vipRef.text.includes("5 daqiqalik Anonim Suhbat"));
    assert.ok(vipRef.text.includes("Yangilangan Şaxmat & Şaşka"));
    assert.ok(vipRef.text.includes("AI tekşiruvi"));
    assert.ok(vipRef.text.includes("avtomatik ötadigan lenta"));
    const invRef = tgMod.buildInviteForwardPost({ refLink: "https://t.me/CINEROVA_Bot?start=ref_75", publicMoviesCount: 150 });
    assert.ok(invRef.text.includes("5 daqiqalik Anonim Suhbat"));
    assert.ok(invRef.text.includes("Yangilangan Şaxmat & Şaşka"));
    const conRef = tgMod.buildContestForwardPost({ refLink: "https://t.me/CINEROVA_Bot?start=c_75", drawDay: 15, minReferrals: 5 });
    assert.ok(conRef.text.includes("Anonim Suhbat"));
    assert.ok(conRef.text.includes("Şaxmat & Şaşka"));
  });

  it("76. Three new Mini Apps (Netflix Kino, JanaTube, Instagram Lenta/Reels) + cleared bot welcome description", async () => {
    const cinema = await import("../server/cinemaHub.ts");
    const reels = await import("../server/reelsDb.ts");
    const dbMod = await import("../server/database.ts");

    // 1. Public cinema catalog strictly excludes hidden /maxfiy movies
    const pub = cinema.listPublicCinemaCatalog({});
    const hiddenIds = new Set(dbMod.getHiddenSectionMovies().map((m) => m.id));
    assert.equal(pub.items.some((m) => hiddenIds.has(m.id)), false, "Hidden /maxfiy movies must never appear in /kino");

    // 2. Missing movie request lands directly in movie_requests (Yetişmayotgan kinolar)
    const reqRec = cinema.submitMissingMovieFromApp({
      userId: 760001,
      userName: "Test Kinoçi",
      title: "Unique Test Movie XYZ 2026",
      year: 2026,
    });
    assert.ok(reqRec.id.startsWith("req-"));
    assert.equal(reqRec.queryText, "Unique Test Movie XYZ 2026 (2026)");
    assert.ok(dbMod.getMovieRequests().some((r) => r.id === reqRec.id));

    // 3. Reels DB lifecycle: filename traversal guard, post/like/comment/follow/story/delete
    reels.ensureReelsSchema();
    assert.equal(reels.isValidReelsFilename("../secret.jpg"), false);
    assert.equal(reels.isValidReelsFilename("ok_123.jpg"), true);
    const savedImg = reels.saveReelsMediaBuffer({
      buffer: Buffer.from("fakejpgbytes"),
      mimeType: "image/jpeg",
    });
    assert.equal("filename" in savedImg, true);
    if ("filename" in savedImg) {
      const post = reels.createReelPost({
        authorId: 760101,
        authorName: "Aziz",
        authorHandle: "aziz_test",
        kind: "photo",
        mediaFilename: savedImg.filename,
        caption: "Birinçi test post!",
      });
      const likeRes = reels.toggleReelLike(post.id, 760102);
      assert.equal(likeRes.liked, true);
      assert.equal(likeRes.likesCount, 1);
      const comment = reels.addReelComment({
        postId: post.id,
        authorId: 760102,
        authorName: "Dilnoza",
        text: "Zör çiqibdi!",
      });
      assert.equal(reels.listReelComments(post.id).length, 1);
      assert.equal(comment.text, "Zör çiqibdi!");
      const fol = reels.toggleReelFollow(760102, 760101);
      assert.equal(fol.following, true);
      assert.equal(reels.getReelProfileStats(760101).followersCount >= 1, true);
      assert.equal(reels.deleteReelPost(post.id, 760999, false), false, "Non-author cannot delete");
      assert.equal(reels.deleteReelPost(post.id, 760101, false), true, "Author can delete");
    }

    const st = reels.createReelStory({
      authorId: 760101,
      authorName: "Aziz",
      kind: "text",
      caption: "Bugungi kayfiyat zo‘r!",
      bgTone: "#1E293B",
    });
    assert.ok(reels.listActiveReelStories().some((x) => x.id === st.id));

    // 4. Static wiring: routes in App.tsx, Mini App buttons in Engagement Hub, unrestricted Google in /maxfiy, styled SUPERBOT setMyDescription
    const appSrc = fs.readFileSync(path.join(process.cwd(), "src/App.tsx"), "utf8");
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const jtSrc = fs.readFileSync(path.join(process.cwd(), "src/components/JanaTubeMiniApp.tsx"), "utf8");
    const uzSrc = fs.readFileSync(path.join(process.cwd(), "src/components/NetflixMiniApp.tsx"), "utf8");
    const hiddenSrc = fs.readFileSync(path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"), "utf8");
    assert.ok(appSrc.includes('"/youtube"'));
    assert.ok(appSrc.includes('"/janatube"'));
    assert.ok(appSrc.includes('"/uzmovi"'));
    assert.ok(appSrc.includes('"/kino"'));
    assert.ok(appSrc.includes('"/lenta"'));
    assert.ok(tgSrc.includes("sendPublicMovieToBotChat"));
    assert.ok(tgSrc.includes('web_app: { url: `${appUrl}/youtube` }'));
    assert.ok(tgSrc.includes('web_app: { url: `${appUrl}/janatube` }'));
    assert.ok(tgSrc.includes('web_app: { url: `${appUrl}/uzmovi` }'));
    assert.ok(tgSrc.includes('url: "https://www.instagram.com/"'));
    assert.ok(tgSrc.includes('web_app: { url: `${appUrl}/google` }'));
    assert.equal(tgSrc.includes("holidayLine"), false, "Holiday line must be removed from /maxfiy menu");
    const hiddenFnStart = tgSrc.indexOf("async function sendHiddenSectionHome(");
    const hiddenFnEnd = tgSrc.indexOf("export function buildArenaHomePayload(", hiddenFnStart);
    assert.ok(hiddenFnStart >= 0 && hiddenFnEnd > hiddenFnStart);
    const hiddenFnSrc = tgSrc.slice(hiddenFnStart, hiddenFnEnd);
    assert.ok(hiddenFnSrc.includes('web_app: { url: `${appUrl}/google` }'));
    assert.equal(hiddenFnSrc.includes("Yangi yil"), false, "/maxfiy menu must not contain holiday UI");
    assert.equal(hiddenFnSrc.includes("(jonli)"), false, "/maxfiy menu must not contain holiday button");
    assert.ok(hiddenSrc.includes("https://www.google.com/search?q="));
    assert.ok(hiddenSrc.includes("&safe=off"));
    assert.equal(hiddenSrc.includes("<AtmosphereBackdrop"), false);
    assert.equal(hiddenSrc.includes("<SeasonalStage"), false);
    assert.ok(uzSrc.includes("uzmovi.me"));
    assert.equal(uzSrc.includes("uzmovi.tv"), false, "Dead uzmovi.tv domain must be removed");
    assert.equal(uzSrc.includes("itunes.apple.com"), false, "Uzmovi app must not show trailer-only iTunes section");
    const descMatch = tgSrc.match(/setMyDescription",\s*\{\s*description:\s*\n?\s*"([^"]+)"/);
    assert.ok(descMatch, "setMyDescription must be configured");
    const descVal = descMatch[1].replace(/\\n/g, "\n");
    assert.ok(descVal.includes("𝗦𝗨𝗣𝗘𝗥𝗕𝗢𝗧"), "Description must contain styled SUPERBOT heading");
    assert.equal(descVal.includes("**"), false, "Description must not contain raw ** markdown asterisks");
    assert.ok(descVal.length <= 512, `Description must stay <= 512 UTF-16 units (got ${descVal.length})`);
    assert.ok(jtSrc.includes("uzbek_music"), "JanaTube must focus on music/songs");
    assert.ok(jtSrc.includes("Raqamli Tasbeh"));
    assert.ok(jtSrc.includes("requestPictureInPicture"));
    assert.ok(jtSrc.includes("Oflayn fayllar"));
  });

  it("77. Live Uzmovi.me in-app integration (no dead redirect) & authenticated /maxfiy single + bulk delete", async () => {
    const uz = await import("../server/uzmovi.ts");
    const ha = await import("../server/hiddenAuth.ts");
    const cryptoMod = await import("crypto");

    // 1. Uzmovi SSRF & host allowlists
    assert.equal(uz.isAllowedUzmoviPageUrl("https://uzmovi.me/kino/tarfilm/3594-172-kun.html"), true);
    assert.equal(uz.isAllowedUzmoviPageUrl("https://uzmovi.tv/kino/1.html"), false);
    assert.equal(uz.isAllowedUzmoviPageUrl("http://127.0.0.1/test.html"), false);
    assert.equal(uz.isAllowedUzmoviPageUrl("https://evil.example/a.html"), false);
    assert.equal(uz.isAllowedUzmoviPosterUrl("https://uzmovi.me/uploads/posts/2026-12/a.webp"), true);
    assert.equal(uz.isAllowedUzmoviPosterUrl("http://169.254.169.254/latest/meta-data"), false);
    assert.equal(uz.isAllowedUzmoviStreamUrl("https://sherlar.net/kino/qotilning_iqrori.mp4"), true);
    assert.equal(uz.isAllowedUzmoviStreamUrl("https://sv4.premyera.net/kino/172_kun.mp4"), true);
    assert.equal(uz.isAllowedUzmoviStreamUrl("http://localhost:3000/secret.mp4"), false);
    assert.equal(uz.isAllowedUzmoviStreamUrl("https://evil.example/video.mp4"), false);

    // 2. Hidden staff token & Telegram WebApp initData HMAC-SHA256 verification
    const tok = ha.signHiddenManageToken(8744954482, "Founder");
    const parsedTok = ha.verifyHiddenManageToken(tok);
    assert.ok(parsedTok && parsedTok.uid === 8744954482);
    assert.equal(ha.verifyHiddenManageToken(tok + "x"), null);
    assert.equal(ha.verifyHiddenManageToken("invalid"), null);

    const testBotToken = "123456:TEST_BOT_TOKEN_FOR_HMAC";
    const authDate = String(Math.floor(Date.now() / 1000));
    const userJson = JSON.stringify({ id: 8744954482, first_name: "Elbek" });
    const dataCheck = [`auth_date=${authDate}`, `user=${userJson}`].sort().join("\n");
    const secretKey = cryptoMod.createHmac("sha256", "WebAppData").update(testBotToken).digest();
    const hash = cryptoMod.createHmac("sha256", secretKey).update(dataCheck).digest("hex");
    const validInit = new URLSearchParams({ auth_date: authDate, user: userJson, hash }).toString();
    const verifiedTg = ha.verifyTelegramWebAppInitData(validInit, [testBotToken]);
    assert.ok(verifiedTg && verifiedTg.id === 8744954482);
    assert.equal(
      ha.verifyTelegramWebAppInitData(validInit, ["999999:WRONG_TOKEN"]),
      null,
      "Wrong bot token must fail HMAC verification"
    );

    // 3. Static wiring for live Uzmovi Mini App & /maxfiy delete UX
    const uzUi = fs.readFileSync(path.join(process.cwd(), "src/components/NetflixMiniApp.tsx"), "utf8");
    const hiddenUi = fs.readFileSync(path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"), "utf8");
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    assert.ok(uzUi.includes("/api/uzmovi/catalog"));
    assert.ok(uzUi.includes("/api/uzmovi/detail"));
    assert.ok(uzUi.includes("<video"));
    assert.ok(uzUi.includes("<iframe"));
    assert.equal(uzUi.includes("uzmovi.tv"), false);
    assert.ok(srvSrc.includes('"/api/uzmovi/stream"'));
    assert.ok(srvSrc.includes('"/api/hidden/movies/bulk-delete"'));
    assert.ok(srvSrc.includes('"/api/hidden/movies/:id"'));
    assert.ok(srvSrc.includes('"/api/hidden/episodes/:id"'));
    assert.ok(hiddenUi.includes("Tanlab öçiriş"));
    assert.ok(hiddenUi.includes("Tanlanganlarni öçiriş"));
    assert.ok(hiddenUi.includes("Filmni öçiriş"));
    assert.ok(hiddenUi.includes("x-hidden-token"));
    assert.ok(hiddenUi.includes("x-tg-init-data"));
    assert.ok(hiddenUi.includes("history.replaceState"));
  });

  it("78. In-app Google Mini App (unrestricted, zero history, download) & JanaTube upgrades (seek, auto-next, no history, more songs, download)", async () => {
    const ws = await import("../server/webSearch.ts");

    // 1. SSRF URL guard for Google image & download proxies
    assert.equal(ws.isSafePublicHttpUrl("https://example.com/photo.jpg"), true);
    assert.equal(ws.isSafePublicHttpUrl("http://uzmovi.me/poster.webp"), true);
    assert.equal(ws.isSafePublicHttpUrl("http://127.0.0.1/secret"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://localhost:3000/api/status"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://10.0.0.5/internal"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://192.168.1.1/router"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://172.16.0.1/admin"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://169.254.169.254/latest/meta-data"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://[::1]/local"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://[fe80::1]/link"), false);
    assert.equal(ws.isSafePublicHttpUrl("http://[fc00::1]/ula"), false);
    assert.equal(ws.isSafePublicHttpUrl("file:///etc/passwd"), false);
    assert.equal(ws.isSafePublicHttpUrl("javascript:alert(1)"), false);

    // 2. Static wiring checks
    const appSrc = fs.readFileSync(path.join(process.cwd(), "src/App.tsx"), "utf8");
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    const wsSrc = fs.readFileSync(path.join(process.cwd(), "server/webSearch.ts"), "utf8");
    const ytSrvSrc = fs.readFileSync(path.join(process.cwd(), "server/youtube.ts"), "utf8");
    const gUi = fs.readFileSync(path.join(process.cwd(), "src/components/GoogleSearchMiniApp.tsx"), "utf8");
    const jtUi = fs.readFileSync(path.join(process.cwd(), "src/components/JanaTubeMiniApp.tsx"), "utf8");

    // App routes
    assert.ok(appSrc.includes('"/google"'));
    assert.ok(appSrc.includes("GoogleSearchMiniApp"));

    // Backend routes & unrestricted flag
    assert.ok(srvSrc.includes('"/api/google/search"'));
    assert.ok(srvSrc.includes('"/api/google/image"'));
    assert.ok(srvSrc.includes('"/api/google/download"'));
    assert.ok(srvSrc.includes("download=1") || srvSrc.includes('req.query.download === "1"'));
    assert.ok(wsSrc.includes("adlt=off"));
    assert.ok(ytSrvSrc.includes("Math.min(40"));

    // Google Mini App: zero history, tabs, download, abort
    assert.equal(gUi.includes("localStorage"), false, "Google Mini App must not store history in localStorage");
    assert.equal(gUi.includes("sessionStorage"), false, "Google Mini App must not store history in sessionStorage");
    assert.ok(gUi.includes("Hammasi"));
    assert.ok(gUi.includes("Rasmlar"));
    assert.ok(gUi.includes("Videolar"));
    assert.ok(gUi.includes("Yangiliklar"));
    assert.ok(gUi.includes("Yuklab oliş"));
    assert.ok(gUi.includes("AbortController"));
    assert.ok(gUi.includes("Yana natijalar"));

    // JanaTube: -10s/+10s seek, auto-next handshake, zero history + legacy wipe, download, pagination
    assert.ok(jtUi.includes("-10s"));
    assert.ok(jtUi.includes("+10s"));
    assert.ok(jtUi.includes("seekBySeconds("));
    assert.ok(jtUi.includes("endingGuardRef"));
    assert.ok(jtUi.includes("listening"));
    assert.equal(jtUi.includes("const HIST_KEY ="), false, "JanaTube must not maintain HIST_KEY history");
    assert.ok(jtUi.includes("LEGACY_HIST_KEY") && jtUi.includes("removeItem"));
    assert.ok(jtUi.includes("Yuklab oliş"));
    assert.ok(jtUi.includes("Yana qöşiqlar yuklaş"));
    assert.ok(jtUi.includes('"36"') || jtUi.includes("limit: \"36\"") || jtUi.includes("limit=36"));
    assert.ok(jtUi.includes("AbortController"));
  });

  it("79. /maxfiy instant send-to-chat (no kick/confirm), >20 MB poster-only mode & real 25-minute auto-close", () => {
    const tgSrc = fs.readFileSync(path.join(process.cwd(), "server/telegram.ts"), "utf8");
    const srvSrc = fs.readFileSync(path.join(process.cwd(), "server.ts"), "utf8");
    const hiddenUi = fs.readFileSync(path.join(process.cwd(), "src/components/HiddenCatalogMiniApp.tsx"), "utf8");

    assert.ok(tgSrc.includes("export function getHiddenSessionInfo("));
    assert.ok(tgSrc.includes("export async function sendHiddenMovieToBotChat("));
    assert.ok(srvSrc.includes('"/api/hidden/send-to-chat"'));
    assert.ok(srvSrc.includes("isOver20Mb"));
    assert.ok(srvSrc.includes("too_large_use_bot"));
    assert.ok(srvSrc.includes("sessionExpiresAt"));
    assert.ok(srvSrc.includes("sessionExpired"));

    assert.ok(hiddenUi.includes("/api/hidden/send-to-chat"));
    assert.ok(hiddenUi.includes("handleSendToBotChat"));
    assert.ok(hiddenUi.includes("currentIsOver20Mb"));
    assert.ok(hiddenUi.includes("sessionExpiresAt"));
    assert.ok(hiddenUi.includes("sessionExpired"));
    assert.ok(hiddenUi.includes("window.Telegram?.WebApp?.close?.()"));
    assert.ok(hiddenUi.includes("Botda oçiş"));
  });
});


