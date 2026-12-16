import { useState } from "react";
import type {
  ActivityLogEntry,
  AdUnit,
  BotBlueprint,
  BroadcastCampaign,
  MovieItem,
  PaymentRecord,
  PlatformStats,
  SponsorChannel,
  VipPlan,
} from "../types/kino";

interface OverviewPanelProps {
  movies: MovieItem[];
  channels: SponsorChannel[];
  vipPlans: VipPlan[];
  campaigns: BroadcastCampaign[];
  payments: PaymentRecord[];
  ads: AdUnit[];
  botBlueprints: BotBlueprint[];
  activityLogs: ActivityLogEntry[];
  platformStats: PlatformStats;
  totalLookupsToday: number;
  onTestMovieInBot: (code: string) => void;
  onNavigateCatalog: () => void;
  onNavigateChannels: () => void;
}

export function formatUzs(amount: number): string {
  return `${amount.toLocaleString("ru-RU")} so‘m`;
}

function formatLogTime(ts: number): string {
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

export function OverviewPanel({
  movies,
  channels,
  vipPlans,
  payments,
  ads,
  botBlueprints,
  activityLogs,
  platformStats,
  totalLookupsToday,
  onTestMovieInBot,
  onNavigateCatalog,
  onNavigateChannels,
}: OverviewPanelProps) {
  const [logFilter, setLogFilter] = useState<string>("all");

  const activeChannels = channels.filter((c) => c.isActive);
  const monthlySponsorRevenue = activeChannels.reduce(
    (sum, c) => sum + c.monthlyPriceUzs,
    0
  );
  const approvedPaymentsSum = payments
    .filter((p) => p.status === "approved")
    .reduce((sum, p) => sum + p.amountUzs, 0);
  const planProjectedRevenue = vipPlans.reduce(
    (sum, p) => sum + p.priceUzs * p.activeSubscribers,
    0
  );
  const totalAdImpressions =
    platformStats.totalAdImpressions || ads.reduce((sum, a) => sum + a.impressions, 0);
  const totalAdClicks =
    platformStats.totalAdClicks || ads.reduce((sum, a) => sum + a.clicks, 0);
  const totalViews =
    platformStats.totalMovieViews || movies.reduce((sum, m) => sum + m.views, 0);
  const topWatched = [...movies].sort((a, b) => b.views - a.views).slice(0, 5);
  const topSearched = [...movies]
    .sort((a, b) => (b.searchesCount ?? 0) - (a.searchesCount ?? 0))
    .slice(0, 5);

  const kinolarCount = movies.filter((m) => m.categoryId === "kino").length;
  const seriallarCount = movies.filter((m) => m.categoryId === "serial").length;
  const multfilmlarCount = movies.filter(
    (m) => m.categoryId === "multfilm"
  ).length;
  const filteredLogs =
    logFilter === "all"
      ? activityLogs
      : activityLogs.filter((l) => l.actionType === logFilter);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Foydalanuvchilar va Premium
          </p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {platformStats.totalUsers.toLocaleString("ru-RU")}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Bugun +{platformStats.joinedToday} · Hafta +{platformStats.joinedWeek} · Oy +
            {platformStats.joinedMonth}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Faol {platformStats.activeUsers} · Premium {platformStats.premiumUsers}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Katalog va jami tomoshalar
          </p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalViews.toLocaleString("ru-RU")} ko‘rish
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Kino {kinolarCount} · Serial {seriallarCount} ({platformStats.totalEpisodes} qism)
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Multfilm {multfilmlarCount} · Boshqa {platformStats.totalOther}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daromad va to‘lovlar ({platformStats.totalPaymentsCount} ta)
          </p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatUzs(approvedPaymentsSum + monthlySponsorRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Tarif hajmi {formatUzs(planProjectedRevenue)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Kutilmoqda {platformStats.pendingPaymentsCount} · Bugun +{totalLookupsToday} qidiruv
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Shaxsiy botlar va reklama
          </p>
          <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {platformStats.activePersonalBotsCount} / {botBlueprints.length} faol
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Muddati tugagan: {platformStats.expiredPersonalBotsCount} · {activeChannels.length} kanal
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Reklama: {totalAdImpressions.toLocaleString("ru-RU")} ko‘rish ·{" "}
            {totalAdClicks.toLocaleString("ru-RU")} bosish
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Eng ko‘p tomosha qilingan kinolar
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Kod ustiga bosib, o‘ng tomondagi simulyatorda sinab ko‘ring.
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateCatalog}
              className="min-h-9 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Katalogga o‘tish
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Kod</th>
                  <th className="py-2.5 px-4">Nomi</th>
                  <th className="py-2.5 px-4 text-right">Ko‘rish</th>
                  <th className="py-2.5 px-5 text-right">Sinov</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {topWatched.map((movie) => (
                  <tr
                    key={movie.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-5 font-mono text-xs font-semibold tabular-nums text-[#1D4ED8] dark:text-blue-400">
                      {movie.code}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
                        {movie.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {movie.categoryId} · {movie.accessTier === "vip" ? "Premium" : "Bepul"}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {movie.views.toLocaleString("ru-RU")}
                    </td>
                    <td className="py-2.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onTestMovieInBot(movie.code)}
                        className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap"
                      >
                        Sinash
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Eng ko‘p qidirilgan kinolar
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Foydalanuvchilar tomonidan kod yoki nom orqali eng faol qidirilgan filmlar.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Kod</th>
                  <th className="py-2.5 px-4">Film</th>
                  <th className="py-2.5 px-5 text-right">Qidiruvlar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {topSearched.map((movie) => (
                  <tr
                    key={movie.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-5 font-mono text-xs font-semibold tabular-nums text-[#1D4ED8] dark:text-blue-400">
                      {movie.code}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {movie.title}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {(movie.searchesCount ?? 0).toLocaleString("ru-RU")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Majburiy obuna kanallari
            </h2>
            <button
              type="button"
              onClick={onNavigateChannels}
              className="min-h-8 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Boshqarish
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Kanal</th>
                  <th className="py-2.5 px-4">Holat</th>
                  <th className="py-2.5 px-5 text-right">Obunachi oqimi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {channels.map((ch) => (
                  <tr key={ch.id}>
                    <td className="py-2.5 px-5">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {ch.name}
                      </p>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {ch.username}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      <span
                        className={
                          ch.isActive
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-500 dark:text-slate-400"
                        }
                      >
                        {ch.isActive ? "Faol" : "To‘xtatilgan"}
                      </span>
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {ch.subscribersGained.toLocaleString("ru-RU")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Faoliyat jurnali ({filteredLogs.length})
            </h2>
            <select
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              aria-label="Jurnal turini filtrlash"
              className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs text-slate-700 dark:text-slate-200"
            >
              <option value="all">Barcha amallar</option>
              <option value="catalog">Katalog</option>
              <option value="payment">To‘lov / Premium</option>
              <option value="ad">Reklama</option>
              <option value="broadcast">Ommaviy xabar</option>
              <option value="team">Jamoa</option>
              <option value="bot">Shaxsiy botlar</option>
            </select>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70 max-h-[280px] overflow-y-auto">
            {filteredLogs.slice(0, 25).map((log) => (
              <div key={log.id} className="px-5 py-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {log.actorName} · {log.actionType}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatLogTime(log.timestamp)}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {log.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
