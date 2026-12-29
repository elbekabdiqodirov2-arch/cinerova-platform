import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  FolderOpen,
  Gauge,
  Home,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Shield,
  SkipForward,
  Sparkles,
  Trash2,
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

interface LocalMediaItem {
  id: string;
  name: string;
  mime: string;
  sizeText: string;
  url: string;
  kind: "video" | "audio";
}

const CATEGORIES = [
  { key: "music", label: "Eng sara" },
  { key: "uzbek_music", label: "Özbekça" },
  { key: "turkish_music", label: "Türkça" },
  { key: "russian_music", label: "Rusça" },
  { key: "hits_music", label: "Xitlar" },
  { key: "clips_music", label: "Kliplar" },
  { key: "calm_music", label: "Sokin" },
  { key: "remix_music", label: "Remiks" },
] as const;

const CATEGORY_MUSIC_QUERIES: Record<string, string> = {
  music: "eng sara qoshiqlar music 2026",
  uzbek_music: "yangi ozbekcha qoshiqlar 2026",
  turkish_music: "turkcha qoshiqlar turkce sarki 2026",
  russian_music: "ruscha qoshiqlar russkaya muzika xiti",
  hits_music: "top hits music songs 2026",
  clips_music: "yangi uzbek kliplar official music video",
  calm_music: "sokin musiqa relaxing instrumental",
  remix_music: "bass remix music club mix",
};

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3] as const;
const QUALITIES = ["Auto", "1080p", "720p", "360p"] as const;

const ZIKR_PHRASES = [
  "Subhanalloh",
  "Alhamdulillah",
  "Allohu Akbar",
  "La ilaha illalloh",
  "Astağfirulloh",
] as const;

const FAV_KEY = "cinerova_jt_favs_v1";
const HIST_KEY = "cinerova_jt_hist_v1";
const TASBIH_KEY = "cinerova_jt_tasbih_v1";
const AUTOPLAY_KEY = "cinerova_jt_autoplay_v1";

function loadVideos(key: string): VideoItem[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 50) : [];
  } catch {
    return [];
  }
}

function saveVideos(key: string, items: VideoItem[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 50)));
  } catch {
    // ignore
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function JanaTubeMiniApp() {
  const [tab, setTab] = useState<"home" | "local" | "library" | "tasbih">("home");
  const [category, setCategory] = useState<string>("music");
  const [queryInput, setQueryInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Active online or local player
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [detail, setDetail] = useState<VideoDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [playerMode, setPlayerMode] = useState<"proxy" | "embed">("proxy");
  const [activeLocal, setActiveLocal] = useState<LocalMediaItem | null>(null);
  const [isPopup, setIsPopup] = useState(false);

  // Playback settings (zero restrictions by default)
  const [speed, setSpeed] = useState<number>(1);
  const [quality, setQuality] = useState<(typeof QUALITIES)[number]>("Auto");
  const [loopOn, setLoopOn] = useState(false);
  const [safeMode, setSafeMode] = useState(false); // OFF by default — no restrictions!
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(() => {
    try {
      const r = localStorage.getItem(AUTOPLAY_KEY);
      return r === null ? true : r === "1";
    } catch {
      return true;
    }
  });

  // Library & local files
  const [favs, setFavs] = useState<VideoItem[]>(() => loadVideos(FAV_KEY));
  const [history, setHistory] = useState<VideoItem[]>(() => loadVideos(HIST_KEY));
  const [librarySub, setLibrarySub] = useState<"favs" | "history">("favs");
  const [localFiles, setLocalFiles] = useState<LocalMediaItem[]>([]);

  // Digital Tasbih
  const [tasbihPhraseIdx, setTasbihPhraseIdx] = useState(0);
  const [tasbihTarget, setTasbihTarget] = useState<number>(33);
  const [tasbihState, setTasbihState] = useState<{ count: number; total: number }>(() => {
    try {
      const raw = localStorage.getItem(TASBIH_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        count: Number(parsed?.count || 0),
        total: Number(parsed?.total || 0),
      };
    } catch {
      return { count: 0, total: 0 };
    }
  });

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const wa = (window as unknown as {
      Telegram?: { WebApp?: { ready?: () => void; expand?: () => void; setHeaderColor?: (c: string) => void } };
    }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    wa?.setHeaderColor?.("#090D12");
  }, []);

  useEffect(() => {
    if (videoElRef.current) videoElRef.current.playbackRate = speed;
    if (audioElRef.current) audioElRef.current.playbackRate = speed;
  }, [speed, activeVideo, activeLocal, playerMode]);

  useEffect(() => {
    try {
      localStorage.setItem(TASBIH_KEY, JSON.stringify(tasbihState));
    } catch {
      // ignore
    }
  }, [tasbihState]);

  const fetchFeed = useCallback(async (cat: string, q: string) => {
    setLoading(true);
    setError("");
    try {
      const musicQuery = q
        ? `${q} music`
        : CATEGORY_MUSIC_QUERIES[cat] || "eng sara qoshiqlar music";
      const qs = new URLSearchParams({ q: musicQuery });
      const res = await fetch(`/api/youtube/search?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || "Qöşiqlarni yuklab bölmadi.");
      }
      setVideos(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tarmoq xatoligi.");
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "home") {
      void fetchFeed(category, activeSearch);
    }
  }, [tab, category, activeSearch, fetchFeed]);

  const openOnlineVideo = useCallback((video: VideoItem) => {
    setActiveLocal(null);
    setActiveVideo(video);
    setIsPopup(false);
    setDetail(null);
    setDetailLoading(true);
    setPlayerMode("proxy");
    playedIdsRef.current.add(video.id);

    setHistory((prev) => {
      const next = [video, ...prev.filter((x) => x.id !== video.id)].slice(0, 50);
      saveVideos(HIST_KEY, next);
      return next;
    });

    void fetch(`/api/youtube/video/${encodeURIComponent(video.id)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.video) {
          const v = data.video as VideoDetail;
          setDetail(v);
          if (!v.streamAvailable) setPlayerMode("embed");
        }
      })
      .catch(() => setPlayerMode("embed"))
      .finally(() => setDetailLoading(false));
  }, []);

  const pickNext = useCallback((): VideoItem | null => {
    if (!activeVideo) return null;
    const pool = [...(detail?.related || []), ...videos];
    const nextFresh = pool.find((v) => v.id !== activeVideo.id && !playedIdsRef.current.has(v.id));
    if (nextFresh) return nextFresh;
    return pool.find((v) => v.id !== activeVideo.id) || null;
  }, [activeVideo, detail, videos]);

  const playNextNow = useCallback(() => {
    if (activeLocal && localFiles.length > 1) {
      const idx = localFiles.findIndex((f) => f.id === activeLocal.id);
      const next = localFiles[(idx + 1) % localFiles.length];
      if (next) setActiveLocal(next);
      return;
    }
    const nxt = pickNext();
    if (nxt) openOnlineVideo(nxt);
  }, [activeLocal, localFiles, pickNext, openOnlineVideo]);

  const handleTrackEnded = useCallback(() => {
    if (loopOn) return;
    if (autoPlayNext) playNextNow();
  }, [loopOn, autoPlayNext, playNextNow]);

  // Listen for YouTube embed ENDED event
  useEffect(() => {
    if (!activeVideo || playerMode !== "embed") return;
    const onMsg = (ev: MessageEvent) => {
      try {
        const parsed = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
        if (parsed?.event === "onStateChange" && parsed?.info === 0) {
          handleTrackEnded();
        }
        if (parsed?.info?.playerState === 0) {
          handleTrackEnded();
        }
      } catch {
        // ignore unrelated postMessage
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [activeVideo, playerMode, handleTrackEnded]);

  const toggleFav = (video: VideoItem) => {
    setFavs((prev) => {
      const exists = prev.some((x) => x.id === video.id);
      const next = exists ? prev.filter((x) => x.id !== video.id) : [video, ...prev].slice(0, 50);
      saveVideos(FAV_KEY, next);
      return next;
    });
  };

  const handleAddLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: LocalMediaItem[] = [];
    for (const file of Array.from(files)) {
      const isAudio = file.type.startsWith("audio/");
      const isVideo = file.type.startsWith("video/");
      if (!isAudio && !isVideo) continue;
      added.push({
        id: `loc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mime: file.type,
        sizeText: formatBytes(file.size),
        url: URL.createObjectURL(file),
        kind: isAudio ? "audio" : "video",
      });
    }
    if (added.length > 0) {
      setLocalFiles((prev) => [...added, ...prev]);
      if (!activeLocal && !activeVideo) {
        setActiveLocal(added[0]);
      }
    }
  };

  const removeLocalFile = (item: LocalMediaItem) => {
    URL.revokeObjectURL(item.url);
    setLocalFiles((prev) => prev.filter((f) => f.id !== item.id));
    if (activeLocal?.id === item.id) setActiveLocal(null);
  };

  const triggerNativePiP = async () => {
    const el = videoElRef.current;
    if (!el || typeof el.requestPictureInPicture !== "function") {
      setIsPopup(true);
      return;
    }
    try {
      await el.requestPictureInPicture();
    } catch {
      setIsPopup(true);
    }
  };

  const tapTasbih = () => {
    try {
      navigator.vibrate?.(18);
    } catch {
      // ignore
    }
    setTasbihState((prev) => {
      const nextCount = tasbihTarget > 0 && prev.count + 1 > tasbihTarget ? 1 : prev.count + 1;
      return { count: nextCount, total: prev.total + 1 };
    });
  };

  const hasActiveMedia = Boolean(activeVideo || activeLocal);
  const shownOnline = safeMode
    ? videos.filter((v) => !/\b(18\+|nsfw|xxx|adult|porn)\b/i.test(`${v.title} ${v.channelTitle}`))
    : videos;
  const libItems = librarySub === "favs" ? favs : history;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setTab("home");
    setActiveSearch(queryInput.trim());
  };

  return (
    <div className="min-h-screen bg-[#090D12] text-slate-100 pb-24">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#090D12]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setTab("home");
              setActiveSearch("");
              setQueryInput("");
            }}
            className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[44px]"
          >
            <span className="text-emerald-400">Jana</span>Tube
          </button>

          <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Qöşiq yoki xonanda izlang..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </form>

          <button
            type="button"
            onClick={() => setSafeMode((prev) => !prev)}
            title="Ixtiyoriy xavfsiz filtr"
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 min-h-[38px] inline-flex items-center gap-1.5 transition-colors ${
              safeMode ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-slate-300"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{safeMode ? "Filtr: yoqiq" : "Çeklovsiz"}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 pt-4 space-y-5">
        {/* Expanded Player (when not minimized to floating popup) */}
        {hasActiveMedia && !isPopup ? (
          <section className="rounded-2xl bg-[#111722] border border-white/10 overflow-hidden">
            <div className="relative bg-black aspect-video w-full">
              {activeLocal ? (
                activeLocal.kind === "video" ? (
                  <video
                    ref={videoElRef}
                    key={activeLocal.id}
                    src={activeLocal.url}
                    controls
                    autoPlay
                    loop={loopOn}
                    onEnded={handleTrackEnded}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 gap-4 bg-gradient-to-br from-slate-900 to-black">
                    <Sparkles className="w-10 h-10 text-emerald-400" />
                    <p className="text-base font-semibold text-white text-center line-clamp-2 max-w-md">
                      {activeLocal.name}
                    </p>
                    <audio
                      ref={audioElRef}
                      key={activeLocal.id}
                      src={activeLocal.url}
                      controls
                      autoPlay
                      loop={loopOn}
                      onEnded={handleTrackEnded}
                      className="w-full max-w-md"
                    />
                  </div>
                )
              ) : activeVideo ? (
                playerMode === "proxy" && detail?.directStreamUrl ? (
                  <video
                    ref={videoElRef}
                    key={detail.directStreamUrl}
                    src={detail.directStreamUrl}
                    controls
                    autoPlay
                    loop={loopOn}
                    onEnded={handleTrackEnded}
                    onError={() => setPlayerMode("embed")}
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <iframe
                    ref={iframeRef}
                    title={activeVideo.title}
                    src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.id)}?autoplay=1&enablejsapi=1&rel=0`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                )
              ) : null}
            </div>

            {/* Player Controls Row */}
            <div className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-white leading-snug line-clamp-2">
                    {activeLocal ? activeLocal.name : activeVideo?.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {activeLocal
                      ? `Oflayn fayl · ${activeLocal.sizeText}`
                      : `${activeVideo?.channelTitle || ""} · ${activeVideo?.viewsText || ""}`}
                    {detailLoading ? " · yuklanmoqda..." : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void triggerNativePiP()}
                    title="Suzuvçi mini-oyna (Popup / PiP)"
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                  >
                    <PictureInPicture2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPopup(true)}
                    title="Kiçraytiriş"
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveVideo(null);
                      setActiveLocal(null);
                      setIsPopup(false);
                    }}
                    title="Yopish"
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {/* Speed selector (0.5x – 3x) */}
                <label className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-white/10 text-xs text-white">
                  <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="bg-transparent text-xs font-medium text-white focus:outline-none tabular-nums"
                  >
                    {SPEEDS.map((sp) => (
                      <option key={sp} value={sp} className="bg-slate-900">
                        {sp}×
                      </option>
                    ))}
                  </select>
                </label>

                {/* Quality selector */}
                <label className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-white/10 text-xs text-white">
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as (typeof QUALITIES)[number])}
                    className="bg-transparent text-xs font-medium text-white focus:outline-none"
                  >
                    {QUALITIES.map((q) => (
                      <option key={q} value={q} className="bg-slate-900">
                        {q}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setLoopOn((v) => !v)}
                  className={`px-3 h-9 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    loopOn ? "bg-emerald-500/25 text-emerald-300" : "bg-white/10 text-slate-200"
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  Takror
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAutoPlayNext((v) => {
                      const next = !v;
                      try {
                        localStorage.setItem(AUTOPLAY_KEY, next ? "1" : "0");
                      } catch {
                        // ignore
                      }
                      return next;
                    });
                  }}
                  className={`px-3 h-9 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    autoPlayNext ? "bg-emerald-500/25 text-emerald-300" : "bg-white/10 text-slate-200"
                  }`}
                >
                  Avto-keyingi: {autoPlayNext ? "yoqiq" : "öçiq"}
                </button>

                <button
                  type="button"
                  onClick={playNextNow}
                  className="px-3 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Keyingi
                </button>

                {activeVideo ? (
                  <button
                    type="button"
                    onClick={() => toggleFav(activeVideo)}
                    className="px-3 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5"
                  >
                    {favs.some((f) => f.id === activeVideo.id) ? (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" />
                        Saqlangan
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" />
                        Saqlash
                      </>
                    )}
                  </button>
                ) : null}

                {activeVideo ? (
                  <button
                    type="button"
                    onClick={() => setPlayerMode((m) => (m === "proxy" ? "embed" : "proxy"))}
                    className="px-3 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-300"
                  >
                    {playerMode === "proxy" ? "Embed rejimi" : "Proksi rejimi"}
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {/* HOME: Online Feed */}
        {tab === "home" ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {CATEGORIES.map((c) => {
                const active = !activeSearch && category === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      setActiveSearch("");
                      setQueryInput("");
                      setCategory(c.key);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
                      active
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-white/10 text-slate-200 hover:bg-white/15"
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => void fetchFeed(category, activeSearch)}
                title="Yangilash"
                className="px-3 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 inline-flex items-center justify-center shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>

            {error ? (
              <div className="rounded-xl bg-rose-950/50 border border-rose-500/30 p-4 text-sm text-rose-200">
                {error}
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="aspect-video rounded-xl bg-white/5 animate-pulse" />
                    <div className="h-4 w-3/4 rounded bg-white/5 animate-pulse" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {shownOnline.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => openOnlineVideo(v)}
                    className="group text-left space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-xl"
                  >
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-slate-900">
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      {v.durationText ? (
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[11px] font-medium text-white tabular-nums">
                          {v.durationText}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-sm font-semibold text-white line-clamp-2 leading-snug group-hover:text-emerald-300 transition-colors">
                      {v.title}
                    </h3>
                    <p className="text-xs text-slate-400 line-clamp-1">
                      {v.channelTitle}
                      {v.viewsText ? ` · ${v.viewsText}` : ""}
                      {v.publishedText ? ` · ${v.publishedText}` : ""}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* LOCAL / OFFLINE FILES */}
        {tab === "local" ? (
          <section className="space-y-4 max-w-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Oflayn fayllar</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Telefon yoki kompyuterdagi video va musiqalarni internetsiz öynating (0.5×–3× tezlik va suzuvçi oyna bilan).
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*"
                multiple
                onChange={(e) => handleAddLocalFiles(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 inline-flex items-center gap-2"
              >
                <FolderOpen className="w-4 h-4" />
                Fayl tanlash
              </button>
            </div>

            {localFiles.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-12 rounded-2xl border border-dashed border-white/20 bg-[#111722] hover:border-emerald-400/60 flex flex-col items-center justify-center gap-2 text-slate-300 transition-colors"
              >
                <FolderOpen className="w-8 h-8 text-emerald-400" />
                <span className="text-sm font-medium">MP4, MKV, WebM, MP3, M4A fayllarni tanlang</span>
              </button>
            ) : (
              <div className="divide-y divide-white/10 rounded-2xl bg-[#111722] border border-white/10 overflow-hidden">
                {localFiles.map((f) => (
                  <div key={f.id} className="p-3.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVideo(null);
                        setActiveLocal(f);
                        setIsPopup(false);
                      }}
                      className="flex-1 text-left flex items-center gap-3 min-w-0"
                    >
                      <div className="w-10 h-10 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                        <Play className="w-4 h-4 fill-current" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{f.name}</p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {f.kind === "audio" ? "Audio" : "Video"} · {f.sizeText}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLocalFile(f)}
                      aria-label="O‘chirish"
                      className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* LIBRARY: Favorites & History */}
        {tab === "library" ? (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLibrarySub("favs")}
                className={`px-4 h-10 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 ${
                  librarySub === "favs" ? "bg-emerald-500 text-slate-950" : "bg-white/10 text-slate-200"
                }`}
              >
                <Bookmark className="w-4 h-4" />
                Sevimlilar ({favs.length})
              </button>
              <button
                type="button"
                onClick={() => setLibrarySub("history")}
                className={`px-4 h-10 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 ${
                  librarySub === "history" ? "bg-emerald-500 text-slate-950" : "bg-white/10 text-slate-200"
                }`}
              >
                <Clock className="w-4 h-4" />
                Tarix ({history.length})
              </button>
            </div>

            {libItems.length === 0 ? (
              <p className="text-sm text-slate-400 py-8">Bu röyxat hozirça boş.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {libItems.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => openOnlineVideo(v)}
                    className="group text-left flex gap-3 p-2.5 rounded-xl bg-[#111722] border border-white/10 hover:border-emerald-400/50 transition-colors"
                  >
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      referrerPolicy="no-referrer"
                      className="w-28 aspect-video rounded-lg object-cover shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white line-clamp-2">{v.title}</p>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-1">{v.channelTitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* DIGITAL TASBIH (JanaTube signature feature!) */}
        {tab === "tasbih" ? (
          <section className="max-w-md mx-auto py-4 space-y-6 text-center">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-white">Raqamli Tasbeh</h2>
              <p className="text-xs text-slate-400 tabular-nums">
                Umumiy zikrlar: {tasbihState.total} ta
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {ZIKR_PHRASES.map((p, idx) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTasbihPhraseIdx(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] ${
                    tasbihPhraseIdx === idx
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={tapTasbih}
              className="w-56 h-56 mx-auto rounded-full bg-gradient-to-br from-emerald-500/20 to-teal-900/40 border-2 border-emerald-400/50 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2 shadow-xl shadow-emerald-950/60"
            >
              <span className="text-sm font-medium text-emerald-300">
                {ZIKR_PHRASES[tasbihPhraseIdx]}
              </span>
              <span className="font-mono text-6xl font-bold text-white tabular-nums">
                {tasbihState.count}
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                {tasbihTarget > 0 ? `/ ${tasbihTarget}` : "Çeksiz"}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2">
              {[33, 99, 100, 0].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTasbihTarget(t)}
                  className={`px-3.5 h-10 rounded-lg text-xs font-medium tabular-nums ${
                    tasbihTarget === t ? "bg-white text-slate-950" : "bg-white/10 text-slate-200"
                  }`}
                >
                  {t === 0 ? "∞" : t}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTasbihState((prev) => ({ ...prev, count: 0 }))}
                title="Sanoqni nolga tuşiriş"
                className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </section>
        ) : null}
      </main>

      {/* Floating Popup / Mini-Player (JanaTube signature multitasking mode!) */}
      {hasActiveMedia && isPopup ? (
        <div className="fixed bottom-20 right-3 z-50 w-64 rounded-2xl bg-[#111722] border border-white/15 shadow-2xl overflow-hidden">
          <div className="relative aspect-video bg-black">
            {activeLocal ? (
              activeLocal.kind === "video" ? (
                <video
                  ref={videoElRef}
                  src={activeLocal.url}
                  autoPlay
                  controls
                  loop={loopOn}
                  onEnded={handleTrackEnded}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1">
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                  <p className="text-[11px] text-white line-clamp-1">{activeLocal.name}</p>
                  <audio
                    ref={audioElRef}
                    src={activeLocal.url}
                    autoPlay
                    controls
                    loop={loopOn}
                    onEnded={handleTrackEnded}
                    className="w-full h-7"
                  />
                </div>
              )
            ) : activeVideo ? (
              playerMode === "proxy" && detail?.directStreamUrl ? (
                <video
                  ref={videoElRef}
                  src={detail.directStreamUrl}
                  autoPlay
                  controls
                  loop={loopOn}
                  onEnded={handleTrackEnded}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <iframe
                  title={activeVideo.title}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.id)}?autoplay=1&enablejsapi=1&rel=0`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="w-full h-full border-0"
                />
              )
            ) : null}
          </div>
          <div className="px-2.5 py-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-white truncate flex-1">
              {activeLocal ? activeLocal.name : activeVideo?.title}
            </p>
            <button
              type="button"
              onClick={playNextNow}
              aria-label="Keyingi"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPopup(false)}
              aria-label="Kattalashtirish"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveVideo(null);
                setActiveLocal(null);
                setIsPopup(false);
              }}
              aria-label="Yopish"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Bottom Thumb Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#090D12]/95 backdrop-blur-md border-t border-white/10">
        <div className="max-w-7xl mx-auto h-full grid grid-cols-4 items-center">
          {(
            [
              { id: "home", label: "Asosiy", icon: Home },
              { id: "local", label: "Fayllar", icon: FolderOpen },
              { id: "library", label: "Kutubxona", icon: Bookmark },
              { id: "tasbih", label: "Tasbeh", icon: Sparkles },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (hasActiveMedia) setIsPopup(true);
                  setTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                  active ? "text-emerald-400" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
