import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ChevronRight,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Newspaper,
  Play,
  Search,
  Video,
  X,
} from "lucide-react";

type SearchTab = "web" | "images" | "videos" | "news";

interface WebResult {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  isDirectFile?: boolean;
  downloadUrl: string;
}

interface ImageResult {
  title: string;
  imageUrl: string;
  proxyUrl: string;
  thumbProxyUrl: string;
  sourceUrl: string;
  width?: number;
  height?: number;
  downloadUrl: string;
}

interface VideoResult {
  title: string;
  url: string;
  domain: string;
  duration?: string;
  thumbProxyUrl?: string;
  youtubeId?: string;
  downloadUrl: string;
}

interface NewsResult {
  title: string;
  url: string;
  source: string;
  age?: string;
  snippet: string;
  downloadUrl: string;
}

export function GoogleSearchMiniApp() {
  // ZERO history: all search state lives strictly in volatile React memory
  const [queryInput, setQueryInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [tab, setTab] = useState<SearchTab>("web");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [webItems, setWebItems] = useState<WebResult[]>([]);
  const [imageItems, setImageItems] = useState<ImageResult[]>([]);
  const [videoItems, setVideoItems] = useState<VideoResult[]>([]);
  const [newsItems, setNewsItems] = useState<NewsResult[]>([]);

  const [previewImage, setPreviewImage] = useState<ImageResult | null>(null);
  const [previewVideo, setPreviewVideo] = useState<VideoResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const wa = (window as unknown as {
      Telegram?: {
        WebApp?: { ready?: () => void; expand?: () => void; setHeaderColor?: (c: string) => void };
      };
    }).Telegram?.WebApp;
    wa?.ready?.();
    wa?.expand?.();
    wa?.setHeaderColor?.("#121316");

    // Ensure no leftover browser-side query cache is ever persisted
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runSearch = useCallback(
    async (q: string, nextTab: SearchTab, nextPage: number, append: boolean) => {
      const clean = q.trim();
      if (!clean) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      if (append) setLoadingMore(true);
      else setLoading(true);
      setError("");

      try {
        const qs = new URLSearchParams({ q: clean, tab: nextTab, page: String(nextPage) });
        const res = await fetch(`/api/google/search?${qs.toString()}`, {
          cache: "no-store",
          signal: ctrl.signal,
        });
        const data = await res.json();
        if (ctrl.signal.aborted) return;
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || "Qidiruvda xatolik yuz berdi.");
        }
        if (nextTab === "web") {
          const incoming: WebResult[] = Array.isArray(data.web) ? data.web : [];
          setWebItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.url));
            return [...prev, ...incoming.filter((x) => !seen.has(x.url))];
          });
        } else if (nextTab === "images") {
          const incoming: ImageResult[] = Array.isArray(data.images) ? data.images : [];
          setImageItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.imageUrl));
            return [...prev, ...incoming.filter((x) => !seen.has(x.imageUrl))];
          });
        } else if (nextTab === "videos") {
          const incoming: VideoResult[] = Array.isArray(data.videos) ? data.videos : [];
          setVideoItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.url));
            return [...prev, ...incoming.filter((x) => !seen.has(x.url))];
          });
        } else {
          const incoming: NewsResult[] = Array.isArray(data.news) ? data.news : [];
          setNewsItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((x) => x.url));
            return [...prev, ...incoming.filter((x) => !seen.has(x.url))];
          });
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Tarmoq xatoligi.");
      } finally {
        if (!ctrl.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    []
  );

  const submitQuery = (e?: FormEvent) => {
    e?.preventDefault();
    const clean = queryInput.trim();
    if (!clean) return;
    setPreviewImage(null);
    setPreviewVideo(null);
    setActiveQuery(clean);
    setPage(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
    void runSearch(clean, tab, 1, false);
  };

  const switchTab = (nextTab: SearchTab) => {
    setTab(nextTab);
    setPage(1);
    if (activeQuery) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      void runSearch(activeQuery, nextTab, 1, false);
    }
  };

  const loadMore = () => {
    if (!activeQuery || loadingMore) return;
    const next = page + 1;
    setPage(next);
    void runSearch(activeQuery, tab, next, true);
  };

  const clearAll = () => {
    abortRef.current?.abort();
    setQueryInput("");
    setActiveQuery("");
    setWebItems([]);
    setImageItems([]);
    setVideoItems([]);
    setNewsItems([]);
    setPreviewImage(null);
    setPreviewVideo(null);
    setError("");
    setPage(1);
    inputRef.current?.focus();
  };

  const wordmark = (sizeClass: string) => (
    <span className={`font-display font-bold tracking-tight select-none ${sizeClass}`}>
      <span className="text-[#4285F4]">G</span>
      <span className="text-[#EA4335]">o</span>
      <span className="text-[#FBBC05]">o</span>
      <span className="text-[#4285F4]">g</span>
      <span className="text-[#34A853]">l</span>
      <span className="text-[#EA4335]">e</span>
    </span>
  );

  const currentCount =
    tab === "web"
      ? webItems.length
      : tab === "images"
        ? imageItems.length
        : tab === "videos"
          ? videoItems.length
          : newsItems.length;

  const tabs: Array<{ id: SearchTab; label: string; icon: typeof Search }> = [
    { id: "web", label: "Hammasi", icon: Search },
    { id: "images", label: "Rasmlar", icon: ImageIcon },
    { id: "videos", label: "Videolar", icon: Video },
    { id: "news", label: "Yangiliklar", icon: Newspaper },
  ];

  // Clean Google-like home state before searching
  if (!activeQuery) {
    return (
      <div className="min-h-screen bg-[#121316] text-neutral-100 flex flex-col items-center justify-center px-4 pb-16">
        <div className="w-full max-w-xl flex flex-col items-center gap-7">
          {wordmark("text-5xl sm:text-6xl")}

          <form onSubmit={submitQuery} className="w-full relative">
            <Search className="w-5 h-5 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="İstalgan narsani qidiring (çeklovsiz)..."
              autoFocus
              autoComplete="off"
              className="w-full h-13 pl-12 pr-28 rounded-full bg-[#1E2025] border border-white/15 text-base text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#4285F4] shadow-lg"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-10 px-5 rounded-full bg-[#4285F4] hover:bg-[#3372dc] text-white text-sm font-semibold cursor-pointer"
            >
              Qidiriş
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-4 h-10 rounded-full text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#4285F4]/20 text-[#8AB4F8] border border-[#4285F4]/50"
                      : "bg-white/5 text-neutral-300 border border-white/10 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-neutral-500 text-center">
            Tarix saqlanmaydi · Çeklovsiz qidiruv · Rasm, video va sahifalarni yuklab oliş
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121316] text-neutral-100 pb-20">
      {/* Sticky Google Search Header */}
      <header className="sticky top-0 z-30 bg-[#121316]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 pt-3 pb-0 space-y-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={clearAll}
              className="shrink-0 cursor-pointer min-h-[40px] flex items-center"
              aria-label="Bosh sahifa"
            >
              {wordmark("text-xl sm:text-2xl")}
            </button>

            <form onSubmit={submitQuery} className="flex-1 relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                autoComplete="off"
                placeholder="Qidiriş..."
                className="w-full h-10 pl-10 pr-20 rounded-full bg-[#1E2025] border border-white/15 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#4285F4]"
              />
              {queryInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Tozalaş"
                  className="absolute right-10 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
              <button
                type="submit"
                aria-label="Qidiriş"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8AB4F8] hover:text-white p-1.5 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Search Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? "border-[#8AB4F8] text-[#8AB4F8]"
                      : "border-transparent text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {error ? (
          <div className="rounded-xl bg-rose-950/50 border border-rose-500/30 p-4 text-sm text-rose-200 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void runSearch(activeQuery, tab, 1, false)}
              className="px-3 h-9 rounded-lg bg-rose-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Qayta
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4 py-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-40 rounded bg-white/5 animate-pulse" />
                <div className="h-5 w-3/4 rounded bg-white/10 animate-pulse" />
                <div className="h-3 w-full rounded bg-white/5 animate-pulse" />
              </div>
            ))}
          </div>
        ) : currentCount === 0 ? (
          <div className="rounded-2xl bg-[#1A1C22] border border-white/10 p-8 text-center space-y-2">
            <p className="text-sm font-medium text-neutral-200">
              «{activeQuery}» böyiça hozirça natija topilmadi.
            </p>
            <p className="text-xs text-neutral-400">
              Boşqa kalit söz yozing yoki yuqoridagi bölimni almaştirib köring.
            </p>
          </div>
        ) : (
          <>
            {/* WEB RESULTS */}
            {tab === "web" ? (
              <div className="space-y-4">
                {webItems.map((item) => (
                  <article
                    key={item.url}
                    className="rounded-xl bg-[#1A1C22] border border-white/10 p-4 space-y-2"
                  >
                    <p className="text-xs text-neutral-400 truncate">{item.domain}</p>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-base sm:text-lg font-semibold text-[#8AB4F8] hover:underline leading-snug"
                    >
                      {item.title}
                    </a>
                    {item.snippet ? (
                      <p className="text-sm text-neutral-300 leading-relaxed">{item.snippet}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={item.downloadUrl}
                        download
                        className="h-9 px-3.5 rounded-lg bg-[#4285F4]/15 hover:bg-[#4285F4]/30 text-[#8AB4F8] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {item.isDirectFile ? "Faylni yuklab oliş" : "Yuklab oliş"}
                      </a>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="h-9 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Oçiş
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {/* IMAGE RESULTS */}
            {tab === "images" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {imageItems.map((img) => (
                  <div
                    key={img.imageUrl}
                    className="rounded-xl overflow-hidden bg-[#1A1C22] border border-white/10 flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewImage(img)}
                      className="aspect-square w-full bg-black overflow-hidden cursor-pointer"
                    >
                      <img
                        src={img.thumbProxyUrl}
                        alt={img.title}
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                      />
                    </button>
                    <div className="p-2.5 flex items-center justify-between gap-2">
                      <p className="text-xs text-neutral-300 truncate flex-1">{img.title}</p>
                      <a
                        href={img.downloadUrl}
                        download
                        title="Rasmni yuklab oliş"
                        aria-label="Rasmni yuklab oliş"
                        className="h-8 w-8 rounded-lg bg-[#4285F4]/20 hover:bg-[#4285F4] text-[#8AB4F8] hover:text-white flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {/* VIDEO RESULTS */}
            {tab === "videos" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {videoItems.map((vid) => (
                  <article
                    key={vid.url}
                    className="rounded-xl overflow-hidden bg-[#1A1C22] border border-white/10 flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewVideo(vid)}
                      className="relative aspect-video w-full bg-black overflow-hidden group cursor-pointer"
                    >
                      {vid.thumbProxyUrl ? (
                        <img
                          src={vid.thumbProxyUrl}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-500">
                          <Video className="w-8 h-8" />
                        </div>
                      )}
                      <span className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-85 group-hover:opacity-100">
                        <span className="h-11 w-11 rounded-full bg-[#4285F4] text-white flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </span>
                      </span>
                      {vid.duration ? (
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[11px] font-medium text-white tabular-nums">
                          {vid.duration}
                        </span>
                      ) : null}
                    </button>
                    <div className="p-3 flex-1 flex flex-col gap-2">
                      <p className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                        {vid.title}
                      </p>
                      <p className="text-xs text-neutral-400 truncate mt-auto">{vid.domain}</p>
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={vid.downloadUrl}
                          download
                          className="h-8 px-3 rounded-lg bg-[#4285F4]/15 hover:bg-[#4285F4]/30 text-[#8AB4F8] text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Yuklab oliş
                        </a>
                        <a
                          href={vid.url}
                          target="_blank"
                          rel="noreferrer"
                          className="h-8 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-300 text-xs inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Oçiş
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {/* NEWS RESULTS */}
            {tab === "news" ? (
              <div className="space-y-3.5">
                {newsItems.map((n) => (
                  <article
                    key={n.url}
                    className="rounded-xl bg-[#1A1C22] border border-white/10 p-4 space-y-2"
                  >
                    <p className="text-xs text-neutral-400">
                      {n.source}
                      {n.age ? ` · ${n.age}` : ""}
                    </p>
                    <a
                      href={n.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-base font-semibold text-[#8AB4F8] hover:underline leading-snug"
                    >
                      {n.title}
                    </a>
                    {n.snippet ? (
                      <p className="text-sm text-neutral-300 leading-relaxed">{n.snippet}</p>
                    ) : null}
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={n.downloadUrl}
                        download
                        className="h-9 px-3.5 rounded-lg bg-[#4285F4]/15 hover:bg-[#4285F4]/30 text-[#8AB4F8] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Yuklab oliş
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {/* Load More */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="h-11 px-6 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loadingMore ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
                {loadingMore ? "Yuklanmoqda..." : "Yana natijalar"}
              </button>
            </div>
          </>
        )}
      </main>

      {/* In-app Image Lightbox */}
      {previewImage ? (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-[#1A1C22] border border-white/10 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
              <p className="text-sm font-semibold text-white truncate">{previewImage.title}</p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Yopiş"
                className="h-9 w-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[68vh] overflow-hidden">
              <img
                src={previewImage.proxyUrl}
                alt={previewImage.title}
                className="max-h-[68vh] w-auto object-contain"
              />
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
              <a
                href={previewImage.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[#8AB4F8] hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Manba
              </a>
              <a
                href={previewImage.downloadUrl}
                download
                className="h-10 px-5 rounded-full bg-[#4285F4] hover:bg-[#3372dc] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Yuklab oliş
              </a>
            </div>
          </div>
        </div>
      ) : null}

      {/* In-app Video Modal */}
      {previewVideo ? (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewVideo(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-[#1A1C22] border border-white/10 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
              <p className="text-sm font-semibold text-white truncate">{previewVideo.title}</p>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                aria-label="Yopiş"
                className="h-9 w-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black flex items-center justify-center">
              {previewVideo.youtubeId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${encodeURIComponent(previewVideo.youtubeId)}?autoplay=1&rel=0`}
                  title={previewVideo.title}
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="p-6 text-center space-y-3">
                  <p className="text-sm text-neutral-300">
                    Videoni yuklab olişingiz yoki manbada oçişingiz mumkin.
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <a
                      href={previewVideo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="h-10 px-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Oçiş
                    </a>
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
              <span className="text-xs text-neutral-400">{previewVideo.domain}</span>
              <a
                href={previewVideo.downloadUrl}
                download
                className="h-10 px-5 rounded-full bg-[#4285F4] hover:bg-[#3372dc] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Yuklab oliş
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
