import { useEffect, useState } from "react";
import { Ban, Check, Crown, Film, RefreshCw, Search, Users } from "lucide-react";
import type { MovieRequestItem, TelegramUserRecord } from "../types/kino";

interface UsersRequestsPanelProps {
  onCreateMovieFromRequest?: (suggestedTitle: string) => void;
}

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("uz-UZ", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

export function UsersRequestsPanel({
  onCreateMovieFromRequest,
}: UsersRequestsPanelProps) {
  const [users, setUsers] = useState<TelegramUserRecord[]>([]);
  const [vipIds, setVipIds] = useState<number[]>([]);
  const [requests, setRequests] = useState<MovieRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"users" | "requests">("users");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/kino/admin-data");
      const data = await resp.json();
      if (resp.ok) {
        setUsers(Array.isArray(data.telegramUsers) ? data.telegramUsers : []);
        setVipIds(
          Array.isArray(data.vipTelegramUserIds) ? data.vipTelegramUserIds : []
        );
        setRequests(
          Array.isArray(data.movieRequests) ? data.movieRequests : []
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const handleToggleVip = async (userId: number, currentlyVip: boolean) => {
    setBusyId(`vip-${userId}`);
    try {
      const resp = await fetch("/api/telegram/vip-grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramUserId: userId, grant: !currentlyVip }),
      });
      if (resp.ok) {
        setVipIds((prev) =>
          currentlyVip
            ? prev.filter((id) => id !== userId)
            : [...prev, userId]
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBlock = async (userId: number, currentlyBlocked: boolean) => {
    setBusyId(`blk-${userId}`);
    try {
      const resp = await fetch(`/api/kino/users/${userId}/block`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocked: !currentlyBlocked }),
      });
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.telegramUsers)) {
        setUsers(data.telegramUsers);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRequestStatus = async (
    reqId: string,
    currentStatus: MovieRequestItem["status"]
  ) => {
    const nextStatus = currentStatus === "pending" ? "fulfilled" : "pending";
    setBusyId(reqId);
    try {
      const resp = await fetch(`/api/kino/requests/${reqId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await resp.json();
      if (resp.ok && Array.isArray(data.movieRequests)) {
        setRequests(data.movieRequests);
      }
    } finally {
      setBusyId(null);
    }
  };

  const normalized = search.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    if (!normalized) return true;
    return (
      u.firstName.toLowerCase().includes(normalized) ||
      (u.username ?? "").toLowerCase().includes(normalized) ||
      String(u.id).includes(normalized)
    );
  });

  const pendingRequestsCount = requests.filter(
    (r) => r.status === "pending"
  ).length;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setTab("users")}
              className={`min-h-9 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                tab === "users"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <span>Foydalanuvchilar</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {users.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("requests")}
              className={`min-h-9 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                tab === "requests"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <span>Kino buyurtmalar</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                {pendingRequestsCount}
              </span>
            </button>
          </div>

          {tab === "users" && (
            <div className="relative min-w-[210px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism, @username yoki ID..."
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 text-xs"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadAdminData()}
          className="inline-flex h-9 items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Yangilash</span>
        </button>
      </div>

      {tab === "users" ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          {filteredUsers.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="h-7 w-7 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hozircha ro‘yxatga olingan foydalanuvchilar yo‘q
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Foydalanuvchilar Telegramda botga /start yuborgan zahoti ularning profili SQLite bazasiga yoziladi.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Foydalanuvchi</th>
                    <th className="py-3 px-4">Telegram ID</th>
                    <th className="py-3 px-4 text-right">So‘rovlar</th>
                    <th className="py-3 px-4 text-right">Takliflar</th>
                    <th className="py-3 px-4">So‘nggi faollik</th>
                    <th className="py-3 px-5 text-right">Boshqarish</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {filteredUsers.map((u) => {
                    const isVip = vipIds.includes(u.id);
                    const isBlocked = Boolean(u.isBlocked);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-5">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {u.firstName}
                          </p>
                          {u.username && (
                            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {u.username}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {u.id}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {u.requestsCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {u.referralsCount}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500">
                          {formatDate(u.lastActiveAt)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === `vip-${u.id}`}
                              onClick={() => void handleToggleVip(u.id, isVip)}
                              className={`inline-flex h-8 items-center gap-1 px-2.5 rounded-md text-xs font-medium whitespace-nowrap ${
                                isVip
                                  ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                                  : "border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                              }`}
                            >
                              <Crown className="h-3.5 w-3.5" />
                              <span>{isVip ? "Premium" : "Premium berish"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `blk-${u.id}`}
                              onClick={() => void handleToggleBlock(u.id, isBlocked)}
                              className={`inline-flex h-8 items-center gap-1 px-2.5 rounded-md text-xs font-medium whitespace-nowrap ${
                                isBlocked
                                  ? "bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300"
                                  : "border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{isBlocked ? "Bloklangan" : "Bloklash"}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          {requests.length === 0 ? (
            <div className="p-10 text-center">
              <Film className="h-7 w-7 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hali kino buyurtmalari tushmagan
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {req.queryText}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                      {req.userName} · ID: {req.userId} · {formatDate(req.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {onCreateMovieFromRequest && req.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => onCreateMovieFromRequest(req.queryText)}
                        className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium whitespace-nowrap"
                      >
                        Katalogga qo‘shish
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        void handleToggleRequestStatus(req.id, req.status)
                      }
                      className={`inline-flex h-8 items-center gap-1 px-3 rounded-md text-xs font-medium whitespace-nowrap ${
                        req.status === "fulfilled"
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                          : "bg-[#1D4ED8] text-white"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {req.status === "fulfilled" ? "Bajarilgan" : "Bajarildi"}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
