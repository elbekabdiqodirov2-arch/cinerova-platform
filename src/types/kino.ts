export type DashboardSection =
  | "overview"
  | "catalog"
  | "payments"
  | "broadcasts"
  | "channels"
  | "bots"
  | "team"
  | "users"
  | "ai_center"
  | "commands"
  | "telegram";

export type MovieQuality = "4K UHD" | "1080p HD" | "720p";

export type AccessTier = "free" | "vip";

export type SubscriptionTier = "free" | "premium" | "vip";

export type UzbekBankMethodId =
  | "national"
  | "visa"
  | "uzcard"
  | "humo"
  | "click"
  | "payme"
  | "uzum";

export interface UzbekBankMethod {
  id: UzbekBankMethodId;
  label: string;
  cardNumber?: string;
  holderName?: string;
  paymentLink?: string;
  isActive: boolean;
}

export type TeamRole = "founder" | "owner" | "admin";

export type PaymentStatus = "pending" | "approved" | "rejected" | "expired";

export type AdType =
  | "text_only"
  | "image_text"
  | "text_link"
  | "button_ad"
  | "channel_ad";

export type BroadcastMessageType = "text" | "photo" | "video" | "button";

export type PersonalBotStatusState =
  | "running"
  | "stopped"
  | "invalid_token"
  | "expired"
  | "error";

export interface CatalogCategory {
  id: string;
  name: string;
  description: string;
  parentId?: string | null;
  isHidden?: boolean;
  sortOrder?: number;
}

export interface SeriesSeason {
  id: string;
  seriesId: string;
  seasonNumber: number;
  title: string;
  createdAt: number;
}

export interface EpisodeItem {
  id: string;
  movieId: string;
  seasonId?: string;
  season: number;
  episodeNumber: number;
  title: string;
  code: string;
  videoFileId?: string;
  fileUniqueId?: string;
  videoUrl?: string;
  fileType?: string;
  fileSize?: number;
  fileName?: string;
  caption?: string;
  durationMin: number;
  accessTier?: AccessTier;
  isPublished?: boolean;
  createdAt: number;
}

export interface MovieItem {
  id: string;
  code: string;
  title: string;
  originalTitle?: string;
  categoryId: string;
  genre: string;
  year: number;
  durationMin: number;
  season?: number;
  episode?: number;
  episodesCount?: number;
  isCompleted?: boolean;
  quality: MovieQuality;
  language: string;
  accessTier: AccessTier;
  isPremiere?: boolean;
  premiereExpiresAt?: number;
  isPublished?: boolean;
  isHiddenSection?: boolean;
  views: number;
  searchesCount?: number;
  addedBy?: string;
  addedById?: number;
  sourceBotId?: string;
  createdAt?: number;
  updatedAt?: number;
  posterUrl?: string;
  posterFileId?: string;
  videoUrl?: string;
  telegramFileId?: string;
  fileUniqueId?: string;
  fileType?: string;
  fileSize?: number;
  fileName?: string;
  caption?: string;
  description: string;
}

export interface SeriesSeasonGapSummary {
  seasonNumber: number;
  title: string;
  uploadedCount: number;
  maxEpisodeNumber: number;
  presentRanges: string;
  missingNumbers: number[];
}

export interface SeriesGapReport {
  seriesId: string;
  seriesTitle: string;
  totalEpisodes: number;
  isCompleted: boolean;
  seasons: SeriesSeasonGapSummary[];
  allMissingCount: number;
}

export interface TitleAnalysisResult {
  rawTitle: string;
  normalizedTitle: string;
  suggestedTitle: string;
  wasCorrected: boolean;
  exactDuplicate: MovieItem | null;
  similarMovies: MovieItem[];
  sameTitleDifferentYear: MovieItem[];
  suggestedGenre?: string;
  suggestedDescription?: string;
  needsConfirmation: boolean;
}

export interface SponsorChannel {
  id: string;
  chatId?: string;
  name: string;
  username: string;
  inviteLink?: string;
  isActive: boolean;
  monthlyPriceUzs: number;
  subscribersGained: number;
}

export interface ImportChannel {
  id: string;
  chatId?: string;
  name: string;
  username: string;
  defaultCategoryId: string;
  isActive?: boolean;
  importStatus?: "pending" | "approved" | "rejected";
  totalImported: number;
  lastImportedAt?: number;
}

export interface BotAdminChannel {
  key: string;
  id: string;
  chatId?: string;
  name: string;
  username: string;
  defaultCategoryId: string;
  importStatus: "pending" | "approved" | "rejected";
  isActive: boolean;
  isMandatory: boolean;
  totalImported: number;
  lastImportedAt?: number;
}

export interface VipPlan {
  id: string;
  name: string;
  tier?: "vip" | "premium";
  durationDays: number;
  priceUzs: number;
  durationLabel: string;
  activeSubscribers: number;
  perks: string[];
}

export interface PremiumSubscriptionRecord {
  userId: number;
  userName: string;
  username?: string;
  planId: string;
  planName: string;
  tier?: "vip" | "premium";
  status: "active" | "expired";
  grantedBy: string;
  vipReason?: string;
  startedAt: number;
  expiresAt: number;
}

export interface PaymentRecord {
  id: string;
  userId: number;
  userName: string;
  planId: string;
  planName: string;
  amountUzs: number;
  paymentMethod?: string;
  transactionId?: string;
  receiptNote: string;
  receiptImageUrl?: string;
  receiptFileId?: string;
  status: PaymentStatus;
  reviewedBy?: string;
  createdAt: number;
  reviewedAt?: number;
}

export interface AdminPermissions {
  can_movies: boolean;
  can_import: boolean;
  can_broadcast: boolean;
  can_ads: boolean;
}

export interface RolePermissions {
  canManageCatalog: boolean;
  canImportCatalog: boolean;
  canApprovePayments: boolean;
  canSendBroadcast: boolean;
  canManageAds: boolean;
  canManageChannels: boolean;
  canManageTeam: boolean;
  canManageBots: boolean;
}

export type RolePermissionMap = Record<TeamRole, RolePermissions>;

export interface TeamMember {
  id: string;
  name: string;
  telegramUserId: number;
  username?: string;
  role: TeamRole;
  permissions: AdminPermissions;
  addedBy?: string;
  addedAt: number;
}

export interface BotBlueprint {
  id: string;
  ownerUserId: number;
  ownerName: string;
  botName: string;
  botUsername: string;
  tokenMasked?: string;
  hasToken?: boolean;
  welcomeMessage: string;
  startBannerUrl: string;
  paymentCardInfo: string;
  supportUsername: string;
  isActive: boolean;
  statusState?: PersonalBotStatusState;
  lastError?: string;
  usersCount: number;
  expiresAt: number;
  lastStartedAt?: number;
  createdAt: number;
}

export interface AdUnit {
  id: string;
  title: string;
  adType: AdType;
  text: string;
  imageUrl?: string;
  photoFileId?: string;
  linkUrl?: string;
  buttonText?: string;
  targetChannel?: string;
  isActive: boolean;
  startsAt?: number;
  expiresAt?: number;
  impressions: number;
  clicks: number;
  createdBy?: string;
  createdAt: number;
}

export interface CustomButtonItem {
  id: string;
  botId?: string;
  label: string;
  actionType: "url" | "message";
  actionValue: string;
  position?: number;
  isActive: boolean;
}

export type BroadcastScope = "main_bot" | "channels" | "bots" | "all_platform";

export interface BroadcastCampaign {
  id: string;
  title: string;
  message: string;
  messageType?: BroadcastMessageType;
  mediaUrl?: string;
  buttonText?: string;
  buttonUrl?: string;
  movieCode?: string;
  audience: "all" | "free" | "vip";
  scope?: BroadcastScope;
  targetChannelId?: string;
  status?: "queued" | "sent";
  sentCount: number;
  failedCount?: number;
  blockedCount?: number;
  createdAt: number;
}

export interface BotSettings {
  botName: string;
  botUsername: string;
  welcomeMessage: string;
  startBannerUrl: string;
  paymentCardInfo: string;
  requireSubscription: boolean;
  supportUsername: string;
  adContactMessage: string;
  showAdsToPremium: boolean;
  freeDailySearchLimit: number;
  premiumDailySearchLimit: number;
  freeFavoritesLimit: number;
  premiumFavoritesLimit: number;
  bankMethods?: UzbekBankMethod[];
  vipPerksNote?: string;
  premiumPerksNote?: string;
}

export interface WatchHistoryEntry {
  id: string;
  userId: number;
  movieCode: string;
  movieTitle: string;
  categoryId?: string;
  episodeCode?: string;
  watchedAt: number;
}

export interface TelegramUserRecord {
  id: number;
  firstName: string;
  username?: string;
  role?: "user" | "premium" | TeamRole;
  isBlocked?: boolean;
  joinedAt: number;
  lastActiveAt: number;
  requestsCount: number;
  referralsCount: number;
  referralCreditsUsed?: number;
  availableReferrals?: number;
  favoriteCodes: string[];
  premiumExpiresAt?: number;
  premiumPlanId?: string;
}

export interface BotExtensionPlan {
  id: string;
  name: string;
  days: number;
  priceUzs: number;
}

export interface BotReferralTier {
  id: string;
  requiredReferrals: number;
  days: number;
  label: string;
}

export interface SupportRouteRecord {
  token: string;
  chatId: number;
  botMessageId?: number;
  staffUserId: number;
  userId: number;
  direction: "staff_to_user" | "user_to_staff";
  createdAt: number;
}

export interface MovieRequestItem {
  id: string;
  userId: number;
  userName: string;
  queryText: string;
  status: "pending" | "fulfilled" | "rejected";
  createdAt: number;
}

export interface UserReportItem {
  id: string;
  userId: number;
  userName: string;
  movieId?: string;
  movieCode?: string;
  episodeCode?: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  resolvedBy?: string;
  createdAt: number;
}

export interface BotErrorItem {
  id: string;
  botId: string;
  module: string;
  errorCode: string;
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "diagnosed" | "resolved";
  aiDiagnosis?: string;
  suggestedFix?: string;
  resolvedBy?: string;
  createdAt: number;
  resolvedAt?: number;
}

export interface ModerationItem {
  id: string;
  actionType: string;
  title: string;
  payloadJson: string;
  requestedById: number;
  requestedByName: string;
  targetModule: string;
  riskLevel: "low" | "medium" | "high" | "critical";
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  resolvedAt?: number;
}

export interface AiActionLogItem {
  id: string;
  actorId: number;
  actorName: string;
  actorRole: string;
  prompt: string;
  toolName?: string;
  argsJson?: string;
  resultStatus: "ok" | "denied" | "error" | "pending_confirm";
  summary: string;
  requiresConfirm: boolean;
  confirmed: boolean;
  timestamp: number;
}

export interface AiRolePermissionRule {
  role: "founder" | "owner" | "admin" | "premium" | "user";
  allowSearch: boolean;
  allowCatalogSuggest: boolean;
  allowMovieWrite: boolean;
  allowTeamManage: boolean;
  allowSettings: boolean;
  allowDiagnostics: boolean;
}

export interface AiKillSwitchState {
  enabled: boolean;
  pausedReason?: string;
  updatedAt: number;
}

export interface ConfigSnapshotItem {
  id: string;
  actorName: string;
  reason: string;
  settingsJson: string;
  createdAt: number;
}

export interface DailyReportRecord {
  reportDate: string;
  summaryText: string;
  statsJson: string;
  sentToFounder: boolean;
  createdAt: number;
}

export interface ActivityLogEntry {
  id: string;
  actionType:
    | "catalog"
    | "payment"
    | "broadcast"
    | "ad"
    | "team"
    | "channel"
    | "bot"
    | "telegram"
    | "ai"
    | "security"
    | "system";
  actorId?: number;
  actorName: string;
  actorUsername?: string;
  actorRole: TeamRole | "system";
  command?: string;
  targetModule?: string;
  resultStatus?: string;
  previousValue?: string;
  newValue?: string;
  errorCode?: string;
  viaAi?: boolean;
  summary: string;
  timestamp: number;
}

export interface BotChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  bannerUrl?: string;
  showStartButton?: boolean;
  showMainMenu?: boolean;
  movie?: MovieItem;
  seasons?: SeriesSeason[];
  episodes?: EpisodeItem[];
  recommendedMovies?: MovieItem[];
  subscriptionGate?: SponsorChannel[];
  adPreview?: AdUnit;
  showVipOffer?: boolean;
  isBroadcast?: boolean;
  timestamp: number;
}

export interface TelegramBotStatus {
  configured: boolean;
  founderEnvId: number | null;
  bot: {
    id: number;
    firstName: string;
    username: string;
  } | null;
  webhookUrl: string;
  pendingUpdateCount: number;
  pollingActive: boolean;
  trackedUsersCount: number;
  vipUsersCount: number;
  adminTelegramUserIds: number[];
  personalBotsActive: number;
  lastError: string | null;
  appUrl: string;
}

export interface PlatformStats {
  totalUsers: number;
  joinedToday: number;
  joinedWeek: number;
  joinedMonth: number;
  activeUsers: number;
  premiumUsers: number;
  totalMovies: number;
  totalSeries: number;
  totalCartoons: number;
  totalOther: number;
  totalEpisodes: number;
  totalMovieViews: number;
  personalBotsCount: number;
  activePersonalBotsCount: number;
  expiredPersonalBotsCount: number;
  totalAdImpressions: number;
  totalAdClicks: number;
  totalPaymentsCount: number;
  approvedPaymentsRevenue: number;
  pendingPaymentsCount: number;
}

export interface FounderDirectiveItem {
  id: string;
  scopeKey: string;
  directiveText: string;
  lockedValueJson?: string;
  createdAt: number;
}

export interface BotPageButton {
  label: string;
  type: "url" | "callback";
  value: string;
}

export interface BotPageItem {
  id: string;
  slug: string;
  title: string;
  buttonLabel: string;
  command?: string;
  menuPlacement: "reply_keyboard" | "inline_start" | "both" | "hidden";
  contentHtml: string;
  mediaUrl?: string;
  buttons: BotPageButton[];
  position: number;
  isActive: boolean;
  createdByRole?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BotBehaviorModule {
  id: string;
  name: string;
  description: string;
  command?: string;
  replyHtml: string;
  isActive: boolean;
  createdAt: number;
}

export interface BotBehaviorsConfig {
  movieAddFlow: "category_buttons" | "direct_upload" | "smart_auto";
  autoGroupPartsByTitle: boolean;
  startButtonText: string;
  mainMenuHeader?: string;
  skipWelcomeBanner?: boolean;
  hiddenReplyButtons?: string[];
  buttonOverrides: Record<string, string>;
  customModules: BotBehaviorModule[];
  aiDirectivesNote?: string;
}


