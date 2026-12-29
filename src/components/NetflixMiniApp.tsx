import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Film,
  Flame,
  Globe,
  Play,
  Plus,
  Search,
  Send,
  Star,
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

interface GlobalMovieMatch {
  externalId: string;
  source: "tmdb" | "itunes";
  title: string;
  originalTitle?: string;
  year: number;
  genre: string;
  description: string;
  rating?: number;
  posterUrl: string;
  trailerUrl?: string;
  inBot: boolean;
  botMovieCode?: string;
  botMovieId?: string;
}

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

function PosterCardImage({
  src,
  alt,
  title,
  subtitle,
  className = "w-full h-full object-cover",
}: {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-neutral-800 via-neutral-900 to-black flex flex-col items-center justify-center p-3 text-center select-none">
        <Film className="w-7 h-7 text-red-500/70 mb-2 shrink-0" />
        <p className="text-xs font-semibold text-neutral-100 line-clamp-2 leading-snug">{title}</p>
        {subtitle ? <p className="text-[11px] text-neutral-400 mt-1 line-clamp-1">{subtitle}</p> : null}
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

export function NetflixMiniApp() {
  const tgUser = useMemo(() => resolveTelegramUser(), []);
  const [catalog, setCatalog] = useState<PublicCinemaItem[]>([]);
  const [featured, setFeatured] = useState<PublicCinemaItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [queryInput, setQueryInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  const [globalItems, setGlobalItems] = useState<GlobalMovieMatch[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [tmdbConfigured, setTmdbConfigured] = useState(false);

  const [selectedMovie, setSelectedMovie] = useState<PublicCinemaItem | null>(null);
  const [selectedGlobal, setSelectedGlobal] = useState<GlobalMovieMatch | null>(null);
  const [episodes, setEpisodes] = useState<CinemaEpisode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const [manualUserId, setManualUserId] = useState<string>(tgUser.id ? String(tgUser.id) : "");
  const [sendingCode, setSendingCode] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [requestedIds, setRequestedIds] = useState<Record<string, boolean>>({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchCatalog = useCallback(async (q: string, category: string) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set("q", q);
      if (category && category !== "all") qs.set("category", category);
      const res = await fetch(`/api/cinema/catalog?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setCatalog(data.items);
        if (!q && category === "all") {
          setFeatured(data.featured || data.items[0] || null);
        }
      }
    } catch {
      setCatalog([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchGlobal = useCallback(async (q: string) => {
    setGlobalLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q) qs.set("q", q);
      const res = await fetch(`/api/cinema/global-search?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setGlobalItems(data.items);
        setTmdbConfigured(Boolean(data.tmdbConfigured));
      }
    } catch {
      setGlobalItems([]);
    } finally {
      setGlobalLoading(false);
    }
  }, []);

  useEffect(() => {
    const wa = (window as unknown as {
      Telegram?: { WebApp?: { ready?: () => void; expand?: () => void; setHeaderColor?: (c: string) => void } };
    }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    wa?.setHeaderColor?.("#0A0A0C");
  }, []);

  useEffect(() => {
    void fetchCatalog(activeQuery, activeFilter);
  }, [activeQuery, activeFilter, fetchCatalog]);

  useEffect(() => {
    void fetchGlobal(activeQuery);
  }, [activeQuery, fetchGlobal]);

  const openBotMovie = useCallback(async (movie: PublicCinemaItem) => {
    setSelectedGlobal(null);
    setSelectedMovie(movie);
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

  const requestMissingMovie = useCallback(
    async (item: GlobalMovieMatch) => {
      const uid = tgUser.id || Number(manualUserId.trim() || 0) || 1;
      try {
        const res = await fetch("/api/cinema/request-movie", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: uid,
            userName: tgUser.name,
            title: item.title,
            year: item.year || undefined,
          }),
        });
        if (res.ok) {
          setRequestedIds((prev) => ({ ...prev, [item.externalId]: true }));
          showToast("ok", `«${item.title}» Yetişmayotgan kinolar röyxatiga qöşildi!`);
        } else {
          showToast("err", "Sörovni saqlab bölmadi.");
        }
      } catch {
        showToast("err", "Tarmoq xatoligi.");
      }
    },
    [tgUser, manualUserId, showToast]
  );

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setActiveQuery(queryInput.trim());
  };

  const rows = useMemo(() => {
    const newest = [...catalog].sort((a, b) => b.year - a.year || b.views - a.views).slice(0, 14);
    const serials = catalog.filter((m) => m.categoryId === "serial");
    const cartoons = catalog.filter((m) => m.categoryId === "multfilm" || m.categoryId === "anime");
    const topRated = [...catalog].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 14);
    return [
      { id: "newest", title: "Premyera va yangilari", icon: Flame, items: newest },
      { id: "serials", title: "Seriallar", icon: Tv, items: serials },
      { id: "cartoons", title: "Multfilmlar va anime", icon: Film, items: cartoons },
      { id: "rated", title: "Eng yuqori reyting", icon: Star, items: topRated },
    ].filter((r) => r.items.length > 0);
  }, [catalog]);

  const missingFromBot = useMemo(() => globalItems.filter((g) => !g.inBot), [globalItems]);

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-neutral-100 pb-20">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A0C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setActiveQuery("");
              setQueryInput("");
              setActiveFilter("all");
            }}
            className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2 min-h-[44px]"
          >
            <span className="text-[#E50914]">CINEROVA</span>
            <span className="text-neutral-300 font-medium text-sm">Kino</span>
          </button>

          <form onSubmit={handleSearch} className="flex-1 max-w-md flex items-center gap-2">
            <div className="relative flex-1">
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
                  aria-label="Tozalash"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          </form>

          <button
            type="button"
            onClick={() => searchInputRef.current?.focus()}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
          >
            <Search className="w-4 h-4" />
            Qidirish
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-4 space-y-8">
        {/* Category Filter Tabs (interactive buttons) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: "all", label: "Hammasi" },
            { id: "kino", label: "Kinolar" },
            { id: "serial", label: "Seriallar" },
            { id: "multfilm", label: "Multfilmlar" },
            { id: "free", label: "Bepul" },
            { id: "vip", label: "Premium" },
          ].map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                  active
                    ? "bg-white text-neutral-950"
                    : "bg-white/10 text-neutral-200 hover:bg-white/15"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Hero Spotlight (only on unfiltered home) */}
        {!activeQuery && activeFilter === "all" && featured ? (
          <section className="relative rounded-2xl overflow-hidden bg-neutral-900 min-h-[300px] sm:min-h-[360px] flex items-end">
            <div className="absolute inset-0">
              <PosterCardImage
                src={featured.posterUrl}
                alt={featured.title}
                title={featured.title}
                className="w-full h-full object-cover object-center opacity-70"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/65 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C]/90 via-[#0A0A0C]/40 to-transparent" />
            </div>

            <div className="relative z-10 p-5 sm:p-8 max-w-2xl space-y-3">
              <p className="text-xs font-medium text-neutral-300 tracking-wide">
                <span>Tanlangan premyera</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="tabular-nums">{featured.year}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{featured.quality}</span>
                {featured.rating > 0 ? (
                  <>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span className="tabular-nums">★ {featured.rating.toFixed(1)}</span>
                  </>
                ) : null}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                {featured.title}
              </h1>
              {featured.description ? (
                <p className="text-sm sm:text-base text-neutral-300 line-clamp-2 max-w-xl">
                  {featured.description}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void sendToTelegramBot(featured.code)}
                  disabled={sendingCode === featured.code}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold min-h-[44px] whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {sendingCode === featured.code ? "Yuborilmoqda..." : "Botda köriş"}
                </button>
                <button
                  type="button"
                  onClick={() => void openBotMovie(featured)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-sm font-medium min-h-[44px] whitespace-nowrap shrink-0 transition-colors"
                >
                  Batafsil
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {/* Search Results or Filtered Grid from Bot */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              {activeQuery
                ? `Botda topilganlar: «${activeQuery}»`
                : activeFilter === "all"
                ? "Barcha oçiq kinolar"
                : "Tanlangan bölim"}
            </h2>
            <span className="text-xs text-neutral-400 tabular-nums whitespace-nowrap shrink-0">
              {catalog.length} ta
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] rounded-xl bg-white/5 animate-pulse" />
              ))}
            </div>
          ) : catalog.length === 0 ? (
            <div className="rounded-xl bg-[#141418] p-6 text-center space-y-2 border border-white/10">
              <p className="text-sm text-neutral-200 font-medium">
                {activeQuery
                  ? `«${activeQuery}» hozirça botimizda topilmadi.`
                  : "Bu bölimda hali film yöq."}
              </p>
              <p className="text-xs text-neutral-400">
                Pastdagi jahon kinolari qismidan izlab, bir bosişda «Botga söraş» tugmasini bosing.
              </p>
            </div>
          ) : !activeQuery && activeFilter === "all" ? (
            <div className="space-y-8">
              {rows.map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.id} className="space-y-3">
                    <h3 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#E50914] shrink-0" />
                      {row.title}
                    </h3>
                    <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                      {row.items.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => void openBotMovie(m)}
                          className="group w-32 sm:w-40 shrink-0 text-left space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-xl"
                        >
                          <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900">
                            <PosterCardImage
                              src={m.posterUrl}
                              alt={m.title}
                              title={m.title}
                              subtitle={String(m.year)}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          </div>
                          <p className="text-sm font-medium text-neutral-100 line-clamp-1 group-hover:text-white">
                            {m.title}
                          </p>
                          <p className="text-xs text-neutral-400 tabular-nums line-clamp-1">
                            {m.year} · {m.quality}
                            {m.accessTier === "vip" ? " · Premium" : ""}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
              {catalog.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void openBotMovie(m)}
                  className="group text-left space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-xl"
                >
                  <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900">
                    <PosterCardImage
                      src={m.posterUrl}
                      alt={m.title}
                      title={m.title}
                      subtitle={String(m.year)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <p className="text-sm font-medium text-neutral-100 line-clamp-1">{m.title}</p>
                  <p className="text-xs text-neutral-400 tabular-nums line-clamp-1">
                    {m.year} · {m.quality}
                    {m.episodeCount > 0 ? ` · ${m.episodeCount} qism` : ""}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Global Movie Catalog (movies NOT yet in bot!) */}
        <section className="space-y-4 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-neutral-400 shrink-0" />
              {activeQuery ? `Jahon kinolari: «${activeQuery}»` : "Jahon kinolari (botga qöşiş uçun)"}
            </h2>
            <span className="text-xs text-neutral-400">
              {tmdbConfigured ? "TMDB ulangan" : "Oçiq katalog"}
            </span>
          </div>

          {globalLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] rounded-xl bg-white/5 animate-pulse" />
              ))}
            </div>
          ) : missingFromBot.length === 0 ? (
            <p className="text-sm text-neutral-400">
              {activeQuery
                ? "Uşbu nom böyiça qöşimça film topilmadi."
                : "Qidiruvga istalgan film nomini yozing — botda yöq kinolar ham şu yerda çiqadi."}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3.5">
              {missingFromBot.map((g) => (
                <button
                  key={g.externalId}
                  type="button"
                  onClick={() => {
                    setSelectedMovie(null);
                    setSelectedGlobal(g);
                  }}
                  className="group text-left space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E50914] rounded-xl"
                >
                  <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-neutral-900">
                    <PosterCardImage
                      src={g.posterUrl}
                      alt={g.title}
                      title={g.title}
                      subtitle={g.year ? String(g.year) : undefined}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <p className="text-sm font-medium text-neutral-100 line-clamp-1">{g.title}</p>
                  <p className="text-xs text-neutral-400 tabular-nums line-clamp-1">
                    {g.year || "Film"} · Botda yöq
                    {g.rating ? ` · ★ ${g.rating.toFixed(1)}` : ""}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Bot Movie Detail Sheet */}
      {selectedMovie ? (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedMovie(null)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141418] border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 sm:h-64 bg-neutral-900 overflow-hidden">
              <PosterCardImage
                src={selectedMovie.posterUrl}
                alt={selectedMovie.title}
                title={selectedMovie.title}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141418] via-[#141418]/40 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedMovie(null)}
                aria-label="Yopish"
                className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 -mt-8 relative z-10">
              <div>
                <h3 className="font-display text-2xl font-bold text-white leading-tight">
                  {selectedMovie.title}
                </h3>
                <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                  {selectedMovie.year} · {selectedMovie.genre} · {selectedMovie.quality} ·{" "}
                  {selectedMovie.language}
                  {selectedMovie.accessTier === "vip" ? " · Premium" : " · Bepul"}
                </p>
              </div>

              {!tgUser.id ? (
                <div className="space-y-1">
                  <label className="text-xs text-neutral-400">Telegram ID (botga yuboriş uçun):</label>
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
                onClick={() => void sendToTelegramBot(selectedMovie.code)}
                disabled={sendingCode === selectedMovie.code}
                className="w-full h-12 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {sendingCode === selectedMovie.code
                  ? "Botga yuborilmoqda..."
                  : "Botda köriş (çatga çiqariş)"}
              </button>

              {selectedMovie.description ? (
                <p className="text-sm text-neutral-300 leading-relaxed">{selectedMovie.description}</p>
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
                          onClick={() => void sendToTelegramBot(selectedMovie.code, ep.code)}
                          disabled={sendingCode === ep.code}
                          className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-[#E50914] text-white text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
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

      {/* Global (Not in Bot) Movie Detail Sheet */}
      {selectedGlobal ? (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedGlobal(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141418] border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-52 bg-neutral-900 overflow-hidden">
              <PosterCardImage
                src={selectedGlobal.posterUrl}
                alt={selectedGlobal.title}
                title={selectedGlobal.title}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141418] via-[#141418]/40 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedGlobal(null)}
                aria-label="Yopish"
                className="absolute top-3 right-3 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 -mt-6 relative z-10">
              <div>
                <h3 className="font-display text-2xl font-bold text-white leading-tight">
                  {selectedGlobal.title}
                </h3>
                <p className="text-xs text-neutral-400 mt-1 tabular-nums">
                  {selectedGlobal.year || "Noma’lum yil"} · {selectedGlobal.genre}
                  {selectedGlobal.rating ? ` · ★ ${selectedGlobal.rating.toFixed(1)}` : ""}
                  {" · Hali botda yöq"}
                </p>
              </div>
              {selectedGlobal.description ? (
                <p className="text-sm text-neutral-300 leading-relaxed">{selectedGlobal.description}</p>
              ) : null}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => void requestMissingMovie(selectedGlobal)}
                  disabled={Boolean(requestedIds[selectedGlobal.externalId])}
                  className="flex-1 h-12 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {requestedIds[selectedGlobal.externalId] ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Botga soraldi
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Botga qöşişni söraş
                    </>
                  )}
                </button>
                {selectedGlobal.trailerUrl ? (
                  <a
                    href={selectedGlobal.trailerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 h-12 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Treyler
                  </a>
                ) : null}
              </div>
              <p className="text-xs text-neutral-500">
                Uşbu film hozirça botimiz bazasida yöq. Sörov yuborsangiz, adminlar Yetişmayotgan kinolar röyxatidan tezda qöşadi.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Toast Feedback */}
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
