import { useState } from "react";
import type { DailyAtmosphere } from "../utils/atmosphere";

interface SeasonalStageProps {
  atmosphere: DailyAtmosphere;
  variant?: "hero" | "compact";
}

interface BurstSpark {
  id: number;
  x: number;
  y: number;
  msg: string;
}

const HOLIDAY_GIFT_MESSAGES: Record<string, string[]> = {
  new_year: [
    "Yangi yilda baxt, sog‘liq va eng sara premyeralar sizga yor bölsin!",
    "Qorbobo va Qorqizdan sovğa: unutilmas kino oqşomlari!",
    "2027-yil barcha orzularingiz röyobga çiqadigan yil bölsin!",
  ],
  defenders_day: ["14-Yanvar muborak! Tinçligimiz abadiy bölsin!"],
  navruz: ["Navröz muborak! Har bir kuningiz bahordek yorqin bölsin!"],
  independence_day: ["Mustaqillik kuni muborak! Yurtimiz ravnaq topsin!"],
  womens_day: ["8-Mart bayrami muborak! Baxt va nafosat hamisha siz bilan bölsin!"],
  children_day: ["Bolajonlar kulgusi olamni yoritsin!"],
};

export function SeasonalStage({ atmosphere, variant = "hero" }: SeasonalStageProps) {
  const [burst, setBurst] = useState<BurstSpark | null>(null);
  const holidayId = atmosphere.holiday?.id ?? null;
  const season = atmosphere.season;
  const isHero = variant === "hero";

  const triggerGiftSurprise = (e: React.MouseEvent, msgPool?: string[]) => {
    e.stopPropagation();
    const pool =
      msgPool ??
      (holidayId && HOLIDAY_GIFT_MESSAGES[holidayId]) ?? [
        atmosphere.holiday?.greetingUz ?? `${atmosphere.seasonNameUz} şukuhi bilan!`,
      ];
    const msg = pool[Math.floor(Math.random() * pool.length)];
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setBurst({
      id: Date.now(),
      x: rect.left + rect.width / 2,
      y: rect.top,
      msg,
    });
    window.setTimeout(() => {
      setBurst((prev) => (prev && Date.now() - prev.id >= 2600 ? null : prev));
    }, 2800);
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-[2] select-none"
      >
        {/* Top festive string lights for New Year / Winter / Navruz / Independence */}
        {(holidayId === "new_year" ||
          holidayId === "children_day" ||
          holidayId === "independence_day" ||
          (season === "winter" && !holidayId)) && (
          <svg
            viewBox="0 0 1200 72"
            preserveAspectRatio="none"
            className="absolute top-0 left-0 w-full h-14 sm:h-16 opacity-90"
          >
            <path
              d="M0,10 Q150,48 300,12 T600,12 T900,12 T1200,10"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2"
            />
            {[60, 140, 220, 300, 380, 460, 540, 620, 700, 780, 860, 940, 1020, 1100, 1160].map(
              (x, idx) => {
                const t = (x % 300) / 300;
                const y = 12 + Math.sin(t * Math.PI) * 28;
                const color =
                  holidayId === "independence_day"
                    ? ["#00A3E0", "#FFFFFF", "#1EB53A"][idx % 3]
                    : holidayId === "new_year"
                      ? ["#EF4444", "#FBBF24", "#10B981", "#38BDF8"][idx % 4]
                      : ["#38BDF8", "#E0F2FE", "#A78BFA"][idx % 3];
                return (
                  <g key={x} className="ss-bulb" style={{ animationDelay: `${(idx % 5) * 0.35}s` }}>
                    <circle cx={x} cy={y + 4} r="11" fill={color} opacity="0.24" />
                    <ellipse cx={x} cy={y + 4} rx="4.5" ry="6.5" fill={color} />
                    <rect x={x - 2} y={y - 3} width="4" height="3.5" rx="1" fill="#334155" />
                  </g>
                );
              }
            )}
          </svg>
        )}

        {/* ==================== YANGI YIL (NEW YEAR) ==================== */}
        {holidayId === "new_year" && (
          <>
            {/* Flying Qorbobo sleigh + reindeer gliding across the winter moon */}
            <div className="ss-sleigh absolute top-14 sm:top-16 left-0 w-44 sm:w-56 opacity-90">
              <svg viewBox="0 0 240 80" className="w-full h-auto drop-shadow-[0_0_14px_rgba(251,191,36,0.45)]">
                {/* Reins */}
                <path d="M90,46 Q126,38 158,34" fill="none" stroke="#FBBF24" strokeWidth="1.5" opacity="0.85" />
                <path d="M90,48 Q138,44 196,34" fill="none" stroke="#FBBF24" strokeWidth="1.2" opacity="0.7" />
                {/* Stardust trail */}
                {[12, 24, 34, 46].map((tx, i) => (
                  <circle key={tx} cx={tx} cy={56 - i * 2} r={2.2 - i * 0.3} fill="#FDE68A" opacity={0.5 + i * 0.12} />
                ))}
                {/* Sleigh runners */}
                <path d="M40,60 Q68,66 96,58 Q104,55 100,48" fill="none" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
                {/* Sleigh body */}
                <path d="M46,56 L92,56 Q96,42 84,42 L58,42 Q46,42 46,56 Z" fill="#DC2626" stroke="#FBBF24" strokeWidth="1.5" />
                {/* Gift sack inside sleigh */}
                <circle cx="58" cy="39" r="9" fill="#92400E" />
                <rect x="64" y="34" width="8" height="8" rx="1" fill="#10B981" />
                {/* Santa silhouette in sleigh */}
                <circle cx="77" cy="31" r="6" fill="#FEE2E2" />
                <path d="M71,28 L83,28 L77,17 Z" fill="#DC2626" />
                <circle cx="76" cy="17" r="2.2" fill="#FFFFFF" />
                {/* Reindeer 1 */}
                <g transform="translate(152,26)" className="ss-bob-fast">
                  <ellipse cx="14" cy="16" rx="12" ry="6" fill="#B45309" />
                  <path d="M22,12 L28,4 L31,7 L25,15 Z" fill="#B45309" />
                  <circle cx="30" cy="6" r="2" fill="#EF4444" />
                  <path d="M26,4 L24,-3 M26,4 L29,-2" stroke="#FDE68A" strokeWidth="1.2" />
                  <path d="M8,20 L6,28 M19,20 L22,28" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
                </g>
                {/* Reindeer 2 (lead) */}
                <g transform="translate(192,20)" className="ss-bob">
                  <ellipse cx="14" cy="16" rx="12" ry="6" fill="#D97706" />
                  <path d="M22,12 L28,4 L31,7 L25,15 Z" fill="#D97706" />
                  <circle cx="31" cy="6" r="2.6" fill="#EF4444" />
                  <path d="M26,4 L24,-4 M26,4 L30,-3" stroke="#FDE68A" strokeWidth="1.2" />
                  <path d="M8,20 L5,28 M19,20 L23,28" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
                </g>
              </svg>
            </div>

            {/* Glowing Moon in top-right */}
            <div className="absolute top-14 right-8 sm:right-16 h-20 w-20 sm:h-28 sm:w-28 rounded-full bg-gradient-to-br from-amber-100 via-yellow-200 to-amber-300/60 shadow-[0_0_55px_rgba(253,224,71,0.4)] opacity-85" />

            {/* Full Illustrated Scene on Right Side of Hero (keeps text on left completely clear!) */}
            {isHero && (
              <div className="absolute bottom-0 right-2 sm:right-8 lg:right-14 flex items-end gap-1 sm:gap-3 pointer-events-auto">
                {/* Decorated Animated New Year Pine Tree */}
                <div className="relative w-28 sm:w-36 lg:w-44 -mr-4 sm:-mr-6">
                  <svg viewBox="0 0 180 230" className="w-full h-auto drop-shadow-[0_12px_28px_rgba(16,185,129,0.28)]">
                    {/* Ground snow mound */}
                    <ellipse cx="90" cy="218" rx="76" ry="12" fill="#E0F2FE" opacity="0.28" />
                    {/* Trunk */}
                    <rect x="78" y="190" width="24" height="28" rx="4" fill="#78350F" />
                    {/* Tree tiers */}
                    <polygon points="90,82 22,194 158,194" fill="#065F46" />
                    <polygon points="90,52 34,148 146,148" fill="#047857" />
                    <polygon points="90,26 48,104 132,104" fill="#059669" />
                    {/* Snow caps on branches */}
                    <path d="M52,102 Q70,96 90,104 Q110,96 128,102 L120,90 L90,38 L60,90 Z" fill="rgba(255,255,255,0.12)" />
                    <path d="M36,148 Q64,138 90,148 Q116,138 144,148" fill="none" stroke="#E0F2FE" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
                    <path d="M24,194 Q58,182 90,194 Q122,182 156,194" fill="none" stroke="#E0F2FE" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
                    {/* Garland ribbons */}
                    <path d="M62,92 Q90,112 118,92" fill="none" stroke="#FBBF24" strokeWidth="2.5" opacity="0.85" />
                    <path d="M46,136 Q90,162 134,136" fill="none" stroke="#FBBF24" strokeWidth="2.8" opacity="0.85" />
                    <path d="M32,178 Q90,206 148,178" fill="none" stroke="#FBBF24" strokeWidth="3" opacity="0.85" />
                    {/* Twinkling Ornaments */}
                    {[
                      { x: 76, y: 80, c: "#EF4444" },
                      { x: 106, y: 88, c: "#38BDF8" },
                      { x: 64, y: 122, c: "#FBBF24" },
                      { x: 94, y: 118, c: "#EC4899" },
                      { x: 120, y: 128, c: "#EF4444" },
                      { x: 52, y: 162, c: "#38BDF8" },
                      { x: 82, y: 168, c: "#FBBF24" },
                      { x: 112, y: 160, c: "#A855F7" },
                      { x: 136, y: 174, c: "#EF4444" },
                      { x: 70, y: 184, c: "#FBBF24" },
                      { x: 108, y: 186, c: "#10B981" },
                    ].map((b, i) => (
                      <g key={i} className="ss-bulb" style={{ animationDelay: `${i * 0.22}s` }}>
                        <circle cx={b.x} cy={b.y} r="9" fill={b.c} opacity="0.28" />
                        <circle cx={b.x} cy={b.y} r="4.8" fill={b.c} />
                        <circle cx={b.x - 1.5} cy={b.y - 1.5} r="1.4" fill="#FFFFFF" opacity="0.85" />
                      </g>
                    ))}
                    {/* Glowing golden star topper */}
                    <g className="ss-star-pulse">
                      <circle cx="90" cy="24" r="18" fill="#FBBF24" opacity="0.32" />
                      <polygon
                        points="90,6 95,19 109,19 98,27 102,40 90,32 78,40 82,27 71,19 85,19"
                        fill="#FDE047"
                        stroke="#F59E0B"
                        strokeWidth="1.2"
                      />
                    </g>
                  </svg>
                </div>

                {/* Animated Qorbobo (Santa Claus) waving */}
                <button
                  type="button"
                  onClick={(e) => triggerGiftSurprise(e)}
                  title="Qorbobodan tabrik oliş uçun bosing!"
                  className="ss-breathe relative w-24 sm:w-32 lg:w-36 cursor-pointer focus:outline-none pointer-events-auto"
                >
                  <svg viewBox="0 0 150 190" className="w-full h-auto drop-shadow-[0_10px_24px_rgba(239,68,68,0.3)]">
                    {/* Boots */}
                    <ellipse cx="56" cy="178" rx="14" ry="8" fill="#1E293B" />
                    <ellipse cx="94" cy="178" rx="14" ry="8" fill="#1E293B" />
                    {/* Coat */}
                    <path d="M40,104 Q75,88 110,104 L120,174 L30,174 Z" fill="#DC2626" />
                    {/* White fur hem & center trim */}
                    <rect x="28" y="166" width="94" height="10" rx="5" fill="#F8FAFC" />
                    <rect x="69" y="102" width="12" height="68" rx="4" fill="#F8FAFC" />
                    {/* Belt & gold buckle */}
                    <rect x="35" y="138" width="80" height="11" rx="3" fill="#0F172A" />
                    <rect x="65" y="136" width="20" height="15" rx="3" fill="none" stroke="#FBBF24" strokeWidth="3.5" />
                    {/* Waving left arm */}
                    <g className="ss-wave" style={{ transformOrigin: "40px 112px" }}>
                      <path d="M42,110 L18,86" stroke="#DC2626" strokeWidth="18" strokeLinecap="round" />
                      <circle cx="16" cy="82" r="9" fill="#F8FAFC" />
                      <circle cx="14" cy="76" r="8" fill="#B91C1C" />
                    </g>
                    {/* Right arm holding glowing lantern */}
                    <path d="M108,112 L126,132" stroke="#DC2626" strokeWidth="18" strokeLinecap="round" />
                    <circle cx="128" cy="136" r="8" fill="#F8FAFC" />
                    <g className="ss-lantern">
                      <circle cx="128" cy="156" r="18" fill="#FBBF24" opacity="0.28" />
                      <rect x="120" y="144" width="16" height="22" rx="4" fill="#FEF08A" stroke="#B45309" strokeWidth="2.5" />
                      <rect x="122" y="141" width="12" height="4" rx="1" fill="#78350F" />
                    </g>
                    {/* Head */}
                    <circle cx="75" cy="72" r="24" fill="#FED7AA" />
                    {/* Rosy cheeks */}
                    <circle cx="62" cy="76" r="4.5" fill="#FB7185" opacity="0.55" />
                    <circle cx="88" cy="76" r="4.5" fill="#FB7185" opacity="0.55" />
                    {/* Eyes blinking */}
                    <g className="ss-blink" style={{ transformOrigin: "75px 68px" }}>
                      <circle cx="66" cy="68" r="3" fill="#0F172A" />
                      <circle cx="84" cy="68" r="3" fill="#0F172A" />
                      <circle cx="67" cy="67" r="1" fill="#FFFFFF" />
                      <circle cx="85" cy="67" r="1" fill="#FFFFFF" />
                    </g>
                    {/* Nose */}
                    <circle cx="75" cy="74" r="4" fill="#F97316" />
                    {/* Fluffy Beard & Mustache */}
                    <path d="M51,78 Q52,118 75,122 Q98,118 99,78 Q86,88 75,80 Q64,88 51,78 Z" fill="#F8FAFC" />
                    <path d="M58,80 Q66,73 75,80 Q84,73 92,80" fill="none" stroke="#E2E8F0" strokeWidth="5" strokeLinecap="round" />
                    {/* Hat */}
                    <path d="M50,58 Q74,18 106,42 L100,58 Z" fill="#DC2626" />
                    <rect x="46" y="54" width="58" height="12" rx="6" fill="#F8FAFC" />
                    <circle cx="109" cy="44" r="7.5" fill="#F8FAFC" />
                  </svg>
                </button>

                {/* Animated Qorqiz (Snow Maiden) */}
                <button
                  type="button"
                  onClick={(e) => triggerGiftSurprise(e)}
                  title="Qorqizdan tabrik oliş uçun bosing!"
                  className="ss-breathe-slow hidden sm:block relative w-24 lg:w-32 cursor-pointer focus:outline-none pointer-events-auto"
                >
                  <svg viewBox="0 0 140 185" className="w-full h-auto drop-shadow-[0_10px_24px_rgba(56,189,248,0.35)]">
                    {/* Braid */}
                    <path d="M52,72 Q42,102 48,132" fill="none" stroke="#FDE68A" strokeWidth="9" strokeLinecap="round" />
                    <circle cx="48" cy="134" r="4.5" fill="#38BDF8" />
                    {/* Ice-blue velvet coat */}
                    <path d="M44,98 Q70,84 96,98 L112,172 L28,172 Z" fill="#0284C7" />
                    {/* Silver fur trim */}
                    <rect x="26" y="164" width="88" height="10" rx="5" fill="#E0F2FE" />
                    <rect x="65" y="96" width="10" height="68" rx="4" fill="#E0F2FE" />
                    {/* Snowflake embroidery */}
                    <circle cx="52" cy="134" r="2.2" fill="#E0F2FE" opacity="0.85" />
                    <circle cx="88" cy="134" r="2.2" fill="#E0F2FE" opacity="0.85" />
                    <circle cx="50" cy="152" r="2" fill="#E0F2FE" opacity="0.7" />
                    <circle cx="90" cy="152" r="2" fill="#E0F2FE" opacity="0.7" />
                    {/* Waving right arm */}
                    <g className="ss-wave-rev" style={{ transformOrigin: "96px 108px" }}>
                      <path d="M96,108 L118,86" stroke="#0284C7" strokeWidth="14" strokeLinecap="round" />
                      <circle cx="120" cy="82" r="7" fill="#E0F2FE" />
                    </g>
                    {/* Left arm */}
                    <path d="M44,108 L32,130" stroke="#0284C7" strokeWidth="14" strokeLinecap="round" />
                    <circle cx="31" cy="134" r="7" fill="#E0F2FE" />
                    {/* Head */}
                    <circle cx="70" cy="68" r="21" fill="#FFEDD5" />
                    {/* Hair */}
                    <path d="M49,68 Q50,46 70,46 Q90,46 91,68 Q84,56 70,56 Q56,56 49,68 Z" fill="#FDE68A" />
                    {/* Kokoshnik snowflake crown */}
                    <path d="M46,56 Q70,22 94,56 Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2.5" />
                    <circle cx="70" cy="40" r="4" fill="#FFFFFF" />
                    <circle cx="58" cy="48" r="2.5" fill="#FFFFFF" />
                    <circle cx="82" cy="48" r="2.5" fill="#FFFFFF" />
                    {/* Eyes & smile */}
                    <g className="ss-blink" style={{ transformOrigin: "70px 66px" }}>
                      <circle cx="62" cy="66" r="2.8" fill="#0F172A" />
                      <circle cx="78" cy="66" r="2.8" fill="#0F172A" />
                      <circle cx="63" cy="65" r="1" fill="#FFFFFF" />
                      <circle cx="79" cy="65" r="1" fill="#FFFFFF" />
                    </g>
                    <circle cx="57" cy="72" r="3.5" fill="#FDA4AF" opacity="0.55" />
                    <circle cx="83" cy="72" r="3.5" fill="#FDA4AF" opacity="0.55" />
                    <path d="M64,76 Q70,82 76,76" fill="none" stroke="#E11D48" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </button>

                {/* Interactive Bouncing Gift Boxes */}
                <div className="flex items-end gap-1.5 -ml-3 pb-1 pointer-events-auto">
                  {[
                    { w: "w-10 sm:w-12", box: "#EF4444", rib: "#FBBF24", delay: "0s" },
                    { w: "w-12 sm:w-14", box: "#10B981", rib: "#FFFFFF", delay: "0.4s" },
                    { w: "w-9 sm:w-11", box: "#F59E0B", rib: "#DC2626", delay: "0.8s" },
                  ].map((g, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={(e) => triggerGiftSurprise(e)}
                      title="Sovğani oçing!"
                      className={`${g.w} ss-gift cursor-pointer focus:outline-none hover:scale-110 transition-transform`}
                      style={{ animationDelay: g.delay }}
                    >
                      <svg viewBox="0 0 60 60" className="w-full h-auto drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
                        <rect x="6" y="20" width="48" height="36" rx="4" fill={g.box} />
                        <rect x="3" y="14" width="54" height="10" rx="3" fill={g.box} stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                        <rect x="26" y="14" width="8" height="42" fill={g.rib} />
                        <rect x="6" y="34" width="48" height="7" fill={g.rib} />
                        <ellipse cx="22" cy="11" rx="8" ry="5" transform="rotate(-20 22 11)" fill="none" stroke={g.rib} strokeWidth="3.2" />
                        <ellipse cx="38" cy="11" rx="8" ry="5" transform="rotate(20 38 11)" fill="none" stroke={g.rib} strokeWidth="3.2" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== 14-YANVAR DEFENDERS DAY ==================== */}
        {holidayId === "defenders_day" && isHero && (
          <div className="absolute bottom-4 right-6 sm:right-14 w-44 sm:w-56 opacity-90 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => triggerGiftSurprise(e)}
              className="w-full cursor-pointer focus:outline-none ss-breathe-slow"
            >
              <svg viewBox="0 0 200 180" className="w-full h-auto drop-shadow-[0_0_24px_rgba(16,185,129,0.35)]">
                <path d="M100,14 L158,36 L146,108 Q100,148 100,164 Q100,148 54,108 L42,36 Z" fill="#065F46" stroke="#F59E0B" strokeWidth="4" />
                <polygon
                  points="100,44 111,74 143,74 117,92 127,122 100,104 73,122 83,92 57,74 89,74"
                  fill="#FBBF24"
                  className="ss-star-pulse"
                />
              </svg>
            </button>
          </div>
        )}

        {/* ==================== 21-MART NAVRUZ & 8-MART ==================== */}
        {(holidayId === "navruz" || holidayId === "womens_day") && isHero && (
          <div className="absolute bottom-0 right-4 sm:right-12 flex items-end gap-3 opacity-90">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="ss-sway"
                style={{ animationDelay: `${i * 0.35}s` }}
              >
                <svg viewBox="0 0 60 110" className="w-10 sm:w-14 h-auto">
                  <path d="M30,108 Q26,74 30,42" fill="none" stroke="#10B981" strokeWidth="4" />
                  <path d="M30,86 Q12,72 16,56 Q28,68 30,86" fill="#059669" />
                  <path
                    d="M30,46 Q12,38 14,16 Q22,26 30,12 Q38,26 46,16 Q48,38 30,46 Z"
                    fill={["#EC4899", "#F43F5E", "#FBBF24", "#A855F7", "#F97316"][i]}
                  />
                </svg>
              </div>
            ))}
          </div>
        )}

        {/* ==================== 1-SENTABR MUSTAQILLIK ==================== */}
        {holidayId === "independence_day" && isHero && (
          <svg
            viewBox="0 0 600 220"
            className="absolute bottom-0 right-0 w-[340px] sm:w-[460px] opacity-80"
          >
            <path d="M0,120 Q180,60 360,120 T600,95 L600,145 Q420,170 240,115 T0,150 Z" fill="#00A3E0" opacity="0.65" />
            <path d="M0,152 Q180,96 360,150 T600,125 L600,140 Q420,165 240,118 T0,160 Z" fill="#FFFFFF" opacity="0.7" />
            <path d="M0,160 Q180,108 360,162 T600,140 L600,192 Q420,210 240,168 T0,200 Z" fill="#1EB53A" opacity="0.65" />
          </svg>
        )}

        {/* ==================== 12-APREL COSMONAUTICS ==================== */}
        {holidayId === "cosmonautics_day" && isHero && (
          <div className="ss-rocket absolute bottom-12 right-12 w-20 sm:w-28 opacity-95">
            <svg viewBox="0 0 100 140" className="w-full h-auto drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]">
              <path d="M50,10 Q74,40 70,92 L30,92 Q26,40 50,10 Z" fill="#E2E8F0" />
              <path d="M50,10 Q60,26 62,38 L38,38 Q40,26 50,10 Z" fill="#EF4444" />
              <circle cx="50" cy="56" r="10" fill="#38BDF8" stroke="#0F172A" strokeWidth="3" />
              <path d="M30,72 L14,98 L30,92 Z" fill="#EF4444" />
              <path d="M70,72 L86,98 L70,92 Z" fill="#EF4444" />
              <polygon points="38,94 62,94 50,136" fill="#FBBF24" className="ss-bulb" />
            </svg>
          </div>
        )}

        {/* ==================== 9-MAY MEMORY DAY ==================== */}
        {holidayId === "memory_day" && isHero && (
          <div className="absolute bottom-2 right-10 sm:right-16 w-32 sm:w-40 opacity-90">
            <svg viewBox="0 0 160 150" className="w-full h-auto">
              <path d="M80,108 Q50,76 74,42 Q84,56 80,28 Q104,58 92,84 Q102,74 96,108 Z" fill="#F59E0B" className="ss-lantern" />
              <path d="M80,106 Q64,84 78,56 Q92,84 80,106 Z" fill="#FEF08A" />
              <polygon points="24,116 136,116 122,138 38,138" fill="#B45309" stroke="#FBBF24" strokeWidth="2" />
            </svg>
          </div>
        )}

        {/* ==================== 1-IYUN CHILDREN'S DAY ==================== */}
        {holidayId === "children_day" && isHero && (
          <div className="absolute bottom-8 right-8 flex items-end gap-4 opacity-90">
            {["#F43F5E", "#0EA5E9", "#FACC15", "#10B981"].map((c, i) => (
              <div key={c} className="ss-bob" style={{ animationDelay: `${i * 0.4}s` }}>
                <svg viewBox="0 0 60 120" className="w-10 sm:w-12 h-auto">
                  <ellipse cx="30" cy="34" rx="22" ry="28" fill={c} />
                  <path d="M30,62 Q24,90 30,118" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
                </svg>
              </div>
            ))}
          </div>
        )}

        {/* ==================== 1-OKTABR TEACHERS DAY ==================== */}
        {holidayId === "teachers_day" && isHero && (
          <div className="absolute bottom-4 right-10 w-36 sm:w-44 opacity-90">
            <svg viewBox="0 0 180 120" className="w-full h-auto drop-shadow-[0_0_24px_rgba(251,191,36,0.35)]">
              <path d="M18,92 Q54,72 90,92 L90,40 Q54,22 18,40 Z" fill="#FEF3C7" stroke="#D97706" strokeWidth="3" />
              <path d="M162,92 Q126,72 90,92 L90,40 Q126,22 162,40 Z" fill="#FDE68A" stroke="#D97706" strokeWidth="3" />
              <circle cx="90" cy="24" r="6" fill="#FBBF24" className="ss-star-pulse" />
              <circle cx="62" cy="18" r="4" fill="#FDE68A" className="ss-bulb" />
              <circle cx="118" cy="14" r="4.5" fill="#F59E0B" className="ss-bulb" />
            </svg>
          </div>
        )}

        {/* ==================== 31-OKTABR HALLOWEEN ==================== */}
        {holidayId === "halloween" && isHero && (
          <div className="absolute bottom-4 right-10 w-28 sm:w-36 opacity-90">
            <svg viewBox="0 0 140 120" className="w-full h-auto drop-shadow-[0_0_26px_rgba(249,115,22,0.5)]">
              <rect x="64" y="14" width="12" height="18" rx="3" fill="#15803D" />
              <ellipse cx="70" cy="68" rx="52" ry="40" fill="#EA580C" />
              <ellipse cx="70" cy="68" rx="32" ry="40" fill="#F97316" />
              <polygon points="48,54 62,54 55,40" fill="#FEF08A" className="ss-lantern" />
              <polygon points="78,54 92,54 85,40" fill="#FEF08A" className="ss-lantern" />
              <path d="M44,78 Q70,96 96,78 Q86,84 78,78 Q70,84 62,78 Q54,84 44,78 Z" fill="#FEF08A" />
            </svg>
          </div>
        )}

        {/* ==================== NON-HOLIDAY SEASONAL ACCENT ==================== */}
        {!holidayId && season === "spring" && isHero && (
          <div className="absolute bottom-0 right-10 flex items-end gap-2 opacity-80">
            {[0, 1, 2].map((i) => (
              <div key={i} className="ss-sway" style={{ animationDelay: `${i * 0.45}s` }}>
                <svg viewBox="0 0 48 80" className="w-9 h-auto">
                  <path d="M24,78 Q22,52 24,30" stroke="#10B981" strokeWidth="3.5" fill="none" />
                  <circle cx="24" cy="24" r="11" fill={["#F9A8D4", "#A7F3D0", "#FDE68A"][i]} />
                </svg>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Celebration Toast on gift/character click */}
      {burst && (
        <div
          key={burst.id}
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm rounded-xl border border-amber-300/40 bg-[#0B1220]/92 px-5 py-3 text-center text-sm font-medium text-amber-100 shadow-2xl backdrop-blur-md animate-bounce"
        >
          <span className="mr-1.5">{atmosphere.holiday?.emoji ?? atmosphere.seasonEmoji}</span>
          {burst.msg}
        </div>
      )}
    </>
  );
}
