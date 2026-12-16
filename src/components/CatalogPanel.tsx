import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Download,
  Edit3,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import type {
  AccessTier,
  CatalogCategory,
  EpisodeItem,
  ImportChannel,
  MovieItem,
  MovieQuality,
  SeriesGapReport,
  SeriesSeason,
  TitleAnalysisResult,
} from "../types/kino";
import { MoviePoster } from "./MoviePoster";

interface CatalogPanelProps {
  movies: MovieItem[];
  categories: CatalogCategory[];
  seasons: SeriesSeason[];
  episodes: EpisodeItem[];
  importChannels: ImportChannel[];
  prefillTitle?: string | null;
  onClearPrefill?: () => void;
  onAddMovie: (movie: Omit<MovieItem, "id" | "views">) => void;
  onUpdateMovie: (id: string, patch: Partial<MovieItem>) => void;
  onDeleteMovie: (id: string) => void;
  onAddSeason: (input: {
    seriesId: string;
    seasonNumber: number;
    title?: string;
  }) => Promise<void>;
  onDeleteSeason: (seasonId: string) => Promise<void>;
  onAddEpisode: (input: {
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
  }) => Promise<void>;
  onDeleteEpisode: (episodeId: string) => Promise<void>;
  onBulkImport: (payload: {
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
  }) => Promise<number>;
  onAddCategory?: (input: { name: string; description?: string }) => Promise<void>;
  onRefreshState?: () => Promise<void>;
  onTestInBot: (code: string) => void;
}

export function CatalogPanel({
  movies,
  categories,
  seasons,
  episodes,
  importChannels,
  prefillTitle,
  onClearPrefill,
  onAddMovie,
  onUpdateMovie,
  onDeleteMovie,
  onAddSeason,
  onDeleteSeason,
  onAddEpisode,
  onDeleteEpisode,
  onBulkImport,
  onAddCategory,
  onRefreshState,
  onTestInBot,
}: CatalogPanelProps) {
  const [subTab, setSubTab] = useState<"catalog" | "codes" | "import">("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [tierFilter, setTierFilter] = useState<"all" | AccessTier>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [managingSeriesId, setManagingSeriesId] = useState<string | null>(null);

  // Category creation state
  const [showCategoryInput, setShowCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Movie form fields
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [originalTitle, setOriginalTitle] = useState("");
  const [categoryId, setCategoryId] = useState("kino");
  const [genre, setGenre] = useState("Sarguzasht");
  const [year, setYear] = useState("2026");
  const [durationMin, setDurationMin] = useState("115");
  const [quality, setQuality] = useState<MovieQuality>("4K UHD");
  const [language, setLanguage] = useState("O‘zbekcha dublyaj");
  const [accessTier, setAccessTier] = useState<AccessTier>("free");
  const [isPremiere, setIsPremiere] = useState(true);
  const [premiereDays, setPremiereDays] = useState("14");
  const [isPublished, setIsPublished] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);
  const [posterUrl, setPosterUrl] = useState("");
  const [posterFileId, setPosterFileId] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [telegramFileId, setTelegramFileId] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [smartCheckBusy, setSmartCheckBusy] = useState(false);
  const [titleAnalysis, setTitleAnalysis] = useState<TitleAnalysisResult | null>(null);

  // Series season & episode forms
  const [newSeasonNum, setNewSeasonNum] = useState("1");
  const [newSeasonTitle, setNewSeasonTitle] = useState("");
  const [seasonBusy, setSeasonBusy] = useState(false);

  const [epSeason, setEpSeason] = useState("1");
  const [epNumber, setEpNumber] = useState("1");
  const [epTitle, setEpTitle] = useState("");
  const [epCode, setEpCode] = useState("");
  const [epVideoUrl, setEpVideoUrl] = useState("");
  const [epFileId, setEpFileId] = useState("");
  const [epDuration, setEpDuration] = useState("45");
  const [epAccessTier, setEpAccessTier] = useState<AccessTier>("free");
  const [epBusy, setEpBusy] = useState(false);

  // Series gap analyzer, replace, renumber, batch
  const [gapReport, setGapReport] = useState<SeriesGapReport | null>(null);
  const [gapBusy, setGapBusy] = useState(false);
  const [seriesNotice, setSeriesNotice] = useState<string | null>(null);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [replacingEpId, setReplacingEpId] = useState<string | null>(null);
  const [replaceVideoVal, setReplaceVideoVal] = useState("");
  const [renumberEpId, setRenumberEpId] = useState<string | null>(null);
  const [renumberSeasonVal, setRenumberSeasonVal] = useState("1");
  const [renumberNumVal, setRenumberNumVal] = useState("1");
  const [batchEpOpen, setBatchEpOpen] = useState(false);
  const [batchEpSeason, setBatchEpSeason] = useState("1");
  const [batchEpText, setBatchEpText] = useState("");
  const [batchEpReplace, setBatchEpReplace] = useState(false);
  const [batchEpBusy, setBatchEpBusy] = useState(false);

  // Bulk import form
  const [bulkCategory, setBulkCategory] = useState("kino");
  const [bulkChannelId, setBulkChannelId] = useState(importChannels[0]?.id ?? "");
  const [bulkText, setBulkText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const suggestNextCode = () => {
    const numericCodes = movies
      .map((m) => Number(m.code))
      .filter((n) => Number.isFinite(n));
    const maxCode = numericCodes.length > 0 ? Math.max(...numericCodes) : 1000;
    return String(maxCode + 1);
  };

  const openCreateForm = () => {
    setSubTab("catalog");
    setEditingId(null);
    setCode(suggestNextCode());
    setTitle("");
    setOriginalTitle("");
    setCategoryId("kino");
    setGenre("Sarguzasht");
    setYear("2026");
    setDurationMin("115");
    setQuality("4K UHD");
    setLanguage("O‘zbekcha dublyaj");
    setAccessTier("free");
    setIsPremiere(true);
    setPremiereDays("14");
    setIsPublished(true);
    setIsCompleted(false);
    setPosterUrl("");
    setPosterFileId("");
    setVideoUrl("");
    setTelegramFileId("");
    setDescription("");
    setFormError(null);
    setTitleAnalysis(null);
    setShowForm(true);
  };

  useEffect(() => {
    if (prefillTitle) {
      setSubTab("catalog");
      setEditingId(null);
      const numericCodes = movies
        .map((m) => Number(m.code))
        .filter((n) => Number.isFinite(n));
      const maxCode = numericCodes.length > 0 ? Math.max(...numericCodes) : 1000;
      setCode(String(maxCode + 1));
      setTitle(prefillTitle);
      setOriginalTitle("");
      setCategoryId("kino");
      setGenre("Sarguzasht");
      setYear("2026");
      setDurationMin("115");
      setQuality("4K UHD");
      setLanguage("O‘zbekcha dublyaj");
      setAccessTier("free");
      setIsPremiere(true);
      setPremiereDays("14");
      setIsPublished(true);
      setIsCompleted(false);
      setPosterUrl("");
      setPosterFileId("");
      setVideoUrl("");
      setTelegramFileId("");
      setDescription("");
      setFormError(null);
      setTitleAnalysis(null);
      setShowForm(true);
      onClearPrefill?.();
    }
  }, [prefillTitle, movies, onClearPrefill]);

  const openEditForm = (movie: MovieItem) => {
    setEditingId(movie.id);
    setCode(movie.code);
    setTitle(movie.title);
    setOriginalTitle(movie.originalTitle ?? "");
    setCategoryId(movie.categoryId || "kino");
    setGenre(movie.genre);
    setYear(String(movie.year));
    setDurationMin(String(movie.durationMin));
    setQuality(movie.quality);
    setLanguage(movie.language);
    setAccessTier(movie.accessTier);
    setIsPremiere(Boolean(movie.isPremiere));
    setPremiereDays(
      movie.premiereExpiresAt
        ? String(
            Math.max(1, Math.ceil((movie.premiereExpiresAt - Date.now()) / 86400_000))
          )
        : "0"
    );
    setIsPublished(movie.isPublished !== false);
    setIsCompleted(Boolean(movie.isCompleted));
    setPosterUrl(movie.posterUrl ?? "");
    setPosterFileId(movie.posterFileId ?? "");
    setVideoUrl(movie.videoUrl ?? "");
    setTelegramFileId(movie.telegramFileId ?? "");
    setDescription(movie.description);
    setFormError(null);
    setTitleAnalysis(null);
    setShowForm(true);
  };

  const handleSmartTitleCheck = async () => {
    if (!title.trim()) {
      setFormError("Tekshirish uchun kino nomini kiriting.");
      return;
    }
    setFormError(null);
    setSmartCheckBusy(true);
    try {
      const resp = await fetch("/api/kino/movies/smart-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), year: Number(year) || undefined }),
      });
      const data = await resp.json();
      if (resp.ok && data.analysis) {
        setTitleAnalysis(data.analysis);
      } else {
        setFormError(data.error || "Nomni tekshirib bo‘lmadi.");
      }
    } finally {
      setSmartCheckBusy(false);
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      setCategoryError("Kategoriya nomini kiriting.");
      return;
    }
    setCategoryError(null);
    setCategoryBusy(true);
    try {
      if (onAddCategory) {
        await onAddCategory({ name: newCategoryName.trim() });
      } else {
        const resp = await fetch("/api/kino/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: newCategoryName.trim() }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || "Kategoriya qo‘shishda xatolik.");
        }
        await onRefreshState?.();
      }
      setNewCategoryName("");
      setShowCategoryInput(false);
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : "Kategoriya qo‘shishda xatolik."
      );
    } finally {
      setCategoryBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim() || suggestNextCode();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();

    if (!cleanTitle) {
      setFormError("Film nomi kiritilishi shart.");
      return;
    }

    const duplicate = movies.find(
      (m) => m.code.toLowerCase() === cleanCode.toLowerCase() && m.id !== editingId
    );
    if (duplicate) {
      setFormError(`"${cleanCode}" kodi boshqa filmga biriktirilgan.`);
      return;
    }

    const daysNum = Number(premiereDays);
    const premiereExpiresAt =
      isPremiere && Number.isFinite(daysNum) && daysNum > 0
        ? Date.now() + daysNum * 86400_000
        : undefined;

    const payload: Omit<MovieItem, "id" | "views"> = {
      code: cleanCode,
      title: cleanTitle,
      originalTitle: originalTitle.trim() || undefined,
      categoryId,
      genre: genre.trim() || "Drama",
      year: Number(year) || 2026,
      durationMin: Number(durationMin) || 110,
      quality,
      language: language.trim() || "O‘zbekcha dublyaj",
      accessTier,
      isPremiere,
      premiereExpiresAt,
      isPublished,
      isCompleted,
      posterUrl: posterUrl.trim() || undefined,
      posterFileId: posterFileId.trim() || undefined,
      videoUrl: videoUrl.trim() || undefined,
      telegramFileId: telegramFileId.trim() || undefined,
      description:
        cleanDesc || `${cleanTitle} — yuqori sifatli o‘zbekcha kino.`,
    };

    if (editingId) {
      onUpdateMovie(editingId, payload);
    } else {
      onAddMovie(payload);
    }

    setShowForm(false);
    setEditingId(null);
    setTitleAnalysis(null);
  };

  const handleBulkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (lines.length === 0) {
      setBulkNotice("Kamida bitta qator kiriting.");
      return;
    }
    const items = lines.map((line) => {
      const [t, g, y, v, tier] = line.split("|").map((s) => s.trim());
      return {
        title: t,
        genre: g || "Premyera",
        year: Number(y) || 2026,
        videoUrl: v?.startsWith("http") ? v : undefined,
        telegramFileId: v && !v.startsWith("http") ? v : undefined,
        accessTier: (tier?.toLowerCase() === "vip" ? "vip" : "free") as
          | "free"
          | "vip",
        isPremiere: true,
      };
    });
    setBulkBusy(true);
    setBulkNotice(null);
    try {
      const count = await onBulkImport({
        categoryId: bulkCategory,
        channelId: bulkChannelId || undefined,
        items,
      });
      setBulkText("");
      setBulkNotice(
        `${count} ta kino muvaffaqiyatli import qilindi va avtomatik kodlar berildi.`
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const managingSeries = managingSeriesId
    ? movies.find((m) => m.id === managingSeriesId) ?? null
    : null;
  const seriesSeasons = managingSeries
    ? seasons
        .filter((s) => s.seriesId === managingSeries.id)
        .sort((a, b) => a.seasonNumber - b.seasonNumber)
    : [];
  const seriesEpisodes = managingSeries
    ? episodes
        .filter((ep) => ep.movieId === managingSeries.id)
        .sort((a, b) =>
          a.season !== b.season ? a.season - b.season : a.episodeNumber - b.episodeNumber
        )
    : [];

  const fetchSeriesGaps = useCallback(async (seriesId: string) => {
    setGapBusy(true);
    try {
      const resp = await fetch(`/api/kino/series/${seriesId}/gaps`);
      const data = await resp.json();
      if (resp.ok && data.report) {
        setGapReport(data.report);
      }
    } finally {
      setGapBusy(false);
    }
  }, []);

  useEffect(() => {
    if (managingSeriesId) {
      setSeriesNotice(null);
      setSeriesError(null);
      void fetchSeriesGaps(managingSeriesId);
    } else {
      setGapReport(null);
    }
  }, [managingSeriesId, episodes.length, fetchSeriesGaps]);

  const handleAddSeasonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingSeries) return;
    setSeasonBusy(true);
    setSeriesError(null);
    try {
      const num = Number(newSeasonNum) || seriesSeasons.length + 1;
      await onAddSeason({
        seriesId: managingSeries.id,
        seasonNumber: num,
        title: newSeasonTitle.trim() || `${num}-fasl`,
      });
      setNewSeasonNum(String(num + 1));
      setNewSeasonTitle("");
      void fetchSeriesGaps(managingSeries.id);
    } catch (err) {
      setSeriesError(err instanceof Error ? err.message : "Fasl qo‘shishda xatolik.");
    } finally {
      setSeasonBusy(false);
    }
  };

  const handleAddEpisodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingSeries || !epTitle.trim()) return;
    setEpBusy(true);
    setSeriesError(null);
    try {
      await onAddEpisode({
        movieId: managingSeries.id,
        season: Number(epSeason) || 1,
        episodeNumber: Number(epNumber) || seriesEpisodes.length + 1,
        title: epTitle.trim(),
        code: epCode.trim() || undefined,
        videoFileId: epFileId.trim() || undefined,
        videoUrl: epVideoUrl.trim() || undefined,
        durationMin: Number(epDuration) || 45,
        accessTier: epAccessTier,
        isPublished: true,
      });
      setEpTitle("");
      setEpCode("");
      setEpVideoUrl("");
      setEpFileId("");
      setEpNumber(String((Number(epNumber) || seriesEpisodes.length + 1) + 1));
      setSeriesNotice("Yangi qism saqlandi.");
      void fetchSeriesGaps(managingSeries.id);
    } catch (err) {
      setSeriesError(err instanceof Error ? err.message : "Qism qo‘shishda xatolik.");
    } finally {
      setEpBusy(false);
    }
  };

  const handleReplaceEpisodeSubmit = async (epId: string) => {
    if (!managingSeries || !replaceVideoVal.trim()) return;
    setSeriesError(null);
    const val = replaceVideoVal.trim();
    const resp = await fetch("/api/kino/episodes/replace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        episodeId: epId,
        videoUrl: val.startsWith("http") ? val : undefined,
        videoFileId: val.startsWith("http") ? undefined : val,
        actorName: "Tizim",
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setSeriesError(data.error || "Videoni almashtirishda xatolik.");
      return;
    }
    setReplacingEpId(null);
    setReplaceVideoVal("");
    setSeriesNotice("Qism videosi muvaffaqiyatli almashtirildi.");
    await onRefreshState?.();
  };

  const handleRenumberEpisodeSubmit = async (epId: string) => {
    if (!managingSeries) return;
    setSeriesError(null);
    const resp = await fetch(`/api/kino/episodes/${epId}/renumber`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        season: Number(renumberSeasonVal) || 1,
        episodeNumber: Number(renumberNumVal) || 1,
        actorName: "Tizim",
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setSeriesError(data.error || "Qism raqamini o‘zgartirishda xatolik.");
      return;
    }
    setRenumberEpId(null);
    setSeriesNotice("Qism raqami yangilandi.");
    await onRefreshState?.();
    void fetchSeriesGaps(managingSeries.id);
  };

  const handleBatchEpisodesSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!managingSeries) return;
    const lines = batchEpText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setSeriesError("Kamida bitta qism qatorini kiriting.");
      return;
    }
    setBatchEpBusy(true);
    setSeriesError(null);
    try {
      const defSeason = Number(batchEpSeason) || 1;
      const items = lines.map((line) => {
        const parts = line.split("|").map((s) => s.trim());
        if (parts.length >= 3) {
          const epNum = Number(parts[0]);
          const media = parts[2] || "";
          return {
            season: defSeason,
            episodeNumber: Number.isFinite(epNum) && epNum > 0 ? epNum : undefined,
            title: parts[1] || undefined,
            videoUrl: media.startsWith("http") ? media : undefined,
            videoFileId: media && !media.startsWith("http") ? media : undefined,
          };
        }
        const media = parts[1] || "";
        return {
          season: defSeason,
          title: parts[0] || undefined,
          videoUrl: media.startsWith("http") ? media : undefined,
          videoFileId: media && !media.startsWith("http") ? media : undefined,
        };
      });
      const resp = await fetch("/api/kino/episodes/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: managingSeries.id,
          defaultSeason: defSeason,
          items,
          replaceExisting: batchEpReplace,
          actorName: "Tizim",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setSeriesError(data.error || "Ketma-ket qismlarni qo‘shishda xatolik.");
        return;
      }
      setBatchEpText("");
      setBatchEpOpen(false);
      setSeriesNotice(
        `Ketma-ket saqlandi: ${data.result?.addedCount ?? 0} ta qo‘shildi, ${data.result?.replacedCount ?? 0} ta almashtirildi.`
      );
      await onRefreshState?.();
      void fetchSeriesGaps(managingSeries.id);
    } finally {
      setBatchEpBusy(false);
    }
  };

  const normalized = searchQuery.trim().toLowerCase();
  const filteredMovies = movies.filter((m) => {
    if (categoryFilter !== "all" && m.categoryId !== categoryFilter) return false;
    if (tierFilter !== "all" && m.accessTier !== tierFilter) return false;
    if (!normalized) return true;
    return (
      m.code.toLowerCase().includes(normalized) ||
      m.title.toLowerCase().includes(normalized) ||
      m.genre.toLowerCase().includes(normalized)
    );
  });

  const categoryLabel = (id: string) =>
    categories.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit overflow-x-auto">
            <button
              type="button"
              onClick={() => setSubTab("catalog")}
              className={`min-h-9 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                subTab === "catalog"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Katalog va Seriallar ({movies.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("codes")}
              className={`inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                subTab === "codes"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Kino kodlari jadvali</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("import")}
              className={`inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                subTab === "import"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ommaviy import (100)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex h-10 items-center justify-center gap-1.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Yangi kino qo‘shish</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Kod (101) yoki kino nomi bo‘yicha qidirish..."
              aria-label="Kino katalogidan qidirish"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
            />
          </div>

          {subTab !== "import" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className={`min-h-8 px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    categoryFilter === "all"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Barchasi
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`min-h-8 px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      categoryFilter === cat.id
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                {(
                  [
                    { id: "all", label: "Hammasi" },
                    { id: "free", label: "Bepul" },
                    { id: "vip", label: "Premium" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTierFilter(tab.id)}
                    className={`min-h-8 px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      tierFilter === tab.id
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowCategoryInput((prev) => !prev)}
                className="min-h-8 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8] whitespace-nowrap"
              >
                + Kategoriya
              </button>
            </div>
          )}
        </div>

        {showCategoryInput && (
          <form
            onSubmit={(e) => void handleCreateCategory(e)}
            className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Yangi kategoriya nomi (masalan: Anime)"
              className="h-9 flex-1 min-w-[200px] max-w-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            />
            <button
              type="submit"
              disabled={categoryBusy}
              className="h-9 px-3.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-50"
            >
              Saqlash
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCategoryInput(false);
                setCategoryError(null);
              }}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
            >
              Bekor
            </button>
            {categoryError && (
              <span className="text-xs font-medium text-red-600 dark:text-red-400">
                {categoryError}
              </span>
            )}
          </form>
        )}
      </div>

      {subTab === "import" && (
        <form
          onSubmit={(e) => void handleBulkSubmit(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Kanaldan ommaviy kino import qilish (100 tagacha post)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Har bir qatorga bitta kino kiriting:{" "}
              <span className="font-mono">
                Nomi | Janr | Yil | Video URL yoki File ID | free/vip
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Qaysi kategoriyaga import qilinsin
              </label>
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Manba import kanali (ixtiyoriy)
              </label>
              <select
                value={bulkChannelId}
                onChange={(e) => setBulkChannelId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">Qo‘lda kiritish</option>
                {importChannels.map((ic) => (
                  <option key={ic.id} value={ic.id}>
                    {ic.name} ({ic.username})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={5}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={
              "Interstellar | Fantastika | 2014 | https://t.me/cinerova_arxiv/12 | free\nOppenheimer | Drama | 2023 | BAACAgIAAxk... | vip"
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-xs font-mono text-slate-900 dark:text-slate-100"
          />

          <div className="flex items-center justify-between gap-3">
            {bulkNotice ? (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {bulkNotice}
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                Kodlar SQLite darajasida takrorlanmas qilib avtomatik yaratiladi.
              </span>
            )}
            <button
              type="submit"
              disabled={bulkBusy}
              className="min-h-10 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
            >
              {bulkBusy ? "Import qilinmoqda..." : "Kategoriyaga import qilish"}
            </button>
          </div>
        </form>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? "Kino ma’lumotlarini tahrirlash" : "Yangi kino qo‘shish"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kino kodi (avtomatik / qo‘lda)
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kino nomi *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setTitleAnalysis(null);
                  }}
                  placeholder="Masalan: Interstellar"
                  className="h-10 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={smartCheckBusy}
                  onClick={() => void handleSmartTitleCheck()}
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-[#1D4ED8] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" />
                  <span>{smartCheckBusy ? "Tekshirilmoqda..." : "AI va Dublikat"}</span>
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kategoriya
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Asl nomi (Original title)
              </label>
              <input
                type="text"
                value={originalTitle}
                onChange={(e) => setOriginalTitle(e.target.value)}
                placeholder="Ixtiyoriy (masalan: Dune: Part Two)"
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Janr
              </label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Yil
              </label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Davomiyligi (daq)
              </label>
              <input
                type="number"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Kirish turi
              </label>
              <select
                value={accessTier}
                onChange={(e) => setAccessTier(e.target.value as AccessTier)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="free">Bepul</option>
                <option value="vip">Premium maxsus</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Poster rasm manzili
              </label>
              <input
                type="text"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                placeholder="/src/assets/images/..."
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Telegram Poster File ID
              </label>
              <input
                type="text"
                value={posterFileId}
                onChange={(e) => setPosterFileId(e.target.value)}
                placeholder="AgACAgIAAxkBAA..."
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Video havolasi
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://t.me/kanalingiz/125"
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Telegram Video File ID
              </label>
              <input
                type="text"
                value={telegramFileId}
                onChange={(e) => setTelegramFileId(e.target.value)}
                placeholder="BAACAgIAAxkBAA..."
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-700 dark:text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPremiere}
                onChange={(e) => setIsPremiere(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
              />
              <span>Premyera sifatida belgilash</span>
            </label>
            {isPremiere && (
              <div className="inline-flex items-center gap-2">
                <span className="text-slate-500">Premyera muddati:</span>
                <select
                  value={premiereDays}
                  onChange={(e) => setPremiereDays(e.target.value)}
                  className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
                >
                  <option value="7">7 kun</option>
                  <option value="14">14 kun</option>
                  <option value="30">30 kun</option>
                  <option value="0">Muddatsiz</option>
                </select>
              </div>
            )}
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
              />
              <span>Holati: Faol (foydalanuvchilarga ko‘rinadi)</span>
            </label>
            {categoryId === "serial" && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCompleted}
                  onChange={(e) => setIsCompleted(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                />
                <span>Serial yakunlangan (barcha qismlar to‘liq)</span>
              </label>
            )}
          </div>

          {titleAnalysis && (
            <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 p-3.5 text-xs space-y-2">
              {titleAnalysis.wasCorrected && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Imlo / nom tuzatish taklifi:{" "}
                    <strong className="text-[#1D4ED8] dark:text-blue-400">
                      {titleAnalysis.suggestedTitle}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTitle(titleAnalysis.suggestedTitle)}
                    className="px-2.5 py-1 rounded bg-[#1D4ED8] text-white font-medium"
                  >
                    Qo‘llash
                  </button>
                </div>
              )}
              {titleAnalysis.exactDuplicate && (
                <p className="text-amber-700 dark:text-amber-300 font-medium flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Katalogda aynan shunday kino mavjud: «{titleAnalysis.exactDuplicate.title}» (kod: {titleAnalysis.exactDuplicate.code}, {titleAnalysis.exactDuplicate.year}).
                  </span>
                </p>
              )}
              {!titleAnalysis.exactDuplicate && titleAnalysis.sameTitleDifferentYear.length > 0 && (
                <p className="text-slate-600 dark:text-slate-300">
                  Eslatma: Bir xil nomli boshqa yildagi film bor ({titleAnalysis.sameTitleDifferentYear.map((m) => `${m.year}-yil, kod ${m.code}`).join(", ")}). Yangi yil bilan alohida saqlashingiz mumkin.
                </p>
              )}
              {(titleAnalysis.suggestedGenre || titleAnalysis.suggestedDescription) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/60 dark:border-blue-900/40">
                  <span className="text-slate-600 dark:text-slate-300 truncate max-w-xl">
                    AI tavsiyasi: {titleAnalysis.suggestedGenre || genre} — {titleAnalysis.suggestedDescription}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (titleAnalysis.suggestedGenre) setGenre(titleAnalysis.suggestedGenre);
                      if (titleAnalysis.suggestedDescription) setDescription(titleAnalysis.suggestedDescription);
                    }}
                    className="px-2.5 py-1 rounded border border-[#1D4ED8] text-[#1D4ED8] dark:text-blue-400 font-medium"
                  >
                    Tavsif va janrni qo‘llash
                  </button>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Kino tavsifi
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Film haqida qisqacha ma’lumot..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-10 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="min-h-10 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white"
            >
              {editingId ? "O‘zgarishlarni saqlash" : "Katalogga qo‘shish"}
            </button>
          </div>
        </form>
      )}

      {managingSeries && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Serial fasllari va qismlari: {managingSeries.title} ({managingSeries.code})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Qismlar tartibi raqam bo‘yicha (1, 2, 3 ... 12) qat’iy saqlanadi va bir slotga takroran yuklash bloklanadi.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBatchEpOpen((prev) => !prev)}
                className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-[#1D4ED8]"
              >
                {batchEpOpen ? "Oddiy qo‘shish" : "Ketma-ket qo‘shish"}
              </button>
              <button
                type="button"
                onClick={() => setManagingSeriesId(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {seriesError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {seriesError}
            </p>
          )}
          {seriesNotice && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {seriesNotice}
            </p>
          )}

          {gapReport && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Qismlar bo‘shlig‘i tekshiruvi ({gapReport.totalEpisodes} ta qism)
                </span>
                <button
                  type="button"
                  disabled={gapBusy}
                  onClick={() => void fetchSeriesGaps(managingSeries.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline"
                >
                  <RefreshCw className={`h-3 w-3 ${gapBusy ? "animate-spin" : ""}`} />
                  <span>Yangilash</span>
                </button>
              </div>
              {gapReport.seasons.length === 0 ? (
                <p className="text-slate-500">Hali qismlar mavjud emas.</p>
              ) : (
                <div className="space-y-1">
                  {gapReport.seasons.map((sg) => (
                    <div key={sg.seasonNumber} className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{sg.seasonNumber}-fasl:</span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        Yuklangan: {sg.presentRanges || "yo‘q"} ({sg.uploadedCount} ta)
                      </span>
                      {sg.missingNumbers.length > 0 ? (
                        <span className="font-mono text-amber-700 dark:text-amber-400 font-semibold">
                          · Yetishmayapti: {sg.missingNumbers.join(", ")}
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          · Bo‘shliq yo‘q
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Fasllar ({seriesSeasons.length} ta)
              </span>
              <form
                onSubmit={(e) => void handleAddSeasonSubmit(e)}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="number"
                  value={newSeasonNum}
                  onChange={(e) => setNewSeasonNum(e.target.value)}
                  className="h-8 w-16 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs font-mono"
                  placeholder="№"
                />
                <input
                  type="text"
                  value={newSeasonTitle}
                  onChange={(e) => setNewSeasonTitle(e.target.value)}
                  placeholder="Masalan: 2-fasl: Qasos"
                  className="h-8 w-44 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={seasonBusy}
                  className="h-8 px-3 rounded-md bg-slate-800 dark:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
                >
                  + Fasl qo‘shish
                </button>
              </form>
            </div>
            <div className="flex flex-wrap gap-2">
              {seriesSeasons.map((sea) => (
                <div
                  key={sea.id}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                >
                  <span className="font-medium">{sea.title}</span>
                  <button
                    type="button"
                    onClick={() => void onDeleteSeason(sea.id)}
                    className="text-slate-400 hover:text-red-600"
                    title="Faslni o‘chirish"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {batchEpOpen ? (
            <form
              onSubmit={(e) => void handleBatchEpisodesSubmit(e)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  Ketma-ket qismlar qo‘shish (har bir qator: <span className="font-mono">Qism № | Nomi | Video ID/URL</span>)
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5">
                    <span>Fasl:</span>
                    <input
                      type="number"
                      min={1}
                      value={batchEpSeason}
                      onChange={(e) => setBatchEpSeason(e.target.value)}
                      className="h-8 w-16 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 font-mono"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchEpReplace}
                      onChange={(e) => setBatchEpReplace(e.target.checked)}
                    />
                    <span>Mavjud slotni almashtirish</span>
                  </label>
                </div>
              </div>
              <textarea
                rows={4}
                value={batchEpText}
                onChange={(e) => setBatchEpText(e.target.value)}
                placeholder={"1 | 1-qism: Boshlanish | BAACAgIAA...\n2 | 2-qism: Yangi yo‘l | https://t.me/kanalingiz/202"}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-xs font-mono"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={batchEpBusy}
                  className="h-9 px-4 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-50"
                >
                  {batchEpBusy ? "Saqlanmoqda..." : "Ketma-ket saqlash"}
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(e) => void handleAddEpisodeSubmit(e)}
              className="grid grid-cols-1 sm:grid-cols-7 gap-2.5 items-end border-b border-slate-100 dark:border-slate-800 pb-4"
            >
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Fasl
                </label>
                <input
                  type="number"
                  value={epSeason}
                  onChange={(e) => setEpSeason(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Qism №
                </label>
                <input
                  type="number"
                  value={epNumber}
                  onChange={(e) => setEpNumber(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Qism nomi *
                </label>
                <input
                  type="text"
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  placeholder="4-qism: Yangi iz"
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Tarif
                </label>
                <select
                  value={epAccessTier}
                  onChange={(e) => setEpAccessTier(e.target.value as AccessTier)}
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
                >
                  <option value="free">Bepul</option>
                  <option value="vip">Premium</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Video File ID / URL
                </label>
                <input
                  type="text"
                  value={epFileId || epVideoUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith("http")) {
                      setEpVideoUrl(val);
                      setEpFileId("");
                    } else {
                      setEpFileId(val);
                      setEpVideoUrl("");
                    }
                  }}
                  placeholder="BAAC... / https://..."
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={epBusy || !epTitle.trim()}
                className="h-9 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
              >
                Qism qo‘shish
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {seriesEpisodes.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">Hali qismlar qo‘shilmagan.</p>
            ) : (
              seriesEpisodes.map((ep) => (
                <div key={ep.id} className="py-2.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#1D4ED8] dark:text-blue-400 mr-2">
                        {ep.code}
                      </span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {ep.season}-fasl · {ep.episodeNumber}-qism · {ep.title}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-500">
                        ({ep.accessTier === "vip" ? "Premium" : "Bepul"} · {ep.durationMin} daq)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setReplacingEpId(replacingEpId === ep.id ? null : ep.id);
                          setRenumberEpId(null);
                          setReplaceVideoVal(ep.videoFileId || ep.videoUrl || "");
                        }}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] hover:border-[#1D4ED8]"
                      >
                        Almashtirish
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenumberEpId(renumberEpId === ep.id ? null : ep.id);
                          setReplacingEpId(null);
                          setRenumberSeasonVal(String(ep.season));
                          setRenumberNumVal(String(ep.episodeNumber));
                        }}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] inline-flex items-center gap-1 hover:border-[#1D4ED8]"
                      >
                        <ArrowUpDown className="h-3 w-3" />
                        <span>Raqam</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTestInBot(ep.code)}
                        className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline"
                      >
                        Botda sinash
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteEpisode(ep.id)}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {replacingEpId === ep.id && (
                    <div className="flex flex-wrap items-center gap-2 pl-4">
                      <input
                        type="text"
                        value={replaceVideoVal}
                        onChange={(e) => setReplaceVideoVal(e.target.value)}
                        placeholder="Yangi Telegram File ID yoki Video URL"
                        className="h-8 flex-1 min-w-[200px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReplaceEpisodeSubmit(ep.id)}
                        className="h-8 px-3 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                      >
                        Videoni almashtirish
                      </button>
                    </div>
                  )}

                  {renumberEpId === ep.id && (
                    <div className="flex flex-wrap items-center gap-2 pl-4">
                      <label className="text-[11px] text-slate-500">Fasl:</label>
                      <input
                        type="number"
                        min={1}
                        value={renumberSeasonVal}
                        onChange={(e) => setRenumberSeasonVal(e.target.value)}
                        className="h-8 w-16 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-mono"
                      />
                      <label className="text-[11px] text-slate-500">Qism №:</label>
                      <input
                        type="number"
                        min={1}
                        value={renumberNumVal}
                        onChange={(e) => setRenumberNumVal(e.target.value)}
                        className="h-8 w-16 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenumberEpisodeSubmit(ep.id)}
                        className="h-8 px-3 rounded bg-[#1D4ED8] text-white text-[11px] font-semibold"
                      >
                        Tartibni saqlash
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === "codes" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Kino kodlari jadvali (Faqat vakolatli xodimlar uchun)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Botdagi yashirin <span className="font-mono">/jadval</span> buyrug‘i ham faqat Owner va Adminlarga ochiladi.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              {filteredMovies.length} ta
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Kino kodi</th>
                  <th className="py-3 px-4">Kino nomi</th>
                  <th className="py-3 px-4">Kategoriya</th>
                  <th className="py-3 px-4">Qo‘shilgan sana</th>
                  <th className="py-3 px-4">Qo‘shgan xodim</th>
                  <th className="py-3 px-5 text-right">Sinash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {filteredMovies.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5 font-mono font-semibold text-[#1D4ED8] dark:text-blue-400">
                      {m.code}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {m.title}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {categoryLabel(m.categoryId)}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">
                      {m.createdAt
                        ? new Date(m.createdAt).toLocaleDateString("uz-UZ")
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {m.addedBy || "Tizim"}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onTestInBot(m.code)}
                        className="text-xs font-medium text-[#1D4ED8] hover:underline"
                      >
                        Botda ochish
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "catalog" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMovies.map((movie) => {
            const epCount = episodes.filter((e) => e.movieId === movie.id).length;
            const isConfirmingDel = confirmDeleteId === movie.id;
            return (
              <article
                key={movie.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex gap-4"
              >
                <MoviePoster
                  posterUrl={movie.posterUrl}
                  title={movie.title}
                  code={movie.code}
                  className="w-24 sm:w-28 aspect-[3/4] rounded-lg shrink-0"
                />

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        {movie.title}
                      </h3>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#1D4ED8] dark:text-blue-400 shrink-0">
                        {movie.code}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{categoryLabel(movie.categoryId)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{movie.genre}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{movie.year}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          movie.accessTier === "vip"
                            ? "font-semibold text-amber-600 dark:text-amber-400"
                            : "font-medium text-emerald-700 dark:text-emerald-400"
                        }
                      >
                        {movie.accessTier === "vip" ? "Premium" : "Bepul"}
                      </span>
                      {movie.isPremiere && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-[#1D4ED8] dark:text-blue-400 font-medium">
                            <Sparkles className="h-3 w-3" /> Premyera
                          </span>
                        </>
                      )}
                      {movie.isPublished === false && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-500 font-medium">Nofaol</span>
                        </>
                      )}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                      {movie.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {movie.views.toLocaleString("ru-RU")} ko‘rish
                      {movie.categoryId === "serial" ? ` · ${epCount} qism` : ""}
                    </span>

                    {isConfirmingDel ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteMovie(movie.id);
                            setConfirmDeleteId(null);
                          }}
                          className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md bg-red-600 hover:bg-red-700 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Tasdiqlash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          Bekor
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        {movie.categoryId === "serial" && (
                          <button
                            type="button"
                            onClick={() => setManagingSeriesId(movie.id)}
                            className="inline-flex h-8 items-center gap-1 px-2 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8] whitespace-nowrap"
                          >
                            <Layers className="h-3 w-3" />
                            <span>Fasllar / Qismlar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onTestInBot(movie.code)}
                          className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#1D4ED8] hover:text-white text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
                        >
                          <Play className="h-3 w-3" />
                          <span>Sinash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(movie)}
                          aria-label={`${movie.title} filmini tahrirlash`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(movie.id)}
                          aria-label={`${movie.title} filmini o‘chirish`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
