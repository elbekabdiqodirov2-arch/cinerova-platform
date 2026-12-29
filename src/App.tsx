import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronDown, KeyRound, Menu, MessageSquare, Shield, Terminal, X } from "lucide-react";
import {
  AiCommandCenterModal,
  type CommandCenterTab,
} from "./components/AiCommandCenterModal";
import { AiControlPanel } from "./components/AiControlPanel";
import { BotsPanel } from "./components/BotsPanel";
import { BroadcastPanel } from "./components/BroadcastPanel";
import { CatalogPanel } from "./components/CatalogPanel";
import { ChannelsPanel } from "./components/ChannelsPanel";
import { CommandsPanel } from "./components/CommandsPanel";
import { ArenaMiniApp } from "./components/ArenaMiniApp";
import { AtmosphereBackdrop } from "./components/AtmosphereBackdrop";
import { HiddenCatalogMiniApp } from "./components/HiddenCatalogMiniApp";
import { YouTubeMiniApp } from "./components/YouTubeMiniApp";
import { JanaTubeMiniApp } from "./components/JanaTubeMiniApp";
import { NetflixMiniApp } from "./components/NetflixMiniApp";
import { InstagramMiniApp } from "./components/InstagramMiniApp";
import { GoogleSearchMiniApp } from "./components/GoogleSearchMiniApp";
import { resolveDailyAtmosphere } from "./utils/atmosphere";
import { KinoSidebar } from "./components/KinoSidebar";
import { LiveBotSimulator } from "./components/LiveBotSimulator";
import { MobilePayMiniApp } from "./components/MobilePayMiniApp";
import { OverviewPanel } from "./components/OverviewPanel";
import { PaymentsPanel } from "./components/PaymentsPanel";
import { TeamPanel } from "./components/TeamPanel";
import { TelegramConnectPanel } from "./components/TelegramConnectPanel";
import { UsersRequestsPanel } from "./components/UsersRequestsPanel";
import {
  INITIAL_BOT_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_VIP_PLANS,
} from "./data/kinoSeed";
import type {
  AccessTier,
  ActivityLogEntry,
  AdType,
  AdUnit,
  AdminPermissions,
  AiActionLogItem,
  AiKillSwitchState,
  AiRolePermissionRule,
  BotAdminChannel,
  BotBlueprint,
  BotChatMessage,
  BotErrorItem,
  BotSettings,
  BroadcastCampaign,
  CatalogCategory,
  ConfigSnapshotItem,
  CustomButtonItem,
  DailyReportRecord,
  DashboardSection,
  EpisodeItem,
  FounderDirectiveItem,
  ImportChannel,
  ModerationItem,
  MovieItem,
  PaymentRecord,
  PaymentStatus,
  PlatformStats,
  PremiumSubscriptionRecord,
  SeriesSeason,
  SponsorChannel,
  TeamMember,
  TeamRole,
  UserReportItem,
  VipPlan,
} from "./types/kino";

const STORAGE_KEY = "cinerova_state_v3";
const THEME_KEY = "cinerova_theme_v1";

function sanitizeInitialText(val: string | undefined, fallback: string): string {
  if (!val) return fallback;
  return /founder|asoschi/i.test(val) ? fallback : val;
}

interface PersistedState {
  movies: MovieItem[];
  channels: SponsorChannel[];
  vipPlans: VipPlan[];
  botSettings: BotSettings;
  lookupsToday: number;
}

function loadState(): PersistedState {
  try {
    localStorage.removeItem("cinerova_state_v2");
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.movies)) {
        return {
          movies: (parsed.movies as MovieItem[]).map((m) => ({
            ...m,
            addedBy: sanitizeInitialText(m.addedBy, "Tizim"),
          })),
          channels: Array.isArray(parsed.channels) ? parsed.channels : [],
          vipPlans: Array.isArray(parsed.vipPlans)
            ? parsed.vipPlans
            : INITIAL_VIP_PLANS,
          botSettings: parsed.botSettings ?? INITIAL_BOT_SETTINGS,
          lookupsToday:
            typeof parsed.lookupsToday === "number" ? parsed.lookupsToday : 0,
        };
      }
    }
  } catch {
    // Ignore storage read error
  }
  return {
    movies: [],
    channels: [],
    vipPlans: INITIAL_VIP_PLANS,
    botSettings: INITIAL_BOT_SETTINGS,
    lookupsToday: 0,
  };
}

function loadTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Ignore
  }
  return "light";
}

const SECTION_TITLES: Record<DashboardSection, string> = {
  overview: "CINEROVA • Umumiy statistika va nazorat",
  catalog: "Kino katalogi, seriallar va ommaviy import",
  payments: "Premium tariflar va to‘lovlar boshqaruvi",
  broadcasts: "Reklama tizimi va ommaviy xabarlar",
  channels: "Majburiy obuna va import kanallari",
  bots: "Shaxsiy kino bot yaratish platformasi",
  team: "Jamoa boshqaruvi va vakolatlar",
  users: "Foydalanuvchilar va kino buyurtmalari",
  ai_center: "AI Markazi, Vakolatlar va Kunlik Hisobotlar",
  commands: "Buyruqlar jadvali — Barcha bot buyruqlari",
  telegram: "Telegram bot ulanishi va platforma sozlamalari",
};

export default function App() {
  if (typeof window !== "undefined") {
    const cleanPath = window.location.pathname.replace(/\/+$/, "");
    if (cleanPath === "/pay") {
      return <MobilePayMiniApp />;
    }
    if (cleanPath === "/maxfiy") {
      return <HiddenCatalogMiniApp />;
    }
    if (cleanPath === "/arena" || cleanPath === "/oyin" || cleanPath === "/chat") {
      return <ArenaMiniApp />;
    }
    if (cleanPath === "/youtube" || cleanPath === "/yt") {
      return <YouTubeMiniApp />;
    }
    if (cleanPath === "/janatube" || cleanPath === "/jana") {
      return <JanaTubeMiniApp />;
    }
    if (cleanPath === "/kino" || cleanPath === "/netflix" || cleanPath === "/uzmovi") {
      return <NetflixMiniApp />;
    }
    if (cleanPath === "/lenta" || cleanPath === "/reels" || cleanPath === "/instagram") {
      return <InstagramMiniApp />;
    }
    if (cleanPath === "/google" || cleanPath === "/qidiruv") {
      return <GoogleSearchMiniApp />;
    }
  }

  const [initial] = useState<PersistedState>(loadState);
  const [theme, setTheme] = useState<"light" | "dark">(loadTheme);
  const atmosphere = useMemo(() => resolveDailyAtmosphere(), []);
  const [holidayBannerDismissed, setHolidayBannerDismissed] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.season = atmosphere.season;
    if (atmosphere.holiday) {
      document.documentElement.dataset.holiday = atmosphere.holiday.id;
    } else {
      delete document.documentElement.dataset.holiday;
    }
  }, [atmosphere.season, atmosphere.holiday]);
  const [activeSection, setActiveSection] =
    useState<DashboardSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileBotOpen, setMobileBotOpen] = useState(false);

  // Authenticated operator session (token lives ONLY in React memory, never localStorage)
  const [actorSession, setActorSession] = useState<{
    token: string;
    member: TeamMember;
  } | null>(null);
  const [commandCenterOpen, setCommandCenterOpen] = useState(false);
  const [commandCenterTab, setCommandCenterTab] =
    useState<CommandCenterTab>("commands");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [secretIdInput, setSecretIdInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  const [categories, setCategories] =
    useState<CatalogCategory[]>(INITIAL_CATEGORIES);
  const [movies, setMovies] = useState<MovieItem[]>(initial.movies);
  const [seasons, setSeasons] = useState<SeriesSeason[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [channels, setChannels] = useState<SponsorChannel[]>(initial.channels);
  const [importChannels, setImportChannels] = useState<ImportChannel[]>([]);
  const [adminChannels, setAdminChannels] = useState<BotAdminChannel[]>([]);
  const [vipPlans, setVipPlans] = useState<VipPlan[]>(initial.vipPlans);
  const [premiumSubscribers, setPremiumSubscribers] = useState<
    PremiumSubscriptionRecord[]
  >([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [ads, setAds] = useState<AdUnit[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [botBlueprints, setBotBlueprints] = useState<BotBlueprint[]>([]);
  const [customButtons, setCustomButtons] = useState<CustomButtonItem[]>([]);
  const [campaigns, setCampaigns] = useState<BroadcastCampaign[]>([]);
  const [botSettings, setBotSettings] = useState<BotSettings>(
    initial.botSettings
  );
  const [lookupsToday, setLookupsToday] = useState<number>(initial.lookupsToday);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [userReports, setUserReports] = useState<UserReportItem[]>([]);
  const [botErrors, setBotErrors] = useState<BotErrorItem[]>([]);
  const [moderationQueue, setModerationQueue] = useState<ModerationItem[]>([]);
  const [aiActionLogs, setAiActionLogs] = useState<AiActionLogItem[]>([]);
  const [aiPermissions, setAiPermissions] = useState<AiRolePermissionRule[]>([]);
  const [aiKillSwitch, setAiKillSwitch] = useState<AiKillSwitchState>({
    enabled: true,
    updatedAt: Date.now(),
  });
  const [configSnapshots, setConfigSnapshots] = useState<ConfigSnapshotItem[]>([]);
  const [dailyReports, setDailyReports] = useState<DailyReportRecord[]>([]);
  const [founderDirectives, setFounderDirectives] = useState<
    FounderDirectiveItem[]
  >([]);
  const [serverStats, setServerStats] = useState<PlatformStats | null>(null);

  const [botMessages, setBotMessages] = useState<BotChatMessage[]>([
    {
      id: "welcome-init",
      sender: "bot",
      text: "🎬 CINEROVA Asosiy Menyusi. Quyidagi bölimlardan birini tanlang yoki töğridan-töğri kino kodi yuboring:",
      showMainMenu: true,
      timestamp: Date.now(),
    },
  ]);
  const [pendingCodeTest, setPendingCodeTest] = useState<{
    code: string;
    nonce: number;
  } | null>(null);
  const [prefillMovieTitle, setPrefillMovieTitle] = useState<string | null>(
    null
  );

  const hasLoadedServerState = useRef(false);
  const lastSyncedPayloadRef = useRef<string>("");

  const actorTokenRef = useRef<string | null>(null);
  actorTokenRef.current = actorSession?.token ?? null;

  const activeActor = useMemo(() => {
    if (actorSession) {
      return {
        telegramUserId: actorSession.member.telegramUserId,
        name: actorSession.member.name,
        role: actorSession.member.role,
      };
    }
    const fallbackOwner =
      teamMembers.find((m) => m.role === "owner") || teamMembers[0];
    return {
      telegramUserId: fallbackOwner?.telegramUserId ?? 0,
      name: fallbackOwner?.name ?? "Platforma Egasi",
      role: (fallbackOwner?.role === "founder"
        ? "owner"
        : fallbackOwner?.role ?? "owner") as TeamRole,
    };
  }, [actorSession, teamMembers]);

  const fetchServerState = useCallback(async (tokenOverride?: string | null) => {
    try {
      const effectiveToken =
        tokenOverride !== undefined ? tokenOverride : actorTokenRef.current;
      const r = await fetch("/api/kino/state", {
        headers: effectiveToken ? { "X-Actor-Token": effectiveToken } : undefined,
      });
      if (!r.ok) return;
      const data = await r.json();
      if (!data || !Array.isArray(data.movies)) return;
      const hydratedSnapshot: PersistedState = {
        movies: data.movies,
        channels: Array.isArray(data.channels) ? data.channels : [],
        vipPlans: Array.isArray(data.vipPlans) ? data.vipPlans : INITIAL_VIP_PLANS,
        botSettings: data.botSettings ?? INITIAL_BOT_SETTINGS,
        lookupsToday: typeof data.lookupsToday === "number" ? data.lookupsToday : 0,
      };
      lastSyncedPayloadRef.current = JSON.stringify(hydratedSnapshot);
      hasLoadedServerState.current = true;
      if (Array.isArray(data.categories)) setCategories(data.categories);
      setMovies(data.movies);
      if (Array.isArray(data.seasons)) setSeasons(data.seasons);
      if (Array.isArray(data.episodes)) setEpisodes(data.episodes);
      if (Array.isArray(data.channels)) setChannels(data.channels);
      if (Array.isArray(data.importChannels))
        setImportChannels(data.importChannels);
      if (Array.isArray(data.vipPlans)) setVipPlans(data.vipPlans);
      if (Array.isArray(data.premiumSubscribers))
        setPremiumSubscribers(data.premiumSubscribers);
      if (Array.isArray(data.payments)) setPayments(data.payments);
      if (Array.isArray(data.ads)) setAds(data.ads);
      if (Array.isArray(data.teamMembers)) setTeamMembers(data.teamMembers);
      if (Array.isArray(data.botBlueprints))
        setBotBlueprints(data.botBlueprints);
      if (Array.isArray(data.customButtons))
        setCustomButtons(data.customButtons);
      if (Array.isArray(data.campaigns)) setCampaigns(data.campaigns);
      if (data.botSettings) setBotSettings(data.botSettings);
      if (typeof data.lookupsToday === "number")
        setLookupsToday(data.lookupsToday);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
      if (Array.isArray(data.userReports)) setUserReports(data.userReports);
      if (Array.isArray(data.botErrors)) setBotErrors(data.botErrors);
      if (Array.isArray(data.moderationQueue)) setModerationQueue(data.moderationQueue);
      if (Array.isArray(data.aiActionLogs)) setAiActionLogs(data.aiActionLogs);
      if (Array.isArray(data.aiPermissions)) setAiPermissions(data.aiPermissions);
      if (data.aiKillSwitch) setAiKillSwitch(data.aiKillSwitch);
      if (Array.isArray(data.configSnapshots)) setConfigSnapshots(data.configSnapshots);
      if (Array.isArray(data.dailyReports)) setDailyReports(data.dailyReports);
      setFounderDirectives(
        Array.isArray(data.founderDirectives) ? data.founderDirectives : []
      );
      if (data.platformStats) setServerStats(data.platformStats);
      void fetch("/api/kino/admin-channels")
        .then((res) => (res.ok ? res.json() : null))
        .then((chData) => {
          if (chData && Array.isArray(chData.adminChannels)) {
            setAdminChannels(chData.adminChannels);
          }
        })
        .catch(() => undefined);
    } catch {
      // Do not overwrite server state if initial fetch failed
    }
  }, []);

  useEffect(() => {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // Ignore outside Telegram Mini App container
    }
    void fetchServerState();
  }, [fetchServerState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandCenterOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    if (!hasLoadedServerState.current) return;
    const payload: PersistedState = {
      movies,
      channels,
      vipPlans,
      botSettings,
      lookupsToday,
    };
    const serialized = JSON.stringify(payload);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Ignore quota error
    }
    if (serialized === lastSyncedPayloadRef.current) return;
    lastSyncedPayloadRef.current = serialized;
    const timer = setTimeout(() => {
      const token = actorTokenRef.current;
      void fetch("/api/kino/state", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "X-Actor-Token": token } : {}),
        },
        body: serialized,
      })
        .then(async (r) => {
          if (!r.ok) {
            const errData = await r.json().catch(() => ({}));
            if (errData?.error) {
              setGlobalNotice(String(errData.error));
            }
            void fetchServerState();
          }
        })
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [movies, channels, vipPlans, botSettings, lookupsToday, fetchServerState]);

  const handleVerifyActorId = async (uid: number) => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const resp = await fetch("/api/kino/auth/verify-actor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramUserId: uid }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.actorToken) {
        setAuthError(data.error || "ID tasdiqlanmadi.");
        return;
      }
      setActorSession({ token: data.actorToken, member: data.member });
      setSecretIdInput("");
      setProfileMenuOpen(false);
      await fetchServerState(data.actorToken);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSecretLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const uid = Number(secretIdInput.trim());
    if (!Number.isInteger(uid) || uid <= 0) {
      setAuthError("Raqamli Telegram ID kiriting.");
      return;
    }
    void handleVerifyActorId(uid);
  };

  const handleLogoutActor = () => {
    setActorSession(null);
    setFounderDirectives([]);
    setProfileMenuOpen(false);
    void fetchServerState(null);
  };

  const computedPlatformStats = useMemo<PlatformStats>(() => {
    if (serverStats) return serverStats;
    const now = Date.now();
    return {
      totalUsers: 0,
      joinedToday: 0,
      joinedWeek: 0,
      joinedMonth: 0,
      activeUsers: 0,
      premiumUsers: vipPlans.reduce((s, p) => s + p.activeSubscribers, 0),
      totalMovies: movies.filter((m) => m.categoryId === "kino").length,
      totalSeries: movies.filter((m) => m.categoryId === "serial").length,
      totalCartoons: movies.filter((m) => m.categoryId === "multfilm").length,
      totalOther: movies.filter((m) => m.categoryId === "boshqa").length,
      totalEpisodes: episodes.length,
      totalMovieViews: movies.reduce((s, m) => s + m.views, 0),
      personalBotsCount: botBlueprints.length,
      activePersonalBotsCount: botBlueprints.filter(
        (b) => b.isActive && b.expiresAt > now
      ).length,
      expiredPersonalBotsCount: botBlueprints.filter((b) => b.expiresAt <= now)
        .length,
      totalAdImpressions: ads.reduce((s, a) => s + a.impressions, 0),
      totalAdClicks: ads.reduce((s, a) => s + a.clicks, 0),
      totalPaymentsCount: payments.length,
      approvedPaymentsRevenue: payments
        .filter((p) => p.status === "approved")
        .reduce((s, p) => s + p.amountUzs, 0),
      pendingPaymentsCount: payments.filter((p) => p.status === "pending")
        .length,
    };
  }, [serverStats, vipPlans, movies, episodes, botBlueprints, ads, payments]);

  const handleTestMovieInBot = (code: string) => {
    setPendingCodeTest({ code, nonce: Date.now() });
    setMobileBotOpen(true);
  };

  const handleAddMovie = (movie: Omit<MovieItem, "id" | "views">) => {
    const newMovie: MovieItem = {
      ...movie,
      id: `m-${Date.now()}`,
      views: 0,
      searchesCount: 0,
      createdAt: Date.now(),
    };
    setMovies((prev) => [newMovie, ...prev]);
  };

  const handleUpdateMovie = (id: string, patch: Partial<MovieItem>) => {
    setMovies((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };

  const handleDeleteMovie = (id: string) => {
    const token = actorTokenRef.current;
    void fetch(`/api/kino/movies/${id}`, {
      method: "DELETE",
      headers: token ? { "X-Actor-Token": token } : undefined,
    })
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (!r.ok) {
          setGlobalNotice(
            data?.error || "Ushbu filmni o‘chirish uchun ruxsat yetarli emas."
          );
          void fetchServerState();
          return;
        }
        setMovies((prev) => prev.filter((m) => m.id !== id));
        setSeasons((prev) => prev.filter((s) => s.seriesId !== id));
        setEpisodes((prev) => prev.filter((ep) => ep.movieId !== id));
        if (data && Array.isArray(data.activityLogs)) {
          setActivityLogs(data.activityLogs);
        }
      })
      .catch(() => undefined);
  };

  const handleAddSeason = async (input: {
    seriesId: string;
    seasonNumber: number;
    title?: string;
  }) => {
    const resp = await fetch("/api/kino/seasons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Fasl qo‘shishda xatolik.");
    }
    if (Array.isArray(data.seasons)) setSeasons(data.seasons);
    if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
  };

  const handleDeleteSeason = async (seasonId: string) => {
    const resp = await fetch(`/api/kino/seasons/${seasonId}`, {
      method: "DELETE",
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.seasons)) setSeasons(data.seasons);
      if (Array.isArray(data.episodes)) setEpisodes(data.episodes);
    }
  };

  const handleAddEpisode = async (input: {
    movieId: string;
    season: number;
    episodeNumber: number;
    title: string;
    code?: string;
    videoFileId?: string;
    videoUrl?: string;
    durationMin: number;
    accessTier?: AccessTier;
    isPublished?: boolean;
  }) => {
    const resp = await fetch("/api/kino/episodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Qism qo‘shishda xatolik.");
    }
    if (Array.isArray(data.seasons)) setSeasons(data.seasons);
    if (Array.isArray(data.episodes)) setEpisodes(data.episodes);
  };

  const handleDeleteEpisode = async (episodeId: string) => {
    const resp = await fetch(`/api/kino/episodes/${episodeId}`, {
      method: "DELETE",
    });
    const data = await resp.json();
    if (resp.ok && Array.isArray(data.episodes)) {
      setEpisodes(data.episodes);
    }
  };

  const handleAddCategory = async (input: {
    name: string;
    description?: string;
  }) => {
    const resp = await fetch("/api/kino/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Kategoriya qo‘shishda xatolik.");
    }
    if (Array.isArray(data.categories)) setCategories(data.categories);
    if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
  };

  const handleBulkImport = async (payload: {
    categoryId: string;
    channelId?: string;
    items: Array<{
      title: string;
      genre?: string;
      year?: number;
      videoUrl?: string;
      telegramFileId?: string;
      accessTier?: "free" | "vip";
      isPremiere?: boolean;
    }>;
  }) => {
    const resp = await fetch("/api/kino/bulk-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Ommaviy import qilishda xatolik.");
    }
    if (Array.isArray(data.movies)) setMovies(data.movies);
    if (Array.isArray(data.importChannels))
      setImportChannels(data.importChannels);
    if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    return Number(data.importedCount ?? 0);
  };

  const handleAddChannel = (
    channel: Omit<SponsorChannel, "id" | "subscribersGained">
  ) => {
    const next: SponsorChannel = {
      ...channel,
      id: `ch-${Date.now()}`,
      subscribersGained: 0,
    };
    setChannels((prev) => [next, ...prev]);
  };

  const handleToggleChannel = (id: string) => {
    setChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isActive: !c.isActive } : c))
    );
  };

  const handleDeleteChannel = (id: string) => {
    setChannels((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddImportChannel = async (input: {
    name: string;
    username: string;
    chatId?: string;
    defaultCategoryId: string;
  }) => {
    const resp = await fetch("/api/kino/import-channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (resp.ok && Array.isArray(data.importChannels)) {
      setImportChannels(data.importChannels);
    }
  };

  const handleDeleteImportChannel = async (id: string) => {
    const resp = await fetch(`/api/kino/import-channels/${id}`, {
      method: "DELETE",
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.importChannels)) setImportChannels(data.importChannels);
      if (Array.isArray(data.adminChannels)) setAdminChannels(data.adminChannels);
    }
  };

  const handleApproveImportChannel = async (
    id: string,
    status: "approved" | "rejected"
  ) => {
    const resp = await fetch(
      `/api/kino/import-channels/${encodeURIComponent(id)}/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.importChannels)) setImportChannels(data.importChannels);
      if (Array.isArray(data.adminChannels)) setAdminChannels(data.adminChannels);
    }
  };

  const handleUpdatePlanPrice = (id: string, newPrice: number) => {
    setVipPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, priceUzs: newPrice } : p))
    );
  };

  const handleUpdatePaymentStatus = async (
    paymentId: string,
    status: PaymentStatus
  ) => {
    const token = actorTokenRef.current;
    const resp = await fetch(`/api/kino/payments/${paymentId}/status`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Actor-Token": token } : {}),
      },
      body: JSON.stringify({
        status,
        reviewedBy: activeActor.role === "founder" ? "Tizim" : activeActor.name,
      }),
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.payments)) setPayments(data.payments);
      if (Array.isArray(data.vipPlans)) setVipPlans(data.vipPlans);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
      void fetchServerState();
    }
  };

  const handleGrantFreePremium = async (
    userId: number,
    planId: string,
    grant: boolean,
    extend?: boolean
  ) => {
    const token = actorTokenRef.current;
    const resp = await fetch("/api/telegram/vip-grant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Actor-Token": token } : {}),
      },
      body: JSON.stringify({ telegramUserId: userId, planId, grant, extend }),
    });
    if (resp.ok) {
      void fetchServerState();
    }
  };

  const handleSaveAd = async (ad: {
    id?: string;
    title: string;
    adType: AdType;
    text: string;
    imageUrl?: string;
    linkUrl?: string;
    buttonText?: string;
    targetChannel?: string;
    isActive: boolean;
    startsAt?: number;
    durationDays?: number;
  }) => {
    const token = actorTokenRef.current;
    const resp = await fetch("/api/kino/ads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Actor-Token": token } : {}),
      },
      body: JSON.stringify(ad),
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.ads)) setAds(data.ads);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    } else if (data?.error) {
      setGlobalNotice(String(data.error));
    }
  };

  const handleTrackAdClick = async (adId: string) => {
    const resp = await fetch(`/api/kino/ads/${adId}/click`, {
      method: "POST",
    });
    const data = await resp.json();
    if (resp.ok && Array.isArray(data.ads)) {
      setAds(data.ads);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    const token = actorTokenRef.current;
    const resp = await fetch(`/api/kino/ads/${adId}`, {
      method: "DELETE",
      headers: token ? { "X-Actor-Token": token } : undefined,
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.ads)) setAds(data.ads);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    } else if (data?.error) {
      setGlobalNotice(String(data.error));
    }
  };

  const handleSendCampaign = (
    campaign: Omit<BroadcastCampaign, "id" | "createdAt" | "sentCount">
  ) => {
    const estimatedReach =
      campaign.audience === "vip"
        ? vipPlans.reduce((sum, p) => sum + p.activeSubscribers, 0)
        : campaign.audience === "free"
          ? 24250
          : 25690;

    const newCamp: BroadcastCampaign = {
      ...campaign,
      id: `camp-${Date.now()}`,
      status: "sent",
      sentCount: estimatedReach,
      createdAt: Date.now(),
    };
    setCampaigns((prev) => [newCamp, ...prev]);

    const linkedMovie = campaign.movieCode
      ? movies.find((m) => m.code === campaign.movieCode)
      : undefined;

    setBotMessages((prev) => [
      ...prev,
      {
        id: `b-camp-${Date.now()}`,
        sender: "bot",
        text: `${campaign.title}\n\n${campaign.message}`,
        recommendedMovies: linkedMovie ? [linkedMovie] : undefined,
        isBroadcast: true,
        timestamp: Date.now(),
      },
    ]);

    void fetch("/api/telegram/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: campaign.title,
        message: campaign.message,
        messageType: campaign.messageType,
        mediaUrl: campaign.mediaUrl,
        buttonText: campaign.buttonText,
        buttonUrl: campaign.buttonUrl,
        movieCode: campaign.movieCode,
        audience: campaign.audience,
        scope: campaign.scope || "main_bot",
        targetChannelId: campaign.targetChannelId,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.campaigns)) {
          setCampaigns(data.campaigns);
        }
      })
      .catch(() => undefined);
  };

  const handleCreateBot = async (input: {
    ownerUserId: number;
    ownerName: string;
    botName: string;
    botUsername: string;
    botToken?: string;
    supportUsername?: string;
    paymentCardInfo?: string;
  }) => {
    const resp = await fetch("/api/kino/personal-bots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Shaxsiy bot yaratishda xatolik.");
    }
    if (Array.isArray(data.botBlueprints)) setBotBlueprints(data.botBlueprints);
    if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
  };

  const handleToggleBot = async (botId: string, isActive: boolean) => {
    const resp = await fetch(`/api/kino/personal-bots/${botId}/toggle`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive, isStaff: true }),
    });
    const data = await resp.json();
    if (resp.ok && Array.isArray(data.botBlueprints)) {
      setBotBlueprints(data.botBlueprints);
    }
  };

  const handleExtendBot = async (botId: string) => {
    const resp = await fetch(`/api/kino/personal-bots/${botId}/extend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days: 90 }),
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.botBlueprints))
        setBotBlueprints(data.botBlueprints);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    }
  };

  const handleDeleteBot = async (botId: string) => {
    const resp = await fetch(`/api/kino/personal-bots/${botId}?isStaff=true`, {
      method: "DELETE",
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.botBlueprints))
        setBotBlueprints(data.botBlueprints);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    }
  };

  const handleSaveCustomButton = async (input: {
    id?: string;
    botId?: string;
    label: string;
    actionType: "url" | "message";
    actionValue: string;
    position?: number;
    isActive?: boolean;
  }) => {
    const resp = await fetch("/api/kino/custom-buttons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Tugmani saqlashda xatolik.");
    }
    if (Array.isArray(data.customButtons)) setCustomButtons(data.customButtons);
  };

  const handleDeleteCustomButton = async (id: string) => {
    const resp = await fetch(`/api/kino/custom-buttons/${id}`, {
      method: "DELETE",
    });
    const data = await resp.json();
    if (resp.ok && Array.isArray(data.customButtons)) {
      setCustomButtons(data.customButtons);
    }
  };

  const handleAddMember = async (input: {
    name: string;
    telegramUserId: number;
    username?: string;
    role: TeamRole;
    permissions: AdminPermissions;
  }) => {
    const token = actorTokenRef.current;
    const resp = await fetch("/api/kino/team", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Actor-Token": token } : {}),
      },
      body: JSON.stringify(input),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Xodim qo‘shishda xatolik.");
    }
    if (Array.isArray(data.teamMembers)) setTeamMembers(data.teamMembers);
    if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
  };

  const handleUpdatePermissions = async (
    memberId: string,
    permissions: AdminPermissions
  ) => {
    const token = actorTokenRef.current;
    const resp = await fetch(`/api/kino/team/${memberId}/permissions`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "X-Actor-Token": token } : {}),
      },
      body: JSON.stringify({ permissions }),
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.teamMembers)) setTeamMembers(data.teamMembers);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    } else if (data?.error) {
      setGlobalNotice(String(data.error));
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    const token = actorTokenRef.current;
    const resp = await fetch(`/api/kino/team/${memberId}`, {
      method: "DELETE",
      headers: token ? { "X-Actor-Token": token } : undefined,
    });
    const data = await resp.json();
    if (resp.ok) {
      if (Array.isArray(data.teamMembers)) setTeamMembers(data.teamMembers);
      if (Array.isArray(data.activityLogs)) setActivityLogs(data.activityLogs);
    } else if (data?.error) {
      setGlobalNotice(String(data.error));
    }
  };

  const activeChannelCount = channels.filter((c) => c.isActive).length;
  const pendingPaymentsCount = payments.filter(
    (p) => p.status === "pending"
  ).length;
  const aiAlertsCount =
    moderationQueue.filter((m) => m.status === "pending").length +
    botErrors.filter((e) => e.status !== "resolved").length +
    userReports.filter((r) => r.status === "open").length;

  const resetSimulatorChat = () =>
    setBotMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: "bot",
        text: "🎬 CINEROVA Asosiy Menyusi. Quyidagi bölimlardan birini tanlang yoki töğridan-töğri kino kodi yuboring:",
        showMainMenu: true,
        timestamp: Date.now(),
      },
    ]);

  return (
    <div className="relative h-screen w-full flex overflow-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {theme === "dark" && (
        <AtmosphereBackdrop atmosphere={atmosphere} intensity="subtle" />
      )}
      <KinoSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        movieCount={movies.length}
        activeChannelCount={activeChannelCount}
        pendingPaymentsCount={pendingPaymentsCount}
        personalBotsCount={botBlueprints.length}
        teamCount={teamMembers.length}
        aiAlertsCount={aiAlertsCount}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === "dark" ? "light" : "dark"))
        }
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="relative z-10 flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]/88 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 relative z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyuni ochish"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCommandCenterTab("commands");
                setCommandCenterOpen(true);
              }}
              className="inline-flex h-9 items-center gap-2 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white whitespace-nowrap"
            >
              <Terminal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">AI Command Center</span>
              <span className="sm:hidden">AI</span>
              <kbd className="hidden md:inline-block rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono">
                Ctrl+K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className="inline-flex h-9 items-center gap-2 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-[#1D4ED8] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <Shield className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" />
                <span className="max-w-[120px] truncate">{activeActor.name}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-xl p-3 space-y-3 z-40">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      Boshqaruv profilini tanlash
                    </p>
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {teamMembers.map((m) => {
                        const isSelected =
                          m.telegramUserId === activeActor.telegramUserId;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={authBusy}
                            onClick={() => void handleVerifyActorId(m.telegramUserId)}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                              isSelected
                                ? "bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-blue-400 font-semibold"
                                : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <span className="truncate">{m.name}</span>
                            <span className="font-mono text-[10px] uppercase text-slate-500">
                              {m.role}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <form
                    onSubmit={handleSecretLoginSubmit}
                    className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      <KeyRound className="h-3 w-3" />
                      <span>Maxsus ID orqali kirish</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="password"
                        inputMode="numeric"
                        value={secretIdInput}
                        onChange={(e) => setSecretIdInput(e.target.value)}
                        placeholder="Telegram ID..."
                        className="h-8 flex-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-mono"
                      />
                      <button
                        type="submit"
                        disabled={authBusy || !secretIdInput.trim()}
                        className="h-8 px-2.5 rounded-md bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        Kirish
                      </button>
                    </div>
                    {authError && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        {authError}
                      </p>
                    )}
                    {actorSession && (
                      <button
                        type="button"
                        onClick={handleLogoutActor}
                        className="w-full text-left text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 pt-1"
                      >
                        Standart rejimga qaytish
                      </button>
                    )}
                  </form>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileBotOpen(true)}
              className="xl:hidden inline-flex h-9 items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Bot</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1040px] p-4 sm:p-6 lg:p-8">
            {atmosphere.holiday && !holidayBannerDismissed && (
              <div className="mb-5 rounded-xl border border-slate-200 dark:border-white/15 bg-white/90 dark:bg-[#0F172A]/78 backdrop-blur-sm px-4 py-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-start justify-between gap-3">
                <p className="leading-relaxed">
                  <span className="mr-1.5">{atmosphere.holiday.emoji}</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {atmosphere.holiday.nameUz}
                  </span>
                  <span className="mx-2 text-slate-400">·</span>
                  <span>{atmosphere.holiday.greetingUz}</span>
                </p>
                <button
                  type="button"
                  aria-label="Tabrikni yopiş"
                  onClick={() => setHolidayBannerDismissed(true)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {globalNotice && (
              <div className="mb-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                <span>{globalNotice}</span>
                <button
                  type="button"
                  onClick={() => setGlobalNotice(null)}
                  className="text-amber-700 dark:text-amber-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {activeSection === "overview" && (
              <OverviewPanel
                movies={movies}
                channels={channels}
                vipPlans={vipPlans}
                campaigns={campaigns}
                payments={payments}
                ads={ads}
                botBlueprints={botBlueprints}
                activityLogs={activityLogs}
                platformStats={computedPlatformStats}
                totalLookupsToday={lookupsToday}
                onTestMovieInBot={handleTestMovieInBot}
                onNavigateCatalog={() => setActiveSection("catalog")}
                onNavigateChannels={() => setActiveSection("channels")}
              />
            )}

            {activeSection === "catalog" && (
              <CatalogPanel
                movies={movies}
                categories={categories}
                seasons={seasons}
                episodes={episodes}
                importChannels={importChannels}
                prefillTitle={prefillMovieTitle}
                onClearPrefill={() => setPrefillMovieTitle(null)}
                onAddMovie={handleAddMovie}
                onUpdateMovie={handleUpdateMovie}
                onDeleteMovie={handleDeleteMovie}
                onAddSeason={handleAddSeason}
                onDeleteSeason={handleDeleteSeason}
                onAddEpisode={handleAddEpisode}
                onDeleteEpisode={handleDeleteEpisode}
                onBulkImport={handleBulkImport}
                onAddCategory={handleAddCategory}
                onRefreshState={fetchServerState}
                onTestInBot={handleTestMovieInBot}
              />
            )}

            {activeSection === "payments" && (
              <PaymentsPanel
                plans={vipPlans}
                payments={payments}
                premiumSubscribers={premiumSubscribers}
                onUpdatePlanPrice={handleUpdatePlanPrice}
                onUpdatePaymentStatus={handleUpdatePaymentStatus}
                onGrantFreePremium={handleGrantFreePremium}
              />
            )}

            {activeSection === "broadcasts" && (
              <BroadcastPanel
                movies={movies}
                campaigns={campaigns}
                ads={ads}
                adminChannels={adminChannels}
                botName={botSettings.botName}
                onSendCampaign={handleSendCampaign}
                onSaveAd={handleSaveAd}
                onTrackAdClick={handleTrackAdClick}
                onDeleteAd={handleDeleteAd}
              />
            )}

            {activeSection === "channels" && (
              <ChannelsPanel
                channels={channels}
                importChannels={importChannels}
                adminChannels={adminChannels}
                categories={categories}
                requireSubscription={botSettings.requireSubscription}
                onToggleGlobalGate={() =>
                  setBotSettings((prev) => ({
                    ...prev,
                    requireSubscription: !prev.requireSubscription,
                  }))
                }
                onAddChannel={handleAddChannel}
                onToggleChannel={handleToggleChannel}
                onDeleteChannel={handleDeleteChannel}
                onAddImportChannel={handleAddImportChannel}
                onDeleteImportChannel={handleDeleteImportChannel}
                onApproveImportChannel={handleApproveImportChannel}
              />
            )}

            {activeSection === "bots" && (
              <BotsPanel
                bots={botBlueprints}
                customButtons={customButtons}
                onCreateBot={handleCreateBot}
                onToggleBot={handleToggleBot}
                onExtendBot={handleExtendBot}
                onDeleteBot={handleDeleteBot}
                onSaveCustomButton={handleSaveCustomButton}
                onDeleteCustomButton={handleDeleteCustomButton}
              />
            )}

            {activeSection === "team" && (
              <TeamPanel
                members={teamMembers}
                viewerRole={activeActor.role}
                onAddMember={handleAddMember}
                onUpdatePermissions={handleUpdatePermissions}
                onRemoveMember={handleRemoveMember}
                onOpenCommandCenter={(tab) => {
                  setCommandCenterTab(tab);
                  setCommandCenterOpen(true);
                }}
              />
            )}

            {activeSection === "users" && (
              <UsersRequestsPanel
                onCreateMovieFromRequest={(suggestedTitle) => {
                  setPrefillMovieTitle(suggestedTitle);
                  setActiveSection("catalog");
                }}
              />
            )}

            {activeSection === "ai_center" && (
              <AiControlPanel
                teamMembers={teamMembers}
                viewerRole={activeActor.role}
                actorToken={actorSession?.token ?? null}
                activeActor={activeActor}
                aiKillSwitch={aiKillSwitch}
                aiPermissions={aiPermissions}
                aiActionLogs={aiActionLogs}
                moderationQueue={moderationQueue}
                configSnapshots={configSnapshots}
                dailyReports={dailyReports}
                botErrors={botErrors}
                userReports={userReports}
                onRefreshState={fetchServerState}
                onTestInBot={handleTestMovieInBot}
                onOpenCommandCenter={() => {
                  setCommandCenterTab("commands");
                  setCommandCenterOpen(true);
                }}
              />
            )}

            {activeSection === "commands" && <CommandsPanel />}

            {activeSection === "telegram" && (
              <TelegramConnectPanel
                botSettings={botSettings}
                onUpdateBotSettings={(patch) =>
                  setBotSettings((prev) => ({ ...prev, ...patch }))
                }
              />
            )}
          </div>
        </main>
      </div>

      <aside className="hidden xl:block w-[380px] shrink-0 h-full">
        <LiveBotSimulator
          movies={movies}
          seasons={seasons}
          episodes={episodes}
          channels={channels}
          vipPlans={vipPlans}
          ads={ads}
          botSettings={botSettings}
          messages={botMessages}
          pendingCodeTest={pendingCodeTest}
          onAppendMessages={(msgs) =>
            setBotMessages((prev) => [...prev, ...msgs])
          }
          onResetChat={resetSimulatorChat}
          onIncrementMovieView={(movieId) =>
            setMovies((prev) =>
              prev.map((m) =>
                m.id === movieId ? { ...m, views: m.views + 1 } : m
              )
            )
          }
          onIncrementLookup={() => setLookupsToday((prev) => prev + 1)}
          onTrackAdClick={(adId) => void handleTrackAdClick(adId)}
        />
      </aside>

      {mobileBotOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileBotOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-full max-w-[400px] h-full">
            <LiveBotSimulator
              movies={movies}
              seasons={seasons}
              episodes={episodes}
              channels={channels}
              vipPlans={vipPlans}
              ads={ads}
              botSettings={botSettings}
              messages={botMessages}
              pendingCodeTest={pendingCodeTest}
              onAppendMessages={(msgs) =>
                setBotMessages((prev) => [...prev, ...msgs])
              }
              onResetChat={resetSimulatorChat}
              onIncrementMovieView={(movieId) =>
                setMovies((prev) =>
                  prev.map((m) =>
                    m.id === movieId ? { ...m, views: m.views + 1 } : m
                  )
                )
              }
              onIncrementLookup={() => setLookupsToday((prev) => prev + 1)}
              onTrackAdClick={(adId) => void handleTrackAdClick(adId)}
              onCloseMobile={() => setMobileBotOpen(false)}
            />
          </aside>
        </div>
      )}
      <AiCommandCenterModal
        isOpen={commandCenterOpen}
        initialTab={commandCenterTab}
        onClose={() => setCommandCenterOpen(false)}
        actorToken={actorSession?.token ?? null}
        activeActor={activeActor}
        teamMembers={teamMembers}
        aiKillSwitch={aiKillSwitch}
        founderDirectives={founderDirectives}
        onRefreshState={fetchServerState}
        onTestInBot={handleTestMovieInBot}
        onActorSessionInvalidated={handleLogoutActor}
      />
    </div>
  );
}
