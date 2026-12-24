import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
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
  Upload,
  X,
} from "lucide-react";
import heroCinemaBackdrop from "../assets/images/maxfiy_cinema_hero_1797929800513.jpg";
import { getDailyWebPalette } from "../utils/dailyTheme";
import {
  ALL_ATMOSPHERE_SCENES,
  resolveDailyAtmosphere,
  type AtmosphereSceneId,
} from "../utils/atmosphere";
import { AtmosphereBackdrop } from "./AtmosphereBackdrop";
import { SeasonalStage } from "./SeasonalStage";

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

type SortMode = "newest" | "title" | "year";
type ViewMode = "grid" | "list";

function formatTimerMMSS(totalMs: number): string {
  const sec = Math.max(0, Math.floor(totalMs / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function HiddenCatalogMiniApp() {
  const [sceneOverride, setSceneOverride] = useState<AtmosphereSceneId | undefined>(undefined);
  const [previewDateMs, setPreviewDateMs] = useState<number | undefined>(undefined);
  const atmosphere = useMemo(
    () => resolveDailyAtmosphere(previewDateMs ?? Date.now(), sceneOverride),
    [previewDateMs, sceneOverride]
  );
  const palette = useMemo(() => getDailyWebPalette(previewDateMs ?? Date.now()), [previewDateMs]);
  const PREVIEW_DATES: ReadonlyArray<number> = [
    Date.UTC(2026, 11, 24, 12), // Yangi yil
    Date.UTC(2027, 0, 14, 12),  // 14-Yanvar
    Date.UTC(2027, 2, 8, 12),   // 8-Mart
    Date.UTC(2027, 2, 21, 12),  // Navröz
    Date.UTC(2027, 3, 12, 12),  // Kosmonavtika
    Date.UTC(2027, 4, 9, 12),   // 9-May
    Date.UTC(2027, 5, 1, 12),   // 1-Iyun
    Date.UTC(2027, 8, 1, 12),   // Mustaqillik
    Date.UTC(2027, 9, 1, 12),   // 1-Oktabr
    Date.UTC(2027, 9, 31, 12),  // Halloween
    Date.UTC(2027, 3, 18, 12),  // Bahor yomğiri
    Date.UTC(2027, 6, 15, 12),  // Yoz
    Date.UTC(2027, 9, 15, 12),  // Kuz
  ];
  const cycleNextHoliday = () => {
    setSceneOverride(undefined);
    const curIdx = previewDateMs ? PREVIEW_DATES.indexOf(previewDateMs) : -1;
    setPreviewDateMs(PREVIEW_DATES[(curIdx + 1) % PREVIEW_DATES.length]);
  };
  useEffect(() => {
    document.documentElement.dataset.season = atmosphere.season;
    if (atmosphere.holiday) {
      document.documentElement.dataset.holiday = atmosphere.holiday.id;
    } else {
      delete document.documentElement.dataset.holiday;
    }
  }, [atmosphere.season, atmosphere.holiday]);
  const cycleNextScene = () => {
    const idx = ALL_ATMOSPHERE_SCENES.findIndex((s) => s.id === atmosphere.sceneId);
    const next = ALL_ATMOSPHERE_SCENES[(idx + 1) % ALL_ATMOSPHERE_SCENES.length];
    setSceneOverride(next.id);
  };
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

  // 20 MB direct video upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadCatId, setUploadCatId] = useState("");
  const [uploadVideoFile, setUploadVideoFile] = useState<File | null>(null);
  const [uploadPosterFile, setUploadPosterFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (activePosterItem) setActivePosterItem(null);
      else if (activeItem) closePlayer();
      else if (uploadOpen && !uploadBusy) setUploadOpen(false);
      else if (chatOpen) setChatOpen(false);
      else if (mobileNavOpen) setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePosterItem, activeItem, uploadOpen, uploadBusy, chatOpen, mobileNavOpen]);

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

  const openUploadModal = () => {
    setUploadError(null);
    setUploadSuccess(null);
    if (!uploadCatId && categories[0]?.id) setUploadCatId(categories[0].id);
    setUploadOpen(true);
    setMobileNavOpen(false);
  };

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
    ? activeEpisode.videoDownloadUrl ||
      (activeEpisode.videoStreamUrl ? `${activeEpisode.videoStreamUrl}?download=1` : null)
    : activeItem?.videoDownloadUrl ||
      (activeItem?.videoStreamUrl ? `${activeItem.videoStreamUrl}?download=1` : null);

  const currentPosterDownloadUrl =
    activeItem?.posterDownloadUrl ||
    (activeItem?.posterUrl ? `${activeItem.posterUrl}?download=1` : null);

  const currentTelegramUrl =
    activeItem?.telegramDeepLink || (botUsername ? `https://t.me/${botUsername}` : null);

  const botHomeUrl = botUsername ? `https://t.me/${botUsername}?start=maxfiy` : null;
  const arenaUrl = `/arena${resolvedUid > 0 ? `?uid=${resolvedUid}` : ""}`;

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

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);
    if (!uploadTitle.trim()) {
      setUploadError("Kino nomini kiriting.");
      return;
    }
    if (!uploadVideoFile) {
      setUploadError("Video faylini tanlang (maksimal 20 MB).");
      return;
    }
    if (uploadVideoFile.size > 20 * 1024 * 1024) {
      setUploadError("Maksimal video hajmi 20 MB. Kichikroq video tanlang.");
      return;
    }
    if (uploadPosterFile && uploadPosterFile.size > 5 * 1024 * 1024) {
      setUploadError("Poster rasmi 5 MB dan oşmasligi kerak.");
      return;
    }
    setUploadBusy(true);
    try {
      const vResp = await fetch("/api/hidden/upload-video", {
        method: "POST",
        headers: {
          "Content-Type": uploadVideoFile.type || "video/mp4",
          "X-Filename": encodeURIComponent(uploadVideoFile.name),
        },
        body: uploadVideoFile,
      });
      const vData = await vResp.json().catch(() => null);
      if (!vResp.ok || !vData?.url) {
        setUploadError(vData?.error || "Video yuklab bölmadi.");
        return;
      }

      let posterUrl = "";
      if (uploadPosterFile) {
        const pResp = await fetch("/api/hidden/upload-poster", {
          method: "POST",
          headers: {
            "Content-Type": uploadPosterFile.type || "image/jpeg",
          },
          body: uploadPosterFile,
        });
        const pData = await pResp.json().catch(() => null);
        if (pResp.ok && pData?.url) {
          posterUrl = pData.url;
        }
      }

      const cResp = await fetch("/api/hidden/create-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: uploadTitle.trim(),
          description: uploadDesc.trim(),
          categoryId: uploadCatId || categories[0]?.id || "",
          videoUrl: vData.url,
          posterUrl,
          userId: resolvedUid || 0,
        }),
      });
      const cData = await cResp.json().catch(() => null);
      if (!cResp.ok) {
        setUploadError(cData?.error || "Kino saqlanmadi.");
        return;
      }
      setUploadSuccess(
        `Yuklandi: ${cData?.movie?.title || uploadTitle} (${cData?.movie?.code || ""})`
      );
      setUploadTitle("");
      setUploadDesc("");
      setUploadVideoFile(null);
      setUploadPosterFile(null);
      await refreshCatalog();
    } catch {
      setUploadError("Yuklaşda tarmoq xatoligi yuz berdi.");
    } finally {
      setUploadBusy(false);
    }
  };

  // Single 10% accent color from daily palette with guaranteed readable text contrast
  const primaryAccentStyle = {
    backgroundColor: palette.selectedBg,
    color: palette.selectedText,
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
      <AtmosphereBackdrop atmosphere={atmosphere} intensity="full" />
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
            <a
              href={arenaUrl}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Öyin va Çat
            </a>
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Yordamçi
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openUploadModal}
              className="seasonal-btn h-10 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 cursor-pointer"
              style={primaryAccentStyle}
            >
              <Upload className="h-4 w-4" />
              <span>20 MB yuklaş</span>
            </button>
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
            <a href={arenaUrl} className="py-1.5 hover:text-white">
              Öyin va Çat
            </a>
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
        <SeasonalStage atmosphere={atmosphere} variant="hero" />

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
                : "Yaşirilgan filmlar va seriallarni bir joyda saqlang, q-kodlar orqali tez toping hamda 20 MB gaça bölgan videolarni töğridan-töğri brauzerda yuklab tomoşa qiling."}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {featuredItem ? (
                <button
                  type="button"
                  onClick={() => openPlayer(featuredItem)}
                  className="seasonal-btn h-11 px-6 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                  style={primaryAccentStyle}
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Tomoşa qiliş</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openUploadModal}
                  className="seasonal-btn h-11 px-6 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                  style={primaryAccentStyle}
                >
                  <Upload className="h-4 w-4" />
                  <span>Birinçi videoni yuklaş</span>
                </button>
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

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
            <p className="text-slate-200 leading-relaxed min-w-0">
              <span className="mr-1.5">{atmosphere.holiday ? atmosphere.holiday.emoji : atmosphere.seasonEmoji}</span>
              <span className="font-semibold text-white">
                {atmosphere.holiday ? atmosphere.holiday.nameUz : atmosphere.seasonNameUz}
              </span>
              <span className="mx-2 text-slate-500">·</span>
              <span className="text-slate-300">
                {atmosphere.holiday ? atmosphere.holiday.greetingUz : `${atmosphere.sceneNameUz} (kunlik atmosfera)`}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-xs text-slate-400 whitespace-nowrap">
                Fon: <span className="text-slate-200">{atmosphere.sceneNameUz}</span>
              </span>
              <button
                type="button"
                onClick={cycleNextHoliday}
                className="seasonal-btn h-8 px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>Keyingi bayram</span>
              </button>
              <button
                type="button"
                onClick={cycleNextScene}
                className="seasonal-btn h-8 px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>Keyingi fon</span>
              </button>
              {(sceneOverride || previewDateMs) && (
                <button
                  type="button"
                  onClick={() => {
                    setSceneOverride(undefined);
                    setPreviewDateMs(undefined);
                  }}
                  className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap transition-colors cursor-pointer"
                >
                  Avto
                </button>
              )}
            </div>
          </div>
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
              </div>
            </div>
          </div>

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
                    : "Sayt orqali 20 MB gaça video va poster yuklang yoki Telegram botdagi maxfiy bölimdan qo‘şing."}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={openUploadModal}
                  className="h-11 px-6 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer"
                  style={primaryAccentStyle}
                >
                  <Upload className="h-4 w-4" />
                  <span>20 MB video yuklaş</span>
                </button>
                {botHomeUrl && (
                  <a
                    href={botHomeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-11 px-5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Botga ötiş</span>
                  </a>
                )}
              </div>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 pt-2">
              {filtered.map((item) => {
                const epCnt = item.episodesCount || 0;
                const catName = categoryNameMap.get(item.categoryId);
                return (
                  <article
                    key={item.id}
                    onClick={() => openPlayer(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") openPlayer(item);
                    }}
                    className="group cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-xl"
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

                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span
                          className="h-12 w-12 rounded-full flex items-center justify-center shadow-lg"
                          style={primaryAccentStyle}
                        >
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </span>
                      </div>

                      {item.posterUrl && !failedPosters[item.id] && (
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
                          <span>Oçiş</span>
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
                        {item.watchDirectUrl && (
                          <a
                            href={item.watchDirectUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="ml-auto inline-flex items-center gap-1 text-slate-400 hover:text-white transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Bot</span>
                          </a>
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
                return (
                  <article
                    key={item.id}
                    onClick={() => openPlayer(item)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") openPlayer(item);
                    }}
                    className="group py-5 flex flex-col sm:flex-row sm:items-center gap-5 cursor-pointer hover:bg-white/[0.02] transition-colors"
                  >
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
                          openPlayer(item);
                        }}
                        className="h-10 px-5 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                        style={primaryAccentStyle}
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Oçiş</span>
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
            <a href={arenaUrl} className="hover:text-white transition-colors whitespace-nowrap">
              Öyin va Çat
            </a>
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

            <div className="bg-black aspect-video w-full relative flex items-center justify-center">
              {currentStreamUrl && !videoError ? (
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
                  {currentTelegramUrl && (
                    <a
                      href={currentTelegramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
                      style={primaryAccentStyle}
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>Telegram botda tomoşa qiliş</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 space-y-5 overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-400">
                <span className="tabular-nums">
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
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap"
                      style={primaryAccentStyle}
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
                  {currentTelegramUrl && (
                    <a
                      href={currentTelegramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Botda oçiş</span>
                    </a>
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
                        <button
                          key={ep.id}
                          type="button"
                          onClick={() => {
                            setActiveEpisode(ep);
                            setVideoError(null);
                          }}
                          className={`px-3 py-2.5 rounded-lg text-left text-xs font-semibold transition-colors truncate cursor-pointer ${
                            isSelected
                              ? ""
                              : "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                          }`}
                          style={isSelected ? primaryAccentStyle : undefined}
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

      {/* 20 MB Direct Video Upload Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !uploadBusy && setUploadOpen(false)}
        >
          <form
            onSubmit={(e) => void handleUploadSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B0F18] p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Kino / video yuklaş</h3>
                <p className="text-xs text-slate-400">
                  Maksimal video hajmi: 20 MB · Poster: 5 MB gaça
                </p>
              </div>
              <button
                type="button"
                aria-label="Yopiş"
                disabled={uploadBusy}
                onClick={() => setUploadOpen(false)}
                className="h-9 w-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Kino nomi</label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Masalan: Yulduzli keça"
                  className="w-full h-11 rounded-lg border border-white/10 bg-[#05070B] px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-white/30"
                />
              </div>

              {categories.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">Bölim</label>
                  <select
                    value={uploadCatId || categories[0]?.id || ""}
                    onChange={(e) => setUploadCatId(e.target.value)}
                    className="w-full h-11 rounded-lg border border-white/10 bg-[#05070B] px-3.5 text-sm text-slate-100 focus:outline-none focus:border-white/30"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Tavsif (ixtiyoriy)</label>
                <textarea
                  rows={2}
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                  placeholder="Qisqa ma’lumot..."
                  className="w-full rounded-lg border border-white/10 bg-[#05070B] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-white/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Video fayl (≤ 20 MB)
                  </label>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={(e) => setUploadVideoFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-300 file:mr-2.5 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-slate-100 file:font-semibold hover:file:bg-white/20"
                  />
                  {uploadVideoFile && (
                    <p className="text-xs text-slate-400 tabular-nums truncate">
                      {uploadVideoFile.name} ({(uploadVideoFile.size / (1024 * 1024)).toFixed(2)} MB)
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Muqova rasmi (≤ 5 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setUploadPosterFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-300 file:mr-2.5 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-slate-100 file:font-semibold hover:file:bg-white/20"
                  />
                  {uploadPosterFile && (
                    <p className="text-xs text-slate-400 truncate">{uploadPosterFile.name}</p>
                  )}
                </div>
              </div>
            </div>

            {uploadError && (
              <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 rounded-lg px-3.5 py-2.5">
                {uploadError}
              </p>
            )}
            {uploadSuccess && (
              <p className="text-xs text-emerald-200 bg-emerald-950/40 border border-emerald-500/30 rounded-lg px-3.5 py-2.5">
                {uploadSuccess}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={uploadBusy}
                onClick={() => setUploadOpen(false)}
                className="h-10 px-4 rounded-lg border border-white/15 text-sm font-medium text-slate-300 hover:bg-white/5 cursor-pointer"
              >
                Yopiş
              </button>
              <button
                type="submit"
                disabled={uploadBusy}
                className="h-10 px-5 rounded-lg text-sm font-semibold disabled:opacity-50 transition-opacity hover:opacity-90 cursor-pointer"
                style={primaryAccentStyle}
              >
                {uploadBusy ? "Yuklanmoqda..." : "Yuklaş"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
