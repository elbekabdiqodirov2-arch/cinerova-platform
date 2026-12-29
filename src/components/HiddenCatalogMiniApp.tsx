import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckSquare,
  ChevronRight,
  Crown,
  Download,
  ExternalLink,
  Film,
  LayoutGrid,
  List,
  Lock,
  Maximize2,
  Menu,
  Play,
  Search,
  Send,
  Square,
  Trash2,
  X,
} from "lucide-react";
import heroCinemaBackdrop from "../assets/images/maxfiy_cinema_hero_1797929800513.jpg";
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
  fileSizeBytes?: number | null;
  isOver20Mb?: boolean;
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
  fileSizeBytes?: number | null;
  isOver20Mb?: boolean;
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

type SortMode = "newest" | "title" | "year";
type ViewMode = "grid" | "list";

function formatTimerMMSS(totalMs: number): string {
  const sec = Math.max(0, Math.floor(totalMs / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatFileSizeMb(bytes?: number | null): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) return null;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
}

export function HiddenCatalogMiniApp() {
  const palette = useMemo(() => getDailyWebPalette(Date.now()), []);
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
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});
  const [heroPosterFailed, setHeroPosterFailed] = useState(false);

  // 25-minute auto-close session timer
  const [sessionDeadlineMs, setSessionDeadlineMs] = useState<number>(
    () => Date.now() + 25 * 60 * 1000
  );
  const [remainingMs, setRemainingMs] = useState<number>(25 * 60 * 1000);
  const [sessionLocked, setSessionLocked] = useState(false);

  // Daily search quota & staff-only cross-navigation flag
  const [searchQuota, setSearchQuota] = useState<SearchQuotaState | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [quotaExhaustedNotice, setQuotaExhaustedNotice] = useState<string | null>(null);

  const [activeItem, setActiveItem] = useState<HiddenCatalogItem | null>(null);
  const [activeSeason, setActiveSeason] = useState<number>(1);
  const [activeEpisode, setActiveEpisode] = useState<HiddenEpisodeItem | null>(null);
  const [activePosterItem, setActivePosterItem] = useState<HiddenCatalogItem | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Staff delete & multi-select state (auth token held strictly in memory, never localStorage)
  const [manageToken] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const qs = new URLSearchParams(window.location.search);
    return qs.get("ht") || "";
  });
  const [canManage, setCanManage] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: "movies"; ids: string[]; label: string }
    | { kind: "episode"; episode: HiddenEpisodeItem; movieId: string }
    | null
  >(null);
  const [actionToast, setActionToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [sendingChatKey, setSendingChatKey] = useState<string | null>(null);
  const [sentChatKeys, setSentChatKeys] = useState<Record<string, boolean>>({});

  const showActionToast = (kind: "ok" | "err", text: string) => {
    setActionToast({ kind, text });
    window.setTimeout(() => setActionToast(null), 3500);
  };

  const buildAuthHeaders = (extra?: Record<string, string>): Record<string, string> => {
    const headers: Record<string, string> = { ...(extra || {}) };
    if (manageToken) headers["x-hidden-token"] = manageToken;
    const initData = (window as unknown as { Telegram?: { WebApp?: { initData?: string } } })
      .Telegram?.WebApp?.initData;
    if (initData) headers["x-tg-init-data"] = initData;
    return headers;
  };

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
    // Remove short-lived management token from URL bar immediately after capturing in memory
    if (typeof window !== "undefined" && manageToken) {
      const url = new URL(window.location.href);
      if (url.searchParams.has("ht")) {
        url.searchParams.delete("ht");
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      }
    }
  }, [manageToken]);

  useEffect(() => {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
    } catch {
      // Ignore outside Telegram WebView
    }
    let active = true;
    const qs = resolvedUid > 0 ? `?uid=${encodeURIComponent(String(resolvedUid))}` : "";
    fetch(`/api/hidden/catalog${qs}`, { headers: buildAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setItems(Array.isArray(data.items) ? data.items : []);
        if (typeof data.botUsername === "string") setBotUsername(data.botUsername);
        if (data.sessionExpired) {
          setSessionLocked(true);
          setRemainingMs(0);
          setSessionDeadlineMs(Date.now());
          try {
            window.Telegram?.WebApp?.close?.();
          } catch {
            // Ignore outside Telegram WebView
          }
          return;
        }
        if (typeof data.sessionExpiresAt === "number" && data.sessionExpiresAt > 0) {
          setSessionDeadlineMs(data.sessionExpiresAt);
          setRemainingMs(Math.max(0, data.sessionExpiresAt - Date.now()));
        } else if (typeof data.sessionTimeoutMs === "number" && data.sessionTimeoutMs > 0) {
          setSessionDeadlineMs(Date.now() + data.sessionTimeoutMs);
          setRemainingMs(data.sessionTimeoutMs);
        }
        if (data.searchQuota && typeof data.searchQuota === "object") {
          setSearchQuota(data.searchQuota as SearchQuotaState);
        }
        setIsStaff(Boolean(data.isStaff || data.searchQuota?.isStaff));
        setCanManage(Boolean(data.canManage));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resolvedUid, manageToken]);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || deleteBusy) return;
    setDeleteBusy(true);
    try {
      if (confirmDelete.kind === "movies") {
        const ids = confirmDelete.ids;
        const resp =
          ids.length === 1
            ? await fetch(`/api/hidden/movies/${encodeURIComponent(ids[0])}`, {
                method: "DELETE",
                headers: buildAuthHeaders(),
              })
            : await fetch("/api/hidden/movies/bulk-delete", {
                method: "POST",
                headers: buildAuthHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({ ids }),
              });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.ok) {
          showActionToast("err", data?.error || "Öçirib bölmadi.");
          return;
        }
        const deleted = new Set<string>(Array.isArray(data.deletedIds) ? data.deletedIds : ids);
        setItems((prev) => prev.filter((m) => !deleted.has(m.id)));
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const d of deleted) next.delete(d);
          return next;
        });
        if (activeItem && deleted.has(activeItem.id)) {
          setActiveItem(null);
          setActiveEpisode(null);
        }
        if (deleted.size === 0) {
          showActionToast("err", "Heç qaysi film öçirilmadi (himoyalangan bölişi mumkin).");
        } else {
          const skipped = Array.isArray(data.skippedLockedIds) ? data.skippedLockedIds.length : 0;
          showActionToast(
            "ok",
            skipped > 0
              ? `${deleted.size} ta öçirildi (${skipped} ta qulflangan qoldi).`
              : `${deleted.size} ta film platformadan öçirildi.`
          );
        }
        setConfirmDelete(null);
      } else {
        const { episode, movieId } = confirmDelete;
        const resp = await fetch(`/api/hidden/episodes/${encodeURIComponent(episode.id)}`, {
          method: "DELETE",
          headers: buildAuthHeaders(),
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.ok) {
          showActionToast("err", data?.error || "Qismni öçirib bölmadi.");
          return;
        }
        setItems((prev) =>
          prev.map((m) => {
            if (m.id !== movieId) return m;
            const nextEps = (m.episodes || []).filter((e) => e.id !== episode.id);
            return { ...m, episodes: nextEps, episodesCount: nextEps.length };
          })
        );
        setActiveItem((prev) => {
          if (!prev || prev.id !== movieId) return prev;
          const nextEps = (prev.episodes || []).filter((e) => e.id !== episode.id);
          return { ...prev, episodes: nextEps, episodesCount: nextEps.length };
        });
        if (activeEpisode?.id === episode.id) {
          setActiveEpisode(null);
        }
        showActionToast("ok", `${episode.episodeNumber}-qism öçirildi.`);
        setConfirmDelete(null);
      }
    } catch {
      showActionToast("err", "Tarmoq xatoligi — qayta urinib köring.");
    } finally {
      setDeleteBusy(false);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const left = Math.max(0, sessionDeadlineMs - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        setSessionLocked(true);
        setActiveItem(null);
        setActiveEpisode(null);
        setActivePosterItem(null);
        try {
          window.Telegram?.WebApp?.close?.();
        } catch {
          // Ignore outside Telegram WebView
        }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionDeadlineMs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (activePosterItem) setActivePosterItem(null);
      else if (activeItem) closePlayer();
      else if (chatOpen) setChatOpen(false);
      else if (mobileNavOpen) setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePosterItem, activeItem, chatOpen, mobileNavOpen]);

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
              `Bugungi maxfiy qidiruv limitingiz (${data.limit} ta) tugadi. Limitni oşiriş uçun Premium (50/kun) yoki VIP (250/kun) tarifni tanlang.`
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

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = (appliedQuery || (resolvedUid <= 0 ? query : "")).trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedCat !== "all" && item.categoryId !== selectedCat) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
    if (sortMode === "title") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortMode === "year") {
      return [...list].sort((a, b) => (b.year || 0) - (a.year || 0));
    }
    return list;
  }, [items, selectedCat, appliedQuery, query, resolvedUid, sortMode]);

  const featuredItem = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((m) => m.posterUrl && !failedPosters[m.id]) || items[0];
  }, [items, failedPosters]);

  const totalEpisodes = useMemo(
    () => items.reduce((sum, m) => sum + (m.episodesCount || 0), 0),
    [items]
  );

  const heroImageSrc =
    featuredItem?.posterUrl && !heroPosterFailed && !failedPosters[featuredItem.id]
      ? featuredItem.posterUrl
      : heroCinemaBackdrop;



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

  const currentFileSizeBytes = activeEpisode
    ? activeEpisode.fileSizeBytes ?? null
    : activeItem?.fileSizeBytes ?? null;

  const currentIsOver20Mb = activeEpisode
    ? Boolean(activeEpisode.isOver20Mb)
    : Boolean(activeItem?.isOver20Mb);

  const currentStreamUrl = currentIsOver20Mb
    ? null
    : activeEpisode
      ? activeEpisode.videoStreamUrl
      : activeItem?.videoStreamUrl || null;

  const currentDownloadUrl = currentIsOver20Mb
    ? null
    : activeEpisode
      ? activeEpisode.videoDownloadUrl ||
        (activeEpisode.videoStreamUrl ? `${activeEpisode.videoStreamUrl}?download=1` : null)
      : activeItem?.videoDownloadUrl ||
        (activeItem?.videoStreamUrl ? `${activeItem.videoStreamUrl}?download=1` : null);

  const currentPosterDownloadUrl =
    activeItem?.posterDownloadUrl ||
    (activeItem?.posterUrl ? `${activeItem.posterUrl}?download=1` : null);

  const currentSendKey = activeItem ? `${activeItem.id}:${activeEpisode?.id || "movie"}` : "";

  const handleSendToBotChat = async (item: HiddenCatalogItem, episode?: HiddenEpisodeItem) => {
    const key = `${item.id}:${episode?.id || "movie"}`;
    if (sendingChatKey === key) return;
    setSendingChatKey(key);
    try {
      const resp = await fetch("/api/hidden/send-to-chat", {
        method: "POST",
        headers: buildAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          movieId: item.id,
          episodeId: episode?.id,
          userId: resolvedUid > 0 ? resolvedUid : undefined,
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.ok) {
        if (data?.reason === "session_expired") {
          setSessionLocked(true);
          try {
            window.Telegram?.WebApp?.close?.();
          } catch {
            // ignore
          }
          return;
        }
        showActionToast("err", data?.error || "Botga yuborib bölmadi.");
        return;
      }
      setSentChatKeys((prev) => ({ ...prev, [key]: true }));
      const label = episode
        ? `«${item.title}» (${episode.episodeNumber}-qism)`
        : `«${item.title}»`;
      showActionToast(
        "ok",
        data.sentMode === "video"
          ? `${label} botga yuborildi!`
          : `${label} ma’lumoti botga yuborildi.`
      );
    } catch {
      showActionToast("err", "Tarmoq xatoligi — qayta urinib köring.");
    } finally {
      setSendingChatKey((prev) => (prev === key ? null : prev));
    }
  };

  const botHomeUrl = botUsername ? `https://t.me/${botUsername}?start=maxfiy` : null;
  const arenaUrl = `/arena${resolvedUid > 0 ? `?uid=${resolvedUid}` : ""}`;

  useEffect(() => {
    if (currentIsOver20Mb) {
      setVideoError(null);
      return;
    }
    if (!currentStreamUrl) {
      setVideoError(activeItem ? "Uşbu kontentga hozirça video fayl biriktirilmagan." : null);
      return;
    }
    setVideoError(null);
  }, [currentStreamUrl, activeItem, currentIsOver20Mb]);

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
    setChatMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text }]);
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

  const refreshCatalog = async () => {
    const qs = resolvedUid > 0 ? `?uid=${encodeURIComponent(String(resolvedUid))}` : "";
    const resp = await fetch(`/api/hidden/catalog${qs}`);
    if (!resp.ok) return;
    const data = await resp.json();
    if (Array.isArray(data.categories)) setCategories(data.categories);
    if (Array.isArray(data.items)) setItems(data.items);
    setHeroPosterFailed(false);
  };

  // Subtle non-yellow seasonal accent color from daily palette with crisp contrast
  const primaryAccentStyle = {
    backgroundColor: palette.baseBg,
    borderColor: palette.baseBorder,
    color: palette.baseText,
  };

  const quotaLabel = searchQuota
    ? searchQuota.isStaff
      ? "Çeksiz"
      : `${searchQuota.remaining}/${searchQuota.limit}`
    : "Oçiq";

  if (sessionLocked) {
    return (
      <div className="min-h-screen bg-[#05070B] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0D111A] p-8 text-center space-y-5">
          <div className="mx-auto h-12 w-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            <Lock className="h-5 w-5 text-amber-300" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-bold text-white">
              Maxfiy sessiya yopildi
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Xavfsizlik uçun maxfiy platforma 25 daqiqadan söng avtomatik yopildi. Davom etiş uçun Telegram botda{" "}
              <code className="font-mono text-slate-200">/maxfiy</code> buyruğini qayta yuboring.
            </p>
          </div>
          {botHomeUrl && (
            <a
              href={botHomeUrl}
              className="inline-flex h-11 items-center justify-center gap-2 px-6 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
              style={primaryAccentStyle}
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
    <div id="top" className="relative min-h-screen bg-[#05070B] text-slate-100 flex flex-col">
      {/* Clean dark canvas without holiday overlays inside /maxfiy */}
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-white/10 bg-[#05070B]/75 backdrop-blur-md">
        <div className="mx-auto h-full max-w-[1360px] px-5 sm:px-8 lg:px-10 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CINEROVA
          </a>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#top"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Bosh sahifa
            </a>
            <a
              href="#katalog"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Katalog
            </a>
            {categories.length > 0 && (
              <a
                href="#bolimlar"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Bölimlar
              </a>
            )}
            {isStaff && (
              <a
                href={arenaUrl}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Öyin va Çat
              </a>
            )}
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Yordamçi
            </button>
          </nav>

          {/* Zone 3: Mobile menu trigger only (movies added strictly via Telegram bot) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Menyuni oçiş"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden h-10 w-10 rounded-lg border border-white/10 text-slate-200 hover:bg-white/5 flex items-center justify-center shrink-0"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileNavOpen && (
          <div className="md:hidden border-b border-white/10 bg-[#0A0E16] px-5 py-4 flex flex-col gap-3 text-sm text-slate-200">
            <a href="#top" onClick={() => setMobileNavOpen(false)} className="py-1.5 hover:text-white">
              Bosh sahifa
            </a>
            <a href="#katalog" onClick={() => setMobileNavOpen(false)} className="py-1.5 hover:text-white">
              Katalog
            </a>
            {categories.length > 0 && (
              <a href="#bolimlar" onClick={() => setMobileNavOpen(false)} className="py-1.5 hover:text-white">
                Bölimlar
              </a>
            )}
            {isStaff && (
              <a href={arenaUrl} className="py-1.5 hover:text-white">
                Öyin va Çat
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setChatOpen(true);
              }}
              className="py-1.5 text-left hover:text-white"
            >
              AI Yordamçi
            </button>
          </div>
        )}
      </header>

      {/* Full-Width Cinematic Hero Showcase */}
      <section className="relative z-10 w-full min-h-[460px] lg:min-h-[560px] flex items-end overflow-hidden border-b border-white/10">
        <img
          src={heroImageSrc}
          alt={featuredItem ? featuredItem.title : "CINEROVA kino zali"}
          referrerPolicy="no-referrer"
          onError={() => setHeroPosterFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#05070B]/88 via-[#05070B]/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#05070B]/85 via-[#05070B]/35 to-transparent"
        />
        <div aria-hidden="true" className="hidden" />

        <div className="relative z-10 w-full mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 pt-24 pb-12 lg:pb-16">
          <div className="max-w-2xl space-y-5">
            <p className="text-xs sm:text-sm font-medium text-slate-300 tracking-wide flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>Maxfiy kino zali</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="tabular-nums">{formatTimerMMSS(remainingMs)}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Qidiruv: {quotaLabel}</span>
              {featuredItem && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="font-mono text-slate-200">{featuredItem.code}</span>
                </>
              )}
            </p>

            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08]"
              style={{
                fontSize: "clamp(2.25rem, 4.4vw, 3.75rem)",
                textWrap: "balance",
              }}
            >
              {featuredItem
                ? featuredItem.title
                : "Maxfiy katalog va şaxsiy kino platformasi"}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {featuredItem?.description?.trim()
                ? featuredItem.description.trim()
                : "Yaşirilgan filmlar va seriallarni bir joyda tomoşa qiling hamda q-kodlar orqali tez toping. Yangi kontentlar faqat Telegram botdagi maxfiy bölim orqali qo‘şiladi."}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {featuredItem ? (
                <button
                  type="button"
                  onClick={() => openPlayer(featuredItem)}
                  className="seasonal-btn h-11 px-6 rounded-lg border text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                  style={primaryAccentStyle}
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Tomoşa qiliş</span>
                </button>
              ) : (
                botHomeUrl && (
                  <a
                    href={botHomeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="seasonal-btn h-11 px-6 rounded-lg border text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={primaryAccentStyle}
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Botga ötiş</span>
                  </a>
                )
              )}

              <a
                href="#katalog"
                className="seasonal-btn h-11 px-5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/15 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Katalogni köriş</span>
                <ChevronRight className="h-4 w-4" />
              </a>

              {botHomeUrl && (
                <a
                  href={botHomeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 px-4 rounded-lg text-sm font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Telegram bot</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Key Numbers Strip Below Hero */}
      <section className="relative z-10 border-b border-white/10 bg-[#080B12]/72 backdrop-blur-sm">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-6 space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-400">Jami kontent</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {items.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Yaşirin bölimlar</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {categories.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Serial qismlari</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {totalEpisodes}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Qolgan sessiya vaqti</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                {formatTimerMMSS(remainingMs)}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem("googleQuery") as HTMLInputElement | null;
              const q = input?.value?.trim() || "";
              const target = q
                ? `https://www.google.com/search?q=${encodeURIComponent(q)}&safe=off`
                : "https://www.google.com/?safe=off";
              window.open(target, "_blank", "noopener,noreferrer");
            }}
            className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2.5"
          >
            <input
              name="googleQuery"
              type="search"
              placeholder="Google qidiruv (çeklovsiz — nima yozsangiz öşa çiqadi)..."
              className="flex-1 h-10 px-3.5 rounded-lg bg-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/40"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Search className="h-4 w-4" />
              Google
            </button>
            <a
              href="https://www.google.com/?safe=off"
              target="_blank"
              rel="noreferrer"
              className="h-10 px-3.5 rounded-lg border border-white/20 text-xs sm:text-sm font-medium text-white hover:bg-white/10 whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Oçiş
            </a>
          </form>
        </div>
      </section>

      {/* Main Website Content */}
      <main className="relative z-10 flex-1 w-full mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-10 lg:py-14 space-y-12">
        {/* Search & Filter Toolbar */}
        <section id="katalog" className="space-y-6 scroll-mt-24">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Katalog
              </h2>
              <p className="text-sm text-slate-400">
                Film kodi (<span className="font-mono text-slate-200">q1, q2...</span>) yoki nomi böyiça qidiring.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
              <form
                onSubmit={(e) => void handleSearchSubmit(e)}
                className="flex items-center gap-2 flex-1 sm:w-[340px]"
              >
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                    placeholder="Kod (q1) yoki kino nomi..."
                    className="w-full h-11 rounded-lg border border-white/10 bg-[#0D121D] pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-white/30"
                  />
                </div>
                <button
                  type="submit"
                  className="seasonal-btn h-11 px-4 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white shrink-0 transition-colors cursor-pointer"
                >
                  <span>Topiş</span>
                </button>
              </form>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Saralaş"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="h-11 rounded-lg border border-white/10 bg-[#0D121D] px-3 text-sm text-slate-200 focus:outline-none focus:border-white/30"
                >
                  <option value="newest">Saralaş: Yangi</option>
                  <option value="title">Saralaş: Nomi</option>
                  <option value="year">Saralaş: Yili</option>
                </select>

                <div className="flex items-center p-1 rounded-lg bg-[#0D121D] border border-white/10">
                  <button
                    type="button"
                    aria-label="Katak körinişi"
                    onClick={() => setViewMode("grid")}
                    className={`h-9 w-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                      viewMode === "grid"
                        ? "bg-white/15 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Röyxat körinişi"
                    onClick={() => setViewMode("list")}
                    className={`h-9 w-9 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                      viewMode === "list"
                        ? "bg-white/15 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>

                {canManage && items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectMode((prev) => {
                        if (prev) setSelectedIds(new Set());
                        return !prev;
                      });
                    }}
                    className={`h-11 px-3.5 rounded-lg border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectMode
                        ? "border-rose-500/60 bg-rose-500/20 text-rose-100"
                        : "border-white/15 bg-white/5 hover:bg-white/10 text-slate-200"
                    }`}
                  >
                    <CheckSquare className="h-4 w-4" />
                    <span>{selectMode ? "Bekor qiliş" : "Tanlab öçiriş"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {canManage && selectMode && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-semibold text-white tabular-nums">
                  {selectedIds.size} ta tanlandi
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const allVisible = filtered.map((m) => m.id);
                    const everySelected =
                      allVisible.length > 0 && allVisible.every((id) => selectedIds.has(id));
                    if (everySelected) {
                      setSelectedIds(new Set());
                    } else {
                      setSelectedIds(new Set(allVisible));
                    }
                  }}
                  className="text-xs font-medium text-slate-200 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  {filtered.length > 0 && filtered.every((m) => selectedIds.has(m.id))
                    ? "Tanlovni tozalaş"
                    : `Hammasini tanlaş (${filtered.length})`}
                </button>
              </div>
              <button
                type="button"
                disabled={selectedIds.size === 0 || deleteBusy}
                onClick={() =>
                  setConfirmDelete({
                    kind: "movies",
                    ids: Array.from(selectedIds),
                    label: `${selectedIds.size} ta tanlangan filmni`,
                  })
                }
                className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Tanlanganlarni öçiriş</span>
              </button>
            </div>
          )}

          {quotaExhaustedNotice && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-amber-100 leading-relaxed">{quotaExhaustedNotice}</p>
              <a
                href={`/pay${resolvedUid > 0 ? `?userId=${resolvedUid}` : ""}`}
                className="inline-flex h-10 items-center justify-center gap-2 px-5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
                style={primaryAccentStyle}
              >
                <Crown className="h-4 w-4" />
                <span>Premium / VIP oliş</span>
              </a>
            </div>
          )}

          {/* Category Filter Tabs */}
          {categories.length > 0 && (
            <div
              id="bolimlar"
              className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/10 scroll-mt-24"
            >
              <button
                type="button"
                onClick={() => setSelectedCat("all")}
                className={`h-10 px-4 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCat === "all"
                    ? ""
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
                style={selectedCat === "all" ? primaryAccentStyle : undefined}
              >
                Barçasi <span className="tabular-nums opacity-75">({items.length})</span>
              </button>
              {categories.map((cat) => {
                const count = items.filter((m) => m.categoryId === cat.id).length;
                const isSelected = selectedCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCat(cat.id)}
                    className={`h-10 px-4 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? ""
                        : "text-slate-300 hover:text-white hover:bg-white/5"
                    }`}
                    style={isSelected ? primaryAccentStyle : undefined}
                  >
                    {cat.name} <span className="tabular-nums opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Catalog Results */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-video w-full rounded-xl bg-white/5" />
                  <div className="h-4 w-2/3 rounded bg-white/5" />
                  <div className="h-3 w-1/2 rounded bg-white/5" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0B0F18] px-6 py-16 text-center space-y-5">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-white/5 flex items-center justify-center">
                <Film className="h-7 w-7 text-slate-400" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="font-display text-xl font-semibold text-white">
                  {appliedQuery || query.trim()
                    ? "Heç narsa topilmadi"
                    : "Hozirça bu bölimda kontent yöq"}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {appliedQuery || query.trim()
                    ? "Boşqa q-kod yoki kino nomini kiritib köring."
                    : "Filmlar va seriallar faqat Telegram botdagi maxfiy bölim orqali qo‘şiladi."}
                </p>
              </div>
              {botHomeUrl && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <a
                    href={botHomeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-11 px-5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Botga ötiş</span>
                  </a>
                </div>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pt-2">
              {filtered.map((item) => {
                const epCnt = item.episodesCount || 0;
                const catName = categoryNameMap.get(item.categoryId);
                const isChecked = selectedIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    onClick={() => {
                      if (canManage && selectMode) toggleSelectId(item.id);
                      else openPlayer(item);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        if (canManage && selectMode) toggleSelectId(item.id);
                        else openPlayer(item);
                      }
                    }}
                    className={`group cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-xl transition-all ${
                      isChecked ? "ring-2 ring-rose-500 bg-rose-950/15 p-1.5 -m-1.5" : ""
                    }`}
                  >
                    <div className="aspect-video w-full rounded-xl bg-[#101622] relative overflow-hidden flex items-center justify-center">
                      {item.posterUrl && !failedPosters[item.id] ? (
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedPosters((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-br from-[#161E2E] to-[#0B0F18] flex flex-col items-center justify-center gap-2 px-4 text-center">
                          <Film className="h-8 w-8 text-slate-500" />
                          <span className="text-xs font-medium text-slate-400 line-clamp-1">
                            {item.title}
                          </span>
                        </div>
                      )}

                      {canManage && selectMode && (
                        <span
                          className={`absolute top-2.5 left-2.5 h-8 w-8 rounded-lg flex items-center justify-center shadow-lg ${
                            isChecked
                              ? "bg-rose-600 text-white"
                              : "bg-black/75 text-white border border-white/30"
                          }`}
                        >
                          {isChecked ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </span>
                      )}

                      {!(canManage && selectMode) && (
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span
                            className="h-12 w-12 rounded-full flex items-center justify-center shadow-lg"
                            style={primaryAccentStyle}
                          >
                            <Play className="h-5 w-5 fill-current ml-0.5" />
                          </span>
                        </div>
                      )}

                      {item.posterUrl && !failedPosters[item.id] && !(canManage && selectMode) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePosterItem(item);
                          }}
                          title="Rasmni töliq oçiş"
                          aria-label="Rasmni töliq oçiş"
                          className="absolute top-2.5 right-2.5 h-8 w-8 rounded-lg bg-black/65 text-slate-200 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="pt-3.5 flex-1 flex flex-col gap-1.5">
                      <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                        <span className="font-mono text-slate-200">{item.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.quality}</span>
                        {epCnt > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{epCnt} qism</span>
                          </>
                        )}
                        {item.isOver20Mb && formatFileSizeMb(item.fileSizeBytes) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300">{formatFileSizeMb(item.fileSizeBytes)}</span>
                          </>
                        )}
                      </p>

                      <h3 className="font-display text-base font-semibold text-white line-clamp-1 group-hover:text-slate-200 transition-colors">
                        {item.title}
                      </h3>

                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed flex-1">
                        {item.description?.trim() || (catName ? `${catName} bölimi kontenti.` : "Tavsif qöşilmagan.")}
                      </p>

                      <div className="flex items-center gap-3 pt-2 mt-1 border-t border-white/10 text-xs font-medium">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPlayer(item);
                          }}
                          className="inline-flex items-center gap-1.5 text-white hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{item.isOver20Mb ? "Rasm" : "Oçiş"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleSendToBotChat(item);
                          }}
                          disabled={sendingChatKey === `${item.id}:movie`}
                          className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>
                            {sendingChatKey === `${item.id}:movie`
                              ? "Yuborilmoqda..."
                              : sentChatKeys[`${item.id}:movie`]
                                ? "Yuborildi"
                                : "Botda oçiş"}
                          </span>
                        </button>
                        {(item.videoDownloadUrl || item.posterDownloadUrl) && (
                          <a
                            href={item.videoDownloadUrl || item.posterDownloadUrl || "#"}
                            download
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-white transition-colors whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Yuklaş</span>
                          </a>
                        )}
                        {canManage && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDelete({
                                kind: "movies",
                                ids: [item.id],
                                label: `«${item.title}» (${item.code}) filmini`,
                              });
                            }}
                            title="Filmni öçiriş"
                            className="ml-auto inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Öçiriş</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-white/10 border-t border-b border-white/10">
              {filtered.map((item) => {
                const epCnt = item.episodesCount || 0;
                const isChecked = selectedIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    onClick={() => {
                      if (canManage && selectMode) toggleSelectId(item.id);
                      else openPlayer(item);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        if (canManage && selectMode) toggleSelectId(item.id);
                        else openPlayer(item);
                      }
                    }}
                    className={`group py-5 flex flex-col sm:flex-row sm:items-center gap-5 cursor-pointer transition-colors ${
                      isChecked ? "bg-rose-950/20 px-3 -mx-3 rounded-xl" : "hover:bg-white/[0.02]"
                    }`}
                  >
                    {canManage && selectMode && (
                      <span className="shrink-0 text-rose-400">
                        {isChecked ? (
                          <CheckSquare className="h-5 w-5" />
                        ) : (
                          <Square className="h-5 w-5 text-slate-400" />
                        )}
                      </span>
                    )}
                    <div className="aspect-video w-full sm:w-52 shrink-0 rounded-xl bg-[#101622] relative overflow-hidden flex items-center justify-center">
                      {item.posterUrl && !failedPosters[item.id] ? (
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedPosters((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <Film className="h-7 w-7 text-slate-500" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 tabular-nums">
                        <span className="font-mono text-slate-200">{item.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.quality}</span>
                        {epCnt > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{epCnt} qism</span>
                          </>
                        )}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-white truncate">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-400 line-clamp-2 max-w-2xl leading-relaxed">
                        {item.description?.trim() || "Tavsif qöşilmagan."}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleSendToBotChat(item);
                        }}
                        disabled={sendingChatKey === `${item.id}:movie`}
                        className="h-10 px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap disabled:opacity-60"
                        style={primaryAccentStyle}
                      >
                        <Send className="h-4 w-4" />
                        <span>
                          {sendingChatKey === `${item.id}:movie`
                            ? "Yuborilmoqda..."
                            : sentChatKeys[`${item.id}:movie`]
                              ? "Yuborildi"
                              : "Botda oçiş"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPlayer(item);
                        }}
                        className="h-10 px-4 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>{item.isOver20Mb ? "Rasm" : "Oçiş"}</span>
                      </button>
                      {(item.videoDownloadUrl || item.posterDownloadUrl) && (
                        <a
                          href={item.videoDownloadUrl || item.posterDownloadUrl || "#"}
                          download
                          onClick={(e) => e.stopPropagation()}
                          title="Yuklab oliş"
                          className="h-10 w-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 inline-flex items-center justify-center transition-colors"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                      )}
                      {canManage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDelete({
                              kind: "movies",
                              ids: [item.id],
                              label: `«${item.title}» (${item.code}) filmini`,
                            });
                          }}
                          title="Filmni öçiriş"
                          aria-label="Filmni öçiriş"
                          className="h-10 w-10 rounded-lg border border-rose-500/35 bg-rose-950/30 hover:bg-rose-600 text-rose-300 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Quiet Website Footer */}
      <footer className="border-t border-white/10 bg-[#080B12] mt-auto">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display text-sm font-bold text-white">CINEROVA</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Maxfiy kino platformasi</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{palette.nameUz}</span>
          </div>
          <div className="flex items-center gap-6">
            {isStaff && (
              <a href={arenaUrl} className="hover:text-white transition-colors whitespace-nowrap">
                Öyin va Çat
              </a>
            )}
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              AI Yordamçi
            </button>
            {botHomeUrl && (
              <a
                href={botHomeUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                Telegram bot
              </a>
            )}
          </div>
        </div>
      </footer>

      {/* Video Player Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closePlayer}
        >
          <div
            className="w-full max-w-4xl rounded-2xl border border-white/10 bg-[#0B0F18] overflow-hidden shadow-2xl max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
              <div className="min-w-0 flex items-center gap-3">
                <span className="font-mono text-xs text-slate-400 shrink-0">
                  {activeItem.code}
                </span>
                <h3 className="font-display text-base font-semibold text-white truncate">
                  {activeItem.title}
                  {activeEpisode
                    ? ` · ${activeEpisode.season}-fasl ${activeEpisode.episodeNumber}-qism`
                    : ""}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Yopiş"
                onClick={closePlayer}
                className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-black aspect-video w-full relative flex items-center justify-center overflow-hidden">
              {currentIsOver20Mb ? (
                <div className="relative h-full w-full flex items-center justify-center">
                  {activeItem.posterUrl && !failedPosters[activeItem.id] ? (
                    <img
                      src={activeItem.posterUrl}
                      alt={activeItem.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedPosters((prev) => ({ ...prev, [activeItem.id]: true }))
                      }
                      className="h-full w-full object-contain bg-black"
                    />
                  ) : (
                    <Film className="h-14 w-14 text-slate-600" />
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent p-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-left">
                      <p className="text-sm font-semibold text-white">
                        Katta hajmli video ({formatFileSizeMb(currentFileSizeBytes) || "20+ MB"})
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Platformada faqat rasmi körsatiladi. Tugmani bosişingiz bilan botga srazi yuboriladi.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSendToBotChat(activeItem, activeEpisode || undefined)}
                      disabled={sendingChatKey === currentSendKey}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap disabled:opacity-60"
                      style={primaryAccentStyle}
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {sendingChatKey === currentSendKey
                          ? "Yuborilmoqda..."
                          : sentChatKeys[currentSendKey]
                            ? "Botga yuborildi"
                            : "Botda oçiş"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : currentStreamUrl && !videoError ? (
                <video
                  key={currentStreamUrl}
                  src={currentStreamUrl}
                  poster={
                    !failedPosters[activeItem.id] ? activeItem.posterUrl || undefined : undefined
                  }
                  controls
                  playsInline
                  autoPlay
                  onError={handleVideoError}
                  className="h-full w-full"
                />
              ) : (
                <div className="p-8 text-center space-y-4 max-w-md">
                  <Film className="h-10 w-10 text-slate-500 mx-auto" />
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {videoError || "Uşbu kontent uçun video topilmadi."}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSendToBotChat(activeItem, activeEpisode || undefined)}
                    disabled={sendingChatKey === currentSendKey}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-60"
                    style={primaryAccentStyle}
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {sendingChatKey === currentSendKey
                        ? "Yuborilmoqda..."
                        : sentChatKeys[currentSendKey]
                          ? "Botga yuborildi"
                          : "Botda oçiş"}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div className="p-5 space-y-5 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-400">
                <span className="tabular-nums">
                  {activeItem.year} · {activeItem.quality}
                  {formatFileSizeMb(currentFileSizeBytes)
                    ? ` · ${formatFileSizeMb(currentFileSizeBytes)}`
                    : ""}
                  {activeEpisode?.title &&
                  activeEpisode.title !== `${activeEpisode.episodeNumber}-qism`
                    ? ` · ${activeEpisode.title}`
                    : ""}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSendToBotChat(activeItem, activeEpisode || undefined)}
                    disabled={sendingChatKey === currentSendKey}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    style={primaryAccentStyle}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {sendingChatKey === currentSendKey
                        ? "Yuborilmoqda..."
                        : sentChatKeys[currentSendKey]
                          ? "Botga yuborildi"
                          : "Botda oçiş"}
                    </span>
                  </button>
                  {currentDownloadUrl && (
                    <a
                      href={currentDownloadUrl}
                      download
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white transition-colors whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Videoni yuklaş (galereyaga)</span>
                    </a>
                  )}
                  {currentPosterDownloadUrl && (
                    <a
                      href={currentPosterDownloadUrl}
                      download
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white transition-colors whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Rasmni yuklaş</span>
                    </a>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: "movies",
                          ids: [activeItem.id],
                          label: `«${activeItem.title}» (${activeItem.code}) filmini`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-rose-500/40 bg-rose-950/35 hover:bg-rose-600 text-rose-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Filmni öçiriş</span>
                    </button>
                  )}
                </div>
              </div>

              {activeSeasons.length > 0 && (
                <div className="space-y-3 border-t border-white/10 pt-4">
                  {activeSeasons.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {activeSeasons.map((sn) => (
                        <button
                          key={sn}
                          type="button"
                          onClick={() => {
                            setActiveSeason(sn);
                            const first = (activeItem.episodes || []).find((e) => e.season === sn);
                            if (first) setActiveEpisode(first);
                          }}
                          className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            activeSeason === sn
                              ? ""
                              : "border border-white/10 bg-white/5 text-slate-300 hover:text-white"
                          }`}
                          style={activeSeason === sn ? primaryAccentStyle : undefined}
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
                        <div key={ep.id} className="flex items-stretch gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveEpisode(ep);
                              setVideoError(null);
                            }}
                            className={`flex-1 min-w-0 px-3 py-2.5 rounded-lg text-left text-xs font-semibold transition-colors truncate cursor-pointer ${
                              isSelected
                                ? ""
                                : "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                            }`}
                            style={isSelected ? primaryAccentStyle : undefined}
                            title={label}
                          >
                            {label}
                          </button>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  kind: "episode",
                                  episode: ep,
                                  movieId: activeItem.id,
                                })
                              }
                              title="Qismni öçiriş"
                              aria-label="Qismni öçiriş"
                              className="w-9 shrink-0 rounded-lg border border-rose-500/30 bg-rose-950/30 hover:bg-rose-600 text-rose-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeItem.description && (
                <p className="text-sm text-slate-400 leading-relaxed max-w-3xl">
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
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePosterItem(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-white/10 bg-[#0B0F18] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-white truncate">
                  {activePosterItem.title}
                </h3>
                <p className="text-xs text-slate-400 tabular-nums">
                  {activePosterItem.code} · {activePosterItem.year}
                </p>
              </div>
              <button
                type="button"
                aria-label="Yopiş"
                onClick={() => setActivePosterItem(null)}
                className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[68vh] overflow-hidden">
              <img
                src={activePosterItem.posterUrl}
                alt={activePosterItem.title}
                referrerPolicy="no-referrer"
                className="max-h-[68vh] w-auto object-contain"
              />
            </div>
            <div className="p-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10">
              <p className="text-sm text-slate-300 line-clamp-2 flex-1 min-w-[200px]">
                {activePosterItem.description?.trim() || "Tavsif qöşilmagan."}
              </p>
              <a
                href={
                  activePosterItem.posterDownloadUrl || `${activePosterItem.posterUrl}?download=1`
                }
                download
                className="h-10 px-5 rounded-lg text-sm font-semibold inline-flex items-center gap-2 shrink-0 transition-opacity hover:opacity-90"
                style={primaryAccentStyle}
              >
                <Download className="h-4 w-4" />
                <span>Rasmni yuklab oliş (galereyaga)</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Safe AI Q&A Chat Drawer */}
      {chatOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] flex justify-end"
          onClick={() => setChatOpen(false)}
        >
          <aside
            className="h-full w-full max-w-md border-l border-white/10 bg-[#0B0F18] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Savol-javob çati
                </h3>
                <p className="text-xs text-slate-400">q-kodlar va katalog böyiça yordam</p>
              </div>
              <button
                type="button"
                aria-label="Yopiş"
                onClick={() => setChatOpen(false)}
                className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 text-sm">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`max-w-[88%] rounded-2xl px-4 py-2.5 leading-relaxed ${
                    msg.role === "user"
                      ? "ml-auto font-medium"
                      : "mr-auto bg-white/5 text-slate-200 border border-white/10"
                  }`}
                  style={msg.role === "user" ? primaryAccentStyle : undefined}
                >
                  {msg.text}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleChatSubmit}
              className="flex items-center gap-2 p-4 border-t border-white/10 bg-[#080B12]"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Savol yoki q1 kodi..."
                className="flex-1 h-11 rounded-lg border border-white/10 bg-[#0D121D] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-white/30"
              />
              <button
                type="submit"
                disabled={chatSending || !chatInput.trim()}
                aria-label="Yuboriş"
                className="h-11 w-11 rounded-lg disabled:opacity-40 flex items-center justify-center shrink-0 transition-opacity cursor-pointer"
                style={primaryAccentStyle}
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* Confirm Delete Modal (movies or episode) */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deleteBusy && setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#0D111A] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-2">
              <h3 className="font-display text-lg font-bold text-white">
                {confirmDelete.kind === "movies" ? "Öçirişni tasdiqlang" : "Qismni öçiriş"}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {confirmDelete.kind === "movies"
                  ? `${confirmDelete.label} maxfiy katalogdan va bazadan butunlay öçirişni xohlaysizmi?`
                  : `${confirmDelete.episode.season}-fasl, ${confirmDelete.episode.episodeNumber}-qismni öçirişni xohlaysizmi?`}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setConfirmDelete(null)}
                className="h-10 px-4 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-slate-200 cursor-pointer disabled:opacity-50"
              >
                Bekor qiliş
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleConfirmDelete()}
                className="h-10 px-5 rounded-lg bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>{deleteBusy ? "Öçirilmoqda..." : "Ha, öçiriş"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {actionToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] max-w-[92vw]">
          <div
            className={`px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg border ${
              actionToast.kind === "ok"
                ? "bg-emerald-950/95 border-emerald-500/40 text-emerald-100"
                : "bg-rose-950/95 border-rose-500/40 text-rose-100"
            }`}
          >
            {actionToast.text}
          </div>
        </div>
      )}
    </div>
  );
}
