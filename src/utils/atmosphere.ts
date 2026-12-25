export type SeasonId = "winter" | "spring" | "summer" | "autumn";

export type HolidayId =
  | "new_year"
  | "defenders_day"
  | "valentines_day"
  | "womens_day"
  | "navruz"
  | "cosmonautics_day"
  | "earth_day"
  | "memory_day"
  | "children_day"
  | "independence_day"
  | "teachers_day"
  | "halloween"
  | "constitution_day";

export type AtmosphereSceneId =
  | "black_hole"
  | "meteor_shower"
  | "nebula_drift"
  | "wormhole_tunnel"
  | "pulsar_beacon"
  | "solar_eclipse"
  | "galaxy_spiral"
  | "aurora_borealis"
  | "comet_tail"
  | "star_constellation"
  | "binary_stars"
  | "supernova_bloom"
  | "cosmic_jellyfish"
  | "crystal_rings"
  | "plasma_storm"
  | "cyber_matrix_gold"
  | "ocean_biolum"
  | "prism_rain"
  | "new_year_gala"
  | "defenders_honor"
  | "valentine_glow"
  | "womens_day_bloom"
  | "navruz_lanterns"
  | "memory_candles"
  | "kids_confetti"
  | "independence_fireworks"
  | "teachers_amber"
  | "halloween_eclipse"
  | "winter_blizzard"
  | "spring_rain"
  | "summer_fireflies"
  | "autumn_maple";

export type TelegramStyleToken = "primary" | "success" | "danger";

export interface AtmosphereSceneMeta {
  id: AtmosphereSceneId;
  nameUz: string;
  category: "cosmic" | "seasonal" | "holiday";
}

export interface HolidayDefinition {
  id: HolidayId;
  emoji: string;
  nameUz: string;
  greetingUz: string;
  broadcastTitleUz: string;
  broadcastBodyUz: string;
  sceneId: AtmosphereSceneId;
  buttonOrder: readonly [TelegramStyleToken, TelegramStyleToken, TelegramStyleToken];
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgColor: string;
  buttonSelectedBg: string;
  buttonSelectedText: string;
  isActive: (month: number, day: number) => boolean;
  isPeak: (month: number, day: number) => boolean;
}

export interface DailyAtmosphere {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  dayOfYear: number;
  season: SeasonId;
  seasonNameUz: string;
  seasonEmoji: string;
  holiday: {
    id: HolidayId;
    emoji: string;
    nameUz: string;
    greetingUz: string;
    broadcastTitleUz: string;
    broadcastBodyUz: string;
    isPeakDay: boolean;
  } | null;
  sceneId: AtmosphereSceneId;
  sceneNameUz: string;
  sceneCategory: "cosmic" | "seasonal" | "holiday";
  dailySeed: number;
  hueShift: number;
  speedFactor: number;
  angleDeg: number;
  isPreviewOverride: boolean;
  palette: {
    nameUz: string;
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
    buttonBaseBg: string;
    buttonBaseBorder: string;
    buttonBaseText: string;
    buttonSelectedBg: string;
    buttonSelectedBorder: string;
    buttonSelectedText: string;
    telegramOrder: readonly [TelegramStyleToken, TelegramStyleToken, TelegramStyleToken];
  };
}

export const ALL_ATMOSPHERE_SCENES: ReadonlyArray<AtmosphereSceneMeta> = [
  { id: "black_hole", nameUz: "Qora tuynuk", category: "cosmic" },
  { id: "meteor_shower", nameUz: "Meteoritlar yomg‘iri", category: "cosmic" },
  { id: "nebula_drift", nameUz: "Tumanlik oqimi", category: "cosmic" },
  { id: "wormhole_tunnel", nameUz: "Koinot tunnelli", category: "cosmic" },
  { id: "pulsar_beacon", nameUz: "Pulsar nuri", category: "cosmic" },
  { id: "solar_eclipse", nameUz: "Quyosh tutilishi", category: "cosmic" },
  { id: "galaxy_spiral", nameUz: "Spiral galaktika", category: "cosmic" },
  { id: "aurora_borealis", nameUz: "Shimoliy yog‘du", category: "cosmic" },
  { id: "comet_tail", nameUz: "Kometa izi", category: "cosmic" },
  { id: "star_constellation", nameUz: "Yulduzlar turkumi", category: "cosmic" },
  { id: "binary_stars", nameUz: "Qo‘shaloq yulduzlar", category: "cosmic" },
  { id: "supernova_bloom", nameUz: "Supernova portlashi", category: "cosmic" },
  { id: "cosmic_jellyfish", nameUz: "Koinot meduzasi", category: "cosmic" },
  { id: "crystal_rings", nameUz: "Saturn halqalari", category: "cosmic" },
  { id: "plasma_storm", nameUz: "Plazma bo‘roni", category: "cosmic" },
  { id: "cyber_matrix_gold", nameUz: "Oltin raqamli oqim", category: "cosmic" },
  { id: "ocean_biolum", nameUz: "Yorqin tuban dengiz", category: "cosmic" },
  { id: "prism_rain", nameUz: "Prizma nurlari", category: "cosmic" },
  { id: "new_year_gala", nameUz: "Yangi yil şukuhi", category: "holiday" },
  { id: "defenders_honor", nameUz: "Vatan himoyaçilari şarafi", category: "holiday" },
  { id: "valentine_glow", nameUz: "Sevgi yog‘dusi", category: "holiday" },
  { id: "womens_day_bloom", nameUz: "Bahor gullari va nafosat", category: "holiday" },
  { id: "navruz_lanterns", nameUz: "Navröz fanuslari", category: "holiday" },
  { id: "memory_candles", nameUz: "Xotira çiroqlari", category: "holiday" },
  { id: "kids_confetti", nameUz: "Bayram konfettisi", category: "holiday" },
  { id: "independence_fireworks", nameUz: "Mustaqillik muşakbozligi", category: "holiday" },
  { id: "teachers_amber", nameUz: "Ustozlar oltin kuzi", category: "holiday" },
  { id: "halloween_eclipse", nameUz: "Sirli tun tutilişi", category: "holiday" },
  { id: "winter_blizzard", nameUz: "Qişki qor böroni", category: "seasonal" },
  { id: "spring_rain", nameUz: "Bahor şabadasi", category: "seasonal" },
  { id: "summer_fireflies", nameUz: "Yozgi yong‘oqçiroqlar", category: "seasonal" },
  { id: "autumn_maple", nameUz: "Kuzgi oltin barglar", category: "seasonal" },
];

const SCENE_META_MAP = new Map<AtmosphereSceneId, AtmosphereSceneMeta>(
  ALL_ATMOSPHERE_SCENES.map((s) => [s.id, s])
);

const COSMIC_ROTATION_SCENES: ReadonlyArray<AtmosphereSceneId> = [
  "black_hole",
  "meteor_shower",
  "wormhole_tunnel",
  "galaxy_spiral",
  "nebula_drift",
  "aurora_borealis",
  "solar_eclipse",
  "pulsar_beacon",
  "comet_tail",
  "supernova_bloom",
  "crystal_rings",
  "binary_stars",
  "star_constellation",
  "cosmic_jellyfish",
  "plasma_storm",
  "cyber_matrix_gold",
  "ocean_biolum",
  "prism_rain",
];

const SEASON_SCENE_MAP: Record<SeasonId, ReadonlyArray<AtmosphereSceneId>> = {
  winter: ["winter_blizzard", "aurora_borealis", "crystal_rings", "star_constellation", "comet_tail"],
  spring: ["spring_rain", "nebula_drift", "prism_rain", "ocean_biolum", "binary_stars"],
  summer: ["summer_fireflies", "solar_eclipse", "supernova_bloom", "meteor_shower", "plasma_storm"],
  autumn: ["autumn_maple", "cyber_matrix_gold", "black_hole", "galaxy_spiral", "wormhole_tunnel"],
};

export const HOLIDAY_DEFINITIONS: ReadonlyArray<HolidayDefinition> = [
  {
    id: "new_year",
    emoji: "🎄",
    nameUz: "Yangi yil şukuhi",
    greetingUz: "Yangi yil bayrami muborak bölsin! Yaqinlaşayotgan yilda sog‘liq, baxt va eng sara kinolar sizga hamroh bölsin.",
    broadcastTitleUz: "🎄 Yangi yil şukuhi bilan muborakbod etamiz!",
    broadcastBodyUz:
      "Aziz CINEROVA azolari! Yaqinlaşayotgan va kirib kelayotgan Yangi yil barchangizga tinçlik, quvonç, ulkan omad va unutilmas kino oqşomlarini olib kelsin.",
    sceneId: "new_year_gala",
    buttonOrder: ["success", "danger", "primary"],
    primaryColor: "#10B981",
    secondaryColor: "#EF4444",
    accentColor: "#FBBF24",
    bgColor: "#040812",
    buttonSelectedBg: "#DC2626",
    buttonSelectedText: "#FFFFFF",
    isActive: (m, d) => (m === 12 && d >= 15) || (m === 1 && d <= 5),
    isPeak: (m, d) => (m === 12 && d === 31) || (m === 1 && d === 1),
  },
  {
    id: "defenders_day",
    emoji: "🛡",
    nameUz: "14-Yanvar — Vatan himoyaçilari kuni",
    greetingUz: "Vatan himoyaçilari kuni muborak! Mardonavor yurtdoshlarimizga mustahkam sog‘liq va şonli zafarlar tilaymiz.",
    broadcastTitleUz: "🛡 14-Yanvar — Vatan himoyaçilari kuni muborak!",
    broadcastBodyUz:
      "Yurt tinçligi va osmonimiz musaffoligi uçun xizmat qilayotgan barcha mard insonlarni bayram bilan tabriklaymiz!",
    sceneId: "defenders_honor",
    buttonOrder: ["success", "primary", "danger"],
    primaryColor: "#059669",
    secondaryColor: "#0284C7",
    accentColor: "#F59E0B",
    bgColor: "#04090F",
    buttonSelectedBg: "#F59E0B",
    buttonSelectedText: "#0C1510",
    isActive: (m, d) => m === 1 && d >= 10 && d <= 15,
    isPeak: (m, d) => m === 1 && d === 14,
  },
  {
    id: "valentines_day",
    emoji: "💫",
    nameUz: "14-Fevral — Mehr va sevgi kuni",
    greetingUz: "Qalbingiz hamisha mehr, iliqlik va ezgulikka töla bölsin! Yaqinlaringiz bilan ajoyib film tomosha qiling.",
    broadcastTitleUz: "💫 Mehr va sevgi kuni muborak!",
    broadcastBodyUz:
      "Qalblarga iliqlik ulashuvchi ushbu kunda yaqinlaringizga eng yaxshi tilaklar va unutilmas kino kechasini sovg‘a qiling.",
    sceneId: "valentine_glow",
    buttonOrder: ["danger", "primary", "success"],
    primaryColor: "#E11D48",
    secondaryColor: "#A855F7",
    accentColor: "#FB7185",
    bgColor: "#0B0410",
    buttonSelectedBg: "#FB7185",
    buttonSelectedText: "#230512",
    isActive: (m, d) => m === 2 && d >= 13 && d <= 14,
    isPeak: (m, d) => m === 2 && d === 14,
  },
  {
    id: "womens_day",
    emoji: "🌷",
    nameUz: "8-Mart — Xalqaro xotin-qizlar kuni",
    greetingUz: "Aziz ayollar va qizlar, bahoriy nafosat, baxt va kulgi sizni aslo tark etmasin!",
    broadcastTitleUz: "🌷 8-Mart bayrami muborak!",
    broadcastBodyUz:
      "Qadrli opa-singillar va onajonlar! Sizga cheksiz hurmat, bahoriy kayfiyat, salomatlik va yorqin kino lahzalarini tilaymiz.",
    sceneId: "womens_day_bloom",
    buttonOrder: ["danger", "success", "primary"],
    primaryColor: "#EC4899",
    secondaryColor: "#14B8A6",
    accentColor: "#F9A8D4",
    bgColor: "#0A0510",
    buttonSelectedBg: "#F9A8D4",
    buttonSelectedText: "#2A0618",
    isActive: (m, d) => m === 3 && d >= 6 && d <= 8,
    isPeak: (m, d) => m === 3 && d === 8,
  },
  {
    id: "navruz",
    emoji: "🌸",
    nameUz: "21-Mart — Navröz umumxalq bayrami",
    greetingUz: "Yangi kun, yangi bahor — Navröz muborak! Xonadoningizga baraka va quvonç tilaymiz.",
    broadcastTitleUz: "🌸 Navröz bayrami muborak bölsin!",
    broadcastBodyUz:
      "Şarqona yangi yil va yangilanish ayyomi barchamizga totuvlik, obodlik va iliq bahoriy kayfiyat olib kelsin!",
    sceneId: "navruz_lanterns",
    buttonOrder: ["success", "primary", "danger"],
    primaryColor: "#22C55E",
    secondaryColor: "#F59E0B",
    accentColor: "#38BDF8",
    bgColor: "#040A0B",
    buttonSelectedBg: "#FBBF24",
    buttonSelectedText: "#10210B",
    isActive: (m, d) => m === 3 && d >= 18 && d <= 24,
    isPeak: (m, d) => m === 3 && d === 21,
  },
  {
    id: "cosmonautics_day",
    emoji: "🚀",
    nameUz: "12-Aprel — Kosmonavtika kuni",
    greetingUz: "Koinot sirlari va ilmiy yutuqlar kuni muborak! Eng zo‘r fantastik kinolar sizni kutmoqda.",
    broadcastTitleUz: "🚀 Kosmonavtika kuni muborak!",
    broadcastBodyUz:
      "Bugun yulduzlarga nazar tashlang: CINEROVA katalogida eng sara koinot va ilmiy-fantastik filmlar jamlangan.",
    sceneId: "black_hole",
    buttonOrder: ["primary", "success", "danger"],
    primaryColor: "#3B82F6",
    secondaryColor: "#8B5CF6",
    accentColor: "#38BDF8",
    bgColor: "#03050D",
    buttonSelectedBg: "#38BDF8",
    buttonSelectedText: "#041226",
    isActive: (m, d) => m === 4 && d === 12,
    isPeak: (m, d) => m === 4 && d === 12,
  },
  {
    id: "earth_day",
    emoji: "🌍",
    nameUz: "22-Aprel — Butunjahon Yer kuni",
    greetingUz: "Yagona uyimiz — Yer sayyorasini asraylik! Tabiat va sayohat haqidagi filmlarni tomosha qiling.",
    broadcastTitleUz: "🌍 Butunjahon Yer kuni!",
    broadcastBodyUz:
      "Yashil tabiatimiz va musaffo muhitimizni birgalikda qadrlaylik. Bayram muborak!",
    sceneId: "aurora_borealis",
    buttonOrder: ["success", "primary", "danger"],
    primaryColor: "#10B981",
    secondaryColor: "#06B6D4",
    accentColor: "#A3E635",
    bgColor: "#030A09",
    buttonSelectedBg: "#A3E635",
    buttonSelectedText: "#071A06",
    isActive: (m, d) => m === 4 && d === 22,
    isPeak: (m, d) => m === 4 && d === 22,
  },
  {
    id: "memory_day",
    emoji: "🕯",
    nameUz: "9-May — Xotira va qadrlaş kuni",
    greetingUz: "Ötganlarga ehtirom, yorug‘ xotira va tinçlik uçun minnatdorlik bildiramiz.",
    broadcastTitleUz: "🕯 9-May — Xotira va qadrlaş kuni",
    broadcastBodyUz:
      "Tinch va osoyishta kunlarimiz uçun jonini fido qilgan ajdodlarimizni yod etamiz. Osmonimiz hamisha musaffo bölsin.",
    sceneId: "memory_candles",
    buttonOrder: ["primary", "danger", "success"],
    primaryColor: "#F59E0B",
    secondaryColor: "#D97706",
    accentColor: "#FEF08A",
    bgColor: "#080604",
    buttonSelectedBg: "#FDE047",
    buttonSelectedText: "#1C1202",
    isActive: (m, d) => m === 5 && d >= 7 && d <= 9,
    isPeak: (m, d) => m === 5 && d === 9,
  },
  {
    id: "children_day",
    emoji: "🎈",
    nameUz: "1-Iyun — Xalqaro bolalarni himoya qiliş kuni",
    greetingUz: "Bolajonlar kulgusi olamni yoritsin! Multfilmlar bölimida eng sara premyeralar sizni kutmoqda.",
    broadcastTitleUz: "🎈 1-Iyun — Bolalar kuni muborak!",
    broadcastBodyUz:
      "Kichkintoylar va butun oila a’zolari uchun yorqin multfilmlar va samimiy quvonç tilaymiz!",
    sceneId: "kids_confetti",
    buttonOrder: ["primary", "success", "danger"],
    primaryColor: "#0EA5E9",
    secondaryColor: "#F43F5E",
    accentColor: "#FACC15",
    bgColor: "#040814",
    buttonSelectedBg: "#FACC15",
    buttonSelectedText: "#1F1600",
    isActive: (m, d) => (m === 5 && d === 31) || (m === 6 && d === 1),
    isPeak: (m, d) => m === 6 && d === 1,
  },
  {
    id: "independence_day",
    emoji: "🇺🇿",
    nameUz: "1-Sentabr — Mustaqillik kuni",
    greetingUz: "Özbekiston Respublikasi Mustaqillik kuni muborak! Yurtimiz tinç, istiqbolimiz porloq bölsin.",
    broadcastTitleUz: "🇺🇿 Mustaqillik kuni muborak bölsin!",
    broadcastBodyUz:
      "Jonajon Özbekistonimizning eng ulug‘ va aziz bayrami barchamizga qutlug‘ bölsin! Tinçlik va farovonlik abadiy bölsin.",
    sceneId: "independence_fireworks",
    buttonOrder: ["primary", "success", "danger"],
    primaryColor: "#00A3E0",
    secondaryColor: "#1EB53A",
    accentColor: "#F8FAFC",
    bgColor: "#030812",
    buttonSelectedBg: "#FFFFFF",
    buttonSelectedText: "#04263B",
    isActive: (m, d) => (m === 8 && d >= 25) || (m === 9 && d <= 3),
    isPeak: (m, d) => m === 9 && d === 1,
  },
  {
    id: "teachers_day",
    emoji: "📚",
    nameUz: "1-Oktabr — Öqituvçi va murabbiylar kuni",
    greetingUz: "Ziyo ulashuvchi aziz ustoz va murabbiylarimizga çeksiz ta’zim va bayram tabriklari!",
    broadcastTitleUz: "📚 1-Oktabr — Ustoz va murabbiylar kuni muborak!",
    broadcastBodyUz:
      "Bilim va tarbiya chirog‘ini yoqayotgan barcha ustozlarga sihat-salomatlik, matonat va ulkan yutuqlar tilaymiz.",
    sceneId: "teachers_amber",
    buttonOrder: ["success", "primary", "danger"],
    primaryColor: "#D97706",
    secondaryColor: "#10B981",
    accentColor: "#FDE68A",
    bgColor: "#090604",
    buttonSelectedBg: "#FCD34D",
    buttonSelectedText: "#1C1102",
    isActive: (m, d) => (m === 9 && d >= 29) || (m === 10 && d === 1),
    isPeak: (m, d) => m === 10 && d === 1,
  },
  {
    id: "halloween",
    emoji: "🎃",
    nameUz: "31-Oktabr — Sirli tun (Halloween)",
    greetingUz: "Sirli va sarguzashtli tun! Katalogdagi eng qiziqarli fantastika, triller va mistik kinolarni sinab köring.",
    broadcastTitleUz: "🎃 Sirli tun muborak!",
    broadcastBodyUz:
      "Qiziqarli atmosfera, koinot tutilishi va saralangan fantastik-mistik filmlar bilan unutilmas oqşom tilaymiz.",
    sceneId: "halloween_eclipse",
    buttonOrder: ["danger", "primary", "success"],
    primaryColor: "#F97316",
    secondaryColor: "#9333EA",
    accentColor: "#FBBF24",
    bgColor: "#08040C",
    buttonSelectedBg: "#F97316",
    buttonSelectedText: "#1B0900",
    isActive: (m, d) => m === 10 && d >= 25 && d <= 31,
    isPeak: (m, d) => m === 10 && d === 31,
  },
  {
    id: "constitution_day",
    emoji: "⚖",
    nameUz: "8-Dekabr — Konstitutsiya kuni",
    greetingUz: "Özbekiston Respublikasi Konstitutsiyasi qabul qilingan kun muborak! Adolat va tinçlik hamisha ustuvor bölsin.",
    broadcastTitleUz: "⚖ 8-Dekabr — Konstitutsiya kuni muborak!",
    broadcastBodyUz:
      "Bosh qomusimiz qabul qilingan qutlug‘ sana bilan barcha yurtdoshlarimizni samimiy tabriklaymiz.",
    sceneId: "defenders_honor",
    buttonOrder: ["primary", "success", "danger"],
    primaryColor: "#0284C7",
    secondaryColor: "#16A34A",
    accentColor: "#FACC15",
    bgColor: "#040812",
    buttonSelectedBg: "#FACC15",
    buttonSelectedText: "#0B1628",
    isActive: (m, d) => m === 12 && d >= 6 && d <= 8,
    isPeak: (m, d) => m === 12 && d === 8,
  },
];

const SEASON_META: Record<
  SeasonId,
  {
    nameUz: string;
    emoji: string;
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
    buttonOrder: readonly [TelegramStyleToken, TelegramStyleToken, TelegramStyleToken];
  }
> = {
  winter: {
    nameUz: "Qiş fasli",
    emoji: "❄",
    primary: "#38BDF8",
    secondary: "#6366F1",
    accent: "#E0F2FE",
    bg: "#040711",
    buttonOrder: ["primary", "success", "danger"],
  },
  spring: {
    nameUz: "Bahor fasli",
    emoji: "🌱",
    primary: "#10B981",
    secondary: "#EC4899",
    accent: "#A7F3D0",
    bg: "#040A0D",
    buttonOrder: ["success", "primary", "danger"],
  },
  summer: {
    nameUz: "Yoz fasli",
    emoji: "☀",
    primary: "#F59E0B",
    secondary: "#0EA5E9",
    accent: "#FEF08A",
    bg: "#050710",
    buttonOrder: ["primary", "danger", "success"],
  },
  autumn: {
    nameUz: "Kuz fasli",
    emoji: "🍂",
    primary: "#F97316",
    secondary: "#8B5CF6",
    accent: "#FDBA74",
    bg: "#08060B",
    buttonOrder: ["danger", "primary", "success"],
  },
};

const TELEGRAM_ORDER_VARIANTS: ReadonlyArray<
  readonly [TelegramStyleToken, TelegramStyleToken, TelegramStyleToken]
> = [
  ["primary", "success", "danger"],
  ["success", "primary", "danger"],
  ["primary", "danger", "success"],
  ["danger", "primary", "success"],
  ["success", "danger", "primary"],
  ["danger", "success", "primary"],
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTashkentCalendarDate(dateMs: number = Date.now()): {
  year: number;
  month: number;
  day: number;
  dayOfYear: number;
  dateKey: string;
} {
  const shifted = new Date(dateMs + 5 * 3600_000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const startOfYear = Date.UTC(year, 0, 1);
  const currentDay = Date.UTC(year, month - 1, day);
  const dayOfYear = Math.floor((currentDay - startOfYear) / 86_400_000) + 1;
  const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, dayOfYear, dateKey };
}

export function getSeasonForMonth(month: number): SeasonId {
  if (month === 12 || month === 1 || month === 2) return "winter";
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  return "autumn";
}

export function isValidAtmosphereSceneId(value: unknown): value is AtmosphereSceneId {
  return typeof value === "string" && SCENE_META_MAP.has(value as AtmosphereSceneId);
}

export function resolveDailyAtmosphere(
  dateMs: number = Date.now(),
  sceneOverride?: AtmosphereSceneId
): DailyAtmosphere {
  const cal = getTashkentCalendarDate(dateMs);
  const season = getSeasonForMonth(cal.month);
  const seasonMeta = SEASON_META[season];
  const activeHoliday =
    HOLIDAY_DEFINITIONS.find((h) => h.isActive(cal.month, cal.day)) ?? null;

  const dailySeed = hashString(`${cal.dateKey}|cinerova-v2`);
  const hueShift = (dailySeed % 360) - 180;
  const speedFactor = 0.78 + ((dailySeed >>> 8) % 60) / 100; // 0.78 .. 1.37
  const angleDeg = ((dailySeed >>> 16) % 180) - 90;

  let chosenSceneId: AtmosphereSceneId;
  let isPreviewOverride = false;

  if (sceneOverride && SCENE_META_MAP.has(sceneOverride)) {
    chosenSceneId = sceneOverride;
    isPreviewOverride = true;
  } else if (activeHoliday) {
    chosenSceneId = activeHoliday.sceneId;
  } else if (cal.dayOfYear % 4 === 0) {
    const seasonalPool = SEASON_SCENE_MAP[season];
    chosenSceneId = seasonalPool[(cal.dayOfYear + (dailySeed % 5)) % seasonalPool.length];
  } else {
    chosenSceneId = COSMIC_ROTATION_SCENES[cal.dayOfYear % COSMIC_ROTATION_SCENES.length];
  }

  const sceneMeta = SCENE_META_MAP.get(chosenSceneId) ?? ALL_ATMOSPHERE_SCENES[0];
  const order = activeHoliday
    ? activeHoliday.buttonOrder
    : TELEGRAM_ORDER_VARIANTS[(cal.dayOfYear + (dailySeed % 6)) % TELEGRAM_ORDER_VARIANTS.length];

  const primary = activeHoliday?.primaryColor ?? seasonMeta.primary;
  const secondary = activeHoliday?.secondaryColor ?? seasonMeta.secondary;
  const accent = activeHoliday?.accentColor ?? seasonMeta.accent;
  const bg = activeHoliday?.bgColor ?? seasonMeta.bg;
  const buttonSelectedBg = activeHoliday?.buttonSelectedBg ?? accent;
  const buttonSelectedText = activeHoliday?.buttonSelectedText ?? "#05070B";

  return {
    dateKey: cal.dateKey,
    year: cal.year,
    month: cal.month,
    day: cal.day,
    dayOfYear: cal.dayOfYear,
    season,
    seasonNameUz: seasonMeta.nameUz,
    seasonEmoji: seasonMeta.emoji,
    holiday: activeHoliday
      ? {
          id: activeHoliday.id,
          emoji: activeHoliday.emoji,
          nameUz: activeHoliday.nameUz,
          greetingUz: activeHoliday.greetingUz,
          broadcastTitleUz: activeHoliday.broadcastTitleUz,
          broadcastBodyUz: activeHoliday.broadcastBodyUz,
          isPeakDay: activeHoliday.isPeak(cal.month, cal.day),
        }
      : null,
    sceneId: sceneMeta.id,
    sceneNameUz: sceneMeta.nameUz,
    sceneCategory: sceneMeta.category,
    dailySeed,
    hueShift,
    speedFactor,
    angleDeg,
    isPreviewOverride,
    palette: {
      nameUz: activeHoliday ? activeHoliday.nameUz : `${seasonMeta.nameUz} • ${sceneMeta.nameUz}`,
      primary,
      secondary,
      accent,
      bg,
      buttonBaseBg: primary,
      buttonBaseBorder: secondary,
      buttonBaseText: "#FFFFFF",
      buttonSelectedBg,
      buttonSelectedBorder: accent,
      buttonSelectedText,
      telegramOrder: order,
    },
  };
}

export function formatAtmosphereGreetingHtml(atmosphere: DailyAtmosphere): string {
  if (atmosphere.holiday) {
    return `${atmosphere.holiday.emoji} <b>${atmosphere.holiday.nameUz}</b>\n${atmosphere.holiday.greetingUz}`;
  }
  return `${atmosphere.seasonEmoji} <i>${atmosphere.seasonNameUz} • ${atmosphere.sceneNameUz}</i>`;
}
