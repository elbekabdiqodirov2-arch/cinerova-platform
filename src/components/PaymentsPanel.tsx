import { useState, type FormEvent } from "react";
import { Check, Crown } from "lucide-react";
import type {
  PaymentRecord,
  PaymentStatus,
  PremiumSubscriptionRecord,
  VipPlan,
} from "../types/kino";
import { formatUzs } from "./OverviewPanel";

interface PaymentsPanelProps {
  plans: VipPlan[];
  payments: PaymentRecord[];
  premiumSubscribers: PremiumSubscriptionRecord[];
  onUpdatePlanPrice: (id: string, newPrice: number) => void;
  onUpdatePaymentStatus: (paymentId: string, status: PaymentStatus) => Promise<void>;
  onGrantFreePremium: (
    userId: number,
    planId: string,
    grant: boolean,
    extend?: boolean
  ) => Promise<void>;
}

const STATUS_LABELS: Record<PaymentStatus, { label: string; colorClass: string }> = {
  pending: {
    label: "Kutilmoqda",
    colorClass: "text-amber-700 dark:text-amber-400",
  },
  approved: {
    label: "Tasdiqlandi",
    colorClass: "text-emerald-700 dark:text-emerald-400",
  },
  rejected: {
    label: "Rad etildi",
    colorClass: "text-red-600 dark:text-red-400",
  },
  expired: {
    label: "Muddati tugadi",
    colorClass: "text-slate-500 dark:text-slate-400",
  },
};

export function PaymentsPanel({
  plans,
  payments,
  premiumSubscribers,
  onUpdatePlanPrice,
  onUpdatePaymentStatus,
  onGrantFreePremium,
}: PaymentsPanelProps) {
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PaymentStatus>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [grantUserId, setGrantUserId] = useState("");
  const [grantPlanId, setGrantPlanId] = useState(plans[0]?.id ?? "vip-30");
  const [extendMode, setExtendMode] = useState(false);
  const [grantNotice, setGrantNotice] = useState<string | null>(null);

  const filteredPayments = payments.filter(
    (p) => statusFilter === "all" || p.status === statusFilter
  );

  const handleGrantSubmit = async (e: FormEvent, grant: boolean) => {
    e.preventDefault();
    const uid = Number(grantUserId.trim());
    if (!Number.isInteger(uid) || uid <= 0) {
      setGrantNotice("To‘g‘ri Telegram ID raqamini kiriting.");
      return;
    }
    setBusyId("grant");
    try {
      await onGrantFreePremium(uid, grantPlanId, grant, extendMode);
      setGrantUserId("");
      setGrantNotice(
        grant
          ? extendMode
            ? `${uid} raqamli foydalanuvchining Premium muddati uzaytirildi.`
            : `${uid} raqamli foydalanuvchiga bepul Premium berildi.`
          : `${uid} foydalanuvchidan Premium bekor qilindi.`
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((plan) => {
          const isEditing = editingPlanId === plan.id;
          return (
            <div
              key={plan.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    {plan.name}
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {plan.durationLabel}
                  </span>
                </div>

                {isEditing ? (
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="number"
                      value={priceDraft}
                      onChange={(e) => setPriceDraft(e.target.value)}
                      className="h-9 flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = Number(priceDraft);
                        if (Number.isFinite(val) && val > 0) {
                          onUpdatePlanPrice(plan.id, val);
                        }
                        setEditingPlanId(null);
                      }}
                      className="h-9 px-3 rounded-lg bg-[#1D4ED8] text-xs font-medium text-white whitespace-nowrap"
                    >
                      Saqlash
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <p className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatUzs(plan.priceUzs)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlanId(plan.id);
                        setPriceDraft(String(plan.priceUzs));
                      }}
                      className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Tahrirlash
                    </button>
                  </div>
                )}

                <ul className="mt-4 space-y-1.5 border-t border-slate-100 dark:border-slate-800/80 pt-3">
                  {plan.perks.map((perk, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  {plan.activeSubscribers} ta faol
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                  {formatUzs(plan.priceUzs * plan.activeSubscribers)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={(e) => void handleGrantSubmit(e, true)}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
      >
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Owner tomonidan bepul Premium berish va uzaytirish
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Foydalanuvchi Telegram ID raqamini va tarif muddatini tanlab Premium ochishingiz, muddatini uzaytirishingiz yoki bekor qilishingiz mumkin.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
          <input
            type="text"
            value={grantUserId}
            onChange={(e) => setGrantUserId(e.target.value)}
            placeholder="Telegram ID (masalan: 642819201)"
            className="h-10 sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-mono text-slate-900 dark:text-slate-100"
          />
          <select
            value={grantPlanId}
            onChange={(e) => setGrantPlanId(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.durationLabel})
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busyId === "grant" || !grantUserId.trim()}
              className="flex-1 inline-flex h-10 items-center justify-center gap-1.5 px-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>{extendMode ? "Uzaytirish" : "Berish"}</span>
            </button>
            <button
              type="button"
              disabled={busyId === "grant" || !grantUserId.trim()}
              onClick={(e) => void handleGrantSubmit(e, false)}
              className="inline-flex h-10 items-center justify-center px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              Bekor
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={extendMode}
            onChange={(e) => setExtendMode(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
          />
          <span>Joriy faol muddat ustiga qo‘shib uzaytirish</span>
        </label>

        {grantNotice && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {grantNotice}
          </p>
        )}
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Premium obunachilar holati va tarixi ({premiumSubscribers.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Barcha faol va muddati tugagan Premium obunalar jadvali.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">Foydalanuvchi</th>
                <th className="py-2.5 px-4">Tarif</th>
                <th className="py-2.5 px-4">Berilgan</th>
                <th className="py-2.5 px-4">Tugash sanasi</th>
                <th className="py-2.5 px-4">Kim berdi</th>
                <th className="py-2.5 px-5 text-right">Holat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {premiumSubscribers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-5 px-5 text-center text-slate-500">
                    Hozircha Premium obunalar qayd etilmagan.
                  </td>
                </tr>
              ) : (
                premiumSubscribers.map((sub) => (
                  <tr key={sub.userId}>
                    <td className="py-2.5 px-5">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {sub.userName}
                      </span>
                      <span className="ml-1.5 font-mono text-slate-500">
                        ({sub.userId})
                      </span>
                    </td>
                    <td className="py-2.5 px-4">{sub.planName}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">
                      {new Date(sub.startedAt).toLocaleDateString("uz-UZ")}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {new Date(sub.expiresAt).toLocaleDateString("uz-UZ")}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                      {sub.grantedBy}
                    </td>
                    <td className="py-2.5 px-5 text-right font-semibold">
                      <span
                        className={
                          sub.status === "active"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-500"
                        }
                      >
                        {sub.status === "active" ? "Faol" : "Muddati tugagan"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              To‘lovlar tarixi va holatlari
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tasdiqlangan to‘lovlar foydalanuvchiga tanlangan muddatga avtomatik Premium beradi.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 overflow-x-auto">
            {(
              [
                { id: "all", label: "Barchasi" },
                { id: "pending", label: "Kutilmoqda" },
                { id: "approved", label: "Tasdiqlandi" },
                { id: "rejected", label: "Rad etildi" },
                { id: "expired", label: "Muddati tugadi" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-8 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  statusFilter === tab.id
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Foydalanuvchi</th>
                <th className="py-3 px-4">Tarif / Usul</th>
                <th className="py-3 px-4">Tranzaksiya / Chek</th>
                <th className="py-3 px-4 text-right">Summa</th>
                <th className="py-3 px-4">Holat</th>
                <th className="py-3 px-5 text-right">Boshqarish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {filteredPayments.map((pay) => {
                const st = STATUS_LABELS[pay.status];
                return (
                  <tr key={pay.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {pay.userName}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        ID: {pay.userId}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {pay.planName}
                      </p>
                      <p className="text-slate-500">{pay.paymentMethod || "Karta"}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {pay.transactionId && (
                        <p className="font-mono text-[11px] text-slate-500">
                          {pay.transactionId}
                        </p>
                      )}
                      <p>{pay.receiptNote}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {formatUzs(pay.amountUzs)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold ${st.colorClass}`}>
                      {st.label}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {pay.status !== "approved" && (
                          <button
                            type="button"
                            disabled={busyId === pay.id}
                            onClick={async () => {
                              setBusyId(pay.id);
                              try {
                                await onUpdatePaymentStatus(pay.id, "approved");
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-xs font-medium text-white whitespace-nowrap"
                          >
                            Tasdiqlash
                          </button>
                        )}
                        {pay.status === "pending" && (
                          <button
                            type="button"
                            disabled={busyId === pay.id}
                            onClick={async () => {
                              setBusyId(pay.id);
                              try {
                                await onUpdatePaymentStatus(pay.id, "rejected");
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                          >
                            Rad etish
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
