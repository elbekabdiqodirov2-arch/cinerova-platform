import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Loader2,
  Radio,
  RefreshCw,
  Unlink,
} from "lucide-react";
import type { BotSettings, TelegramBotStatus } from "../types/kino";

interface TelegramConnectPanelProps {
  botSettings: BotSettings;
  onUpdateBotSettings: (patch: Partial<BotSettings>) => void;
}

export function TelegramConnectPanel({
  botSettings,
  onUpdateBotSettings,
}: TelegramConnectPanelProps) {
  const [status, setStatus] = useState<TelegramBotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [botNameDraft, setBotNameDraft] = useState(botSettings.botName);
  const [welcomeDraft, setWelcomeDraft] = useState(botSettings.welcomeMessage);
  const [cardDraft, setCardDraft] = useState(botSettings.paymentCardInfo);
  const [supportDraft, setSupportDraft] = useState(botSettings.supportUsername);
  const [showAdsToPremium, setShowAdsToPremium] = useState(
    botSettings.showAdsToPremium
  );
  const [freeSearchLimit, setFreeSearchLimit] = useState(
    String(botSettings.freeDailySearchLimit)
  );
  const [premiumSearchLimit, setPremiumSearchLimit] = useState(
    String(botSettings.premiumDailySearchLimit)
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/telegram/status");
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Telegram holatini olishda xatolik.");
      }
      setStatus(data as TelegramBotStatus);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Server bilan aloqa uzildi."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, []);

  const handleTogglePolling = async () => {
    if (!status) return;
    setBusyAction("polling");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/telegram/polling", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !status.pollingActive }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Pollingni boshqarishda xatolik.");
      }
      setStatus(data as TelegramBotStatus);
      setNotice(
        data.pollingActive
          ? "Jonli tinglash (Polling) yoqildi — Telegram botingiz faol."
          : "Jonli tinglash to‘xtatildi."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Pollingni yoqishda xatolik."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSetupWebhook = async () => {
    setBusyAction("webhook");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/telegram/setup-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appUrl: status?.appUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Webhook ulashda xatolik.");
      }
      setStatus(data.status as TelegramBotStatus);
      setNotice("Webhook muvaffaqiyatli ulandi.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Webhook ulashda xatolik."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteWebhook = async () => {
    setBusyAction("delete-webhook");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/telegram/delete-webhook", {
        method: "POST",
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Webhookni o‘chirishda xatolik.");
      }
      setStatus(data as TelegramBotStatus);
      setNotice("Webhook uzildi.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Webhookni o‘chirishda xatolik."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    onUpdateBotSettings({
      botName: botNameDraft.trim() || botSettings.botName,
      welcomeMessage: welcomeDraft.trim() || botSettings.welcomeMessage,
      paymentCardInfo: cardDraft.trim() || botSettings.paymentCardInfo,
      supportUsername: supportDraft.trim() || "@admin",
      showAdsToPremium,
      freeDailySearchLimit: Number(freeSearchLimit) || 15,
      premiumDailySearchLimit: Number(premiumSearchLimit) || 250,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Haqiqiy Telegram botga ulash
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Asosiy platforma boti va shaxsiy botlar SQLite bazasi orqali real vaqtda ishlaydi.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchStatus()}
            className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Holatni yangilash</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {loading && !status ? (
          <div className="py-6 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Telegram ulanishi tekshirilmoqda...</span>
          </div>
        ) : !status?.configured ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              BOT_TOKEN / TELEGRAM_BOT_TOKEN sozlanmagan
            </p>
            <p>
              Settings &gt; Secrets bo‘limiga <span className="font-mono font-semibold">BOT_TOKEN</span> (yoki <span className="font-mono font-semibold">TELEGRAM_BOT_TOKEN</span>) va <span className="font-mono font-semibold">OWNER_ID</span> ni qo‘shib «Holatni yangilash» ni bosing.
            </p>
          </div>
        ) : (
          <div className="space-y-5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Asosiy bot
                </p>
                <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  {status.bot ? status.bot.firstName : "Tekshirilmoqda"}
                </p>
                <p className="font-mono text-xs text-[#1D4ED8] dark:text-blue-400">
                  {status.bot?.username ?? "Ulanmadi"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Auditoriya va Shaxsiy botlar
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {status.trackedUsersCount.toLocaleString("ru-RU")} mijoz
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {status.vipUsersCount} Premium · {status.personalBotsActive} faol shaxsiy bot
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Qabul rejimi
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {status.pollingActive
                    ? "Jonli tinglash (Polling)"
                    : status.webhookUrl
                      ? "Webhook faol"
                      : "O‘chirilgan"}
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-500">
                  Navbat: {status.pendingUpdateCount} xabar
                </p>
              </div>
              {status.founderEnvId !== null && (
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Founder himoyasi (FOUNDER_ID)
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono">
                    {status.founderEnvId}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ENV orqali qulflangan
                  </p>
                </div>
              )}
            </div>

            {status.lastError && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Oxirgi Telegram ogohlantirishi: {status.lastError}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Jonli tinglash (Polling)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Server Telegramdan xabarlarni to‘g‘ridan-to‘g‘ri oladi.
                </p>
                <button
                  type="button"
                  disabled={busyAction !== null || !status.bot}
                  onClick={() => void handleTogglePolling()}
                  className={`inline-flex h-10 items-center gap-2 px-4 rounded-lg text-xs font-semibold ${
                    status.pollingActive
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white"
                  } disabled:opacity-50`}
                >
                  <Radio className="h-4 w-4" />
                  <span>
                    {status.pollingActive
                      ? "Jonli tinglashni to‘xtatish"
                      : "Jonli tinglashni yoqish"}
                  </span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Webhook rejimi
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 break-all font-mono">
                  {status.webhookUrl ||
                    (status.appUrl
                      ? `${status.appUrl.replace(/\/+$/, "")}/api/telegram/webhook`
                      : "https://.../api/telegram/webhook")}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null || !status.bot}
                    onClick={() => void handleSetupWebhook()}
                    className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Webhookni ulash</span>
                  </button>
                  {status.webhookUrl && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleDeleteWebhook()}
                      className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span>Webhookni uzish</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4"
      >
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            CINEROVA Platforma Sozlamalari (Faqat O‘zbek tili)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Salomlashuv matni, to‘lov kartasi, qidiruv limitlari va reklama qoidalarini shu yerdan sozlang.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Platforma / Bot nomi
            </label>
            <input
              type="text"
              value={botNameDraft}
              onChange={(e) => setBotNameDraft(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              To‘lov kartasi ma’lumoti
            </label>
            <input
              type="text"
              value={cardDraft}
              onChange={(e) => setCardDraft(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Qo‘llab-quvvatlash @username
            </label>
            <input
              type="text"
              value={supportDraft}
              onChange={(e) => setSupportDraft(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Oddiy qidiruv / kun
              </label>
              <input
                type="number"
                value={freeSearchLimit}
                onChange={(e) => setFreeSearchLimit(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Premium qidiruv / kun
              </label>
              <input
                type="number"
                value={premiumSearchLimit}
                onChange={(e) => setPremiumSearchLimit(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            /start bosilgandagi xush kelibsiz matni
          </label>
          <textarea
            rows={4}
            value={welcomeDraft}
            onChange={(e) => setWelcomeDraft(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showAdsToPremium}
            onChange={(e) => setShowAdsToPremium(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
          />
          <span>
            Premium foydalanuvchilarga ham ayrim platforma reklamalarini ko‘rsatishga ruxsat berish
          </span>
        </label>

        <div className="flex items-center justify-end gap-3">
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Sozlamalar saqlandi
            </span>
          )}
          <button
            type="submit"
            className="min-h-10 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white"
          >
            Sozlamalarni saqlash
          </button>
        </div>
      </form>
    </div>
  );
}
