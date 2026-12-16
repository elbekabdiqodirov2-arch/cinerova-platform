import {
  computePlatformStats,
  deleteMovieById,
  getActivityLogs,
  getAds,
  getAiActionLogs,
  getAiKillSwitch,
  getAiPermissions,
  getAllUsers,
  getBotBehaviors,
  getBotErrors,
  getBotPages,
  getBotSettings,
  getCampaigns,
  getCategories,
  getChannels,
  getConfigSnapshots,
  getCustomButtons,
  getDailyReports,
  getDb,
  getEpisodes,
  getFounderDirectives,
  getFounderEnvId,
  getImportChannels,
  getLockedMovieIdsByFounder,
  getLockedSettingsKeysByFounder,
  getLookupsToday,
  getModerationQueue,
  getMovieRequests,
  getMovies,
  getPayments,
  getPersonalBots,
  getPollingEnabled,
  getPremiumSubscribers,
  getRolePermissions,
  getSeasons,
  getTeamMemberByTelegramId,
  getTeamMembers,
  getUserReports,
  getVipPlans,
  getVipUserIds,
  getVisibleTeamMembers,
  isLockedByFounder,
  redactFounderMetadataForViewer,
  sanitizeHttpUrl,
  updateBotSettings,
  upsertMovie,
} from "./database.ts";
import type {
  ActivityLogEntry,
  AdUnit,
  AiActionLogItem,
  AiKillSwitchState,
  AiRolePermissionRule,
  BotBehaviorsConfig,
  BotBlueprint,
  BotErrorItem,
  BotPageItem,
  BotSettings,
  BroadcastCampaign,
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
  PlatformStats,
  PremiumSubscriptionRecord,
  RolePermissionMap,
  SeriesSeason,
  SponsorChannel,
  TeamMember,
  TeamRole,
  TelegramUserRecord,
  UserReportItem,
  VipPlan,
} from "../src/types/kino.ts";

export { sanitizeHttpUrl };

export interface ServerKinoStore {
  categories: CatalogCategory[];
  movies: MovieItem[];
  seasons: SeriesSeason[];
  episodes: EpisodeItem[];
  channels: SponsorChannel[];
  importChannels: ImportChannel[];
  vipPlans: VipPlan[];
  premiumSubscribers: PremiumSubscriptionRecord[];
  payments: PaymentRecord[];
  ads: AdUnit[];
  rolePermissions: RolePermissionMap;
  teamMembers: TeamMember[];
  botBlueprints: BotBlueprint[];
  customButtons: CustomButtonItem[];
  botPages: BotPageItem[];
  botBehaviors: BotBehaviorsConfig;
  campaigns: BroadcastCampaign[];
  botSettings: BotSettings;
  lookupsToday: number;
  telegramUserIds: number[];
  vipTelegramUserIds: number[];
  adminTelegramUserIds: number[];
  telegramUsers: TelegramUserRecord[];
  movieRequests: MovieRequestItem[];
  userReports: UserReportItem[];
  botErrors: BotErrorItem[];
  moderationQueue: ModerationItem[];
  aiActionLogs: AiActionLogItem[];
  aiPermissions: AiRolePermissionRule[];
  aiKillSwitch: AiKillSwitchState;
  configSnapshots: ConfigSnapshotItem[];
  dailyReports: DailyReportRecord[];
  activityLogs: ActivityLogEntry[];
  founderDirectives: FounderDirectiveItem[];
  platformStats: PlatformStats;
  pollingEnabled: boolean;
}

export function getMemberRole(
  _store: ServerKinoStore,
  userId: number
): TeamRole | null {
  return getTeamMemberByTelegramId(userId)?.role ?? null;
}

export function readKinoStore(): ServerKinoStore {
  const users = getAllUsers();
  const team = getTeamMembers();
  return {
    categories: getCategories(),
    movies: getMovies(true),
    seasons: getSeasons(),
    episodes: getEpisodes(),
    channels: getChannels(),
    importChannels: getImportChannels(),
    vipPlans: getVipPlans(),
    premiumSubscribers: getPremiumSubscribers(),
    payments: getPayments(),
    ads: getAds(),
    rolePermissions: getRolePermissions(),
    teamMembers: team,
    botBlueprints: getPersonalBots(),
    customButtons: getCustomButtons(),
    botPages: getBotPages(false),
    botBehaviors: getBotBehaviors(),
    campaigns: getCampaigns(),
    botSettings: getBotSettings(),
    lookupsToday: getLookupsToday(),
    telegramUserIds: users.map((u) => u.id),
    vipTelegramUserIds: getVipUserIds(),
    adminTelegramUserIds: team.map((m) => m.telegramUserId),
    telegramUsers: users,
    movieRequests: getMovieRequests(),
    userReports: getUserReports(100),
    botErrors: getBotErrors(80),
    moderationQueue: getModerationQueue(50),
    aiActionLogs: getAiActionLogs(80),
    aiPermissions: getAiPermissions(),
    aiKillSwitch: getAiKillSwitch(),
    configSnapshots: getConfigSnapshots(20),
    dailyReports: getDailyReports(14),
    activityLogs: getActivityLogs(80),
    founderDirectives: getFounderDirectives(),
    platformStats: computePlatformStats(),
    pollingEnabled: getPollingEnabled(),
  };
}

export function sanitizeStoreForViewer(
  store: ServerKinoStore,
  viewerRole: TeamRole | "user" | "premium" | "guest" = "owner"
): ServerKinoStore {
  if (viewerRole === "founder") {
    return store;
  }
  const founderIds = new Set(
    store.teamMembers
      .filter((m) => m.role === "founder")
      .map((m) => m.telegramUserId)
  );
  const envFounderId = getFounderEnvId();
  if (envFounderId) {
    founderIds.add(envFounderId);
  }
  const mask = (v?: string) =>
    v ? redactFounderMetadataForViewer(viewerRole, v) : v;

  const visibleTeam = getVisibleTeamMembers(viewerRole);
  return {
    ...store,
    teamMembers: visibleTeam,
    adminTelegramUserIds: visibleTeam.map((m) => m.telegramUserId),
    telegramUserIds: store.telegramUserIds.filter((id) => !founderIds.has(id)),
    vipTelegramUserIds: store.vipTelegramUserIds.filter((id) => !founderIds.has(id)),
    premiumSubscribers: store.premiumSubscribers
      .filter((p) => !founderIds.has(p.userId))
      .map((p) => ({
        ...p,
        grantedBy: mask(p.grantedBy) || p.grantedBy,
      })),
    telegramUsers: store.telegramUsers
      .filter((u) => !founderIds.has(u.id) && u.role !== "founder")
      .map((u) => ({
        ...u,
        firstName: mask(u.firstName) || u.firstName,
      })),
    movies: store.movies.map((m) => ({
      ...m,
      addedBy: mask(m.addedBy),
      addedById:
        m.addedById && founderIds.has(m.addedById) ? undefined : m.addedById,
    })),
    payments: store.payments
      .filter((p) => !founderIds.has(p.userId))
      .map((p) => ({
        ...p,
        reviewedBy: mask(p.reviewedBy),
      })),
    movieRequests: store.movieRequests.filter((r) => !founderIds.has(r.userId)),
    userReports: store.userReports.filter((r) => !founderIds.has(r.userId)),
    botErrors: store.botErrors.map((e) => ({
      ...e,
      message: mask(e.message) || e.message,
      aiDiagnosis: mask(e.aiDiagnosis),
    })),
    ads: store.ads.map((a) => ({
      ...a,
      createdBy: mask(a.createdBy),
    })),
    botBlueprints: store.botBlueprints.map((b) => ({
      ...b,
      ownerUserId: founderIds.has(b.ownerUserId) ? 0 : b.ownerUserId,
      ownerName: mask(b.ownerName) || "Tizim",
    })),
    aiPermissions: store.aiPermissions.filter((p) => p.role !== "founder"),
    aiKillSwitch: {
      ...store.aiKillSwitch,
      pausedReason: mask(store.aiKillSwitch.pausedReason),
    },
    aiActionLogs: store.aiActionLogs
      .filter((l) => l.actorRole !== "founder" && !founderIds.has(l.actorId))
      .map((l) => ({
        ...l,
        actorName: mask(l.actorName) || l.actorName,
        summary: mask(l.summary) || l.summary,
      })),
    moderationQueue: store.moderationQueue
      .filter((m) => !founderIds.has(m.requestedById))
      .map((m) => ({
        ...m,
        requestedByName: mask(m.requestedByName) || m.requestedByName,
        title: mask(m.title) || m.title,
      })),
    configSnapshots: store.configSnapshots.map((s) => ({
      ...s,
      actorName: mask(s.actorName) || s.actorName,
      reason: mask(s.reason) || s.reason,
    })),
    dailyReports: store.dailyReports.map((r) => ({
      ...r,
      summaryText: mask(r.summaryText) || r.summaryText,
    })),
    activityLogs: store.activityLogs
      .filter((l) => l.actorRole !== "founder")
      .map((l) => ({
        ...l,
        actorId: l.actorId && founderIds.has(l.actorId) ? undefined : l.actorId,
        actorName: mask(l.actorName) || l.actorName,
        summary: mask(l.summary) || l.summary,
      })),
    botPages: store.botPages.map((p) => ({
      ...p,
      createdByRole: p.createdByRole === "founder" ? "system" : p.createdByRole,
    })),
    botBehaviors: {
      ...store.botBehaviors,
      aiDirectivesNote: mask(store.botBehaviors.aiDirectivesNote) || "",
    },
    founderDirectives: [],
  };
}

export function syncClientMutableState(
  patch: {
    movies?: MovieItem[];
    channels?: SponsorChannel[];
    vipPlans?: VipPlan[];
    botSettings?: BotSettings;
    lookupsToday?: number;
  },
  actorRole: TeamRole | "guest" = "owner"
): void {
  const db = getDb();
  const isFounder = actorRole === "founder";

  if (Array.isArray(patch.movies)) {
    const lockedMovieIds = isFounder ? new Set<string>() : getLockedMovieIdsByFounder();
    const incomingIds = new Set(patch.movies.map((m) => m.id));
    const current = getMovies(true);
    for (const existing of current) {
      if (!incomingIds.has(existing.id)) {
        if (!isFounder && lockedMovieIds.has(existing.id)) {
          continue;
        }
        deleteMovieById(existing.id, isFounder ? "Founder" : "Admin");
      }
    }
    for (const m of patch.movies) {
      if (!isFounder && lockedMovieIds.has(m.id)) {
        continue;
      }
      try {
        upsertMovie(m, m.addedBy || "Owner");
      } catch {
        // Ignore code collision during bulk sync
      }
    }
  }

  if (Array.isArray(patch.channels)) {
    const existingChannels = getChannels();
    db.exec("BEGIN IMMEDIATE;");
    try {
      const incomingMap = new Map(patch.channels.map((c) => [c.id, c]));
      const lockedExisting = existingChannels.filter(
        (c) =>
          !isFounder &&
          (isLockedByFounder(`channel:${c.id}`) ||
            isLockedByFounder(`channel:${c.username.toLowerCase()}`))
      );
      db.prepare("DELETE FROM channels").run();
      const stmt = db.prepare(`
        INSERT INTO channels (id, chat_id, name, username, invite_link, is_active, monthly_price_uzs, subscribers_gained)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const locked of lockedExisting) {
        incomingMap.set(locked.id, locked);
      }
      for (const ch of incomingMap.values()) {
        const cleanUser = ch.username.startsWith("@")
          ? ch.username.trim()
          : `@${ch.username.trim()}`;
        stmt.run(
          ch.id,
          ch.chatId?.trim() || null,
          ch.name.trim(),
          cleanUser,
          sanitizeHttpUrl(ch.inviteLink) ??
            `https://t.me/${cleanUser.replace(/^@/, "")}`,
          ch.isActive ? 1 : 0,
          ch.monthlyPriceUzs || 1000000,
          ch.subscribersGained || 0
        );
      }
      db.exec("COMMIT;");
    } catch (e) {
      db.exec("ROLLBACK;");
      throw e;
    }
  }

  if (Array.isArray(patch.vipPlans)) {
    const stmt = db.prepare(
      "UPDATE premium_plans SET price_uzs = ? WHERE id = ?"
    );
    for (const p of patch.vipPlans) {
      stmt.run(p.priceUzs, p.id);
    }
  }

  if (patch.botSettings) {
    if (isFounder) {
      updateBotSettings(patch.botSettings);
    } else {
      const lockedKeys = new Set(getLockedSettingsKeysByFounder());
      const currentSettings = getBotSettings();
      const safePatch: Partial<BotSettings> = { ...patch.botSettings };
      if (lockedKeys.has("global")) {
        // Global settings locked by Founder directive
      } else {
        for (const k of Object.keys(safePatch) as Array<keyof BotSettings>) {
          if (lockedKeys.has(String(k))) {
            (safePatch as Record<string, unknown>)[k] = currentSettings[k];
          }
        }
        updateBotSettings(safePatch);
      }
    }
  }

  if (typeof patch.lookupsToday === "number") {
    db.prepare(
      `INSERT INTO settings (key, value_json) VALUES ('lookupsToday', ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`
    ).run(JSON.stringify(patch.lookupsToday));
  }
}
