import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRightLeft,
  Bot,
  Check,
  Lock,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Unlock,
  Wrench,
  X,
} from "lucide-react";
import type {
  AdminPermissions,
  AiKillSwitchState,
  FounderDirectiveItem,
  ModerationItem,
  MovieItem,
  TeamMember,
  TeamRole,
} from "../types/kino";

export type CommandCenterTab =
  | "commands"
  | "transfer_owner"
  | "replace_admin"
  | "directives";

interface AiCommandCenterModalProps {
  isOpen: boolean;
  initialTab?: CommandCenterTab;
  onClose: () => void;
  actorToken: string | null;
  activeActor: {
    telegramUserId: number;
    name: string;
    role: TeamRole;
  };
  teamMembers: TeamMember[];
  aiKillSwitch: AiKillSwitchState;
  founderDirectives: FounderDirectiveItem[];
  onRefreshState: () => Promise<void>;
  onTestInBot: (code: string) => void;
  onActorSessionInvalidated?: () => void;
}

interface CommandMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  movies?: MovieItem[];
  moderation?: ModerationItem;
  denied?: boolean;
}

const QUICK_COMMANDS_ADMIN = [
  "Oxirgi yuklangan kinolarni ko‘rsat",
  "«Interstellar» filmini Kinolar bo‘limiga qo‘sh",
  "«Yetti qirollik» qismlarini tartibga sol",
  "Bot ichida Instagram sahifasini yarat",
  "Katalog auditini o‘tkaz",
];

const QUICK_COMMANDS_OWNER = [
  "Bot ichida Instagram sahifasini yarat (o‘zing chiroyli g‘oya qo‘sh)",
  "/sozlash",
  "/sozlash Botni 0 dan qayta tuz: nomi «CINEROVA X», @cinerova_x_bot, kategoriyalar: Kinolar, Seriallar, Anime, tugmalar: Kanalimiz (@cinerova_premyera)",
  "Platforma statistikasini ko‘rsat",
  "Adminlar ro‘yxatini ko‘rsat",
  "Kunlik hisobot tuz",
];

const QUICK_COMMANDS_FOUNDER = [
  "Bot ichida Instagram sahifasini yarat (o‘zing chiroyli g‘oya qo‘sh)",
  "/sozlash",
  "/sozlash Botni 0 dan qayta tuz: nomi «CINEROVA X», @cinerova_x_bot, kategoriyalar: Kinolar, Seriallar, Anime, tugmalar: Kanalimiz (@cinerova_premyera)",
  "Himoyalangan buyruqlarni ko‘rsat",
  "Platforma statistikasini ko‘rsat",
  "Tizim xatolarini tekshir",
];

export function AiCommandCenterModal({
  isOpen,
  initialTab = "commands",
  onClose,
  actorToken,
  activeActor,
  teamMembers,
  aiKillSwitch,
  founderDirectives,
  onRefreshState,
  onTestInBot,
  onActorSessionInvalidated,
}: AiCommandCenterModalProps) {
  const [tab, setTab] = useState<CommandCenterTab>(initialTab);
  const [promptInput, setPromptInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sozlashActive, setSozlashActive] = useState(false);
  const [messages, setMessages] = useState<CommandMessage[]>([
    {
      id: "cc-welcome",
      sender: "ai",
      text: "Erkin AI Boshqaruv Markazi tayyor. Nimani yaratish, tahrirlash yoki o‘zgartirish kerakligini oddiy tilda yozing — o‘zim g‘oya qo‘shib bot ichida darhol amalga oshiraman.",
    },
  ]);

  // Owner transfer form state
  const owners = teamMembers.filter((m) => m.role === "owner");
  const admins = teamMembers.filter((m) => m.role === "admin");
  const [fromOwnerId, setFromOwnerId] = useState<string>("");
  const [newOwnerId, setNewOwnerId] = useState("");
  const [newOwnerName, setNewOwnerName] = useState("");
  const [newOwnerUsername, setNewOwnerUsername] = useState("");
  const [demotePreviousTo, setDemotePreviousTo] = useState<"user" | "admin">("user");
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferMsg, setTransferMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Admin replace form state
  const [oldAdminId, setOldAdminId] = useState<string>("");
  const [newAdminId, setNewAdminId] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminUsername, setNewAdminUsername] = useState("");
  const [inheritPerms, setInheritPerms] = useState(true);
  const [customPerms, setCustomPerms] = useState<AdminPermissions>({
    can_movies: true,
    can_import: true,
    can_broadcast: false,
    can_ads: false,
  });
  const [replaceBusy, setReplaceBusy] = useState(false);
  const [replaceMsg, setReplaceMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Founder lock form state
  const [lockQueryInput, setLockQueryInput] = useState("");
  const [lockNoteInput, setLockNoteInput] = useState("");
  const [directiveBusy, setDirectiveBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!fromOwnerId && owners[0]) {
      setFromOwnerId(String(owners[0].telegramUserId));
    }
  }, [fromOwnerId, owners]);

  useEffect(() => {
    if (!oldAdminId && admins[0]) {
      setOldAdminId(String(admins[0].telegramUserId));
    }
  }, [admins, oldAdminId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isFounder = activeActor.role === "founder";
  const isOwner = activeActor.role === "owner";
  const canTransferOrSwap = isFounder || isOwner;
  const authHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(actorToken ? { "X-Actor-Token": actorToken } : {}),
  };

  const quickPrompts = isFounder
    ? QUICK_COMMANDS_FOUNDER
    : isOwner
      ? QUICK_COMMANDS_OWNER
      : QUICK_COMMANDS_ADMIN;

  const sendCommand = async (overrideText?: string) => {
    const q = (overrideText ?? promptInput).trim();
    if (!q || busy) return;
    if (!overrideText) setPromptInput("");

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: q },
    ]);
    setBusy(true);

    try {
      const resp = await fetch("/api/kino/ai/unified", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          userId: activeActor.telegramUserId,
          userName: activeActor.name,
          message: q,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: "ai",
            text: data.error || "Buyruqni bajarishda xatolik yuz berdi.",
            denied: true,
          },
        ]);
      } else {
        if (typeof data.sozlashActive === "boolean") {
          setSozlashActive(data.sozlashActive);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: "ai",
            text: data.reply,
            movies: Array.isArray(data.recommendedMovies)
              ? data.recommendedMovies
              : undefined,
            moderation: data.pendingModeration ?? undefined,
            denied: Boolean(data.denied),
          },
        ]);
        await onRefreshState();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResolveMod = async (
    modId: string,
    decision: "approved" | "rejected"
  ) => {
    const resp = await fetch(`/api/kino/moderation/${modId}/resolve`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        decision,
        actorName: isFounder ? "Tizim" : activeActor.name,
      }),
    });
    const data = await resp.json();
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        sender: "ai",
        text: resp.ok
          ? data.executionResult || "Qaror bajarildi."
          : data.error || "Tasdiqlashda xatolik.",
        denied: !resp.ok,
      },
    ]);
    await onRefreshState();
  };

  const handleTransferOwnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTransferMsg(null);
    const tid = Number(newOwnerId.trim());
    if (!Number.isInteger(tid) || tid <= 0 || !newOwnerName.trim()) {
      setTransferMsg({
        type: "err",
        text: "Yangi Ownerning to‘g‘ri Telegram ID raqami va ismini kiriting.",
      });
      return;
    }
    setTransferBusy(true);
    try {
      const resp = await fetch("/api/kino/team/transfer-owner", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          fromOwnerTelegramId: fromOwnerId ? Number(fromOwnerId) : undefined,
          targetTelegramUserId: tid,
          targetName: newOwnerName.trim(),
          targetUsername: newOwnerUsername.trim() || undefined,
          demotePreviousTo,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setTransferMsg({
          type: "err",
          text: data.error || "Owner vakolatini o‘tkazib bo‘lmadi.",
        });
        return;
      }
      setTransferMsg({
        type: "ok",
        text: `Owner vakolati ${data.newOwner?.name || newOwnerName} (ID: ${tid}) ga muvaffaqiyatli o‘tkazildi.`,
      });
      setNewOwnerId("");
      setNewOwnerName("");
      setNewOwnerUsername("");
      if (
        isOwner &&
        data.previousOwner?.telegramUserId === activeActor.telegramUserId
      ) {
        onActorSessionInvalidated?.();
      }
      await onRefreshState();
    } finally {
      setTransferBusy(false);
    }
  };

  const handleReplaceAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReplaceMsg(null);
    const oldUid = Number(oldAdminId);
    const newUid = Number(newAdminId.trim());
    if (
      !Number.isInteger(oldUid) ||
      oldUid <= 0 ||
      !Number.isInteger(newUid) ||
      newUid <= 0 ||
      !newAdminName.trim()
    ) {
      setReplaceMsg({
        type: "err",
        text: "Almashtiriladigan admin va yangi adminning Telegram ID hamda ismini kiriting.",
      });
      return;
    }
    setReplaceBusy(true);
    try {
      const resp = await fetch("/api/kino/team/replace-admin", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          oldAdminTelegramUserId: oldUid,
          newTelegramUserId: newUid,
          newName: newAdminName.trim(),
          newUsername: newAdminUsername.trim() || undefined,
          inheritPermissions: inheritPerms,
          customPermissions: inheritPerms ? undefined : customPerms,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setReplaceMsg({
          type: "err",
          text: data.error || "Adminni almashtirishda xatolik.",
        });
        return;
      }
      setReplaceMsg({
        type: "ok",
        text: `${data.removedAdmin?.name} o‘rniga ${data.newAdmin?.name} (ID: ${newUid}) muvaffaqiyatli tayinlandi.`,
      });
      setOldAdminId(String(newUid));
      setNewAdminId("");
      setNewAdminName("");
      setNewAdminUsername("");
      await onRefreshState();
    } finally {
      setReplaceBusy(false);
    }
  };

  const handleUnlockDirective = async (scopeKey: string) => {
    if (!isFounder) return;
    setDirectiveBusy(true);
    try {
      await fetch(
        `/api/kino/founder-directives/${encodeURIComponent(scopeKey)}`,
        {
          method: "DELETE",
          headers: authHeaders,
        }
      );
      await onRefreshState();
    } finally {
      setDirectiveBusy(false);
    }
  };

  const handleAddDirective = async (e: FormEvent) => {
    e.preventDefault();
    if (!isFounder || !lockQueryInput.trim()) return;
    setDirectiveBusy(true);
    try {
      const cmd = lockNoteInput.trim()
        ? `${lockQueryInput.trim()} qulfla (${lockNoteInput.trim()})`
        : `${lockQueryInput.trim()} qulfla`;
      await fetch("/api/kino/ai/unified", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          userId: activeActor.telegramUserId,
          userName: activeActor.name,
          message: cmd,
        }),
      });
      setLockQueryInput("");
      setLockNoteInput("");
      await onRefreshState();
    } finally {
      setDirectiveBusy(false);
    }
  };

  const roleSubtitle = isFounder
    ? `${activeActor.name} · Asosiy nazorat`
    : `${activeActor.name} · ${activeActor.role === "owner" ? "Owner" : "Admin"}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI Command Center"
        className="relative z-10 w-full max-w-5xl h-[86vh] max-h-[820px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                AI Command Center
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                {roleSubtitle} · ID: {activeActor.telegramUserId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setTab("commands")}
                className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                  tab === "commands"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Buyruqlar (AI)</span>
              </button>

              {canTransferOrSwap && (
                <>
                  <button
                    type="button"
                    onClick={() => setTab("transfer_owner")}
                    className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                      tab === "transfer_owner"
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    <span>Owner o‘tkazish</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab("replace_admin")}
                    className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                      tab === "replace_admin"
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Admin almashtirish</span>
                  </button>
                </>
              )}

              {isFounder && (
                <button
                  type="button"
                  onClick={() => setTab("directives")}
                  className={`h-8 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                    tab === "directives"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Himoyalangan ({founderDirectives.length})</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Yopish"
              className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tab === "commands" && (
          <div className="flex-1 flex flex-col min-h-0">
            {!aiKillSwitch.enabled && (
              <div className="mx-5 mt-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
                AI tizimi vaqtincha to‘xtatilgan.
                {isFounder ? " Qayta yoqish uchun «AI ni faollashtir» deb yozing." : ""}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.sender === "user"
                        ? "bg-[#1D4ED8] text-white"
                        : m.denied
                          ? "bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-900 dark:text-red-200"
                          : "bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <p>{m.text.replace(/<[^>]+>/g, "")}</p>
                    {m.movies && m.movies.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                        {m.movies.map((mv) => (
                          <button
                            key={mv.id}
                            type="button"
                            onClick={() => {
                              onTestInBot(mv.code);
                              onClose();
                            }}
                            className="w-full text-left px-3 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between hover:border-[#1D4ED8]"
                          >
                            <span className="font-medium">{mv.title}</span>
                            <span className="font-mono text-[#1D4ED8] dark:text-blue-400">
                              {mv.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {m.moderation && m.moderation.status === "pending" && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveMod(m.moderation!.id, "approved")
                          }
                          className="px-3 py-1.5 rounded-md bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Tasdiqlash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveMod(m.moderation!.id, "rejected")
                          }
                          className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 font-medium inline-flex items-center gap-1"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Rad etish</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
              {sozlashActive && canTransferOrSwap && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 px-3 py-2 text-xs text-blue-900 dark:text-blue-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <Wrench className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate font-medium">
                      /sozlash — AI Bot Arxitektori rejimi faol (botni 0 dan tuzish va qayta qurish)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendCommand("/sozlash yakunla")}
                    className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold shrink-0 hover:border-blue-400"
                  >
                    Yakunlash
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendCommand(p)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8] text-left"
                  >
                    {p}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendCommand();
                }}
                className="flex items-center gap-2"
              >
                {canTransferOrSwap && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void sendCommand(sozlashActive ? "/sozlash yakunla" : "/sozlash")
                    }
                    title="Botni 0 dan tuzish (/sozlash AI)"
                    className={`h-11 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                      sozlashActive
                        ? "border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-blue-400"
                        : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8]"
                    }`}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>/sozlash</span>
                  </button>
                )}
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  disabled={busy}
                  autoFocus
                  placeholder={
                    sozlashActive
                      ? "Botni qanday tuzish yoki o‘zgartirishni yozing (sahifalar, menyular, kategoriyalar, tariflar)..."
                      : canTransferOrSwap
                        ? "Istalgan buyruqni yozing (masalan: «Bot ichida Instagram sahifasini yarat» yoki «Kino qo‘shish menyusini sozla»)..."
                        : "Tabiiy tilda buyruq yozing (masalan: «Bot ichida Qoidalar sahifasini yarat» yoki «Oxirgi kinolarni ko‘rsat»)..."
                  }
                  className="h-11 flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !promptInput.trim()}
                  className="h-11 px-5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{busy ? "Bajarilmoqda..." : "Bajarish"}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {tab === "transfer_owner" && canTransferOrSwap && (
          <div className="flex-1 overflow-y-auto p-6">
            <form
              onSubmit={(e) => void handleTransferOwnerSubmit(e)}
              className="max-w-2xl mx-auto space-y-5"
            >
              <div className="space-y-1">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Owner vakolatini boshqa kimsaga o‘tkazish rejimi
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Amaldagi Owner vakolatini boshqa Telegram foydalanuvchisiga atomar o‘tkazadi. Oldingi Owner tanlovga ko‘ra oddiy foydalanuvchiga yoki Adminga tushiriladi.
                </p>
              </div>

              {transferMsg && (
                <div
                  className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                    transferMsg.type === "ok"
                      ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                      : "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200"
                  }`}
                >
                  {transferMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Amaldagi Owner (qaysi hisobdan o‘tkaziladi)
                  </label>
                  <select
                    value={fromOwnerId}
                    onChange={(e) => setFromOwnerId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                  >
                    {owners.length === 0 ? (
                      <option value="">Hozircha tayinlangan Owner yo‘q</option>
                    ) : (
                      owners.map((o) => (
                        <option key={o.id} value={o.telegramUserId}>
                          {o.name} (ID: {o.telegramUserId})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Oldingi Owner taqdiri
                  </label>
                  <select
                    value={demotePreviousTo}
                    onChange={(e) =>
                      setDemotePreviousTo(e.target.value as "user" | "admin")
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
                  >
                    <option value="user">Oddiy foydalanuvchi (lavozimdan olish)</option>
                    <option value="admin" disabled={admins.length >= 5}>
                      Admin darajasiga tushirish ({admins.length}/5)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Yangi Owner Telegram ID
                  </label>
                  <input
                    type="text"
                    value={newOwnerId}
                    onChange={(e) => setNewOwnerId(e.target.value)}
                    placeholder="Masalan: 777888999"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Yangi Owner ismi
                  </label>
                  <input
                    type="text"
                    value={newOwnerName}
                    onChange={(e) => setNewOwnerName(e.target.value)}
                    placeholder="Masalan: Jasurbek"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    @username (ixtiyoriy)
                  </label>
                  <input
                    type="text"
                    value={newOwnerUsername}
                    onChange={(e) => setNewOwnerUsername(e.target.value)}
                    placeholder="@jasur_owner"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={transferBusy}
                  className="h-10 px-5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  <span>
                    {transferBusy
                      ? "O‘tkazilmoqda..."
                      : "Owner vakolatini o‘tkazish"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === "replace_admin" && canTransferOrSwap && (
          <div className="flex-1 overflow-y-auto p-6">
            <form
              onSubmit={(e) => void handleReplaceAdminSubmit(e)}
              className="max-w-2xl mx-auto space-y-5"
            >
              <div className="space-y-1">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Admin almashtirish rejimi ({admins.length} / 5 ta admin)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Amaldagi Adminni bitta tranzaksiyada yangi Admin bilan almashtiradi (5 ta admin limiti to‘lgan bo‘lsa ham ishlaydi).
                </p>
              </div>

              {replaceMsg && (
                <div
                  className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                    replaceMsg.type === "ok"
                      ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                      : "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200"
                  }`}
                >
                  {replaceMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Almashtiriladigan (eski) Admin
                  </label>
                  <select
                    value={oldAdminId}
                    onChange={(e) => setOldAdminId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
                  >
                    {admins.length === 0 ? (
                      <option value="">Almashtirish uchun admin topilmadi</option>
                    ) : (
                      admins.map((a) => (
                        <option key={a.id} value={a.telegramUserId}>
                          {a.name} (ID: {a.telegramUserId}
                          {a.username ? ` · ${a.username}` : ""})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Yangi Admin Telegram ID
                  </label>
                  <input
                    type="text"
                    value={newAdminId}
                    onChange={(e) => setNewAdminId(e.target.value)}
                    placeholder="Masalan: 660099111"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Yangi Admin ismi
                  </label>
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Masalan: Dilshod"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    @username (ixtiyoriy)
                  </label>
                  <input
                    type="text"
                    value={newAdminUsername}
                    onChange={(e) => setNewAdminUsername(e.target.value)}
                    placeholder="@dilshod_adm"
                    className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inheritPerms}
                  onChange={(e) => setInheritPerms(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                />
                <span>Eski adminning ruxsatlarini meros qilib olish</span>
              </label>

              {!inheritPerms && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { key: "can_movies", label: "Kino boshqaruvi" },
                      { key: "can_import", label: "Import" },
                      { key: "can_broadcast", label: "Ommaviy xabar" },
                      { key: "can_ads", label: "Reklama" },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={customPerms[item.key]}
                        onChange={(e) =>
                          setCustomPerms((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 rounded text-[#1D4ED8]"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={replaceBusy || admins.length === 0}
                  className="h-10 px-5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>
                    {replaceBusy ? "Almashtirilmoqda..." : "Adminni almashtirish"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === "directives" && isFounder && (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Himoyalangan direktivalar va qulflar ({founderDirectives.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bu yerda qayd etilgan buyruq va obyektlarni Owner ham, Adminlar ham o‘zgartira, o‘chira yoki bekor qila olmaydi.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleAddDirective(e)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
            >
              <input
                type="text"
                value={lockQueryInput}
                onChange={(e) => setLockQueryInput(e.target.value)}
                placeholder="Kino kodi (101) yoki scope (settings:global)"
                className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono"
              />
              <input
                type="text"
                value={lockNoteInput}
                onChange={(e) => setLockNoteInput(e.target.value)}
                placeholder="Himoya sababi / izoh (ixtiyoriy)"
                className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
              />
              <button
                type="submit"
                disabled={directiveBusy || !lockQueryInput.trim()}
                className="h-10 px-4 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Qulflab qo‘yish</span>
              </button>
            </form>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {founderDirectives.length === 0 ? (
                <p className="p-5 text-xs text-slate-500">
                  Hozircha faol direktiva qulflari yo‘q. Siz bajargan har bir kino, kanal, sozlama va reklama buyrug‘i avtomatik himoyalanadi.
                </p>
              ) : (
                founderDirectives.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-semibold text-[#1D4ED8] dark:text-blue-400">
                        {d.scopeKey}
                      </p>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                        {d.directiveText}
                      </p>
                      <p className="mt-0.5 text-[11px] font-mono text-slate-400">
                        {new Date(d.createdAt).toLocaleString("uz-UZ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={directiveBusy}
                      onClick={() => void handleUnlockDirective(d.scopeKey)}
                      className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 hover:border-red-400 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Qulfdan ochish</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
