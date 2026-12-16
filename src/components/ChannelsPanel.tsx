import { useState, type FormEvent } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import type {
  BotAdminChannel,
  CatalogCategory,
  ImportChannel,
  SponsorChannel,
} from "../types/kino";
import { formatUzs } from "./OverviewPanel";

interface ChannelsPanelProps {
  channels: SponsorChannel[];
  importChannels: ImportChannel[];
  adminChannels?: BotAdminChannel[];
  categories: CatalogCategory[];
  requireSubscription: boolean;
  onToggleGlobalGate: () => void;
  onAddChannel: (
    channel: Omit<SponsorChannel, "id" | "subscribersGained">
  ) => void;
  onToggleChannel: (id: string) => void;
  onDeleteChannel: (id: string) => void;
  onAddImportChannel: (input: {
    name: string;
    username: string;
    chatId?: string;
    defaultCategoryId: string;
  }) => Promise<void>;
  onDeleteImportChannel: (id: string) => Promise<void>;
  onApproveImportChannel?: (
    id: string,
    status: "approved" | "rejected"
  ) => Promise<void>;
}

export function ChannelsPanel({
  channels,
  importChannels,
  adminChannels = [],
  categories,
  requireSubscription,
  onToggleGlobalGate,
  onAddChannel,
  onToggleChannel,
  onDeleteChannel,
  onAddImportChannel,
  onDeleteImportChannel,
  onApproveImportChannel,
}: ChannelsPanelProps) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [chatId, setChatId] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState("1500000");
  const [error, setError] = useState<string | null>(null);

  const [impName, setImpName] = useState("");
  const [impUsername, setImpUsername] = useState("");
  const [impChatId, setImpChatId] = useState("");
  const [impCategory, setImpCategory] = useState("kino");
  const [impBusy, setImpBusy] = useState(false);

  const [selectedAdminChannel, setSelectedAdminChannel] =
    useState<BotAdminChannel | null>(null);
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const [approvalNotice, setApprovalNotice] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    let cleanUser = username.trim();
    if (!cleanName || !cleanUser) {
      setError("Kanal nomi va @username kiritilishi kerak.");
      return;
    }
    if (!cleanUser.startsWith("@")) {
      cleanUser = `@${cleanUser}`;
    }
    onAddChannel({
      name: cleanName,
      username: cleanUser,
      chatId: chatId.trim() || undefined,
      inviteLink:
        inviteLink.trim() || `https://t.me/${cleanUser.replace(/^@/, "")}`,
      isActive: true,
      monthlyPriceUzs: Number(monthlyPrice) || 1000000,
    });
    setName("");
    setUsername("");
    setChatId("");
    setInviteLink("");
    setError(null);
  };

  const handleAddImportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!impName.trim() || !impUsername.trim()) return;
    setImpBusy(true);
    try {
      await onAddImportChannel({
        name: impName.trim(),
        username: impUsername.trim(),
        chatId: impChatId.trim() || undefined,
        defaultCategoryId: impCategory,
      });
      setImpName("");
      setImpUsername("");
      setImpChatId("");
    } finally {
      setImpBusy(false);
    }
  };

  const handleChannelDecision = async (
    ch: BotAdminChannel,
    status: "approved" | "rejected"
  ) => {
    if (!onApproveImportChannel) return;
    const targetId = ch.chatId || ch.id;
    setApprovalBusyId(ch.key);
    try {
      await onApproveImportChannel(targetId, status);
      setApprovalNotice(
        status === "approved"
          ? `«${ch.name}» kanalidan filmlarni yuklash tasdiqlandi va boshlandi.`
          : `«${ch.name}» kanali import ro‘yxatidan bekor qilindi.`
      );
      setSelectedAdminChannel(null);
      setTimeout(() => setApprovalNotice(null), 4000);
    } finally {
      setApprovalBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Majburiy obuna tizimi
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-xl">
            Foydalanuvchi botdan foydalanishidan oldin quyidagi faol Telegram kanallarga obuna bo‘lishi talab qilinadi («✅ Obunani tekshirish» tugmasi orqali). Tekshiruvda xatolik bo‘lsa ham ruxsat berilmaydi.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleGlobalGate}
          className={`min-h-10 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            requireSubscription
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
          }`}
        >
          {requireSubscription
            ? "Majburiy obuna: Yoqilgan"
            : "Majburiy obuna: O‘chirilgan"}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
      >
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Majburiy obuna kanali qo‘shish
        </h3>
        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Kanal nomi *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="CINEROVA Premyeralar"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Telegram username *
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@cinerova_premyera"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Chat ID (ixtiyoriy)
            </label>
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="-100123456789"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Taklif havolasi
            </label>
            <input
              type="url"
              value={inviteLink}
              onChange={(e) => setInviteLink(e.target.value)}
              placeholder="https://t.me/+..."
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Oylik narx (so‘m)
            </label>
            <input
              type="number"
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-1.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Qo‘shish</span>
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Kanal</th>
                <th className="py-3 px-4">Username / Chat ID</th>
                <th className="py-3 px-4 text-right">Oylik ijara</th>
                <th className="py-3 px-4 text-right">Obunachi</th>
                <th className="py-3 px-4">Holat</th>
                <th className="py-3 px-5 text-right">O‘chirish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {channels.map((ch) => (
                <tr key={ch.id}>
                  <td className="py-3 px-5">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {ch.name}
                    </p>
                    {ch.inviteLink && (
                      <p className="text-[11px] font-mono text-slate-400 truncate max-w-[200px]">
                        {ch.inviteLink}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                    <p>{ch.username}</p>
                    {ch.chatId && (
                      <p className="text-[11px] text-slate-400">{ch.chatId}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {formatUzs(ch.monthlyPriceUzs)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {ch.subscribersGained.toLocaleString("ru-RU")}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onToggleChannel(ch.id)}
                      className={`min-h-8 px-2.5 py-1 rounded-md text-xs font-medium ${
                        ch.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {ch.isActive ? "Faol" : "O‘chirilgan"}
                    </button>
                  </td>
                  <td className="py-3 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteChannel(ch.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Kino import qilinadigan manba kanallar (import_channels)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Ushbu kanallarga joylangan yoki forward qilingan videolar avtomatik katalogga import qilinadi (dublikat file_unique_id tekshiruvi bilan).
          </p>
        </div>

        <form
          onSubmit={(e) => void handleAddImportSubmit(e)}
          className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Kanal nomi
            </label>
            <input
              type="text"
              value={impName}
              onChange={(e) => setImpName(e.target.value)}
              placeholder="CINEROVA Baza"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              @username
            </label>
            <input
              type="text"
              value={impUsername}
              onChange={(e) => setImpUsername(e.target.value)}
              placeholder="@cinerova_arxiv"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Chat ID (ixtiyoriy)
            </label>
            <input
              type="text"
              value={impChatId}
              onChange={(e) => setImpChatId(e.target.value)}
              placeholder="-1001982..."
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Asosiy kategoriya
            </label>
            <select
              value={impCategory}
              onChange={(e) => setImpCategory(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={impBusy}
            className="inline-flex h-10 items-center justify-center gap-1.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#1D4ED8] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Import kanal</span>
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800/80">
          {importChannels.map((ic) => (
            <div
              key={ic.id}
              className="py-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {ic.name}
                </span>
                <span className="mx-1.5 text-slate-400">·</span>
                <span className="font-mono text-slate-500">{ic.username}</span>
                {ic.chatId && (
                  <>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span className="font-mono text-slate-400">{ic.chatId}</span>
                  </>
                )}
                <span className="mx-1.5 text-slate-400">·</span>
                <span className="text-slate-500">
                  {ic.totalImported} ta import qilingan
                </span>
              </div>
              <button
                type="button"
                onClick={() => void onDeleteImportChannel(ic.id)}
                className="p-1 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Bot Admin Channels Table with Click-to-Approve Film Import */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bot admin bölgan kanallar jadvali ({adminChannels.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Istalgan kanalni tanlang — «Uşbu kanaldan filmlar yuklansinmi?» tasdiqlaş oynasi oçiladi.
            </p>
          </div>
          {approvalNotice && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {approvalNotice}
            </span>
          )}
        </div>

        {selectedAdminChannel && (
          <div className="mx-5 my-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Uşbu kanaldan filmlar yuklansinmi?
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 truncate">
                {selectedAdminChannel.name} ({selectedAdminChannel.username})
                {selectedAdminChannel.chatId ? ` · ${selectedAdminChannel.chatId}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={approvalBusyId === selectedAdminChannel.key}
                onClick={() => void handleChannelDecision(selectedAdminChannel, "approved")}
                className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Tasdiqlaş va yuklaş</span>
              </button>
              <button
                type="button"
                disabled={approvalBusyId === selectedAdminChannel.key}
                onClick={() => void handleChannelDecision(selectedAdminChannel, "rejected")}
                className="inline-flex h-9 items-center gap-1.5 px-3 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>Bekor qiliş</span>
              </button>
            </div>
          </div>
        )}

        {adminChannels.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Hozirça bot admin qilingan kanallar aniqlanmadi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Kanal</th>
                  <th className="py-3 px-4">Username / ID</th>
                  <th className="py-3 px-4">Import holati</th>
                  <th className="py-3 px-4 text-right">Yuklangan</th>
                  <th className="py-3 px-5 text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {adminChannels.map((ch) => {
                  const isSelected = selectedAdminChannel?.key === ch.key;
                  const statusLabel =
                    ch.importStatus === "approved"
                      ? "Tasdiqlangan"
                      : ch.importStatus === "rejected"
                        ? "Rad etilgan"
                        : "Kutilmoqda";
                  const statusCls =
                    ch.importStatus === "approved"
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                      : ch.importStatus === "rejected"
                        ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                        : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400";
                  return (
                    <tr
                      key={ch.key}
                      onClick={() => setSelectedAdminChannel(ch)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-blue-50/70 dark:bg-blue-950/30"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <td className="py-3 px-5 font-semibold text-slate-900 dark:text-slate-100">
                        {ch.name}
                        {ch.isMandatory && (
                          <span className="ml-2 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                            (Obuna)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400">
                        {ch.username}
                        {ch.chatId ? ` · ${ch.chatId}` : ""}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block rounded-md px-2 py-0.5 font-medium ${statusCls}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {ch.totalImported} ta
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAdminChannel(ch);
                          }}
                          className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#1D4ED8] text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                        >
                          Tanlaş
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
