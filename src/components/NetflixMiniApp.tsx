import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ChevronRight,
  ExternalLink,
  Film,
  Loader2,
  Play,
  Plus,
  Search,
  Send,
  Tv,
  X,
} from "lucide-react";

interface PublicCinemaItem {
  id: string;
  code: string;
  title: string;
  originalTitle?: string;
  year: number;
  genre: string;
  categoryId: string;
  quality: string;
  language: string;
  description: string;
  rating: number;
  accessTier: "free" | "vip";
  views: number;
  hasPoster: boolean;
  posterUrl: string;
  episodeCount: number;
  seasonCount: number;
}

interface CinemaEpisode {
  id: string;
  code: string;
  season: number;
  episodeNumber: number;
  title: string;
  duration?: string;
}

interface UzmoviItem {
  id: string;
  title: string;
  year: number;
  category: "kino" | "seriall" | "multfilm" | "other";
  url: string;
  posterUrl: string;
  inBot: boolean;
  botMovieCode?: string;
  botMovieId?: string;
}

interface UzmoviStreamSource {
  label: string;
  url: string;
  proxyUrl: string;
  kind: "mp4" | "hls";
}

interface UzmoviEmbedSource {
  label: string;
  url: string;
}

interface UzmoviDetail {
  id: string;
  title: string;
  year: number;
  description: string;
  posterUrl: string;
  sourceUrl: string;
  streams: UzmoviStreamSource[];
  embeds: UzmoviEmbedSource[];
  inBot: boolean;
  botMovieCode?: string;
  botMovieId?: string;
}

type TabId = "all" | "kino" | "seriall" | "multfilm" | "bot";

const UZMOVI_BASE_URL = "https://uzmovi.me/";

function resolveTelegramUser(): { id: number; name: string } {
  if (typeof window === "undefined") return { id: 0, name: "Foydalanuvçi" };
  const tg = (window as unknown as {
    Telegram?: {
      WebApp?: {
        initDataUnsafe?: { user?: { id?: number; first_name?: string; last_name?: string } };
      };
    };
  }).Telegram?.WebApp;
  const u = tg?.initDataUnsafe?.user;
  if (u?.id) {
    return {
      id: u.id,
      name: [u.first_name, u.last_name].filter(Boolean).join(" ") || "Foydalanuvçi",
    };
  }
  const qs = new URLSearchParams(window.location.search);
  const uidParam = Number(qs.get("uid") || 0);
  return { id: Number.isFinite(uidParam) ? uidParam : 0, name: "Foydalanuvçi" };
}

const POSTER_TONES = [
  "from-rose-950 via-neutral-900 to-black",
  "from-indigo-950 via-neutral-900 to-black",
  "from-emerald-950 via-neutral-900 to-black",
  "from-amber-950 via-neutral-900 to-black",
  "from-sky-950 via-neutral-900 to-black",
  "from-purple-950 via-neutral-900 to-black",
] as const;

function toneForTitle(title: string): string {
  let sum = 0;
  for (let i = 0; i < title.length; i++) sum += title.charCodeAt(i);
  return POSTER_TONES[sum % POSTER_TONES.length];
}

function PosterCardImage({
  src,
  alt,
  title,
  subtitle,
  genre,
  className = "w-full h-full object-cover",
}: {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  genre?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${toneForTitle(title)} flex flex-col justify-between p-3.5 text-left select-none`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-white/60 uppercase tracking-wider">
          <span className="truncate">{genre || "Kino"}</span>
          {subtitle ? <span className="tabular-nums shrink-0">{subtitle}</span> : null}
        </div>
        <p className="font-display text-sm sm:text-base font-bold text-white line-clamp-3 leading-snug">
          {title}
        </p>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

function categoryLabelUz(cat: UzmoviItem["category"]): string {
  if (cat === "seriall") return "Serial";
  if (cat === "multfilm") return "Multfilm";
  if (cat === "kino") return "Kino";
  return "Film";
}

export function NetflixMiniApp() {
  const tgUser = useMemo(() => resolveTelegramUser(), []);
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [queryInput, setQueryInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  // Live Uzmovi.me catalog
  const [uzItems, setUzItems] = useState<UzmoviItem[]>([]);
  const [uzLoading, setUzLoading] = useState(true);
  const [uzPage, setUzPage] = useState(1);
  const [uzLoadingMore, setUzLoadingMore] = useState(false);
  const [uzError, setUzError] = useState<string | null>(null);

  // Bot catalog
  const [botItems, setBotItems] = useState<PublicCinemaItem[]>([]);
  const [botLoading, setBotLoading] = useState(false);

  // Live Uzmovi detail / in-app player modal
  const [selectedUzItem, setSelectedUzItem] = useState<UzmoviItem | null>(null);
  const [uzDetail, setUzDetail] = useState<UzmoviDetail | null>(null);
  const [uzDetailLoading, setUzDetailLoading] = useState(false);
  const [activeStreamIdx, setActiveStreamIdx] = useState(0);
  const [activeEmbedIdx, setActiveEmbedIdx] = useState(0);
  const [streamError, setStreamError] = useState<string | null>(null);

  // Bot movie modal
  const [selectedBotMovie, setSelectedBotMovie] = useState<PublicCinemaItem | null>(null);
  const [episodes, setEpisodes] = useState<CinemaEpisode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const [manualUserId, setManualUserId] = useState<string>(tgUser.id ? String(tgUser.id) : "");
  const [sendingCode, setSendingCode] = useState<string | null>(null);
  const [requestBusy, setRequestBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const wa = (window as unknown as {
      Telegram?: {
        WebApp?: { ready?: () => void; expand?: () => void; setHeaderColor?: (c: string) => void };
      };
    }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    wa?.setHeaderColor?.("#0A0A0C");
  }, []);

  const fetchUzmovi = useCallback(async (tab: TabId, q: string, page: number, append: boolean) => {
    if (tab === "bot") return;
    if (append) setUzLoadingMore(true);
    else setUzLoading(true);
    setUzError(null);
    try {
      const qs = new URLSearchParams();
      qs.set("category", tab);
      qs.set("page", String(page));
      if (q) qs.set("q", q);
      const res = await fetch(`/api/uzmovi/catalog?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.items)) {
        setUzError("Uzmovi katalogini yuklab bölmadi. Qayta urinib köring.");
        if (!append) setUzItems([]);
        return;
      }
      if (append) {
        setUzItems((prev) => {
          const seen = new Set(prev.map((x) => x.url));
          return [...prev, ...data.items.filter((x: UzmoviItem) => !seen.has(x.url))];
        });
      } else {
        setUzItems(data.items);
      }
    } catch {
      setUzError("Tarmoq xatoligi — qayta urinib köring.");
      if (!append) setUzItems([]);
    } finally {
      setUzLoading(false);
      setUzLoadingMore(false);
    }
  }, []);

  const fetchBotCatalog = useCallback(async (q: string) => {
    setBotLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set("q", q);
      const res = await fetch(`/api/cinema/catalog?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setBotItems(data.items);
      }
    } catch {
      setBotItems([]);
    } finally {
      setBotLoading(false);
    }
  }, []);

  useEffect(() => {
    setUzPage(1);
    if (activeTab === "bot") {
      void fetchBotCatalog(activeQuery);
    } else {
      void fetchUzmovi(activeTab, activeQuery, 1, false);
      if (activeQuery) void fetchBotCatalog(activeQuery);
    }
  }, [activeTab, activeQuery, fetchUzmovi, fetchBotCatalog]);

  const openUzmoviMovie = useCallback(async (item: UzmoviItem) => {
    setSelectedUzItem(item);
    setUzDetail(null);
    setUzDetailLoading(true);
    setActiveStreamIdx(0);
    setActiveEmbedIdx(0);
    setStreamError(null);
    try {
      const res = await fetch(`/api/uzmovi/detail?url=${encodeURIComponent(item.url)}`);
      const data = await res.json();
      if (res.ok && data.detail) {
        setUzDetail(data.detail as UzmoviDetail);
      }
    } catch {
      setUzDetail(null);
    } finally {
      setUzDetailLoading(false);
    }
  }, []);

  const openBotMovie = useCallback(async (movie: PublicCinemaItem) => {
    setSelectedBotMovie(movie);
    setEpisodes([]);
    setEpisodesLoading(true);
    try {
      const res = await fetch(`/api/cinema/movie/${encodeURIComponent(movie.id)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.episodes)) {
        setEpisodes(data.episodes);
      }
    } catch {
      setEpisodes([]);
    } finally {
      setEpisodesLoading(false);
    }
  }, []);

  const sendToTelegramBot = useCallback(
    async (movieCode: string, episodeCode?: string) => {
      const uid = tgUser.id || Number(manualUserId.trim() || 0);
      if (!uid || !Number.isFinite(uid)) {
        showToast("err", "Telegram ID topilmadi. Ilovani bot içidan oçing yoki ID kiriting.");
        return;
      }
      setSendingCode(episodeCode || movieCode);
      try {
        const res = await fetch("/api/cinema/send-to-bot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: uid, movieCode, episodeCode }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast("err", data.error || "Botga yuborib bölmadi.");
          return;
        }
        showToast("ok", `«${data.movieTitle || movieCode}» Telegram çatingizga yuborildi!`);
      } catch {
        showToast("err", "Tarmoq xatoligi.");
      } finally {
        setSendingCode(null);
      }
    },
    [tgUser.id, manualUserId, showToast]
  );

  const requestMissingByTitle = useCallback(
    async (title: string) => {
      const clean = title.trim();
      if (!clean) return;
      const uid = tgUser.id || Number(manualUserId.trim() || 0) || 1;
      setRequestBusy(true);
      try {
        const res = await fetch("/api/cinema/request-movie", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: uid, userName: tgUser.name, title: clean }),
        });
        if (res.ok) {
          showToast("ok", `«${clean}» Yetişmayotgan kinolar röyxatiga qöşildi!`);
        } else {
          showToast("err", "Sörovni saqlab bölmadi.");
        }
      } catch {
        showToast("err", "Tarmoq xatoligi.");
      } finally {
        setRequestBusy(false);
      }
    },
    [tgUser, manualUserId, showToast]
  );

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setActiveQuery(queryInput.trim());
  };

  const loadMore = () => {
    const next = uzPage + 1;
    setUzPage(next);
    void fetchUzmovi(activeTab, activeQuery, next, true);
  };

  const currentStream = uzDetail?.streams?.[activeStreamIdx] || null;
  const currentEmbed = !currentStream ? uzDetail?.embeds?.[activeEmbedIdx] || null : uzDetail?.embeds?.[activeEmbedIdx] || null;
  const showVideoTag = Boolean(currentStream && !streamError);
  const showEmbedIframe = Boolean(!showVideoTag && currentEmbed);

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "all", label: "Hammasi" },
    { id: "kino", label: "Kinolar" },
    { id: "seriall", label: "Seriallar" },
    { id: "multfilm", label: "Multfilmlar" },
    { id: "bot", label: "Botdagi kinolar" },
  ];

  const featuredUz = !activeQuery && activeTab === "all" ? uzItems[0] || null : null;

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-neutral-100 pb-20">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A0C]/92 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveQuery("");
              setQueryInput("");
              setActiveTab("all");
            }}
            className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0 min-h-[44px] flex items-center cursor-pointer"
          >
            <span className="text-[#E50914]">Uz</span>movi
          </button>

          <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="İstalgan kino yoki serial izlang..."
              className="w-full h-10 pl-9 pr-8 rounded-lg bg-white/10 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#E50914]"
            />
            {queryInput ? (
              <button
                type="button"
                onClick={() => {
                  setQueryInput("");
                  setActiveQuery("");
                }}
                aria-label="Tozalaş"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : null}
          </form>

          <button
            type="submit"
            onClick={() => setActiveQuery(queryInput.trim())}
            className="px-3.5 h-10 rounded-lg bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Qidiriş
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-4 space-y-6">
        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white text-neutral-950"
                  : "bg-white/10 text-neutral-200 hover:bg-white/15"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Featured Hero (Live Uzmovi) */}
        {featuredUz ? (
          <section className="relative rounded-2xl overflow-hidden bg-neutral-900 min-h-[240px] sm:min-h-[310px] flex items-end">
            <div className="absolute inset-0">
              <PosterCardImage
                src={featuredUz.posterUrl}
                alt={featuredUz.title}
                title={featuredUz.title}
                subtitle={featuredUz.year ? String(featuredUz.year) : undefined}
                genre={categoryLabelUz(featuredUz.category)}
                className="w-full h-full object-cover opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/65 to-transparent" />
            </div>
            <div className="relative z-10 p-5 sm:p-8 max-w-2xl space-y-3">
              <p className="text-xs font-medium text-neutral-300 tabular-nums">
                {categoryLabelUz(featuredUz.category)}
                {featuredUz.year ? ` · ${featuredUz.year}` : ""}
                {featuredUz.inBot ? " · Botda ham mavjud" : ""}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                {featuredUz.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void openUzmoviMovie(featuredUz)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold min-h-[44px] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Tomosha qiliş
                </button>
                {featuredUz.inBot && featuredUz.botMovieCode ? (
                  <button
                    type="button"
                    onClick={() => void sendToTelegramBot(featuredUz.botMovieCode!)}
                    disabled={sendingCode === featuredUz.botMovieCode}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-sm font-medium min-h-[44px] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Botga yuboriş
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {/* Bot matches row during search */}
        {activeTab !== "bot" && activeQuery && botItems.length > 0 ? (
          <section className="space-y-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-[#E50914]" />
              Botdagi mos filmlar ({botItems.length})
            </h2>
            <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
              {botItems.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void openBotMovie(m)}
                  className="group w-32 sm:w-36 shrink-0 text-left space-y-1.5 cursor-pointer"
                >
                  <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900">
                    <PosterCardImage
                      src={m.posterUrl}
                      alt={m.title}
                      title={m.title}
                      subtitle={String(m.year)}
                      genre={m.genre}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-neutral-100 line-clamp-1">
                    {m.title}
                  </p>
                  <p className="text-[11px] text-neutral-400 tabular-nums">
                    {m.year} · {m.quality}
                  </p>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Bot-only Tab */}
        {activeTab === "bot" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">Botdagi kinolar</h2>
              <span className="text-xs text-neutral-400 tabular-nums">{botItems.length} ta</span>
            </div>
            {botLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="aspect-[2/3] rounded-xl bg-white/5 animate-pulse" />
                ))}
              </div>
            ) : botItems.length === 0 ? (
              <div className="rounded-xl bg-[#141418] p-6 text-sm text-neutral-300 border border-white/10">
                {activeQuery ? `«${activeQuery}» bot bazasida topilmadi.` : "Botda hali film yöq."}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                {botItems.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => void openBotMovie(m)}
                    className="group text-left space-y-1.5 cursor-pointer"
                  >
                    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900">
                      <PosterCardImage
                        src={m.posterUrl}
                        alt={m.title}
                        title={m.title}
                        subtitle={String(m.year)}
                        genre={m.genre}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                    <p className="text-sm font-medium text-neutral-100 line-clamp-1">{m.title}</p>
                    <p className="text-xs text-neutral-400 tabular-nums line-clamp-1">
                      {m.year} · {m.quality}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* Live Uzmovi.me Catalog Grid */
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                {activeTab === "seriall" ? (
                  <Tv className="w-4 h-4 text-[#E50914]" />
                ) : (
                  <Film className="w-4 h-4 text-[#E50914]" />
                )}
                {activeQuery ? `Natijalar: «${activeQuery}»` : "Uzmovi katalogi"}
              </h2>
              <span className="text-xs text-neutral-400 tabular-nums">{uzItems.length} ta</span>
            </div>

            {uzLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="aspect-[2/3] rounded-xl bg-white/5 animate-pulse" />
                ))}
              </div>
            ) : uzError ? (
              <div className="rounded-xl bg-[#141418] p-6 border border-white/10 space-y-3">
                <p className="text-sm text-neutral-200">{uzError}</p>
                <button
                  type="button"
                  onClick={() => void fetchUzmovi(activeTab, activeQuery, 1, false)}
                  className="px-4 h-10 rounded-lg bg-[#E50914] text-white text-sm font-semibold cursor-pointer"
                >
                  Qayta yuklaş
                </button>
              </div>
            ) : uzItems.length === 0 ? (
              <div className="rounded-xl bg-[#141418] p-6 border border-white/10 space-y-3">
                <p className="text-sm text-neutral-200">
                  {activeQuery ? `«${activeQuery}» böyiça natija topilmadi.` : "Bu bölimda hali film yöq."}
                </p>
                {activeQuery ? (
                  <button
                    type="button"
                    disabled={requestBusy}
                    onClick={() => void requestMissingByTitle(activeQuery)}
                    className="px-4 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Botga qöşişni söraş
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
                  {uzItems.map((item) => (
                    <button
                      key={item.id + item.url}
                      type="button"
                      onClick={() => void openUzmoviMovie(item)}
                      className="group text-left space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-xl cursor-pointer"
                    >
                      <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900">
                        <PosterCardImage
                          src={item.posterUrl}
                          alt={item.title}
                          title={item.title}
                          subtitle={item.year ? String(item.year) : undefined}
                          genre={categoryLabelUz(item.category)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="h-11 w-11 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow-lg">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>
                      <p className="text-sm font-medium text-neutral-100 line-clamp-1 group-hover:text-white">
                        {item.title}
                      </p>
                      <p className="text-xs text-neutral-400 tabular-nums line-clamp-1">
                        {categoryLabelUz(item.category)}
                        {item.year ? ` · ${item.year}` : ""}
                        {item.inBot ? " · Botda bor" : ""}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={uzLoadingMore}
                    className="h-11 px-6 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {uzLoadingMore ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChevronRight className="w-4 h-4" />}
                    {uzLoadingMore ? "Yuklanmoqda..." : "Yana kinolar yuklaş"}
                  </button>
                </div>
              </>
            )}
          </section>
        )}
      </main>

      {/* Live Uzmovi In-App Player & Detail Sheet */}
      {selectedUzItem ? (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedUzItem(null)}
        >
          <div
            className="w-full sm:max-w-3xl max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141418] border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10">
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
                  {uzDetail?.title || selectedUzItem.title}
                </h3>
                <p className="text-xs text-neutral-400 tabular-nums">
                  {categoryLabelUz(selectedUzItem.category)}
                  {(uzDetail?.year || selectedUzItem.year) ? ` · ${uzDetail?.year || selectedUzItem.year}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUzItem(null)}
                aria-label="Yopiş"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* In-App Video / Embed Stage */}
            <div className="bg-black aspect-video w-full relative flex items-center justify-center">
              {uzDetailLoading ? (
                <div className="flex flex-col items-center gap-2 text-neutral-300 text-sm">
                  <Loader2 className="w-7 h-7 animate-spin text-[#E50914]" />
                  <span>Pleyer tayyorlanmoqda...</span>
                </div>
              ) : showVideoTag && currentStream ? (
                <video
                  key={currentStream.proxyUrl}
                  src={currentStream.proxyUrl}
                  poster={uzDetail?.posterUrl || selectedUzItem.posterUrl || undefined}
                  controls
                  autoPlay
                  playsInline
                  onError={() =>
                    setStreamError("Bu oqimni oçib bölmadi. Boşqa oqim yoki pleyerni tanlang.")
                  }
                  className="w-full h-full bg-black"
                />
              ) : showEmbedIframe && currentEmbed ? (
                <iframe
                  key={currentEmbed.url}
                  src={currentEmbed.url}
                  title={uzDetail?.title || selectedUzItem.title}
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                  className="w-full h-full border-0 bg-black"
                />
              ) : (
                <div className="p-6 text-center space-y-3 max-w-md">
                  <p className="text-sm text-neutral-200 font-medium">
                    {streamError ||
                      "Bu film uçun hozirça ilova içidagi töğridan-töğri oqim topilmadi (balki premyera hali çiqmagandir)."}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={requestBusy}
                      onClick={() =>
                        void requestMissingByTitle(uzDetail?.title || selectedUzItem.title)
                      }
                      className="px-4 h-10 rounded-lg bg-[#E50914] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Botga qöşişni söraş
                    </button>
                    <a
                      href={uzDetail?.sourceUrl || selectedUzItem.url || UZMOVI_BASE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Manba (uzmovi.me)
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              {/* Stream / Mirror selector buttons */}
              {uzDetail && (uzDetail.streams.length > 0 || uzDetail.embeds.length > 0) ? (
                <div className="flex flex-wrap items-center gap-2">
                  {uzDetail.streams.map((s, idx) => (
                    <button
                      key={s.url}
                      type="button"
                      onClick={() => {
                        setStreamError(null);
                        setActiveStreamIdx(idx);
                      }}
                      className={`px-3.5 h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                        showVideoTag && activeStreamIdx === idx
                          ? "bg-[#E50914] text-white"
                          : "bg-white/10 text-neutral-200 hover:bg-white/20"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                  {uzDetail.embeds.map((em, idx) => (
                    <button
                      key={em.url}
                      type="button"
                      onClick={() => {
                        setStreamError("iframe");
                        setActiveEmbedIdx(idx);
                      }}
                      className={`px-3.5 h-9 rounded-lg text-xs font-semibold cursor-pointer ${
                        showEmbedIframe && activeEmbedIdx === idx
                          ? "bg-[#E50914] text-white"
                          : "bg-white/10 text-neutral-200 hover:bg-white/20"
                      }`}
                    >
                      {em.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Actions row */}
              <div className="flex flex-wrap items-center gap-2.5">
                {(uzDetail?.inBot && uzDetail.botMovieCode) ||
                (selectedUzItem.inBot && selectedUzItem.botMovieCode) ? (
                  <button
                    type="button"
                    onClick={() =>
                      void sendToTelegramBot(
                        (uzDetail?.botMovieCode || selectedUzItem.botMovieCode)!
                      )
                    }
                    className="h-11 px-5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Botda köriş (çatga çiqariş)
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={requestBusy}
                    onClick={() =>
                      void requestMissingByTitle(uzDetail?.title || selectedUzItem.title)
                    }
                    className="h-11 px-5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Botga qöşişni söraş
                  </button>
                )}
                <a
                  href={uzDetail?.sourceUrl || selectedUzItem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 px-4 rounded-xl bg-white/5 hover:bg-white/15 text-neutral-300 hover:text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  uzmovi.me
                </a>
              </div>

              {uzDetail?.description ? (
                <p className="text-sm text-neutral-300 leading-relaxed">{uzDetail.description}</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Bot Movie Detail Sheet */}
      {selectedBotMovie ? (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedBotMovie(null)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141418] border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-52 sm:h-60 bg-neutral-900 overflow-hidden">
              <PosterCardImage
                src={selectedBotMovie.posterUrl}
                alt={selectedBotMovie.title}
                title={selectedBotMovie.title}
                subtitle={String(selectedBotMovie.year)}
                genre={selectedBotMovie.genre}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141418] via-[#141418]/40 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedBotMovie(null)}
                aria-label="Yopiş"
                className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 -mt-8 relative z-10">
              <div>
                <h3 className="font-display text-2xl font-bold text-white leading-tight">
                  {selectedBotMovie.title}
                </h3>
                <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                  {selectedBotMovie.year} · {selectedBotMovie.genre} · {selectedBotMovie.quality} ·{" "}
                  {selectedBotMovie.language}
                  {selectedBotMovie.accessTier === "vip" ? " · Premium" : " · Bepul"}
                </p>
              </div>

              {!tgUser.id ? (
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">Telegram ID:</label>
                  <input
                    type="text"
                    value={manualUserId}
                    onChange={(e) => setManualUserId(e.target.value)}
                    placeholder="Masalan: 8744954482"
                    className="w-full h-10 px-3 rounded-lg bg-white/10 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#E50914]"
                  />
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => void sendToTelegramBot(selectedBotMovie.code)}
                disabled={sendingCode === selectedBotMovie.code}
                className="w-full h-12 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sendingCode === selectedBotMovie.code ? "Yuborilmoqda..." : "Botda köriş"}
              </button>

              {selectedBotMovie.description ? (
                <p className="text-sm text-neutral-300 leading-relaxed">
                  {selectedBotMovie.description}
                </p>
              ) : null}

              {episodesLoading ? (
                <p className="text-xs text-neutral-400">Qismlar yuklanmoqda...</p>
              ) : episodes.length > 0 ? (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <h4 className="text-sm font-semibold text-white tabular-nums">
                    Qismlar ({episodes.length})
                  </h4>
                  <div className="divide-y divide-white/10">
                    {episodes.map((ep) => (
                      <div key={ep.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-neutral-100 truncate">
                            {ep.season}-fasl, {ep.episodeNumber}-qism · {ep.title}
                          </p>
                          {ep.duration ? (
                            <p className="text-xs text-neutral-400 tabular-nums">{ep.duration}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => void sendToTelegramBot(selectedBotMovie.code, ep.code)}
                          disabled={sendingCode === ep.code}
                          className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-[#E50914] text-white text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors cursor-pointer"
                        >
                          {sendingCode === ep.code ? "..." : "Botda oçiş"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw]">
          <div
            className={`px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg border ${
              toast.kind === "ok"
                ? "bg-emerald-950/95 border-emerald-500/40 text-emerald-100"
                : "bg-red-950/95 border-red-500/40 text-red-100"
            }`}
          >
            {toast.text}
          </div>
        </div>
      ) : null}
    </div>
  );
}
