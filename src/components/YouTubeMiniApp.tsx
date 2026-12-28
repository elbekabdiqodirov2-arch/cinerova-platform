import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Clock,
  Film,
  Play,
  RefreshCw,
  Search,
  SkipForward,
  Tv,
  X,
} from "lucide-react";

interface VideoItem {
  id: string;
  title: string;
  channelTitle: string;
  viewsText: string;
  publishedText: string;
  durationText: string;
  thumbnailUrl: string;
}

interface VideoDetail extends VideoItem {
  description: string;
  streamAvailable: boolean;
  directStreamUrl?: string;
  related: VideoItem[];
}

const CATEGORIES = [
  { key: "trending", label: "Tavsiya" },
  { key: "trailers", label: "Kino treyler" },
  { key: "music", label: "Musiqa" },
  { key: "podcast", label: "Podkast" },
  { key: "tech", label: "Texnologiya" },
  { key: "sport", label: "Sport" },
  { key: "comedy", label: "Kulgi" },
  { key: "history", label: "Tarix" },
] as const;

const FAV_KEY = "cinerova_yt_favs_v1";
const HIST_KEY = "cinerova_yt_hist_v1";
const SEEN_KEY = "cinerova_yt_seen_v1";
const AUTOPLAY_KEY = "cinerova_yt_autoplay_v1";

function loadAutoPlayNext(): boolean {
  try {
    const raw = localStorage.getItem(AUTOPLAY_KEY);
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}

function loadSeenIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string").slice(0, 60) : [];
  } catch {
    return [];
  }
}

function saveSeenIds(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(new Set(ids)).slice(0, 80)));
  } catch {
    // ignore
  }
}

function loadStoredVideos(key: string): VideoItem[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    return [];
  }
}

function saveStoredVideos(key: string, items: VideoItem[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

export function YouTubeMiniApp() {
  const [category, setCategory] = useState<string>("trending");
  const [queryInput, setQueryInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<VideoDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [playerMode, setPlayerMode] = useState<"proxy" | "embed">("proxy");
  const [descOpen, setDescOpen] = useState(false);

  const [drawerTab, setDrawerTab] = useState<"feed" | "favs" | "history">("feed");
  const [favs, setFavs] = useState<VideoItem[]>(() => loadStoredVideos(FAV_KEY));
  const [history, setHistory] = useState<VideoItem[]>(() => loadStoredVideos(HIST_KEY));
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(() => loadAutoPlayNext());

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playedIdsRef = useRef<Set<string>>(new Set());
  const advancedForIdRef = useRef<string | null>(null);

  const toggleAutoPlayNext = useCallback(() => {
    setAutoPlayNext((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTOPLAY_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const fetchFeed = useCallback(async (catKey: string, q: string, forceFresh = true) => {
    setLoading(true);
    setError("");
    try {
      const seenIds = loadSeenIds();
      const params = new URLSearchParams();
      if (q) {
        params.set("q", q);
      } else {
        params.set("category", catKey);
        if (forceFresh) params.set("fresh", "1");
        if (seenIds.length > 0) params.set("exclude", seenIds.slice(0, 40).join(","));
        params.set("_t", String(Date.now()));
      }
      const url = q
        ? `/api/youtube/search?${params.toString()}`
        : `/api/youtube/trending?${params.toString()}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || "Videolarni yuklab bölmadi.");
      }
      setVideos(data.items);
      if (!q && data.items.length > 0) {
        const nextSeen = [...data.items.slice(0, 12).map((x: VideoItem) => x.id), ...seenIds];
        saveSeenIds(nextSeen);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tarmoq xatoligi.");
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (drawerTab === "feed") {
      void fetchFeed(category, activeSearch);
    }
  }, [category, activeSearch, drawerTab, fetchFeed]);

  const openVideo = useCallback((video: VideoItem) => {
    advancedForIdRef.current = null;
    playedIdsRef.current.add(video.id);
    if (playedIdsRef.current.size > 60) {
      playedIdsRef.current = new Set([video.id]);
    }
    setSelectedId(video.id);
    setDetail(null);
    setDetailLoading(true);
    setDescOpen(false);
    setPlayerMode("proxy");

    setHistory((prev) => {
      const next = [video, ...prev.filter((x) => x.id !== video.id)].slice(0, 40);
      saveStoredVideos(HIST_KEY, next);
      return next;
    });

    void fetch(`/api/youtube/video/${encodeURIComponent(video.id)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.video) {
          const v = data.video as VideoDetail;
          setDetail(v);
          if (!v.streamAvailable) {
            setPlayerMode("embed");
          }
        }
      })
      .catch(() => {
        setPlayerMode("embed");
      })
      .finally(() => setDetailLoading(false));
  }, []);

  const toggleFav = useCallback((video: VideoItem) => {
    setFavs((prev) => {
      const exists = prev.some((x) => x.id === video.id);
      const next = exists
        ? prev.filter((x) => x.id !== video.id)
        : [video, ...prev].slice(0, 40);
      saveStoredVideos(FAV_KEY, next);
      return next;
    });
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    setDrawerTab("feed");
    setSelectedId(null);
    setActiveSearch(cleaned);
  };

  const isFav = (id: string) => favs.some((f) => f.id === id);
  const shownList =
    drawerTab === "favs" ? favs : drawerTab === "history" ? history : videos;

  const pickNextVideo = useCallback((): VideoItem | null => {
    if (!selectedId) return null;
    const related = detail?.related || [];
    const freshRelated = related.find(
      (v) => v.id !== selectedId && !playedIdsRef.current.has(v.id)
    );
    if (freshRelated) return freshRelated;

    if (shownList.length > 1) {
      const idx = shownList.findIndex((v) => v.id === selectedId);
      if (idx >= 0) {
        for (let step = 1; step < shownList.length; step++) {
          const cand = shownList[(idx + step) % shownList.length];
          if (cand.id !== selectedId && !playedIdsRef.current.has(cand.id)) {
            return cand;
          }
        }
        return shownList[(idx + 1) % shownList.length];
      }
      const freshFromList = shownList.find(
        (v) => v.id !== selectedId && !playedIdsRef.current.has(v.id)
      );
      if (freshFromList) return freshFromList;
    }

    const fallbackRelated = related.find((v) => v.id !== selectedId);
    if (fallbackRelated) return fallbackRelated;
    return shownList.find((v) => v.id !== selectedId) || null;
  }, [detail, selectedId, shownList]);

  const playNextNow = useCallback(() => {
    const next = pickNextVideo();
    if (!next) return;
    openVideo(next);
  }, [openVideo, pickNextVideo]);

  const handleTrackEnded = useCallback(() => {
    if (!autoPlayNext || !selectedId) return;
    if (advancedForIdRef.current === selectedId) return;
    advancedForIdRef.current = selectedId;
    const next = pickNextVideo();
    if (next) {
      openVideo(next);
    }
  }, [autoPlayNext, openVideo, pickNextVideo, selectedId]);

  const sendEmbedListeningHandshake = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(JSON.stringify({ event: "listening", id: selectedId || "yt" }), "*");
      win.postMessage(
        JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }),
        "*"
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId || playerMode !== "embed") return;
    const timer = window.setTimeout(() => {
      sendEmbedListeningHandshake();
    }, 900);
    const onMsg = (ev: MessageEvent) => {
      if (
        typeof ev.origin === "string" &&
        ev.origin &&
        !/youtube(-nocookie)?\.com$/i.test(new URL(ev.origin).hostname)
      ) {
        return;
      }
      let payload: Record<string, unknown> | null = null;
      if (typeof ev.data === "string") {
        try {
          payload = JSON.parse(ev.data) as Record<string, unknown>;
        } catch {
          return;
        }
      } else if (ev.data && typeof ev.data === "object") {
        payload = ev.data as Record<string, unknown>;
      }
      if (!payload) return;
      const evt = payload.event;
      const info = payload.info;
      const ended =
        (evt === "onStateChange" && info === 0) ||
        (evt === "infoDelivery" &&
          typeof info === "object" &&
          info !== null &&
          (info as { playerState?: number }).playerState === 0);
      if (ended) {
        handleTrackEnded();
      }
    };
    window.addEventListener("message", onMsg);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMsg);
    };
  }, [handleTrackEnded, playerMode, selectedId, sendEmbedListeningHandshake]);

  const nextVideoPreview = pickNextVideo();

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-neutral-100 flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#0f0f0f]/95 backdrop-blur border-b border-white/10 px-3 py-2.5">
        <div className="max-w-6xl mx-auto flex items-center gap-2.5">
          {selectedId ? (
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
              aria-label="Orqaga"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDrawerTab("feed");
                setActiveSearch("");
                setQueryInput("");
                setCategory("trending");
              }}
              className="flex items-center gap-1.5 shrink-0 pr-1"
            >
              <span className="w-8 h-6 rounded-md bg-[#ff0033] flex items-center justify-center">
                <Play className="w-3.5 h-3.5 fill-white text-white" />
              </span>
              <span className="font-bold tracking-tight text-sm sm:text-base hidden sm:inline">
                YouTube
              </span>
            </button>
          )}

          <form onSubmit={handleSearch} className="flex-1 flex items-center max-w-2xl">
            <div className="relative flex-1">
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="YouTube’dan video qidiring..."
                className="w-full h-9 pl-3.5 pr-8 rounded-l-full bg-[#181818] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/40"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => setQueryInput("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
                  aria-label="Tozalaş"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-r-full bg-white/15 hover:bg-white/25 border border-l-0 border-white/15 transition"
              aria-label="Qidiriş"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setDrawerTab("feed");
                void fetchFeed(category, activeSearch, true);
              }}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
              title="Yangi videolar"
              aria-label="Yangilaş"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setDrawerTab(drawerTab === "favs" ? "feed" : "favs");
              }}
              className={`p-2 rounded-full transition ${
                drawerTab === "favs" ? "bg-white text-black" : "bg-white/10 hover:bg-white/20"
              }`}
              title="Saqlanganlar"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setDrawerTab(drawerTab === "history" ? "feed" : "history");
              }}
              className={`p-2 rounded-full transition ${
                drawerTab === "history" ? "bg-white text-black" : "bg-white/10 hover:bg-white/20"
              }`}
              title="Tarix"
            >
              <Clock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 py-3">
        {selectedId ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Player + Info */}
            <div className="lg:col-span-2 space-y-3">
              <div className="relative aspect-video w-full bg-black rounded-xl overflow-hidden border border-white/10">
                {detailLoading ? (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-400">
                    Video yuklanmoqda...
                  </div>
                ) : playerMode === "proxy" && detail?.streamAvailable && detail.directStreamUrl ? (
                  <video
                    key={detail.directStreamUrl}
                    src={detail.directStreamUrl}
                    poster={`/api/youtube/thumb/${selectedId}`}
                    controls
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain bg-black"
                    onEnded={handleTrackEnded}
                    onError={() => setPlayerMode("embed")}
                  />
                ) : (
                  <iframe
                    ref={iframeRef}
                    key={selectedId}
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(selectedId)}?autoplay=1&rel=0&enablejsapi=1&playsinline=1&origin=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin : "")}`}
                    title={detail?.title || "YouTube video"}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    onLoad={sendEmbedListeningHandshake}
                  />
                )}
              </div>

              {/* Player Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-white/5 p-1 rounded-lg">
                  <button
                    type="button"
                    disabled={!detail?.streamAvailable}
                    onClick={() => setPlayerMode("proxy")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                      playerMode === "proxy" && detail?.streamAvailable
                        ? "bg-[#ff0033] text-white"
                        : "text-neutral-300 hover:bg-white/10 disabled:opacity-40"
                    }`}
                  >
                    Proxy oqim
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMode("embed")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                      playerMode === "embed" || !detail?.streamAvailable
                        ? "bg-white text-black"
                        : "text-neutral-300 hover:bg-white/10"
                    }`}
                  >
                    Embed pleyer
                  </button>
                </div>

                {detail && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleAutoPlayNext}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        autoPlayNext
                          ? "bg-[#ff0033] text-white"
                          : "bg-white/10 text-neutral-300 hover:bg-white/20"
                      }`}
                    >
                      Avto-keyingi: {autoPlayNext ? "Yoqilgan" : "Öçiq"}
                    </button>
                    {nextVideoPreview && (
                      <button
                        type="button"
                        onClick={playNextNow}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition"
                        title={nextVideoPreview.title}
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                        Keyingi
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleFav(detail)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition"
                    >
                      {isFav(detail.id) ? (
                        <BookmarkCheck className="w-4 h-4 text-[#ff0033]" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                      {isFav(detail.id) ? "Saqlangan" : "Saqlaş"}
                    </button>
                    <a
                      href={`https://t.me/CINEROVA_Bot?start=yt_${encodeURIComponent(detail.id)}`}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition"
                    >
                      <Film className="w-4 h-4" />
                      Botga qaytiş
                    </a>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h1 className="text-base sm:text-lg font-bold leading-snug">
                  {detail?.title || "Yuklanmoqda..."}
                </h1>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
                  <span className="font-semibold text-neutral-200 flex items-center gap-1">
                    <Tv className="w-3.5 h-3.5" />
                    {detail?.channelTitle || "YouTube"}
                  </span>
                  {detail?.viewsText && <span>{detail.viewsText}</span>}
                  {detail?.durationText && <span>{detail.durationText}</span>}
                </div>

                {detail?.description && (
                  <div className="bg-[#181818] rounded-xl p-3 text-xs text-neutral-300 whitespace-pre-line">
                    <p className={descOpen ? "" : "line-clamp-3"}>{detail.description}</p>
                    {detail.description.length > 180 && (
                      <button
                        type="button"
                        onClick={() => setDescOpen((v) => !v)}
                        className="mt-1.5 text-neutral-100 font-semibold hover:underline"
                      >
                        {descOpen ? "Qisqartiriş" : "Köproq..."}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Related Videos */}
            <aside className="space-y-2.5">
              <h2 className="text-sm font-semibold text-neutral-300">
                {autoPlayNext ? "Keyingi va öxşaş videolar" : "Öxşaş videolar"}
              </h2>
              {(detail?.related || []).map((rel) => {
                const isUpNext = autoPlayNext && nextVideoPreview?.id === rel.id;
                return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => openVideo(rel)}
                  className={`w-full flex gap-2.5 text-left p-1.5 rounded-lg transition ${
                    isUpNext ? "bg-white/10 ring-1 ring-[#ff0033]/60" : "hover:bg-white/5"
                  }`}
                >
                  <div className="relative w-36 shrink-0 aspect-video rounded-lg overflow-hidden bg-neutral-900">
                    <img
                      src={rel.thumbnailUrl}
                      alt={rel.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    {isUpNext && (
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#ff0033] text-[10px] font-semibold text-white">
                        Keyingi
                      </span>
                    )}
                    {rel.durationText && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-medium">
                        {rel.durationText}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold leading-snug line-clamp-2 text-neutral-100">
                      {rel.title}
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-1 truncate">
                      {rel.channelTitle}
                    </div>
                    {rel.viewsText && (
                      <div className="text-[11px] text-neutral-500 truncate">
                        {rel.viewsText}
                      </div>
                    )}
                  </div>
                </button>
                );
              })}
            </aside>
          </div>
        ) : (
          <>
            {/* Category Bar */}
            {drawerTab === "feed" && (
              <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar">
                {CATEGORIES.map((c) => {
                  const active = !activeSearch && category === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        setActiveSearch("");
                        setCategory(c.key);
                      }}
                      className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                        active
                          ? "bg-white text-black"
                          : "bg-white/10 text-neutral-200 hover:bg-white/20"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            )}

            {drawerTab !== "feed" && (
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold">
                  {drawerTab === "favs" ? "Saqlangan videolar" : "Köriş tarixi"} ({shownList.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerTab("feed")}
                  className="text-xs text-neutral-400 hover:text-white"
                >
                  Asosiy sahifaga qaytish
                </button>
              </div>
            )}

            {loading && drawerTab === "feed" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2 animate-pulse">
                    <div className="aspect-video rounded-xl bg-white/10" />
                    <div className="h-3.5 w-4/5 rounded bg-white/10" />
                    <div className="h-3 w-1/2 rounded bg-white/5" />
                  </div>
                ))}
              </div>
            ) : error && drawerTab === "feed" ? (
              <div className="text-center py-12 text-sm text-neutral-400 space-y-2">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => void fetchFeed(category, activeSearch)}
                  className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs"
                >
                  Qayta urinish
                </button>
              </div>
            ) : shownList.length === 0 ? (
              <div className="text-center py-14 text-sm text-neutral-500">
                {drawerTab === "favs"
                  ? "Hozirça saqlangan video yöq."
                  : drawerTab === "history"
                    ? "Hozirça tarix böş."
                    : "Video topilmadi."}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {shownList.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => openVideo(v)}
                    className="text-left group space-y-2 rounded-xl overflow-hidden"
                  >
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-neutral-900">
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-200"
                      />
                      {v.durationText && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[11px] font-medium">
                          {v.durationText}
                        </span>
                      )}
                    </div>
                    <div className="px-0.5 space-y-0.5">
                      <h3 className="text-sm font-semibold leading-snug line-clamp-2 text-neutral-100 group-hover:text-white">
                        {v.title}
                      </h3>
                      <p className="text-xs text-neutral-400 truncate">{v.channelTitle}</p>
                      {(v.viewsText || v.publishedText) && (
                        <p className="text-[11px] text-neutral-500 truncate">
                          {[v.viewsText, v.publishedText].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
