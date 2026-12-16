import { useState, type FormEvent } from "react";
import { Edit3, Eye, Loader2, MousePointerClick, Plus, Send, Trash2, Wand2 } from "lucide-react";
import type {
  AdType,
  AdUnit,
  BotAdminChannel,
  BroadcastCampaign,
  BroadcastMessageType,
  BroadcastScope,
  MovieItem,
} from "../types/kino";

interface BroadcastPanelProps {
  movies: MovieItem[];
  campaigns: BroadcastCampaign[];
  ads: AdUnit[];
  adminChannels?: BotAdminChannel[];
  botName: string;
  onSendCampaign: (
    campaign: Omit<BroadcastCampaign, "id" | "createdAt" | "sentCount">
  ) => void;
  onSaveAd: (ad: {
    id?: string;
    title: string;
    adType: AdType;
    text: string;
    imageUrl?: string;
    linkUrl?: string;
    buttonText?: string;
    targetChannel?: string;
    isActive: boolean;
    startsAt?: number;
    durationDays?: number;
  }) => Promise<void>;
  onTrackAdClick: (adId: string) => Promise<void>;
  onDeleteAd: (adId: string) => Promise<void>;
}

const AD_TYPE_LABELS: Record<AdType, string> = {
  text_only: "Matnli reklama",
  image_text: "Rasm + matn",
  text_link: "Matn + havola",
  button_ad: "Tugmali reklama",
  channel_ad: "Kanalga yo‘naltiruvchi",
};

const SCOPE_OPTIONS: Array<{ id: BroadcastScope; label: string; hint: string }> = [
  { id: "main_bot", label: "Foydalanuvçilarga", hint: "Asosiy bot azolari" },
  { id: "channels", label: "Kanallarga", hint: "Bot admin bölgan kanallar" },
  { id: "bots", label: "Botlarga", hint: "Şaxsiy bot egalari va azolari" },
  { id: "all_platform", label: "Platformaga", hint: "Azolar + adminlar + botlar + kanallar" },
];

export function BroadcastPanel({
  movies,
  campaigns,
  ads,
  adminChannels = [],
  botName,
  onSendCampaign,
  onSaveAd,
  onTrackAdClick,
  onDeleteAd,
}: BroadcastPanelProps) {
  const [tab, setTab] = useState<"ads" | "broadcast">("ads");

  // Ad creation/editing state
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [adTitle, setAdTitle] = useState("");
  const [adType, setAdType] = useState<AdType>("button_ad");
  const [adText, setAdText] = useState("");
  const [adImageUrl, setAdImageUrl] = useState("");
  const [adLinkUrl, setAdLinkUrl] = useState("");
  const [adButtonText, setAdButtonText] = useState("Batafsil");
  const [adTargetChannel, setAdTargetChannel] = useState("");
  const [adStartDate, setAdStartDate] = useState("");
  const [adDays, setAdDays] = useState("30");
  const [adBusy, setAdBusy] = useState(false);

  // Broadcast state
  const [selectedMovieId, setSelectedMovieId] = useState(movies[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<BroadcastMessageType>("text");
  const [mediaUrl, setMediaUrl] = useState("");
  const [buttonText, setButtonText] = useState("");
  const [buttonUrl, setButtonUrl] = useState("");
  const [audience, setAudience] = useState<"all" | "free" | "vip">("all");
  const [scope, setScope] = useState<BroadcastScope>("main_bot");
  const [targetChannelId, setTargetChannelId] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState(false);

  const selectedMovie = movies.find((m) => m.id === selectedMovieId) ?? movies[0];

  const resetAdForm = () => {
    setEditingAdId(null);
    setAdTitle("");
    setAdType("button_ad");
    setAdText("");
    setAdImageUrl("");
    setAdLinkUrl("");
    setAdButtonText("Batafsil");
    setAdTargetChannel("");
    setAdStartDate("");
    setAdDays("30");
  };

  const handleEditAd = (ad: AdUnit) => {
    setEditingAdId(ad.id);
    setAdTitle(ad.title);
    setAdType(ad.adType);
    setAdText(ad.text);
    setAdImageUrl(ad.imageUrl ?? "");
    setAdLinkUrl(ad.linkUrl ?? "");
    setAdButtonText(ad.buttonText ?? "Batafsil");
    setAdTargetChannel(ad.targetChannel ?? "");
    setAdStartDate(
      ad.startsAt ? new Date(ad.startsAt).toISOString().slice(0, 10) : ""
    );
    setAdDays(
      ad.expiresAt
        ? String(Math.max(1, Math.ceil((ad.expiresAt - Date.now()) / 86400_000)))
        : "30"
    );
  };

  const handleSaveAdSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adTitle.trim() || !adText.trim()) return;
    setAdBusy(true);
    try {
      const startsAt = adStartDate
        ? new Date(adStartDate).getTime()
        : Date.now();
      await onSaveAd({
        id: editingAdId ?? undefined,
        title: adTitle.trim(),
        adType,
        text: adText.trim(),
        imageUrl: adImageUrl.trim() || undefined,
        linkUrl: adLinkUrl.trim() || undefined,
        buttonText: adButtonText.trim() || undefined,
        targetChannel: adTargetChannel.trim() || undefined,
        isActive: true,
        startsAt: Number.isFinite(startsAt) ? startsAt : Date.now(),
        durationDays: Number(adDays) || 30,
      });
      resetAdForm();
    } finally {
      setAdBusy(false);
    }
  };

  const handleGenerateCopy = async () => {
    if (!selectedMovie) return;
    setIsGenerating(true);
    setError(null);
    try {
      const response = await fetch("/api/kino/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "marketing_copy",
          botName,
          movie: selectedMovie,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Post matnini yaratishda xatolik yuz berdi.");
      }
      setTitle(data.title || `${selectedMovie.title} — Premyera`);
      setMessage(data.message || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Server bilan bog‘lanishda xatolik."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleBroadcastSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setError("Sarlavha va xabar matni bo‘sh bo‘lmasligi kerak.");
      return;
    }
    if (!showPreview) {
      setError(null);
      setShowPreview(true);
      return;
    }
    onSendCampaign({
      title: title.trim(),
      message: message.trim(),
      messageType,
      mediaUrl: mediaUrl.trim() || undefined,
      buttonText: buttonText.trim() || undefined,
      buttonUrl: buttonUrl.trim() || undefined,
      movieCode: selectedMovie?.code,
      audience,
      scope,
      targetChannelId:
        scope === "channels" && targetChannelId.trim()
          ? targetChannelId.trim()
          : undefined,
    });
    setTitle("");
    setMessage("");
    setMediaUrl("");
    setButtonText("");
    setButtonUrl("");
    setShowPreview(false);
    setError(null);
    setSentNotice(true);
    setTimeout(() => setSentNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab("ads")}
          className={`min-h-9 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
            tab === "ads"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Reklama tizimi ({ads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("broadcast")}
          className={`min-h-9 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
            tab === "broadcast"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Ommaviy xabarlar ({campaigns.length})
        </button>
      </div>

      {tab === "ads" ? (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleSaveAdSubmit(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {editingAdId ? "Reklamani tahrirlash" : "Yangi reklama qo‘shish"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  5 xil reklama shakli, boshlanish/tugash muddati, ko‘rishlar va bosishlar statistikasi.
                </p>
              </div>
              {editingAdId && (
                <button
                  type="button"
                  onClick={resetAdForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Bekor qilish
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Reklama sarlavhasi
                </label>
                <input
                  type="text"
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  placeholder="Masalan: Yangi hamkor kanal"
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Reklama shakli
                </label>
                <select
                  value={adType}
                  onChange={(e) => setAdType(e.target.value as AdType)}
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="text_only">Matnli reklama</option>
                  <option value="image_text">Rasm + matn</option>
                  <option value="text_link">Matn + havola</option>
                  <option value="button_ad">Tugmali reklama</option>
                  <option value="channel_ad">Kanalga yo‘naltiruvchi</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Boshlanish
                  </label>
                  <input
                    type="date"
                    value={adStartDate}
                    onChange={(e) => setAdStartDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Muddati (kun)
                  </label>
                  <input
                    type="number"
                    value={adDays}
                    onChange={(e) => setAdDays(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {adType === "image_text" && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Rasm URL
                  </label>
                  <input
                    type="url"
                    value={adImageUrl}
                    onChange={(e) => setAdImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                  />
                </div>
              )}
              {(adType === "text_link" || adType === "button_ad") && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Havola URL
                  </label>
                  <input
                    type="url"
                    value={adLinkUrl}
                    onChange={(e) => setAdLinkUrl(e.target.value)}
                    placeholder="https://t.me/..."
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                  />
                </div>
              )}
              {adType === "channel_ad" && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Kanal @username
                  </label>
                  <input
                    type="text"
                    value={adTargetChannel}
                    onChange={(e) => setAdTargetChannel(e.target.value)}
                    placeholder="@cinerova_premyera"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                  />
                </div>
              )}
              {(adType === "button_ad" || adType === "channel_ad") && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Tugma matni
                  </label>
                  <input
                    type="text"
                    value={adButtonText}
                    onChange={(e) => setAdButtonText(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Reklama matni
              </label>
              <textarea
                rows={2}
                value={adText}
                onChange={(e) => setAdText(e.target.value)}
                placeholder="Foydalanuvchilarga ko‘rsatiladigan reklama matni..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={adBusy || !adTitle.trim() || !adText.trim()}
                className="inline-flex h-10 items-center gap-1.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{editingAdId ? "Reklamani yangilash" : "Reklamani qo‘shish"}</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Faol va rejalashtirilgan reklamalar
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {ads.map((ad) => (
                <div
                  key={ad.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {ad.title}
                      </h4>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · {AD_TYPE_LABELS[ad.adType] || ad.adType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {ad.text}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Ko‘rishlar: {ad.impressions.toLocaleString("ru-RU")} · Bosishlar:{" "}
                      {ad.clicks.toLocaleString("ru-RU")} ·{" "}
                      {ad.expiresAt
                        ? `${new Date(ad.expiresAt).toLocaleDateString("uz-UZ")} gacha`
                        : "Muddatsiz"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onTrackAdClick(ad.id)}
                      title="Bosish statistikasini sinash"
                      className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:border-[#1D4ED8]"
                    >
                      <MousePointerClick className="h-3.5 w-3.5" />
                      <span>+1</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditAd(ad)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Tahrirlash"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveAd({
                          id: ad.id,
                          title: ad.title,
                          adType: ad.adType,
                          text: ad.text,
                          imageUrl: ad.imageUrl,
                          linkUrl: ad.linkUrl,
                          buttonText: ad.buttonText,
                          targetChannel: ad.targetChannel,
                          isActive: !ad.isActive,
                          startsAt: ad.startsAt,
                        })
                      }
                      className={`h-8 px-3 rounded-md text-xs font-medium ${
                        ad.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {ad.isActive ? "Faol" : "To‘xtatilgan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteAd(ad.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleBroadcastSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ommaviy xabar yuborish (Telegram rate-limit himoyali)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Matn, rasm, video yoki tugmali xabarni oldindan ko‘rib tasdiqlang va barcha faol foydalanuvchilarga yuboring.
                </p>
              </div>
              <button
                type="button"
                disabled={isGenerating || !selectedMovie}
                onClick={() => void handleGenerateCopy()}
                className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Tayyorlanmoqda...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Matn tayyorlash</span>
                  </>
                )}
              </button>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Yuboriş manzili (4 xil)
              </label>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {SCOPE_OPTIONS.map((opt) => {
                  const active = scope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setScope(opt.id);
                        if (opt.id !== "channels") setTargetChannelId("");
                        setShowPreview(false);
                      }}
                      className={`rounded-lg border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8]"
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{opt.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          active ? "text-blue-100" : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {opt.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
              {scope === "channels" && (
                <div className="pt-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Kanalni tanlang
                  </label>
                  <select
                    value={targetChannelId}
                    onChange={(e) => {
                      setTargetChannelId(e.target.value);
                      setShowPreview(false);
                    }}
                    className="h-10 w-full sm:w-80 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                  >
                    <option value="">Barça admin kanallar</option>
                    {adminChannels.map((ch) => (
                      <option key={ch.key} value={ch.chatId || ch.id}>
                        {ch.name} ({ch.username})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Xabar turi
                </label>
                <select
                  value={messageType}
                  onChange={(e) => {
                    setMessageType(e.target.value as BroadcastMessageType);
                    setShowPreview(false);
                  }}
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="text">Matnli xabar</option>
                  <option value="photo">Rasm + matn</option>
                  <option value="video">Video + matn</option>
                  <option value="button">Tugmali xabar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Bog‘lanadigan film
                </label>
                <select
                  value={selectedMovieId}
                  onChange={(e) => setSelectedMovieId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                >
                  {movies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} — {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Auditoriya
                </label>
                <select
                  value={audience}
                  onChange={(e) =>
                    setAudience(e.target.value as "all" | "free" | "vip")
                  }
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="all">Barcha foydalanuvchilar</option>
                  <option value="free">Faqat bepul obunachilar</option>
                  <option value="vip">Faqat VIP / Premium</option>
                </select>
              </div>
            </div>

            {(messageType === "photo" || messageType === "video") && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {messageType === "photo" ? "Rasm URL" : "Video URL"}
                </label>
                <input
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Tagidagi inlayn tugma matni {messageType === "button" ? "" : "(ixtiyoriy)"}
                </label>
                <input
                  type="text"
                  value={buttonText}
                  onChange={(e) => setButtonText(e.target.value)}
                  placeholder="Masalan: Kanalga qo‘shilish"
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Inlayn tugma havolasi {messageType === "button" ? "" : "(ixtiyoriy)"}
                </label>
                <input
                  type="url"
                  value={buttonUrl}
                  onChange={(e) => setButtonUrl(e.target.value)}
                  placeholder="https://t.me/..."
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Xabar sarlavhasi
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setShowPreview(false);
                }}
                placeholder="Masalan: Dam olish kuni premyerasi — 101"
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Xabar matni
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setShowPreview(false);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
              />
            </div>

            {showPreview && (
              <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                  Oldindan köriş (
                  {SCOPE_OPTIONS.find((s) => s.id === scope)?.label || scope}
                  {scope === "channels" && targetChannelId
                    ? ` · ${targetChannelId}`
                    : ""}{" "}
                  · {messageType} · auditoriya: {audience}):
                </p>
                <p className="font-bold text-slate-900 dark:text-slate-100">{title}</p>
                <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                  {message}
                </p>
                {buttonText && (
                  <p className="font-mono text-[11px] text-slate-500">
                    Tugma: [{buttonText}] → {buttonUrl}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              {sentNotice && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Xabar navbatga qo‘shildi va yuborildi
                </span>
              )}
              {showPreview && (
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  Tahrirlash
                </button>
              )}
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white"
              >
                {showPreview ? (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Yuborishni tasdiqlash</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Oldindan ko‘rish</span>
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Yuborilgan xabarlar navbati
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {campaigns.map((camp) => (
                <div key={camp.id} className="p-5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {camp.title}
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {SCOPE_OPTIONS.find((s) => s.id === camp.scope)?.label ||
                        "Foydalanuvçilarga"}{" "}
                      · {camp.messageType || "text"} · {camp.audience} · Yetkazildi:{" "}
                      {camp.sentCount.toLocaleString("ru-RU")}
                      {(camp.blockedCount ?? 0) > 0
                        ? ` · Blok: ${camp.blockedCount}`
                        : ""}
                      {(camp.failedCount ?? 0) > 0
                        ? ` · Xato: ${camp.failedCount}`
                        : ""}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                    {camp.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
