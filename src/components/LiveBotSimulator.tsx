import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  Play,
  Rocket,
  RotateCcw,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import type {
  AdUnit,
  BotChatMessage,
  BotSettings,
  EpisodeItem,
  MovieItem,
  SeriesSeason,
  SponsorChannel,
  VipPlan,
} from "../types/kino";
import { MoviePoster } from "./MoviePoster";
import { formatUzs } from "./OverviewPanel";

interface LiveBotSimulatorProps {
  movies: MovieItem[];
  seasons?: SeriesSeason[];
  episodes: EpisodeItem[];
  channels: SponsorChannel[];
  vipPlans: VipPlan[];
  ads: AdUnit[];
  botSettings: BotSettings;
  messages: BotChatMessage[];
  pendingCodeTest: { code: string; nonce: number } | null;
  onAppendMessages: (msgs: BotChatMessage[]) => void;
  onResetChat: () => void;
  onIncrementMovieView: (movieId: string) => void;
  onIncrementLookup: () => void;
  onTrackAdClick?: (adId: string) => void;
  onCloseMobile?: () => void;
}

const MAIN_MENU_BUTTONS = [
  "🔎 Kino qidirish",
  "🎬 Kino katalogi",
  "🆕 Yangilar",
  "🤖 AI Yordamchi",
  "❤️ Sevimlilar",
  "📜 Ko‘rish tarixi",
  "👑 Premium",
  "🤖 Kino bot yaratish",
  "👤 Profilim",
  "📊 Statistika",
  "⚙️ Sozlamalar",
];

export function LiveBotSimulator({
  movies,
  seasons = [],
  episodes,
  channels,
  vipPlans,
  ads,
  botSettings,
  messages,
  pendingCodeTest,
  onAppendMessages,
  onResetChat,
  onIncrementMovieView,
  onIncrementLookup,
  onTrackAdClick,
  onCloseMobile,
}: LiveBotSimulatorProps) {
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [simIsVip, setSimIsVip] = useState(false);
  const [simIsSubscribed, setSimIsSubscribed] = useState(false);
  const [simFavorites, setSimFavorites] = useState<string[]>([]);
  const [simHistory, setSimHistory] = useState<
    Array<{ code: string; title: string }>
  >([]);
  const [menuOpened, setMenuOpened] = useState(false);
  const [selectedSeasonByMsg, setSelectedSeasonByMsg] = useState<
    Record<string, number>
  >({});
  const [pendingLockedMovieCode, setPendingLockedMovieCode] = useState<
    string | null
  >(null);
  const [watchingMovieTitle, setWatchingMovieTitle] = useState<string | null>(
    null
  );
  const [reportingMsgId, setReportingMsgId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeChannels = channels.filter((c) => c.isActive);
  const publishedMovies = movies.filter((m) => m.isPublished !== false);
  const minPlan = vipPlans[0];
  const vipPriceLabel = minPlan
    ? `${formatUzs(minPlan.priceUzs)} / ${minPlan.durationLabel}`
    : "29 000 so‘m / 30 kun";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (pendingCodeTest?.code) {
      void processUserMessage(pendingCodeTest.code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCodeTest?.nonce]);

  const deliverMovieOrEpisode = (
    movie: MovieItem,
    episode?: EpisodeItem,
    userEchoMsg?: BotChatMessage
  ) => {
    onIncrementMovieView(movie.id);
    setSimHistory((prev) => [
      { code: episode ? episode.code : movie.code, title: movie.title },
      ...prev.filter(
        (h) => h.code !== (episode ? episode.code : movie.code)
      ),
    ].slice(0, 10));

    const movieSeasons =
      movie.categoryId === "serial"
        ? seasons.filter((s) => s.seriesId === movie.id)
        : [];
    const movieEps =
      movie.categoryId === "serial"
        ? episodes.filter((e) => e.movieId === movie.id)
        : [];

    const activeAd =
      (!simIsVip || botSettings.showAdsToPremium) && ads.some((a) => a.isActive)
        ? ads.find((a) => a.isActive)
        : undefined;

    const botMsg: BotChatMessage = {
      id: `b-${Date.now()}-${Math.random()}`,
      sender: "bot",
      text: episode
        ? `${movie.title} · ${episode.season}-fasl ${episode.episodeNumber}-qism (${episode.code})`
        : `Mana siz izlagan film (${movie.code}):`,
      movie,
      seasons: movieSeasons.length > 0 ? movieSeasons : undefined,
      episodes: movieEps.length > 0 ? movieEps : undefined,
      adPreview: activeAd,
      timestamp: Date.now(),
    };
    onAppendMessages(userEchoMsg ? [userEchoMsg, botMsg] : [botMsg]);
  };

  const processUserMessage = async (
    rawText: string,
    overrideSubscribed?: boolean,
    overrideVip?: boolean
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    const subscribed =
      overrideSubscribed !== undefined ? overrideSubscribed : simIsSubscribed;
    const isVip = overrideVip !== undefined ? overrideVip : simIsVip;

    const userMsg: BotChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
      timestamp: Date.now(),
    };

    if (trimmed === "/start") {
      setMenuOpened(true);
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🎬 CINEROVA Asosiy Menyusi. Quyidagi bölimlardan birini tanlang yoki töğridan-töğri kino kodi yuboring:",
          showMainMenu: true,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "🚀 Boshlash" || trimmed === "🚀 Boşlaş") {
      setMenuOpened(true);
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🎬 CINEROVA Asosiy Menyusi oçildi. Quyidagi tugmalardan birini tanlang yoki kino kodini yuboring:",
          showMainMenu: true,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    const normalized = trimmed.replace(/^#/, "").toLowerCase();

    // Episode or movie code match
    const matchedEp = episodes.find(
      (e) => e.code.toLowerCase() === normalized
    );
    const matchedMovie = matchedEp
      ? publishedMovies.find((m) => m.id === matchedEp.movieId)
      : publishedMovies.find(
          (m) =>
            m.code.toLowerCase() === normalized ||
            m.title.toLowerCase() === normalized
        );

    if (matchedMovie) {
      onIncrementLookup();

      if (
        !isVip &&
        botSettings.requireSubscription &&
        !subscribed &&
        activeChannels.length > 0
      ) {
        setPendingLockedMovieCode(matchedEp ? matchedEp.code : matchedMovie.code);
        onAppendMessages([
          userMsg,
          {
            id: `b-${Date.now()}`,
            sender: "bot",
            text: `${matchedMovie.code} kodli filmni olish uchun avval majburiy obuna kanallariga a’zo bo‘ling:`,
            subscriptionGate: activeChannels,
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      if (matchedMovie.accessTier === "vip" && !isVip) {
        setPendingLockedMovieCode(matchedEp ? matchedEp.code : matchedMovie.code);
        onAppendMessages([
          userMsg,
          {
            id: `b-${Date.now()}`,
            sender: "bot",
            text: `👑 «${matchedMovie.title}» (${matchedMovie.code}) — Premium obunachilar uchun film.\n\nTariflar ${vipPriceLabel} dan boshlanadi.`,
            showVipOffer: true,
            timestamp: Date.now(),
          },
        ]);
        return;
      }

      deliverMovieOrEpisode(matchedMovie, matchedEp, userMsg);
      return;
    }

    if (trimmed === "🔎 Kino qidirish") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🔎 Film nomini (masalan: «Samarqand») yoki kino kodini (masalan: 101) yozib yuboring.",
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "🎬 Kino katalogi") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🎬 Katalogdagi filmlar (Kinolar, Multfilmlar, Seriallar, Boshqa):",
          recommendedMovies: publishedMovies.slice(0, 6),
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "🆕 Yangilar") {
      const cutoff = Date.now() - 3 * 86_400_000;
      const recents = publishedMovies.filter((m) => (m.createdAt || 0) >= cutoff);
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🆕 So‘nggi 3 kun ichida qo‘shilgan kinolar:",
          recommendedMovies: (recents.length > 0 ? recents : publishedMovies).slice(
            0,
            6
          ),
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "❤️ Sevimlilar") {
      const favs = publishedMovies.filter((m) =>
        simFavorites.includes(m.code)
      );
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text:
            favs.length > 0
              ? `❤️ Sevimli filmlaringiz (${favs.length} ta):`
              : "Sevimli filmlar ro‘yxatingiz bo‘sh.",
          recommendedMovies: favs.length > 0 ? favs : undefined,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "📜 Ko‘rish tarixi") {
      const histMovies = simHistory
        .map((h) => publishedMovies.find((m) => m.code === h.code))
        .filter((m): m is MovieItem => Boolean(m));
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text:
            simHistory.length > 0
              ? "📜 Oxirgi ko‘rilgan kinolar:"
              : "📜 Ko‘rish tarixingiz hozircha bo‘sh.",
          recommendedMovies: histMovies.length > 0 ? histMovies : undefined,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "👑 Premium" || trimmed === "👑 Premium imkoniyatlar") {
      const lines = vipPlans
        .map(
          (p) =>
            `• ${p.name} — ${formatUzs(p.priceUzs)} (${p.durationLabel})`
        )
        .join("\n");
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: `👑 CINEROVA Premium tariflari:\n${lines}\n\nTo‘lov kartasi: ${botSettings.paymentCardInfo}`,
          showVipOffer: !isVip,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "🤖 Kino bot yaratish") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🤖 Shaxsiy kino bot yaratish:\n1. @BotFather orqali bot oching.\n2. Tokenni yuboring — CINEROVA tizimi 90 kun muddatga botingizni ishga tushiradi.\n\nVeb paneldagi «Shaxsiy botlar» bo‘limida ham boshqarishingiz mumkin.",
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "👤 Profilim") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: `👤 Shaxsiy profilingiz:\n• Maqom: ${isVip ? "👑 Premium faol" : "Oddiy obuna"}\n• Sevimlilar: ${simFavorites.length} ta\n• Ko‘rish tarixi: ${simHistory.length} ta`,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "📊 Statistika") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: `📊 Shaxsiy statistika:\n• Tomosha qilingan: ${simHistory.length} ta\n• Saqlangan: ${simFavorites.length} ta\n• Katalogda jami: ${publishedMovies.length} ta film`,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "⚙️ Sozlamalar") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: `⚙️ Sozlamalar:\n🇺🇿 Til: O‘zbek tili (yagona standart)\n🔎 Kunlik qidiruv limiti: ${isVip ? botSettings.premiumDailySearchLimit : botSettings.freeDailySearchLimit} ta\n❤️ Sevimlilar limiti: ${isVip ? botSettings.premiumFavoritesLimit : botSettings.freeFavoritesLimit} ta`,
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    if (trimmed === "🤖 AI Yordamchi") {
      onAppendMessages([
        userMsg,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "🤖 CINEROVA AI Yordamchisi faol. Qanday film qidirayotganingizni yozing (janr, kayfiyat yoki kino nomi). Javoblar faqat mavjud katalog asosida beriladi.",
          timestamp: Date.now(),
        },
      ]);
      return;
    }

    // Unified AI catalog-grounded fallback
    onAppendMessages([userMsg]);
    setIsTyping(true);
    try {
      const response = await fetch("/api/kino/ai/unified", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: 999000111,
          userName: "Simulyator Mijoz",
          message: trimmed,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Bot javob bera olmadi.");
      }
      const cleanReply = String(data.reply || "").replace(/<[^>]+>/g, "");
      const recs: MovieItem[] = Array.isArray(data.recommendedMovies)
        ? data.recommendedMovies
        : [];
      onAppendMessages([
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: cleanReply || "Katalogda mos kino topilmadi.",
          recommendedMovies: recs.length > 0 ? recs : undefined,
          timestamp: Date.now(),
        },
      ]);
    } catch (err) {
      onAppendMessages([
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text:
            err instanceof Error
              ? err.message
              : "So‘rovni bajarishda xatolik yuz berdi.",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleVerifySubscription = () => {
    setSimIsSubscribed(true);
    const targetCode = pendingLockedMovieCode;
    setPendingLockedMovieCode(null);

    if (targetCode) {
      const ep = episodes.find((e) => e.code === targetCode);
      const movie = ep
        ? publishedMovies.find((m) => m.id === ep.movieId)
        : publishedMovies.find((m) => m.code === targetCode);
      if (movie) {
        if (movie.accessTier === "vip" && !simIsVip) {
          onAppendMessages([
            {
              id: `b-${Date.now()}`,
              sender: "bot",
              text: `✅ Obuna tasdiqlandi! Biroq «${movie.title}» (${movie.code}) Premium tarifga kiradi.`,
              showVipOffer: true,
              timestamp: Date.now(),
            },
          ]);
          return;
        }
        deliverMovieOrEpisode(movie, ep);
        return;
      }
    }

    onAppendMessages([
      {
        id: `b-${Date.now()}`,
        sender: "bot",
        text: "✅ Obunangiz tasdiqlandi! Endi istalgan kino kodini yuborishingiz mumkin.",
        timestamp: Date.now(),
      },
    ]);
  };

  const handleActivateSimVip = () => {
    setSimIsVip(true);
    setSimIsSubscribed(true);
    const targetCode = pendingLockedMovieCode;
    setPendingLockedMovieCode(null);

    if (targetCode) {
      const ep = episodes.find((e) => e.code === targetCode);
      const movie = ep
        ? publishedMovies.find((m) => m.id === ep.movieId)
        : publishedMovies.find((m) => m.code === targetCode);
      if (movie) {
        deliverMovieOrEpisode(movie, ep);
        return;
      }
    }

    onAppendMessages([
      {
        id: `b-${Date.now()}`,
        sender: "bot",
        text: "👑 Premium maqomi faollashtirildi! Endi barcha 4K premyeralar ochiq.",
        timestamp: Date.now(),
      },
    ]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = input;
    setInput("");
    void processUserMessage(val);
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-slate-800">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {botSettings.botName}
            </h2>
            <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {botSettings.botUsername} · Jonli simulyator
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPendingLockedMovieCode(null);
                setMenuOpened(false);
                onResetChat();
              }}
              title="Boshidan (/start)"
              aria-label="Suhbatni boshidan boshlash"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Simulyatorni yopish"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setSimIsVip(false)}
              className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                !simIsVip
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Oddiy mijoz
            </button>
            <button
              type="button"
              onClick={() => setSimIsVip(true)}
              className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                simIsVip
                  ? "bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Premium mijoz
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSimIsSubscribed((prev) => !prev)}
            className={`px-2 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap ${
              simIsSubscribed
                ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"
                : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
            }`}
          >
            {simIsSubscribed ? "Kanallarga a’zo" : "Obuna bo‘lmagan"}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-[#F1F5F9] dark:bg-[#0B1120] p-3.5 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.sender === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[92%] rounded-xl overflow-hidden text-xs leading-relaxed ${
                msg.sender === "user"
                  ? "bg-[#1D4ED8] text-white px-3.5 py-2.5"
                  : "bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
              }`}
            >
              {msg.bannerUrl && (
                <img
                  src={msg.bannerUrl}
                  alt="CINEROVA banner"
                  className="w-full h-36 object-cover border-b border-slate-200 dark:border-slate-800"
                />
              )}

              <div className={msg.sender === "user" ? "" : "px-3.5 py-2.5"}>
                {msg.isBroadcast && (
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#1D4ED8] dark:text-blue-400">
                    Ommaviy xabar
                  </p>
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>

                {msg.showStartButton && (
                  <button
                    type="button"
                    onClick={() => void processUserMessage("🚀 Boşlaş")}
                    className="mt-2.5 w-full h-9 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>🚀 Boşlaş</span>
                  </button>
                )}

                {msg.subscriptionGate && msg.subscriptionGate.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {msg.subscriptionGate.map((ch) => (
                      <a
                        key={ch.id}
                        href={`https://t.me/${ch.username.replace(/^@/, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs font-medium"
                      >
                        <span className="truncate">{ch.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      </a>
                    ))}
                    <button
                      type="button"
                      onClick={handleVerifySubscription}
                      className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Obunani tekshirish</span>
                    </button>
                  </div>
                )}

                {msg.showVipOffer && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleActivateSimVip}
                      className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-600 text-xs font-semibold text-slate-950 flex items-center justify-center gap-1.5"
                    >
                      <Crown className="h-3.5 w-3.5" />
                      <span>Premium faollashtirish (Sinov)</span>
                    </button>
                  </div>
                )}

                {msg.movie && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex gap-2.5">
                      <MoviePoster
                        posterUrl={msg.movie.posterUrl}
                        title={msg.movie.title}
                        code={msg.movie.code}
                        className="w-16 aspect-[3/4] rounded-md shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                            {msg.movie.title}
                          </p>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              msg.movie.accessTier === "vip"
                                ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                                : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            {msg.movie.accessTier === "vip"
                              ? "👑 Premium"
                              : "🆓 Bepul"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {msg.movie.genre} · {msg.movie.year} ·{" "}
                          {msg.movie.durationMin} daq · {msg.movie.quality}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3">
                          {msg.movie.description}
                        </p>
                      </div>
                    </div>

                    {msg.episodes && msg.episodes.length > 0 && (() => {
                      const seasonNumbers = Array.from(
                        new Set([
                          ...(msg.seasons?.map((s) => s.seasonNumber) ?? []),
                          ...msg.episodes.map((e) => e.season),
                        ])
                      ).sort((a, b) => a - b);
                      const activeSeason =
                        selectedSeasonByMsg[msg.id] ?? seasonNumbers[0] ?? 1;
                      const filteredEps = msg.episodes.filter(
                        (e) => e.season === activeSeason
                      );
                      return (
                        <div className="space-y-1.5">
                          {seasonNumbers.length > 1 ? (
                            <div className="flex flex-wrap gap-1">
                              {seasonNumbers.map((sn) => (
                                <button
                                  key={sn}
                                  type="button"
                                  onClick={() =>
                                    setSelectedSeasonByMsg((prev) => ({
                                      ...prev,
                                      [msg.id]: sn,
                                    }))
                                  }
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                    activeSeason === sn
                                      ? "bg-[#1D4ED8] text-white"
                                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                  }`}
                                >
                                  {sn}-fasl
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] font-semibold text-slate-500">
                              {activeSeason}-fasl qismlari:
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1">
                            {filteredEps.map((ep) => (
                              <button
                                key={ep.id}
                                type="button"
                                onClick={() => void processUserMessage(ep.code)}
                                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-mono hover:border-[#1D4ED8]"
                              >
                                {ep.episodeNumber}-qism ({ep.code})
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setWatchingMovieTitle(msg.movie?.title ?? null)
                        }
                        className="flex-1 h-9 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Tomosha qilish</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const code = msg.movie?.code;
                          if (!code) return;
                          setSimFavorites((prev) =>
                            prev.includes(code)
                              ? prev.filter((c) => c !== code)
                              : [...prev, code]
                          );
                        }}
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                      >
                        {simFavorites.includes(msg.movie.code)
                          ? "Saqlangan"
                          : "Saqlash"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReportingMsgId(
                            reportingMsgId === msg.id ? null : msg.id
                          );
                          setReportReason("");
                        }}
                        title="Film yuzasidan shikoyat yuborish"
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-amber-700 dark:text-amber-400 inline-flex items-center gap-1"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Shikoyat</span>
                      </button>
                    </div>

                    {reportingMsgId === msg.id && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          placeholder="Muammo tavsifi (masalan: video ochilmadi)..."
                          className="h-8 flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-[11px]"
                        />
                        <button
                          type="button"
                          disabled={reportBusy || !reportReason.trim()}
                          onClick={async () => {
                            if (!msg.movie || !reportReason.trim()) return;
                            setReportBusy(true);
                            try {
                              await fetch("/api/kino/reports", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  userId: 999000111,
                                  userName: "Simulyator Mijoz",
                                  movieId: msg.movie.id,
                                  movieCode: msg.movie.code,
                                  reason: reportReason.trim(),
                                }),
                              });
                              setReportingMsgId(null);
                              setReportReason("");
                              onAppendMessages([
                                {
                                  id: `b-rep-${Date.now()}`,
                                  sender: "bot",
                                  text: `⚠️ ${msg.movie.code} yuzasidan shikoyatingiz qabul qilindi va Adminlarga yuborildi.`,
                                  timestamp: Date.now(),
                                },
                              ]);
                            } finally {
                              setReportBusy(false);
                            }
                          }}
                          className="h-8 px-2.5 rounded-md bg-amber-600 text-white text-[11px] font-semibold disabled:opacity-50"
                        >
                          Yuborish
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {msg.adPreview && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      📢 {msg.adPreview.title}
                    </p>
                    <p>{msg.adPreview.text}</p>
                    <button
                      type="button"
                      onClick={() => onTrackAdClick?.(msg.adPreview!.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[10px] font-semibold text-[#1D4ED8] dark:text-blue-400 hover:border-[#1D4ED8]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>{msg.adPreview.buttonText || "Batafsil"}</span>
                    </button>
                  </div>
                )}

                {msg.recommendedMovies && msg.recommendedMovies.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    {msg.recommendedMovies.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => void processUserMessage(rec.code)}
                        className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 hover:border-[#1D4ED8] flex items-center justify-between gap-2"
                      >
                        <span className="font-medium truncate">
                          {rec.title}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 shrink-0">
                          {rec.code}
                        </span>
                      </button>
                    ))}
                    {msg.text.startsWith("📜 Oxirgi ko‘rilgan kinolar") &&
                      simHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSimHistory([]);
                            onAppendMessages([
                              {
                                id: `b-clr-${Date.now()}`,
                                sender: "bot",
                                text: "🗑 Ko‘rish tarixi tozalandi.",
                                timestamp: Date.now(),
                              },
                            ]);
                          }}
                          className="w-full h-8 rounded-md border border-red-200 dark:border-red-900/50 text-[11px] font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          🗑 Tarixni tozalash
                        </button>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-start">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Bot javob tayyorlamoqda...</span>
            </div>
          </div>
        )}

        {watchingMovieTitle && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold truncate">
                Ijro etilmoqda: {watchingMovieTitle}
              </span>
              <button
                type="button"
                onClick={() => setWatchingMovieTitle(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Video oqimi simulyatsiyasi faol.</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        {menuOpened ? (
          <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
            {MAIN_MENU_BUTTONS.map((btn) => (
              <button
                key={btn}
                type="button"
                disabled={isTyping}
                onClick={() => void processUserMessage(btn)}
                className="px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8] text-left truncate"
              >
                {btn}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {["/start", "101", "102", "301", "🎬 Kino katalogi"].map(
              (chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isTyping}
                  onClick={() => void processUserMessage(chip)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8] whitespace-nowrap shrink-0"
                >
                  {chip}
                </button>
              )
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isTyping}
            placeholder="Kino kodi (101) yoki nomi..."
            className="h-10 flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
          />
          <button
            type="submit"
            disabled={isTyping || !input.trim()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white shrink-0"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
