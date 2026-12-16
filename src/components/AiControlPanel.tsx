import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bot,
  Check,
  FileBarChart2,
  History,
  Power,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import type {
  AiActionLogItem,
  AiKillSwitchState,
  AiRolePermissionRule,
  BotErrorItem,
  ConfigSnapshotItem,
  DailyReportRecord,
  ModerationItem,
  MovieItem,
  TeamMember,
  TeamRole,
  UserReportItem,
} from "../types/kino";

interface AiControlPanelProps {
  teamMembers: TeamMember[];
  viewerRole: TeamRole;
  actorToken: string | null;
  activeActor: {
    telegramUserId: number;
    name: string;
    role: TeamRole;
  };
  aiKillSwitch: AiKillSwitchState;
  aiPermissions: AiRolePermissionRule[];
  aiActionLogs: AiActionLogItem[];
  moderationQueue: ModerationItem[];
  configSnapshots: ConfigSnapshotItem[];
  dailyReports: DailyReportRecord[];
  botErrors: BotErrorItem[];
  userReports: UserReportItem[];
  onRefreshState: () => Promise<void>;
  onTestInBot: (code: string) => void;
  onOpenCommandCenter?: () => void;
}

interface ChatItem {
  id: string;
  sender: "user" | "ai";
  text: string;
  movies?: MovieItem[];
  moderation?: ModerationItem;
  denied?: boolean;
}

const SUGGESTED_PROMPTS = [
  "Platforma statistikasini ko‘rsat",
  "Oxirgi yuklangan kinolarni ko‘rsat",
  "Adminlar ro‘yxatini ko‘rsat",
  "Kutilayotgan to‘lovlarni ko‘rsat",
  "Katalog auditini o‘tkaz",
  "Kunlik hisobot tuz",
  "Tizim xatolarini tekshir",
  "«Anime» nomli yangi kategoriya qo‘sh",
];

export function AiControlPanel({
  teamMembers,
  viewerRole,
  actorToken,
  activeActor,
  aiKillSwitch,
  aiPermissions,
  aiActionLogs,
  moderationQueue,
  configSnapshots,
  dailyReports,
  botErrors,
  userReports,
  onRefreshState,
  onTestInBot,
  onOpenCommandCenter,
}: AiControlPanelProps) {
  const [subTab, setSubTab] = useState<
    "console" | "governance" | "reports" | "diagnostics"
  >("console");

  const [actorId, setActorId] = useState<number>(activeActor.telegramUserId);
  useEffect(() => {
    setActorId(activeActor.telegramUserId);
  }, [activeActor.telegramUserId]);
  useEffect(() => {
    const exists =
      teamMembers.some((m) => m.telegramUserId === actorId) ||
      actorId === 999000111 ||
      actorId === activeActor.telegramUserId;
    if (!exists) {
      setActorId(activeActor.telegramUserId);
    }
  }, [activeActor.telegramUserId, actorId, teamMembers]);
  const [promptInput, setPromptInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState<ChatItem[]>([
    {
      id: "ai-init",
      sender: "ai",
      text: "CINEROVA Yagona AI Boshqaruv Markazi tayyor. Oddiy matn yordamida katalog auditi, kategoriya qo‘shish, jamoa boshqaruvi, kunlik hisobot yoki tizim diagnostikasini boshqaring.",
    },
  ]);

  const [auditSummary, setAuditSummary] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const authHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(actorToken ? { "X-Actor-Token": actorToken } : {}),
  };
  const safeActorName = viewerRole === "founder" ? "Tizim" : activeActor.name;

  const sendUnifiedPrompt = async (textOverride?: string) => {
    const q = (textOverride ?? promptInput).trim();
    if (!q || busy) return;
    if (!textOverride) setPromptInput("");
    setStatusNotice(null);

    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: q,
    };
    setChat((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const actorMember = teamMembers.find((m) => m.telegramUserId === actorId);
      const resp = await fetch("/api/kino/ai/unified", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          userId: actorId,
          userName:
            actorId === activeActor.telegramUserId
              ? activeActor.name
              : actorMember?.name || "Foydalanuvchi",
          message: q,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setChat((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: "ai",
            text: data.error || "AI so‘rovida xatolik yuz berdi.",
            denied: true,
          },
        ]);
      } else {
        setChat((prev) => [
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendUnifiedPrompt();
  };

  const handleResolveModeration = async (
    modId: string,
    decision: "approved" | "rejected"
  ) => {
    const resp = await fetch(`/api/kino/moderation/${modId}/resolve`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ decision, actorName: safeActorName }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setStatusNotice(data.executionResult || "Qaror bajarildi.");
      await onRefreshState();
    } else {
      setStatusNotice(data.error || "Xatolik.");
    }
  };

  const handleToggleKillSwitch = async () => {
    const resp = await fetch("/api/kino/ai/kill-switch", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        enabled: !aiKillSwitch.enabled,
        pausedReason: !aiKillSwitch.enabled
          ? undefined
          : "Boshqaruv panelidan vaqtincha to‘xtatildi",
      }),
    });
    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      setStatusNotice(data.error || "Bu amal uchun ruxsat yetarli emas.");
    }
    await onRefreshState();
  };

  const handleToggleAiPerm = async (
    role: AiRolePermissionRule["role"],
    field: keyof Omit<AiRolePermissionRule, "role">,
    value: boolean
  ) => {
    await fetch(`/api/kino/ai/permissions/${role}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ [field]: value }),
    });
    await onRefreshState();
  };

  const handleRunCatalogAudit = async () => {
    const resp = await fetch("/api/kino/ai/catalog-audit", {
      method: "POST",
      headers: authHeaders,
    });
    const data = await resp.json();
    if (resp.ok && data.report?.summaryText) {
      setAuditSummary(data.report.summaryText);
    }
  };

  const handleCreateSnapshot = async () => {
    await fetch("/api/kino/config-snapshots", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ reason: "Paneldan qo‘lda saqlangan tiklash nuqtasi" }),
    });
    setStatusNotice("Yangi tiklash nuqtasi (snapshot) saqlandi.");
    await onRefreshState();
  };

  const handleRollbackSnapshot = async (id: string) => {
    const resp = await fetch(`/api/kino/config-snapshots/${id}/rollback`, {
      method: "POST",
      headers: authHeaders,
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok) {
      setStatusNotice(`Sozlamalar ${id} nuqtaga qaytarildi.`);
      await onRefreshState();
    } else {
      setStatusNotice(data.error || "Orqaga qaytarish rad etildi.");
    }
  };

  const handleGenerateDailyReport = async (sendToTelegram: boolean) => {
    const resp = await fetch("/api/kino/daily-reports/generate", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ sendToFounder: sendToTelegram }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setStatusNotice(
        sendToTelegram
          ? data.sent
            ? viewerRole === "founder"
              ? "Kunlik hisobot tuzildi va Founder Telegramiga yuborildi."
              : "Kunlik hisobot tuzildi va Telegramga yuborildi."
            : "Kunlik hisobot tuzildi."
          : "Kunlik hisobot yaratildi."
      );
      await onRefreshState();
    }
  };

  const handleDiagnoseError = async (id: string) => {
    await fetch(`/api/kino/bot-errors/${id}/diagnose`, {
      method: "POST",
      headers: authHeaders,
    });
    await onRefreshState();
  };

  const handleResolveError = async (id: string) => {
    await fetch(`/api/kino/bot-errors/${id}/resolve`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ resolvedBy: safeActorName }),
    });
    await onRefreshState();
  };

  const handleResolveReport = async (
    id: string,
    status: "resolved" | "dismissed"
  ) => {
    await fetch(`/api/kino/reports/${id}/resolve`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ status, resolvedBy: safeActorName }),
    });
    await onRefreshState();
  };

  const pendingModCount = moderationQueue.filter((m) => m.status === "pending").length;
  const openErrorsCount = botErrors.filter((e) => e.status !== "resolved").length;
  const openReportsCount = userReports.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 w-fit">
          {(
            [
              { id: "console", label: "Yagona AI Markazi", count: pendingModCount },
              { id: "governance", label: "Vakolat va Snapshotlar" },
              { id: "reports", label: "Kunlik Hisobotlar", count: dailyReports.length },
              {
                id: "diagnostics",
                label: "Xatolar va Shikoyatlar",
                count: openErrorsCount + openReportsCount,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-9 px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                subTab === t.id
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <span>{t.label}</span>
              {"count" in t && typeof t.count === "number" && t.count > 0 && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-blue-400">
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenCommandCenter && (
            <button
              type="button"
              onClick={onOpenCommandCenter}
              className="inline-flex h-10 items-center gap-1.5 px-3.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white"
            >
              <Bot className="h-4 w-4" />
              <span>AI Command Center</span>
            </button>
          )}
          {viewerRole === "founder" && (
            <button
              type="button"
              onClick={() => void handleToggleKillSwitch()}
              className={`inline-flex h-10 items-center gap-2 px-3.5 rounded-lg text-xs font-semibold shrink-0 ${
                aiKillSwitch.enabled
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60"
                  : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60"
              }`}
            >
              <Power className="h-4 w-4" />
              <span>
                {aiKillSwitch.enabled ? "AI tizimi faol" : "AI to‘xtatilgan (Yoqish)"}
              </span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-2.5 text-xs font-medium text-blue-900 dark:text-blue-200 flex items-center justify-between gap-2">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {subTab === "console" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col overflow-hidden min-h-[480px]">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" />
                <h2 className="font-display text-sm font-semibold">
                  AI Boshqaruv va Katalog Konsoli
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-[11px] text-slate-500">Foydalanuvchi:</label>
                <select
                  value={actorId}
                  onChange={(e) => setActorId(Number(e.target.value))}
                  className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs"
                >
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.telegramUserId}>
                      {m.name} ({m.role.toUpperCase()})
                    </option>
                  ))}
                  <option value={999000111}>Oddiy foydalanuvchi (Test)</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleRunCatalogAudit()}
                  className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:border-[#1D4ED8] inline-flex items-center gap-1"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Katalog auditi</span>
                </button>
              </div>
            </div>

            {auditSummary && (
              <div className="mx-4 mt-3 p-3 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 text-xs whitespace-pre-wrap relative">
                <button
                  type="button"
                  onClick={() => setAuditSummary(null)}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                {auditSummary}
              </div>
            )}

            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px]">
              {chat.map((c) => (
                <div
                  key={c.id}
                  className={`flex ${c.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      c.sender === "user"
                        ? "bg-[#1D4ED8] text-white"
                        : c.denied
                          ? "bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-900 dark:text-red-200"
                          : "bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <p>{c.text.replace(/<[^>]+>/g, "")}</p>
                    {c.movies && c.movies.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                        {c.movies.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onTestInBot(m.code)}
                            className="w-full text-left px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between hover:border-[#1D4ED8]"
                          >
                            <span>{m.title}</span>
                            <span className="font-mono text-[#1D4ED8] dark:text-blue-400">
                              {m.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {c.moderation && c.moderation.status === "pending" && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveModeration(c.moderation!.id, "approved")
                          }
                          className="px-3 py-1.5 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Tasdiqlash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveModeration(c.moderation!.id, "rejected")
                          }
                          className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 font-medium inline-flex items-center gap-1"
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

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendUnifiedPrompt(p)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8]"
                  >
                    {p}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  disabled={busy}
                  placeholder="Masalan: «642819201 ID ni admin qilib tayinla» yoki kino nomi..."
                  className="h-10 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !promptInput.trim()}
                  className="h-10 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Yuborish</span>
                </button>
              </form>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold">
                  Tasdiqlash navbati ({pendingModCount})
                </h3>
                <ShieldAlert className="h-4 w-4 text-amber-500" />
              </div>
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {moderationQueue.length === 0 ? (
                  <p className="text-xs text-slate-500">Kutilayotgan tasdiqlar yo‘q.</p>
                ) : (
                  moderationQueue.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            item.status === "pending"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              : item.status === "approved"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        So‘rovchi: {item.requestedByName} · Modul: {item.targetModule}
                      </p>
                      {item.status === "pending" && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              void handleResolveModeration(item.id, "approved")
                            }
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-medium"
                          >
                            Tasdiqlash
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleResolveModeration(item.id, "rejected")
                            }
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px]"
                          >
                            Rad etish
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-2.5">
              <h3 className="font-display text-sm font-semibold">
                AI amallari auditi ({aiActionLogs.length})
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                {aiActionLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {log.actorName} ({log.actorRole})
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {log.resultStatus}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {log.prompt}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === "governance" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold">
              Rollar bo‘yicha AI ruxsatlari matrisasi
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3">Rol</th>
                    <th className="py-2 px-2">Qidiruv</th>
                    <th className="py-2 px-2">Katalog</th>
                    <th className="py-2 px-2">Jamoa</th>
                    <th className="py-2 px-2">Sozlama</th>
                    <th className="py-2 px-2">Diagnostika</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {aiPermissions.map((rule) => {
                    const lockedFounder = rule.role === "founder";
                    return (
                      <tr key={rule.role}>
                        <td className="py-2.5 pr-3 font-semibold uppercase">
                          {rule.role}
                        </td>
                        {(
                          [
                            "allowSearch",
                            "allowMovieWrite",
                            "allowTeamManage",
                            "allowSettings",
                            "allowDiagnostics",
                          ] as const
                        ).map((field) => (
                          <td key={field} className="py-2.5 px-2">
                            <input
                              type="checkbox"
                              disabled={lockedFounder}
                              checked={rule[field]}
                              onChange={(e) =>
                                void handleToggleAiPerm(
                                  rule.role,
                                  field,
                                  e.target.checked
                                )
                              }
                              className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#1D4ED8]" />
                <h3 className="font-display text-sm font-semibold">
                  Sozlama tiklash nuqtalari (Snapshot & Rollback)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void handleCreateSnapshot()}
                className="h-8 px-3 rounded-md bg-[#1D4ED8] text-white text-xs font-medium"
              >
                + Snapshot saqlash
              </button>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {configSnapshots.length === 0 ? (
                <p className="text-xs text-slate-500">Hali snapshot saqlanmagan.</p>
              ) : (
                configSnapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {snap.reason}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {snap.id} · {snap.actorName} ·{" "}
                        {new Date(snap.createdAt).toLocaleString("uz-UZ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRollbackSnapshot(snap.id)}
                      className="inline-flex h-8 items-center gap-1 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#1D4ED8] shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Qaytarish</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === "reports" && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileBarChart2 className="h-4 w-4 text-[#1D4ED8]" />
              <h3 className="font-display text-sm font-semibold">
                Kunlik Boshqaruv Hisobotlari
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleGenerateDailyReport(false)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                Hisobot yaratish
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateDailyReport(true)}
                className="h-9 px-3.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                {viewerRole === "founder"
                  ? "Yaratish va Founderga yuborish"
                  : "Yaratish va Telegramga yuborish"}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {dailyReports.length === 0 ? (
              <p className="text-xs text-slate-500">
                Hali kunlik hisobotlar shakllantirilmagan. Yuqoridagi tugma orqali yarating.
              </p>
            ) : (
              dailyReports.map((rep) => (
                <div
                  key={rep.reportDate}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#1D4ED8] dark:text-blue-400">
                      {rep.reportDate}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {rep.sentToFounder
                        ? viewerRole === "founder"
                          ? "✅ Founderga yuborilgan"
                          : "✅ Telegramga yuborilgan"
                        : "📄 Bazada saqlangan"}
                    </span>
                  </div>
                  <pre className="text-xs whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300 leading-relaxed">
                    {rep.summaryText}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === "diagnostics" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-red-500" />
              <h3 className="font-display text-sm font-semibold">
                Tizim xatolari va AI diagnostikasi ({botErrors.length})
              </h3>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {botErrors.length === 0 ? (
                <p className="text-xs text-slate-500">Hozircha tizim xatolari qayd etilmagan.</p>
              ) : (
                botErrors.map((err) => (
                  <div
                    key={err.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-red-600 dark:text-red-400">
                        [{err.severity.toUpperCase()}] {err.module} · {err.errorCode}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {err.status}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{err.message}</p>
                    {err.aiDiagnosis && (
                      <div className="rounded bg-slate-50 dark:bg-slate-900 p-2.5 text-[11px] space-y-1">
                        <p className="font-semibold">AI tahlili: {err.aiDiagnosis}</p>
                        {err.suggestedFix && (
                          <p className="text-slate-500 whitespace-pre-wrap">
                            {err.suggestedFix}
                          </p>
                        )}
                      </div>
                    )}
                    {err.status !== "resolved" && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDiagnoseError(err.id)}
                          className="px-2.5 py-1 rounded bg-[#1D4ED8] text-white text-[11px] font-medium"
                        >
                          AI tahlil qilish
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResolveError(err.id)}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px]"
                        >
                          Hal qilindi
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h3 className="font-display text-sm font-semibold">
                Foydalanuvchi kino shikoyatlari ({userReports.length})
              </h3>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {userReports.length === 0 ? (
                <p className="text-xs text-slate-500">Hozircha shikoyatlar kelib tushmagan.</p>
              ) : (
                userReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {rep.userName} · {rep.movieCode || rep.episodeCode || "—"}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {rep.status}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{rep.reason}</p>
                    {rep.status === "open" && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveReport(rep.id, "resolved")
                          }
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-medium"
                        >
                          Tuzatildi
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleResolveReport(rep.id, "dismissed")
                          }
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] inline-flex items-center gap-1"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Yopish</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
