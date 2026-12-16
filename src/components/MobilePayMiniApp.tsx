import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import type { UzbekBankMethod, VipPlan } from "../types/kino";
import { getDailyWebPalette } from "../utils/dailyTheme";

interface PayInfoResponse {
  ok: boolean;
  botName: string;
  botUsername: string;
  supportHandle: string;
  freeDailySearchLimit: number;
  premiumDailySearchLimit: number;
  freeFavoritesLimit: number;
  premiumFavoritesLimit: number;
  bankMethods: UzbekBankMethod[];
  plans: VipPlan[];
  user: {
    id: number;
    firstName: string;
    username?: string;
    tier: "free" | "premium" | "vip";
    expiresAt: number | null;
  } | null;
}

interface PaySubmitResponse {
  ok: boolean;
  error?: string;
  payment?: {
    id: string;
    transactionId?: string;
    planName: string;
    amountUzs: number;
    status: string;
  };
}

interface CustomerPayMethod {
  id: "uzcard" | "humo" | "click" | "payme" | "uzum" | "visa";
  label: string;
  subtitle: string;
  targetCardType: "national" | "visa";
}

const CUSTOMER_PAY_METHODS: CustomerPayMethod[] = [
  { id: "uzcard", label: "Uzcard", subtitle: "Milliy karta", targetCardType: "national" },
  { id: "humo", label: "Humo", subtitle: "Milliy karta", targetCardType: "national" },
  { id: "click", label: "Click", subtitle: "Tezkor ötkazma", targetCardType: "national" },
  { id: "payme", label: "Payme", subtitle: "Ilova orqali", targetCardType: "national" },
  { id: "uzum", label: "Uzum Bank", subtitle: "0% komissiya", targetCardType: "national" },
  { id: "visa", label: "Visa / Master", subtitle: "Xalqaro karta", targetCardType: "visa" },
];

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        close: () => void;
        colorScheme?: "light" | "dark";
        initDataUnsafe?: {
          user?: {
            id?: number;
            first_name?: string;
            username?: string;
          };
        };
      };
    };
  }
}

function formatMoney(uzs: number): string {
  return `${uzs.toLocaleString("ru-RU")} söm`;
}

function formatCountdownSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (d > 0) return `${d}k ${pad(h)}:${pad(m)}:${pad(sec)}`;
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

async function compressReceiptFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni öqişda xatolik."));
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && rawUrl.length < 1_400_000) {
          resolve(rawUrl);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function MobilePayMiniApp() {
  const palette = useMemo(() => getDailyWebPalette(), []);
  const baseBtnStyle = {
    backgroundColor: palette.baseBg,
    borderColor: palette.baseBorder,
    color: palette.baseText,
  };
  const selectedBtnStyle = {
    backgroundColor: palette.selectedBg,
    borderColor: palette.selectedBorder,
    color: palette.selectedText,
  };
  const tg = typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;
  const searchParams = useMemo(
    () => new URLSearchParams(typeof window !== "undefined" ? window.location.search : ""),
    []
  );
  const tgUser = tg?.initDataUnsafe?.user;
  const resolvedUserId = Number(tgUser?.id || searchParams.get("userId") || 0);
  const initialPlanParam = searchParams.get("planId") || "";

  const [info, setInfo] = useState<PayInfoResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [step, setStep] = useState<"plans" | "checkout">(
    initialPlanParam ? "checkout" : "plans"
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlanParam);
  const [customerMethodId, setCustomerMethodId] =
    useState<CustomerPayMethod["id"]>("uzcard");
  const [copiedCard, setCopiedCard] = useState(false);

  const [senderLast4, setSenderLast4] = useState("");
  const [receiptNote, setReceiptNote] = useState("");
  const [receiptPreview, setReceiptPreview] = useState<string>("");
  const [receiptFileName, setReceiptFileName] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] =
    useState<PaySubmitResponse["payment"] | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    tg?.ready?.();
    tg?.expand?.();
  }, [tg]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadCheckout = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const qs = resolvedUserId > 0 ? `?userId=${resolvedUserId}` : "";
      const resp = await fetch(`/api/pay/info${qs}`);
      const data = (await resp.json()) as PayInfoResponse & { error?: string };
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "Tölov malumotlarini yuklab bölmadi.");
      }
      setInfo(data);
      const firstMatch =
        data.plans.find((p) => p.id === initialPlanParam) ||
        data.plans.find((p) => p.tier === "vip") ||
        data.plans[0];
      if (firstMatch) {
        setSelectedPlanId(firstMatch.id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Aloqa xatosi.");
    } finally {
      setLoading(false);
    }
  }, [initialPlanParam, resolvedUserId]);

  useEffect(() => {
    void loadCheckout();
  }, [loadCheckout]);

  const vipPlans = useMemo(
    () => (info?.plans || []).filter((p) => p.tier === "vip"),
    [info]
  );
  const premPlans = useMemo(
    () => (info?.plans || []).filter((p) => p.tier !== "vip"),
    [info]
  );

  const [activePremPlanId, setActivePremPlanId] = useState<string>("");
  const [activeVipPlanId, setActiveVipPlanId] = useState<string>("");

  useEffect(() => {
    if (premPlans.length > 0 && !premPlans.some((p) => p.id === activePremPlanId)) {
      setActivePremPlanId(premPlans[0].id);
    }
    if (vipPlans.length > 0 && !vipPlans.some((p) => p.id === activeVipPlanId)) {
      setActiveVipPlanId(vipPlans[0].id);
    }
  }, [premPlans, vipPlans, activePremPlanId, activeVipPlanId]);

  const activePremPlan =
    premPlans.find((p) => p.id === activePremPlanId) ?? premPlans[0] ?? null;
  const activeVipPlan =
    vipPlans.find((p) => p.id === activeVipPlanId) ?? vipPlans[0] ?? null;

  const selectedPlan = useMemo(() => {
    return (
      info?.plans.find((p) => p.id === selectedPlanId) ??
      activeVipPlan ??
      activePremPlan ??
      info?.plans[0] ??
      null
    );
  }, [info, selectedPlanId, activeVipPlan, activePremPlan]);

  const activeMerchantCards = useMemo(() => {
    return (info?.bankMethods || []).filter((b) => b.isActive);
  }, [info]);

  const selectedCustomerMethod =
    CUSTOMER_PAY_METHODS.find((m) => m.id === customerMethodId) ?? CUSTOMER_PAY_METHODS[0];

  const activeReceivingCard = useMemo(() => {
    if (activeMerchantCards.length === 0) return null;
    const preferred = activeMerchantCards.find(
      (c) => c.id === selectedCustomerMethod.targetCardType
    );
    return preferred ?? activeMerchantCards[0];
  }, [activeMerchantCards, selectedCustomerMethod.targetCardType]);

  const handleOpenPlanCheckout = (plan: VipPlan | null) => {
    if (!plan) return;
    setSelectedPlanId(plan.id);
    setStep("checkout");
  };

  const handleCopyCard = async () => {
    if (!activeReceivingCard?.cardNumber) return;
    const cleanNum = activeReceivingCard.cardNumber.replace(/\s+/g, "");
    try {
      await navigator.clipboard.writeText(cleanNum);
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 2000);
    } catch {
      setCopiedCard(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    if (!file.type.startsWith("image/")) {
      setSubmitError("Faqat rasm (PNG, JPG, WebP) faylini yuklang.");
      return;
    }
    try {
      const dataUrl = await compressReceiptFile(file);
      setReceiptPreview(dataUrl);
      setReceiptFileName(file.name);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Rasmni yuklab bölmadi.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    if (!receiptPreview && !receiptNote.trim()) {
      setSubmitError("Tölov çekining skrenşotini yuklang yoki çek raqamini kiriting.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const fallbackUserName = tgUser?.username
        ? `${tgUser.first_name || "Mijoz"} (@${tgUser.username})`
        : tgUser?.first_name ||
          (info?.user
            ? info.user.username
              ? `${info.user.firstName} (${info.user.username})`
              : info.user.firstName
            : `Mijoz ${resolvedUserId || ""}`.trim());

      const resp = await fetch("/api/pay/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: resolvedUserId || info?.user?.id || 0,
          userName: fallbackUserName,
          planId: selectedPlan.id,
          paymentMethod: `${selectedCustomerMethod.label} -> ${activeReceivingCard?.label || "Karta"}`,
          senderLast4: senderLast4.trim(),
          receiptNote: receiptNote.trim(),
          receiptImageDataUrl: receiptPreview || undefined,
        }),
      });
      const data = (await resp.json()) as PaySubmitResponse;
      if (!resp.ok || !data.ok || !data.payment) {
        throw new Error(data.error || "Tölovni yuborişda xatolik yuz berdi.");
      }
      setSubmittedResult(data.payment);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setSubmitting(false);
    }
  };

  const userExpiresSec = info?.user?.expiresAt
    ? Math.max(0, Math.floor((info.user.expiresAt - nowMs) / 1000))
    : null;

  return (
    <div
      className="min-h-screen bg-[#111214] bg-cover bg-center bg-fixed text-[#F3F4F6] antialiased"
      style={{
        backgroundImage:
          "linear-gradient(to bottom, rgba(10,12,18,0.80), rgba(10,12,18,0.92)), url('/assets/aistudio/fon_3_3fe1b25b.jpg')",
      }}
    >
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <Crown className="h-5 w-5 text-amber-400 shrink-0" />
              <h1 className="font-display text-xl font-bold tracking-tight">
                {step === "plans" ? "Tarifingizni yangilang" : "Tölovni rasmiylaştiriş"}
              </h1>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {info?.user ? (
                <>
                  ID: <span className="font-mono text-zinc-200">{info.user.id}</span> ·{" "}
                  {info.user.firstName} ·{" "}
                </>
              ) : resolvedUserId > 0 ? (
                <>
                  Telegram ID: <span className="font-mono text-zinc-200">{resolvedUserId}</span> ·{" "}
                </>
              ) : (
                "Tezkor rasmiy obuna xizmati · "
              )}
              <span className="text-zinc-300">{palette.nameUz}</span>
            </p>
          </div>

          {userExpiresSec !== null && userExpiresSec > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs">
              <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
              <span>
                {info?.user?.tier === "vip" ? "VIP" : "Premium"} faol ·{" "}
                <strong className="font-mono tabular-nums text-amber-300">
                  {formatCountdownSeconds(userExpiresSec)}
                </strong>
              </span>
            </div>
          )}
        </header>

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#1B1D21] p-12 flex flex-col items-center justify-center gap-3 text-sm text-zinc-400">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
            <span>Tölov markazi yuklanmoqda...</span>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-6 space-y-4 text-sm">
            <p className="text-red-200">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadCheckout()}
              className="min-h-[44px] rounded-lg bg-red-600 px-5 text-xs font-semibold text-white whitespace-nowrap"
            >
              Qayta uriniş
            </button>
          </div>
        ) : submittedResult ? (
          <section className="mx-auto max-w-md rounded-2xl border border-emerald-500/30 bg-[#1B1D21] p-7 text-center space-y-5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold">Tölov çekingiz yuborildi!</h2>
              <p className="text-xs leading-relaxed text-zinc-400">
                Çek tekşiruv uçun qabul qilindi. Tasdiqlangan zahoti obunangiz darhol faollaşadi.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#141518] p-4 text-left text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Raqam:</span>
                <span className="font-mono font-semibold">{submittedResult.transactionId || submittedResult.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Tarif:</span>
                <span className="font-semibold">{submittedResult.planName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Summa:</span>
                <span className="font-mono font-semibold tabular-nums">{formatMoney(submittedResult.amountUzs)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Holat:</span>
                <span className="font-semibold text-amber-400">Kutilmoqda</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {tg && (
                <button
                  type="button"
                  onClick={() => tg.close()}
                  className="min-h-[44px] w-full rounded-xl bg-white text-[#111214] text-sm font-semibold whitespace-nowrap"
                >
                  Telegram botga qaytiş
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubmittedResult(null);
                  setReceiptPreview("");
                  setReceiptFileName("");
                  setReceiptNote("");
                  setSenderLast4("");
                  setStep("plans");
                }}
                className="min-h-[44px] w-full rounded-xl border border-white/15 text-xs font-medium text-zinc-200 whitespace-nowrap"
              >
                Tariflarga qaytiş
              </button>
            </div>
          </section>
        ) : step === "plans" ? (
          /* STEP 1: Clean 3-column plan comparison matching Screenshot 416 */
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Free Card */}
            <article className="flex flex-col rounded-2xl border border-white/10 bg-[#1B1D21] p-6">
              <div>
                <h2 className="font-display text-xl font-bold">Free</h2>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tabular-nums">0</span>
                  <span className="text-xs text-zinc-400">söm / oy</span>
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  Kino va seriallar katalogini bepul sinab köriş uçun.
                </p>
              </div>

              <button
                type="button"
                disabled
                className="mt-5 min-h-[44px] w-full rounded-xl border border-white/10 bg-white/5 text-xs font-semibold text-zinc-400 whitespace-nowrap cursor-default"
              >
                Amaldagi bazaviy tarif
              </button>

              <ul className="mt-6 space-y-2.5 text-xs text-zinc-300">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-zinc-400 mt-0.5" />
                  <span>Kunlik {info?.freeDailySearchLimit ?? 15} tagaça qidiruv</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-zinc-400 mt-0.5" />
                  <span>{info?.freeFavoritesLimit ?? 10} tagaça sevimli film</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-zinc-400 mt-0.5" />
                  <span>Oçiq katalogdan tomoşa qiliş</span>
                </li>
              </ul>
            </article>

            {/* Premium Card */}
            <article className="flex flex-col rounded-2xl border border-white/15 bg-[#1E2026] p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold">Premium</h2>
                  <span className="text-[11px] font-semibold text-sky-400">TAVSIYA</span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tabular-nums">
                    {(activePremPlan?.priceUzs ?? 29000).toLocaleString("ru-RU")}
                  </span>
                  <span className="text-xs text-zinc-400">
                    söm / {activePremPlan?.durationLabel || "30 kun"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  Kengaytirilgan limitlar va majburiy obunasiz tezkor köriş.
                </p>

                {premPlans.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {premPlans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActivePremPlanId(p.id)}
                        className="min-h-[36px] rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition"
                        style={activePremPlan?.id === p.id ? selectedBtnStyle : baseBtnStyle}
                      >
                        {p.durationLabel}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleOpenPlanCheckout(activePremPlan)}
                className="mt-5 min-h-[44px] w-full rounded-xl border text-xs font-bold whitespace-nowrap transition hover:opacity-95"
                style={selectedBtnStyle}
              >
                Tarifni sotib oliş
              </button>

              <ul className="mt-6 space-y-2.5 text-xs text-zinc-200">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-sky-400 mt-0.5" />
                  <span>Kuniga {info?.premiumDailySearchLimit ?? 250} tagaça qidiruv</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-sky-400 mt-0.5" />
                  <span>{info?.premiumFavoritesLimit ?? 100} tagaça sevimlilar</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-sky-400 mt-0.5" />
                  <span>Majburiy kanal obunasisiz tezkor köriş</span>
                </li>
              </ul>
            </article>

            {/* VIP Card */}
            <article className="flex flex-col rounded-2xl border border-amber-500/40 bg-[#1B1D21] p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-amber-300">VIP</h2>
                  <span className="text-[11px] font-semibold text-amber-400">0 ÇEKLOV</span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold tabular-nums">
                    {(activeVipPlan?.priceUzs ?? 49000).toLocaleString("ru-RU")}
                  </span>
                  <span className="text-xs text-zinc-400">
                    söm / {activeVipPlan?.durationLabel || "30 kun"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-zinc-400">
                  Heç qanday çeklovsiz mutlaq erkinlik va maksimal imkoniyatlar.
                </p>

                {vipPlans.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {vipPlans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActiveVipPlanId(p.id)}
                        className="min-h-[36px] rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition"
                        style={activeVipPlan?.id === p.id ? selectedBtnStyle : baseBtnStyle}
                      >
                        {p.durationLabel}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleOpenPlanCheckout(activeVipPlan)}
                className="mt-5 min-h-[44px] w-full rounded-xl border text-xs font-bold whitespace-nowrap transition hover:opacity-95"
                style={selectedBtnStyle}
              >
                Tarifni sotib oliş
              </button>

              <ul className="mt-6 space-y-2.5 text-xs text-zinc-200">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>Cheksiz (♾) qidiruv va cheksiz sevimlilar</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>0 ta reklama va majburiy obuna mutlaqo yöq</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>Barcha eksklyuziv premyera va yopiq filmlar</span>
                </li>
              </ul>
            </article>
          </div>
        ) : (
          /* STEP 2: Clean 2-column checkout matching Screenshot 415 */
          <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep("plans")}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#1B1D21] px-4 text-xs font-medium text-zinc-200 hover:bg-white/10 whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Tariflarga qaytiş</span>
                </button>
              </div>

              {/* Payment Method + Receiving Card */}
              <section className="rounded-2xl border border-white/10 bg-[#1B1D21] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-bold">
                    1. Tölov turini tanlang va kartaga ötkazing
                  </h2>
                  <CreditCard className="h-4 w-4 text-zinc-400 shrink-0" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CUSTOMER_PAY_METHODS.map((m) => {
                    const active = customerMethodId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCustomerMethodId(m.id)}
                        className="min-h-[48px] rounded-xl border px-3 py-2 text-left transition"
                        style={active ? selectedBtnStyle : baseBtnStyle}
                      >
                        <div className="text-xs font-bold truncate">{m.label}</div>
                        <div className="text-[11px] opacity-85 truncate">{m.subtitle}</div>
                      </button>
                    );
                  })}
                </div>

                {activeReceivingCard ? (
                  <div className="rounded-xl border border-white/15 bg-[#141518] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                      <span>Qabul qiluvçi karta · {activeReceivingCard.label}</span>
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <ShieldCheck className="h-3.5 w-3.5" /> Faol
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-lg font-bold tracking-wider tabular-nums text-white">
                        {activeReceivingCard.cardNumber || "Kiritilmagan"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyCard()}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 text-xs font-medium text-white whitespace-nowrap shrink-0"
                      >
                        {copiedCard ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            <span>Nusxalandi</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Nusxa</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                      <span className="text-zinc-300">
                        Egasi: <b>{activeReceivingCard.holderName || "CINEROVA"}</b>
                      </span>
                      <span className="font-mono font-bold text-amber-400 tabular-nums">
                        {selectedPlan ? formatMoney(selectedPlan.priceUzs) : "—"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                    Hozirça faol qabul kartasi kiritilmagan. Administratorga murojaat qiling.
                  </div>
                )}

                {/* Receipt Upload directly below card number */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[88px] rounded-xl border border-dashed border-white/20 hover:border-white/50 bg-[#141518] p-4 flex flex-col items-center justify-center gap-1.5 text-center transition"
                >
                  {receiptPreview ? (
                    <div className="flex items-center gap-3 w-full text-left">
                      <img
                        src={receiptPreview}
                        alt="Tölov çeki"
                        className="h-12 w-12 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate text-emerald-400">
                          Skrenşot biriktirildi
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate">{receiptFileName}</p>
                      </div>
                      <Upload className="h-4 w-4 text-zinc-400 shrink-0" />
                    </div>
                  ) : (
                    <>
                      <ImagePlus className="h-5 w-5 text-white" />
                      <span className="text-xs font-semibold text-white">
                        Skrenşot va xabar yuboriş
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Click, Payme, Uzum yoki bank çekini biriktiring
                      </span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Kartangiz oxirgi 4 raqami
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={senderLast4}
                      onChange={(e) => setSenderLast4(e.target.value)}
                      placeholder="Masalan: 4512"
                      className="h-11 w-full rounded-xl border border-white/10 bg-[#141518] px-3 text-sm font-mono text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                      Xabar / Çek raqami (ixtiyoriy)
                    </label>
                    <input
                      type="text"
                      value={receiptNote}
                      onChange={(e) => setReceiptNote(e.target.value)}
                      placeholder="Qisqa izoh yozing"
                      className="h-11 w-full rounded-xl border border-white/10 bg-[#141518] px-3 text-sm text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Right Column: Order Summary */}
            <aside className="lg:col-span-5">
              <div className="rounded-2xl border border-white/10 bg-[#1B1D21] p-5 space-y-4">
                <h2 className="font-display text-sm font-bold">Buyurtma tafsiloti</h2>

                <div className="rounded-xl border border-white/10 bg-[#141518] p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-400">Tanlangan tarif</span>
                    <span className="font-semibold text-white">
                      {selectedPlan?.name || "VIP"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-400">Amal qiliş muddati</span>
                    <span className="font-medium text-zinc-200">
                      {selectedPlan?.durationLabel || "30 kun"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-400">Tölov usuli</span>
                    <span className="font-medium text-zinc-200">
                      {selectedCustomerMethod.label}
                    </span>
                  </div>
                  <div className="border-t border-white/10 pt-2.5 flex justify-between gap-2 text-sm">
                    <span className="font-semibold text-zinc-200">Jami tölov</span>
                    <span className="font-display font-bold tabular-nums text-white">
                      {selectedPlan ? formatMoney(selectedPlan.priceUzs) : "—"}
                    </span>
                  </div>
                </div>

                {submitError && (
                  <p className="rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || !selectedPlan}
                  className="min-h-[48px] w-full rounded-xl border disabled:opacity-60 text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap transition hover:opacity-95"
                  style={selectedBtnStyle}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Yuborilmoqda...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Skrenşot va xabarni yuboriş</span>
                    </>
                  )}
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>
    </div>
  );
}
