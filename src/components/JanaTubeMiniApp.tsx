import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Download,
  FolderOpen,
  Gauge,
  Home,
  Loader2,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  RotateCw,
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
const LEGACY_HIST_KEY = "cinerova_jt_hist_v1";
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

function safeDownloadFilename(title: string): string {
  const clean = (title || "qoshiq")
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 60);
  return `${clean || "qoshiq"}.mp4`;
}

export function JanaTubeMiniApp() {
  const [tab, setTab] = useState<"home" | "local" | "library" | "tasbih">("home");
  const [category, setCategory] = useState<string>("music");
  const [queryInput, setQueryInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreRound, setMoreRound] = useState(0);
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
  const [safeMode, setSafeMode] = useState(false);
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(() => {
    try {
      const r = localStorage.getItem(AUTOPLAY_KEY);
      return r === null ? true : r === "1";
    } catch {
      return true;
    }
  });

  // Favorites ONLY — ZERO watch/search history!
  const [favs, setFavs] = useState<VideoItem[]>(() => loadVideos(FAV_KEY));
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
  const popupIframeRef = useRef<HTMLIFrameElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playedIdsRef = useRef<Set<string>>(new Set());
  const embedCurrentTimeRef = useRef<number>(0);
  const endingGuardRef = useRef<string | null>(null);
  const feedAbortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    // Wipe any legacy history stored by older versions
    try {
      localStorage.removeItem(LEGACY_HIST_KEY);
    } catch {
      // ignore
    }
    const wa = (window as unknown as {
      Telegram?: {
        WebApp?: { ready?: () => void; expand?: () => void; setHeaderColor?: (c: string) => void };
      };
    }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    wa?.setHeaderColor?.("#090D12");
    return () => {
      feedAbortRef.current?.abort();
    };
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

  const fetchFeed = useCallback(async (cat: string, q: string, extraVariant = 0, append = false) => {
    feedAbortRef.current?.abort();
    const ctrl = new AbortController();
    feedAbortRef.current = ctrl;

    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const base = q
        ? `${q} music`
        : CATEGORY_MUSIC_QUERIES[cat] || "eng sara qoshiqlar music";
      const suffixes = ["", " audio", " remix", " live", " official"];
      const queryWithVariant = `${base}${suffixes[extraVariant % suffixes.length]}`;
      const qs = new URLSearchParams({ q: queryWithVariant, limit: "36" });
      const res = await fetch(`/api/youtube/search?${qs.toString()}`, {
        cache: "no-store",
        signal: ctrl.signal,
      });
      const data = await res.json();
      if (ctrl.signal.aborted) return;
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || "Qöşiqlarni yuklab bölmadi.");
      }
      if (append) {
        setVideos((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...(data.items as VideoItem[]).filter((x) => !seen.has(x.id))];
        });
      } else {
        setVideos(data.items as VideoItem[]);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Tarmoq xatoligi.");
      if (!append) setVideos([]);
    } finally {
      if (!ctrl.signal.aborted) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    if (tab === "home") {
      setMoreRound(0);
      void fetchFeed(category, activeSearch, 0, false);
    }
  }, [tab, category, activeSearch, fetchFeed]);

  const sendYouTubeIframeCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      const frame = isPopup ? popupIframeRef.current : iframeRef.current;
      try {
        frame?.contentWindow?.postMessage(
          JSON.stringify({ event: "command", func, args }),
          "*"
        );
      } catch {
        // ignore cross-origin issues
      }
    },
    [isPopup]
  );

  const registerYouTubeIframeListener = useCallback((frame: HTMLIFrameElement | null) => {
    try {
      frame?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
        "*"
      );
      frame?.contentWindow?.postMessage(
        JSON.stringify({
          event: "command",
          func: "addEventListener",
          args: ["onStateChange"],
        }),
        "*"
      );
    } catch {
      // ignore
    }
  }, []);

  const openOnlineVideo = useCallback((video: VideoItem) => {
    setActiveLocal(null);
    setActiveVideo(video);
    setIsPopup(false);
    setDetail(null);
    setDetailLoading(true);
    setPlayerMode("proxy");
    embedCurrentTimeRef.current = 0;
    endingGuardRef.current = null;
    playedIdsRef.current.add(video.id);
    window.scrollTo({ top: 0, behavior: "smooth" });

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
    const pool = [...videos, ...(detail?.related || [])];
    const nextFresh = pool.find((v) => v.id !== activeVideo.id && !playedIdsRef.current.has(v.id));
    if (nextFresh) return nextFresh;
    const idx = pool.findIndex((v) => v.id === activeVideo.id);
    if (idx >= 0 && pool.length > 1) return pool[(idx + 1) % pool.length];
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
    if (!autoPlayNext) return;
    const currentId = activeLocal?.id || activeVideo?.id || "";
    if (!currentId || endingGuardRef.current === currentId) return;
    endingGuardRef.current = currentId;
    playNextNow();
  }, [loopOn, autoPlayNext, activeLocal, activeVideo, playNextNow]);

  const seekBySeconds = useCallback(
    (delta: number) => {
      if (activeLocal?.kind === "audio" && audioElRef.current) {
        const el = audioElRef.current;
        const maxDur = Number.isFinite(el.duration) ? el.duration : el.currentTime + Math.abs(delta);
        el.currentTime = Math.max(0, Math.min(maxDur, el.currentTime + delta));
        return;
      }
      if ((activeLocal?.kind === "video" || playerMode === "proxy") && videoElRef.current) {
        const el = videoElRef.current;
        const maxDur = Number.isFinite(el.duration) ? el.duration : el.currentTime + Math.abs(delta);
        el.currentTime = Math.max(0, Math.min(maxDur, el.currentTime + delta));
        return;
      }
      // YouTube embed iframe seek via postMessage
      const target = Math.max(0, embedCurrentTimeRef.current + delta);
      embedCurrentTimeRef.current = target;
      sendYouTubeIframeCommand("seekTo", [target, true]);
    },
    [activeLocal, playerMode, sendYouTubeIframeCommand]
  );

  // Listen for YouTube embed currentTime + ENDED events
  useEffect(() => {
    if (!activeVideo || playerMode !== "embed") return;
    const onMsg = (ev: MessageEvent) => {
      try {
        const parsed = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
        if (typeof parsed?.info?.currentTime === "number") {
          embedCurrentTimeRef.current = parsed.info.currentTime;
        }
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

  // Submitting search immediately opens fresh results view (minimizes player into popup so it never blocks!)
  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const clean = queryInput.trim();
    if (hasActiveMedia) setIsPopup(true);
    setTab("home");
    setMoreRound(0);
    setVideos([]);
    setActiveSearch(clean);
    window.scrollTo({ top: 0, behavior: "smooth" });
    searchInputRef.current?.blur();
    if (clean === activeSearch) {
      void fetchFeed(category, clean, 0, false);
    }
  };

  const handleLoadMore = () => {
    const nextRound = moreRound + 1;
    setMoreRound(nextRound);
    void fetchFeed(category, activeSearch, nextRound, true);
  };

  const embedOrigin =
    typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : "";

  const activeDownloadUrl = activeVideo
    ? `/api/youtube/stream/${encodeURIComponent(activeVideo.id)}?download=1&filename=${encodeURIComponent(
        safeDownloadFilename(activeVideo.title)
      )}`
    : activeLocal
      ? activeLocal.url
      : null;

  return (
    <div className="min-h-screen bg-[#090D12] text-slate-100 pb-24">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#090D12]/92 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              setTab("home");
              setActiveSearch("");
              setQueryInput("");
              if (hasActiveMedia) setIsPopup(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-1 min-h-[44px] cursor-pointer"
          >
            <span className="text-emerald-400">Jana</span>Tube
          </button>

          <form onSubmit={handleSearch} className="flex-1 max-w-md relative flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                autoComplete="off"
                placeholder="Qöşiq yoki xonanda izlang..."
                className="w-full h-10 pl-9 pr-8 rounded-lg bg-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              {queryInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput("");
                    setActiveSearch("");
                  }}
                  aria-label="Tozalaş"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
            <button
              type="submit"
              className="h-10 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              Izlaş
            </button>
          </form>

          <button
            type="button"
            onClick={() => setSafeMode((prev) => !prev)}
            title="Ixtiyoriy filtr"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 min-h-[38px] hidden sm:inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              safeMode ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-slate-300"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{safeMode ? "Filtr" : "Çeklovsiz"}</span>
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
                    key={`emb_${activeVideo.id}`}
                    title={activeVideo.title}
                    src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.id)}?autoplay=1&enablejsapi=1&rel=0${embedOrigin}`}
                    onLoad={() => registerYouTubeIframeListener(iframeRef.current)}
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
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  >
                    <PictureInPicture2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPopup(true)}
                    title="Kiçraytiriş"
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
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
                    title="Yopiş"
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* -10s / +10s / Next / Download primary transport controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => seekBySeconds(-10)}
                  className="px-3.5 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>-10s</span>
                </button>
                <button
                  type="button"
                  onClick={() => seekBySeconds(10)}
                  className="px-3.5 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>+10s</span>
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={playNextNow}
                  className="px-3.5 h-10 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Keyingi</span>
                </button>
                {activeDownloadUrl ? (
                  <a
                    href={activeDownloadUrl}
                    download={activeLocal ? activeLocal.name : safeDownloadFilename(activeVideo?.title || "qoshiq")}
                    className="px-3.5 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Yuklab oliş</span>
                  </a>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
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
                  className={`px-3 h-9 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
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
                  className={`px-3 h-9 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    autoPlayNext ? "bg-emerald-500/25 text-emerald-300" : "bg-white/10 text-slate-200"
                  }`}
                >
                  Avto-keyingi: {autoPlayNext ? "yoqiq" : "öçiq"}
                </button>

                {activeVideo ? (
                  <button
                    type="button"
                    onClick={() => toggleFav(activeVideo)}
                    className="px-3 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {favs.some((f) => f.id === activeVideo.id) ? (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" />
                        Saqlangan
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5" />
                        Saqlaş
                      </>
                    )}
                  </button>
                ) : null}

                {activeVideo ? (
                  <button
                    type="button"
                    onClick={() => setPlayerMode((m) => (m === "proxy" ? "embed" : "proxy"))}
                    className="px-3 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-300 cursor-pointer"
                  >
                    {playerMode === "proxy" ? "Embed rejimi" : "Proksi rejimi"}
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        {/* HOME: Online Music Feed */}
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
                      setMoreRound(0);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors cursor-pointer ${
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
                onClick={() => void fetchFeed(category, activeSearch, 0, false)}
                title="Yangilaş"
                className="px-3 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>

            {activeSearch ? (
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span>
                  Qidiruv: <strong className="text-white">«{activeSearch}»</strong> ({shownOnline.length} ta)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSearch("");
                    setQueryInput("");
                  }}
                  className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                >
                  Tozalaş
                </button>
              </div>
            ) : null}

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
            ) : shownOnline.length === 0 ? (
              <div className="rounded-xl bg-[#111722] border border-white/10 p-6 text-center space-y-2">
                <p className="text-sm text-slate-200">Bu sörov böyiça qöşiq topilmadi.</p>
                <button
                  type="button"
                  onClick={() => void fetchFeed(category, activeSearch, 1, false)}
                  className="px-4 h-10 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Qayta qidiriş
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {shownOnline.map((v) => {
                    const dlUrl = `/api/youtube/stream/${encodeURIComponent(v.id)}?download=1&filename=${encodeURIComponent(
                      safeDownloadFilename(v.title)
                    )}`;
                    return (
                      <div key={v.id} className="group flex flex-col space-y-2">
                        <button
                          type="button"
                          onClick={() => openOnlineVideo(v)}
                          className="text-left space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-xl cursor-pointer"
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
                        </button>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="truncate">
                            {v.channelTitle}
                            {v.viewsText ? ` · ${v.viewsText}` : ""}
                          </span>
                          <a
                            href={dlUrl}
                            download={safeDownloadFilename(v.title)}
                            title="Yuklab oliş"
                            aria-label="Yuklab oliş"
                            className="h-7 px-2 rounded-md bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 inline-flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Yuklaş</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="h-11 px-6 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {loadingMore ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    {loadingMore ? "Yuklanmoqda..." : "Yana qöşiqlar yuklaş"}
                  </button>
                </div>
              </>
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
                  Telefon yoki kompyuterdagi video va musiqalarni internetsiz öynating (0.5×–3× tezlik, -10s/+10s va suzuvçi oyna bilan).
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
                className="px-4 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                Fayl tanlaş
              </button>
            </div>

            {localFiles.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-12 rounded-2xl border border-dashed border-white/20 bg-[#111722] hover:border-emerald-400/60 flex flex-col items-center justify-center gap-2 text-slate-300 transition-colors cursor-pointer"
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
                      className="flex-1 text-left flex items-center gap-3 min-w-0 cursor-pointer"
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
                      aria-label="Öçiriş"
                      className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* LIBRARY: Favorites ONLY (No History!) */}
        {tab === "library" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-emerald-400" />
                Sevimlilar ({favs.length})
              </h2>
              <span className="text-xs text-slate-500">Tarix saqlanmaydi</span>
            </div>

            {favs.length === 0 ? (
              <p className="text-sm text-slate-400 py-8">Hozirça saqlangan qöşiq yöq.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {favs.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => openOnlineVideo(v)}
                    className="group text-left flex gap-3 p-2.5 rounded-xl bg-[#111722] border border-white/10 hover:border-emerald-400/50 transition-colors cursor-pointer"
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

        {/* DIGITAL TASBIH */}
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[36px] cursor-pointer ${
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
              className="w-56 h-56 mx-auto rounded-full bg-gradient-to-br from-emerald-500/20 to-teal-900/40 border-2 border-emerald-400/50 active:scale-95 transition-transform flex flex-col items-center justify-center gap-2 shadow-xl shadow-emerald-950/60 cursor-pointer"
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
                  className={`px-3.5 h-10 rounded-lg text-xs font-medium tabular-nums cursor-pointer ${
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
                className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </section>
        ) : null}
      </main>

      {/* Floating Popup / Mini-Player */}
      {hasActiveMedia && isPopup ? (
        <div className="fixed bottom-20 right-3 z-50 w-72 rounded-2xl bg-[#111722] border border-white/15 shadow-2xl overflow-hidden">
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
                  ref={popupIframeRef}
                  key={`pop_${activeVideo.id}`}
                  title={activeVideo.title}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(activeVideo.id)}?autoplay=1&enablejsapi=1&rel=0${embedOrigin}`}
                  onLoad={() => registerYouTubeIframeListener(popupIframeRef.current)}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="w-full h-full border-0"
                />
              )
            ) : null}
          </div>
          <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
            <p className="text-[11px] font-medium text-white truncate flex-1">
              {activeLocal ? activeLocal.name : activeVideo?.title}
            </p>
            <button
              type="button"
              onClick={() => seekBySeconds(-10)}
              aria-label="-10s"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => seekBySeconds(10)}
              aria-label="+10s"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={playNextNow}
              aria-label="Keyingi"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <SkipForward className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setIsPopup(false)}
              aria-label="Kattalaştiriş"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveVideo(null);
                setActiveLocal(null);
                setIsPopup(false);
              }}
              aria-label="Yopiş"
              className="w-7 h-7 rounded-md bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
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
              { id: "library", label: "Sevimlilar", icon: Bookmark },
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
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors cursor-pointer ${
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
