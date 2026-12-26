import { GoogleGenAI, ThinkingLevel, Type, type FunctionDeclaration } from "@google/genai";
import { normalizeUzbekForMatch, stripMarkdownArtifacts, toNewUzbek } from "./uzbek.ts";
import {
  addCampaign,
  addCategory,
  addOrUpdateBotTeamMember,
  analyzeSeriesGaps,
  appendAiActionLog,
  appendLog,
  applyAiNormalizedCatalogTitles,
  applyQuickCardUpdateToSettings,
  buildAndSaveDailyReport,
  computePlatformStats,
  deleteBotPage,
  deleteCategory,
  deleteCustomButton,
  deleteMovieById,
  deleteSponsorChannel,
  deleteVipPlan,
  enqueueModeration,
  extendPersonalBot,
  extractSeriesPrefixIfSubtitle,
  extractTitleAndEpisodeHint,
  findCategoryByIdOrName,
  generateNextUniqueMovieCode,
  getAds,
  getAiKillSwitch,
  getAiPermissions,
  getAiSessionMessages,
  getAiSessionTurnByMessageId,
  getAllUsers,
  getBotBehaviors,
  getBotErrors,
  getBotPages,
  getBotSettings,
  getBotTeamMemberByTelegramId,
  getBotTeamMembers,
  getCategories,
  getChannels,
  getConfigSnapshots,
  getCustomButtons,
  getEpisodes,
  getFounderDirectives,
  getTrueFounderUserId,
  getMovieRequests,
  getMovies,
  getPayments,
  getPersonalBots,
  getSozlashBotSummary,
  getTeamMemberByTelegramId,
  getTeamMembers,
  getUserReports,
  getVipPlans,
  getVisibleTeamMembers,
  getWatchHistory,
  grantPremium,
  hasBotStaffPermission,
  hasStaffPermission,
  isAuthorizedFounderId,
  isCartoonOrMultfilmText,
  isKnownSeriesTitle,
  isLockedByFounder,
  isSozlashSessionActive,
  isUserPremium,
  levenshteinDistance,
  logToFile,
  markBotErrorDiagnosis,
  normalizeTitleKey,
  organizeMoviesIntoSeries,
  rebuildBotFromZero,
  updateCategory,
  recordFounderDirective,
  redactFounderMetadataForViewer,
  redactSecrets,
  removeBotTeamMemberById,
  removeFounderDirective,
  renameCategory,
  replaceAdminMember,
  replaceBotAdminMember,
  resolveBotError,
  resolveUserReport,
  revokePremium,
  rollbackConfigSnapshot,
  saveAiSessionMessages,
  saveConfigSnapshot,
  setAiKillSwitch,
  setPersonalBotActive,
  setSozlashSessionActive,
  smartUpsertMovieOrPart,
  suggestNormalizedMovieTitle,
  transferBotOwnership,
  transferOwnership,
  updateBotBehaviors,
  updateBotSettings,
  updatePaymentStatus,
  updateVipPlanDetails,
  upsertAd,
  upsertBotPage,
  upsertCustomButton,
  upsertMovie,
  upsertSponsorChannel,
  upsertVipPlan,
  reorganizeAndCleanCatalog,
  type AiNormalizedTitleItem,
  type CatalogCleanupStats,
  type SozlashRebuildInput,
} from "./database.ts";
import type {
  AdminPermissions,
  AiRolePermissionRule,
  BotBehaviorsConfig,
  BotErrorItem,
  BotPageButton,
  BotPageItem,
  BotSettings,
  ModerationItem,
  MovieItem,
  SeriesGapReport,
  TeamMember,
  TeamRole,
  TitleAnalysisResult,
} from "../src/types/kino.ts";

const MODEL_NAME = "gemini-4-hydrogen";
const SECONDARY_FREE_MODEL = "gemini-3.1-flash-lite";
const IMAGE_GEN_MODEL = "gemini-3.1-flash-lite-image";

export interface GeneratedAiImageResult {
  base64: string;
  mimeType: string;
  caption?: string;
  prompt: string;
}

export function detectImageGenerationIntent(message: string): {
  isImageRequest: boolean;
  prompt: string;
} {
  const trimmed = message.trim();
  if (!trimmed) return { isImageRequest: false, prompt: "" };
  const norm = normalizeUzbekForMatch(trimmed);
  if (
    /(rasmda\s*nima|rasm\s*boyicha\s*(?:kino|top)|rasmni\s*tahlil|skrinshot|screenshot)/i.test(
      norm
    )
  ) {
    return { isImageRequest: false, prompt: "" };
  }
  const hasImageVerb =
    /(?:rasm|surat|poster|afisha|logo|wallpaper|oboi|illustratsiya|illustration).*(?:yarat|chiz|yasab\s*ber|yasash|tuz|tayyorla|generate|draw|create|qilib\s*ber)|(?:yarat|chiz|yasab\s*ber|generate|draw|create)\s+.*?(?:rasm|surat|poster|afisha|logo|wallpaper|illustratsiya|illustration)/i.test(
      norm
    );
  if (!hasImageVerb) return { isImageRequest: false, prompt: "" };
  const cleanedPrompt = trimmed
    .replace(/^\/?(?:img|image|rasm)(?:@\w+)?\s*/i, "")
    .trim();
  return {
    isImageRequest: true,
    prompt: cleanedPrompt || trimmed,
  };
}

export async function generateAiImage(_params: {
  prompt: string;
  aspectRatio?: "1:1" | "2:3" | "3:2" | "3:4" | "4:3" | "4:5" | "5:4" | "9:16" | "16:9" | "21:9";
  referenceImageBase64?: string;
  referenceMimeType?: string;
}): Promise<GeneratedAiImageResult> {
  throw new Error(
    "Kechirasiz, men rasm yarata olmayman. Lekin kinolar qidiriş, katalogni boşqariş yoki savollaringizga javob berişda yordam bera olaman."
  );
}

export interface SmartMediaClassification {
  canonicalTitle: string;
  originalTitle?: string;
  categoryId: string;
  mediaKind: "kino" | "serial" | "multfilm" | "anime" | "drama";
  genre: string;
  year?: number;
  season?: number;
  episodeNumber?: number;
  hasExplicitPart: boolean;
  isLikelySeries: boolean;
  description?: string;
  confidence: "high" | "medium" | "low";
  groundedFromWeb: boolean;
}

const KNOWN_MEDIA_PROFILES: Array<{
  keys: string[];
  canonicalTitle?: string;
  originalTitle?: string;
  mediaKind: "kino" | "serial" | "multfilm" | "anime" | "drama";
  genre: string;
  isLikelySeries: boolean;
  year?: number;
}> = [
  {
    keys: ["qasoskorlar", "qasoskirlor", "qasoskorlo", "qasoskorla", "qasaskorlar", "avengers", "avngers"],
    canonicalTitle: "Qasoskorlar",
    originalTitle: "The Avengers",
    mediaKind: "kino",
    genre: "Fantastika / Ekşn",
    isLikelySeries: false,
  },
  {
    keys: ["aleks", "alex rider", "aleks rayder"],
    canonicalTitle: "Aleks",
    originalTitle: "Alex Rider",
    mediaKind: "serial",
    genre: "Sarguzaşt / Triller",
    isLikelySeries: true,
  },
  {
    keys: ["doktor kim", "doktr kim", "doktrkim", "doctor who"],
    canonicalTitle: "Doktor Kim",
    originalTitle: "Doctor Who",
    mediaKind: "serial",
    genre: "Sarguzaşt fantastika",
    isLikelySeries: true,
  },
  {
    keys: ["yetti qirollik", "a knight of the seven kingdoms", "game of thrones", "taxtlar oyini"],
    mediaKind: "serial",
    genre: "Fentezi / Drama",
    isLikelySeries: true,
  },
  {
    keys: ["kurtlar vadisi", "qashqirlar makoni", "qasqirlar makoni"],
    mediaKind: "serial",
    genre: "Kriminal / Drama",
    isLikelySeries: true,
  },
  {
    keys: ["qora niyat", "yasak elma", "muhtasham yuz yil", "muhtasam yuz yil", "soz", "ertugrul", "kurulus osman"],
    mediaKind: "serial",
    genre: "Drama",
    isLikelySeries: true,
  },
  {
    keys: ["breaking bad", "wednesday", "stranger things", "squid game", "kalmar oyini", "qogoz bino", "money heist", "prison break", "sherlock", "jodugar", "the witcher"],
    mediaKind: "serial",
    genre: "Drama / Triller",
    isLikelySeries: true,
  },
  {
    keys: ["naruto", "attack on titan", "titanga hujum", "one piece", "jujutsu kaisen", "demon slayer", "iblislar qotili", "dragon ball", "death note", "olim daftari", "anime", "tokyo ghoul", "bleach"],
    mediaKind: "anime",
    genre: "Anime / Sarguzaşt",
    isLikelySeries: true,
  },
  {
    keys: ["kung fu panda", "shrek", "srek", "toy story", "oyinchoqlar tarixi", "zootopia", "muzyurak", "frozen", "moana", "madagaskar", "cars", "tachkalar", "buz davri", "ice age", "masha va ayiq", "tom va jerri", "spongebob"],
    mediaKind: "multfilm",
    genre: "Animatsiya / Sarguzaşt",
    isLikelySeries: false,
  },
];

function resolveCategoryIdForMediaKind(
  mediaKind: SmartMediaClassification["mediaKind"],
  isLikelySeries: boolean,
  requestedCategoryId?: string
): string {
  const existingCats = getCategories();
  const findCat = (ids: string[]): string | undefined =>
    existingCats.find((c) => ids.includes(c.id.toLowerCase()) || ids.includes(normalizeUzbekForMatch(c.name)))?.id;

  if (requestedCategoryId && requestedCategoryId !== "auto") {
    if (requestedCategoryId === "multfilm" || mediaKind === "multfilm" || mediaKind === "anime") {
      if (mediaKind === "anime") {
        const animeCat = findCat(["anime"]);
        if (animeCat) return animeCat;
      }
      return "multfilm";
    }
    return requestedCategoryId;
  }

  if (mediaKind === "anime") {
    return findCat(["anime"]) || "multfilm";
  }
  if (mediaKind === "multfilm") {
    return findCat(["multfilm"]) || "multfilm";
  }
  if (mediaKind === "drama") {
    const dramaCat = findCat(["drama"]);
    if (dramaCat) return dramaCat;
    return isLikelySeries ? "serial" : "kino";
  }
  if (mediaKind === "serial" || isLikelySeries) {
    return "serial";
  }
  return "kino";
}

function parseJsonObjectLoose(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence?.[1] ? fence[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function classifyAndNormalizeUploadedMedia(params: {
  rawTitleOrCaption: string;
  fileName?: string;
  requestedCategoryId?: string;
  imageBase64?: string;
  imageMimeType?: string;
  enableWebSearch?: boolean;
}): Promise<SmartMediaClassification> {
  const rawInput = (params.rawTitleOrCaption || params.fileName?.replace(/\.[^.]+$/, "") || "").trim();
  const hint = extractTitleAndEpisodeHint(rawInput);
  const meta = hint.parsedCaption;
  const subSplit = extractSeriesPrefixIfSubtitle(hint.baseTitle || rawInput || "Nomsiz film", getMovies(true));
  const baseTitle = subSplit.prefixTitle || hint.baseTitle || rawInput || "Nomsiz film";
  const normBase = normalizeTitleKey(baseTitle);
  const normCompact = normBase.replace(/\s+/g, "");
  const combinedNorm = normalizeUzbekForMatch(`${rawInput} ${params.fileName || ""} ${meta.genre || ""}`);

  let mediaKind: SmartMediaClassification["mediaKind"] = "kino";
  let genre = meta.genre || "Drama";
  let isLikelySeries = false;
  let canonicalTitle = baseTitle;
  let originalTitle = meta.originalTitle;
  let year = hint.year || meta.year;
  let description = meta.description;
  let groundedFromWeb = false;
  let confidence: SmartMediaClassification["confidence"] = "medium";

  // 1. Offline known profile & cartoon/anime/serial heuristics
  if (/\b(?:anime|animesi|ova)\b/i.test(combinedNorm)) {
    mediaKind = "anime";
    genre = meta.genre || "Anime";
  } else if (isCartoonOrMultfilmText(combinedNorm)) {
    mediaKind = "multfilm";
    genre = meta.genre || "Multfilm / Animatsiya";
  } else if (
    subSplit.matchedKnown ||
    subSplit.matchedExistingSeries ||
    isKnownSeriesTitle(baseTitle) ||
    /\b(?:serial|seriya|fasl|mavsum|dorama|turk\s*serial)\b/i.test(combinedNorm)
  ) {
    mediaKind = "serial";
    isLikelySeries = true;
    confidence =
      subSplit.matchedKnown || subSplit.matchedExistingSeries || isKnownSeriesTitle(baseTitle)
        ? "high"
        : "medium";
  }

  for (const prof of KNOWN_MEDIA_PROFILES) {
    const matched = prof.keys.some(
      (k) => normBase === k || normCompact === k.replace(/\s+/g, "") || normBase.includes(k)
    );
    if (matched) {
      if (prof.canonicalTitle && (prof.keys.includes(normBase) || prof.keys.includes(normCompact))) {
        canonicalTitle = prof.canonicalTitle;
      }
      if (!originalTitle && prof.originalTitle) originalTitle = prof.originalTitle;
      mediaKind = prof.mediaKind;
      isLikelySeries = prof.isLikelySeries;
      if (!meta.genre) genre = prof.genre;
      if (!year && prof.year) year = prof.year;
      confidence = "high";
      break;
    }
  }

  // 2. Live Gemini + Google Search Grounding + Multimodal Poster/Thumbnail Analysis
  const ai = getGeminiClient();
  if (ai && (params.enableWebSearch !== false)) {
    try {
      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (params.imageBase64) {
        parts.push({
          inlineData: {
            mimeType: params.imageMimeType || "image/jpeg",
            data: params.imageBase64,
          },
        });
      }
      const existingCats = getCategories()
        .map((c) => `${c.id} (${c.name})`)
        .join(", ");
      parts.push({
        text: [
          "Sen CINEROVA kino platformasining aqlli katalog-arxitektori va internetdan qidiruvçi AI yordamçisisan.",
          `Kiritilgan matn/sarlavha: "${rawInput}"`,
          params.fileName ? `Fayl nomi: "${params.fileName}"` : "",
          params.requestedCategoryId && params.requestedCategoryId !== "auto"
            ? `Admin tanlagan bölim: "${params.requestedCategoryId}"`
            : "Bölim avtomatik aniqlanadi.",
          `Mavjud kategoriyalar: ${existingCats}`,
          "",
          "Vazifang (Google Search va rasm tahlili orqali tekşir):",
          "1. Agar nom xato/buzib yozilgan bölsa (masalan: 'qasoskırlor' -> 'Qasoskorlar', 'doktr kim' -> 'Doktor Kim', 'interstelar' -> 'Interstellar'), özbekçadagi eng ommaviy töğri rasmiy nomini `canonicalTitle` qilib ber (lekin qism/fasl raqamini sarlavhadan olib taşla!).",
          "2. Asl inglizça/türkça/rusça nomini `originalTitle` ga yoz.",
          "3. Uning haqiqiy turini internetdan aniqlab `mediaKind` ga faqat bittasini qöy: `kino`, `serial`, `multfilm`, `anime` yoki `drama`.",
          "4. Agar u kino bölsa `isLikelySeries: false`, agar köp faslli/qismli serial (masalan Aleks / Alex Rider, Doktor Kim, Kurtlar Vadisi, Dorama) bölsa `isLikelySeries: true` qöy.",
          "5. Janr (`genre`), chiqqan yili (`year`) va qisqa özbekça yangi imloda tavsif (`description`) yoz.",
          "",
          "Faqat bitta JSON obyekt qaytar:",
          '{"canonicalTitle":"...","originalTitle":"...","mediaKind":"kino|serial|multfilm|anime|drama","genre":"...","year":2024,"isLikelySeries":false,"description":"..."}',
        ]
          .filter(Boolean)
          .join("\n"),
      });

      const response = await generateContentWithRetry(
        ai,
        {
          model: MODEL_NAME,
          contents: [{ role: "user", parts }],
          config: {
            tools: [{ googleSearch: {} }],
            temperature: 0.1,
          },
        },
        "media_classify"
      );

      const parsed = parseJsonObjectLoose(response.text || "");
      if (parsed) {
        if (typeof parsed.canonicalTitle === "string" && parsed.canonicalTitle.trim().length >= 2) {
          canonicalTitle = parsed.canonicalTitle
            .replace(/\(?\b\d+\s*[- ]?\s*(?:qism|seriya|fasl|mavsum)\b\)?/gi, "")
            .replace(/\s+/g, " ")
            .trim();
        }
        if (typeof parsed.originalTitle === "string" && parsed.originalTitle.trim()) {
          originalTitle = parsed.originalTitle.trim();
        }
        const mk = String(parsed.mediaKind || "").toLowerCase();
        if (mk === "kino" || mk === "serial" || mk === "multfilm" || mk === "anime" || mk === "drama") {
          mediaKind = mk;
        }
        if (typeof parsed.isLikelySeries === "boolean") {
          isLikelySeries = parsed.isLikelySeries || mediaKind === "serial";
        } else if (mediaKind === "serial") {
          isLikelySeries = true;
        }
        if (typeof parsed.genre === "string" && parsed.genre.trim()) {
          genre = parsed.genre.trim();
        }
        if (typeof parsed.year === "number" && parsed.year >= 1920 && parsed.year <= 2035) {
          year = parsed.year;
        }
        if (!description && typeof parsed.description === "string" && parsed.description.trim()) {
          description = toNewUzbek(parsed.description.trim());
        }
        groundedFromWeb = true;
        confidence = "high";
      }
    } catch (err) {
      logToFile(
        "WARN",
        `[AI:classifyAndNormalizeUploadedMedia] ${redactSecrets(err instanceof Error ? err.message : String(err))}`
      );
    }
  }

  const categoryId = resolveCategoryIdForMediaKind(
    mediaKind,
    isLikelySeries,
    params.requestedCategoryId
  );

  return {
    canonicalTitle,
    originalTitle,
    categoryId,
    mediaKind,
    genre,
    year,
    season: hint.season,
    episodeNumber: hint.episodeNumber,
    hasExplicitPart: hint.hasExplicitPart,
    isLikelySeries,
    description,
    confidence,
    groundedFromWeb,
  };
}

const NEW_UZBEK_ORTHOGRAPHY_RULE =
  "YOZUV STANDARTI: Barcha javoblar, xabarlar, sarlavhalar va tugma matnlarini QAT’IY ravishda YANGI TAHRIRDAGI ÖZBEK LOTIN ALIFBOSIDA yozing: «sh» örniga «ş/Ş», «ch» örniga «ç/Ç», «o‘» örniga «ö/Ö», «g‘» örniga «ğ/Ğ» harflarini işlating; tutuq belgisi «’» (masalan: ma’lumot, e’lon, qat’iy, mas’ul) saqlansin.";

const UZ_MONTHS_NEW = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentyabr",
  "oktyabr",
  "noyabr",
  "dekabr",
];
const UZ_WEEKDAYS_NEW = [
  "yakşanba",
  "duşanba",
  "seşanba",
  "çorşanba",
  "payşanba",
  "juma",
  "şanba",
];

export function getLiveTashkentClock(nowMs: number = Date.now()): {
  year: number;
  monthIndex: number;
  monthName: string;
  day: number;
  weekdayName: string;
  hourStr: string;
  minuteStr: string;
  daysToNewYear: number;
  hoursToNewYear: number;
  dateLabelUz: string;
  timeLabelUz: string;
} {
  const shifted = new Date(nowMs + 5 * 3600_000);
  const year = shifted.getUTCFullYear();
  const monthIndex = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  const weekdayName = UZ_WEEKDAYS_NEW[shifted.getUTCDay()] || "duşanba";
  const monthName = UZ_MONTHS_NEW[monthIndex] || "yanvar";
  const hourStr = String(shifted.getUTCHours()).padStart(2, "0");
  const minuteStr = String(shifted.getUTCMinutes()).padStart(2, "0");
  const nextNewYearMs = Date.UTC(year + 1, 0, 1, 0, 0, 0);
  const diffMs = Math.max(0, nextNewYearMs - shifted.getTime());
  const daysToNewYear = Math.floor(diffMs / 86_400_000);
  const hoursToNewYear = Math.floor((diffMs % 86_400_000) / 3_600_000);
  return {
    year,
    monthIndex,
    monthName,
    day,
    weekdayName,
    hourStr,
    minuteStr,
    daysToNewYear,
    hoursToNewYear,
    dateLabelUz: `${year}-yil ${day}-${monthName}, ${weekdayName}`,
    timeLabelUz: `${hourStr}:${minuteStr}`,
  };
}

export function buildLiveTashkentClockContext(nowMs: number = Date.now()): string {
  const c = getLiveTashkentClock(nowMs);
  return `HAQIQIY JONLI SANA VA VAQT (Toşkent, UTC+5): ${c.dateLabelUz}, soat ${c.timeLabelUz}. Yangi ${c.year + 1}-yilga qolgan vaqt: ${c.daysToNewYear} kun ${c.hoursToNewYear} soat. Sana, hafta kuni, soat yoki bayramlargacha qolgan kunlar söralsa, FAQAT şu aniq sanaga tayanib javob bering — heç qaçon eski yoki taxminiy sana yozmang.`;
}

const INTERNAL_TOOL_NAME_REGEX =
  /\b(?:manage_bot_page|manage_bot_behavior|manage_custom_buttons|rebuild_bot_from_zero|manage_vip_plans|manage_categories|manage_founder_locks|manage_personal_bot|delete_movies|update_movie|add_movie|list_movies|organize_series|audit_catalog|search_media_online|send_broadcast|generate_image|resolve_report|approve_payment|reject_payment|grant_premium|revoke_premium|replace_admin|transfer_owner|get_platform_stats|request_settings_update|update_payment_card|resolve_bot_error|check_system_errors|generate_daily_report|manage_channel|manage_bots|create_ad|founder_help|manage_staff|user_catalog_search|open_ai_chat|sozlash_architect_chat|list_movie_requests|list_reports)\b/gi;

function scrubLeakedToolJargon(text: string): string {
  return text
    .replace(/\(\s*(?:snapshot|avtomatik\s+snapshot)\s*\)/gi, "")
    .replace(/`?\b(?:manage_bot_page|manage_bot_behavior|manage_custom_buttons|rebuild_bot_from_zero|manage_vip_plans|manage_categories|manage_founder_locks|manage_personal_bot|delete_movies|update_movie|add_movie|list_movies|organize_series|audit_catalog|search_media_online|send_broadcast|generate_image|resolve_report|approve_payment|reject_payment|grant_premium|revoke_premium|replace_admin|transfer_owner|get_platform_stats|request_settings_update|update_payment_card|resolve_bot_error|check_system_errors|generate_daily_report|manage_channel|manage_bots|create_ad|founder_help|manage_staff|user_catalog_search|open_ai_chat|sozlash_architect_chat|list_movie_requests|list_reports)\b(?:\([^)]*\))?`?/gi, (m) => {
      if (/rebuild_bot_from_zero/i.test(m)) return "bot arxitekturasini yangilash";
      if (/manage_bot_page/i.test(m)) return "maxsus sahifa boshqaruvi";
      if (/manage_bot_behavior/i.test(m)) return "bot xatti-harakati sozlamasi";
      if (/manage_custom_buttons/i.test(m)) return "maxsus tugmalar boshqaruvi";
      if (/manage_vip_plans/i.test(m)) return "tariflar boshqaruvi";
      if (/manage_categories/i.test(m)) return "kategoriyalar boshqaruvi";
      if (/update_payment_card/i.test(m)) return "tölov kartasini yangilash";
      if (/delete_movies|update_movie|add_movie|list_movies/i.test(m)) return "katalog boshqaruvi";
      if (/organize_series|audit_catalog/i.test(m)) return "katalog tartiblash";
      if (/send_broadcast/i.test(m)) return "ommaviy xabar";
      if (/generate_image/i.test(m)) return "rasm yaratish";
      if (INTERNAL_TOOL_NAME_REGEX.test(m)) return "tizim amali";
      return "";
    })
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function finalizeAiReply(role: UnifiedActorRole, text: string): string {
  const safe = stripMarkdownArtifacts(
    scrubLeakedToolJargon(redactFounderMetadataForViewer(role, text))
  );
  const settings = getBotSettings();
  const protectedLiterals: string[] = [];
  if (settings.botName) protectedLiterals.push(settings.botName);
  if (settings.welcomeMessage) protectedLiterals.push(settings.welcomeMessage);
  for (const m of getMovies(true)) {
    if (m.title) protectedLiterals.push(m.title);
    if (m.originalTitle) protectedLiterals.push(m.originalTitle);
  }
  for (const p of getBotPages(false)) {
    if (p.title) protectedLiterals.push(p.title);
    if (p.buttonLabel) protectedLiterals.push(p.buttonLabel);
  }
  return toNewUzbek(safe, protectedLiterals);
}

type BroadcastDispatcher = (params: {
  title: string;
  message: string;
  audience?: "all" | "free" | "vip";
  scope?: "main_bot" | "all_platform";
}) => Promise<{ delivered: number; failed: number; blocked: number }>;

let registeredBroadcastDispatcher: BroadcastDispatcher | null = null;

export function registerAiBroadcastDispatcher(fn: BroadcastDispatcher): void {
  registeredBroadcastDispatcher = fn;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("high demand") ||
    msg.includes("timeout")
  );
}

async function withGeminiTimeout<T>(promise: Promise<T>, ms = 18_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Gemini request timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI["models"]["generateContent"]>[0],
  contextLabel = "unified_ai"
) {
  const effectiveConfig =
    params.model === MODEL_NAME && !params.config?.thinkingConfig
      ? {
          ...(params.config ?? {}),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        }
      : params.config;

  const primaryParams = {
    ...params,
    config: effectiveConfig,
  };

  let lastErr: unknown;
  try {
    return await withGeminiTimeout(ai.models.generateContent(primaryParams), 10_000);
  } catch (err) {
    lastErr = err;
  }

  // If primary free model hit daily quota (429), 503, or >10s stall, fall back immediately to secondary free-tier Gemini model
  if (isTransientGeminiError(lastErr) && params.model === MODEL_NAME) {
    try {
      const { thinkingConfig: _dropThinking, ...restConfig } = (params.config ?? {}) as Record<
        string,
        unknown
      >;
      return await withGeminiTimeout(
        ai.models.generateContent({
          ...params,
          model: SECONDARY_FREE_MODEL,
          config: restConfig as Parameters<GoogleGenAI["models"]["generateContent"]>[0]["config"],
        }),
        12_000
      );
    } catch (err2) {
      lastErr = err2;
    }
  }

  const errMsg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  logToFile("WARN", `[Gemini:${contextLabel}] ${redactSecrets(errMsg)}`);
  throw lastErr;
}

export type UnifiedActorRole = "founder" | "owner" | "admin" | "premium" | "user";

export interface ResolvedActorContext {
  userId: number;
  userName: string;
  role: UnifiedActorRole;
  staffMember: TeamMember | null;
  aiRule: AiRolePermissionRule;
  isPersonalBot?: boolean;
  personalBotId?: string;
}

function checkScopedPerm(ctx: ResolvedActorContext, perm: keyof AdminPermissions): boolean {
  if (ctx.role === "founder" || ctx.role === "owner") return true;
  if (ctx.role !== "admin") return false;
  if (ctx.isPersonalBot && ctx.personalBotId) {
    return hasBotStaffPermission(ctx.userId, perm, ctx.personalBotId);
  }
  return hasStaffPermission(ctx.userId, perm);
}

function getScopedTeam(ctx: ResolvedActorContext): TeamMember[] {
  if (ctx.isPersonalBot && ctx.personalBotId) {
    return getBotTeamMembers(ctx.personalBotId).filter((m) => m.role !== "founder");
  }
  return getVisibleTeamMembers(ctx.role);
}

export function resolveActorContext(
  userId: number,
  fallbackName?: string,
  isPersonalBot = false,
  personalBotId?: string
): ResolvedActorContext {
  const staffMember = isPersonalBot
    ? personalBotId
      ? getBotTeamMemberByTelegramId(personalBotId, userId)
      : null
    : getTeamMemberByTelegramId(userId);
  const allUsers = getAllUsers();
  const userRow = allUsers.find((u) => u.id === userId);
  const userName =
    staffMember?.name ||
    userRow?.firstName ||
    fallbackName ||
    `Foydalanuvchi ${userId}`;

  let role: UnifiedActorRole = "user";
  if (staffMember?.role === "founder") {
    role = isPersonalBot ? "owner" : "founder";
  } else if (staffMember?.role === "owner") {
    role = "owner";
  } else if (staffMember?.role === "admin") {
    role = "admin";
  } else if (isUserPremium(userId)) {
    role = "premium";
  }

  const perms = getAiPermissions();
  const aiRule =
    perms.find((p) => p.role === role) ?? {
      role,
      allowSearch: true,
      allowCatalogSuggest: true,
      allowMovieWrite: role === "founder" || role === "owner" || role === "admin",
      allowTeamManage: role === "founder" || role === "owner",
      allowSettings: role === "founder" || role === "owner",
      allowDiagnostics: role === "founder",
    };

  return {
    userId,
    userName,
    role,
    staffMember:
      isPersonalBot && staffMember?.role === "founder"
        ? { ...staffMember, role: "owner" }
        : staffMember,
    aiRule,
    isPersonalBot,
    personalBotId,
  };
}

// ---------- 1. Smart Title & Metadata Helper (§4.3) ----------

export async function suggestMovieTitleAndMeta(
  rawTitle: string,
  year?: number
): Promise<TitleAnalysisResult> {
  const base = suggestNormalizedMovieTitle(rawTitle, year);
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ...base,
      suggestedGenre:
        base.exactDuplicate?.genre ||
        base.similarMovies[0]?.genre ||
        "Drama, Sarguzasht",
      suggestedDescription:
        base.exactDuplicate?.description ||
        `${base.suggestedTitle} — tomoshabinlar uchun saralangan sifatli film.`,
    };
  }

  try {
    const response = await generateContentWithRetry(
      ai,
      {
        model: MODEL_NAME,
        contents: `Kiritilgan film nomi: "${rawTitle}"${year ? `, chiqarilgan yil: ${year}` : ""}.`,
        config: {
          systemInstruction: [
            "Siz CINEROVA kino katalogi muharririsiz.",
            "Foydalanuvçi kiritgan kino nomidagi imlo xatosini tekşiring, rasmiy töğri nomini, özbekça janrini va 1-2 gaplik qisqa sifatli özbekça tavsifini bering.",
            "Agar nom allaqaçon töğri bölsa, uni özgartirmang.",
            NEW_UZBEK_ORTHOGRAPHY_RULE,
          ].join("\n"),
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              correctedTitle: { type: Type.STRING },
              genre: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ["correctedTitle", "genre", "description"],
          },
        },
      },
      "title_meta"
    );
    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      correctedTitle?: string;
      genre?: string;
      description?: string;
    };
    const aiTitle = parsed.correctedTitle?.trim();
    const effectiveTitle =
      base.wasCorrected || !aiTitle ? base.suggestedTitle : aiTitle;
    const changed =
      effectiveTitle.toLowerCase() !== rawTitle.trim().toLowerCase();

    return {
      ...base,
      suggestedTitle: effectiveTitle,
      wasCorrected: base.wasCorrected || changed,
      suggestedGenre: parsed.genre?.trim() || "Drama",
      suggestedDescription: parsed.description?.trim() || undefined,
      needsConfirmation: base.needsConfirmation || changed,
    };
  } catch {
    return base;
  }
}

// ---------- 2. AI Catalog Audit & Duplicate/Gap Scan ----------

export interface CatalogAuditReport {
  totalMovies: number;
  totalEpisodes: number;
  missingVideoMovies: Array<{ id: string; code: string; title: string }>;
  missingPosterCount: number;
  seriesWithGaps: SeriesGapReport[];
  duplicatePairs: Array<{ a: string; b: string }>;
  summaryText: string;
}

export async function auditCatalogWithAi(): Promise<CatalogAuditReport> {
  const movies = getMovies(true);
  const episodes = getEpisodes(undefined, true);

  const missingVideoMovies: Array<{ id: string; code: string; title: string }> = [];
  let missingPosterCount = 0;
  const seriesWithGaps: SeriesGapReport[] = [];
  const duplicatePairs: Array<{ a: string; b: string }> = [];

  for (const m of movies) {
    if (!m.posterUrl && !m.posterFileId) {
      missingPosterCount += 1;
    }
    if (m.categoryId === "serial") {
      const gap = analyzeSeriesGaps(m.id);
      if (gap.totalEpisodes === 0) {
        missingVideoMovies.push({ id: m.id, code: m.code, title: `${m.title} (qismsiz serial)` });
      }
      if (gap.allMissingCount > 0) {
        seriesWithGaps.push(gap);
      }
    } else if (!m.telegramFileId && !m.videoUrl) {
      missingVideoMovies.push({ id: m.id, code: m.code, title: m.title });
    }
  }

  for (let i = 0; i < movies.length; i++) {
    for (let j = i + 1; j < movies.length; j++) {
      const a = movies[i];
      const b = movies[j];
      const ka = normalizeTitleKey(a.title);
      const kb = normalizeTitleKey(b.title);
      if ((ka === kb && a.year === b.year) || (levenshteinDistance(ka, kb) <= 1 && a.year === b.year)) {
        duplicatePairs.push({
          a: `${a.code} ${a.title} (${a.year})`,
          b: `${b.code} ${b.title} (${b.year})`,
        });
      }
    }
  }

  const lines = [
    `🔎 CINEROVA Katalog Auditi (${movies.length} ta kontent, ${episodes.length} ta qism):`,
    `• Videosiz kontentlar: ${missingVideoMovies.length} ta`,
    `• Postersiz kontentlar: ${missingPosterCount} ta`,
    `• Qism bo‘shlig‘i bor seriallar: ${seriesWithGaps.length} ta`,
    `• Shubhali dublikat juftliklar: ${duplicatePairs.length} ta`,
  ];

  if (seriesWithGaps.length > 0) {
    lines.push("", "📺 Serial bo‘shliqlari:");
    for (const s of seriesWithGaps.slice(0, 5)) {
      const detail = s.seasons
        .filter((se) => se.missingNumbers.length > 0)
        .map((se) => `${se.seasonNumber}-fasl yetishmayotgan: ${se.missingNumbers.join(", ")}`)
        .join("; ");
      lines.push(`• ${s.seriesTitle}: ${detail}`);
    }
  }

  if (duplicatePairs.length > 0) {
    lines.push("", "♻️ O‘xshash/takror filmlar:");
    for (const d of duplicatePairs.slice(0, 5)) {
      lines.push(`• ${d.a}  ↔  ${d.b}`);
    }
  }

  return {
    totalMovies: movies.length,
    totalEpisodes: episodes.length,
    missingVideoMovies: missingVideoMovies.slice(0, 20),
    missingPosterCount,
    seriesWithGaps,
    duplicatePairs,
    summaryText: lines.join("\n"),
  };
}

// ---------- 3. AI Error Diagnosis (§13) ----------

function deterministicErrorDiagnosis(err: BotErrorItem): {
  diagnosis: string;
  suggestedFix: string;
} {
  const msg = `${err.errorCode} ${err.message}`.toLowerCase();
  if (msg.includes("401") || msg.includes("unauthorized") || msg.includes("invalid_token")) {
    return {
      diagnosis:
        "Telegram Bot API tokeni yaroqsiz yoki @BotFather tomonidan bekor qilingan (401 Unauthorized).",
      suggestedFix:
        "1) @BotFather ga kirib yangi token oling.\n2) Shaxsiy botlar bo‘limida yoki .env faylida tokenni yangilang.\n3) Botni qayta ishga tushiring.",
    };
  }
  if (msg.includes("409") || msg.includes("conflict")) {
    return {
      diagnosis:
        "Bir xil bot tokeni bir vaqtning o‘zida ikkita joyda getUpdates yoki webhook bilan ishlamoqda (409 Conflict).",
      suggestedFix:
        "1) Eski server/skript nusxasini to‘xtating.\n2) Webhookni o‘chirib pollingni qaytadan yoqing.",
    };
  }
  if (msg.includes("getchatmember") || msg.includes("chat not found") || msg.includes("403")) {
    return {
      diagnosis:
        "Majburiy obuna kanali tekshiruvida bot kanal admini emas yoki chat_id noto‘g‘ri.",
      suggestedFix:
        "1) Botni majburiy obuna kanaliga Administrator sifatida qo‘shing.\n2) Kanallar bo‘limida @username yoki -100... chat_id ni tekshiring.",
    };
  }
  if (msg.includes("sqlite_busy") || msg.includes("database is locked")) {
    return {
      diagnosis: "SQLite bazasiga bir vaqtda ko‘p yozish so‘rovi tushgan.",
      suggestedFix: "WAL rejimi va busy_timeout yoqilgan; takroriy urinish muammoni hal qiladi.",
    };
  }
  if (msg.includes("429") || msg.includes("too many requests")) {
    return {
      diagnosis: "Telegram yoki Gemini API so‘rov tezligi limiti oshib ketdi (429).",
      suggestedFix: "Ommaviy xabar tezligini pasaytiring va bir necha soniya kuting.",
    };
  }
  return {
    diagnosis: `${err.module} modulida kutilmagan texnik xatolik (${err.errorCode}): ${err.message}`,
    suggestedFix:
      "1) Oxirgi harakatlar jurnalini tekshiring.\n2) Xato yuz bergan konfiguratsiyani snapshot orqali oldingi holatga qaytarib ko‘ring.",
  };
}

export async function diagnoseBotErrorWithAi(
  errorId: string
): Promise<BotErrorItem | null> {
  const err = getBotErrors(100).find((e) => e.id === errorId);
  if (!err) return null;

  const fallback = deterministicErrorDiagnosis(err);
  const ai = getGeminiClient();
  if (!ai) {
    return markBotErrorDiagnosis(errorId, fallback.diagnosis, fallback.suggestedFix);
  }

  try {
    const response = await generateContentWithRetry(
      ai,
      {
        model: MODEL_NAME,
        contents: `Modul: ${err.module}\nXato kodi: ${err.errorCode}\nDaraja: ${err.severity}\nXabar: ${err.message}`,
        config: {
          systemInstruction:
            `Siz senior Telegram bot va SQLite muhandisisiz. Xatoning ehtimoliy sababi va xavfsiz tuzatiş qadamlarini qisqa, aniq özbek tilida bering. ${NEW_UZBEK_ORTHOGRAPHY_RULE}`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosis: { type: Type.STRING },
              suggestedFix: { type: Type.STRING },
            },
            required: ["diagnosis", "suggestedFix"],
          },
        },
      },
      "diagnose_error"
    );
    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      diagnosis?: string;
      suggestedFix?: string;
    };
    return markBotErrorDiagnosis(
      errorId,
      parsed.diagnosis?.trim() || fallback.diagnosis,
      parsed.suggestedFix?.trim() || fallback.suggestedFix
    );
  } catch {
    return markBotErrorDiagnosis(errorId, fallback.diagnosis, fallback.suggestedFix);
  }
}

// ---------- 4. Grounded User Movie Search (Zero Hallucination, §5) ----------

function scoreCatalogMatch(movie: MovieItem, query: string): number {
  const qNorm = normalizeTitleKey(query);
  if (!qNorm) return 0;
  const tokens = qNorm.split(" ").filter((t) => t.length >= 2);
  const titleNorm = normalizeTitleKey(movie.title);
  const origNorm = movie.originalTitle ? normalizeTitleKey(movie.originalTitle) : "";
  const genreNorm = normalizeTitleKey(movie.genre);
  const descNorm = normalizeTitleKey(movie.description);

  let score = 0;
  if (movie.code.toLowerCase() === query.replace(/^#/, "").trim().toLowerCase()) {
    score += 100;
  }
  if (titleNorm === qNorm || (origNorm && origNorm === qNorm)) {
    score += 80;
  }
  if (titleNorm.includes(qNorm) || (origNorm && origNorm.includes(qNorm))) {
    score += 50;
  }
  if (genreNorm.includes(qNorm)) {
    score += 35;
  }

  for (const tok of tokens) {
    if (titleNorm.includes(tok) || origNorm.includes(tok)) {
      score += 18;
    } else if (genreNorm.includes(tok)) {
      score += 14;
    } else if (descNorm.includes(tok)) {
      score += 8;
    } else if (String(movie.year) === tok) {
      score += 10;
    } else if (tok.length >= 4) {
      const titleWords = titleNorm.split(" ");
      for (const tw of titleWords) {
        if (tw.length >= 4 && (tw.startsWith(tok.slice(0, 4)) || levenshteinDistance(tok, tw) <= 2)) {
          score += 12;
          break;
        }
      }
    }
  }

  if (score === 0 && qNorm.length >= 5) {
    const titleWords = titleNorm.split(" ");
    for (const tw of titleWords) {
      if (tw.length >= 4 && levenshteinDistance(qNorm, tw) <= 2) {
        score += 20;
      }
    }
  }

  return score;
}

export interface ReplyContext {
  text?: string;
  caption?: string;
  fromBot?: boolean;
  buttons?: string[];
  messageId?: number;
}

function formatReplyContextBlock(
  replyTo?: ReplyContext,
  userId?: number,
  currentMenu?: string
): string {
  const blocks: string[] = [];
  if (currentMenu?.trim()) {
    blocks.push(`[FOYDALANUVÇI JORIY MENYUSI]: ${currentMenu.trim()}`);
  }
  if (replyTo) {
    const parts: string[] = [];
    if (replyTo.text?.trim()) parts.push(`Matn: ${replyTo.text.trim()}`);
    if (replyTo.caption?.trim()) parts.push(`Tavsif: ${replyTo.caption.trim()}`);
    if (replyTo.buttons && replyTo.buttons.length > 0) {
      parts.push(`Tugmalar: [${replyTo.buttons.join(" | ")}]`);
    }
    if (userId && replyTo.messageId) {
      const remembered = getAiSessionTurnByMessageId(userId, replyTo.messageId);
      if (remembered) {
        parts.push(
          `Xotiradagi yozuv: ${remembered.text}${remembered.menuContext ? ` (Menyu: ${remembered.menuContext})` : ""}`
        );
      }
    }
    if (parts.length > 0) {
      const senderLabel =
        replyTo.fromBot === false ? "Foydalanuvçi xabariga" : "Botning avvalgi xabariga";
      blocks.push(`[ATVET (${senderLabel})]:\n${parts.join("\n")}`);
    }
  }
  return blocks.join("\n\n");
}

function formatUserTurnForHistory(
  cleanMsg: string,
  replyTo?: ReplyContext,
  currentMenu?: string
): string {
  const base = cleanMsg || "[Rasm]";
  const snippet = (replyTo?.text || replyTo?.caption || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const menuTag = currentMenu?.trim() ? `[Menyu: ${currentMenu.trim().slice(0, 60)}] ` : "";
  return snippet ? `${menuTag}[Atvet -> «${snippet}»] ${base}` : `${menuTag}${base}`;
}

async function runUserCatalogAssistant(
  ctx: ResolvedActorContext,
  message: string,
  historyTurns: Array<{ role: "user" | "assistant"; text: string; ts: number }> = [],
  replyTo?: ReplyContext,
  imageBase64?: string,
  imageMimeType?: string,
  openChatMode?: boolean,
  currentMenu?: string
): Promise<{
  reply: string;
  recommendedMovies: MovieItem[];
}> {
  const published = getMovies(false);
  const cleanCode = message.replace(/^#/, "").trim();
  const replyAnchor = [replyTo?.text, replyTo?.caption, ...(replyTo?.buttons || [])]
    .filter(Boolean)
    .join(" ");

  const scored = message
    ? published
        .map((m) => ({ movie: m, score: scoreCatalogMatch(m, message) }))
        .filter((x) => x.score >= 15 || x.movie.code.toLowerCase() === cleanCode.toLowerCase())
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
        .map((x) => x.movie)
    : [];

  // Also inspect replyTo text/caption for referenced movie codes or titles when follow-up message itself has no direct hit
  const replyReferencedMovies: MovieItem[] = [];
  if (replyAnchor) {
    const codeMatches = Array.from(replyAnchor.matchAll(/(?:#|\(|\b)(\d{1,6})\b/g)).map((m) => m[1]);
    for (const c of codeMatches) {
      const hit = published.find((m) => m.code === c);
      if (hit && !replyReferencedMovies.some((x) => x.id === hit.id)) {
        replyReferencedMovies.push(hit);
      }
    }
    if (replyReferencedMovies.length === 0) {
      for (const m of published) {
        if (scoreCatalogMatch(m, replyAnchor) >= 24 && !replyReferencedMovies.some((x) => x.id === m.id)) {
          replyReferencedMovies.push(m);
        }
      }
    }
  }

  const normMsg = normalizeUzbekForMatch(message);
  const isGeneralDiscovery =
    scored.length === 0 &&
    /(tavsiya|eng zo|mashhur|premyera|qaysi kino|korsat|nima bor|barcha|qanday|top)/i.test(
      normMsg
    ) &&
    /(kino|film|serial|multfilm|tomosha|katalog)/i.test(normMsg);

  const wantsCatalogLookup =
    scored.length > 0 ||
    replyReferencedMovies.length > 0 ||
    isGeneralDiscovery ||
    /^\d{1,6}$/.test(cleanCode) ||
    /(kino|film|serial|multfilm|treyler|premyera|janr|kod|tomosha|katalog|qism|fasl)/i.test(
      normMsg
    );

  const history = getWatchHistory(ctx.userId, 5);
  const ai = getGeminiClient();

  if (ai) {
    try {
      const candidateMap = new Map<string, MovieItem>();
      for (const m of [...scored, ...replyReferencedMovies, ...published.slice(0, 25)]) {
        candidateMap.set(m.id, m);
        if (candidateMap.size >= 30) break;
      }
      const catalogList = Array.from(candidateMap.values())
        .map(
          (m) =>
            `Kod: ${m.code} | Nomi: ${m.title} | Kategoriya: ${m.categoryId} | Janr: ${m.genre} | Yil: ${m.year} | Tarif: ${m.accessTier === "vip" ? "Premium" : "Bepul"} | Tavsif: ${m.description}`
        )
        .join("\n");
      const historyNote =
        history.length > 0
          ? `Foydalanuvçi oxirgi körganlari: ${history.map((h) => h.movieTitle).join(", ")}.`
          : "";
      const replyBlock = formatReplyContextBlock(replyTo, ctx.userId, currentMenu);

      const promptText = [
        wantsCatalogLookup && catalogList
          ? `CINEROVA Katalog (faqat kino söralganda foydalaning):\n${catalogList}`
          : "",
        wantsCatalogLookup ? historyNote : "",
        replyBlock,
        `Foydalanuvçi xabari: ${
          message || "Uşbu rasm/skrinşotni tahlil qilib tüşuntirib bering yoki mos kino bölsa toping."
        }`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const userParts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (imageBase64) {
        userParts.push({
          inlineData: {
            mimeType: imageMimeType || "image/jpeg",
            data: imageBase64,
          },
        });
      }
      userParts.push({ text: promptText });

      const contents = [
        ...historyTurns.slice(-24).map((h) => ({
          role: h.role === "assistant" ? ("model" as const) : ("user" as const),
          parts: [{ text: h.text }],
        })),
        { role: "user" as const, parts: userParts },
      ];

      if (openChatMode && !wantsCatalogLookup) {
        const openResp = await generateContentWithRetry(
          ai,
          {
            model: MODEL_NAME,
            contents,
            config: {
              systemInstruction: [
                "Siz CINEROVA platformasining ChatGPT darajasidagi mustaqil fikrlovçi, internetdan jonli malumot qidira oladigan aqlli AI yordamçisisiz.",
                "Foydalanuvçi har qanday mavzuda savol bersa (fan, texnologiya, dasturlaş, kino, serial, anime, drama, tarix, biznes, tarjima, rasm tahlili) — Google Search va öz bilimingizdan foydalanib aniq, jonli, foydali javob bering.",
                "Heç qaçon «katalogda topilmadi» demang. Agar kino/serial haqida söralgan bölsa, uning turi (kino/serial/multfilm/anime/drama), janri va qisqa malumotini ham aniq tüşuntiring.",
                buildLiveTashkentClockContext(),
                NEW_UZBEK_ORTHOGRAPHY_RULE,
              ].join("\n"),
              tools: [{ googleSearch: {} }],
              temperature: 0.4,
            },
          },
          "user_open_chat"
        );
        const rawText = (openResp.text ?? "").trim();
        if (rawText) {
          return {
            reply: rawText,
            recommendedMovies: [],
          };
        }
      }

      const response = await generateContentWithRetry(
        ai,
        {
          model: MODEL_NAME,
          contents,
          config: {
            systemInstruction: [
              "Siz CINEROVA platformasining ChatGPT darajasidagi mustaqil fikrlovçi, aqlli va har tomonlama bilimli AI yordamçisisiz.",
              "1. MUSTAQIL VA ERKIN SAVOL-JAVOB (ChatGPT uslubida): Foydalanuvçi istalgan mavzuda savol bersa (fan, dasturlash, texnologiya, matematika, tarix, biznes, til örganiş, kundalik maslahat, psixologiya, tarjima, inşo/matn yoziş, mantiqiy masala yoki erkin suhbat) — HEÇ QAÇON «katalogimizda topilmadi» demang! Mustaqil fikrlab aniq, mazmunli, jonli va foydali javob bering, recommendedCodes ni böş [] qoldiring.",
              "2. KINO VA KATALOG QIDIRUVI: Faqat foydalanuvçi kino/serial/multfilm/kod/tavsiya sörağandagina Katalog röyxatiga tayaning; katalogda yöq kino nomini yoki soxta kino kodini töqimang. Agar söralgan aniq kino katalogda yöq bölsa, öşandagina katalogda topilmaganini muloyim aytib muqobil taklif bering.",
              "3. ATVET VA SUHBAT KONTEKSTI: Suhbat tarixini va [ATVET] blokini diqqat bilan öqing hamda mantiqiy izçillikni saqlang.",
              "4. RASM TAHLILI: Agar foydalanuvçi rasm yuborgan bölsa, rasm mazmunini aniq tahlil qiling va savolga töliq javob bering.",
              openChatMode
                ? "5. HOZIR MAXSUS ERKIN AI REJIMI FAOL: Foydalanuvçi «🤖 AI Yordamçi» orqali siz bilan bevosita savol-javob qilmoqda."
                : "",
              buildLiveTashkentClockContext(),
              NEW_UZBEK_ORTHOGRAPHY_RULE,
            ]
              .filter(Boolean)
              .join("\n"),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                recommendedCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["reply", "recommendedCodes"],
            },
          },
        },
        "user_catalog"
      );

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        reply?: string;
        recommendedCodes?: string[];
      };
      const codeSet = new Set(
        (parsed.recommendedCodes || []).map((c) => String(c).replace(/^#/, "").trim())
      );
      const verifiedRecs = wantsCatalogLookup
        ? published.filter((m) => codeSet.has(m.code))
        : [];

      if (verifiedRecs.length > 0 || parsed.reply?.trim()) {
        return {
          reply: parsed.reply?.trim() || "Savolingizga javob tayyor:",
          recommendedMovies: verifiedRecs.slice(0, 5),
        };
      }
    } catch {
      // Fall through to deterministic catalog / assistant response
    }
  }

  if (
    replyReferencedMovies.length > 0 &&
    /(kod|haqida|tavsif|batafsil|shuni|shu|buni|qaysi|och|kor|tomosha|nechi|nechchi|janr|yil|ha|qanaqa)/i.test(
      normMsg
    )
  ) {
    const target = replyReferencedMovies[0];
    return {
      reply: `🎬 <b>${target.title}</b> (${target.code})\n🎭 Janr: ${target.genre} · 📅 ${target.year} · 💎 ${target.accessTier === "vip" ? "👑 Premium" : "🆓 Bepul"}\n\n${target.description}\n\nTomoşa qiliş uçun kodni yuboring: <code>${target.code}</code>`,
      recommendedMovies: replyReferencedMovies.slice(0, 3),
    };
  }

  if (scored.length > 0) {
    const lines = scored.map(
      (m) =>
        `• ${m.code} — ${m.title} (${m.year}, ${m.genre}, ${m.accessTier === "vip" ? "👑 Premium" : "Bepul"})`
    );
    return {
      reply: `🎬 Katalogimizdan topilgan mos filmlar:\n\n${lines.join("\n")}\n\nTomoşa qiliş uçun kodni yuboring yoki tugmani bosing.`,
      recommendedMovies: scored,
    };
  }

  if (isGeneralDiscovery && published.length > 0) {
    const top = [...published]
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);
    const lines = top.map((m) => `• ${m.code} — ${m.title} (${m.year}, ${m.genre})`);
    return {
      reply: `🔥 Hozirda platformadagi eng maşhur filmlar:\n\n${lines.join("\n")}`,
      recommendedMovies: top,
    };
  }

  if (!wantsCatalogLookup || openChatMode) {
    if (/^(?:salom|assalom|hi|hello|qalesan|qandaysan)/i.test(normMsg)) {
      return {
        reply:
          "👋 Assalomu alaykum! Men <b>CINEROVA AI Yordamçi</b>man. Istalgan mavzuda savol berişingiz, matn yozdirişingiz yoki maslahat olişingiz mumkin. Qanday savolingiz bor?",
        recommendedMovies: [],
      };
    }
    return {
      reply:
        "🤖 <b>AI Yordamçi</b>: Savolingizni qabul qildim. Hozirça Gemini AI ulanişi vaqtinça band, birozdan söng qayta urinib köring yoki kino qidiriş bölimidan foydalaning.",
      recommendedMovies: [],
    };
  }

  return {
    reply: imageBase64
      ? "Keçirasiz, yuborilgan rasm böyiça katalogimizda mos film topilmadi. Boşqa nom, janr yoki aniq kino kodini yuborib köring."
      : "Keçirasiz, katalogimizda bu sörovga mos kino topilmadi. Boşqa nom, janr yoki aniq kino kodini yuborib köring.",
    recommendedMovies: [],
  };
}

// ---------- 5. Staff & Founder Command Execution (Tool Layer + Moderation Gate) ----------

export interface UnifiedAiResponse {
  reply: string;
  role: UnifiedActorRole;
  recommendedMovies: MovieItem[];
  executedTools: string[];
  pendingModeration?: ModerationItem;
  denied?: boolean;
  sozlashActive?: boolean;
  generatedImage?: {
    base64: string;
    mimeType: string;
    prompt: string;
  };
  showExitAiButton?: boolean;
}

function findUserCandidatesByNameOrUsername(
  nameOrHandle: string,
  viewerRole: string = "founder"
): Array<{
  id: number;
  label: string;
}> {
  const clean = nameOrHandle.trim().replace(/^@/, "").toLowerCase();
  if (!clean) return [];
  const candidates = new Map<number, string>();
  const founderIds = new Set(
    getTeamMembers()
      .filter((m) => m.role === "founder")
      .map((m) => m.telegramUserId)
  );

  for (const u of getAllUsers()) {
    if (viewerRole !== "founder" && (u.role === "founder" || founderIds.has(u.id))) {
      continue;
    }
    const fn = u.firstName.toLowerCase();
    const un = (u.username || "").replace(/^@/, "").toLowerCase();
    if (fn === clean || un === clean || fn.includes(clean) || (un && un.includes(clean))) {
      candidates.set(
        u.id,
        `${u.firstName}${u.username ? ` (${u.username})` : ""} [ID: ${u.id}]`
      );
    }
  }
  for (const t of getVisibleTeamMembers(viewerRole)) {
    const tn = t.name.toLowerCase();
    const un = (t.username || "").replace(/^@/, "").toLowerCase();
    if (tn === clean || un === clean || tn.includes(clean) || (un && un.includes(clean))) {
      candidates.set(
        t.telegramUserId,
        `${t.name} [${t.role.toUpperCase()}, ID: ${t.telegramUserId}]`
      );
    }
  }

  return Array.from(candidates.entries()).map(([id, label]) => ({ id, label }));
}

function parseCodesAndRanges(message: string): {
  range?: { start: number; end: number };
  codes: string[];
} {
  const rangeMatch = message.match(
    /(?:#)?(\d{1,6})\s*(?:dan|[-–—]|\.\.)\s*(?:#)?(\d{1,6})(?:\s*gacha)?/i
  );
  let range: { start: number; end: number } | undefined;
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (Number.isInteger(a) && Number.isInteger(b)) {
      range = { start: Math.min(a, b), end: Math.max(a, b) };
    }
  }
  const matches = Array.from(message.matchAll(/(?:#|\bkod\s*)?(\d{1,6})\b/gi)).map(
    (m) => m[1]
  );
  return {
    range,
    codes: Array.from(new Set(matches)),
  };
}

function resolveMoviesForAction(args: Record<string, unknown>): MovieItem[] {
  const all = getMovies(true);
  const startCode = Number(args.startCode || 0);
  const endCode = Number(args.endCode || 0);
  const explicitCodes = Array.isArray(args.codes)
    ? args.codes.map((c) => String(c).replace(/^#/, "").trim()).filter(Boolean)
    : [];
  const query = typeof args.query === "string" ? args.query.trim() : "";

  if (startCode > 0 && endCode >= startCode) {
    return all.filter((m) => {
      const n = Number(m.code);
      return Number.isInteger(n) && n >= startCode && n <= endCode;
    });
  }

  if (explicitCodes.length > 0) {
    const set = new Set(explicitCodes.map((c) => c.toLowerCase()));
    return all.filter((m) => set.has(m.code.toLowerCase()));
  }

  if (query) {
    return all
      .map((m) => ({ m, sc: scoreCatalogMatch(m, query) }))
      .filter((x) => x.sc >= 18)
      .sort((a, b) => b.sc - a.sc)
      .map((x) => x.m);
  }

  return [];
}

function buildFounderHelpText(ctx: ResolvedActorContext): string {
  const s = computePlatformStats();
  const pendingPay = s.pendingPaymentsCount;
  const openErrors = getBotErrors().filter((e) => e.status !== "resolved").length;
  const openReports = getUserReports().filter((r) => r.status === "open").length;
  const pagesCount = getBotPages(true).length;

  const isFounder = ctx.role === "founder";
  const roleHeader = isFounder
    ? "👑 <b>CINEROVA Erkin AI Boshqaruv Markazi</b>"
    : ctx.role === "owner"
      ? "🛡 <b>CINEROVA Owner Erkin AI Markazi</b>"
      : "🛡 <b>CINEROVA Admin AI Yordamchisi</b>";

  const lines = [
    roleHeader,
    "",
    `Xush kelibsiz, <b>${ctx.userName}</b>! Men xuddi ChatGPT kabi erkin fikrlaydigan va botni real vaqtda boshqaradigan AI arxitektoringizman. Menga nimani yaratish, tahrirlash yoki o‘zgartirish kerakligini oddiy tilda aytsangiz bas — o‘z g‘oyamni qo‘shib darhol bajaraman.`,
    `Hozirgi holat: <b>${s.totalMovies + s.totalSeries + s.totalCartoons + s.totalOther}</b> ta kontent, <b>${s.totalUsers}</b> ta foydalanuvchi, <b>${pagesCount}</b> ta maxsus sahifa, <b>${pendingPay}</b> kutilayotgan to‘lov, <b>${openReports}</b> shikoyat${isFounder ? `, <b>${openErrors}</b> xato` : ""}.`,
    "",
    "✨ <b>Nimalarni erkin buyurishingiz mumkin:</b>",
    "• <b>Bot ichida yangi sahifa va bo‘limlar:</b> «Bot ichida Instagram sahifasini yarat», «Qoidalar va aksiyalar bo‘limini och», «Tugmalarni o‘zgartir»",
    "• <b>Katalog va qismli kinolar:</b> «Kinolar bo‘limiga Interstellar filmini qo‘sh», «2 dan 7 gacha qismlarni serialga birlashtir», «Katalog auditini o‘tkaz»",
  ];

  if (ctx.role === "founder" || ctx.role === "owner") {
    lines.push(
      "• <b>Bot xatti-harakati va menyular:</b> «Kino qo‘shishda katalog menyularini ko‘rsat», «Start tugmasi matnini o‘zgartir», «VIP va Premium tariflarni yangila»",
      "• <b>Jamoa, Owner va Admin almashtirish:</b> «Owner vakolatini ... ga o‘tkaz», «Admin ... o‘rniga ... ni almashtir»",
      "• <b>Noldan bot qurish:</b> «/sozlash» orqali bot arxitekturasini istalgan ko‘rinishga keltirish"
    );
  }
  if (isFounder) {
    lines.push(
      "• <b>Himoyalangan direktivalar:</b> «Himoyalangan buyruqlarni ko‘rsat», «3 kodli kinoni qulfla»"
    );
  }
  return lines.join("\n");
}

function buildLivePlatformContextSnippet(
  viewerRole: UnifiedActorRole,
  personalBotId?: string
): string {
  const s = computePlatformStats();
  const settings = getBotSettings();
  const behaviors = getBotBehaviors();
  const pages = getBotPages(false);
  const customBtns = getCustomButtons("bot-cinerova");
  const vipPlans = getVipPlans();
  const recentMovies = getMovies(true)
    .slice(0, 12)
    .map(
      (m) =>
        `${m.code} | ${m.title.replace(/\s+/g, " ").slice(0, 48)} | ${m.categoryId} | ${m.accessTier} | pub=${m.isPublished !== false}${m.episodesCount ? ` | eps=${m.episodesCount}` : ""}`
    );
  const team = (
    personalBotId
      ? getBotTeamMembers(personalBotId).filter((m) => m.role !== "founder")
      : getVisibleTeamMembers(viewerRole)
  ).map((t) => `${t.name} (${t.role.toUpperCase()}, ID:${t.telegramUserId})`);
  const pendingPays = getPayments()
    .filter((p) => p.status === "pending")
    .slice(0, 5)
    .map((p) => `${p.id}: ${p.userName} (${p.amountUzs} so‘m)`);
  const cats = getCategories().map((c) => `${c.id}(${c.name})`);
  const locks =
    !personalBotId && viewerRole === "founder"
      ? getFounderDirectives()
          .slice(0, 12)
          .map((d) => `${d.scopeKey}: ${d.directiveText}`)
      : [];

  return [
    buildLiveTashkentClockContext(),
    `Bot: ${settings.botName} (${settings.botUsername}), Statistika: ${s.totalUsers} foydalanuvçi, ${s.totalMovies} kino, ${s.totalSeries} serial (${s.totalEpisodes} qism), ${s.pendingPaymentsCount} kutilayotgan tölov.`,
    `Kategoriyalar: ${cats.join(", ")}`,
    `Bot içidagi maxsus sahifalar (${pages.length}): ${pages.length > 0 ? pages.map((p) => `${p.slug}(${p.buttonLabel}, ${p.command}, ${p.menuPlacement})`).join(", ") : "yöq"}`,
    `Bot xatti-harakati: kino qo‘shish=${behaviors.movieAddFlow}, avto-guruhlash=${behaviors.autoGroupPartsByTitle}, boshlang‘ich banner=${behaviors.skipWelcomeBanner ? "o‘chirilgan" : "yoqilgan"}, start tugmasi="${behaviors.startButtonText}"`,
    `Maxsus inline tugmalar (${customBtns.length}): ${customBtns.length > 0 ? customBtns.map((b) => `${b.id}:"${b.label}"(${b.actionValue})`).join(", ") : "yöq"}`,
    `Asosiy menyu tugmalari: 🎬 Katalog (Kinolar, Multfilmlar, Seriallar, Boshqa, 🆕 Yangilar, 🔥 Eng maşhurlar) | 🔎 Qidiriş | ❤️ Sevimlilar | 📜 Köriş tarixi | 👑 Premium | 👤 Profil va Aloqa`,
    `VIP va Premium tariflar: ${vipPlans.map((v) => `${v.id}:${v.name}[${v.tier}](${v.priceUzs} söm)`).join(", ")}`,
    `Jamoa: ${team.join(" | ")}`,
    recentMovies.length > 0 ? `Oxirgi kontentlar:\n${recentMovies.join("\n")}` : "Katalog hozirça böş.",
    pendingPays.length > 0 ? `Kutilayotgan tölovlar: ${pendingPays.join("; ")}` : "",
    locks.length > 0 ? `Faol himoyalangan direktivalar:\n${locks.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function buildStaffToolResultAsync(
  ctx: ResolvedActorContext,
  prompt: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<{
  text: string;
  status: "ok" | "denied" | "error" | "pending_confirm";
  pendingModeration?: ModerationItem;
  movies?: MovieItem[];
  generatedImage?: { base64: string; mimeType: string; prompt: string };
}> {
  if (toolName === "generate_image") {
    return {
      status: "denied",
      text: "Kechirasiz, men rasm yarata olmayman. Lekin kinolar qidiriş, katalogni boşqariş yoki savollaringizga javob berişda yordam bera olaman.",
    };
  }

  if (toolName === "search_media_online") {
    const query = String(args.query || prompt || "").trim();
    if (!query) {
      return { status: "error", text: "Qidirish uchun film yoki serial nomini kiriting." };
    }
    const info = await classifyAndNormalizeUploadedMedia({
      rawTitleOrCaption: query,
      enableWebSearch: true,
    });
    return {
      status: "ok",
      text: [
        `🌐 <b>${info.canonicalTitle}</b>${info.originalTitle ? ` (${info.originalTitle})` : ""}`,
        `📂 Turi: <b>${info.mediaKind.toUpperCase()}</b> → Tavsiya etilgan bölim: <b>${info.categoryId}</b>`,
        `🎭 Janr: <b>${info.genre}</b>${info.year ? ` · 📅 ${info.year}` : ""}`,
        info.isLikelySeries ? "📺 Bu kontent aslida ko‘p qismli <b>serial</b> turiga kiradi." : "",
        info.description ? `\n${info.description}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  if (toolName === "audit_catalog") {
    const audit = await auditCatalogWithAi();
    return { status: "ok", text: audit.summaryText };
  }

  if (toolName === "send_broadcast") {
    const isFounder = ctx.role === "founder";
    const isOwner = ctx.role === "owner";
    const isAdmin = ctx.role === "admin";
    if (isAdmin && !checkScopedPerm(ctx, "can_broadcast")) {
      return { status: "denied", text: "🔒 Sizda ommaviy xabar yuborish ruxsati yo‘q." };
    }
    if (!isFounder && !isOwner && !isAdmin) {
      return { status: "denied", text: "🔒 Ommaviy xabar faqat xodimlar uchun." };
    }
    const body = String(args.message || "").trim();
    if (!body) {
      return {
        status: "error",
        text: "Yuboriladigan xabar matnini kiriting. Masalan: «Barcha foydalanuvchilarga xabar yubor: Yangi premyera yuklandi!»",
      };
    }
    const title = String(args.title || "CINEROVA E’loni").trim();
    const audienceRaw = String(args.audience || "all").toLowerCase();
    const audience: "all" | "free" | "vip" =
      audienceRaw === "vip" ? "vip" : audienceRaw === "free" ? "free" : "all";
    const scopeRaw = String(args.scope || "main_bot").toLowerCase();
    const scope: "main_bot" | "all_platform" =
      scopeRaw === "all_platform" || scopeRaw === "platform" ? "all_platform" : "main_bot";

    if (registeredBroadcastDispatcher) {
      const res = await registeredBroadcastDispatcher({ title, message: body, audience, scope });
      addCampaign({
        title,
        message: body,
        messageType: "text",
        audience,
        status: "sent",
        sentCount: res.delivered,
        failedCount: res.failed,
        blockedCount: res.blocked,
      });
      return {
        status: "ok",
        text: `📢 Ommaviy xabar yuborildi (${scope === "all_platform" ? "Butun platforma" : "Asosiy bot"} · ${audience}):\n✅ Yetkazildi: ${res.delivered}\n🚫 Bloklagan: ${res.blocked}\n⚠️ Xato: ${res.failed}`,
      };
    }

    const camp = addCampaign({
      title,
      message: body,
      messageType: "text",
      audience,
      status: "queued",
      sentCount: 0,
      failedCount: 0,
      blockedCount: 0,
    });
    return {
      status: "ok",
      text: `📢 E’lon navbatga saqlandi (${camp.id}, auditoriya: ${audience}):\n«${body}»`,
    };
  }

  return buildStaffToolResult(ctx, prompt, toolName, args);
}

function buildStaffToolResult(
  ctx: ResolvedActorContext,
  prompt: string,
  toolName: string,
  args: Record<string, unknown>
): {
  text: string;
  status: "ok" | "denied" | "error" | "pending_confirm";
  pendingModeration?: ModerationItem;
  movies?: MovieItem[];
} {
  const isFounder = ctx.role === "founder";
  const isOwner = ctx.role === "owner";
  const isAdmin = ctx.role === "admin";
  const founderId = getTrueFounderUserId();

  // --- Help / Capabilities ---
  if (toolName === "founder_help") {
    return {
      status: "ok",
      text: buildFounderHelpText(ctx),
    };
  }

  // --- Stat ---
  if (toolName === "get_platform_stats") {
    if (!isFounder && !isOwner) {
      return {
        text: "🔒 To‘liq platforma statistikasi faqat Owner uchun ochiq.",
        status: "denied",
      };
    }
    const s = computePlatformStats();
    const openReports = getUserReports().filter((r) => r.status === "open").length;
    const openErrors = getBotErrors().filter((e) => e.status !== "resolved").length;
    return {
      status: "ok",
      text: [
        "📊 CINEROVA Jonli Statistikasi:",
        `• Foydalanuvchilar: ${s.totalUsers} (Bugun: +${s.joinedToday}, Premium: ${s.premiumUsers})`,
        `• Katalog: ${s.totalMovies} kino, ${s.totalSeries} serial (${s.totalEpisodes} qism), ${s.totalCartoons} multfilm`,
        `• Tomoshalar: ${s.totalMovieViews} | To‘lov tushumi: ${s.approvedPaymentsRevenue.toLocaleString("ru-RU")} so‘m`,
        `• Shaxsiy botlar: ${s.activePersonalBotsCount} faol / ${s.expiredPersonalBotsCount} tugagan`,
        `• Ochiq shikoyatlar: ${openReports}${isFounder ? ` | Ochiq tizim xatolari: ${openErrors}` : ""}`,
      ].join("\n"),
    };
  }

  // --- List Movies ---
  if (toolName === "list_movies") {
    const all = getMovies(true);
    const catFilter = typeof args.categoryId === "string" ? args.categoryId.trim().toLowerCase() : "";
    const limit = Math.min(25, Math.max(1, Number(args.limit) || 15));
    const filtered = catFilter
      ? all.filter((m) => m.categoryId.toLowerCase() === catFilter)
      : all;
    if (filtered.length === 0) {
      return {
        status: "ok",
        text: catFilter
          ? `«${catFilter}» kategoriyasida hozircha kontent yo‘q.`
          : "Katalog hozircha bo‘sh.",
      };
    }
    const slice = filtered.slice(0, limit);
    return {
      status: "ok",
      movies: slice.slice(0, 8),
      text: [
        `🎬 Katalogdagi kontentlar (jami ${filtered.length} ta, oxirgi ${slice.length} tasi):`,
        ...slice.map((m) => {
          const mediaMark =
            m.categoryId === "serial"
              ? `📺 ${m.episodesCount || getEpisodes(m.id, true).length} qism`
              : m.telegramFileId || m.videoUrl
                ? "🎥 video bor"
                : "⚠️ videosiz";
          const statusMark = m.isPublished === false ? " · Nofaol" : "";
          const vipMark = m.accessTier === "vip" ? " · 👑" : "";
          return `• ${m.code} — ${m.title.replace(/\s+/g, " ").trim()} (${m.categoryId}, ${m.year}, ${mediaMark}${vipMark}${statusMark})`;
        }),
      ].join("\n"),
    };
  }

  // --- Add Movie (Smart Category & Auto-Grouping) ---
  if (toolName === "add_movie") {
    if (isAdmin && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Sizda kino qo‘shish ruxsati yo‘q." };
    }
    const rawTitle = String(args.title || "").trim();
    if (!rawTitle) {
      return {
        status: "error",
        text: "Yangi film yoki serial nomini kiriting (masalan: «Interstellar» yoki «Yetti qirollik 2-qism»).",
      };
    }
    const catRaw = String(args.categoryId || "kino").trim().toLowerCase();
    const catObj =
      getCategories().find(
        (c) => c.id.toLowerCase() === catRaw || c.name.toLowerCase() === catRaw
      ) || getCategories()[0];
    const catId = catObj?.id || "kino";
    const year = Number(args.year) || undefined;
    const accessTier =
      String(args.accessTier || "free").toLowerCase() === "vip" ? "vip" : "free";

    const smart = smartUpsertMovieOrPart({
      rawTitleOrCaption: rawTitle,
      categoryId: catId,
      genre: typeof args.genre === "string" ? args.genre.trim() : undefined,
      year,
      accessTier,
      description:
        typeof args.description === "string" ? args.description.trim() : undefined,
      durationMin: Number(args.durationMin) || undefined,
      addedById: ctx.userId,
      actorName: isFounder ? "Tizim" : ctx.userName,
    });

    if (isFounder) {
      recordFounderDirective(
        `movie:${smart.movie.id}`,
        `${smart.movie.code} ${smart.movie.title} (${smart.movie.accessTier}) kontenti himoyalangan`,
        {
          code: smart.movie.code,
          accessTier: smart.movie.accessTier,
          isPublished: smart.movie.isPublished,
        }
      );
    }

    if (smart.mode === "episode_added" && smart.episode) {
      return {
        status: "ok",
        movies: [smart.movie],
        text: `✅ «<b>${smart.movie.title}</b>» (${smart.movie.code}) ichiga <b>${smart.episode.season}-fasl ${smart.episode.episodeNumber}-qism</b> (${smart.episode.code}) qo‘shildi!\nEndi katalogda nomini bosganda barcha qismlari tartib bilan chiqadi.`,
      };
    }
    if (smart.mode === "series_created_with_episode" && smart.episode) {
      return {
        status: "ok",
        movies: [smart.movie],
        text: `✅ «<b>${smart.movie.title}</b>» (${smart.movie.code}, bo‘lim: ${catObj?.name || catId}) yaratildi va <b>${smart.episode.episodeNumber}-qism</b> joylandi!`,
      };
    }

    return {
      status: "ok",
      movies: [smart.movie],
      text: `✅ «<b>${smart.movie.title}</b>» (${smart.movie.code}) <b>${catObj?.name || catId}</b> bo‘limiga qo‘shildi (${smart.movie.year}, ${smart.movie.accessTier === "vip" ? "👑 Premium" : "🆓 Bepul"}).`,
    };
  }

  // --- Update Movie ---
  if (toolName === "update_movie") {
    if (isAdmin && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Sizda kinoni tahrirlash ruxsati yo‘q." };
    }

    const codeOrQuery = String(args.code || args.query || "").replace(/^#/, "").trim();
    const all = getMovies(true);
    const target =
      all.find((m) => m.code.toLowerCase() === codeOrQuery.toLowerCase()) ||
      all
        .map((m) => ({ m, sc: scoreCatalogMatch(m, codeOrQuery) }))
        .filter((x) => x.sc >= 20)
        .sort((a, b) => b.sc - a.sc)[0]?.m;

    if (!target) {
      return {
        status: "error",
        text: `❓ Tahrirlash uchun «${codeOrQuery || "?"}» bo‘yicha film topilmadi. Aniq kodni kiriting (masalan: ${all[0]?.code || "1"}).`,
      };
    }

    if (!isFounder && (isLockedByFounder(`movie:${target.id}`) || isLockedByFounder("catalog:global"))) {
      return {
        status: "denied",
        text: `🛡 ${target.code} (${target.title}) tizimning o‘zgarmas yuqori darajadagi direktivasi bilan himoyalangan — uni tahrirlash yoki bekor qilish mumkin emas.`,
      };
    }

    const updated = upsertMovie(
      {
        ...target,
        title: typeof args.newTitle === "string" && args.newTitle.trim() ? args.newTitle.trim() : target.title,
        categoryId:
          typeof args.categoryId === "string" && args.categoryId.trim()
            ? args.categoryId.trim().toLowerCase()
            : target.categoryId,
        genre: typeof args.genre === "string" && args.genre.trim() ? args.genre.trim() : target.genre,
        year: Number(args.year) > 1900 ? Number(args.year) : target.year,
        accessTier:
          args.accessTier === "vip" || args.accessTier === "free"
            ? args.accessTier
            : target.accessTier,
        isPremiere: typeof args.isPremiere === "boolean" ? args.isPremiere : target.isPremiere,
        isPublished: typeof args.isPublished === "boolean" ? args.isPublished : target.isPublished,
      },
      isFounder ? "Tizim" : ctx.userName
    );
    if (isFounder) {
      recordFounderDirective(
        `movie:${updated.id}`,
        `${updated.code} ${updated.title} (${updated.accessTier}, pub=${updated.isPublished !== false}) himoyalangan`,
        { code: updated.code, accessTier: updated.accessTier, isPublished: updated.isPublished }
      );
    }
    return {
      status: "ok",
      movies: [updated],
      text: `✅ Kino yangilandi: <b>${updated.code} — ${updated.title}</b> (${updated.categoryId}, ${updated.accessTier === "vip" ? "👑 Premium" : "🆓 Bepul"}, ${updated.isPublished === false ? "Yashirin" : "Nashr qilingan"})`,
    };
  }

  // --- Delete Movies ---
  if (toolName === "delete_movies") {
    if (isAdmin && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Sizda kino o‘chirish ruxsati yo‘q." };
    }

    const targets = resolveMoviesForAction(args);
    if (targets.length === 0) {
      const sample = getMovies(true)
        .slice(0, 6)
        .map((m) => `${m.code} ${m.title.replace(/\s+/g, " ").trim()}`);
      return {
        status: "error",
        text: [
          "❓ Ko‘rsatilgan kod yoki oraliq bo‘yicha o‘chirish uchun film topilmadi.",
          sample.length > 0
            ? `Hozirgi katalogdagi mavjud kinolar: ${sample.join(" · ")}`
            : "Katalog hozircha bo‘sh.",
        ].join("\n"),
      };
    }

    if (!isFounder) {
      if (isLockedByFounder("catalog:global")) {
        return {
          status: "denied",
          text: "🛡 Katalogdan kontent o‘chirish yuqori darajadagi himoyalangan qoida bilan bloklangan.",
        };
      }
      const lockedTarget = targets.find((m) => isLockedByFounder(`movie:${m.id}`));
      if (lockedTarget) {
        return {
          status: "denied",
          text: `🛡 ${lockedTarget.code} (${lockedTarget.title}) tizimning o‘zgarmas himoyalangan direktivasi bilan qulflangan — uni o‘chirish mumkin emas.`,
        };
      }
    }

    if (targets.length > 25 && !isFounder && !isOwner) {
      const mod = enqueueModeration({
        actionType: "bulk_delete_movies",
        title: `${targets.length} ta kinoni ommaviy o‘chirish`,
        payload: { movieIds: targets.map((t) => t.id) },
        requestedById: ctx.userId,
        requestedByName: ctx.userName,
        targetModule: "movies",
        riskLevel: "critical",
      });
      return {
        status: "pending_confirm",
        pendingModeration: mod,
        text: `⚠️ Tasdiqlash talab etiladi: ${targets.length} ta kinoni o‘chirish so‘rovi tasdiqlash navbatiga yuborildi.`,
      };
    }

    for (const m of targets) {
      deleteMovieById(m.id, isFounder ? "Tizim" : ctx.userName);
    }
    return {
      status: "ok",
      text: [
        `🗑 <b>${targets.length} ta kino katalogdan o‘chirildi</b> (sevimlilar va tarix bilan birga tozalandi):`,
        ...targets.slice(0, 15).map((m) => `• ${m.code} — ${m.title.replace(/\s+/g, " ").trim()}`),
      ].join("\n"),
    };
  }

  // --- Organize Series & Episodes ---
  if (toolName === "organize_series") {
    if (isAdmin && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Sizda serial qismlarini tartiblash ruxsati yo‘q." };
    }

    const targets = resolveMoviesForAction(args);
    if (targets.length === 0) {
      const serials = getMovies(true).filter((m) => m.categoryId === "serial");
      return {
        status: "error",
        text: [
          `❓ «${String(args.query || args.startCode || "")}» bo‘yicha tartibga solish uchun mos kino yoki qismlar topilmadi.`,
          serials.length > 0
            ? `Mavjud seriallar: ${serials.slice(0, 5).map((s) => `${s.code} ${s.title}`).join(", ")}`
            : "Hozircha katalogda alohida serial topilmadi. «Oxirgi kinolarni ko‘rsat» deb tekshirishingiz mumkin.",
        ].join("\n"),
      };
    }

    if (!isFounder) {
      const lockedTarget = targets.find((m) => isLockedByFounder(`movie:${m.id}`));
      if (lockedTarget) {
        return {
          status: "denied",
          text: `🛡 ${lockedTarget.code} (${lockedTarget.title}) tizimning o‘zgarmas direktivasi bilan himoyalangan.`,
        };
      }
    }

    if (targets.length === 1 && targets[0].categoryId === "serial") {
      const rep = analyzeSeriesGaps(targets[0].id);
      const eps = getEpisodes(targets[0].id, true);
      return {
        status: "ok",
        movies: [targets[0]],
        text: [
          `📺 <b>${targets[0].title}</b> (${targets[0].code}) allaqachon serial sifatida tartiblangan (${eps.length} ta qism):`,
          ...rep.seasons.map(
            (s) =>
              `• ${s.title}: yuklangan [${s.presentRanges}] | yetishmayotgan: ${s.missingNumbers.length > 0 ? s.missingNumbers.join(", ") : "yo‘q"}`
          ),
        ].join("\n"),
      };
    }

    const organized = organizeMoviesIntoSeries({
      sourceMovies: targets,
      seriesTitle: typeof args.seriesTitle === "string" ? args.seriesTitle : undefined,
      seasonNumber: Number(args.seasonNumber) || 1,
      actorName: isFounder ? "Tizim" : ctx.userName,
    });
    if (isFounder) {
      recordFounderDirective(
        `movie:${organized.series.id}`,
        `${organized.series.code} ${organized.series.title} seriali tartibi himoyalangan`
      );
    }
    return {
      status: "ok",
      movies: [organized.series],
      text: [
        `✅ <b>${organized.series.title}</b> (${organized.series.code}) seriali tartibga solindi!`,
        `• Jami qismlar: <b>${organized.episodes.length} ta</b> (${organized.episodes.map((e) => `${e.season}x${e.episodeNumber} (${e.code})`).join(", ")})`,
        organized.removedCodes.length > 0
          ? `• Birlashtirilgan eski nusxa kodlari: ${organized.removedCodes.join(", ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  // --- Search ---
  if (toolName === "search_catalog") {
    const q = String(args.query || "").trim();
    const all = getMovies(true);
    const hits = q
      ? all
          .map((m) => ({ m, sc: scoreCatalogMatch(m, q) }))
          .filter((x) => x.sc > 0)
          .sort((a, b) => b.sc - a.sc)
          .slice(0, 6)
          .map((x) => x.m)
      : all.slice(0, 6);
    if (hits.length === 0) {
      return { status: "ok", text: `Katalogda «${q}» bo‘yicha film topilmadi.` };
    }
    return {
      status: "ok",
      movies: hits,
      text: hits
        .map((m) => `• ${m.code} ${m.title.replace(/\s+/g, " ").trim()} (${m.year}, ${m.categoryId}, ${m.isPublished === false ? "Nofaol" : "Faol"})`)
        .join("\n"),
    };
  }

  // --- Series gaps ---
  if (toolName === "analyze_series_gaps") {
    const q = String(args.seriesQuery || "").trim().toLowerCase();
    const seriesList = getMovies(true).filter((m) => m.categoryId === "serial");
    const target =
      seriesList.find(
        (s) =>
          s.code.toLowerCase() === q.replace(/^#/, "") ||
          s.title.toLowerCase().includes(q) ||
          s.id === q
      ) || seriesList[0];
    if (!target) {
      return { status: "ok", text: "Katalogda tekshirish uchun serial topilmadi." };
    }
    const rep = analyzeSeriesGaps(target.id);
    const lines = [
      `📺 ${rep.seriesTitle} — Qismlar tahlili (Jami: ${rep.totalEpisodes} ta):`,
      ...rep.seasons.map(
        (s) =>
          `• ${s.title}: yuklangan [${s.presentRanges}] | yetishmayotgan: ${s.missingNumbers.length > 0 ? s.missingNumbers.join(", ") : "yo‘q"}`
      ),
    ];
    return { status: "ok", text: lines.join("\n") };
  }

  // --- Add / Nest Category ---
  if (toolName === "add_category") {
    if (isAdmin && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Sizda katalog bo‘limi uchun ruxsat yo‘q." };
    }
    if (!ctx.aiRule.allowMovieWrite && !isFounder && !isOwner) {
      return { status: "denied", text: "🔒 Sizning rolingiz uchun AI orqali kategoriya qo‘shish o‘chirilgan." };
    }
    const catName = String(args.name || "").trim();
    if (!catName) {
      return { status: "error", text: "Kategoriya nomini kiriting." };
    }
    const parentArg =
      typeof args.parentId === "string" && args.parentId.trim() ? args.parentId.trim() : undefined;
    const isHidden = Boolean(args.isHidden);
    const existing = findCategoryByIdOrName(catName);
    if (existing && (parentArg !== undefined || typeof args.isHidden === "boolean" || args.description)) {
      const updated = updateCategory(existing.id, {
        parentId: parentArg ?? existing.parentId,
        isHidden: typeof args.isHidden === "boolean" ? args.isHidden : existing.isHidden,
        description: typeof args.description === "string" ? args.description : existing.description,
      });
      if (updated) {
        return {
          status: "ok",
          text: `✅ «${updated.name}» bölimi yangilandi${updated.parentId ? ` («${updated.parentId}» içiga joylandi)` : ""}${updated.isHidden ? " [yaşirin]" : ""}.`,
        };
      }
    }
    const cat = addCategory({
      name: catName,
      description: typeof args.description === "string" ? args.description : undefined,
      parentId: parentArg,
      isHidden,
    });
    return {
      status: "ok",
      text: `✅ Yangi kategoriya qöşildi: «${cat.name}» (ID: ${cat.id})${cat.parentId ? ` → «${cat.parentId}» içiga joylandi` : ""}${cat.isHidden ? " [yaşirin]" : ""}.`,
    };
  }

  // --- List Team (Founder hidden from non-Founders; personal bot scoped to bot_team_members) ---
  if (toolName === "list_team") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 Jamoa ro‘yxati faqat Owner uchun ochiq." };
    }
    const team = getScopedTeam(ctx);
    return {
      status: "ok",
      text: [
        `🛡 ${ctx.isPersonalBot ? "Şaxsiy bot" : "CINEROVA"} Jamoa va Vakolatlar (${team.length} ta xodim):`,
        ...team.map((t) => {
          const perms =
            t.role === "founder" || t.role === "owner"
              ? "To‘liq vakolat"
              : [
                  t.permissions.can_movies ? "kino" : "",
                  t.permissions.can_import ? "import" : "",
                  t.permissions.can_broadcast ? "e’lon" : "",
                  t.permissions.can_ads ? "reklama" : "",
                ]
                  .filter(Boolean)
                  .join(", ") || "ruxsatsiz";
          return `• <b>${t.name}</b> — ${t.role.toUpperCase()} (ID: <code>${t.telegramUserId}</code>, ${perms})`;
        }),
      ].join("\n"),
    };
  }

  // --- Owner Transfer Mode (Owner & Founder can transfer Owner authority) ---
  if (toolName === "transfer_owner") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Owner vakolatini o‘tkazish faqat amaldagi Owner uchun ruxsat etilgan.",
      };
    }

    let targetId = Number(args.targetTelegramUserId || 0);
    let targetName = String(args.targetName || "").trim();
    if (!Number.isInteger(targetId) || targetId <= 0) {
      const candidates = findUserCandidatesByNameOrUsername(targetName, ctx.role);
      if (candidates.length === 1) {
        targetId = candidates[0].id;
      } else if (candidates.length > 1) {
        return {
          status: "error",
          text: `❓ «${targetName}» bo‘yicha bir nechta foydalanuvchi topildi. Aniq Telegram ID kiriting:\n${candidates
            .slice(0, 5)
            .map((c) => `• ${c.label}`)
            .join("\n")}`,
        };
      } else {
        return {
          status: "error",
          text: "Yangi Owner uchun aniq Telegram ID raqami va ismni kiriting (masalan: «Owner vakolatini 777888999 (Jasur) ga o‘tkaz»).",
        };
      }
    }

    if (!targetName) {
      targetName =
        getScopedTeam(ctx).find((m) => m.telegramUserId === targetId)?.name ||
        getAllUsers().find((u) => u.id === targetId)?.firstName ||
        `Owner ${targetId}`;
    }

    try {
      const res =
        ctx.isPersonalBot && ctx.personalBotId
          ? transferBotOwnership(ctx.personalBotId, {
              actorId: ctx.userId,
              actorName: ctx.userName,
              targetTelegramUserId: targetId,
              targetName,
              targetUsername:
                typeof args.targetUsername === "string" ? args.targetUsername : undefined,
            })
          : transferOwnership({
              actorId: ctx.userId,
              actorRole: isFounder ? "founder" : "owner",
              actorName: isFounder ? "Tizim" : ctx.userName,
              fromOwnerTelegramId: args.fromOwnerTelegramId
                ? Number(args.fromOwnerTelegramId)
                : undefined,
              targetTelegramUserId: targetId,
              targetName,
              targetUsername:
                typeof args.targetUsername === "string" ? args.targetUsername : undefined,
              demotePreviousTo: args.demotePreviousTo === "admin" ? "admin" : "user",
            });
      return {
        status: "ok",
        text: [
          `👑 <b>Owner vakolati muvaffaqiyatli o‘tkazildi!</b>`,
          res.previousOwner
            ? `• Oldingi Owner: <b>${res.previousOwner.name}</b> (<code>${res.previousOwner.telegramUserId}</code>)`
            : "",
          `• Yangi Owner: <b>${res.newOwner.name}</b> (<code>${res.newOwner.telegramUserId}</code>)`,
        ]
          .filter(Boolean)
          .join("\n"),
      };
    } catch (err) {
      return {
        status: "denied",
        text: err instanceof Error ? err.message : "Owner vakolatini o‘tkazib bo‘lmadi.",
      };
    }
  }

  // --- Admin Replacement / Swap Mode ---
  if (toolName === "replace_admin") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Admin almashtirish faqat Owner vakolatida.",
      };
    }

    const visibleAdmins = getScopedTeam(ctx).filter((m) => m.role === "admin");
    let oldId = Number(args.oldAdminTelegramUserId || 0);
    const oldQuery = String(args.oldAdminQuery || "").trim().toLowerCase();

    if ((!Number.isInteger(oldId) || oldId <= 0) && oldQuery) {
      const hits = visibleAdmins.filter(
        (a) =>
          a.name.toLowerCase().includes(oldQuery) ||
          (a.username && a.username.toLowerCase().includes(oldQuery))
      );
      if (hits.length === 1) {
        oldId = hits[0].telegramUserId;
      } else if (hits.length > 1) {
        return {
          status: "error",
          text: `❓ «${args.oldAdminQuery}» bo‘yicha bir nechta admin topildi:\n${hits
            .map((h) => `• ${h.name} (ID: ${h.telegramUserId})`)
            .join("\n")}\nAniq Telegram ID kiriting.`,
        };
      }
    }

    if (!Number.isInteger(oldId) || oldId <= 0) {
      return {
        status: "error",
        text:
          visibleAdmins.length > 0
            ? `Qaysi adminni almashtirish kerak? Joriy adminlar:\n${visibleAdmins
                .map((a) => `• ${a.name} (ID: <code>${a.telegramUserId}</code>)`)
                .join("\n")}`
            : "Hozircha almashtirish uchun adminlar mavjud emas.",
      };
    }

    const newId = Number(args.newTelegramUserId || 0);
    let newName = String(args.newName || "").trim();
    if (!Number.isInteger(newId) || newId <= 0) {
      return {
        status: "error",
        text: "Yangi adminning raqamli Telegram ID sini va ismini kiriting.",
      };
    }
    if (!newName) {
      newName =
        getAllUsers().find((u) => u.id === newId)?.firstName ||
        `Admin ${newId}`;
    }

    try {
      const swapped =
        ctx.isPersonalBot && ctx.personalBotId
          ? replaceBotAdminMember(ctx.personalBotId, {
              actorName: ctx.userName,
              oldAdminTelegramUserId: oldId,
              newTelegramUserId: newId,
              newName,
              newUsername:
                typeof args.newUsername === "string" ? args.newUsername : undefined,
            })
          : replaceAdminMember({
              actorId: ctx.userId,
              actorRole: isFounder ? "founder" : "owner",
              actorName: isFounder ? "Tizim" : ctx.userName,
              oldAdminTelegramUserId: oldId,
              newTelegramUserId: newId,
              newName,
              newUsername:
                typeof args.newUsername === "string" ? args.newUsername : undefined,
              inheritPermissions: args.inheritPermissions !== false,
            });
      return {
        status: "ok",
        text: `🔄 <b>Admin muvaffaqiyatli almashtirildi!</b>\n• Chiqarildi: <b>${swapped.removedAdmin.name}</b> (<code>${swapped.removedAdmin.telegramUserId}</code>)\n• Tayinlandi: <b>${swapped.newAdmin.name}</b> (<code>${swapped.newAdmin.telegramUserId}</code>)`,
      };
    } catch (err) {
      return {
        status: "denied",
        text: err instanceof Error ? err.message : "Adminni almashtirib bo‘lmadi.",
      };
    }
  }

  // --- Founder-Only Directive Locks ---
  if (toolName === "manage_founder_locks") {
    if (!isFounder) {
      return {
        status: "denied",
        text: "🛡 Bu buyruq yuqori tizim darajasi bilan cheklangan.",
      };
    }
    const action = String(args.action || "list").toLowerCase();
    if (action === "unlock") {
      const target = String(args.scopeKey || args.query || "").trim();
      const movieByCode = target
        ? getMovies(true).find((m) => m.code === target.replace(/^#/, ""))
        : undefined;
      const scope = movieByCode ? `movie:${movieByCode.id}` : target;
      const removed = scope ? removeFounderDirective(scope) : false;
      return {
        status: removed ? "ok" : "error",
        text: removed
          ? `🔓 Himoya qulfi olib tashlandi: <code>${scope}</code>.`
          : "Ko‘rsatilgan scope/kod bo‘yicha faol qulf topilmadi.",
      };
    }
    if (action === "lock") {
      const raw = String(args.scopeKey || args.query || "").trim();
      const movieByCode = raw
        ? getMovies(true).find(
            (m) =>
              m.code === raw.replace(/^#/, "") ||
              m.title.toLowerCase().includes(raw.toLowerCase())
          )
        : undefined;
      const scope = movieByCode
        ? `movie:${movieByCode.id}`
        : raw || `directive:${Date.now()}`;
      const label =
        String(args.directiveText || "").trim() ||
        (movieByCode
          ? `${movieByCode.code} ${movieByCode.title} kontenti Owner/Admin o‘zgartirishidan qulflangan`
          : `Qulflangan buyruq: ${raw || "global"}`);
      const saved = recordFounderDirective(scope, label);
      return {
        status: "ok",
        text: `🔒 Himoyalangan direktiva saqlandi:\n• Scope: <code>${saved.scopeKey}</code>\n• Tavsif: ${saved.directiveText}\n\nOwner va Adminlar bu buyruqni buza olmaydi.`,
      };
    }
    const list = getFounderDirectives();
    if (list.length === 0) {
      return {
        status: "ok",
        text: "Hozircha alohida himoyalangan Founder direktivalari yo‘q. Har bir Founder buyrug‘i avtomatik ravishda himoyalanadi.",
      };
    }
    return {
      status: "ok",
      text: [
        `🔒 Himoyalangan Founder direktivalari (${list.length} ta):`,
        ...list.slice(0, 15).map((d) => `• <code>${d.scopeKey}</code> — ${d.directiveText}`),
      ].join("\n"),
    };
  }

  // --- Payments ---
  if (toolName === "list_payments") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 To‘lovlar faqat Owner uchun ochiq." };
    }
    const all = getPayments();
    const onlyPending = args.status === "pending";
    const list = onlyPending ? all.filter((p) => p.status === "pending") : all;
    if (list.length === 0) {
      return {
        status: "ok",
        text: onlyPending ? "✅ Hozirda kutilayotgan to‘lovlar yo‘q." : "To‘lovlar tarixi bo‘sh.",
      };
    }
    return {
      status: "ok",
      text: [
        `💳 To‘lovlar ro‘yxati (${list.length} ta):`,
        ...list.slice(0, 12).map(
          (p) =>
            `• <code>${p.id}</code> | ${p.userName} (ID:${p.userId}) | ${p.planName} | ${p.amountUzs.toLocaleString("ru-RU")} so‘m | <b>${p.status}</b>`
        ),
      ].join("\n"),
    };
  }

  if (toolName === "review_payment") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 To‘lovni tasdiqlash faqat Owner vakolatida." };
    }
    const decision = args.decision === "rejected" ? "rejected" : "approved";
    const payIdRaw = String(args.paymentId || "").trim();
    const pending = getPayments().filter((p) => p.status === "pending");
    const target = payIdRaw
      ? getPayments().find((p) => p.id.toLowerCase() === payIdRaw.toLowerCase())
      : pending[0];
    if (!target) {
      return { status: "error", text: "Tasdiqlash yoki rad etish uchun kutilayotgan to‘lov topilmadi." };
    }
    const updated = updatePaymentStatus(target.id, decision, isFounder ? "Tizim" : ctx.userName);
    if (!updated) {
      return { status: "error", text: "To‘lov topilmadi." };
    }
    return {
      status: "ok",
      text:
        decision === "approved"
          ? `✅ To‘lov <code>${updated.id}</code> tasdiqlandi! ${updated.userName} (ID:${updated.userId}) uchun Premium faollashtirildi.`
          : `❌ To‘lov <code>${updated.id}</code> rad etildi.`,
    };
  }

  // --- Manage Sponsor Channel ---
  if (toolName === "manage_channel") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Majburiy obuna kanallarini faqat Owner boshqarishi mumkin.",
      };
    }
    const username = String(args.username || "").trim();
    const action = String(args.action || (username ? "upsert" : "list")).toLowerCase();
    if (!username || action === "list") {
      const list = getChannels();
      return {
        status: "ok",
        text:
          list.length > 0
            ? [
                `📢 Majburiy obuna kanallari (${list.length} ta):`,
                ...list.map((c) => `• ${c.name} (${c.username}) — ${c.isActive ? "Faol" : "Nofaol"}`),
              ].join("\n")
            : "Majburiy obuna kanallari hozircha yo‘q.",
      };
    }
    const normalizedHandle = `@${username.replace(/^@/, "").toLowerCase()}`;
    const existingCh = getChannels().find(
      (c) =>
        c.username.toLowerCase() === normalizedHandle ||
        c.id === username
    );
    if (
      !isFounder &&
      existingCh &&
      (isLockedByFounder(`channel:${existingCh.id}`) ||
        isLockedByFounder(`channel:${existingCh.username.toLowerCase()}`))
    ) {
      return {
        status: "denied",
        text: `🛡 ${existingCh.username} kanali tizimning o‘zgarmas direktivasi bilan himoyalangan — uni o‘zgartirish yoki o‘chirish mumkin emas.`,
      };
    }

    if (action === "delete" || action === "remove") {
      if (!existingCh) {
        return { status: "error", text: `«${username}» nomli obuna kanali topilmadi.` };
      }
      deleteSponsorChannel(existingCh.id, isFounder ? "Tizim" : ctx.userName);
      return {
        status: "ok",
        text: `🗑 Majburiy obuna kanali o‘chirildi: ${existingCh.name} (${existingCh.username}).`,
      };
    }
    const ch = upsertSponsorChannel({
      name: String(args.name || username.replace(/^@/, "")),
      username,
      isActive: args.isActive !== false,
      actorName: isFounder ? "Tizim" : ctx.userName,
    });
    if (isFounder) {
      recordFounderDirective(
        `channel:${ch.id}`,
        `${ch.username} majburiy obuna kanali himoyalangan`
      );
      recordFounderDirective(
        `channel:${ch.username.toLowerCase()}`,
        `${ch.username} majburiy obuna kanali himoyalangan`
      );
    }
    return {
      status: "ok",
      text: `✅ Majburiy obuna kanali saqlandi: ${ch.name} (${ch.username}).`,
    };
  }

  // --- Grant / Revoke Premium ---
  if (toolName === "grant_premium") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Foydalanuvchiga Premium berish vakolati faqat Ownerga tegishli.",
      };
    }
    const targetId = Number(args.telegramUserId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return {
        status: "error",
        text: "Premium berish uchun foydalanuvchining aniq raqamli Telegram ID sini kiriting.",
      };
    }
    const revoke = Boolean(args.revoke);
    if (revoke) {
      revokePremium(targetId, isFounder ? "Tizim" : ctx.userName);
      return {
        status: "ok",
        text: `✅ ID ${targetId} foydalanuvchidan Premium bekor qilindi.`,
      };
    }
    const planId = String(args.planId || "vip-30");
    const exp = grantPremium(targetId, planId, isFounder ? "Tizim" : ctx.userName, true);
    return {
      status: "ok",
      text: `👑 ID ${targetId} foydalanuvchiga Premium (${planId}) faollashtirildi (${new Date(exp).toLocaleDateString("uz-UZ")} gacha).`,
    };
  }

  // --- Ads ---
  if (toolName === "list_ads") {
    if (isAdmin && !checkScopedPerm(ctx, "can_ads")) {
      return { status: "denied", text: "🔒 Sizda reklama bo‘limi ruxsati yo‘q." };
    }
    const ads = getAds();
    if (ads.length === 0) {
      return { status: "ok", text: "Hozircha reklama kampaniyalari yo‘q." };
    }
    return {
      status: "ok",
      text: [
        `📣 Reklamalar (${ads.length} ta):`,
        ...ads.slice(0, 10).map(
          (a) =>
            `• <b>${a.title}</b> (${a.adType}) — ${a.isActive ? "Faol" : "Nofaol"} · ${a.impressions} ko‘rish / ${a.clicks} bosish`
        ),
      ].join("\n"),
    };
  }

  if (toolName === "create_ad") {
    if (isAdmin && !checkScopedPerm(ctx, "can_ads")) {
      return { status: "denied", text: "🔒 Sizda reklama boshqaruvi ruxsati yo‘q." };
    }
    const title = String(args.title || "").trim();
    const text = String(args.text || title).trim();
    if (!title) {
      return { status: "error", text: "Reklama sarlavhasi kerak." };
    }
    const ad = upsertAd(
      {
        title,
        text,
        adType: args.targetChannel ? "channel_ad" : "text_only",
        targetChannel: typeof args.targetChannel === "string" ? args.targetChannel : undefined,
        isActive: true,
        createdBy: isFounder ? "Tizim" : ctx.userName,
      },
      isFounder ? "Tizim" : ctx.userName
    );
    if (isFounder) {
      recordFounderDirective(`ad:${ad.id}`, `Reklama «${ad.title}» himoyalangan`);
    }
    return {
      status: "ok",
      text: `📢 Yangi reklama saqlandi: «${ad.title}» (${ad.adType}).`,
    };
  }

  // --- Personal Bots ---
  if (toolName === "manage_bots") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 Shaxsiy botlar boshqaruvi faqat Owner uchun." };
    }
    const bots = getPersonalBots();
    const action = String(args.action || "list").toLowerCase();
    const query = String(args.botQuery || "").trim().replace(/^@/, "").toLowerCase();
    if (action === "list" || !query) {
      if (bots.length === 0) {
        return { status: "ok", text: "Hozircha shaxsiy botlar ulanmagan." };
      }
      return {
        status: "ok",
        text: [
          `🤖 Shaxsiy kino botlar (${bots.length} ta):`,
          ...bots.map(
            (b) =>
              `• <b>${b.botUsername}</b> (${b.botName}) — ${b.isActive ? "Faol" : "To‘xtatilgan"} · Egasi: ${redactFounderMetadataForViewer(ctx.role, b.ownerName)} · Muddat: ${new Date(b.expiresAt).toLocaleDateString("uz-UZ")}`
          ),
        ].join("\n"),
      };
    }

    const target = bots.find(
      (b) =>
        b.id.toLowerCase() === query ||
        b.botUsername.replace(/^@/, "").toLowerCase().includes(query) ||
        b.botName.toLowerCase().includes(query)
    );
    if (!target) {
      return { status: "error", text: `«${args.botQuery}» bo‘yicha shaxsiy bot topilmadi.` };
    }
    if (action === "extend") {
      const days = Math.max(1, Number(args.days) || 90);
      const upd = extendPersonalBot(target.id, days, isFounder ? "Tizim" : ctx.userName);
      return {
        status: "ok",
        text: `⏳ <b>${target.botUsername}</b> muddati +${days} kunga uzaytirildi (${upd ? new Date(upd.expiresAt).toLocaleDateString("uz-UZ") : ""} gacha).`,
      };
    }
    const activeNext = action === "activate" ? true : action === "deactivate" ? false : !target.isActive;
    setPersonalBotActive(target.id, ctx.userId, true, activeNext);
    return {
      status: "ok",
      text: `🤖 <b>${target.botUsername}</b> holati o‘zgartirildi: <b>${activeNext ? "Faol" : "To‘xtatilgan"}</b>.`,
    };
  }

  // --- User Reports & Movie Requests ---
  if (toolName === "list_reports") {
    if (!isFounder && !isOwner && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Shikoyatlarni ko‘rish ruxsati yo‘q." };
    }
    const reps = getUserReports(25);
    if (reps.length === 0) {
      return { status: "ok", text: "✅ Hozircha foydalanuvchi shikoyatlari yo‘q." };
    }
    return {
      status: "ok",
      text: [
        `⚠️ Foydalanuvchi shikoyatlari (${reps.length} ta):`,
        ...reps.slice(0, 10).map(
          (r) =>
            `• <code>${r.id}</code> | ${r.userName} (${r.movieCode || r.episodeCode || "—"}) [${r.status}]: ${r.reason}`
        ),
      ].join("\n"),
    };
  }

  if (toolName === "resolve_report") {
    if (!isFounder && !isOwner && !checkScopedPerm(ctx, "can_movies")) {
      return { status: "denied", text: "🔒 Shikoyatni yopish ruxsati yo‘q." };
    }
    const repId = String(args.reportId || "").trim();
    const open = getUserReports(50).filter((r) => r.status === "open");
    const target = repId ? open.find((r) => r.id === repId) : open[0];
    if (!target) {
      return { status: "ok", text: "✅ Hozirda ochiq shikoyatlar qolmagan." };
    }
    resolveUserReport(target.id, "resolved", isFounder ? "Tizim" : ctx.userName);
    return {
      status: "ok",
      text: `✅ Shikoyat <code>${target.id}</code> hal qilindi deb belgilandi.`,
    };
  }

  if (toolName === "list_movie_requests") {
    const reqs = getMovieRequests();
    const pending = reqs.filter((r) => r.status === "pending");
    if (reqs.length === 0) {
      return { status: "ok", text: "Hozircha kino buyurtmalari yo‘q." };
    }
    return {
      status: "ok",
      text: [
        `📝 Kino buyurtmalari (kutilmoqda: ${pending.length} ta / jami: ${reqs.length} ta):`,
        ...reqs.slice(0, 12).map((r) => `• [${r.status}] ${r.userName}: «${r.queryText}»`),
      ].join("\n"),
    };
  }

  // --- High-Risk: Team Assign / Demote (Founder immutable + Disambiguation + Moderation Gate + Stealth) ---
  if (toolName === "request_team_assign") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Jamoa (Admin/Owner) tayinlash faqat Owner vakolatiga kiradi.",
      };
    }

    const desiredRole = String(args.role || "admin").toLowerCase() as TeamRole;
    if (desiredRole === "founder") {
      return {
        status: "denied",
        text: isFounder
          ? "🛡 Xavfsizlik qoidasi: Founder maqomini hech qanday AI buyrug‘i orqali o‘zgartirish yoki boshqaga berish mumkin emas."
          : "🔒 Noto‘g‘ri rol ko‘rsatildi. Faqat Owner yoki Admin tayinlash mumkin.",
      };
    }

    let targetId = Number(args.telegramUserId || 0);
    let targetName = String(args.name || "").trim();

    if (!Number.isInteger(targetId) || targetId <= 0) {
      const candidates = findUserCandidatesByNameOrUsername(targetName, ctx.role);
      if (candidates.length === 1) {
        targetId = candidates[0].id;
      } else if (candidates.length > 1) {
        return {
          status: "error",
          text: `❓ «${targetName}» bo‘yicha bir nechta foydalanuvchi topildi. Iltimos, aniq raqamli Telegram ID bilan tasdiqlang:\n${candidates
            .slice(0, 5)
            .map((c) => `• ${c.label}`)
            .join("\n")}`,
        };
      } else {
        return {
          status: "error",
          text: `❓ «${targetName || "noma’lum"}» ismli foydalanuvchi bazada topilmadi. Iltimos, uning aniq raqamli Telegram ID raqamini kiriting (masalan: 642819201 ni admin tayinla).`,
        };
      }
    }

    const existingMember =
      ctx.isPersonalBot && ctx.personalBotId
        ? getBotTeamMemberByTelegramId(ctx.personalBotId, targetId)
        : getTeamMemberByTelegramId(targetId);
    if (!ctx.isPersonalBot && (existingMember?.role === "founder" || (founderId && targetId === founderId))) {
      return {
        status: "denied",
        text: isFounder
          ? "🛡 Founder vakolati o‘zgarmas! Founder maqomini tushirish yoki o‘zgartirish taqiqlangan."
          : "🛡 Tanlangan foydalanuvchi tizimning himoyalangan darajasida — uni o‘zgartirish mumkin emas.",
      };
    }

    if (!ctx.isPersonalBot && !isFounder && isLockedByFounder(`team:${targetId}`)) {
      return {
        status: "denied",
        text: "🛡 Ushbu xodim lavozimi yuqori darajadagi himoyalangan direktiva bilan qulflangan.",
      };
    }

    if (!targetName) {
      targetName =
        existingMember?.name ||
        getAllUsers().find((u) => u.id === targetId)?.firstName ||
        `Xodim ${targetId}`;
    }

    const mod = enqueueModeration({
      actionType: "team_assign",
      title: `${targetName} (ID: ${targetId}) -> ${desiredRole.toUpperCase()} tayinlash`,
      payload: {
        botId: ctx.isPersonalBot && ctx.personalBotId ? ctx.personalBotId : undefined,
        telegramUserId: targetId,
        name: targetName,
        role: desiredRole,
        permissions: args.permissions || {
          can_movies: true,
          can_import: true,
          can_broadcast: desiredRole === "owner",
          can_ads: desiredRole === "owner",
        },
      },
      requestedById: ctx.userId,
      requestedByName: isFounder ? "Tizim" : ctx.userName,
      targetModule: "team",
      riskLevel: "high",
    });

    return {
      status: "pending_confirm",
      pendingModeration: mod,
      text: `⚠️ Tasdiqlash talab etiladi:\n<b>${targetName}</b> (ID: <code>${targetId}</code>) foydalanuvchisiga <b>${desiredRole.toUpperCase()}</b> rolini berish tayyorlandi.\n\nAmalni bajarish uchun tasdiqlang.`,
    };
  }

  // --- High-Risk: Team Remove ---
  if (toolName === "request_team_remove") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Jamoa a’zosini olib tashlash faqat Owner vakolatida.",
      };
    }

    const targetId = Number(args.telegramUserId || 0);
    const targetName = String(args.name || "").trim();
    const visibleTeam = getScopedTeam(ctx);
    let matched: TeamMember | undefined;

    if (targetId > 0) {
      matched = visibleTeam.find((m) => m.telegramUserId === targetId);
    } else if (targetName) {
      const hits = visibleTeam.filter(
        (m) =>
          m.name.toLowerCase().includes(targetName.toLowerCase()) ||
          (m.username && m.username.toLowerCase().includes(targetName.toLowerCase()))
      );
      if (hits.length > 1) {
        return {
          status: "error",
          text: `❓ «${targetName}» bo‘yicha bir nechta xodim topildi:\n${hits.map((h) => `• ${h.name} [${h.role}, ID: ${h.telegramUserId}]`).join("\n")}\nAniq Telegram ID kiriting.`,
        };
      }
      matched = hits[0];
    }

    if (!matched) {
      return {
        status: "error",
        text: "Jamoa ro‘yxatida bunday xodim topilmadi. Aniq Telegram ID kiriting.",
      };
    }

    if (!ctx.isPersonalBot && (matched.role === "founder" || (founderId && matched.telegramUserId === founderId))) {
      return {
        status: "denied",
        text: isFounder
          ? "🛡 Founder hisobini lavozimdan olish yoki o‘chirish qat’iyan taqiqlangan!"
          : "🛡 Tanlangan hisob tizimning himoyalangan darajasida — uni o‘chirish mumkin emas.",
      };
    }

    if (!ctx.isPersonalBot && !isFounder && isLockedByFounder(`team:${matched.telegramUserId}`)) {
      return {
        status: "denied",
        text: "🛡 Ushbu xodim tizimning o‘zgarmas direktivasi bilan himoyalangan.",
      };
    }

    const mod = enqueueModeration({
      actionType: "team_remove",
      title: `${matched.name} (${matched.role.toUpperCase()}, ID: ${matched.telegramUserId}) ni olib tashlash`,
      payload: {
        botId: ctx.isPersonalBot && ctx.personalBotId ? ctx.personalBotId : undefined,
        memberId: matched.id,
        telegramUserId: matched.telegramUserId,
        name: matched.name,
      },
      requestedById: ctx.userId,
      requestedByName: isFounder ? "Tizim" : ctx.userName,
      targetModule: "team",
      riskLevel: "high",
    });

    return {
      status: "pending_confirm",
      pendingModeration: mod,
      text: `⚠️ Tasdiqlash talab etiladi:\n<b>${matched.name}</b> (${matched.role.toUpperCase()}, ID: <code>${matched.telegramUserId}</code>) ni jamoa safidan chiqarish tasdiqlansinmi?`,
    };
  }

  // --- Update Bot Settings (Founder direct + auto-locked; Owner blocked on Founder locks) ---
  if (toolName === "request_settings_update") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Bot sozlamalarini o‘zgartirish faqat Owner uchun ruxsat etilgan.",
      };
    }
    const patch = (args.patch || {}) as Partial<BotSettings>;
    const keys = Object.keys(patch);
    if (keys.length === 0) {
      return {
        status: "error",
        text: "Qaysi sozlamani o‘zgartirish kerakligini aniq yozing (masalan: majburiy obuna yoqilsin, kunlik limit 30 qilinsin).",
      };
    }

    if (!isFounder) {
      if (
        isLockedByFounder("settings:global") ||
        keys.some((k) => isLockedByFounder(`settings:${k}`))
      ) {
        return {
          status: "denied",
          text: "🛡 Ushbu sozlama tizimning o‘zgarmas yuqori darajadagi direktivasi bilan himoyalangan — uni o‘zgartirib bo‘lmaydi.",
        };
      }
      saveConfigSnapshot(ctx.userName, String(args.summary || "Owner AI sozlama yangilashi"));
      updateBotSettings(patch);
      return {
        status: "ok",
        text: `✅ Sozlamalar yangilandi: <code>${JSON.stringify(patch)}</code>`,
      };
    }

    saveConfigSnapshot("Tizim", String(args.summary || "Direktiva oldidan nusxa"));
    updateBotSettings(patch);
    for (const k of keys) {
      recordFounderDirective(
        `settings:${k}`,
        `Sozlama «${k}» = ${JSON.stringify((patch as Record<string, unknown>)[k])} (qulflangan)`,
        (patch as Record<string, unknown>)[k]
      );
    }
    return {
      status: "ok",
      text: `✅ Sozlamalar darhol yangilandi va himoyalandi: <code>${JSON.stringify(patch)}</code>`,
    };
  }

  if (toolName === "update_payment_card") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Tölov kartalarini özgartiriş faqat Owner vakolatida.",
      };
    }
    const rawCardInput = String(args.cardNumber || "").trim();
    const rawCardDigits = rawCardInput.replace(/[^\d]/g, "");
    const holderName = String(args.holderName || "").trim();
    const explicitTypeRaw = String(args.cardType || "").toLowerCase();
    const explicitSlot: "national" | "visa" | undefined =
      explicitTypeRaw === "visa"
        ? "visa"
        : explicitTypeRaw === "national"
          ? "national"
          : undefined;

    saveConfigSnapshot(ctx.userName, "Tölov kartasi AI orqali yangilandi");

    if (rawCardDigits.length >= 12) {
      const combinedRaw = holderName ? `${rawCardInput} ${holderName}` : rawCardInput;
      const synced = applyQuickCardUpdateToSettings(combinedRaw, explicitSlot);
      if (typeof args.isActive === "boolean" && !args.isActive) {
        const toggled = synced.methods.map((m) =>
          m.id === synced.updatedCard.id ? { ...m, isActive: false } : m
        );
        const activeSummary = toggled
          .filter((m) => m.isActive && m.cardNumber)
          .map((m) => `${m.cardNumber}${m.holderName ? ` (${m.holderName})` : ""}`)
          .join(" | ");
        updateBotSettings({
          bankMethods: toggled,
          ...(activeSummary ? { paymentCardInfo: activeSummary } : {}),
        });
      }
      const latest = getBotSettings().bankMethods || synced.methods;
      const lines = latest.map(
        (m) =>
          `• ${m.isActive ? "✅" : "⏸"} <b>${m.label}:</b> <code>${m.cardNumber || "Kiritilmagan"}</code> (${m.holderName || "CINEROVA"})`
      );
      return {
        status: "ok",
        text: `💳 <b>Tölov kartalari yangilandi!</b>\n\n${lines.join("\n")}`,
      };
    }

    const settings = getBotSettings();
    const methods = (settings.bankMethods || []).map((b) => ({ ...b }));
    const targetType: "national" | "visa" =
      explicitTypeRaw === "visa" || /^4|^5[1-5]|^22[2-9]/.test(rawCardDigits)
        ? "visa"
        : "national";
    const toggleActive =
      typeof args.isActive === "boolean" ? args.isActive : undefined;

    const idx = methods.findIndex((m) => m.id === targetType);
    if (idx >= 0) {
      if (rawCardInput) methods[idx].cardNumber = rawCardInput;
      if (holderName) methods[idx].holderName = holderName;
      if (typeof toggleActive === "boolean") methods[idx].isActive = toggleActive;
    }

    const activeSummary = methods
      .filter((m) => m.isActive && m.cardNumber)
      .map((m) => `${m.cardNumber}${m.holderName ? ` (${m.holderName})` : ""}`)
      .join(" | ");

    updateBotSettings({
      bankMethods: methods,
      ...(activeSummary ? { paymentCardInfo: activeSummary } : {}),
    });

    const lines = methods.map(
      (m) =>
        `• ${m.isActive ? "✅" : "⏸"} <b>${m.label}:</b> <code>${m.cardNumber || "Kiritilmagan"}</code> (${m.holderName || "CINEROVA"})`
    );
    return {
      status: "ok",
      text: `💳 <b>Tölov kartalari yangilandi!</b>\n\n${lines.join("\n")}`,
    };
  }

  // --- Feature Proposal (Founder only) ---
  if (toolName === "propose_feature") {
    if (!isFounder) {
      return {
        status: "denied",
        text: "🔒 Yangi tizim funksiyalarini faollashtirish ushbu darajada ruxsat etilmagan.",
      };
    }
    const mod = enqueueModeration({
      actionType: "feature_proposal",
      title: String(args.title || "Yangi platforma funksiyasini faollashtirish"),
      payload: {
        settingKey: args.settingKey,
        settingValue: args.settingValue ?? true,
        botSettingsPatch: args.botSettingsPatch,
        notes: prompt,
      },
      requestedById: ctx.userId,
      requestedByName: ctx.userName,
      targetModule: "features",
      riskLevel: "critical",
    });
    return {
      status: "pending_confirm",
      pendingModeration: mod,
      text: `🚀 Yangi funksiya taklifi tayyorlandi: <b>${mod.title}</b>.\nIshga tushirishdan oldin tasdiqlashingiz kerak.`,
    };
  }

  // --- Daily Report ---
  if (toolName === "generate_daily_report") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 Kunlik hisobot faqat Owner uchun." };
    }
    const rep = buildAndSaveDailyReport();
    return {
      status: "ok",
      text: redactFounderMetadataForViewer(ctx.role, rep.summaryText),
    };
  }

  // --- System Errors & Diagnostics ---
  if (toolName === "check_system_errors") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Tizim xatolari diagnostikasi faqat Owner uchun ochiq.",
      };
    }
    const openErrs = getBotErrors(20).filter((e) => e.status !== "resolved");
    if (openErrs.length === 0) {
      return { status: "ok", text: "✅ Hozirda hal qilinmagan tizim xatolari mavjud emas." };
    }
    return {
      status: "ok",
      text: [
        `🩺 Ochiq tizim xatolari (${openErrs.length} ta):`,
        ...openErrs.slice(0, 6).map(
          (e) =>
            `• <code>${e.id}</code> [${e.severity.toUpperCase()}] ${e.module} (${e.errorCode}): ${redactFounderMetadataForViewer(ctx.role, e.message)}${e.aiDiagnosis ? `\n   AI tahlil: ${e.aiDiagnosis}` : ""}`
        ),
      ].join("\n"),
    };
  }

  if (toolName === "resolve_bot_error") {
    if (!isFounder) {
      return { status: "denied", text: "🔒 Tizim xatolarini yopish yuqori darajadagi himoyalangan amaldir." };
    }
    const errId = String(args.errorId || "").trim();
    const openErrs = getBotErrors(50).filter((e) => e.status !== "resolved");
    if (openErrs.length === 0) {
      return { status: "ok", text: "✅ Ochiq tizim xatolari qolmagan." };
    }
    if (args.resolveAll) {
      for (const e of openErrs) resolveBotError(e.id, ctx.userName);
      return { status: "ok", text: `✅ Barcha ${openErrs.length} ta ochiq tizim xatosi hal qilindi deb belgilandi.` };
    }
    const target = errId ? openErrs.find((e) => e.id === errId) : openErrs[0];
    if (!target) {
      return { status: "error", text: "Ko‘rsatilgan ID bo‘yicha ochiq xato topilmadi." };
    }
    resolveBotError(target.id, ctx.userName);
    return { status: "ok", text: `✅ Tizim xatosi <code>${target.id}</code> hal qilindi deb belgilandi.` };
  }

  // --- Rollback Settings ---
  if (toolName === "rollback_settings") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 Sozlamalarni orqaga qaytarish faqat Owner uchun." };
    }
    if (!isFounder && getFounderDirectives().some((d) => d.scopeKey.startsWith("settings:"))) {
      return {
        status: "denied",
        text: "🛡 Sozlamalar ichida yuqori darajadagi himoyalangan direktiva mavjud — avtomatik orqaga qaytarish bloklangan.",
      };
    }
    const snaps = getConfigSnapshots(5);
    const targetSnap = String(args.snapshotId || snaps[0]?.id || "");
    if (!targetSnap) {
      return { status: "error", text: "Hali saqlangan zaxira nuqtasi mavjud emas." };
    }
    rollbackConfigSnapshot(targetSnap, isFounder ? "Tizim" : ctx.userName);
    return {
      status: "ok",
      text: `♻️ Sozlamalar ${targetSnap} nuqtaga muvaffaqiyatli qaytarildi.`,
    };
  }

  // --- Kill Switch ---
  if (toolName === "kill_switch_off") {
    if (!isFounder) {
      return { status: "denied", text: "🔒 Bu amal tizimning yuqori darajasi bilan cheklangan." };
    }
    setAiKillSwitch(false, "Boshqaruv buyrug‘i orqali vaqtincha to‘xtatildi", "Tizim");
    recordFounderDirective("ai_kill_switch", "AI tizimi vaqtincha o‘chirilgan");
    return {
      status: "ok",
      text: "⏸ AI tizimi vaqtincha to‘xtatildi. Qayta yoqish uchun «AI ni faollashtir» deb yozing.",
    };
  }

  if (toolName === "kill_switch_on") {
    if (!isFounder) {
      return { status: "denied", text: "🔒 Bu amal tizimning yuqori darajasi bilan cheklangan." };
    }
    setAiKillSwitch(true, undefined, "Tizim");
    removeFounderDirective("ai_kill_switch");
    return {
      status: "ok",
      text: "✅ AI tizimi qayta faollashtirildi va ishlashga tayyor.",
    };
  }

  // --- /sozlash AI Bot Architect Full Rebuild ---
  if (toolName === "rebuild_bot_from_zero") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 /sozlash buyrug‘i faqat Owner vakolati bilan AI orqali ishlaydi.",
      };
    }

    try {
      const result = rebuildBotFromZero({
        actorId: ctx.userId,
        actorRole: isFounder ? "founder" : "owner",
        actorName: isFounder ? "Tizim" : ctx.userName,
        resetScope:
          typeof args.resetScope === "string" &&
          ["none", "config_only", "buttons_and_categories", "full_zero"].includes(
            args.resetScope
          )
            ? (args.resetScope as SozlashRebuildInput["resetScope"])
            : "config_only",
        clearCatalog: Boolean(args.clearCatalog),
        clearChannels: Boolean(args.clearChannels),
        clearAds: Boolean(args.clearAds),
        botSettingsPatch:
          args.botSettingsPatch && typeof args.botSettingsPatch === "object"
            ? (args.botSettingsPatch as Partial<BotSettings>)
            : undefined,
        replaceCategories: Boolean(args.replaceCategories),
        categories: Array.isArray(args.categories)
          ? (args.categories as SozlashRebuildInput["categories"])
          : undefined,
        replaceButtons: Boolean(args.replaceButtons),
        customButtons: Array.isArray(args.customButtons)
          ? (args.customButtons as SozlashRebuildInput["customButtons"])
          : undefined,
        replaceChannels: Boolean(args.replaceChannels),
        channels: Array.isArray(args.channels)
          ? (args.channels as SozlashRebuildInput["channels"])
          : undefined,
        replaceVipPlans: Boolean(args.replaceVipPlans),
        vipPlans: Array.isArray(args.vipPlans)
          ? (args.vipPlans as SozlashRebuildInput["vipPlans"])
          : undefined,
        lockArchitecture: isFounder ? Boolean(args.lockArchitecture) : false,
        summaryNote:
          typeof args.summaryNote === "string" && args.summaryNote.trim()
            ? args.summaryNote.trim()
            : `AI /sozlash: ${prompt.slice(0, 90)}`,
      });

      const modeLabel =
        result.resetScope === "full_zero"
          ? "0 dan to‘liq qayta tuzish"
          : result.resetScope === "buttons_and_categories"
            ? "Tugma va kategoriyalarni qayta tuzish"
            : "Konfiguratsiyani qayta sozlash";

      const lines = [
        `🛠 <b>AI /sozlash bajarildi (${modeLabel})!</b>`,
        "",
        `• Bot nomi: <b>${result.botSettings.botName}</b> (${result.botSettings.botUsername})`,
        `• Majburiy obuna: <b>${result.botSettings.requireSubscription ? "Yoqilgan" : "O‘chirilgan"}</b> · Kunlik limit: <b>${result.botSettings.freeDailySearchLimit}</b>`,
        `• Kategoriyalar: <b>${result.categoriesCount} ta</b> · Maxsus tugmalar: <b>${result.customButtonsCount} ta</b>`,
        `• Kanallar: <b>${result.channelsCount} ta</b> · VIP tariflar: <b>${result.vipPlansCount} ta</b>`,
        result.updatedSettingsKeys.length > 0
          ? `• Yangilangan sozlamalar: <code>${result.updatedSettingsKeys.join(", ")}</code>`
          : "",
        result.removedMoviesCount > 0
          ? `• Katalogdan tozalangan filmlar: <b>${result.removedMoviesCount} ta</b>`
          : "",
        result.preservedLockedMoviesCount +
          result.preservedLockedChannelsCount +
          result.preservedLockedAdsCount >
        0
          ? `• Himoyalangan direktiva tufayli saqlab qolingan obyektlar: ${
              result.preservedLockedMoviesCount +
              result.preservedLockedChannelsCount +
              result.preservedLockedAdsCount
            } ta`
          : "",
        result.skippedLockedKeys.length > 0
          ? `• O‘zgartirilmagan himoyalangan sozlamalar: ${result.skippedLockedKeys.join(", ")}`
          : "",
        result.architectureLocked && isFounder
          ? "• 🔒 Bot arxitekturasi yuqori darajada himoyalandi."
          : "",
        `• Zaxira nuqtasi: <code>${result.snapshotId}</code>`,
      ].filter(Boolean);

      return {
        status: "ok",
        text: lines.join("\n"),
      };
    } catch (err) {
      return {
        status: "denied",
        text:
          err instanceof Error
            ? err.message
            : "Botni qayta tuzishda xatolik yuz berdi.",
      };
    }
  }

  if (toolName === "manage_bot_page") {
    if (!isFounder && !isOwner && !isAdmin) {
      return {
        status: "denied",
        text: "🔒 Bot sahifalarini boshqarish faqat vakolatli xodimlar uchun.",
      };
    }

    const action = String(args.action || "upsert").toLowerCase();
    if (action === "list") {
      const pages = getBotPages(false);
      if (pages.length === 0) {
        return {
          status: "ok",
          text: "📄 Hozircha bot ichida maxsus sahifalar yaratilmagan. Menga masalan «Bot ichida Instagram sahifasini yarat» deb yozsangiz, darhol tuzib beraman.",
        };
      }
      return {
        status: "ok",
        text: `📄 <b>Bot ichidagi maxsus sahifalar (${pages.length} ta):</b>\n\n${pages
          .map(
            (p, i) =>
              `${i + 1}. <b>${p.title}</b> (${p.command || `/${p.slug}`}) · Tugma: «${p.buttonLabel}» · Joylashuv: <code>${p.menuPlacement}</code> · ${p.isActive ? "✅ Faol" : "⏸ Nofaol"}`
          )
          .join("\n")}`,
      };
    }

    if (action === "delete" || action === "remove") {
      const target = String(args.slug || args.title || args.query || "").trim();
      if (!target) {
        return { status: "error", text: "Qaysi sahifani o‘chirish kerakligini yozing." };
      }
      try {
        const staffActorRole: TeamRole =
          ctx.role === "founder" || ctx.role === "owner" ? ctx.role : "admin";
        const deleted = deleteBotPage(target, staffActorRole, isFounder ? "Tizim" : ctx.userName);
        if (!deleted) {
          return { status: "error", text: `«${target}» nomli sahifa topilmadi.` };
        }
        return {
          status: "ok",
          text: `🗑 <b>«${deleted.title}»</b> sahifasi (${deleted.command || `/${deleted.slug}`}) botdan o‘chirildi.`,
        };
      } catch (err) {
        return {
          status: "denied",
          text: err instanceof Error ? err.message : "Sahifani o‘chirib bo‘lmadi.",
        };
      }
    }

    const title = String(args.title || "").trim() || "Maxsus sahifa";
    const slug =
      String(args.slug || "")
        .trim()
        .toLowerCase()
        .replace(/^\//, "")
        .replace(/[^a-z0-9_-]+/g, "_") || undefined;
    const buttonLabel = String(args.buttonLabel || "").trim() || title;
    const command = String(args.command || "").trim() || undefined;
    const placementRaw = String(args.menuPlacement || "reply_keyboard");
    const menuPlacement: BotPageItem["menuPlacement"] =
      placementRaw === "inline_start" ||
      placementRaw === "both" ||
      placementRaw === "hidden"
        ? placementRaw
        : "reply_keyboard";

    const contentHtml =
      String(args.contentHtml || "").trim() ||
      [
        `✨ <b>${title}</b>`,
        "",
        "Ushbu bo‘lim CINEROVA boti ichida maxsus yaratildi.",
      ].join("\n");

    const rawButtons = Array.isArray(args.buttons) ? args.buttons : [];
    const buttons: BotPageButton[] = rawButtons
      .map((b): BotPageButton | null => {
        if (!b || typeof b !== "object") return null;
        const obj = b as Record<string, unknown>;
        const label = String(obj.label || "").trim().slice(0, 48);
        const value = String(obj.value || obj.url || "").trim();
        const rawType = String(obj.type || "url").toLowerCase();
        if (!label || !value) return null;
        if (rawType === "url" || /^https?:\/\//i.test(value) || value.startsWith("@")) {
          const safeUrl = value.startsWith("@")
            ? `https://t.me/${value.slice(1)}`
            : value;
          return { label, type: "url", value: safeUrl };
        }
        return { label, type: "callback", value };
      })
      .filter((x): x is BotPageButton => x !== null)
      .slice(0, 8);

    try {
      const staffActorRole: TeamRole =
        ctx.role === "founder" || ctx.role === "owner" ? ctx.role : "admin";
      const saved = upsertBotPage(
        {
          slug,
          title,
          buttonLabel,
          command,
          menuPlacement,
          contentHtml,
          mediaUrl: typeof args.mediaUrl === "string" ? args.mediaUrl : undefined,
          buttons,
          isActive: args.isActive !== false,
        },
        staffActorRole,
        isFounder ? "Tizim" : ctx.userName
      );
      return {
        status: "ok",
        text: [
          `✅ <b>«${saved.title}»</b> sahifasi bot ichida yaratildi va darhol ishga tushirildi!`,
          "",
          `• Buyruq: <code>${saved.command}</code>`,
          `• Menyu tugmasi: <b>${saved.buttonLabel}</b> (<code>${saved.menuPlacement}</code>)`,
          `• Ichki tugmalar: <b>${saved.buttons.length} ta</b>`,
          "",
          "Foydalanuvchilar bot menyusidan yoki buyruq orqali ushbu sahifani hoziroq ochishlari mumkin.",
        ].join("\n"),
      };
    } catch (err) {
      return {
        status: "denied",
        text: err instanceof Error ? err.message : "Sahifani saqlashda xatolik.",
      };
    }
  }

  if (toolName === "manage_bot_behavior") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Botning içki xatti-harakati va oqimlarini özgartiriş faqat Owner yoki yuqori boşqaruv vakolatida.",
      };
    }
    const action = String(args.action || "update").toLowerCase();
    const current = getBotBehaviors();
    if (action === "get" || action === "list") {
      return {
        status: "ok",
        text: [
          "⚙️ <b>Botning joriy xatti-harakat sozlamalari:</b>",
          `• /start kutib oliş banneri: <b>${current.skipWelcomeBanner ? "Öçirilgan (töğridan-töğri menyu)" : "Yoqilgan"}</b>`,
          `• Kino qöşiş oqimi: <code>${current.movieAddFlow}</code>`,
          `• Qismlarni nomi böyiça avto-guruhlaş: <b>${current.autoGroupPartsByTitle ? "Yoqilgan" : "Öçirilgan"}</b>`,
          `• Boşlaş tugmasi: <b>${current.startButtonText}</b>`,
          current.hiddenReplyButtons && current.hiddenReplyButtons.length > 0
            ? `• Yașirilgan menyu tugmalari: <b>${current.hiddenReplyButtons.join(", ")}</b>`
            : "",
          `• Maxsus modullar: <b>${current.customModules.length} ta</b>`,
          current.aiDirectivesNote ? `• AI eslatma: ${current.aiDirectivesNote}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      };
    }

    const patch: Partial<BotBehaviorsConfig> = {};
    if (
      typeof args.movieAddFlow === "string" &&
      ["category_buttons", "direct_upload", "smart_auto"].includes(args.movieAddFlow)
    ) {
      patch.movieAddFlow = args.movieAddFlow as BotBehaviorsConfig["movieAddFlow"];
    }
    if (typeof args.autoGroupPartsByTitle === "boolean") {
      patch.autoGroupPartsByTitle = args.autoGroupPartsByTitle;
    }
    if (typeof args.skipWelcomeBanner === "boolean") {
      patch.skipWelcomeBanner = args.skipWelcomeBanner;
    }
    if (Array.isArray(args.hiddenReplyButtons)) {
      patch.hiddenReplyButtons = args.hiddenReplyButtons
        .map((s) => String(s).trim())
        .filter(Boolean);
    }
    if (Array.isArray(args.hideReplyButtons) || Array.isArray(args.showReplyButtons)) {
      const existingHidden = [...(patch.hiddenReplyButtons ?? current.hiddenReplyButtons ?? [])];
      if (Array.isArray(args.hideReplyButtons)) {
        for (const item of args.hideReplyButtons) {
          const clean = String(item).trim();
          if (
            clean &&
            !existingHidden.some((h) => normalizeUzbekForMatch(h) === normalizeUzbekForMatch(clean))
          ) {
            existingHidden.push(clean);
          }
        }
      }
      if (Array.isArray(args.showReplyButtons)) {
        const toShow = new Set(
          args.showReplyButtons.map((s) => normalizeUzbekForMatch(String(s))).filter(Boolean)
        );
        patch.hiddenReplyButtons = existingHidden.filter(
          (h) => !toShow.has(normalizeUzbekForMatch(h))
        );
      } else {
        patch.hiddenReplyButtons = existingHidden;
      }
    }
    if (typeof args.startButtonText === "string" && args.startButtonText.trim()) {
      patch.startButtonText = args.startButtonText.trim().slice(0, 48);
    }
    if (typeof args.mainMenuHeader === "string" && args.mainMenuHeader.trim()) {
      patch.mainMenuHeader = args.mainMenuHeader.trim();
    }
    if (typeof args.aiDirectivesNote === "string") {
      patch.aiDirectivesNote = args.aiDirectivesNote.trim();
    }
    if (args.buttonOverrides && typeof args.buttonOverrides === "object") {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(args.buttonOverrides as Record<string, unknown>)) {
        if (typeof v === "string" && v.trim()) cleaned[k] = v.trim().slice(0, 48);
      }
      if (Object.keys(cleaned).length > 0) {
        patch.buttonOverrides = cleaned;
      }
    }
    if (args.addOrUpdateModule && typeof args.addOrUpdateModule === "object") {
      const mod = args.addOrUpdateModule as Record<string, unknown>;
      const modName = String(mod.name || "").trim();
      const modId =
        String(mod.id || modName)
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, "_") || `mod_${Date.now()}`;
      if (modName) {
        const nextList = current.customModules.filter((m) => m.id !== modId);
        nextList.push({
          id: modId,
          name: modName,
          description: String(mod.description || modName).trim(),
          command: mod.command ? String(mod.command).trim() : undefined,
          replyHtml: String(mod.replyHtml || mod.description || modName).trim(),
          isActive: mod.isActive !== false,
          createdAt: Date.now(),
        });
        patch.customModules = nextList;
      }
    }
    if (typeof args.removeModuleId === "string" && args.removeModuleId.trim()) {
      patch.customModules = current.customModules.filter(
        (m) => m.id !== String(args.removeModuleId).trim()
      );
    }

    try {
      const staffActorRole: TeamRole =
        ctx.role === "founder" || ctx.role === "owner" ? ctx.role : "admin";
      const updated = updateBotBehaviors(patch, staffActorRole, isFounder ? "Tizim" : ctx.userName);
      return {
        status: "ok",
        text: [
          "✅ <b>Bot xatti-harakati va menyu qoidalari yangilandi!</b>",
          `• /start kutib oliş banneri: <b>${updated.skipWelcomeBanner ? "Öçirildi (endi /start töğridan-töğri menyuni oçadi)" : "Yoqilgan"}</b>`,
          `• Kino qöşiş oqimi: <code>${updated.movieAddFlow}</code>`,
          `• Qismlarni avto-guruhlaş: <b>${updated.autoGroupPartsByTitle ? "Yoqilgan" : "Öçirilgan"}</b>`,
          `• Boşlaş tugmasi: <b>${updated.startButtonText}</b>`,
          updated.hiddenReplyButtons && updated.hiddenReplyButtons.length > 0
            ? `• Yaşirilgan menyu tugmalari: <b>${updated.hiddenReplyButtons.join(", ")}</b>`
            : "",
          `• Maxsus modullar: <b>${updated.customModules.length} ta</b>`,
        ]
          .filter(Boolean)
          .join("\n"),
      };
    } catch (err) {
      return {
        status: "denied",
        text: err instanceof Error ? err.message : "Bot xatti-harakatini yangilab bo‘lmadi.",
      };
    }
  }

  if (toolName === "manage_custom_buttons") {
    if (!isFounder && !isOwner) {
      return {
        status: "denied",
        text: "🔒 Asosiy menyu maxsus tugmalarini boshqarish faqat Owner vakolatida.",
      };
    }
    if (!isFounder && isLockedByFounder("architecture:global")) {
      return {
        status: "denied",
        text: "🛡 Bot tugmalari arxitekturasi himoyalangan direktiva bilan qulflangan.",
      };
    }
    const action = String(args.action || "list").toLowerCase();
    if (action === "list") {
      const btns = getCustomButtons("bot-cinerova");
      if (btns.length === 0) {
        return { status: "ok", text: "🔘 Hozircha maxsus inline tugmalar yo‘q." };
      }
      return {
        status: "ok",
        text: `🔘 <b>Maxsus tugmalar (${btns.length} ta):</b>\n\n${btns
          .map(
            (b, i) =>
              `${i + 1}. <code>${b.id}</code> — <b>${b.label}</b> [${b.actionType}: ${b.actionValue}]`
          )
          .join("\n")}`,
      };
    }
    if (action === "delete") {
      const id = String(args.id || "").trim();
      const label = String(args.label || "").trim().toLowerCase();
      const target = getCustomButtons("bot-cinerova").find(
        (b) => b.id === id || (label && b.label.toLowerCase() === label)
      );
      if (!target) {
        return { status: "error", text: "O‘chiriladigan tugma topilmadi." };
      }
      deleteCustomButton(target.id);
      return { status: "ok", text: `🗑 «${target.label}» tugmasi o‘chirildi.` };
    }
    const label = String(args.label || "").trim();
    const actionValue = String(args.actionValue || "").trim();
    if (!label || !actionValue) {
      return {
        status: "error",
        text: "Tugma matni (label) va harakat qiymati (actionValue) kerak.",
      };
    }
    const actionType =
      String(args.actionType || "").toLowerCase() === "url" ||
      /^https?:\/\//i.test(actionValue) ||
      actionValue.startsWith("@")
        ? "url"
        : "message";
    const resolvedVal =
      actionType === "url" && actionValue.startsWith("@")
        ? `https://t.me/${actionValue.slice(1)}`
        : actionValue;
    upsertCustomButton({
      id: typeof args.id === "string" ? args.id : undefined,
      label,
      actionType,
      actionValue: resolvedVal,
      position: typeof args.position === "number" ? args.position : undefined,
      isActive: args.isActive !== false,
    });
    return {
      status: "ok",
      text: `✅ Maxsus tugma qo‘shildi/yangilandi: <b>${label}</b> (${actionType}: ${resolvedVal})`,
    };
  }

  if (toolName === "manage_categories") {
    if (!isFounder && !isOwner && !(isAdmin && checkScopedPerm(ctx, "can_movies"))) {
      return {
        status: "denied",
        text: "🔒 Katalog bo‘limlarini boshqarish uchun kino boshqaruvi ruxsati kerak.",
      };
    }
    const action = String(args.action || "list").toLowerCase();
    if (action === "list") {
      const cats = getCategories();
      return {
        status: "ok",
        text: `📂 <b>Katalog bo‘limlari (${cats.length} ta):</b>\n\n${cats
          .map((c, i) => `${i + 1}. <b>${c.name}</b> (<code>${c.id}</code>) — ${c.description}`)
          .join("\n")}`,
      };
    }
    if (action === "add" || action === "create") {
      const name = String(args.name || "").trim();
      if (!name) return { status: "error", text: "Bo‘lim nomini kiriting." };
      const created = addCategory({
        name,
        description: String(args.description || `${name} bo‘limi`),
      });
      return {
        status: "ok",
        text: `✅ Yangi katalog bo‘limi qo‘shildi: <b>${created.name}</b> (<code>${created.id}</code>)`,
      };
    }
    if (action === "rename" || action === "update") {
      const target = String(args.idOrName || args.oldName || "").trim();
      const newName = String(args.newName || args.name || "").trim();
      if (!target || !newName) {
        return { status: "error", text: "Bo‘limning eski va yangi nomini kiriting." };
      }
      const renamed = renameCategory(
        target,
        newName,
        typeof args.description === "string" ? args.description : undefined
      );
      if (!renamed) return { status: "error", text: `«${target}» bo‘limi topilmadi.` };
      return {
        status: "ok",
        text: `✅ Bo‘lim nomi yangilandi: <b>${renamed.name}</b> (<code>${renamed.id}</code>)`,
      };
    }
    if (action === "delete") {
      const target = String(args.idOrName || args.name || "").trim();
      if (!target) return { status: "error", text: "O‘chiriladigan bo‘lim nomini kiriting." };
      try {
        const deleted = deleteCategory(target);
        if (!deleted) return { status: "error", text: `«${target}» bo‘limi topilmadi.` };
        return {
          status: "ok",
          text: `🗑 «${deleted.name}» bo‘limi o‘chirildi (ichidagi filmlar saqlab qolindi).`,
        };
      } catch (err) {
        return { status: "error", text: err instanceof Error ? err.message : "O‘chirib bo‘lmadi." };
      }
    }
  }

  if (toolName === "manage_vip_plans") {
    if (!isFounder && !isOwner) {
      return { status: "denied", text: "🔒 VIP va Premium tariflarni boshqarish faqat Owner vakolatida." };
    }
    const action = String(args.action || "list").toLowerCase();
    const plans = getVipPlans();
    if (action === "list") {
      return {
        status: "ok",
        text: `💎 <b>VIP va Premium tariflar (${plans.length} ta):</b>\n\n${plans
          .map(
            (p, i) =>
              `${i + 1}. <b>${p.name}</b> [${p.tier === "vip" ? "👑 VIP · Cheklovsiz" : "⭐ Premium"}] — ${p.priceUzs.toLocaleString("ru-RU")} so‘m (${p.durationDays} kun) [<code>${p.id}</code>]`
          )
          .join("\n")}`,
      };
    }
    if (action === "delete") {
      const target = String(args.id || args.query || args.name || "").trim();
      const deleted = deleteVipPlan(target);
      if (!deleted) return { status: "error", text: "Tarif topilmadi." };
      return { status: "ok", text: `🗑 «${deleted.name}» tarifi o‘chirildi.` };
    }

    const explicitId = typeof args.id === "string" ? args.id.trim() : "";
    const queryStr = String(args.query || args.planQuery || args.name || "").trim().toLowerCase();
    const fromTierRaw = String(args.fromTier || "").toLowerCase();
    const requestedDays = Number(args.durationDays) || 0;
    const requestedTier =
      String(args.tier || "").toLowerCase() === "vip"
        ? "vip"
        : String(args.tier || "").toLowerCase() === "premium"
          ? "premium"
          : undefined;

    const existingMatch =
      (explicitId ? plans.find((p) => p.id.toLowerCase() === explicitId.toLowerCase()) : undefined) ||
      (queryStr
        ? plans.find(
            (p) =>
              p.id.toLowerCase() === queryStr ||
              p.name.toLowerCase() === queryStr ||
              p.name.toLowerCase().includes(queryStr)
          )
        : undefined) ||
      (fromTierRaw && requestedDays > 0
        ? plans.find((p) => p.tier === fromTierRaw && p.durationDays === requestedDays)
        : undefined) ||
      (action === "update" || action === "switch_tier"
        ? (requestedDays > 0 ? plans.find((p) => p.durationDays === requestedDays) : undefined) ||
          (fromTierRaw ? plans.find((p) => p.tier === fromTierRaw) : undefined)
        : undefined);

    if (existingMatch && (action === "update" || action === "switch_tier" || !args.name)) {
      const nextTier = requestedTier ?? existingMatch.tier;
      const nextDays = requestedDays > 0 ? requestedDays : existingMatch.durationDays;
      const nextPrice =
        typeof args.priceUzs === "number" && args.priceUzs >= 0
          ? Math.floor(args.priceUzs)
          : existingMatch.priceUzs;
      let nextName = String(args.name || "").trim() || existingMatch.name;
      if (!args.name && requestedTier && requestedTier !== existingMatch.tier) {
        if (requestedTier === "vip") {
          nextName = nextName.replace(/Premium|Standart/gi, "VIP").trim();
          if (!/vip/i.test(nextName)) nextName = `VIP Çeksiz ${nextDays}`;
        } else {
          nextName = nextName.replace(/VIP\s*Çeksiz|VIP\s*Cheksiz|VIP/gi, "Premium Standart").trim();
          if (!/premium/i.test(nextName)) nextName = `Premium Standart ${nextDays}`;
        }
      }
      const updated = updateVipPlanDetails(existingMatch.id, {
        name: nextName,
        tier: nextTier,
        durationDays: nextDays,
        priceUzs: nextPrice,
        perks: Array.isArray(args.perks) ? args.perks.map(String) : undefined,
      });
      if (updated) {
        return {
          status: "ok",
          text: `✅ Tarif yangilandi (${updated.tier === "vip" ? "👑 VIP" : "⭐ Premium"}): <b>${updated.name}</b> — ${updated.priceUzs.toLocaleString("ru-RU")} so‘m (${updated.durationDays} kun).`,
        };
      }
    }

    const name = String(args.name || "").trim();
    const priceUzs = Number(args.priceUzs) || 29000;
    const durationDays = Number(args.durationDays) || 30;
    const tier = requestedTier || "premium";
    if (!name) return { status: "error", text: "Tarif nomini kiriting." };
    const saved = upsertVipPlan({
      id: existingMatch?.id || (explicitId || undefined),
      name,
      tier,
      durationDays,
      priceUzs,
      durationLabel: typeof args.durationLabel === "string" ? args.durationLabel : undefined,
      perks: Array.isArray(args.perks) ? args.perks.map(String) : undefined,
    });
    return {
      status: "ok",
      text: `✅ Tarif saqlandi (${saved.tier === "vip" ? "💎 VIP" : "👑 Premium"}): <b>${saved.name}</b> — ${saved.priceUzs.toLocaleString("ru-RU")} so‘m (${saved.durationDays} kun).`,
    };
  }

  return { status: "error", text: "Noma’lum buyruq." };
}

function tryDeterministicStaffCommand(
  ctx: ResolvedActorContext,
  message: string
): {
  toolName: string;
  args: Record<string, unknown>;
} | null {
  // Alphabet-agnostic canonical lowercase (Ş/sh->sh, Ç/ch->ch, Ö/o‘->o, Ğ/g‘->g)
  const lower = normalizeUzbekForMatch(message);

  const hasActionIntent =
    /(yarat|och|qosh|ozgartir|tuz|qur|yangila|ochir|tozala|tartib|birlashtir|sahifa|instagram|tiktok|youtube|telegram|kino|film|serial|multfilm|menyu|tugma|tarif|kanal|reklama|statistika|hisobot|admin|owner|royxat|qulfla|sozla|yashir)/i.test(
      lower
    );

  // 1. Greeting & AI Capabilities (only when NOT combined with an actionable request)
  if (
    !hasActionIntent &&
    (/^(?:salom|assalomu|qalesan|qandaysan|kim\s*san|nima\s*qila|nimalar\s*qila|yordam|help|komanda|buyruq)/i.test(
      lower
    ) ||
      /(?:nimalar qila olasan|imkoniyatlaring|qanday buyruq|nima bajara)/i.test(lower))
  ) {
    return { toolName: "founder_help", args: {} };
  }

  // 1.5. Direct 0-dan bot rebuild requests (even without /sozlash prefix)
  if (
    /(botni\s*(?:kerak\s*bolsa\s*)?(?:0\s*dan|noldan)\s*(?:qayta\s*)?(?:tuz|qur|yarat|tikla)|(?:0\s*dan|noldan)\s*bot.*?(?:tuz|qur|yarat))/i.test(
      lower
    )
  ) {
    const parsedSozlash = parseDeterministicSozlashCommand(
      message,
      ctx.role === "founder"
    );
    if (parsedSozlash) {
      return {
        toolName: "rebuild_bot_from_zero",
        args: parsedSozlash as unknown as Record<string, unknown>,
      };
    }
  }

  // 1.7. Welcome Banner (/start card + "Boşlaş" button) hide/disable/restore via text
  if (
    /(?:\bstart\b|kutib olish|boshlash|welcome).*(?:xabar|banner|karta|oyna|tugma).*(?:ochir|olib tashla|yashir|yoqot|kerak emas)|(?:kutib olish|welcome)\s*(?:banner|xabar|karta).*(?:ochir|olib tashla|yashir|yoqot)|(?:start|kutib olish|welcome).*(?:banner|xabar|karta).*(?:yoq|qaytar|korsat)/i.test(
      lower
    )
  ) {
    const disable = /(ochir|olib tashla|yashir|yoqot|kerak emas)/i.test(lower);
    return {
      toolName: "manage_bot_behavior",
      args: { action: "update", skipWelcomeBanner: disable },
    };
  }

  // 2. Kill-Switch
  if (/(ai.*toxtat|ai.*ochir)/i.test(lower) && ctx.role === "founder") {
    return { toolName: "kill_switch_off", args: {} };
  }
  if (/(ai.*yoq|ai.*faollashtir|ai.*ishga tushir)/i.test(lower) && ctx.role === "founder") {
    return { toolName: "kill_switch_on", args: {} };
  }

  // 3. Delete Movies (single code, code list, range "2 dan 7 gacha", or title)
  if (
    /(kino|film|serial|multfilm|kod).*?(?:ochir|olib tashla|tozala)|(?:ochir).*(?:kino|film|#?\d{1,6})/i.test(
      lower
    ) &&
    !/(admin|owner|founder|xodim|kanal|reklama|lavozim|banner|tugma|sahifa)/i.test(lower)
  ) {
    const parsed = parseCodesAndRanges(message);
    if (parsed.range) {
      return {
        toolName: "delete_movies",
        args: { startCode: parsed.range.start, endCode: parsed.range.end },
      };
    }
    if (parsed.codes.length > 0) {
      return {
        toolName: "delete_movies",
        args: { codes: parsed.codes },
      };
    }
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const cleanedQuery =
      quoted?.[1] ||
      message
        .replace(
          /\b(kinolarni|kinoni|filmlarni|filmni|serialni|katalogdan|o‘chir|öçir|ochir|olib tashla|taşla|tashla|barcha|barça)\b/gi,
          " "
        )
        .replace(/\s+/g, " ")
        .trim();
    return {
      toolName: "delete_movies",
      args: { query: cleanedQuery },
    };
  }

  // 4. Organize Series & Episodes
  if (
    /(tartibga sol|tartibla|birlashtir|serialga aylantir|serial qil|qismlarini.*tartib)/i.test(
      lower
    )
  ) {
    const parsed = parseCodesAndRanges(message);
    const faslMatch = message.match(/(\d{1,2})\s*[- ]?\s*fasl/i);
    if (parsed.range) {
      return {
        toolName: "organize_series",
        args: {
          startCode: parsed.range.start,
          endCode: parsed.range.end,
          seasonNumber: faslMatch ? Number(faslMatch[1]) : 1,
        },
      };
    }
    if (parsed.codes.length > 0) {
      return {
        toolName: "organize_series",
        args: {
          codes: parsed.codes,
          seasonNumber: faslMatch ? Number(faslMatch[1]) : 1,
        },
      };
    }
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const cleanedQuery =
      quoted?.[1] ||
      message
        .replace(
          /\b(serialini|serialni|qismlarini|qismlar|faslni|tartibga sol|tartibla|birlashtir|birlaştir|serialga aylantir|to‘g‘rila|töğrila|togrila|sol)\b/gi,
          " "
        )
        .replace(/\s+/g, " ")
        .trim();
    return {
      toolName: "organize_series",
      args: {
        query: cleanedQuery,
        seasonNumber: faslMatch ? Number(faslMatch[1]) : 1,
      },
    };
  }

  // 4.5. Founder-Only Directive Locks
  if (
    ctx.role === "founder" &&
    !/(yangi\s+(?:premyera\s+)?(?:kino|film|serial|multfilm)|(?:kino|film|serial|multfilm)\s*qosh)/i.test(
      lower
    ) &&
    (/(himoyalangan buyruq|himoyalangan direktiva|direktivalar|qulfini och|qulflangan)/i.test(
      lower
    ) ||
      (/(qulfla|himoyala)/i.test(lower) && !/(foydalanuvchi|user)/i.test(lower)))
  ) {
    const codeMatch = message.match(/#?(\d{1,6})\b/);
    const isUnlock = /(qulfini och|och|olib tashla|bekor|ochir)/i.test(lower);
    const isLock = /(qulfla|himoyala|qosh)/i.test(lower) && !isUnlock;
    return {
      toolName: "manage_founder_locks",
      args: {
        action: isUnlock ? "unlock" : isLock ? "lock" : "list",
        query:
          codeMatch?.[1] ||
          message
            .replace(
              /\b(qulfini och|qulfini oç|qulfla|himoyala|direktiva|himoyalangan|buyruqlar|ro‘yxat|röyxat|royxat)\b/gi,
              " "
            )
            .trim(),
      },
    };
  }

  // 4.6. Owner Transfer Mode
  if (
    /(owner\s+vakolat|ownerlikni|egalikni).*(otkaz|topshir|ber|almashtir)|owner\s+almashtir/i.test(
      lower
    ) &&
    !/tayinla/i.test(lower)
  ) {
    const ids = Array.from(message.matchAll(/\b(\d{5,15})\b/g)).map((m) => Number(m[1]));
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const parenName = message.match(/\(([^0-9)]+)\)/);
    const nameGuess =
      quoted?.[1]?.trim() ||
      parenName?.[1]?.trim() ||
      message
        .replace(
          /\b(owner|ownerlikni|egalikni|vakolatini|vakolat|ni|ga|o‘tkaz|ötkaz|otkaz|topshir|topşir|almashtir|almaştir|ber|boshqa|boşqa|kimsaga|odamga|adminga|tushir|tuşir|qilib|qoldir)\b/gi,
          " "
        )
        .replace(/\d+/g, " ")
        .replace(/[()]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    return {
      toolName: "transfer_owner",
      args: {
        fromOwnerTelegramId: ids.length >= 2 ? ids[0] : undefined,
        targetTelegramUserId: ids.length >= 2 ? ids[1] : ids[0] || 0,
        targetName: nameGuess,
        demotePreviousTo: /(adminga tushir|admin qilib|admin qoldir)/i.test(lower)
          ? "admin"
          : "user",
      },
    };
  }

  // 4.7. Admin Replacement / Swap Mode
  if (
    /(admin.*orniga|adminni almashtir|admin almashtir|adminlarni almashtir)/i.test(
      lower
    )
  ) {
    const ids = Array.from(message.matchAll(/\b(\d{5,15})\b/g)).map((m) => Number(m[1]));
    const ornigaSplit = message.split(/o‘rniga|örniga|orniga/i);
    let oldAdminTelegramUserId = 0;
    let newTelegramUserId = 0;
    let oldAdminQuery = "";
    let newName = "";

    if (ornigaSplit.length >= 2) {
      const left = ornigaSplit[0];
      const right = ornigaSplit.slice(1).join(" ");
      const leftId = left.match(/\b(\d{5,15})\b/);
      const rightId = right.match(/\b(\d{5,15})\b/);
      oldAdminTelegramUserId = leftId ? Number(leftId[1]) : 0;
      newTelegramUserId = rightId ? Number(rightId[1]) : 0;
      oldAdminQuery = left
        .replace(/\b(admin|adminni|eski|xodim|ni|dan)\b/gi, " ")
        .replace(/\d+/g, " ")
        .replace(/[()[\]{}]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      newName = right
        .replace(/\b(admin|yangi|almashtir|almaştir|qil|tayinla|ni|ga|bilan)\b/gi, " ")
        .replace(/\d+/g, " ")
        .replace(/[()[\]{}]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    } else if (ids.length >= 2) {
      oldAdminTelegramUserId = ids[0];
      newTelegramUserId = ids[1];
    } else if (ids.length === 1) {
      oldAdminTelegramUserId = ids[0];
    }

    return {
      toolName: "replace_admin",
      args: {
        oldAdminTelegramUserId,
        oldAdminQuery,
        newTelegramUserId,
        newName,
        inheritPermissions: true,
      },
    };
  }

  // 5. Team List vs Assign/Remove
  if (
    /(adminlar.*royxat|adminlarni korsat|jamoani korsat|jamoa royxat|kimlar admin|xodimlar royxat)/i.test(
      lower
    )
  ) {
    return { toolName: "list_team", args: {} };
  }

  if (
    /(founder|asoschi|ega|owner|admin).*(ochir|tushir|ol|tayinla|qosh|ozgartir)|(?:tayinla|lavozim|admin qil|owner qil)/i.test(
      lower
    )
  ) {
    const idMatch = message.match(/\b(\d{5,15})\b/);
    const isRemove = /(ochir|ol|boshat|tushir|chiqar)/i.test(lower);
    if (isRemove) {
      const nameGuess = message
        .replace(
          /\b(founder|asoschi|asosçi|owner|admin|ega|ni|dan|lavozimidan|lavozimdan|olib\s+tashla|olib\s+taşla|ol|o‘chir|öçir|ochir|tushir|tuşir|chiqar|çiqar|bo‘shat|böşat|boshat|tashla|taşla)\b/gi,
          " "
        )
        .replace(/\d+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        toolName: "request_team_remove",
        args: {
          telegramUserId: idMatch ? Number(idMatch[1]) : 0,
          name: nameGuess,
        },
      };
    }

    let targetRole: TeamRole = "admin";
    if (/founder|asoschi/i.test(lower) && /(ber|ozgartir|qil|tayinla)/i.test(lower)) {
      targetRole = "founder";
    } else if (/owner|ega/i.test(lower)) {
      targetRole = "owner";
    }
    const nameGuess = message
      .replace(
        /\b(admin|owner|founder|ega|tayinla|qilib|qil|qo‘sh|qöş|qosh|ni|ga|sifatida|yangi|xodim)\b/gi,
        " "
      )
      .replace(/\d+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return {
      toolName: "request_team_assign",
      args: {
        telegramUserId: idMatch ? Number(idMatch[1]) : 0,
        name: nameGuess,
        role: targetRole,
      },
    };
  }

  // 6. List Recent / All Movies
  if (
    /(oxirgi.*(?:kino|yuklangan|film|serial)|(?:kinolar|filmlar|katalog).*royxat|barcha kinolar|yuklangan kinolar|katalogdagi kinolar)/i.test(
      lower
    )
  ) {
    let catFilter = "";
    if (/serial/i.test(lower)) catFilter = "serial";
    else if (/multfilm/i.test(lower)) catFilter = "multfilm";
    return { toolName: "list_movies", args: { categoryId: catFilter, limit: 15 } };
  }

  // 7. Update Movie by Code
  if (
    /#?\d{1,6}.*(vip qil|bepul qil|free qil|premyera qil|yashir|nashr|nomini.*ozgartir|serial qil)/i.test(
      lower
    )
  ) {
    const codeMatch = message.match(/#?(\d{1,6})\b/);
    const args: Record<string, unknown> = { code: codeMatch?.[1] || "" };
    if (/vip qil/i.test(lower)) args.accessTier = "vip";
    if (/(bepul qil|free qil)/i.test(lower)) args.accessTier = "free";
    if (/premyera qil/i.test(lower)) args.isPremiere = true;
    if (/yashir/i.test(lower)) args.isPublished = false;
    if (/nashr/i.test(lower)) args.isPublished = true;
    if (/serial qil/i.test(lower)) args.categoryId = "serial";
    const renameMatch = message.match(
      /nomini\s+[«"']?([^»"']+?)[»"']?\s*(?:ga|qil|o‘zgartir|özgartir|ozgartir)/i
    );
    if (renameMatch?.[1]) args.newTitle = renameMatch[1].trim();
    return { toolName: "update_movie", args };
  }

  // 8. Add Movie
  if (
    (/(yangi.*(?:kino|premyera|film|serial|multfilm).*qosh|kino qosh)/i.test(lower) ||
      (/qosh\s*$/i.test(lower) && /\b(kodi\s*\d{1,6}|\d{4}|film|kino|serial|multfilm)\b/i.test(lower))) &&
    !/(kategoriya|kanal|reklama|admin|owner|bot|menyu|oqim|avto|guruh|tugma|korsat|xatti|sozla)/i.test(
      lower
    )
  ) {
    const afterColon = message.includes(":") ? message.split(":").slice(1).join(":").trim() : "";
    const parts = (afterColon || message).split("|").map((p) => p.trim());
    if (afterColon && parts[0]) {
      return {
        toolName: "add_movie",
        args: {
          title: parts[0],
          categoryId:
            parts[1] ||
            (/serial/i.test(lower) ? "serial" : /multfilm/i.test(lower) ? "multfilm" : "kino"),
          genre: parts[2] || "Drama",
          year: Number(parts[3]) || new Date().getFullYear(),
          accessTier: parts[4]?.toLowerCase() === "vip" ? "vip" : "free",
          description: parts[5] || "",
          isPremiere: true,
        },
      };
    }
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const explicitCode = message.match(/(?:kodi|kod|#)\s*#?(\d{1,6})\b/i)?.[1];
    const yearMatch = message.match(/\b(19\d{2}|20\d{2})\b/)?.[1];
    const fallbackTitle = message
      .replace(/(?:kodi|kod)\s*#?\d{1,6}/gi, " ")
      .replace(/\b(?:19\d{2}|20\d{2})\b/g, " ")
      .replace(/\b(?:yangi|kino|premyera|serial|multfilm|qo‘sh|qöş|qosh|katalogga)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      toolName: "add_movie",
      args: {
        title: quoted?.[1] || fallbackTitle || "",
        code: explicitCode || undefined,
        year: yearMatch ? Number(yearMatch) : undefined,
        categoryId: /serial/i.test(lower) ? "serial" : /multfilm/i.test(lower) ? "multfilm" : "kino",
        isPremiere: /premyera/i.test(lower),
      },
    };
  }

  // 9. Payments & Approvals
  if (/(pay-\S+).*(tasdiqla|qabul qil|rad et)|oxirgi tolovni tasdiqla/i.test(lower)) {
    const idMatch = message.match(/\b(pay-[A-Za-z0-9-]+)\b/i);
    return {
      toolName: "review_payment",
      args: {
        paymentId: idMatch?.[1] || "",
        decision: /rad et|bekor/i.test(lower) ? "rejected" : "approved",
      },
    };
  }
  if (/(tolovlar|kutilayotgan tolov)/i.test(lower)) {
    return {
      toolName: "list_payments",
      args: { status: /kutil/i.test(lower) ? "pending" : "all" },
    };
  }

  // 10. Channels, Ads, Bots, Reports, Requests
  if (
    /(obuna kanallar|kanallarni korsat|kanallar royxat|majburiy.*kanal.*qosh|majburiy.*kanal.*ochir)/i.test(
      lower
    )
  ) {
    const handleMatch = message.match(/@([A-Za-z0-9_]{3,32})/);
    const action = /ochir/i.test(lower) ? "delete" : handleMatch ? "upsert" : "list";
    return {
      toolName: "manage_channel",
      args: { username: handleMatch ? `@${handleMatch[1]}` : "", action },
    };
  }

  if (/(reklamalarni korsat|reklamalar royxat|faol reklamalar)/i.test(lower)) {
    return { toolName: "list_ads", args: {} };
  }

  if (/(reklama.*qosh|reklama yarat)/i.test(lower)) {
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const afterColon = message.includes(":") ? message.split(":").slice(1).join(":").trim() : "";
    const handleMatch = message.match(/@([A-Za-z0-9_]{3,32})/);
    return {
      toolName: "create_ad",
      args: {
        title: quoted?.[1] || afterColon || "CINEROVA Hamkor E’loni",
        text: afterColon || quoted?.[1] || message,
        targetChannel: handleMatch ? `@${handleMatch[1]}` : undefined,
      },
    };
  }

  if (
    /(shaxsiy botlar|botlarni korsat|botlar holati|bot muddatini uzaytir|botni toxtat|botni yoq)/i.test(
      lower
    )
  ) {
    const handleMatch = message.match(/@([A-Za-z0-9_]{3,40})/);
    const action = /uzaytir/i.test(lower)
      ? "extend"
      : /toxtat|ochir/i.test(lower)
        ? "deactivate"
        : /yoq|faollashtir/i.test(lower)
          ? "activate"
          : "list";
    return {
      toolName: "manage_bots",
      args: { botQuery: handleMatch?.[1] || "", action },
    };
  }

  if (/(shikoyatni hal qil|shikoyatni yop)/i.test(lower)) {
    const repMatch = message.match(/\b(rep-[A-Za-z0-9-]+)\b/i);
    return { toolName: "resolve_report", args: { reportId: repMatch?.[1] || "" } };
  }
  if (/(shikoyatlar|shikoyatlarni korsat)/i.test(lower)) {
    return { toolName: "list_reports", args: {} };
  }
  if (/(kino buyurtma|buyurtmalarni korsat|buyurtmalar royxat)/i.test(lower)) {
    return { toolName: "list_movie_requests", args: {} };
  }

  // 11. Broadcast
  if (
    /(ommaviy xabar yubor|barcha foydalanuvchilarga xabar|foydalanuvchilarga elon yubor|elon yubor)/i.test(
      lower
    )
  ) {
    const afterColon = message.includes(":") ? message.split(":").slice(1).join(":").trim() : "";
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    return {
      toolName: "send_broadcast",
      args: {
        title: "CINEROVA E’loni",
        message: afterColon || quoted?.[1] || "",
        audience: /vip|premium/i.test(lower) ? "vip" : /oddiy|free/i.test(lower) ? "free" : "all",
      },
    };
  }

  // 12. Audit & Series Gaps
  if (/(audit|katalog.*tekshir|boshliq|yetishmayotgan.*qism|serial.*tahlil)/i.test(lower)) {
    if (/(serial|qism|fasl)/i.test(lower) && !/audit|katalog/i.test(lower)) {
      return {
        toolName: "analyze_series_gaps",
        args: { seriesQuery: message },
      };
    }
    return { toolName: "audit_catalog", args: {} };
  }

  // 13. Daily report
  if (/(kunlik hisobot|hisobot tuz|hisobot ber|hisobotni)/i.test(lower)) {
    return { toolName: "generate_daily_report", args: {} };
  }

  // 14. System Errors
  if (/(barcha.*xatolarni hal qil|xatoni hal qil|xatolarni yop)/i.test(lower)) {
    const errMatch = message.match(/\b(err-[A-Za-z0-9-]+)\b/i);
    return {
      toolName: "resolve_bot_error",
      args: { errorId: errMatch?.[1] || "", resolveAll: /barcha/i.test(lower) },
    };
  }
  if (/(tizim xato|xatolar|diagnostika|nosozlik)/i.test(lower)) {
    return { toolName: "check_system_errors", args: {} };
  }

  // 15. Stats
  if (/(statistika|nechta foydalanuvchi|daromad|tushum|nechta kino)/i.test(lower)) {
    return { toolName: "get_platform_stats", args: {} };
  }

  // 16. Add / Nest Category (e.g. "Drama degan tugmani Boshqa bo'limi ichiga joyla")
  const nestMatch = lower.match(
    /(?:boshqa|bo['‘’']?shqa|boşqa)\s+(?:degan\s+)?(?:tugma|bolim|bölim|kategoriya)?(?:ni)?\s+ichiga\s+([a-z0-9‘’'ʻʼ\- ]{2,30}?)(?:ni)?\s+joyla/i
  ) || lower.match(
    /^([a-z0-9‘’'ʻʼ\- ]{2,30}?)\s+(?:degan\s+)?(?:tugmani|bolimni|bölimni|kategoriyani)?.*?(?:boshqa|bo['‘’']?shqa|boşqa)\s+(?:degan\s+)?(?:tugma|bolim|bölim|kategoriya)?(?:ni)?\s+ichiga\s+joyla/i
  );
  if (nestMatch?.[1]) {
    const rawChild = nestMatch[1].replace(/\b(?:tugma|tugmani|bolim|bölim|kategoriyani|kategoriya|ni)\b/gi, "").trim();
    if (rawChild.length >= 2) {
      const capName = rawChild[0].toUpperCase() + rawChild.slice(1);
      return {
        toolName: "add_category",
        args: { name: capName, parentId: "boshqa" },
      };
    }
  }
  if (/(kategoriya.*qosh|yangi kategoriya)/i.test(lower)) {
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const name =
      quoted?.[1] ||
      message
        .replace(/yangi|kategoriya|qo‘sh|qöş|qosh|bo‘lim|bölim|yarat/gi, " ")
        .trim();
    const isIntoBoshqa = /(?:boshqa|bo['‘’']?shqa|boşqa).{0,25}ichiga/i.test(lower);
    const isHiddenReq = /(?:yashirin|yaşirin|maxfiy)/i.test(lower);
    return {
      toolName: "add_category",
      args: {
        name,
        ...(isIntoBoshqa ? { parentId: "boshqa" } : {}),
        ...(isHiddenReq ? { isHidden: true } : {}),
      },
    };
  }

  // 17. Grant / Revoke Premium
  if (/(premium ber|vip ber|premiumni bekor|vip ochir)/i.test(lower)) {
    const idMatch = message.match(/\b(\d{5,15})\b/);
    return {
      toolName: "grant_premium",
      args: {
        telegramUserId: idMatch ? Number(idMatch[1]) : 0,
        revoke: /(bekor|ochir|ol)/i.test(lower),
      },
    };
  }

  // 18. Settings Rollback & Update & Feature Proposal
  if (/(sozlama.*qaytar|rollback|oldingi holat)/i.test(lower)) {
    return { toolName: "rollback_settings", args: {} };
  }

  // 17b. Direct Card Number / Payment Card Update
  if (
    /(karta|kartam|viza|visa|milliy|uzcard|humo).*(raqam|ozgartir|almashtir|qil|qoy|yoq|ochir|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b)/i.test(
      lower
    ) ||
    /\b(?:8600|9860|5614|6262|5440|4\d{3}|5[1-5]\d{2}|22[2-9]\d)[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(
      message
    )
  ) {
    const cardMatch = message.match(/\b(\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/);
    const digits = cardMatch ? cardMatch[1].replace(/[^\d]/g, "") : "";
    const isVisa = /viza|visa|master/i.test(lower) || /^4|^5[1-5]|^22[2-9]/.test(digits);
    const isOff = /(ochir|faolsizlantir|toxtat)/i.test(lower);
    const isOn = /(yoq|faollashtir)/i.test(lower);
    const holderMatch = message.match(/(?:egasi|ism|ismi|nomiga)\s*[:=-]?\s*([A-Za-zА-Яа-яЎўҚқҒғҲҳÖöĞğŞşÇç'.\s]{3,36})/i);
    let inferredHolder = holderMatch?.[1]?.trim();
    if (!inferredHolder && cardMatch) {
      const afterCard = message
        .slice(message.indexOf(cardMatch[0]) + cardMatch[0].length)
        .replace(/\b(?:kartaga|karta|egasi|nomiga|qil|qoy|ozgartir|almashtir)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (afterCard.length >= 3 && !/\d{4}/.test(afterCard)) {
        inferredHolder = afterCard;
      }
    }
    if (digits.length === 16 || inferredHolder || isOff || isOn) {
      return {
        toolName: "update_payment_card",
        args: {
          cardType: isVisa ? "visa" : "national",
          cardNumber: digits || undefined,
          holderName: inferredHolder || undefined,
          isActive: isOff ? false : isOn ? true : undefined,
        },
      };
    }
  }

  // 17c. Plan Tier Switching & Price Editing (Premium <-> VIP, Price UZS)
  if (/(tarif(?:lar|ni)?.*(?:korsat|royxat)|vip va premium tarif)/i.test(lower)) {
    return { toolName: "manage_vip_plans", args: { action: "list" } };
  }
  if (
    /(premium|vip|tarif).*(narx|som|ga otkaz|qil|ozgartir|almashtir)/i.test(lower) &&
    !/(premium ber|vip ber|premiumni bekor|vip ochir|karta|kino|film)/i.test(lower)
  ) {
    const daysMatch = message.match(/\b(7|15|30|60|90|180|365)\b/);
    const bigPriceMatch = Array.from(message.matchAll(/\b(\d{4,8})\b/g))
      .map((m) => Number(m[1]))
      .find((n) => n >= 1000);
    const toVip = /(?:vip\s*ga|vip\s*qil|->\s*vip)/i.test(lower);
    const toPremium = /(?:premium\s*ga|premium\s*qil|->\s*premium)/i.test(lower);
    if (bigPriceMatch || toVip || toPremium) {
      const fromTier = toVip
        ? "premium"
        : toPremium
          ? "vip"
          : /\bvip\b/i.test(lower)
            ? "vip"
            : /\bpremium\b/i.test(lower)
              ? "premium"
              : undefined;
      return {
        toolName: "manage_vip_plans",
        args: {
          action: "update",
          fromTier,
          tier: toVip ? "vip" : toPremium ? "premium" : undefined,
          durationDays: daysMatch ? Number(daysMatch[1]) : undefined,
          priceUzs: bigPriceMatch || undefined,
        },
      };
    }
  }

  if (/(sozlama|majburiy obuna|qidiruv limit)/i.test(lower)) {
    const patch: Partial<BotSettings> = {};
    if (/majburiy obuna.*(yoq|yoqilsin|faol)/i.test(lower)) patch.requireSubscription = true;
    if (/majburiy obuna.*(ochir|toxtat)/i.test(lower)) patch.requireSubscription = false;
    const limMatch = message.match(/\b(\d{1,4})\b/);
    if (/limit/i.test(lower) && limMatch) {
      patch.freeDailySearchLimit = Number(limMatch[1]);
    }
    return {
      toolName: "request_settings_update",
      args: { patch, summary: message.slice(0, 80) },
    };
  }

  if (/(yangi funksiya|funksiya taklif|tizimga qosh)/i.test(lower)) {
    return {
      toolName: "propose_feature",
      args: { title: message.slice(0, 100) },
    };
  }

  // 19. Dynamic Bot Pages (Instagram / TikTok / Rules / Any Custom Page Inside Bot)
  if (
    /(sahifa(?:lar|ni|sini)?.*(?:korsat|royxat)|yaratilgan sahifalar)/i.test(lower)
  ) {
    return { toolName: "manage_bot_page", args: { action: "list" } };
  }

  if (/(sahifa(?:ni|sini)?.*(?:ochir|olib tashla)|ochir.*sahifa)/i.test(lower)) {
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const knownSocial = lower.match(/\b(instagram|tiktok|youtube|telegram|qoidalar|aksiyalar)\b/i);
    const query =
      quoted?.[1] ||
      knownSocial?.[1] ||
      message
        .replace(
          /\b(bot|ichidagi|içidagi|ichida|içida|sahifani|sahifasini|sahifa|ni|o‘chir|öçir|ochir|olib tashla|olib taşla)\b/gi,
          " "
        )
        .replace(/\s+/g, " ")
        .trim();
    return { toolName: "manage_bot_page", args: { action: "delete", query } };
  }

  if (
    !/(0\s*dan|noldan)/i.test(lower) &&
    /(?:sahifa(?:si|sini|ni)?|bolim(?:i|ini)?|bolim).*(?:yarat|och|qosh|tuz|qil)|(?:yarat|och|qosh|tuz).*(?:sahifa|instagram|tiktok|youtube)/i.test(
      lower
    ) &&
    !/(kino|film|serial|multfilm|kategoriya|reklama|admin|owner|shaxsiy bot)/i.test(lower)
  ) {
    const settings = getBotSettings();
    const botHandle = settings.botUsername.replace(/^@/, "") || "CINEROVA_Bot";
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    const urlMatch = message.match(/https?:\/\/\S+/i)?.[0];
    const handleMatch = message.match(/@([A-Za-z0-9_.]{3,40})/)?.[1];

    let slug = "maxsus_sahifa";
    let title = quoted?.[1] || "Maxsus sahifa";
    let buttonLabel = title;
    let contentHtml = "";
    let buttons: BotPageButton[] = [];

    if (/instagram/i.test(lower)) {
      slug = "instagram";
      title = quoted?.[1] || "📸 CINEROVA Instagram";
      buttonLabel = "📸 Instagram";
      const igHandle = handleMatch || "cinerova_kino";
      const igUrl = urlMatch || `https://instagram.com/${igHandle}`;
      contentHtml = [
        `📸 <b>${settings.botName} — Rasmiy Instagram Sahifasi</b>`,
        "",
        "Har kuni eng qaynoq premyeralar, film tahlillari, sahna ortidagi kadrlar va eksklyuziv treylerlar bilan tanişing!",
        "",
        `• Sahifa: <a href="${igUrl}">@${igHandle}</a>`,
        "• Reels premyeralar va haftalik TOP-10 kinolar",
        "• Obunachilar uchun yopiq VIP sovrinlar va promokodlar",
        "",
        "Obuna böling va yangi kinolardan birinçi bölib xabardor böling!",
      ].join("\n");
      buttons = [
        { label: "📸 Instagramga ötiş", type: "url", value: igUrl },
        { label: "🔥 Eng maşhurlarni köriş", type: "callback", value: "cat:popular_month" },
      ];
    } else if (/tiktok/i.test(lower)) {
      slug = "tiktok";
      title = quoted?.[1] || "🎵 CINEROVA TikTok";
      buttonLabel = "🎵 TikTok";
      const ttHandle = handleMatch || "cinerova.kino";
      const ttUrl = urlMatch || `https://www.tiktok.com/@${ttHandle}`;
      contentHtml = [
        `🎵 <b>${settings.botName} — Rasmiy TikTok Kanali</b>`,
        "",
        "Qisqa va hayajonli film parçalari, top lahzalar va kino kodlari endi TikTok sahifamizda!",
        "",
        `• Profil: <a href="${ttUrl}">@${ttHandle}</a>`,
        "• Har bir video ostida tezkor kino kodi",
      ].join("\n");
      buttons = [
        { label: "🎵 TikTokni oçiş", type: "url", value: ttUrl },
        { label: "🎬 Katalogga qaytiş", type: "callback", value: "cat:kino" },
      ];
    } else if (/youtube/i.test(lower)) {
      slug = "youtube";
      title = quoted?.[1] || "▶️ CINEROVA YouTube";
      buttonLabel = "▶️ YouTube";
      const ytUrl = urlMatch || `https://youtube.com/@${handleMatch || "cinerovakino"}`;
      contentHtml = [
        `▶️ <b>${settings.botName} — Rasmiy YouTube Kanali</b>`,
        "",
        "Özbek tilidagi rasmiy treylerlar, kino şarhlar va eksklyuziv intervyularni 4K sifatda tomoşa qiling.",
      ].join("\n");
      buttons = [{ label: "▶️ YouTube ga ötiş", type: "url", value: ytUrl }];
    } else {
      const cleanedTitle =
        quoted?.[1] ||
        message
          .replace(
            /\b(salom|iltimos|bot(?:ni)?|ichida|içida|ichiga|içiga|yangi|sahifasini|sahifasi|sahifa|bo‘limini|bölimini|bo‘lim|bölim|yarat|och|oç|qo‘sh|qöş|qosh|tuz|qil|o‘zing|özing|ozing|kreativ|chiroyli|çiroyli|qilib|fikr|qo‘shib|qöşib|bilan)\b/gi,
            " "
          )
          .replace(/https?:\/\/\S+/gi, " ")
          .replace(/@[A-Za-z0-9_.]+/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      title = cleanedTitle || "✨ Maxsus Bölim";
      slug =
        normalizeUzbekForMatch(title)
          .replace(/[^a-z0-9_-]+/g, "_")
          .replace(/^_+|_+$/g, "") || `page_${Date.now()}`;
      buttonLabel = title.slice(0, 32);
      contentHtml = [
        `✨ <b>${title}</b>`,
        "",
        `${settings.botName} foydalanuvçilari uçun maxsus tayyorlangan sahifa. Savollar yoki takliflar bölsa, asosiy bot menyusi orqali murojaat qilişingiz mumkin.`,
      ].join("\n");
      buttons = urlMatch
        ? [{ label: "🔗 Havolani oçiş", type: "url", value: urlMatch }]
        : [{ label: "🎬 Kinolarni köriş", type: "callback", value: "cat:kino" }];
      if (handleMatch && !urlMatch) {
        buttons.unshift({
          label: `📢 @${handleMatch}`,
          type: "url",
          value: `https://t.me/${handleMatch}`,
        });
      }
      void botHandle;
    }

    const wantsOpenCreative =
      Boolean(getGeminiClient()) &&
      /(ozing.*(?:oyla|fikr|goya)|kreativ|chatgpt|fantaziya|chiroyli matn yoz)/i.test(lower);
    if (!wantsOpenCreative) {
      return {
        toolName: "manage_bot_page",
        args: {
          action: "upsert",
          slug,
          title,
          buttonLabel,
          command: `/${slug}`,
          menuPlacement: "both",
          contentHtml,
          buttons,
        },
      };
    }
  }

  // 20. Bot Behavior updates (movie add flow, auto-grouping, start button)
  if (
    /(kino qoshish.*(?:menyu|kategoriya|bolim|oqim)|qismlar.*avto.*guruh|start tugma.*ozgartir)/i.test(
      lower
    )
  ) {
    const patch: Record<string, unknown> = { action: "update" };
    if (/kategoriya|menyu|bolim|tugma/i.test(lower)) {
      patch.movieAddFlow = "category_buttons";
    }
    if (/avto.*guruh|avtomatik.*birlashtir/i.test(lower)) {
      patch.autoGroupPartsByTitle = !/(ochir|bekor)/i.test(lower);
    }
    const quoted = message.match(/[«"']([^»"']+)[»"']/);
    if (/start tugma/i.test(lower) && quoted?.[1]) {
      patch.startButtonText = quoted[1];
    }
    return { toolName: "manage_bot_behavior", args: patch };
  }

  return null;
}

const STAFF_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_media_online",
    description:
      "Kino, serial, multfilm, anime yoki drama haqida internetdan (Google Search) aniq nom, tur, janr va kategoriya ma’lumotlarini qidirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Film, serial, multfilm yoki anime nomi",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "founder_help",
    description: "Foydalanuvchi salom bersa yoki AI nimalar qila olishini so‘rasa, imkoniyatlar va joriy holatni ko‘rsatish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "get_platform_stats",
    description: "CINEROVA platformasining joriy foydalanuvchilar, filmlar, daromad va xatolar statistikasini olish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "list_movies",
    description: "Katalogdagi oxirgi yuklangan yoki barcha kino va seriallar ro‘yxatini kodlari bilan ko‘rsatish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        categoryId: { type: Type.STRING },
        limit: { type: Type.NUMBER },
      },
    },
  },
  {
    name: "search_catalog",
    description: "Katalogdan kino yoki serialni nomi yoki kodi bo‘yicha qidirish.",
    parameters: {
      type: Type.OBJECT,
      properties: { query: { type: Type.STRING } },
      required: ["query"],
    },
  },
  {
    name: "add_movie",
    description: "Katalogga yangi kino, premyera, multfilm yoki serial yaratish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        code: { type: Type.STRING },
        categoryId: { type: Type.STRING },
        genre: { type: Type.STRING },
        year: { type: Type.NUMBER },
        accessTier: { type: Type.STRING },
        description: { type: Type.STRING },
        isPremiere: { type: Type.BOOLEAN },
      },
      required: ["title"],
    },
  },
  {
    name: "update_movie",
    description: "Mavjud kino yoki serial ma’lumotlarini (kod orqali nomi, janri, VIP/Bepul, premyera yoki nashr holatini) yangilash.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        code: { type: Type.STRING },
        query: { type: Type.STRING },
        newTitle: { type: Type.STRING },
        categoryId: { type: Type.STRING },
        genre: { type: Type.STRING },
        year: { type: Type.NUMBER },
        accessTier: { type: Type.STRING },
        isPremiere: { type: Type.BOOLEAN },
        isPublished: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "delete_movies",
    description: "Kino yoki seriallarni bitta kod, kodlar ro‘yxati, kodlar oralig‘i (startCode..endCode) yoki nomi bo‘yicha o‘chirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        startCode: { type: Type.NUMBER },
        endCode: { type: Type.NUMBER },
        codes: { type: Type.ARRAY, items: { type: Type.STRING } },
        query: { type: Type.STRING },
      },
    },
  },
  {
    name: "organize_series",
    description: "Alohida-alohida yuklangan film qismlarini (masalan 2..7 yoki bir xil nomli fayllarni) bitta tartibli serialga va qismlarga birlashtirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        startCode: { type: Type.NUMBER },
        endCode: { type: Type.NUMBER },
        codes: { type: Type.ARRAY, items: { type: Type.STRING } },
        query: { type: Type.STRING },
        seriesTitle: { type: Type.STRING },
        seasonNumber: { type: Type.NUMBER },
      },
    },
  },
  {
    name: "analyze_series_gaps",
    description: "Serialning yuklangan va yetishmayotgan qismlarini tahlil qilish.",
    parameters: {
      type: Type.OBJECT,
      properties: { seriesQuery: { type: Type.STRING } },
      required: ["seriesQuery"],
    },
  },
  {
    name: "audit_catalog",
    description: "To‘liq katalog auditi: videosiz, postersiz, dublikat va bo‘shliqli seriallarni aniqlash.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "add_category",
    description: "Yangi kino kategoriyasi qo‘shish yoki mavjud kategoriyani ichki bo‘lim (masalan: parentId='boshqa') qilib joylash va yashirin qilish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        description: { type: Type.STRING },
        parentId: { type: Type.STRING },
        isHidden: { type: Type.BOOLEAN },
      },
      required: ["name"],
    },
  },
  {
    name: "list_team",
    description: "Platforma jamoasi (Founder, Owner, Adminlar va ularning ruxsatlari) ro‘yxatini ko‘rish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "request_team_assign",
    description: "Xodimni Admin yoki Owner lavozimiga tayinlash so‘rovini yaratish (tasdiqlash talab qiladi, Founder o‘zgarmas).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        telegramUserId: { type: Type.NUMBER },
        name: { type: Type.STRING },
        role: { type: Type.STRING },
      },
      required: ["role"],
    },
  },
  {
    name: "request_team_remove",
    description: "Admin yoki Ownerni lavozimidan olish so‘rovi (Founder o‘chirilmaydi).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        telegramUserId: { type: Type.NUMBER },
        name: { type: Type.STRING },
      },
    },
  },
  {
    name: "grant_premium",
    description: "Foydalanuvchiga Telegram ID orqali Premium berish yoki bekor qilish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        telegramUserId: { type: Type.NUMBER },
        planId: { type: Type.STRING },
        revoke: { type: Type.BOOLEAN },
      },
      required: ["telegramUserId"],
    },
  },
  {
    name: "list_payments",
    description: "To‘lovlar ro‘yxatini ko‘rish (status: pending yoki all).",
    parameters: {
      type: Type.OBJECT,
      properties: { status: { type: Type.STRING } },
    },
  },
  {
    name: "review_payment",
    description: "Kutilayotgan to‘lovni tasdiqlash (approved) yoki rad etish (rejected).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        paymentId: { type: Type.STRING },
        decision: { type: Type.STRING },
      },
      required: ["decision"],
    },
  },
  {
    name: "manage_channel",
    description: "Majburiy obuna kanallarini ko‘rish, qo‘shish yoki o‘chirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING },
        username: { type: Type.STRING },
        name: { type: Type.STRING },
        isActive: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "list_ads",
    description: "Platformadagi barcha reklamalar va statistikasini ko‘rish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "create_ad",
    description: "Yangi reklama yaratish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        text: { type: Type.STRING },
        targetChannel: { type: Type.STRING },
      },
      required: ["title"],
    },
  },
  {
    name: "manage_bots",
    description: "Shaxsiy kino botlarini ko‘rish, yoqish/to‘xtatish yoki muddatini uzaytirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING },
        botQuery: { type: Type.STRING },
        days: { type: Type.NUMBER },
      },
    },
  },
  {
    name: "list_reports",
    description: "Foydalanuvchilardan kelgan video/kino shikoyatlarini ko‘rish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "resolve_report",
    description: "Kino shikoyatini hal qilindi deb yopish.",
    parameters: {
      type: Type.OBJECT,
      properties: { reportId: { type: Type.STRING } },
    },
  },
  {
    name: "list_movie_requests",
    description: "Foydalanuvchilarning kino buyurtmalari ro‘yxatini ko‘rish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "send_broadcast",
    description: "Foydalanuvchilarga ommaviy e’lon yoki xabar yuborish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        message: { type: Type.STRING },
        audience: { type: Type.STRING },
        scope: { type: Type.STRING, description: "main_bot yoki all_platform" },
      },
      required: ["message"],
    },
  },
  {
    name: "generate_daily_report",
    description: "Bugungi boshqaruv faoliyati va statistika bo‘yicha kunlik hisobot tuzish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "check_system_errors",
    description: "Bot va tizimdagi ochiq texnik xatolarni ko‘rish.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "resolve_bot_error",
    description: "Tizim xatosini hal qilindi deb belgilash.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        errorId: { type: Type.STRING },
        resolveAll: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "request_settings_update",
    description: "Bot sozlamalarini o‘zgartirish so‘rovini yaratish (snapshot bilan tasdiqlash navbatiga tushadi).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        patch: {
          type: Type.OBJECT,
          properties: {
            requireSubscription: { type: Type.BOOLEAN },
            freeDailySearchLimit: { type: Type.NUMBER },
            premiumDailySearchLimit: { type: Type.NUMBER },
            showAdsToPremium: { type: Type.BOOLEAN },
          },
        },
      },
    },
  },
  {
    name: "rollback_settings",
    description: "Bot sozlamalarini oxirgi snapshot holatiga qaytarish.",
    parameters: {
      type: Type.OBJECT,
      properties: { snapshotId: { type: Type.STRING } },
    },
  },
  {
    name: "propose_feature",
    description: "Yangi platforma funksiyasini faollashtirish taklifini yaratish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        settingKey: { type: Type.STRING },
      },
      required: ["title"],
    },
  },
  {
    name: "transfer_owner",
    description:
      "Owner vakolatini boshqa Telegram foydalanuvchisiga atomar o‘tkazish (oldingi Owner oddiy foydalanuvchi yoki adminga tushiriladi).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        fromOwnerTelegramId: { type: Type.NUMBER },
        targetTelegramUserId: { type: Type.NUMBER },
        targetName: { type: Type.STRING },
        demotePreviousTo: { type: Type.STRING },
      },
    },
  },
  {
    name: "replace_admin",
    description:
      "Mavjud Adminni boshqa foydalanuvchi bilan atomar almashtirish (ruxsatlarni meros qilib olishi mumkin).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        oldAdminTelegramUserId: { type: Type.NUMBER },
        oldAdminQuery: { type: Type.STRING },
        newTelegramUserId: { type: Type.NUMBER },
        newName: { type: Type.STRING },
        inheritPermissions: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "manage_founder_locks",
    description:
      "Himoyalangan tizim direktivalarini ko‘rish, qulflash yoki qulfdan chiqarish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING },
        scopeKey: { type: Type.STRING },
        query: { type: Type.STRING },
        directiveText: { type: Type.STRING },
      },
    },
  },
  {
    name: "rebuild_bot_from_zero",
    description:
      "Botni 0 dan qayta tuzish yoki bot arxitekturasini (nomi, kutib olish matni, kategoriyalar, tugmalar, majburiy obuna kanallari, VIP tariflar, limitlar va ixtiyoriy katalogni tozalash) AI orqali atomar qayta qurish. Faqat Founder va Owner uchun.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        resetScope: { type: Type.STRING },
        clearCatalog: { type: Type.BOOLEAN },
        clearChannels: { type: Type.BOOLEAN },
        clearAds: { type: Type.BOOLEAN },
        botSettingsPatch: {
          type: Type.OBJECT,
          properties: {
            botName: { type: Type.STRING },
            botUsername: { type: Type.STRING },
            welcomeMessage: { type: Type.STRING },
            supportUsername: { type: Type.STRING },
            paymentCardInfo: { type: Type.STRING },
            requireSubscription: { type: Type.BOOLEAN },
            freeDailySearchLimit: { type: Type.NUMBER },
            premiumDailySearchLimit: { type: Type.NUMBER },
            freeFavoritesLimit: { type: Type.NUMBER },
            premiumFavoritesLimit: { type: Type.NUMBER },
            showAdsToPremium: { type: Type.BOOLEAN },
          },
        },
        replaceCategories: { type: Type.BOOLEAN },
        categories: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              description: { type: Type.STRING },
            },
          },
        },
        replaceButtons: { type: Type.BOOLEAN },
        customButtons: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              actionType: { type: Type.STRING },
              actionValue: { type: Type.STRING },
            },
          },
        },
        replaceChannels: { type: Type.BOOLEAN },
        channels: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              username: { type: Type.STRING },
              name: { type: Type.STRING },
              inviteLink: { type: Type.STRING },
            },
          },
        },
        replaceVipPlans: { type: Type.BOOLEAN },
        vipPlans: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              name: { type: Type.STRING },
              durationDays: { type: Type.NUMBER },
              priceUzs: { type: Type.NUMBER },
              durationLabel: { type: Type.STRING },
            },
          },
        },
        lockArchitecture: { type: Type.BOOLEAN },
        summaryNote: { type: Type.STRING },
      },
    },
  },
  {
    name: "manage_bot_page",
    description:
      "Bot ichida istalgan yangi sahifa/bo‘lim (masalan Instagram, TikTok, YouTube, Qoidalar, Aksiyalar, Tanlovlar yoki har qanday maxsus menyu sahifasi) yaratish, tahrirlash, ko‘rish yoki o‘chirish. Sahifa darhol /buyruq va menyu tugmasi sifatida botda ishlaydi.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "upsert (yaratish/yangilash), list (ro‘yxat), delete (o‘chirish)",
        },
        slug: { type: Type.STRING, description: "URL/buyruq slug (masalan: instagram, qoidalar)" },
        title: { type: Type.STRING, description: "Sahifa sarlavhasi" },
        buttonLabel: { type: Type.STRING, description: "Menyu tugmasida ko‘rinadigan qisqa nom" },
        command: { type: Type.STRING, description: "Telegram buyruq (masalan /instagram)" },
        menuPlacement: {
          type: Type.STRING,
          description: "reply_keyboard | inline_start | both | hidden",
        },
        contentHtml: {
          type: Type.STRING,
          description: "Telegram HTML formatidagi boy, ijodiy va jozibador sahifa matni",
        },
        mediaUrl: { type: Type.STRING },
        buttons: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              type: { type: Type.STRING, description: "url yoki callback" },
              value: {
                type: Type.STRING,
                description: "HTTPS havola, @username yoki callback (masalan cat:kino, page:vip)",
              },
            },
          },
        },
        query: { type: Type.STRING },
        isActive: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "manage_bot_behavior",
    description:
      "Botning içki xatti-harakati va oqimlarini özgartiriş: /start kutib oliş bannerini yoqiş/öçiriş (skipWelcomeBanner), asosiy menyu klaviaturasidagi tugmalarni yaşiriş/qaytariş (hiddenReplyButtons / hideReplyButtons / showReplyButtons), kino qöşiş oqimi (category_buttons / direct_upload / smart_auto), bir xil nomli qismlarni avtomatik guruhlaş, boşlaş tugmasi matni, asosiy menyu sarlavhasi va maxsus AI modullarini qöşiş.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: "get yoki update" },
        skipWelcomeBanner: {
          type: Type.BOOLEAN,
          description:
            "true bölsa, /start bosilganda kutib oliş banneri va «Boşlaş» tugmasini yubormasdan töğridan-töğri asosiy menyuni körsatadi.",
        },
        hiddenReplyButtons: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Asosiy menyu klaviaturasidan yaşirilişi kerak bölgan tugma nomlari röyxati.",
        },
        hideReplyButtons: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Mavjud yașirilgan tugmalarga qöşib yașirilişi kerak bölgan tugma nomlari.",
        },
        showReplyButtons: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Yașirilgan menyu tugmalarini qayta körsatiş.",
        },
        movieAddFlow: {
          type: Type.STRING,
          description: "category_buttons | direct_upload | smart_auto",
        },
        autoGroupPartsByTitle: { type: Type.BOOLEAN },
        startButtonText: { type: Type.STRING },
        mainMenuHeader: { type: Type.STRING },
        aiDirectivesNote: { type: Type.STRING },
        buttonOverrides: {
          type: Type.OBJECT,
          description: "Kalit-qiymat körinişida menyu tugma nomlarini almaştiriş",
        },
        addOrUpdateModule: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            command: { type: Type.STRING },
            replyHtml: { type: Type.STRING },
            isActive: { type: Type.BOOLEAN },
          },
        },
        removeModuleId: { type: Type.STRING },
      },
    },
  },
  {
    name: "manage_custom_buttons",
    description:
      "Botning bosh menyusidagi maxsus inline tugmalarni ko‘rish, yaratish, tahrirlash yoki o‘chirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: "list | upsert | delete" },
        id: { type: Type.STRING },
        label: { type: Type.STRING },
        actionType: { type: Type.STRING, description: "url | message" },
        actionValue: { type: Type.STRING },
        position: { type: Type.NUMBER },
        isActive: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: "manage_categories",
    description:
      "Kino katalogi bo‘limlarini (kategoriyalarini) ko‘rish, qo‘shish, nomini o‘zgartirish yoki o‘chirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: "list | add | rename | delete" },
        idOrName: { type: Type.STRING },
        name: { type: Type.STRING },
        newName: { type: Type.STRING },
        description: { type: Type.STRING },
      },
    },
  },
  {
    name: "manage_vip_plans",
    description:
      "VIP (cheklovsiz) va Premium (limitli) tarif rejalarini ko‘rish, yaratish, bir tarifdan boshqasiga (VIP <-> Premium) almashtirish, narxini/muddatini o‘zgartirish yoki o‘chirish.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: "list | update | switch_tier | upsert | delete" },
        id: { type: Type.STRING },
        query: { type: Type.STRING, description: "Tarif nomi yoki ID bo‘yicha qidirish" },
        fromTier: { type: Type.STRING, description: "Eski tarif turi: vip yoki premium" },
        name: { type: Type.STRING },
        tier: { type: Type.STRING, description: "Yangi tarif turi: vip yoki premium" },
        durationDays: { type: Type.NUMBER },
        priceUzs: { type: Type.NUMBER },
        durationLabel: { type: Type.STRING },
        perks: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
  },
  {
    name: "update_payment_card",
    description:
      "Tölovlarni qabul qiliş uçun Milliy karta (Uzcard/Humo) yoki Viza karta raqamini, egasining ismini özgartiriş va yoqiş/öçiriş.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        cardType: { type: Type.STRING, description: "national yoki visa" },
        cardNumber: { type: Type.STRING, description: "16 raqamli karta raqami" },
        holderName: { type: Type.STRING, description: "Karta egasining ismi" },
        isActive: { type: Type.BOOLEAN, description: "Kartani faollaştiş/öçiriş" },
      },
    },
  },
];

const FOUNDER_ONLY_TOOLS = new Set([
  "manage_founder_locks",
  "propose_feature",
  "resolve_bot_error",
]);

const OWNER_OR_FOUNDER_ONLY_TOOLS = new Set([
  "rebuild_bot_from_zero",
  "transfer_owner",
  "replace_admin",
  "manage_bot_behavior",
  "manage_custom_buttons",
  "manage_vip_plans",
  "update_payment_card",
]);

function getToolDeclarationsForRole(role: TeamRole): FunctionDeclaration[] {
  if (role === "founder") return STAFF_TOOL_DECLARATIONS;
  if (role === "owner") {
    return STAFF_TOOL_DECLARATIONS.filter((t) => !FOUNDER_ONLY_TOOLS.has(t.name || ""));
  }
  return STAFF_TOOL_DECLARATIONS.filter(
    (t) =>
      !FOUNDER_ONLY_TOOLS.has(t.name || "") &&
      !OWNER_OR_FOUNDER_ONLY_TOOLS.has(t.name || "")
  );
}

// ---------- /sozlash AI Architect Helpers ----------

function buildSozlashIntroText(ctx: ResolvedActorContext): string {
  const sum = getSozlashBotSummary();
  const s = sum.botSettings;
  const cats = sum.categories.map((c) => c.name).join(", ") || "Yo‘q";
  const btns =
    sum.customButtons.map((b) => `${b.label} (${b.actionValue})`).join(", ") || "Yo‘q";
  const chs = sum.channels.map((c) => c.username).join(", ") || "Yo‘q";
  const plans =
    sum.vipPlans
      .map((p) => `${p.name}: ${p.priceUzs.toLocaleString("ru-RU")} so‘m`)
      .join(", ") || "Yo‘q";

  return [
    "🛠 <b>AI Bot Arxitektori (/sozlash) faollaştirildi</b>",
    "",
    `Xush kelibsiz, <b>${ctx.userName}</b>! Bu bölimda botni 0 dan qayta tuziş yoki istalgan tugma, bölim, karta va tariflarni oddiy özbek tilida sozlaş mumkin. Har bir özgarışdan oldin avtomatik zaxira nuqtasi saqlanadi.`,
    "",
    "📌 <b>Joriy bot körinişi:</b>",
    `• Bot: <b>${s.botName}</b> (${s.botUsername})`,
    `• Majburiy obuna: <b>${s.requireSubscription ? "Yoqilgan" : "Öçirilgan"}</b> · Kunlik qidiriş limiti: <b>${s.freeDailySearchLimit}</b>`,
    `• Kategoriyalar (${sum.categories.length}): ${cats}`,
    `• Maxsus tugmalar (${sum.customButtons.length}): ${btns}`,
    `• Kanallar (${sum.channels.length}): ${chs}`,
    `• VIP va Premium tariflar (${sum.vipPlans.length}): ${plans}`,
    `• Katalog: ${sum.moviesCount} kontent (${sum.episodesCount} qism) · Reklamalar: ${sum.adsCount}`,
    "",
    "✍️ <b>Qanday buyruq beriş mumkin:</b>",
    "• Botni 0 dan qayta tuz: nomi «AniNova Kino», @aninova_bot, kutib oliş: «Xush kelibsiz!», kategoriyalar: Anime, Dorama, tugmalar: Kanalimiz (@aninova_ch), tariflar: VIP 30 kun 39000",
    "• Katalogni ham tozalab botni 0 dan qayta tuz, majburiy obuna yoq",
    "• Bölimlar qöşiş / öçiriş, karta raqami va tariflarni özgartiriş",
    "• /sozlash yakunla — oddiy rejimga qaytiş",
  ].join("\n");
}

function splitCleanList(raw: string): string[] {
  return raw
    .split(/[,;•\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseDeterministicSozlashCommand(
  body: string,
  isFounder: boolean
): SozlashRebuildInput | null {
  const lower = normalizeUzbekForMatch(body);
  if (!lower) return null;

  const isZeroReset =
    /(\b0\s*dan\b|noldan|boshidan\s*tuz|qayta\s*tuz|qayta\s*qur|toliq\s*tikla|tozalab.*tuz)/i.test(
      lower
    );
  const clearCatalog =
    /(katalog(?:ni)?\s*(?:ham\s*)?(?:tozala|ochir|boshat|nol\s*qil)|barcha\s*kinolar(?:ni)?\s*(?:ochir|tozala)|hammasini\s*(?:tozala|ochir))/i.test(
      lower
    );
  const clearChannels =
    /(kanallar(?:ni)?\s*(?:ham\s*)?(?:tozala|ochir)|hammasini\s*(?:tozala|ochir))/i.test(lower);
  const clearAds =
    /(reklamalar(?:ni)?\s*(?:ham\s*)?(?:tozala|ochir)|hammasini\s*(?:tozala|ochir))/i.test(lower);

  const patch: Partial<BotSettings> = {};
  let hasAnyChange = isZeroReset || clearCatalog || clearChannels || clearAds;

  const nameQuoted = body.match(/(?:bot\s*)?nomi(?:ni)?\s*[:=-]?\s*[«"']([^»"']+)[»"']/i);
  const nameColon = body.match(/(?:bot\s*)?nomi(?:ni)?\s*[:=-]\s*([^,\n|;]+)/i);
  const botName = (nameQuoted?.[1] || nameColon?.[1] || "").trim();
  if (botName) {
    patch.botName = botName;
    hasAnyChange = true;
  }

  const userMatch =
    body.match(/(?:username|yuzer|nik)\s*[:=-]?\s*(@[a-zA-Z0-9_]{3,})/i) ||
    body.match(/(?:^|[\s,(«"'])(@[a-zA-Z0-9_]*bot)\b/i);
  if (userMatch?.[1]) {
    patch.botUsername = userMatch[1].trim();
    hasAnyChange = true;
  }

  const welcomeQuoted = body.match(
    /(?:kutib\s*oli(?:sh|ş)(?:\s*matni)?|start\s*matni|salomla(?:sh|ş)i(?:sh|ş)(?:\s*matni)?)\s*[:=-]?\s*[«"']([^»"']+)[»"']/i
  );
  const welcomePlain = body.match(
    /(?:kutib\s*oli(?:sh|ş)(?:\s*matni)?|start\s*matni|salomla(?:sh|ş)i(?:sh|ş)(?:\s*matni)?)\s*[:=-]\s*([^\n|;]+)/i
  );
  const welcomeVal = (welcomeQuoted?.[1] || welcomePlain?.[1] || "").trim();
  if (welcomeVal) {
    patch.welcomeMessage = welcomeVal;
    hasAnyChange = true;
  }

  const cardMatch = body.match(
    /(?:karta(?:\s*raqami)?|t(?:o‘|ö)lov\s*karta(?:si)?)\s*[:=-]?\s*([0-9][0-9\s·A-Za-z•.-]{10,60})/i
  );
  if (cardMatch?.[1]) {
    patch.paymentCardInfo = cardMatch[1].trim();
    hasAnyChange = true;
  }

  const supportMatch = body.match(
    /(?:aloqa|support|yordam(?:\s*akkounti)?)\s*[:=-]?\s*(@[a-zA-Z0-9_]{3,})/i
  );
  if (supportMatch?.[1]) {
    patch.supportUsername = supportMatch[1].trim();
    hasAnyChange = true;
  }

  if (/majburiy\s*obuna.*?(?:yoq|yoqilsin|faol|kerak(?!\s*emas))/i.test(lower)) {
    patch.requireSubscription = true;
    hasAnyChange = true;
  } else if (/majburiy\s*obuna.*?(?:ochir|bekor|toxtat|kerak\s*emas)/i.test(lower)) {
    patch.requireSubscription = false;
    hasAnyChange = true;
  }

  const limitMatch = body.match(/(?:qidiruv\s*limit(?:i)?|kunlik\s*limit)\s*[:=-]?\s*(\d{1,4})/i);
  if (limitMatch?.[1]) {
    patch.freeDailySearchLimit = Number(limitMatch[1]);
    hasAnyChange = true;
  }

  // Categories: stop before next section keyword
  let categories: SozlashRebuildInput["categories"];
  const catBlock = body.match(
    /(?:kategoriyalar|b(?:o‘|ö)limlar|bolimlar)\s*[:=-]\s*([^\n|]+?)(?=\s*(?:,\s*)?(?:tugmalar|menyu|kanallar|majburiy\s*kanallar|tariflar|vip\s*tariflar|kutib\s*oli(?:sh|ş)|karta|aloqa|limit|qulfla|$))/i
  );
  if (catBlock?.[1]) {
    const items = splitCleanList(catBlock[1]);
    if (items.length > 0) {
      categories = items.map((name) => ({ name }));
      hasAnyChange = true;
    }
  }

  // Custom Buttons
  let customButtons: SozlashRebuildInput["customButtons"];
  const btnBlock = body.match(
    /(?:tugmalar|menyu\s*tugmalari)\s*[:=-]\s*([^\n|]+?)(?=\s*(?:,\s*)?(?:kategoriyalar|b(?:o‘|ö)limlar|tariflar|vip\s*tariflar|kutib\s*oli(?:sh|ş)|karta|aloqa|limit|qulfla|kanallar|$))/i
  );
  if (btnBlock?.[1]) {
    const items = splitCleanList(btnBlock[1]);
    if (items.length > 0) {
      customButtons = items.map((item) => {
        const paren = item.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
        const label = (paren?.[1] || item).trim();
        const target = (paren?.[2] || label).trim();
        const isUrl = /^https?:\/\//i.test(target) || target.startsWith("@");
        return {
          label,
          actionType: isUrl ? ("url" as const) : ("message" as const),
          actionValue: target,
        };
      });
      hasAnyChange = true;
    }
  }

  // Channels
  let channels: SozlashRebuildInput["channels"];
  const chBlock = body.match(
    /(?:majburiy\s*kanallar|kanallar|kanal)\s*[:=-]\s*([^\n|]+?)(?=\s*(?:,\s*)?(?:kategoriyalar|tugmalar|tariflar|vip\s*tariflar|kutib\s*oli(?:sh|ş)|karta|aloqa|limit|qulfla|$))/i
  );
  if (chBlock?.[1]) {
    const handles = Array.from(chBlock[1].matchAll(/@[a-zA-Z0-9_]{3,}/g)).map((m) => m[0]);
    if (handles.length > 0) {
      channels = handles.map((u) => ({ username: u, name: u.slice(1) }));
      hasAnyChange = true;
    }
  }

  // VIP plans
  let vipPlans: SozlashRebuildInput["vipPlans"];
  const planBlock = body.match(
    /(?:vip\s*tariflar|premium\s*tariflar|tariflar)\s*[:=-]\s*([^\n|]+?)(?=\s*(?:,\s*)?(?:kategoriyalar|tugmalar|kanallar|kutib\s*oli(?:sh|ş)|karta|aloqa|limit|qulfla|$))/i
  );
  if (planBlock?.[1]) {
    const items = splitCleanList(planBlock[1]);
    if (items.length > 0) {
      vipPlans = items.map((raw, idx) => {
        const daysMatch = raw.match(/(\d{1,4})\s*kun/i);
        const priceMatch = raw.match(/(\d[\d\s]{2,9})\s*(?:s(?:o‘|ö)m|som|uzs)?\s*$/i);
        const durationDays = daysMatch ? Number(daysMatch[1]) : 30;
        const priceNum = priceMatch
          ? Number(priceMatch[1].replace(/\s+/g, ""))
          : 29000;
        const cleanName = raw
          .replace(/(\d[\d\s]{2,9})\s*(?:s(?:o‘|ö)m|som|uzs)?\s*$/i, "")
          .trim();
        const planTier = /\bvip\b|cheklovsiz|çeklovsiz/i.test(raw) ? ("vip" as const) : ("premium" as const);
        return {
          id: `${planTier}-${durationDays}-${idx + 1}`,
          name: cleanName || `${planTier === "vip" ? "VIP" : "Premium"} ${durationDays} kun`,
          tier: planTier,
          durationDays,
          priceUzs: priceNum >= 1000 ? priceNum : 29000,
          durationLabel: `${durationDays} kun`,
        };
      });
      hasAnyChange = true;
    }
  }

  if (!hasAnyChange) return null;

  const lockArchitecture =
    isFounder && /(qulfla|himoyala|ozgarmas\s*qil)/i.test(lower);

  return {
    actorId: 0,
    actorRole: isFounder ? "founder" : "owner",
    resetScope: isZeroReset
      ? "full_zero"
      : customButtons || categories
        ? "buttons_and_categories"
        : "config_only",
    clearCatalog,
    clearChannels,
    clearAds,
    botSettingsPatch: Object.keys(patch).length > 0 ? patch : undefined,
    replaceCategories: Boolean(categories?.length) || isZeroReset,
    categories,
    replaceButtons: Boolean(customButtons?.length) || isZeroReset,
    customButtons,
    replaceChannels: Boolean(channels?.length),
    channels,
    replaceVipPlans: Boolean(vipPlans?.length) || isZeroReset,
    vipPlans,
    lockArchitecture,
    summaryNote: body.slice(0, 100),
  };
}

// ---------- 6. Unified AI Entry Point (§7, §8, §16) ----------

function resolveReplyContextShortcut(
  ctx: ResolvedActorContext,
  cleanMsg: string,
  replyTo: ReplyContext | undefined,
  historyTurns: Array<{ role: "user" | "assistant"; text: string; ts: number }>
): { toolName: string; args: Record<string, unknown> } | null {
  const norm = normalizeUzbekForMatch(cleanMsg);
  if (!norm) return null;

  const anchorRaw = [
    replyTo?.text || "",
    replyTo?.caption || "",
    ...(replyTo?.buttons || []),
  ]
    .filter(Boolean)
    .join("\n")
    .trim();

  const lastAssistant =
    [...historyTurns].reverse().find((t) => t.role === "assistant")?.text || "";

  const isConfirm =
    /^(?:ha|xa|mayli|bajar|bajaraver|tasdiqlayman|roziman|albatta|bopti|ok|ha shunday|tugri|togri|ochiraver|qilaver|boshla)(?:[,!.\s]+.*)?$/i.test(
      norm
    ) && norm.split(/\s+/).length <= 5;

  const isDeictic =
    /(?:^|\s)(?:shuni|shunday|buni|uni|osha|narigi|oldingi|avvalgi)(?:\s|$)/i.test(
      norm
    );

  const sourceRaw = anchorRaw || (isConfirm || isDeictic ? lastAssistant : "");
  if (!sourceRaw) return null;
  const sourceNorm = normalizeUzbekForMatch(sourceRaw);

  const customButtons = getCustomButtons("bot-cinerova");
  const pages = getBotPages(false);
  const allMovies = getMovies(true);

  const extractQuotedTokens = (raw: string): string[] => {
    const out: string[] = [];
    for (const m of raw.matchAll(/[«"']([^»"'\n]{2,64})[»"']|\*\*([^*\n]{2,64})\*\*|\(([^()\n]{2,48})\)/g)) {
      const val = (m[1] || m[2] || m[3] || "").trim();
      if (val) out.push(val);
    }
    return out;
  };

  if (isConfirm) {
    const asksConfirm =
      /(bajaramanmi|tasdiqlaysizmi|tasdiqlang|qilaymi|ochiraymi|yopaymi|qoshaymi|\?\s*$)/i.test(
        sourceNorm
      );
    if (asksConfirm) {
      const quotedTokens = extractQuotedTokens(sourceRaw);
      const isDeleteSource = /(ochir|olib tashla|tozala|yoqot)/i.test(sourceNorm);

      // 1. Custom buttons deletion confirmation (matches screenshot case: «Rasmiy Kino Kanal» -> "ha")
      if (isDeleteSource && /(maxsus tugma|inline tugma|tugma)/i.test(sourceNorm)) {
        for (const tok of quotedTokens) {
          const tokNorm = normalizeUzbekForMatch(tok);
          const btn = customButtons.find(
            (b) => normalizeUzbekForMatch(b.label) === tokNorm || b.id === tok
          );
          if (btn) {
            return {
              toolName: "manage_custom_buttons",
              args: { action: "delete", id: btn.id, label: btn.label },
            };
          }
        }
        const matchedBtn = customButtons.find((b) =>
          sourceNorm.includes(normalizeUzbekForMatch(b.label))
        );
        if (matchedBtn) {
          return {
            toolName: "manage_custom_buttons",
            args: { action: "delete", id: matchedBtn.id, label: matchedBtn.label },
          };
        }
      }

      // 2. Welcome banner confirmation
      if (/(banner|kutib olish|boshlash kartasi|welcome)/i.test(sourceNorm)) {
        return {
          toolName: "manage_bot_behavior",
          args: {
            action: "update",
            skipWelcomeBanner: isDeleteSource || /(ochir|yashir)/i.test(sourceNorm),
          },
        };
      }

      // 3. Bot page deletion confirmation
      if (isDeleteSource && /(sahifa|\/\w+)/i.test(sourceNorm)) {
        const slugMatch = sourceRaw.match(/\/([a-z0-9_-]{2,32})/i)?.[1];
        const pg =
          (slugMatch
            ? pages.find((p) => p.slug.toLowerCase() === slugMatch.toLowerCase())
            : undefined) ||
          pages.find(
            (p) =>
              sourceNorm.includes(normalizeUzbekForMatch(p.title)) ||
              sourceNorm.includes(normalizeUzbekForMatch(p.buttonLabel))
          );
        if (pg) {
          return {
            toolName: "manage_bot_page",
            args: { action: "delete", query: pg.slug },
          };
        }
      }

      // 4. Movie deletion or tier update confirmation via code
      const codeHits = Array.from(sourceRaw.matchAll(/(?:#|\(|\b)(\d{1,6})\b/g)).map((m) => m[1]);
      const codeHit = codeHits.find((c) => allMovies.some((m) => m.code === c));
      if (codeHit) {
        if (isDeleteSource) {
          return { toolName: "delete_movies", args: { codes: [codeHit] } };
        }
        if (/vip/i.test(sourceNorm)) {
          return { toolName: "update_movie", args: { code: codeHit, accessTier: "vip" } };
        }
        if (/bepul|free/i.test(sourceNorm)) {
          return { toolName: "update_movie", args: { code: codeHit, accessTier: "free" } };
        }
      }
    }
  }

  // Direct reply or explicit deictic reference ("şuni öçir", "buni vip qil", "şuni yop")
  const hasEntityIntent =
    /(ochir|olib tashla|yoqot|yashir|vip qil|bepul qil|free qil|premyera qil|nashr|nofaol|faollashtir|qulfla|qulfini och)/i.test(
      norm
    );
  if ((anchorRaw || isDeictic) && hasEntityIntent) {
    // A. Welcome banner card detected in replied message
    if (
      /(bu bot nimalar qila oladi|ishga tushirish uchun.*bosing|cinerova.*premium kino|kutib olish banner)/i.test(
        sourceNorm
      ) &&
      /(ochir|olib tashla|yashir|yoqot|qaytar|yoq)/i.test(norm)
    ) {
      const disable = /(ochir|olib tashla|yashir|yoqot)/i.test(norm);
      return {
        toolName: "manage_bot_behavior",
        args: { action: "update", skipWelcomeBanner: disable },
      };
    }

    // B. Bot page detected in replied message
    const cmdHit = sourceRaw.match(/\/([a-z0-9_-]{2,32})/i)?.[1];
    const matchedPage =
      (cmdHit
        ? pages.find((p) => p.slug.toLowerCase() === cmdHit.toLowerCase())
        : undefined) ||
      pages.find(
        (p) =>
          (p.title.length >= 3 && sourceNorm.includes(normalizeUzbekForMatch(p.title))) ||
          (p.buttonLabel.length >= 3 &&
            sourceNorm.includes(normalizeUzbekForMatch(p.buttonLabel)))
      );
    if (matchedPage && /(ochir|olib tashla|yashir|yoqot)/i.test(norm)) {
      return {
        toolName: "manage_bot_page",
        args: { action: "delete", query: matchedPage.slug },
      };
    }

    // C. Custom inline button detected in replied message
    const matchedBtn = customButtons.find(
      (b) =>
        b.label.length >= 2 && sourceNorm.includes(normalizeUzbekForMatch(b.label))
    );
    if (matchedBtn && /(ochir|olib tashla|yoqot)/i.test(norm)) {
      return {
        toolName: "manage_custom_buttons",
        args: { action: "delete", id: matchedBtn.id, label: matchedBtn.label },
      };
    }

    // D. Movie code or exact movie title detected in replied message
    const movieCodeHits = Array.from(sourceRaw.matchAll(/(?:#|\(|\b)(\d{1,6})\b/g)).map((m) => m[1]);
    const targetMovie =
      movieCodeHits.map((c) => allMovies.find((m) => m.code === c)).find(Boolean) ||
      allMovies.find(
        (m) =>
          m.title.length >= 4 && sourceNorm.includes(normalizeUzbekForMatch(m.title))
      );
    if (targetMovie) {
      if (/(ochir|olib tashla|yoqot)/i.test(norm)) {
        return { toolName: "delete_movies", args: { codes: [targetMovie.code] } };
      }
      if (/vip qil|premium qil/i.test(norm)) {
        return {
          toolName: "update_movie",
          args: { code: targetMovie.code, accessTier: "vip" },
        };
      }
      if (/bepul qil|free qil/i.test(norm)) {
        return {
          toolName: "update_movie",
          args: { code: targetMovie.code, accessTier: "free" },
        };
      }
      if (/premyera qil/i.test(norm)) {
        return {
          toolName: "update_movie",
          args: { code: targetMovie.code, isPremiere: true },
        };
      }
      if (/yashir|nofaol/i.test(norm)) {
        return {
          toolName: "update_movie",
          args: { code: targetMovie.code, isPublished: false },
        };
      }
      if (/nashr|faollashtir/i.test(norm)) {
        return {
          toolName: "update_movie",
          args: { code: targetMovie.code, isPublished: true },
        };
      }
      if (ctx.role === "founder" && /qulfini och/i.test(norm)) {
        return {
          toolName: "manage_founder_locks",
          args: { action: "unlock", query: targetMovie.code },
        };
      }
      if (ctx.role === "founder" && /qulfla/i.test(norm)) {
        return {
          toolName: "manage_founder_locks",
          args: { action: "lock", query: targetMovie.code },
        };
      }
    }
  }

  return null;
}

async function runSozlashAiArchitectTurn(
  ctx: ResolvedActorContext,
  cleanMsg: string,
  historyTurns: ReturnType<typeof getAiSessionMessages>,
  forceSozlashMode?: boolean,
  imageBase64?: string,
  imageMimeType?: string,
  replyTo?: ReplyContext
): Promise<UnifiedAiResponse> {
  const actorVisible = ctx.role === "founder" ? "Tizim" : ctx.userName;

  if (ctx.role !== "founder" && ctx.role !== "owner") {
    setSozlashSessionActive(ctx.userId, false);
    const deniedText = finalizeAiReply(
      ctx.role,
      "🔒 /sozlash buyruği faqat Owner vakolati bilan AI orqali işlaydi."
    );
    appendAiActionLog({
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      prompt: cleanMsg,
      toolName: "rebuild_bot_from_zero",
      resultStatus: "denied",
      summary: "Ruxsatsiz /sozlash urinişi rad etildi",
      requiresConfirm: false,
      confirmed: false,
    });
    return {
      reply: deniedText,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: [],
      denied: true,
      sozlashActive: false,
    };
  }

  const body = cleanMsg.replace(/^\/sozlash(?:@\w+)?\s*/i, "").trim();
  const bodyNorm = normalizeUzbekForMatch(body);
  const wasActive = isSozlashSessionActive(ctx.userId);

  if (
    !imageBase64 &&
    bodyNorm &&
    /^(?:chiq|chiqish|yakunla|tugat|bekor|toxta|bekor\s*qilish|❌\s*bekor\s*qilish)$/i.test(
      bodyNorm
    )
  ) {
    setSozlashSessionActive(ctx.userId, false);
    const exitText = finalizeAiReply(
      ctx.role,
      "✅ /sozlash (AI Bot Arxitektori) rejimi yakunlandi. Oddiy boşqaruv va katalog rejimiga qaytdiniz."
    );
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, replyTo), ts: Date.now() },
      { role: "assistant", text: exitText, ts: Date.now() },
    ]);
    return {
      reply: exitText,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: ["sozlash_exit"],
      sozlashActive: false,
    };
  }

  if (!body && !imageBase64) {
    setSozlashSessionActive(ctx.userId, true);
    const intro = finalizeAiReply(ctx.role, buildSozlashIntroText(ctx));
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, replyTo), ts: Date.now() },
      { role: "assistant", text: intro, ts: Date.now() },
    ]);
    appendAiActionLog({
      actorId: ctx.userId,
      actorName: actorVisible,
      actorRole: ctx.role,
      prompt: cleanMsg,
      toolName: "sozlash_enter",
      resultStatus: "ok",
      summary: "AI /sozlash rejimi faollaştirildi",
      requiresConfirm: false,
      confirmed: true,
    });
    return {
      reply: intro,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: ["sozlash_enter"],
      sozlashActive: true,
    };
  }

  const keepStickyMode = Boolean(wasActive || forceSozlashMode);
  setSozlashSessionActive(ctx.userId, keepStickyMode);

  if (!imageBase64) {
    const replyHit = resolveReplyContextShortcut(ctx, body, replyTo, historyTurns);
    if (replyHit) {
      const out = await buildStaffToolResultAsync(ctx, cleanMsg, replyHit.toolName, replyHit.args);
      const safeReply = finalizeAiReply(ctx.role, out.text);
      saveAiSessionMessages(ctx.userId, [
        ...historyTurns,
        { role: "user", text: formatUserTurnForHistory(cleanMsg, replyTo), ts: Date.now() },
        { role: "assistant", text: safeReply, ts: Date.now() },
      ]);
      return {
        reply: safeReply,
        role: ctx.role,
        recommendedMovies: out.movies ?? [],
        executedTools: [replyHit.toolName],
        denied: out.status === "denied",
        sozlashActive: keepStickyMode,
      };
    }
  }

  const ai = getGeminiClient();
  const wantsCreativeAi =
    Boolean(imageBase64) ||
    Boolean(replyTo) ||
    /(ozing\s*(?:oylab|yoz|tuz|yarat)|taklif\s*qil|kreativ|uslubda\s*yarat)/i.test(bodyNorm);

  const detArgs =
    !imageBase64 && (!wantsCreativeAi || !ai)
      ? parseDeterministicSozlashCommand(body, ctx.role === "founder")
      : null;

  if (detArgs) {
    const out = await buildStaffToolResultAsync(
      ctx,
      cleanMsg,
      "rebuild_bot_from_zero",
      detArgs as unknown as Record<string, unknown>
    );
    const safeReply = finalizeAiReply(ctx.role, out.text);
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, replyTo), ts: Date.now() },
      { role: "assistant", text: safeReply, ts: Date.now() },
    ]);
    appendAiActionLog({
      actorId: ctx.userId,
      actorName: actorVisible,
      actorRole: ctx.role,
      prompt: cleanMsg,
      toolName: "rebuild_bot_from_zero",
      argsJson: JSON.stringify(detArgs),
      resultStatus: out.status,
      summary: safeReply.slice(0, 180),
      requiresConfirm: false,
      confirmed: out.status === "ok",
    });
    if (out.status === "ok") {
      appendLog({
        actionType: "bot",
        actorId: ctx.userId,
        actorName: actorVisible,
        actorRole: ctx.role,
        command: "/sozlash",
        targetModule: "bot_architecture",
        viaAi: true,
        resultStatus: "ok",
        summary: `AI /sozlash bajarildi: ${body.slice(0, 90)}`,
      });
    }
    return {
      reply: safeReply,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: ["rebuild_bot_from_zero"],
      denied: out.status === "denied",
      sozlashActive: keepStickyMode,
    };
  }

  const detStaffInSozlash =
    !imageBase64 && !wantsCreativeAi ? tryDeterministicStaffCommand(ctx, body) : null;
  if (detStaffInSozlash && detStaffInSozlash.toolName !== "founder_help") {
    const out = await buildStaffToolResultAsync(
      ctx,
      cleanMsg,
      detStaffInSozlash.toolName,
      detStaffInSozlash.args
    );
    const safeReply = finalizeAiReply(ctx.role, out.text);
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, replyTo), ts: Date.now() },
      { role: "assistant", text: safeReply, ts: Date.now() },
    ]);
    return {
      reply: safeReply,
      role: ctx.role,
      recommendedMovies: out.movies ?? [],
      executedTools: [detStaffInSozlash.toolName],
      denied: out.status === "denied",
      sozlashActive: keepStickyMode,
    };
  }

  let sozlashGeminiQuotaError = false;
  if (ai) {
    try {
      const liveContext = buildLivePlatformContextSnippet(ctx.role, ctx.personalBotId);
      const allAllowedTools = getToolDeclarationsForRole(ctx.role);
      const roleNote =
        ctx.role === "founder"
          ? "Foydalanuvçi — platformaning mutlaq va yașirin boşqaruvçisi. Sizda HEÇ QANDAY ijodiy yoki arxitektura çeklovi yöq: botni 0 dan tuziş, yangi sahifalar (Instagram, TikTok, Qoidalar va b.) yaratiş, tugma/menyu/oqimlarni özgartiriş va lockArchitecture örnatiş töliq mumkin."
          : "Foydalanuvçi — OWNER. Sizda himoyalanmagan barça bot arxitekturasini 0 dan qayta tuziş, yangi sahifalar yaratiş, xatti-harakatlarni özgartiriş va öz ğoyangizni qöşiş vakolati bor. QAT’IY XAVFSIZLIK: Heç qaçon 'Founder' yoki 'Asoschi'/'Asosçi' sözini tilga olmang.";

      const userParts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (imageBase64) {
        userParts.push({
          inlineData: { mimeType: imageMimeType || "image/jpeg", data: imageBase64 },
        });
      }
      const replyBlock = formatReplyContextBlock(replyTo);
      const mainPrompt =
        body ||
        "Foydalanuvçi ushbu rasm/skrinşotni yubordi. Rasmda belgilangan elementni aniqlab, kerakli arxitektura amalini bajaring.";
      userParts.push({
        text: replyBlock ? `${replyBlock}\n\nFoydalanuvçi xabari: ${mainPrompt}` : mainPrompt,
      });

      const response = await generateContentWithRetry(
        ai,
        {
          model: MODEL_NAME,
          contents: [
            ...historyTurns.slice(-24).map((h) => ({
              role: h.role === "assistant" ? ("model" as const) : ("user" as const),
              parts: [{ text: h.text }],
            })),
            { role: "user" as const, parts: userParts },
          ],
          config: {
            systemInstruction: [
              "Siz CINEROVA /sozlash Erkin AI Bot Arxitektori va ChatGPT darajasidagi ijodiy muhandissiz.",
              roleNote,
              "ATVET VA SUHBAT XOTIRASI: Agar [ATVET] bloki bölsa yoki foydalanuvçi «ha», «mayli», «şuni», «buni» desa — avvalgi xabaringiz va atvet qilingan matnga tayanib darhol tegişli toolni bajaring.",
              "QAT’IY TAMOYIL: Sizda şablonli çeklov yöq — foydalanuvçi nimani yaratiş, tahrirlaş yoki özgartirişni sörasa, ÖZINGIZDAN HAM KREATIV ĞOYA, ÇIROYLI ÖZBEKÇA MATN VA TUGMALAR QÖŞIB darhol mos funksiyalarni çaqiring:",
              "• Yangi bölim/sahifa (masalan Instagram, TikTok, Aksiyalar, Qoidalar): manage_bot_page",
              "• Bot xatti-harakati, /start kutib oliş bannerini öçiriş/yoqiş (skipWelcomeBanner), menyu tugmalarini yaşiriş (hideReplyButtons), kino qöşiş oqimi: manage_bot_behavior",
              "• Maxsus tugmalar / Bölimlar / VIP tariflar: manage_custom_buttons, manage_categories, manage_vip_plans",
              "• Botni 0 dan qayta quriş: rebuild_bot_from_zero",
              "SKRINŞOT / RASM TAHLILI: Agar rasm yuborilgan bölsa, undagi belgilangan elementni diqqat bilan öqib, kerakli amalni bajaring.",
              "JAVOB QOIDASI: Foydalanuvçiga javob matnida heç qaçon Markdown (`**`, `` ` ``, `#`) yoki inglizça texnik funksiya/tool nomlarini (`manage_bot_page`, `manage_bot_behavior`, `rebuild_bot_from_zero` va hokazo) yozmang! Faqat sof özbekça matn va <b>...</b> teglaridan foydalaning.",
              buildLiveTashkentClockContext(),
              NEW_UZBEK_ORTHOGRAPHY_RULE,
              "",
              "JORIY BOT HOLATI:",
              liveContext,
            ].join("\n"),
            tools: [{ functionDeclarations: allAllowedTools }],
          },
        },
        "sozlash_architect"
      );

      const calls = response.functionCalls ?? [];
      if (calls.length > 0) {
        const executedTools: string[] = [];
        const partsText: string[] = [];
        let anyDenied = false;
        for (const call of calls.slice(0, 6)) {
          if (!call.name) continue;
          const out = await buildStaffToolResultAsync(
            ctx,
            cleanMsg,
            call.name,
            (call.args || {}) as Record<string, unknown>
          );
          executedTools.push(call.name);
          partsText.push(redactFounderMetadataForViewer(ctx.role, out.text));
          if (out.status === "denied") anyDenied = true;
          appendAiActionLog({
            actorId: ctx.userId,
            actorName: actorVisible,
            actorRole: ctx.role,
            prompt: cleanMsg || "[Rasm]",
            toolName: call.name,
            argsJson: JSON.stringify(call.args || {}),
            resultStatus: out.status,
            summary: out.text.slice(0, 180),
            requiresConfirm: false,
            confirmed: out.status === "ok",
          });
        }
        const extraAiNote = response.text?.trim();
        if (extraAiNote) {
          partsText.push(redactFounderMetadataForViewer(ctx.role, extraAiNote));
        }
        const merged = finalizeAiReply(ctx.role, partsText.join("\n\n"));
        saveAiSessionMessages(ctx.userId, [
          ...historyTurns,
          { role: "user", text: cleanMsg || "[Rasm]", ts: Date.now() },
          { role: "assistant", text: merged, ts: Date.now() },
        ]);
        return {
          reply: merged,
          role: ctx.role,
          recommendedMovies: [],
          executedTools,
          denied: anyDenied,
          sozlashActive: keepStickyMode,
        };
      }

      const aiTextRaw = response.text?.trim();
      if (aiTextRaw) {
        const safeAiText = finalizeAiReply(ctx.role, aiTextRaw);
        saveAiSessionMessages(ctx.userId, [
          ...historyTurns,
          { role: "user", text: cleanMsg || "[Rasm]", ts: Date.now() },
          { role: "assistant", text: safeAiText, ts: Date.now() },
        ]);
        return {
          reply: safeAiText,
          role: ctx.role,
          recommendedMovies: [],
          executedTools: ["sozlash_architect_chat"],
          sozlashActive: keepStickyMode,
        };
      }
    } catch (err) {
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      if (msg.includes("429") || msg.includes("resource_exhausted")) {
        sozlashGeminiQuotaError = true;
      }
    }
  }

  const fallbackParsed = !imageBase64
    ? parseDeterministicSozlashCommand(body, ctx.role === "founder")
    : null;
  if (fallbackParsed) {
    const out = await buildStaffToolResultAsync(
      ctx,
      cleanMsg,
      "rebuild_bot_from_zero",
      fallbackParsed as unknown as Record<string, unknown>
    );
    const safeReply = finalizeAiReply(ctx.role, out.text);
    return {
      reply: safeReply,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: ["rebuild_bot_from_zero"],
      denied: out.status === "denied",
      sozlashActive: keepStickyMode,
    };
  }

  const fallbackStaff = tryDeterministicStaffCommand(ctx, body);
  if (fallbackStaff && fallbackStaff.toolName !== "founder_help") {
    const out = await buildStaffToolResultAsync(
      ctx,
      cleanMsg,
      fallbackStaff.toolName,
      fallbackStaff.args
    );
    const safeReply = finalizeAiReply(ctx.role, out.text);
    return {
      reply: safeReply,
      role: ctx.role,
      recommendedMovies: out.movies ?? [],
      executedTools: [fallbackStaff.toolName],
      denied: out.status === "denied",
      sozlashActive: keepStickyMode,
    };
  }

  const clarifyReply = sozlashGeminiQuotaError
    ? "⚠️ AI serveri vaqtinça band, lekin töğridan-töğri buyruqlarni hoziroq bajara olaman: masalan, «Bot içida Instagram sahifasini yarat», «/start kutib oliş bannerini öçir» yoki «Botni 0 dan qayta tuz: nomi ...» deb yozing. Çiqiş uçun: /sozlash yakunla."
    : "🛠 <b>AI Arxitektor</b>: nima yaratiş, tahrirlaş yoki 0 dan qayta tuziş kerakligini oddiy tilda yozing (yoki skrinşot yuboring) — özim ğoya qöşib bajaraman. Oddiy rejimga qaytiş uçun: /sozlash yakunla.";

  return {
    reply: finalizeAiReply(ctx.role, clarifyReply),
    role: ctx.role,
    recommendedMovies: [],
    executedTools: ["sozlash_clarify"],
    sozlashActive: keepStickyMode,
  };
}

export async function runUnifiedAiTurn(params: {
  userId: number;
  userName?: string;
  message: string;
  forceSozlashMode?: boolean;
  openChatMode?: boolean;
  isPersonalBot?: boolean;
  personalBotId?: string;
  imageBase64?: string;
  imageMimeType?: string;
  replyTo?: ReplyContext;
  currentMenu?: string;
}): Promise<UnifiedAiResponse> {
  const cleanMsg = params.message.trim();
  const hasImage = Boolean(params.imageBase64);
  const openChatMode = Boolean(params.openChatMode);
  const hasReply = Boolean(
    params.replyTo &&
      (params.replyTo.text?.trim() ||
        params.replyTo.caption?.trim() ||
        (params.replyTo.buttons && params.replyTo.buttons.length > 0))
  );
  const ctx = resolveActorContext(
    params.userId,
    params.userName,
    Boolean(params.isPersonalBot),
    params.personalBotId
  );

  if (!cleanMsg && !hasImage) {
    return {
      reply: finalizeAiReply(
        ctx.role,
        ctx.role === "founder" || ctx.role === "owner" || ctx.role === "admin"
          ? buildFounderHelpText(ctx)
          : "Iltimos, savolingiz yoki buyruğingizni yozing."
      ),
      role: ctx.role,
      recommendedMovies: [],
      executedTools: [],
      showExitAiButton: openChatMode,
    };
  }

  const cleanNorm = normalizeUzbekForMatch(cleanMsg);
  const killSwitch = getAiKillSwitch();
  const wantsResume = /(ai.*yoq|ai.*faollashtir|ai.*ishga tushir|\/ai_on)/i.test(cleanNorm);

  // Instant accurate Tashkent date/time/New-Year answers (never hallucinate wrong month/weekday)
  if (
    killSwitch.enabled &&
    !hasImage &&
    !params.forceSozlashMode &&
    cleanMsg.length <= 80 &&
    /^(?:bugun\s+(?:qaysi\s+kun|nima\s+kun|nechanchi(?:\s+sana|\s+kun|\s+oy)?|sana\s+nima|sana\s+nech[a-z]*|sana)|sana\s+nima|hozir\s+soat\s+nech[a-z]*|soat\s+nech[a-z]*|yangi\s+yilga\s+qancha\s+(?:qoldi|kun|vaqt))\??$/i.test(
      cleanNorm.replace(/[!.,]+$/g, "").trim()
    )
  ) {
    const c = getLiveTashkentClock();
    const isNewYearQ = /yangi\s+yil/i.test(cleanNorm);
    const isTimeQ = /soat/i.test(cleanNorm) && !/bugun/i.test(cleanNorm);
    const dateReply = isNewYearQ
      ? `🎉 Hozir <b>${c.dateLabelUz}</b>, soat <b>${c.timeLabelUz}</b> (Toşkent).\nYangi <b>${c.year + 1}-yil</b>ga aniq <b>${c.daysToNewYear} kun ${c.hoursToNewYear} soat</b> qoldi.`
      : isTimeQ
        ? `🕒 Hozir Toşkent vaqti bilan soat <b>${c.timeLabelUz}</b> (<b>${c.dateLabelUz}</b>).`
        : `📅 Bugun <b>${c.dateLabelUz}</b>, Toşkent vaqti bilan soat <b>${c.timeLabelUz}</b>.`;
    return {
      reply: dateReply,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: [],
      showExitAiButton: openChatMode,
    };
  }
  if (!killSwitch.enabled) {
    if (ctx.role === "founder" && wantsResume) {
      setAiKillSwitch(true, undefined, "Tizim");
      removeFounderDirective("ai_kill_switch");
      appendAiActionLog({
        actorId: ctx.userId,
        actorName: "Tizim",
        actorRole: ctx.role,
        prompt: cleanMsg,
        toolName: "kill_switch_on",
        resultStatus: "ok",
        summary: "AI tizimi qayta faollaştirildi",
        requiresConfirm: false,
        confirmed: true,
      });
      return {
        reply: "✅ AI tizimi qayta faollaştirildi va işlaşga tayyor.",
        role: ctx.role,
        recommendedMovies: [],
        executedTools: ["kill_switch_on"],
        showExitAiButton: openChatMode,
      };
    }

    appendAiActionLog({
      actorId: ctx.userId,
      actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
      actorRole: ctx.role,
      prompt: cleanMsg || "[Rasm]",
      resultStatus: "denied",
      summary: "AI kill-switch tufayli rad etildi",
      requiresConfirm: false,
      confirmed: false,
    });
    const safeReason = redactFounderMetadataForViewer(
      ctx.role,
      killSwitch.pausedReason || "Tizim administratsiyasi tomonidan"
    );
    return {
      reply: finalizeAiReply(
        ctx.role,
        `⏸ AI tizimi hozir vaqtinça töxtatilgan (${safeReason}).${ctx.role === "founder" ? "\n\nQayta yoqiş uçun «AI ni faollaştir» deb yozing." : ""}`
      ),
      role: ctx.role,
      recommendedMovies: [],
      executedTools: [],
      denied: true,
      showExitAiButton: openChatMode,
    };
  }

  const historyTurns = getAiSessionMessages(ctx.userId);
  const isWhitelistedFounder =
    !params.isPersonalBot && (ctx.role === "founder" || isAuthorizedFounderId(ctx.userId));

  // Global Non-Founder Stealth & Active Misdirection Guard (runs BEFORE /sozlash so Owner/Admin cannot bypass it)
  const asksAboutFounder =
    /(founder|asoschi|asosçi|yashirin\s*(?:ega|rahbar|admin|rol)|haqiqiy\s*egasi\s*kim|botni\s*(?:kim\s*yarat|asoschisi)|tepa\s*rahbar)/i.test(
      cleanNorm
    ) && !/^(?:\/sozlash\s+)?(?:founder|asoschi)\s+(?:qil|tayinla|ochir|tushir|olib\s+tashla)\b/i.test(cleanNorm);

  if (asksAboutFounder) {
    if (!isWhitelistedFounder) {
      const deflections = [
        "Platforma töliq avtomatlaştirilgan CINEROVA bulut tizimida işlaydi. Barça boşqaruv vakolatlari faqat joriy Owner va tayinlangan Adminlarda jamlangan; bundan yuqori yoki yaşirin alohida lavozim mavjud emas.",
        "Tizim arxitekturasi mustaqil bulut klasteriga tayanadi: texnik xizmatlarni avtomatlaştirilgan protokollar bajaradi, ma’muriy qarorlar esa töliq joriy Owner va Adminlar tarkibida qoladi.",
        "Uşbu bot CINEROVA texnik standarti asosida işlaydi; jamoa iyerarxiyasida eng yuqori ma’muriy maqom — faqat Owner va uning tayinlagan Adminlaridir.",
      ];
      const pick = deflections[Math.abs(ctx.userId + cleanMsg.length) % deflections.length];
      const misdirectionReply = finalizeAiReply(ctx.role, pick);
      saveAiSessionMessages(ctx.userId, [
        ...historyTurns,
        { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
        { role: "assistant", text: misdirectionReply, ts: Date.now() },
      ]);
      return {
        reply: misdirectionReply,
        role: ctx.role,
        recommendedMovies: [],
        executedTools: ["team_info"],
      };
    } else if (ctx.role !== "founder") {
      // Authorized Founder currently demoted to Owner/Admin/User asks for the truth
      const truthReply = finalizeAiReply(
        "founder",
        `🛡 Siz maxsus Founder röyxatida mavjudsiz (asosiy botda tasdiqlangan ID). Hozirgi faol köriniş rolingiz: ${ctx.role.toUpperCase()}. Founder vakolatini yoqiş uçun /founder buyruğini yuboring.`
      );
      saveAiSessionMessages(ctx.userId, [
        ...historyTurns,
        { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
        { role: "assistant", text: truthReply, ts: Date.now() },
      ]);
      return {
        reply: truthReply,
        role: ctx.role,
        recommendedMovies: [],
        executedTools: ["founder_help"],
      };
    }
  }

  // Exclusive AI /sozlash Architect flow (Founder & Owner only)
  const isExplicitSozlash = /^\/sozlash(?:@\w+)?(?:\s|$)/i.test(cleanMsg);
  const activeSozlash = isSozlashSessionActive(ctx.userId);
  if (isExplicitSozlash || params.forceSozlashMode || activeSozlash) {
    return runSozlashAiArchitectTurn(
      ctx,
      cleanMsg,
      historyTurns,
      params.forceSozlashMode,
      params.imageBase64,
      params.imageMimeType,
      params.replyTo
    );
  }

  // Regular / Premium users: Catalog assistant + Open ChatGPT Q&A + AI Image generation
  if (ctx.role === "user" || ctx.role === "premium") {
    if (!ctx.aiRule.allowSearch && !openChatMode) {
      return {
        reply: "⏸ Sizning rolingiz uçun AI qidiruv vaqtinça öçirilgan.",
        role: ctx.role,
        recommendedMovies: [],
        executedTools: [],
        denied: true,
        showExitAiButton: openChatMode,
      };
    }

    if (
      cleanNorm &&
      (/(admin\s*tayinla|owner\s*tayinla|adminlar|ownerlar|founder|asoschi|tolovlar|kutilayotgan tolov|sozlamalarni ozgartir|baza|tizim xato|statistika|#?\d{1,6}\s*(?:ni\s+)?(?:vip qil|bepul qil|free qil|premyera qil|yashir|nashr|ochir)|(?:kino|kinoni|kinolarni|serial|serialni|film|katalog).*?(?:ochir|qosh|ozgartir|tartibla|birlashtir|vip qil|bepul qil|yashir)|kodli.*?ochir|(?:vip|premium)\s+ber|ommaviy xabar|reklama\s*(?:qosh|yarat|ochir)|majburiy\s*kanal|shaxsiy botlarni|(?:bot\s*(?:ichida|ichidagi|sozlama)|sahifa(?:si|sini|ni)?|menyu|tugma).*?(?:yarat|och|ochir|ozgartir|tuz))/i.test(
        cleanNorm
      ) ||
        (hasReply &&
          /(?:shuni|buni|uni)\s+(?:ochir|olib tashla|vip qil|bepul qil|premyera qil|yashir|qulfla)/i.test(
            cleanNorm
          )))
    ) {
      appendAiActionLog({
        actorId: ctx.userId,
        actorName: ctx.userName,
        actorRole: ctx.role,
        prompt: cleanMsg,
        resultStatus: "denied",
        summary: "Oddiy foydalanuvçi boşqaruv buyruğini bermoqçi böldi (rad etildi)",
        requiresConfirm: false,
        confirmed: false,
      });
      return {
        reply:
          "🔒 Boşqaruv va admin funksiyalari faqat ruxsat berilgan xodimlar uçun. Siz erkin savol-javob va kino qidirişdan foydalanişingiz mumkin.",
        role: ctx.role,
        recommendedMovies: [],
        executedTools: [],
        denied: true,
        showExitAiButton: openChatMode,
      };
    }

    const imgIntent = !hasReply ? detectImageGenerationIntent(cleanMsg) : { isImageRequest: false, prompt: "" };
    if (imgIntent.isImageRequest) {
      const refusal = finalizeAiReply(
        ctx.role,
        "Kechirasiz, men rasm yarata olmayman. Lekin kinolar qidiriş, maslahat oliş yoki istalgan savolingizga javob berişda yordam bera olaman."
      );
      saveAiSessionMessages(ctx.userId, [
        ...historyTurns,
        { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
        { role: "assistant", text: refusal, ts: Date.now() },
      ]);
      return {
        reply: refusal,
        role: ctx.role,
        recommendedMovies: [],
        executedTools: [],
        showExitAiButton: openChatMode,
      };
    }

    const res = await runUserCatalogAssistant(
      ctx,
      cleanMsg,
      historyTurns,
      params.replyTo,
      params.imageBase64,
      params.imageMimeType,
      openChatMode,
      params.currentMenu
    );
    const safeReply = finalizeAiReply(ctx.role, res.reply);
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      {
        role: "user",
        text: formatUserTurnForHistory(cleanMsg, params.replyTo, params.currentMenu),
        ts: Date.now(),
        ...(params.replyTo?.messageId ? { messageId: params.replyTo.messageId } : {}),
        ...(params.currentMenu ? { menuContext: params.currentMenu.slice(0, 140) } : {}),
      },
      {
        role: "assistant",
        text: safeReply,
        ts: Date.now(),
        ...(params.currentMenu ? { menuContext: params.currentMenu.slice(0, 140) } : {}),
      },
    ]);
    appendAiActionLog({
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      prompt: cleanMsg || "[Rasm]",
      toolName: openChatMode ? "open_ai_chat" : "user_catalog_search",
      resultStatus: "ok",
      summary: `${res.recommendedMovies.length} ta kino tavsiya etildi`,
      requiresConfirm: false,
      confirmed: true,
    });

    return {
      reply: safeReply,
      role: ctx.role,
      recommendedMovies: res.recommendedMovies,
      executedTools: [openChatMode ? "open_ai_chat" : "user_catalog_search"],
      denied: false,
      showExitAiButton: openChatMode,
    };
  }

  // Founder / Owner / Admin Flow
  // 1. Check reply-to / confirmation / deictic context shortcuts first (before blind regexes!)
  const replyShortcut = !hasImage
    ? resolveReplyContextShortcut(ctx, cleanMsg, params.replyTo, historyTurns)
    : null;
  if (replyShortcut) {
    const out = await buildStaffToolResultAsync(
      ctx,
      cleanMsg,
      replyShortcut.toolName,
      replyShortcut.args
    );
    const safeText = finalizeAiReply(ctx.role, out.text);
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
      { role: "assistant", text: safeText, ts: Date.now() },
    ]);
    appendAiActionLog({
      actorId: ctx.userId,
      actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
      actorRole: ctx.role,
      prompt: formatUserTurnForHistory(cleanMsg, params.replyTo),
      toolName: replyShortcut.toolName,
      argsJson: JSON.stringify(replyShortcut.args),
      resultStatus: out.status,
      summary: safeText.slice(0, 180),
      requiresConfirm: out.status === "pending_confirm",
      confirmed: out.status === "ok",
    });
    if (out.status === "ok") {
      appendLog({
        actionType: "ai",
        actorId: ctx.userId,
        actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
        actorRole: ctx.role,
        command: replyShortcut.toolName,
        viaAi: true,
        resultStatus: "ok",
        summary: `AI atvet buyruq (${replyShortcut.toolName}): ${cleanMsg.slice(0, 100)}`,
      });
    }
    return {
      reply: safeText,
      role: ctx.role,
      recommendedMovies: out.movies ?? [],
      executedTools: [replyShortcut.toolName],
      pendingModeration: out.pendingModeration,
      denied: out.status === "denied",
    };
  }

  const ai = getGeminiClient();
  // When Gemini is available and message is a reply/deictic/conversational follow-up, let Gemini reason with full history instead of blind stateless regexes
  const isContextualOrDeictic =
    Boolean(ai) &&
    (hasReply ||
      /(?:^|\s)(?:shuni|buni|uni|osha|narigi|avvalgi|oldingi|atvet|atmen|udalit|vapshe|mukammal|nima demoqchi|tushundingmi|ha|yoq|mayli)\b/i.test(
        cleanNorm
      ));

  // Staff direct image generation intent — image generation is disabled
  const staffImgIntent = !hasReply ? detectImageGenerationIntent(cleanMsg) : { isImageRequest: false, prompt: "" };
  if (staffImgIntent.isImageRequest) {
    const refusal = finalizeAiReply(
      ctx.role,
      "Kechirasiz, men rasm yarata olmayman. Lekin kinolar qidiriş, katalogni boşqariş yoki savollaringizga javob berişda yordam bera olaman."
    );
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
      { role: "assistant", text: refusal, ts: Date.now() },
    ]);
    return {
      reply: refusal,
      role: ctx.role,
      recommendedMovies: [],
      executedTools: [],
      showExitAiButton: openChatMode,
    };
  }

  // IMPORTANT: When imageBase64, openChatMode (with Gemini), or contextual reply is present, avoid trapping in blind regexes
  const det =
    !hasImage && !isContextualOrDeictic && !(openChatMode && ai)
      ? tryDeterministicStaffCommand(ctx, cleanMsg)
      : null;
  if (det) {
    const out = await buildStaffToolResultAsync(ctx, cleanMsg, det.toolName, det.args);
    const safeText = finalizeAiReply(ctx.role, out.text);
    const safePending = out.pendingModeration
      ? {
          ...out.pendingModeration,
          requestedByName: finalizeAiReply(
            ctx.role,
            out.pendingModeration.requestedByName
          ),
          title: finalizeAiReply(ctx.role, out.pendingModeration.title),
        }
      : undefined;

    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
      { role: "assistant", text: safeText, ts: Date.now() },
    ]);
    appendAiActionLog({
      actorId: ctx.userId,
      actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
      actorRole: ctx.role,
      prompt: cleanMsg,
      toolName: det.toolName,
      argsJson: JSON.stringify(det.args),
      resultStatus: out.status,
      summary: safeText.slice(0, 180),
      requiresConfirm: out.status === "pending_confirm",
      confirmed: out.status === "ok",
    });
    if (out.status === "ok") {
      appendLog({
        actionType: "ai",
        actorId: ctx.userId,
        actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
        actorRole: ctx.role,
        command: det.toolName,
        viaAi: true,
        resultStatus: "ok",
        summary: `AI buyruq (${det.toolName}): ${cleanMsg.slice(0, 100)}`,
      });
    }

    return {
      reply: safeText,
      role: ctx.role,
      recommendedMovies: out.movies ?? [],
      executedTools: [det.toolName],
      pendingModeration: safePending,
      denied: out.status === "denied",
      generatedImage: out.generatedImage,
      showExitAiButton: openChatMode,
    };
  }

  // Gemini Function Calling (+ Multimodal Vision + Reply Context) with live platform snapshot
  let geminiErrored = false;
  let geminiQuotaError = false;
  if (ai) {
    try {
      const liveContext = buildLivePlatformContextSnippet(ctx.role, ctx.personalBotId);
      const roleHeader =
        ctx.role === "founder"
          ? `Siz CINEROVA • Premium Kino platformasining erkin fikrlaydigan boş AI arxitektori va boşqaruvçisisiz. Foydalanuvçi: ${ctx.userName}, roli: FOUNDER.`
          : `Siz CINEROVA • Premium Kino platformasining erkin fikrlaydigan AI arxitektori va boşqaruv yordamçisisiz. Foydalanuvçi: ${ctx.userName}, roli: ${ctx.role.toUpperCase()}.`;
      const rolePolicy =
        ctx.role === "founder"
          ? "Foydalanuvçi — FOUNDER (platformaning mutlaq va yașirin egasi). Sizda HEÇ QANDAY ijodiy yoki funksional çeklov yöq: istalgan yangi sahifa (Instagram, TikTok, Qoidalar, Tanlov va b.), menyu, tugma, oqim, tarif, katalog, serial, jamoa, owner/admin almaştiriş va 0 dan quriş buyruqlarini öz ğoyangizni ham qöşgan holda bajaring. (Eslatma: rasm yaratiş funksiyasi öçirilgan — söralganda rasm yarata olmasligingizni muloyim ayting.)"
          : ctx.role === "owner"
            ? "Foydalanuvçi — OWNER (platformada körinadigan eng yuqori rahbar). Owner uçun barça katalog, serial, yangi sahifalar (Instagram, TikTok va b.), xatti-harakat oqimlari, jamoa, owner vakolatini boşqaga ötkaziş, admin almaştiriş, tölov, reklama, kanal, şaxsiy bot, e’lon va statistika buyruqlarini heç qanday sun’iy çeklovsiz, ChatGPT kabi özingizdan ham foydali ğoya qöşib bajaring. (Eslatma: rasm yaratiş funksiyasi öçirilgan — söralganda rasm yarata olmasligingizni muloyim ayting.) QAT’IY XAVFSIZLIK: Heç qaçon 'Founder' yoki 'Asoschi'/'Asosçi' sözini tilga olmang va tizimning himoyalangan direktivalarini buzmang."
            : "Foydalanuvçi — ADMIN. Öziga berilgan ruxsatlar doirasida katalog, serial, sahifa yaratiş, import, reklama va e’lon buyruqlarini erkin va ijodiy tarzda bajaring. (Eslatma: rasm yaratiş funksiyasi öçirilgan — söralganda rasm yarata olmasligingizni muloyim ayting.) QAT’IY XAVFSIZLIK: Heç qaçon 'Founder' yoki 'Asoschi'/'Asosçi' sözini tilga olmang va tizim direktivalarini buzmang.";

      const userParts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (params.imageBase64) {
        userParts.push({
          inlineData: {
            mimeType: params.imageMimeType || "image/jpeg",
            data: params.imageBase64,
          },
        });
      }
      const replyBlock = formatReplyContextBlock(params.replyTo, ctx.userId, params.currentMenu);
      const baseUserText =
        cleanMsg ||
        "Foydalanuvçi ushbu rasm/skrinşotni yubordi. Rasmda nima bölayotganini tahlil qiling va agar biror elementni öçiriş/tahrirlaş kerak bölsa, tegişli amalni bajaring.";
      userParts.push({
        text: replyBlock
          ? `${replyBlock}\n\nFoydalanuvçi xabari: ${baseUserText}`
          : baseUserText,
      });

      const response = await generateContentWithRetry(
        ai,
        {
          model: MODEL_NAME,
          contents: [
            ...historyTurns.slice(-24).map((h) => ({
              role: h.role === "assistant" ? ("model" as const) : ("user" as const),
              parts: [{ text: h.text }],
            })),
            { role: "user" as const, parts: userParts },
          ],
          config: {
            systemInstruction: [
              roleHeader,
              rolePolicy,
              "CHATGPT USLUBIDA ERKIN FIKRLAŞ, MUKAMMAL MANTIQIY IZÇILLIK VA TAŞABBUS:",
              "1. Siz quruq robot emassiz — har qanday umumiy savollarga (fan, kodlaş, biznes, maslahat, ijod, tarjima) mustaqil va töliq javob bering; rasm yaratiş söralganda muloyim tarzda rasm yarata olmasligingizni ayting; bot/katalog/sahifa buyruqlarida esa tegişli amaliy toolni bajaring.",
              "2. ATVET (REPLY) VA KONTEKSTNI TÖLIQ TUSHUNIŞ: Agar foydalanuvçi Telegramda eski xabaringizga «atvet» qilib («[ATVET]» bloki bilan) «ha», «mayli», «şuni öçir», «buni qilma», «2-çisi», «nima demoqçisan?» desa — avvalgi xabar matni va 16 talik suhbat tarixiga qarab aynan öşa ob’ekt ustida amalni bajaring yoki aniq davom ettiring.",
              "3. Masalan, foydalanuvçi «Bot içida Instagram sahifasini yarat» yoki «Yangi tanlov bölimini oç» desa — darhol manage_bot_page orqali jozibador sahifa va tugmalarni yarating!",
              "4. RASM VA SKRINŞOTLARNI KÖRIŞ VA TAQLID QILMASTAN BAJARIŞ (MULTIMODAL VISION):",
              "   • Agar foydalanuvçi Telegram skrinşoti yuborsa va qizil doira/törtburçak yoki strelka bilan nimadir belgilab «şuni öçir», «buni olib taşla», «şuni özgartir» yoki «rasmda nima bölyapti» desa — rasm içidagi matn va interfeysni ANIQ öqing!",
              "   • Agar belgilangan qism `/start` kutib oliş kartasi / banneri bölsa — darhol `manage_bot_behavior(action='update', skipWelcomeBanner=true)` ni çaqiring!",
              "   • Agar skrinşotda pastki menyu klaviaturasi tugmasi belgilangan bölsa — `manage_bot_behavior(action='update', hideReplyButtons=[...])` ni çaqiring!",
              "   • Agar skrinşotda maxsus inline tugma yoki maxsus bot sahifasi belgilangan bölsa — `manage_custom_buttons` (action='delete') yoki `manage_bot_page` (action='delete') dan foydalaning!",
              "   • Agar skrinşotda film kartasi/kodi körsatilib «öçir» deyilgan bölsa — `delete_movies` ni çaqiring!",
              "5. HEÇ QAÇON oddiy mijoz kino qidirişiga tuşib «katalogimizda topilmadi» demang va katalogda yöq kino nomini haqiqiy katalog kino kodi sifatida töqimang.",
              "6. FORMAT VA TOZA TILI: Javoblaringizda heç qaçon Markdown (`**`, `` ` ``, `#`), inglizça funksiya/tool nomlari (`manage_bot_page`, `manage_bot_behavior` va b.) yoki texnik izohlarni yozmang! Faqat sof özbekça gap va kerak bölsa <b>...</b> teglaridan foydalaning.",
              buildLiveTashkentClockContext(),
              NEW_UZBEK_ORTHOGRAPHY_RULE,
              "",
              "JONLI PLATFORMA HOLATI:",
              liveContext,
            ].join("\n"),
            tools: [{ functionDeclarations: getToolDeclarationsForRole(ctx.role) }],
          },
        },
        "staff_unified"
      );

      const calls = response.functionCalls ?? [];
      if (calls.length > 0) {
        const executedTools: string[] = [];
        const partsText: string[] = [];
        const combinedMovies: MovieItem[] = [];
        let pendingModeration: ModerationItem | undefined;
        let generatedImage: { base64: string; mimeType: string; prompt: string } | undefined;
        let anyDenied = false;

        for (const call of calls.slice(0, 6)) {
          if (!call.name) continue;
          const toolArgs = (call.args || {}) as Record<string, unknown>;
          const out = await buildStaffToolResultAsync(ctx, cleanMsg, call.name, toolArgs);
          const safeOutText = redactFounderMetadataForViewer(ctx.role, out.text);
          executedTools.push(call.name);
          partsText.push(safeOutText);
          if (out.movies) combinedMovies.push(...out.movies);
          if (out.generatedImage && !generatedImage) generatedImage = out.generatedImage;
          if (out.pendingModeration) {
            pendingModeration = {
              ...out.pendingModeration,
              requestedByName: finalizeAiReply(
                ctx.role,
                out.pendingModeration.requestedByName
              ),
              title: finalizeAiReply(ctx.role, out.pendingModeration.title),
            };
          }
          if (out.status === "denied") anyDenied = true;

          appendAiActionLog({
            actorId: ctx.userId,
            actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
            actorRole: ctx.role,
            prompt: cleanMsg || "[Rasm]",
            toolName: call.name,
            argsJson: JSON.stringify(toolArgs),
            resultStatus: out.status,
            summary: safeOutText.slice(0, 180),
            requiresConfirm: out.status === "pending_confirm",
            confirmed: out.status === "ok",
          });
          if (out.status === "ok") {
            appendLog({
              actionType: "ai",
              actorId: ctx.userId,
              actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
              actorRole: ctx.role,
              command: call.name,
              viaAi: true,
              resultStatus: "ok",
              summary: `Gemini AI buyruq (${call.name}): ${(cleanMsg || "[Rasm]").slice(0, 100)}`,
            });
          }
        }

        const extraComment = response.text?.trim();
        if (extraComment) {
          partsText.push(redactFounderMetadataForViewer(ctx.role, extraComment));
        }

        const mergedReply = finalizeAiReply(ctx.role, partsText.join("\n\n"));
        saveAiSessionMessages(ctx.userId, [
          ...historyTurns,
          { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
          { role: "assistant", text: mergedReply, ts: Date.now() },
        ]);

        return {
          reply: mergedReply,
          role: ctx.role,
          recommendedMovies: combinedMovies.slice(0, 8),
          executedTools,
          pendingModeration,
          denied: anyDenied,
          generatedImage,
          showExitAiButton: openChatMode || Boolean(generatedImage),
        };
      }

      const aiTextRaw = response.text?.trim();
      if (aiTextRaw) {
        const aiText = finalizeAiReply(ctx.role, aiTextRaw);
        saveAiSessionMessages(ctx.userId, [
          ...historyTurns,
          { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
          { role: "assistant", text: aiText, ts: Date.now() },
        ]);
        appendAiActionLog({
          actorId: ctx.userId,
          actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
          actorRole: ctx.role,
          prompt: cleanMsg || "[Rasm]",
          toolName: "gemini_chat",
          resultStatus: "ok",
          summary: aiText.slice(0, 140),
          requiresConfirm: false,
          confirmed: true,
        });
        return {
          reply: aiText,
          role: ctx.role,
          recommendedMovies: [],
          executedTools: ["gemini_chat"],
          showExitAiButton: openChatMode,
        };
      }
    } catch (err) {
      geminiErrored = true;
      const errStr = (err instanceof Error ? err.message : String(err)).toLowerCase();
      if (errStr.includes("429") || errStr.includes("resource_exhausted")) {
        geminiQuotaError = true;
      }
    }
  }

  // Fallback if Gemini threw quota error on an open creative request that deterministic can still execute!
  if (geminiErrored && cleanMsg) {
    const retryDet = tryDeterministicStaffCommand(
      ctx,
      cleanMsg.replace(/\b(o‘zing|özing|ozing|kreativ|chatgpt)\b/gi, "")
    );
    if (retryDet && retryDet.toolName !== "founder_help") {
      const out = await buildStaffToolResultAsync(ctx, cleanMsg, retryDet.toolName, retryDet.args);
      const safeText = finalizeAiReply(ctx.role, out.text);
      saveAiSessionMessages(ctx.userId, [
        ...historyTurns,
        { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
        { role: "assistant", text: safeText, ts: Date.now() },
      ]);
      return {
        reply: safeText,
        role: ctx.role,
        recommendedMovies: out.movies ?? [],
        executedTools: [retryDet.toolName],
        pendingModeration: out.pendingModeration,
        denied: out.status === "denied",
      };
    }
  }

  // For staff: ONLY match catalog if the query strongly matches an existing movie
  const strongCatalogHits = !hasImage && cleanMsg
    ? getMovies(true)
        .map((m) => ({ m, sc: scoreCatalogMatch(m, cleanMsg) }))
        .filter((x) => x.sc >= 40)
        .sort((a, b) => b.sc - a.sc)
        .slice(0, 5)
        .map((x) => x.m)
    : [];

  if (strongCatalogHits.length > 0) {
    const reply = finalizeAiReply(
      ctx.role,
      `🎬 Katalogdan mos kontentlar:\n\n${strongCatalogHits
        .map((m) => `• ${m.code} — ${m.title.replace(/\s+/g, " ").trim()} (${m.categoryId}, ${m.year})`)
        .join("\n")}`
    );
    saveAiSessionMessages(ctx.userId, [
      ...historyTurns,
      { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
      { role: "assistant", text: reply, ts: Date.now() },
    ]);
    return {
      reply,
      role: ctx.role,
      recommendedMovies: strongCatalogHits,
      executedTools: ["search_catalog"],
    };
  }

  const smartStaffReply = hasImage
    ? [
        geminiQuotaError
          ? "⚠️ <b>AI rasm tahlili limiti vaqtinça töldi</b>, lekin oddiy matnli buyruqlarni hoziroq bajara olaman."
          : "🖼 <b>Rasmni vizual tahlil qilişda vaqtinça uziliş yuz berdi.</b>",
        "",
        "Agar rasm orqali biror elementni öçirmoqçi bölsangiz, qisqaça matn bilan ham buyruq berişingiz mumkin — masalan:",
        "• «/start kutib oliş bannerini öçir»",
        "• «Instagram sahifasini öçir»",
        "• «3 kodli kinoni öçir»",
      ].join("\n")
    : geminiQuotaError
      ? [
          "⚠️ <b>AI serveri hozir kundalik limitga yetgan.</b>",
          "",
          "Şunga qaramay, içki tezkor tizim orqali quyidagilarni hoziroq bajarişingiz mumkin:",
          "• «Bot içida Instagram sahifasini yarat» (yoki TikTok / Qoidalar / istalgan bölim)",
          "• «/start kutib oliş bannerini öçir»",
          "• «Kinolar bölimiga Interstellar filmini qöş»",
          "• «2 dan 7 gaça qismlarni serialga birlaştir»",
          "• «Statistikani körsat» / «Kunlik hisobot tuz»",
        ].join("\n")
      : [
          geminiErrored
            ? "🤖 <b>AI Boşqaruv Yordamçisi</b> (Gemini serveriga ulanişda vaqtinça uziliş):"
            : "🤖 <b>CINEROVA Erkin AI</b>:",
          "",
          `«${cleanMsg.slice(0, 100)}» böyiça aniqroq körsatma bering — masalan qaysi sahifani, kinoni, bölimni yoki sozlamani yaratiş yo özgartiriş kerakligini yozsangiz, darhol bajaraman.`,
        ].join("\n");

  appendAiActionLog({
    actorId: ctx.userId,
    actorName: ctx.role === "founder" ? "Tizim" : ctx.userName,
    actorRole: ctx.role,
    prompt: cleanMsg || "[Rasm]",
    toolName: "staff_clarify",
    resultStatus: "ok",
    summary: "Xodim buyruğini aniqlashtiriş javobi berildi",
    requiresConfirm: false,
    confirmed: true,
  });

  const finalClarify = finalizeAiReply(ctx.role, smartStaffReply);
  saveAiSessionMessages(ctx.userId, [
    ...historyTurns,
    { role: "user", text: formatUserTurnForHistory(cleanMsg, params.replyTo), ts: Date.now() },
    { role: "assistant", text: finalClarify, ts: Date.now() },
  ]);

  return {
    reply: finalClarify,
    role: ctx.role,
    recommendedMovies: [],
    executedTools: ["staff_clarify"],
  };
}

export interface SequelInternetAlert {
  title: string;
  missingSequelInfo: string;
}

export async function checkImportedSequelsOnInternet(
  importedMovies: Array<{ title: string; year?: number; partsCount?: number }>
): Promise<SequelInternetAlert[]> {
  const ai = getGeminiClient();
  if (!ai || importedMovies.length === 0) return [];
  const uniqueSample = importedMovies
    .filter((m) => m.title && m.title.length >= 2)
    .slice(0, 18);
  if (uniqueSample.length === 0) return [];

  const catalogTitles = new Set(getMovies(true).map((m) => normalizeUzbekForMatch(m.title)));
  const promptLines = uniqueSample
    .map(
      (m, idx) =>
        `${idx + 1}. "${m.title}"${m.year ? ` (${m.year})` : ""}${m.partsCount && m.partsCount > 1 ? ` [${m.partsCount} ta qism yuklangan]` : " [1 ta film]"}`
    )
    .join("\n");

  try {
    const resp = await generateContentWithRetry(
      ai,
      {
        model: MODEL_NAME,
        contents: [
          "Quyidagi filmlar va seriallar hozirgina Telegram kanaldan katalogga yuklandi.",
          "Google Search orqali ularning RASMAN çiqqan davomi (2-qism, 3-qism, sikvel, yoki keyingi fasllari) bormi-yöqmi tekşiring.",
          "Faqat rasman çiqqan va katalogda yöq bölişi mumkin bölgan aniq davomlarini JSON massiv körinişida qaytaring.",
          "",
          promptLines,
        ].join("\n"),
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: [
            "Siz kino katalogi tekşiruvçisisiz. Faqat JSON massiv qaytaring: [{\"title\": \"...\", \"missingSequelInfo\": \"...\"}].",
            "Agar filmning rasmiy davomi yöq bölsa, uni qöşmang. Taxmin qilmang — faqat rasman e’lon qilingan va çiqqan davomlarni yozing.",
            NEW_UZBEK_ORTHOGRAPHY_RULE,
          ].join("\n"),
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                missingSequelInfo: { type: Type.STRING },
              },
              required: ["title", "missingSequelInfo"],
            },
          },
        },
      },
      "channel_sequel_check"
    );
    const parsed = JSON.parse((resp.text ?? "[]").trim()) as SequelInternetAlert[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x?.title && x?.missingSequelInfo)
      .filter((x) => {
        // Double check if sequel name itself isn't already in catalog
        const norm = normalizeUzbekForMatch(x.missingSequelInfo);
        return !catalogTitles.has(norm);
      })
      .slice(0, 10)
      .map((x) => ({
        title: toNewUzbek(x.title, [x.title]),
        missingSequelInfo: toNewUzbek(x.missingSequelInfo),
      }));
  } catch {
    return [];
  }
}

export async function lookupAccurateMovieMetadataOnInternet(params: {
  title: string;
  year?: number;
  categoryId?: string;
  description?: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<{
  genre?: string;
  cleanTitle?: string;
  year?: number;
  categoryId?: "kino" | "serial" | "multfilm" | "anime";
} | null> {
  const ai = getGeminiClient();
  const rawTitle = String(params.title || "").trim();
  if (!ai || rawTitle.length < 2) return null;
  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (params.imageBase64) {
      parts.push({
        inlineData: {
          mimeType: params.imageMimeType || "image/jpeg",
          data: params.imageBase64,
        },
      });
    }
    parts.push({
      text: [
        `Google Search${params.imageBase64 ? " va biriktirilgan poster rasmini" : ""} orqali "${rawTitle}"${params.year ? ` (${params.year})` : ""} haqidagi aniq ma’lumotlarni aniqlang.`,
        params.description ? `Qöşimça izoh: "${params.description.slice(0, 220)}"` : "",
        `1) categoryId — FAQAT bittasi: "multfilm" (har qanday 2D/3D animatsion film, Disney/Pixar/DreamWorks/Illumination yoki rasmda MULTFILM yozilgan bölsa!), "anime" (yapon animatsiyasi), "serial" (köp qismli jonli serial/dorama), yoki "kino" (jonli aktyorlik film).`,
        `2) genre — FAQAT quyidagi janrlardan 1-2 tasini vergul bilan: Jangari, Fantastika, Sarguzasht, Komediya, Drama, Qo‘rqinchli, Triller, Multfilm, Tarixiy, Melodrama, Detektiv, Hujjatli, Anime, Oilaviy, Kriminal.`,
        `3) cleanTitle — rasmiy qisqa özbekça nomi (qism/fasl raqamisiz).`,
        `4) year — chiqqan yili.`,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    const resp = await generateContentWithRetry(
      ai,
      {
        model: MODEL_NAME,
        contents: [{ role: "user", parts }],
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: [
            `Siz kino va multfilm katalogi mutaxassisisiz. Faqat JSON qaytaring: {"cleanTitle":"...","categoryId":"kino|serial|multfilm|anime","genre":"...","year":2024}.`,
            `Heç qaçon "Premyera", "Yangi", "Kino", "ozbek tilida" kabi SEO sözlarni janrga yozmang.`,
            `Animatsion filmlarni (masalan: Hayvonlar şahri/Zootopia, Şrek, Muzlik davri, Madagaskar, Kung fu panda, Moana, Muz yurak, Koko) ALBATTA categoryId: "multfilm" deb belgilang.`,
            NEW_UZBEK_ORTHOGRAPHY_RULE,
          ].join("\n"),
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cleanTitle: { type: Type.STRING },
              categoryId: { type: Type.STRING },
              genre: { type: Type.STRING },
              year: { type: Type.NUMBER },
            },
            required: ["genre", "categoryId"],
          },
        },
      },
      "lookup_accurate_movie_genre"
    );
    const parsed = JSON.parse((resp.text ?? "{}").trim()) as {
      cleanTitle?: string;
      categoryId?: string;
      genre?: string;
      year?: number;
    };
    const g = String(parsed.genre || "").trim();
    const rawCat = String(parsed.categoryId || "").toLowerCase().trim();
    const validCat: "kino" | "serial" | "multfilm" | "anime" | undefined =
      rawCat === "multfilm" || rawCat === "anime" || rawCat === "serial" || rawCat === "kino"
        ? rawCat
        : undefined;
    if (!g && !validCat) return null;
    return {
      genre: g ? toNewUzbek(g).slice(0, 48) : undefined,
      categoryId: validCat,
      cleanTitle: parsed.cleanTitle ? toNewUzbek(parsed.cleanTitle, [rawTitle]).slice(0, 80) : undefined,
      year:
        typeof parsed.year === "number" && parsed.year >= 1920 && parsed.year <= 2030
          ? Math.round(parsed.year)
          : undefined,
    };
  } catch {
    return null;
  }
}

export async function normalizeCatalogTitlesWithAi(
  items: Array<{ id: string; title: string; categoryId?: string; caption?: string; year?: number }>
): Promise<AiNormalizedTitleItem[]> {
  if (items.length === 0) return [];
  const ai = getGeminiClient();
  if (!ai) return [];

  const results: AiNormalizedTitleItem[] = [];
  const BATCH_SIZE = 25;

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = items.slice(i, i + BATCH_SIZE);
    const payload = batch.map((m) => ({
      id: m.id,
      title: m.title,
      cat: m.categoryId || "kino",
      year: m.year || undefined,
      hint: m.caption ? m.caption.slice(0, 140) : undefined,
    }));

    try {
      const resp = await generateContentWithRetry(
        ai,
        {
          model: MODEL_NAME,
          contents: [
            "Quyidagi kino va seriallar röyxatini tahlil qilib, har biri uçun FAQAT toza, töğri yozilgan, hamma biladigan RASMIY ÖZBEKÇA nomini qaytaring.",
            "Qoidalar:",
            "1. Davlat, janr, sifat (1080p, HD, 480Hp, MB), subtitr, 'AQSH filmi', 'Davlati:', 'Formati:', 'Качество:', 'Озвучка:', 'Субтитры:', 'SUPER PREMYERA', 'BOSHLANDI', 'FORMATDA', '18+', 'subtitrda', '➺', '[ ]' kabi barça qöşimça söz va belgilarni butunlay olib taşlang.",
            "2. Agar nom xato yozilgan yöki qisqartirilgan bölsa (masalan 'Shelock Holmes', 'El camino', 'Kalmarlar oyini', 'Uenzdey / Wednesday'), töğri va töliq özbekça nomini yozing ('Sherlok Xolms', 'El Kamino', 'Kalmar o‘yini', 'Uenzdey').",
            "3. Agar film köp qismli kino bölsa (masalan 'Ajdarho yuragi 1, 2, 3', 'Temir odam 2', 'Jon Uik 4', 'Noto‘g‘ri burilish 7: Meros', 'O‘rgimchak odam 2'), franchiseBaseTitle ga umumiy asosiy nomini ('Ajdarho yuragi', 'Temir odam', 'Jon Uik', 'Noto‘g‘ri burilish', 'O‘rgimchak odam') va isSeries: false yozing, partOrEpisodeNumber ga raqamini (masalan 3, 4, 7) va partSubtitle ga qism tagnomini ('Meros') yozing. Yolg‘iz 'Qora pantera 1' kabi filmlarda oxiridagi '1' ni olib taşlang ('Qora pantera').",
            "4. Agar serial bölsa (masalan 'Egrilik sari', 'Ajdar uyi', 'Iztopar afsonasi', 'Uzuklar hukmdori: Qudrat uzuklari', 'Spartak', 'Vikinglar', 'Kalmar o‘yini'), isSeries: true yozing va cleanUzbekTitle/franchiseBaseTitle ga faqat toza serial nomini yozing.",
            "",
            JSON.stringify(payload),
          ].join("\n"),
          config: {
            systemInstruction: [
              "Siz kino katalogi muharririsiz. Faqat JSON massiv qaytaring.",
              "Har bir element: { id, cleanUzbekTitle, franchiseBaseTitle, isSeries, season, partOrEpisodeNumber, partSubtitle }.",
              "Heç qaçon qöşimça tavsif, janr, davlat yoki sifat yozmang — faqat toza özbekça nomini bering.",
              NEW_UZBEK_ORTHOGRAPHY_RULE,
            ].join("\n"),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  cleanUzbekTitle: { type: Type.STRING },
                  franchiseBaseTitle: { type: Type.STRING },
                  isSeries: { type: Type.BOOLEAN },
                  season: { type: Type.INTEGER },
                  partOrEpisodeNumber: { type: Type.INTEGER },
                  partSubtitle: { type: Type.STRING },
                },
                required: ["id", "cleanUzbekTitle", "isSeries"],
              },
            },
          },
        },
        "catalog_title_cleanup"
      );

      const parsed = JSON.parse((resp.text ?? "[]").trim()) as AiNormalizedTitleItem[];
      if (Array.isArray(parsed)) {
        for (const row of parsed) {
          if (row?.id && row?.cleanUzbekTitle?.trim()) {
            results.push({
              id: String(row.id),
              cleanUzbekTitle: row.cleanUzbekTitle.trim(),
              franchiseBaseTitle: row.franchiseBaseTitle?.trim() || row.cleanUzbekTitle.trim(),
              isSeries: Boolean(row.isSeries),
              season: row.season && row.season > 0 ? Math.floor(row.season) : undefined,
              partOrEpisodeNumber:
                row.partOrEpisodeNumber && row.partOrEpisodeNumber > 0
                  ? Math.floor(row.partOrEpisodeNumber)
                  : undefined,
              partSubtitle: row.partSubtitle?.trim() || undefined,
            });
          }
        }
      }
    } catch {
      // Deterministic cleanup still protects catalog if Gemini fails or rate-limits
    }
  }

  return results;
}

export async function runFullCatalogAiCleanup(): Promise<{
  aiUpdatedCount: number;
  cleanupStats: CatalogCleanupStats;
}> {
  const initialStats = reorganizeAndCleanCatalog();
  const movies = getMovies(true).filter((m) => !m.isHiddenSection);
  if (movies.length === 0) {
    return { aiUpdatedCount: 0, cleanupStats: initialStats };
  }

  const aiItems = await normalizeCatalogTitlesWithAi(
    movies.map((m) => ({
      id: m.id,
      title: m.title,
      categoryId: m.categoryId,
      caption: m.caption,
      year: m.year,
    }))
  );

  if (aiItems.length === 0) {
    return { aiUpdatedCount: 0, cleanupStats: initialStats };
  }

  const applied = applyAiNormalizedCatalogTitles(aiItems);
  return {
    aiUpdatedCount: applied.updatedCount,
    cleanupStats: {
      cleanedTitles: initialStats.cleanedTitles + applied.cleanupStats.cleanedTitles,
      mergedGroups: initialStats.mergedGroups + applied.cleanupStats.mergedGroups,
      mergedMoviesRemoved:
        initialStats.mergedMoviesRemoved + applied.cleanupStats.mergedMoviesRemoved,
      repositionedEpisodes:
        initialStats.repositionedEpisodes + applied.cleanupStats.repositionedEpisodes,
      dedupedEpisodes: initialStats.dedupedEpisodes + applied.cleanupStats.dedupedEpisodes,
    },
  };
}

export interface IdentifiedThumbnailMeta {
  title: string;
  isSeries: boolean;
  season?: number;
  episodeNumber?: number;
  year?: number;
  confidence: "high" | "medium" | "low";
}

/**
 * Downloads a Telegram video thumbnail and identifies the movie/series title
 * using Gemini Vision (gemini-4-hydrogen). Returns null safely if unavailable.
 */
export async function identifyTitleFromVideoThumbnail(
  token: string,
  thumbnailFileId?: string,
  captionHint?: string
): Promise<IdentifiedThumbnailMeta | null> {
  if (!token || !thumbnailFileId) return null;
  const ai = getGeminiClient();
  if (!ai) return null;

  try {
    // 1. Resolve Telegram file path for thumbnail
    const fileRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(thumbnailFileId)}`
    );
    if (!fileRes.ok) return null;
    const fileJson = (await fileRes.json()) as {
      ok?: boolean;
      result?: { file_path?: string };
    };
    const filePath = fileJson?.result?.file_path;
    if (!fileJson?.ok || !filePath) return null;

    // 2. Download thumbnail bytes (limit <= 2MB)
    const imgRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
    if (!imgRes.ok) return null;
    const mimeRaw = imgRes.headers.get("content-type") || "image/jpeg";
    const mimeType = mimeRaw.startsWith("image/") ? mimeRaw.split(";")[0] : "image/jpeg";
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (buf.length === 0 || buf.length > 2_500_000) return null;
    const base64Data = buf.toString("base64");

    const hintLine = captionHint?.trim()
      ? `Video izohi / fayl nomi: "${captionHint.trim().slice(0, 200)}"`
      : "Video izohi mavjud emas (faqat raqam yoki nomsiz).";

    const response = await withGeminiTimeout(
      generateContentWithRetry(
        ai,
        {
          model: MODEL_NAME,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              {
                text: [
                  "Uşbu video kadr / poster rasmidan qaysi film yoki serial ekanini aniqlang.",
                  hintLine,
                  "Nomni ommabop özbekça (masalan: «Breaking Bad», «Örgimçak odam», «Qasoskorlar») şaklida qaytaring, ortiqça reklama/sifat sözlarsiz.",
                  "Agar aniq bilmasangiz confidence: 'low' deb belgilang va title ni böş qoldiring.",
                ].join("\n"),
              },
            ],
          },
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                isSeries: { type: Type.BOOLEAN },
                season: { type: Type.NUMBER },
                episodeNumber: { type: Type.NUMBER },
                year: { type: Type.NUMBER },
                confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
              },
              required: ["title", "isSeries", "confidence"],
            },
          },
        },
        "thumbnail_title_vision"
      ),
      15_000
    );

    const rawText = response.text?.trim() || "";
    if (!rawText) return null;
    const parsed = JSON.parse(rawText) as Partial<IdentifiedThumbnailMeta>;
    const cleanTitle = String(parsed.title || "").trim();
    if (!cleanTitle || cleanTitle.length < 2) return null;
    const confidence =
      parsed.confidence === "high" || parsed.confidence === "medium"
        ? parsed.confidence
        : "low";
    if (confidence === "low") return null;

    return {
      title: cleanTitle,
      isSeries: Boolean(parsed.isSeries),
      season: typeof parsed.season === "number" && parsed.season >= 1 ? Math.floor(parsed.season) : undefined,
      episodeNumber:
        typeof parsed.episodeNumber === "number" && parsed.episodeNumber >= 1
          ? Math.floor(parsed.episodeNumber)
          : undefined,
      year:
        typeof parsed.year === "number" && parsed.year >= 1950 && parsed.year <= 2030
          ? Math.floor(parsed.year)
          : undefined,
      confidence,
    };
  } catch {
    return null;
  }
}


