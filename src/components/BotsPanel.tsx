import { useState, type FormEvent } from "react";
import {
  Bot,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  MessageSquare,
  Plus,
  Power,
  Trash2,
} from "lucide-react";
import type { BotBlueprint, CustomButtonItem } from "../types/kino";

interface BotsPanelProps {
  bots: BotBlueprint[];
  customButtons: CustomButtonItem[];
  onCreateBot: (input: {
    ownerUserId: number;
    ownerName: string;
    botName: string;
    botUsername: string;
    botToken?: string;
    supportUsername?: string;
    paymentCardInfo?: string;
  }) => Promise<void>;
  onToggleBot: (botId: string, isActive: boolean) => Promise<void>;
  onExtendBot: (botId: string) => Promise<void>;
  onDeleteBot: (botId: string) => Promise<void>;
  onSaveCustomButton: (input: {
    id?: string;
    botId?: string;
    label: string;
    actionType: "url" | "message";
    actionValue: string;
    position?: number;
    isActive?: boolean;
  }) => Promise<void>;
  onDeleteCustomButton: (id: string) => Promise<void>;
}

export function BotsPanel({
  bots,
  customButtons,
  onCreateBot,
  onToggleBot,
  onExtendBot,
  onDeleteBot,
  onSaveCustomButton,
  onDeleteCustomButton,
}: BotsPanelProps) {
  const [ownerName, setOwnerName] = useState("");
  const [ownerUserId, setOwnerUserId] = useState("");
  const [botName, setBotName] = useState("");
  const [botUsername, setBotUsername] = useState("");
  const [botToken, setBotToken] = useState("");
  const [supportUsername, setSupportUsername] = useState("@admin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [btnBotId, setBtnBotId] = useState("bot-cinerova");
  const [btnLabel, setBtnLabel] = useState("");
  const [btnActionType, setBtnActionType] = useState<"url" | "message">("url");
  const [btnActionValue, setBtnActionValue] = useState("");
  const [btnPosition, setBtnPosition] = useState("1");
  const [btnBusy, setBtnBusy] = useState(false);
  const [btnError, setBtnError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!botToken.trim() && (!botName.trim() || !botUsername.trim())) {
      setError("Bot tokenini yoki Bot nomi va @username ni kiriting.");
      return;
    }

    setBusy(true);
    try {
      await onCreateBot({
        ownerUserId: Number(ownerUserId.trim()) || 100000001,
        ownerName: ownerName.trim() || "Hamkor Egasi",
        botName: botName.trim(),
        botUsername: botUsername.trim(),
        botToken: botToken.trim() || undefined,
        supportUsername: supportUsername.trim() || "@admin",
      });
      setOwnerName("");
      setOwnerUserId("");
      setBotName("");
      setBotUsername("");
      setBotToken("");
      setNotice("Shaxsiy kino bot yaratildi (90 kunlik amal qilish muddati bilan).");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Shaxsiy bot yaratishda xatolik."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCustomButton = async (e: FormEvent) => {
    e.preventDefault();
    setBtnError(null);
    if (!btnLabel.trim() || !btnActionValue.trim()) {
      setBtnError("Tugma matni va havola/xabar qiymatini kiriting.");
      return;
    }
    setBtnBusy(true);
    try {
      await onSaveCustomButton({
        botId: btnBotId || "bot-cinerova",
        label: btnLabel.trim(),
        actionType: btnActionType,
        actionValue: btnActionValue.trim(),
        position: Number(btnPosition) || 1,
        isActive: true,
      });
      setBtnLabel("");
      setBtnActionValue("");
    } catch (err) {
      setBtnError(
        err instanceof Error ? err.message : "Tugmani saqlashda xatolik."
      );
    } finally {
      setBtnBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Shaxsiy kino bot yaratish platformasi
        </h2>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Har bir foydalanuvchi @BotFather orqali yangi bot ochib, tokenini kiritish orqali CINEROVA bazasiga ulangan shaxsiy kino botini ishga tushira oladi. Standart amal qilish muddati: <strong className="text-slate-900 dark:text-slate-100">90 kun</strong>. Muddati tugagan botlar avtomatik to‘xtatiladi va egasiga bildirishnoma yuboriladi.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Yangi shaxsiy bot qo‘shish / ulash
        </h3>

        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        {notice && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{notice}</span>
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Bot egasi ismi
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Masalan: Sardorbek"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Egasi Telegram ID
            </label>
            <input
              type="text"
              value={ownerUserId}
              onChange={(e) => setOwnerUserId(e.target.value)}
              placeholder="642819201"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Aloqa uchun admin @username
            </label>
            <input
              type="text"
              value={supportUsername}
              onChange={(e) => setSupportUsername(e.target.value)}
              placeholder="@admin"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Bot nomi
            </label>
            <input
              type="text"
              value={botName}
              onChange={(e) => setBotName(e.target.value)}
              placeholder="Sardor Kino Bot"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Bot @username
            </label>
            <input
              type="text"
              value={botUsername}
              onChange={(e) => setBotUsername(e.target.value)}
              placeholder="@sardor_kino_bot"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              @BotFather tokeni (jonli ishga tushirish)
            </label>
            <input
              type="password"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder="123456789:AAH..."
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 items-center gap-1.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>
              {busy ? "Tekshirilmoqda..." : "Botni ishga tushirish (90 kun)"}
            </span>
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Platformadagi shaxsiy kino botlar
          </h3>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {bots.length} ta
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {bots.map((bot) => {
            const daysLeft = Math.max(
              0,
              Math.ceil((bot.expiresAt - Date.now()) / 86400_000)
            );
            const isExpired = bot.expiresAt <= Date.now();
            return (
              <div
                key={bot.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Bot className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {bot.botName}
                    </h4>
                    <span className="font-mono text-xs text-[#1D4ED8] dark:text-blue-400">
                      {bot.botUsername}
                    </span>
                    {bot.statusState === "invalid_token" && (
                      <span className="rounded bg-red-50 dark:bg-red-950/40 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-400">
                        Token yaroqsiz
                      </span>
                    )}
                    {bot.statusState === "error" && (
                      <span className="rounded bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                        Ulanish xatosi
                      </span>
                    )}
                    {(isExpired || bot.statusState === "expired") && (
                      <span className="rounded bg-red-50 dark:bg-red-950/40 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-400">
                        Muddati tugagan
                      </span>
                    )}
                    {!isExpired && bot.statusState === "running" && bot.isActive && (
                      <span className="rounded bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Ishlamoqda
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Egasi: {bot.ownerName} (ID:{" "}
                    <span className="font-mono">{bot.ownerUserId}</span>) ·{" "}
                    <span className="font-mono tabular-nums">
                      {daysLeft} kun qoldi
                    </span>{" "}
                    ({new Date(bot.expiresAt).toLocaleDateString("uz-UZ")} gacha)
                  </p>
                  {bot.lastError && (
                    <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                      Oxirgi xatolik: {bot.lastError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <KeyRound className="h-3 w-3" />
                      {bot.hasToken
                        ? `Token shifrlangan (${bot.tokenMasked})`
                        : "Konfiguratsiya shabloni"}
                    </span>
                    {bot.lastStartedAt && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Oxirgi start:{" "}
                        {new Date(bot.lastStartedAt).toLocaleString("uz-UZ")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onExtendBot(bot.id)}
                    className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8]"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>+90 kun</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onToggleBot(bot.id, !bot.isActive)}
                    className={`inline-flex h-8 items-center gap-1.5 px-3 rounded-md text-xs font-medium ${
                      bot.isActive
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{bot.isActive ? "Faol" : "To‘xtatilgan"}</span>
                  </button>
                  {bot.id !== "bot-cinerova" && (
                    <button
                      type="button"
                      onClick={() => void onDeleteBot(bot.id)}
                      aria-label="Botni o‘chirish"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Buttons CRUD (custom_buttons jadvali) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Qo‘shimcha tugmalar (custom_buttons)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Asosiy bot va shaxsiy botlar menyusida ko‘rinadigan qo‘shimcha havola yoki tezkor javob tugmalari.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleCreateCustomButton(e)}
          className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Qaysi botga
            </label>
            <select
              value={btnBotId}
              onChange={(e) => setBtnBotId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            >
              {bots.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.botUsername}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Tugma nomi
            </label>
            <input
              type="text"
              value={btnLabel}
              onChange={(e) => setBtnLabel(e.target.value)}
              placeholder="Masalan: Rasmiy Kanal"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Turi
            </label>
            <select
              value={btnActionType}
              onChange={(e) =>
                setBtnActionType(e.target.value as "url" | "message")
              }
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            >
              <option value="url">Havola (URL)</option>
              <option value="message">Matnli javob</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {btnActionType === "url" ? "Havola (https://...)" : "Javob matni"}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={btnActionValue}
                onChange={(e) => setBtnActionValue(e.target.value)}
                placeholder={
                  btnActionType === "url"
                    ? "https://t.me/cinerova_premyera"
                    : "Admin bilan bog‘lanish: @admin"
                }
                className="h-10 flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
              />
              <input
                type="number"
                min={1}
                value={btnPosition}
                onChange={(e) => setBtnPosition(e.target.value)}
                title="Tartib raqami"
                className="h-10 w-14 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 text-xs font-mono text-center"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={btnBusy}
            className="h-10 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Tugma qo‘shish</span>
          </button>
        </form>

        {btnError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {btnError}
          </p>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {customButtons.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">
              Hozircha qo‘shimcha tugmalar kiritilmagan.
            </p>
          ) : (
            customButtons.map((btn) => {
              const ownerBot = bots.find((b) => b.id === btn.botId);
              return (
                <div
                  key={btn.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {btn.actionType === "url" ? (
                        <ExternalLink className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      )}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {btn.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {ownerBot?.botUsername ?? btn.botId ?? "Asosiy bot"} · #
                        {btn.position ?? 1}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 truncate">
                      {btn.actionValue}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveCustomButton({
                          id: btn.id,
                          botId: btn.botId,
                          label: btn.label,
                          actionType: btn.actionType,
                          actionValue: btn.actionValue,
                          position: btn.position,
                          isActive: !btn.isActive,
                        })
                      }
                      className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                        btn.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                      }`}
                    >
                      {btn.isActive ? "Faol" : "Nofaol"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteCustomButton(btn.id)}
                      aria-label="Tugmani o‘chirish"
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
