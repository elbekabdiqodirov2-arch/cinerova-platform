import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Clock,
  Crown,
  Download,
  ExternalLink,
  Film,
  Lock,
  Maximize2,
  MessageCircle,
  Play,
  Search,
  Send,
  X,
} from "lucide-react";
import { getDailyWebPalette } from "../utils/dailyTheme";

interface HiddenCategoryItem {
  id: string;
  name: string;
  description: string;
}

interface HiddenEpisodeItem {
  id: string;
  season: number;
  episodeNumber: number;
  title: string;
  code: string;
  durationMin: number;
  hasVideo: boolean;
  videoStreamUrl: string | null;
  videoDownloadUrl?: string | null;
}

interface HiddenCatalogItem {
  id: string;
  code: string;
  title: string;
  categoryId: string;
  posterUrl: string | null;
  posterDownloadUrl?: string | null;
  description: string;
  year: number;
  quality: string;
  hasVideo?: boolean;
  videoStreamUrl?: string | null;
  videoDownloadUrl?: string | null;
  episodesCount?: number;
  episodes?: HiddenEpisodeItem[];
  watchDirectUrl?: string | null;
  telegramDeepLink?: string | null;
}

interface SearchQuotaState {
  used: number;
  limit: number;
  remaining: number;
  tier: "free" | "premium" | "vip";
  isStaff?: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

function formatTimerMMSS(totalMs: number): string {
  const sec = Math.max(0, Math.floor(totalMs / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function HiddenCatalogMiniApp() {
  const palette = useMemo(() => getDailyWebPalette(), []);
  const tg = typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;
  const searchParams = useMemo(
    () => new URLSearchParams(typeof window !== "undefined" ? window.location.search : ""),
    []
  );
  const resolvedUid = Number(
    tg?.initDataUnsafe?.user?.id || searchParams.get("uid") || searchParams.get("userId") || 0
  );

  const [categories, setCategories] = useState<HiddenCategoryItem[]>([]);
  const [items, setItems] = useState<HiddenCatalogItem[]>([]);
  const [botUsername, setBotUsername] = useState<string>("");
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});

  // 25-minute auto-close session timer
  const [sessionDeadlineMs, setSessionDeadlineMs] = useState<number>(
    () => Date.now() + 25 * 60 * 1000
  );
  const [remainingMs, setRemainingMs] = useState<number>(25 * 60 * 1000);
  const [sessionLocked, setSessionLocked] = useState(false);

  // Daily search quota
  const [searchQuota, setSearchQuota] = useState<SearchQuotaState | null>(null);
  const [quotaExhaustedNotice, setQuotaExhaustedNotice] = useState<string | null>(null);

  const [activeItem, setActiveItem] = useState<HiddenCatalogItem | null>(null);
  const [activeSeason, setActiveSeason] = useState<number>(1);
  const [activeEpisode, setActiveEpisode] = useState<HiddenEpisodeItem | null>(null);
  const [activePosterItem, setActivePosterItem] = useState<HiddenCatalogItem | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Salom! Maxfiy katalogdagi q-kodlar (masalan: q1), seriallar yoki platformadan foydalaniş böyiça savol berişingiz mumkin.",
    },
  ]);

  useEffect(() => {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // Ignore outside Telegram WebView
    }
    let active = true;
    const qs = resolvedUid > 0 ? `?uid=${encodeURIComponent(String(resolvedUid))}` : "";
    fetch(`/api/hidden/catalog${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setItems(Array.isArray(data.items) ? data.items : []);
        if (typeof data.botUsername === "string") setBotUsername(data.botUsername);
        if (typeof data.sessionTimeoutMs === "number" && data.sessionTimeoutMs > 0) {
          setSessionDeadlineMs(Date.now() + data.sessionTimeoutMs);
          setRemainingMs(data.sessionTimeoutMs);
        }
        if (data.searchQuota && typeof data.searchQuota === "object") {
          setSearchQuota(data.searchQuota as SearchQuotaState);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resolvedUid]);

  useEffect(() => {
    const interval = setInterval(() => {
      const left = Math.max(0, sessionDeadlineMs - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        setSessionLocked(true);
        setActiveItem(null);
        setActiveEpisode(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionDeadlineMs]);

  const handleSearchSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const clean = query.trim();
    if (!clean) {
      setAppliedQuery("");
      setQuotaExhaustedNotice(null);
      return;
    }
    if (resolvedUid > 0) {
      try {
        const resp = await fetch("/api/hidden/search-quota", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: resolvedUid }),
        });
        const data = await resp.json().catch(() => null);
        if (data && data.ok) {
          setSearchQuota({
            used: Number(data.used ?? 0),
            limit: Number(data.limit ?? 5),
            remaining: Number(data.remaining ?? 0),
            tier: data.tier || "free",
            isStaff: Boolean(data.isStaff),
          });
          if (!data.allowed) {
            setQuotaExhaustedNotice(
              `Bugungi maxfiy qidiruv limitingiz (${data.limit} ta) tugadi. Limitni oşiriş uçun ⭐ Premium (50/kun) yoki 👑 VIP (250/kun) tarifni tanlang.`
            );
            return;
          }
        }
      } catch {
        // Allow local filtering if network hiccups
      }
    }
    setQuotaExhaustedNotice(null);
    setAppliedQuery(clean);
  };

  const filtered = useMemo(() => {
    const q = (appliedQuery || (resolvedUid <= 0 ? query : "")).trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCat !== "all" && item.categoryId !== selectedCat) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [items, selectedCat, appliedQuery, query, resolvedUid]);

  const openPlayer = (item: HiddenCatalogItem) => {
    if (sessionLocked) return;
    setActiveItem(item);
    setVideoError(null);
    const eps = item.episodes || [];
    if (eps.length > 0) {
      const firstEp = eps[0];
      setActiveSeason(firstEp.season);
      setActiveEpisode(firstEp);
    } else {
      setActiveSeason(1);
      setActiveEpisode(null);
    }
  };

  const closePlayer = () => {
    setActiveItem(null);
    setActiveEpisode(null);
    setVideoError(null);
  };

  const activeSeasons = useMemo(() => {
    const eps = activeItem?.episodes || [];
    return Array.from(new Set(eps.map((e) => e.season))).sort((a, b) => a - b);
  }, [activeItem]);

  const activeSeasonEpisodes = useMemo(() => {
    const eps = activeItem?.episodes || [];
    return eps.filter((e) => e.season === activeSeason);
  }, [activeItem, activeSeason]);

  const currentStreamUrl = activeEpisode
    ? activeEpisode.videoStreamUrl
    : activeItem?.videoStreamUrl || null;

  const currentDownloadUrl = activeEpisode
    ? activeEpisode.videoDownloadUrl || (activeEpisode.videoStreamUrl ? `${activeEpisode.videoStreamUrl}?download=1` : null)
    : activeItem?.videoDownloadUrl || (activeItem?.videoStreamUrl ? `${activeItem.videoStreamUrl}?download=1` : null);

  const currentPosterDownloadUrl =
    activeItem?.posterDownloadUrl || (activeItem?.posterUrl ? `${activeItem.posterUrl}?download=1` : null);

  const currentTelegramUrl =
    activeItem?.telegramDeepLink || (botUsername ? `https://t.me/${botUsername}` : null);

  useEffect(() => {
    if (!currentStreamUrl) {
      setVideoError(activeItem ? "Uşbu kontentga hozirça video fayl biriktirilmagan." : null);
      return;
    }
    setVideoError(null);
  }, [currentStreamUrl, activeItem]);

  const handleVideoError = async () => {
    if (!currentStreamUrl) return;
    try {
      const probe = await fetch(currentStreamUrl, { headers: { Range: "bytes=0-1" } });
      if (!probe.ok) {
        const json = (await probe.json().catch(() => null)) as { message?: string } | null;
        setVideoError(
          json?.message ||
            "Videoni brauzerda yuklab bölmadi. Uni Telegram bot içida tomoşa qilişingiz mumkin."
        );
        return;
      }
    } catch {
      // Fallback generic message below
    }
    setVideoError("Videoni brauzerda oçib bölmadi. Telegram bot içida tomoşa qiling.");
  };

  const handleChatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatSending) return;
    setChatInput("");
    setChatSending(true);
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text },
    ]);
    try {
      const resp = await fetch("/api/hidden/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = (await resp.json().catch(() => null)) as { reply?: string } | null;
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data?.reply || "Javob olişda xatolik yuz berdi. Qayta urinib köring.",
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Server bilan aloqa uzildi. Qayta urinib köring.",
        },
      ]);
    } finally {
      setChatSending(false);
    }
  };

  const baseBtnStyle = {
    backgroundColor: palette.baseBg,
    borderColor: palette.baseBorder,
    color: palette.baseText,
  };
  const selectedBtnStyle = {
    backgroundColor: palette.selectedBg,
    borderColor: palette.selectedBorder,
    color: palette.selectedText,
  };

  if (sessionLocked) {
    return (
      <div
        className="min-h-screen bg-[#0B1120] bg-cover bg-center bg-fixed text-slate-100 flex items-center justify-center p-6"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(11,17,32,0.82), rgba(11,17,32,0.95)), url('/assets/aistudio/fon_3_3fe1b25b.jpg')",
        }}
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900/90 p-7 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <Lock className="h-6 w-6 text-amber-400" />
          </div>
          <h1 className="text-lg font-bold text-white">Maxfiy sessiya yopildi</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Xavfsizlik uçun maxfiy bölim 25 daqiqadan söng avtomatik yopildi. Davom etiş uçun Telegram botda <code className="font-mono text-amber-300">/maxfiy</code> buyruğini qayta yuboring.
          </p>
          {botUsername && (
            <a
              href={`https://t.me/${botUsername}?start=maxfiy`}
              className="inline-flex h-10 items-center justify-center gap-2 px-5 rounded-xl border text-xs font-semibold transition"
              style={selectedBtnStyle}
            >
              <ExternalLink className="h-4 w-4" />
              <span>Botga qaytiş</span>
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#0B1120] bg-cover bg-center bg-fixed text-slate-100 px-4 py-6 sm:py-10 pb-24"
      style={{
        backgroundImage:
          "linear-gradient(to bottom, rgba(11,17,32,0.80), rgba(11,17,32,0.93)), url('/assets/aistudio/fon_3_3fe1b25b.jpg')",
      }}
    >
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <Lock className="h-5 w-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-white truncate">
                Maxfiy katalog
              </h1>
              <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                  <Clock className="h-3 w-3" />
                  {formatTimerMMSS(remainingMs)}
                </span>
                {searchQuota && (
                  <span className="text-slate-300">
                    Qidiruv:{" "}
                    {searchQuota.isStaff
                      ? "Çeksiz"
                      : `${searchQuota.remaining}/${searchQuota.limit}`}
                  </span>
                )}
                <span className="text-slate-500">{palette.nameUz}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <form onSubmit={(e) => void handleSearchSubmit(e)} className="flex items-center gap-1.5 flex-1 sm:w-72">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    if (!val.trim()) {
                      setAppliedQuery("");
                      setQuotaExhaustedNotice(null);
                    }
                  }}
                  placeholder="Kod (q1) yoki nom..."
                  className="w-full h-9 rounded-lg border border-slate-700 bg-slate-900 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3 rounded-lg border text-xs font-semibold shrink-0 transition"
                style={baseBtnStyle}
              >
                Topiş
              </button>
            </form>
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className="h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
              style={chatOpen ? selectedBtnStyle : baseBtnStyle}
            >
              <MessageCircle className="h-4 w-4" />
              <span>Chat</span>
            </button>
          </div>
        </header>

        {quotaExhaustedNotice && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-100 leading-relaxed">{quotaExhaustedNotice}</p>
            <a
              href={`/pay${resolvedUid > 0 ? `?userId=${resolvedUid}` : ""}`}
              className="inline-flex h-9 items-center justify-center gap-1.5 px-4 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 transition"
              style={selectedBtnStyle}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Premium / VIP olish</span>
            </a>
          </div>
        )}

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCat("all")}
              className="h-8 px-3 rounded-lg text-xs font-semibold border transition"
              style={selectedCat === "all" ? selectedBtnStyle : baseBtnStyle}
            >
              Barçasi ({items.length})
            </button>
            {categories.map((cat) => {
              const count = items.filter((m) => m.categoryId === cat.id).length;
              const isSelected = selectedCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className="h-8 px-3 rounded-lg text-xs font-semibold border transition"
                  style={isSelected ? selectedBtnStyle : baseBtnStyle}
                >
                  {cat.name} ({count})
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">
            Yuklanmoqda...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
            Hozircha bu bo‘limda kontent mavjud emas.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((item) => {
              const epCnt = item.episodesCount || 0;
              return (
                <article
                  key={item.id}
                  onClick={() => openPlayer(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") openPlayer(item);
                  }}
                  className="group cursor-pointer overflow-hidden rounded-xl border border-slate-800 bg-slate-900/80 hover:border-blue-500/60 transition flex flex-col"
                >
                  <div className="aspect-video w-full bg-slate-800 relative flex items-center justify-center overflow-hidden">
                    {item.posterUrl && !failedPosters[item.id] ? (
                      <img
                        src={item.posterUrl}
                        alt={item.title}
                        onError={() =>
                          setFailedPosters((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 px-3 text-center">
                        <Film className="h-8 w-8 text-slate-500" />
                        <span className="text-[11px] font-medium text-slate-400 line-clamp-1">
                          {item.title}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-slate-950/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <span
                        className="h-11 w-11 rounded-full flex items-center justify-center shadow-lg border"
                        style={selectedBtnStyle}
                      >
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute top-2.5 left-2.5 rounded-md bg-slate-950/90 border border-slate-700 px-2 py-0.5 text-[11px] font-mono font-semibold text-blue-300">
                      {item.code}
                    </span>
                    {epCnt > 0 && (
                      <span className="absolute bottom-2.5 right-2.5 rounded-md bg-slate-950/85 border border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-200">
                        {epCnt} qism
                      </span>
                    )}
                    {item.posterUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePosterItem(item);
                        }}
                        title="Rasmni to‘liq ochish"
                        className="absolute top-2.5 right-2.5 h-7 w-7 rounded-md bg-slate-950/80 border border-slate-700 text-slate-200 hover:text-white flex items-center justify-center transition"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="p-3 space-y-2.5">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-sm font-semibold text-white line-clamp-1">
                        {item.title}
                      </h2>
                      <p className="text-[11px] text-slate-400 line-clamp-1">
                        {item.year} · {item.quality} · {item.code}
                      </p>
                      <p className="text-[11px] text-slate-300/90 line-clamp-2 leading-relaxed">
                        {item.description?.trim() || "Tavsif qöşilmagan."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPlayer(item);
                        }}
                        className="flex-1 h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                        style={selectedBtnStyle}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Oçiş</span>
                      </button>
                      {(item.videoDownloadUrl || item.posterDownloadUrl) && (
                        <a
                          href={item.videoDownloadUrl || item.posterDownloadUrl || "#"}
                          download
                          onClick={(e) => e.stopPropagation()}
                          title={item.videoDownloadUrl ? "Videoni yuklab oliş (galereyaga)" : "Rasmni yuklab oliş (galereyaga)"}
                          className="h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1 transition"
                          style={baseBtnStyle}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Yuklaş</span>
                        </a>
                      )}
                      {item.watchDirectUrl && (
                        <a
                          href={item.watchDirectUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title="Telegram botda oçiş"
                          className="h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center transition"
                          style={baseBtnStyle}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Video Player Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closePlayer}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-[#0F172A] overflow-hidden shadow-2xl max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-blue-600/20 border border-blue-500/40 px-1.5 py-0.5 text-[11px] font-mono text-blue-300">
                    {activeItem.code}
                  </span>
                  <h3 className="text-sm font-semibold text-white truncate">
                    {activeItem.title}
                    {activeEpisode
                      ? ` · ${activeEpisode.season}-fasl ${activeEpisode.episodeNumber}-qism`
                      : ""}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closePlayer}
                className="h-8 w-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-black aspect-video w-full relative flex items-center justify-center">
              {currentStreamUrl && !videoError ? (
                <video
                  key={currentStreamUrl}
                  src={currentStreamUrl}
                  poster={!failedPosters[activeItem.id] ? activeItem.posterUrl || undefined : undefined}
                  controls
                  playsInline
                  autoPlay
                  onError={handleVideoError}
                  className="h-full w-full"
                />
              ) : (
                <div className="p-6 text-center space-y-3 max-w-md">
                  <Film className="h-10 w-10 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {videoError || "Uşbu kontent uçun video topilmadi."}
                  </p>
                  {currentTelegramUrl && (
                    <a
                      href={currentTelegramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border text-xs font-semibold transition"
                      style={selectedBtnStyle}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Telegram botda tomoşa qiliş
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  {activeItem.year} · {activeItem.quality}
                  {activeEpisode?.title &&
                  activeEpisode.title !== `${activeEpisode.episodeNumber}-qism`
                    ? ` · ${activeEpisode.title}`
                    : ""}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {currentDownloadUrl && (
                    <a
                      href={currentDownloadUrl}
                      download
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold transition"
                      style={selectedBtnStyle}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Videoni yuklaş (galereyaga)</span>
                    </a>
                  )}
                  {currentPosterDownloadUrl && (
                    <a
                      href={currentPosterDownloadUrl}
                      download
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold transition"
                      style={baseBtnStyle}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Rasmni yuklaş</span>
                    </a>
                  )}
                  {currentTelegramUrl && (
                    <a
                      href={currentTelegramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Botda oçiş
                    </a>
                  )}
                </div>
              </div>

              {activeSeasons.length > 0 && (
                <div className="space-y-3 border-t border-slate-800 pt-3">
                  {activeSeasons.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeSeasons.map((sn) => (
                        <button
                          key={sn}
                          type="button"
                          onClick={() => {
                            setActiveSeason(sn);
                            const first = (activeItem.episodes || []).find(
                              (e) => e.season === sn
                            );
                            if (first) setActiveEpisode(first);
                          }}
                          className="h-7 px-2.5 rounded-md text-xs font-semibold border transition"
                          style={activeSeason === sn ? selectedBtnStyle : baseBtnStyle}
                        >
                          {sn}-fasl
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {activeSeasonEpisodes.map((ep) => {
                      const isSelected = activeEpisode?.id === ep.id;
                      const label =
                        ep.title && ep.title !== `${ep.episodeNumber}-qism`
                          ? `${ep.episodeNumber}. ${ep.title}`
                          : `${ep.episodeNumber}-qism`;
                      return (
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => {
                            setActiveEpisode(ep);
                            setVideoError(null);
                          }}
                          className="px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition truncate"
                          style={isSelected ? selectedBtnStyle : baseBtnStyle}
                          title={label}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeItem.description && (
                <p className="text-xs text-slate-400 leading-relaxed">
                  {activeItem.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Poster Lightbox with Gallery Download */}
      {activePosterItem && activePosterItem.posterUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePosterItem(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0F172A] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white truncate">
                  {activePosterItem.title}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {activePosterItem.code} · {activePosterItem.year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePosterItem(null)}
                className="h-8 w-8 rounded-lg hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={activePosterItem.posterUrl}
                alt={activePosterItem.title}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800">
              <p className="text-xs text-slate-300 line-clamp-2 flex-1 min-w-[180px]">
                {activePosterItem.description?.trim() || "Tavsif qöşilmagan."}
              </p>
              <a
                href={activePosterItem.posterDownloadUrl || `${activePosterItem.posterUrl}?download=1`}
                download
                className="h-9 px-4 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition"
                style={selectedBtnStyle}
              >
                <Download className="h-4 w-4" />
                <span>Rasmni yuklab oliş (galereyaga)</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Floating Safe Q&A Chat Drawer */}
      {chatOpen && (
        <div className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl flex flex-col overflow-hidden max-h-[65vh]">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800 bg-slate-900/90">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-blue-400" />
              <span className="text-xs font-semibold text-white">
                Savol-javob çati
              </span>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="h-7 w-7 rounded-md hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`max-w-[88%] rounded-xl px-3 py-2 leading-relaxed ${
                  msg.role === "user"
                    ? "ml-auto border"
                    : "mr-auto bg-slate-800 text-slate-200 border border-slate-700/60"
                }`}
                style={msg.role === "user" ? baseBtnStyle : undefined}
              >
                {msg.text}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleChatSubmit}
            className="flex items-center gap-2 p-2.5 border-t border-slate-800 bg-slate-900/60"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Savol yoki q1 kodi..."
              className="flex-1 h-9 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={chatSending || !chatInput.trim()}
              className="h-9 w-9 rounded-lg border disabled:opacity-50 flex items-center justify-center shrink-0 transition"
              style={selectedBtnStyle}
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
