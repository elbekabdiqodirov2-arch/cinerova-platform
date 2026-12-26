import crypto from "node:crypto";
import { getQuizQuestionBank } from "./arenaFeatures.ts";

export type GroupGameMode = "solo" | "bot" | "duo_trio" | "quad" | "coop";
export type GroupGameFilter = "all" | GroupGameMode;

export interface GroupGameMeta {
  id: string;
  number: number;
  icon: string;
  title: string;
  mode: GroupGameMode;
  modeLabel: string;
  playersLabel: string;
  minPlayers: number;
  maxPlayers: number;
  shortDesc: string;
  rules: string[];
  conditions: string;
}

export const GROUP_GAME_CATALOG: GroupGameMeta[] = [
  {
    id: "xo_duel",
    number: 1,
    icon: "❌",
    title: "X va O (Duel)",
    mode: "duo_trio",
    modeLabel: "2 kişilik",
    playersLabel: "2 kişi",
    minPlayers: 2,
    maxPlayers: 2,
    shortDesc: "3×3 maydonda klasik ikki kişilik duel.",
    rules: [
      "1-öyinçi ❌, 2-öyinçi ⭕️ bölib kiradi.",
      "Navbat bilan böş kataklarni tanlang.",
      "3 ta belgini bir qatorga (gorizontal, vertikal yoki diagonal) birinçi qöygan ğolib.",
    ],
    conditions: "2 kişi kerak · Bitta partiya ~30 soniya · Durang bölsa qayta öynaladi.",
  },
  {
    id: "xo_bot",
    number: 2,
    icon: "🤖",
    title: "X va O (Botga qarşi)",
    mode: "bot",
    modeLabel: "Botga qarşi",
    playersLabel: "1 kişi (botga qarşi)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "Aqlli CINEROVA botiga qarşi 3×3 duel.",
    rules: [
      "Siz ❌ bölib birinçi yurasiz.",
      "Bot avtomatik ravishda eng optimal katakni tanlaydi.",
      "3 ta belgidan qator hosil qilib botni yengişga harakat qiling.",
    ],
    conditions: "1 kişi · Raqib: AI Bot · İstagan payt qayta boşlaş mumkin.",
  },
  {
    id: "xo_big",
    number: 3,
    icon: "🔺",
    title: "4×4 X–O–△ (3 kişilik)",
    mode: "duo_trio",
    modeLabel: "2–3 kişilik",
    playersLabel: "3 kişi (❌ ⭕️ △)",
    minPlayers: 2,
    maxPlayers: 3,
    shortDesc: "Katta 4×4 maydonda üç öyinçilik taktik jang.",
    rules: [
      "Öyinçilar ❌, ⭕️ va 🔺 belgilarini egallaydi.",
      "Navbat bilan böş katakni tanlang.",
      "3 ta ketma-ket öz belgisini qöygan birinçi öyinçi ğolib böladi.",
    ],
    conditions: "2–3 kişi · 16 ta katak · Qat’iy navbat tartibi.",
  },
  {
    id: "connect4",
    number: 4,
    icon: "🔴",
    title: "4 Qator (Duel)",
    mode: "duo_trio",
    modeLabel: "2 kişilik",
    playersLabel: "2 kişi",
    minPlayers: 2,
    maxPlayers: 2,
    shortDesc: "Gravitatsiya bilan 5×6 taxtada 4 ta toşni tering.",
    rules: [
      "Ustun raqamini (1–6) bosing — toş eng pastki böş joyga tuşadi.",
      "1-öyinçi 🔴, 2-öyinçi 🟡.",
      "4 ta bir xil toşni yonma-yon, ustma-ust yoki diagonal qöygan ğolib.",
    ],
    conditions: "2 kişi · 5 qator × 6 ustun · 30 ta toşgacha.",
  },
  {
    id: "connect4_bot",
    number: 5,
    icon: "🟡",
    title: "4 Qator (Botga qarşi)",
    mode: "bot",
    modeLabel: "Botga qarşi",
    playersLabel: "1 kişi (botga qarşi)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "4 qator terişda botni yengib köring.",
    rules: [
      "Siz 🔴 toşlarni ustunlarga taşlaysiz.",
      "Bot sizning 4 taligingizni tösişga va öz qatorini yasashga urinadi.",
      "Birinçi 4 ta ketma-ket toş — ğalaba!",
    ],
    conditions: "1 kişi · Raqib: AI Bot · Tezkor taktik öyin.",
  },
  {
    id: "nim_stones",
    number: 6,
    icon: "🪨",
    title: "Toş oliş (Nim Duel)",
    mode: "duo_trio",
    modeLabel: "2 kişilik",
    playersLabel: "2 kişi",
    minPlayers: 2,
    maxPlayers: 2,
    shortDesc: "15 ta toşdan 1–3 ta olib oxirgi toşni qölga kiriting.",
    rules: [
      "Stolda 15 ta 🪨 toş bor.",
      "Har navbatda 1, 2 yoki 3 ta toş olişingiz mumkin.",
      "Oxirgi toşni olgan öyinçi ğolib böladi.",
    ],
    conditions: "2 kişi · Matematik strategiya · Navbat ötib bölmas.",
  },
  {
    id: "nim_bot",
    number: 7,
    icon: "🧮",
    title: "Toş oliş (Botga qarşi)",
    mode: "bot",
    modeLabel: "Botga qarşi",
    playersLabel: "1 kişi (botga qarşi)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "Optimal matematik botni alday olasizmi?",
    rules: [
      "Stolda 15 ta 🪨 toş.",
      "Navbatda 1–3 ta toş oling; keyin bot yuradi.",
      "Oxirgi toşni olgan tomon ğalaba qozonadi.",
    ],
    conditions: "1 kişi · Raqib: Strategik Bot · Qayta uriniş bepul.",
  },
  {
    id: "battleship",
    number: 8,
    icon: "🚢",
    title: "Dengiz jangi (4×4)",
    mode: "bot",
    modeLabel: "Botga qarşi",
    playersLabel: "1 kişi (botga qarşi)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "Bot yaşirgan 4 ta kemani eng kam zarba bilan çökdiring.",
    rules: [
      "4×4 dengizda botning 4 ta kemasi yaşirilgan.",
      "Katakni tanlab öq uzing: 💥 — tegdi, 🌊 — xato.",
      "7 ta xatogaça barcha 4 ta kemani topsangiz — ğalaba!",
    ],
    conditions: "1 kişi · Maksimal 7 ta xato zarba · Jami 16 katak.",
  },
  {
    id: "minesweeper",
    number: 9,
    icon: "💣",
    title: "Minalar maydoni (4×4)",
    mode: "solo",
    modeLabel: "Solo",
    playersLabel: "1 kişi (Solo)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "3 ta mina yaşirilgan maydondan barcha xavfsiz kataklarni oçing.",
    rules: [
      "4×4 maydonda 3 ta 💣 mina bor.",
      "Oçilgan katakdagi raqam atrofdagi minalar sonini körsatadi.",
      "13 ta xavfsiz katakni oçsangiz — ğalaba!",
    ],
    conditions: "1 kişi · Bir dona mina bosilsa öyin tugaydi.",
  },
  {
    id: "memory_match",
    number: 10,
    icon: "🃏",
    title: "Xotira juftliklari",
    mode: "coop",
    modeLabel: "Şeriklikda",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "4×4 maydondagi bir xil 8 juft emojini toping.",
    rules: [
      "Har yurishda 2 ta yopiq kartani oçing.",
      "Bir xil bölsa — +10 ball va juftlik oçiq qoladi.",
      "Xato bölsa kartalar yopiladi va navbat keyingi öyinçiga ötadi.",
    ],
    conditions: "1–4 kişi · Solo yoki şeriklikda · Jami 8 ta juftlik.",
  },
  {
    id: "mafia_mini",
    number: 11,
    icon: "🕵️",
    title: "Mini Mafiya (4 kişilik)",
    mode: "quad",
    modeLabel: "4 kişilik",
    playersLabel: "4 kişi",
    minPlayers: 4,
    maxPlayers: 4,
    shortDesc: "1 Mafiya, 1 Şifokor, 2 Fuqaro — qisqa jonli mafiya!",
    rules: [
      "4 öyinçi qöşiladi va «Rolimni köriş» tugmasidan maxfiy rolini oladi.",
      "Kunduzi barcha muhokama qilib şubhaliga ovoz beradi.",
      "Mafiya çiqib ketsa — Fuqarolar ğolib; aks holda Mafiya ğolib!",
    ],
    conditions: "Aynan 4 kişi · Rollar maxfiy alert orqali beriladi.",
  },
  {
    id: "spy_word",
    number: 12,
    icon: "🥸",
    title: "Josusni top!",
    mode: "quad",
    modeLabel: "4 kişilik",
    playersLabel: "3–4 kişi",
    minPlayers: 3,
    maxPlayers: 4,
    shortDesc: "Hamma bitta joyni biladi, faqat 1 josus bilmaydi!",
    rules: [
      "3–4 kişi qöşilib «Maxfiy söz» ni köradi.",
      "1 öyinçi JOSUS böladi va joy nomini bilmaydi.",
      "Bir-biringizga savol bering, söng josusga ovoz bering.",
    ],
    conditions: "3–4 kişi · 12 ta xilma-xil joy · Ovoz beriş orqali yakunlanadi.",
  },
  {
    id: "tug_war",
    number: 13,
    icon: "🪢",
    title: "Arqon tortiş (2v2)",
    mode: "coop",
    modeLabel: "Şeriklikda",
    playersLabel: "4 kişi (2v2)",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Qizil va Kök jamoalar arqonni öz tomoniga tortadi!",
    rules: [
      "🔴 Qizil yoki 🔵 Kök jamoani tanlang.",
      "Tugmani tez-tez bosib arqonni öz tomoningizga suring.",
      "Arqon -5 ga yetsa Qizil, +5 ga yetsa Kök jamoa ğolib!",
    ],
    conditions: "2–4 kişi · Jamoaviy poyga · Çeklovsiz tez reaksiya.",
  },
  {
    id: "truth_dare",
    number: 14,
    icon: "🎭",
    title: "Haqiqat yoki Jasorat",
    mode: "duo_trio",
    modeLabel: "2–3 kişilik",
    playersLabel: "2–4 kişi",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Qiziqarli savol yoki hazil şarti — döstlar bilan!",
    rules: [
      "Öyinçi «Haqiqat» yoki «Jasorat» tugmasini bosadi.",
      "Bot tasodifiy savol yoki guruh içi topshiriq beradi.",
      "Bajarilgandan söng «Keyingi öyinçi» ga ötadi.",
    ],
    conditions: "2–4 kişi · Madaniy va do‘stona vazifalar.",
  },
  {
    id: "crocodile",
    number: 15,
    icon: "🐊",
    title: "Krokodil (Tuşuntir-top)",
    mode: "quad",
    modeLabel: "4 kişilik",
    playersLabel: "2–4 kişi",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Boşlovçi sözni maxfiy köradi va guruhda izohlaydi.",
    rules: [
      "Boşlovçi «Maxfiy sözni köriş» tugmasini bosadi.",
      "Sözning özini aytmasdan guruhda izoh beradi.",
      "Töğri topgan öyinçi «Men topdim (+10)» tugmasi bilan tasdiqlanadi.",
    ],
    conditions: "2–4 kişi · Özbekça sözlar bazasi · Boşlovçi almashadi.",
  },
  {
    id: "hot_potato",
    number: 16,
    icon: "🧨",
    title: "Issiq kartoşka (Bomba)",
    mode: "quad",
    modeLabel: "4 kişilik",
    playersLabel: "2–4 kişi",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Bomba portlamaşidan oldin uni boşqaga uzating!",
    rules: [
      "2–4 öyinçi qöşiladi va bomba tasodifiy kiçik taymer bilan işga tuşadi.",
      "Qölida bomba turgan öyinçi «Uzat!» tugmasini bosadi.",
      "Taymer 0 bölganda bomba kimda bölsa — öşa yutqazadi!",
    ],
    conditions: "2–4 kişi · Tasodifiy 4–9 uzatiş · Tezkor kulgili öyin.",
  },
  {
    id: "auction_bid",
    number: 17,
    icon: "💰",
    title: "Auksion qiroli",
    mode: "quad",
    modeLabel: "4 kişilik",
    playersLabel: "2–4 kişi",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Sirli sandiqlar uçun tanga tiking — omad yoki bankrot!",
    rules: [
      "Har öyinçida 100 tanga bor.",
      "3 ta sirli sandiqqa +10 / +20 tanga tikiladi (ichida 0–80 tanga).",
      "3 raund oxirida eng köp tangasi bor öyinçi ğolib!",
    ],
    conditions: "2–4 kişi · Boshlang‘iç kapital: 100 tanga · 3 ta raund.",
  },
  {
    id: "coop_boss",
    number: 18,
    icon: "🐉",
    title: "Bossga hujum (Şeriklikda)",
    mode: "coop",
    modeLabel: "Şeriklikda",
    playersLabel: "2–4 kişi (Şeriklikda)",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "Barcha birlaşib 120 jonli Ajdarhoni yenging!",
    rules: [
      "Jamoa va Ajdarho (120 HP) qarama-qarşi turadi.",
      "Har öyinçi ⚔️ Hujum (-12…-20), 🛡 Qalqon yoki 💚 Davolaş (+15) ni tanlaydi.",
      "Jamoa joni tugamasdan Ajdarhoni 0 HP ga tuşiring!",
    ],
    conditions: "1–4 kişi · Şeriklikda PvE · Guruh jamoaviy balansi 100 HP.",
  },
  {
    id: "team_quiz",
    number: 19,
    icon: "🏆",
    title: "Jamoaviy viktorina (2v2)",
    mode: "coop",
    modeLabel: "Şeriklikda",
    playersLabel: "4 kişi (2v2)",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Qizil va Kök jamoalar kino savollarida bellashadi.",
    rules: [
      "🔴 Qizil yoki 🔵 Kök jamoa nomidan javob bering.",
      "Har töğri javob jamoaga +10 ball olib keladi.",
      "5 ta savol oxirida köp ball töplagan jamoa ğolib!",
    ],
    conditions: "2–4 kişi · 5 raund · Har savolda 1 marta javob.",
  },
  {
    id: "uno_lite",
    number: 20,
    icon: "🎴",
    title: "Rangli Karta (UNO Lite)",
    mode: "quad",
    modeLabel: "4 kişilik",
    playersLabel: "2–4 kişi",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Rang yoki raqam mos kartalarni taşlab qölingizni böşating!",
    rules: [
      "2–4 öyinçiga 5 tadan rangli karta (🔴 🟡 🟢 🔵 0–5 va +2) tarqatiladi.",
      "Örtadagi karta bilan bir xil rang yoki raqam taşlang.",
      "Qölidagi kartalarni birinçi tugatgan öyinçi ğolib!",
    ],
    conditions: "2–4 kişi · Maxfiy qöl alert orqali körsatiladi.",
  },
  {
    id: "rps_bot",
    number: 21,
    icon: "✊",
    title: "Toş-Qayçi-Qoğoz (Bot)",
    mode: "bot",
    modeLabel: "Botga qarşi",
    playersLabel: "1 kişi (botga qarşi)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "Botga qarşi 3 ğalabagaça tezkor duel.",
    rules: [
      "✊ Toş, ✌️ Qayçi yoki ✋ Qoğoz ni tanlang.",
      "Toş > Qayçi > Qoğoz > Toş.",
      "Birinçi 3 ball olgan tomon — ğolib!",
    ],
    conditions: "1 kişi · Raqib: Bot · Best of 5 format.",
  },
  {
    id: "rps_duel",
    number: 22,
    icon: "✌️",
    title: "Toş-Qayçi-Qoğoz (Duel)",
    mode: "duo_trio",
    modeLabel: "2 kişilik",
    playersLabel: "2 kişi",
    minPlayers: 2,
    maxPlayers: 2,
    shortDesc: "İkki öyinçi yaşirin tanlaydi — natija bir vaqtda oçiladi!",
    rules: [
      "1- va 2-öyinçi bir-biridan yaşirin ravishda belgi tanlaydi.",
      "İkkalasi ham tanlagach, natija birdaniga oçiladi.",
      "Birinçi 3 raund yutgan ğolib!",
    ],
    conditions: "2 kişi · Yaşirin tanlov · Halol natija.",
  },
  {
    id: "word_guess",
    number: 23,
    icon: "🔤",
    title: "Söz topiş (Harf-harf)",
    mode: "solo",
    modeLabel: "Solo",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "Yaşirin özbekça kino/atama sözini harflardan toping.",
    rules: [
      "Söz uzunligi _ _ _ tarzida körsatiladi.",
      "Harf tugmalarini bosing: töğri bölsa joyiga tushadi, xato bölsa 1 jon ketadi.",
      "6 ta jon tugamasdan sözni töliq oçing!",
    ],
    conditions: "1–4 kişi · Solo yoki şeriklikda · 6 ta xato imkoniyat.",
  },
  {
    id: "anagram",
    number: 24,
    icon: "🔀",
    title: "Harflardan söz (Anagram)",
    mode: "solo",
    modeLabel: "Solo",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "Aralaşib ketgan harflardan töğri sözni tanlang.",
    rules: [
      "Aralaş harflarni sinçiklab öqing.",
      "4 ta variantdan töğri sözni bosing.",
      "Ketma-ket 5 ta savolda eng yuqori ballni yiğing!",
    ],
    conditions: "1–4 kişi · Har töğri javob +10 ball · 5 raund.",
  },
  {
    id: "math_rush",
    number: 25,
    icon: "➕",
    title: "Tez hisobla",
    mode: "solo",
    modeLabel: "Solo",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "Aqlli arifmetika savollariga birinçi javob bering!",
    rules: [
      "Öyin tasodifiy +, − yoki × misolini beradi.",
      "Töğri javobni birinçi bosgan öyinçi +10 ball oladi.",
      "5 ta misoldan söng ğolib e’lon qilinadi.",
    ],
    conditions: "1–4 kişi · Bir misolda faqat bir marta javob beriladi.",
  },
  {
    id: "emoji_movie",
    number: 26,
    icon: "🎬",
    title: "Emoji bilan kino top",
    mode: "coop",
    modeLabel: "Şeriklikda",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "Faqat emojilarga qarab film nomini toping!",
    rules: [
      "Har raundda mashhur filmning emojili şifri beriladi.",
      "4 ta variantdan töğri filmni tanlang.",
      "Töğri javob +10 ball — guruhda eng zör kinomanni aniqlang!",
    ],
    conditions: "1–4 kişi · Şeriklikda ham, solo ham öynaladi.",
  },
  {
    id: "trivia_mix",
    number: 27,
    icon: "💡",
    title: "Aql çarxi (Viktorina)",
    mode: "solo",
    modeLabel: "Solo",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "Geografiya, fan, tarix va sportdan aralaş savollar.",
    rules: [
      "Har raundda bitta qiziqarli savol va 4 variant chiqadi.",
      "Töğri javob +10 ball.",
      "Reyting har savoldan keyin jonli yangilanadi!",
    ],
    conditions: "1–4 kişi · Çeklovsiz raundlar.",
  },
  {
    id: "secret_num",
    number: 28,
    icon: "🔢",
    title: "Sirli raqam (1–50)",
    mode: "solo",
    modeLabel: "Solo",
    playersLabel: "1–4 kişi",
    minPlayers: 1,
    maxPlayers: 4,
    shortDesc: "1 dan 50 gaça yaşirin raqamni eng kam urinişda toping.",
    rules: [
      "Bot 1–50 oraliğida bitta sirli raqam tanlaydi.",
      "Oraliq tugmalarini bosib raqamni qisqartiring.",
      "Katta/kiçik ishorasi orqali 6 urinişda toping!",
    ],
    conditions: "1–4 kişi · Maksimal 6 ta uriniş.",
  },
  {
    id: "blackjack_bot",
    number: 29,
    icon: "🂡",
    title: "21 (Blekjek — Bot)",
    mode: "bot",
    modeLabel: "Botga qarşi",
    playersLabel: "1 kişi (botga qarşi)",
    minPlayers: 1,
    maxPlayers: 1,
    shortDesc: "21 ga yaqin yiğing, lekin oşirib yubormang!",
    rules: [
      "«Yana karta» orqali ball yiğing yoki «Töxta» ni bosing.",
      "21 dan oşib ketsa — darhol yutqazasiz.",
      "Diler-bot 17 gaça karta oladi; kim 21 ga yaqin bölsa öşa ğolib!",
    ],
    conditions: "1 kişi · Raqib: Diler-bot · A = 11 yoki 1.",
  },
  {
    id: "dice_race",
    number: 30,
    icon: "🎲",
    title: "Zar poygasi (30 ball)",
    mode: "coop",
    modeLabel: "Şeriklikda",
    playersLabel: "2–4 kişi",
    minPlayers: 2,
    maxPlayers: 4,
    shortDesc: "Zar taşlab birinçi 30 ballga yeting (bonus & tuzoq bor!).",
    rules: [
      "2–4 öyinçi qöşiladi va navbat bilan 🎲 zar taşlaydi.",
      "10 va 20 ballda ⭐ bonus (+3), 13 da 🕸 tuzoq (-3) kutadi!",
      "Birinçi 30 ballga yetgan öyinçi çempion böladi!",
    ],
    conditions: "2–4 kişi · Omad + strategiya · Tezkor finish.",
  },
];

export function getGroupGameMeta(gameId: string): GroupGameMeta | undefined {
  return GROUP_GAME_CATALOG.find((g) => g.id === gameId);
}

export function listGroupGamesByFilter(filter: GroupGameFilter): GroupGameMeta[] {
  if (filter === "all") return GROUP_GAME_CATALOG;
  return GROUP_GAME_CATALOG.filter((g) => g.mode === filter);
}

export interface RenderedGameCard {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
}

const FILTER_LABELS: Record<GroupGameFilter, string> = {
  all: "Barchasi",
  solo: "Solo",
  bot: "Bot",
  duo_trio: "2–3",
  quad: "4 kişi",
  coop: "Şerik",
};

export function renderGameCatalogMenu(
  filter: GroupGameFilter = "all",
  page = 0,
  _escapeFn: (s: string) => string = (s) => s,
  botHandle?: string
): RenderedGameCard {
  const list = listGroupGamesByFilter(filter);
  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = list.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const lines = [
    `🎮 <b>Guruh Öyinlari Katalogi</b> (${list.length} ta öyin)`,
    `<i>Filtr: ${FILTER_LABELS[filter]} · Sahifa ${safePage + 1}/${totalPages}</i>`,
    "",
    ...slice.map((g) => `<b>${g.number}.</b> ${g.icon} <b>${g.title}</b> — <i>${g.playersLabel}</i>`),
    "",
    "<i>Öyinni tanlang — qonun-qoidalar, neça kişilikligi va şartlari çiqadi!</i>",
  ];

  const filterRow1: Array<Record<string, string>> = (["all", "solo", "bot"] as GroupGameFilter[]).map(
    (f) => ({
      text: `${filter === f ? "• " : ""}${FILTER_LABELS[f]}`,
      callback_data: `gc:f:${f}:0`,
    })
  );
  const filterRow2: Array<Record<string, string>> = (
    ["duo_trio", "quad", "coop"] as GroupGameFilter[]
  ).map((f) => ({
    text: `${filter === f ? "• " : ""}${FILTER_LABELS[f]}`,
    callback_data: `gc:f:${f}:0`,
  }));

  const gameRows: Array<Array<Record<string, string>>> = [];
  for (let i = 0; i < slice.length; i += 2) {
    const row = slice.slice(i, i + 2).map((g) => ({
      text: `${g.number}. ${g.icon} ${g.title.slice(0, 18)}`,
      callback_data: `gc:i:${g.id}`,
    }));
    gameRows.push(row);
  }

  const navRow: Array<Record<string, string>> = [];
  if (safePage > 0) {
    navRow.push({ text: "⬅️ Oldingi", callback_data: `gc:f:${filter}:${safePage - 1}` });
  }
  navRow.push({ text: "🧠 Tez Viktorina", callback_data: "gq:new" });
  if (safePage + 1 < totalPages) {
    navRow.push({ text: "Keyingi ➡️", callback_data: `gc:f:${filter}:${safePage + 1}` });
  }

  const bottomRow: Array<Record<string, string>> = [{ text: "🎲 Zar", callback_data: "gg:dice" }];
  if (botHandle) {
    bottomRow.push({ text: "♟ Şaxmat / Şaşka", url: `https://t.me/${botHandle}?start=arena` });
  }

  return {
    text: lines.join("\n"),
    inline_keyboard: [filterRow1, filterRow2, ...gameRows, navRow, bottomRow],
  };
}

export function renderGameDetailCard(gameId: string): RenderedGameCard | null {
  const g = getGroupGameMeta(gameId);
  if (!g) return null;
  const lines = [
    `${g.icon} <b>${g.number}. ${g.title}</b>`,
    `<i>${g.shortDesc}</i>`,
    "",
    `👥 <b>Neça kişilik:</b> ${g.playersLabel}`,
    `🏷 <b>Rejim:</b> ${g.modeLabel}`,
    "",
    "📜 <b>Qonun-qoidalar:</b>",
    ...g.rules.map((r, i) => `${i + 1}. ${r}`),
    "",
    `⚖️ <b>Şart-şaroit:</b> ${g.conditions}`,
  ];
  return {
    text: lines.join("\n"),
    inline_keyboard: [
      [{ text: "▶️ Öyinni boşlaş", callback_data: `gc:s:${g.id}`, style: "primary" }],
      [
        { text: "⬅️ Öyinlar röyxati", callback_data: "gc:f:all:0" },
        { text: `🏷 ${g.modeLabel} öyinlar`, callback_data: `gc:f:${g.mode}:0` },
      ],
    ],
  };
}

// ===== UNIFIED LIVE STATE ENGINE FOR ALL 30 GAMES =====
interface PlayerRef {
  id: number;
  name: string;
}

interface GenericGameSession {
  id: string;
  gameId: string;
  chatId: string;
  updatedAt: number;
  state: Record<string, any>;
}

const activeSessions = new Map<string, GenericGameSession>();

function pruneGenericSessions(): void {
  const cutoff = Date.now() - 6 * 3600_000;
  for (const [k, v] of activeSessions.entries()) {
    if (v.updatedAt < cutoff) activeSessions.delete(k);
  }
}

function makeSession(gameId: string, chatId: string | number, state: Record<string, any>): GenericGameSession {
  pruneGenericSessions();
  const id = crypto.randomBytes(3).toString("hex");
  const s: GenericGameSession = { id, gameId, chatId: String(chatId), updatedAt: Date.now(), state };
  activeSessions.set(id, s);
  return s;
}

function footerRow(gameId: string): Array<Record<string, string>> {
  return [
    { text: "🔄 Yana öynaş", callback_data: `gc:s:${gameId}` },
    { text: "📚 Röyxat", callback_data: "gc:f:all:0" },
  ];
}

function cleanName(name: string): string {
  return (name || "Öyinçi").trim().slice(0, 18);
}

// ---- Curated Uzbek decks ----
const SPY_LOCATIONS = [
  "Maktab",
  "Şifoxona",
  "Aeroport",
  "Kinoteatr",
  "Restoran",
  "Metro",
  "Stadium",
  "Kutubxona",
  "Bank",
  "Bozor",
  "Kemaning içida",
  "Kosmik stansiya",
];

const CROCODILE_WORDS = [
  "Samolyot",
  "Pingvin",
  "Gitara",
  "Qorbobo",
  "Dinozavr",
  "Robot",
  "Pitsa",
  "Kinozal",
  "Soat",
  "Kapalak",
  "Vulkan",
  "Palov",
];

const TRUTH_LIST = [
  "Oxirgi marta kimni aldagansiz?",
  "Eng köp qörqadigan narsangiz nima?",
  "Eng sevimli filmingiz qaysi va nega?",
  "Hozir hayolingizdan nima ötmoqda?",
  "Bolaligingizdagi eng kulgili voqea?",
  "Bir kunlik super-kuch berilsa, nima qilardingiz?",
];

const DARE_LIST = [
  "Guruhga bitta qisqa şe’r yoki maqol yozing!",
  "Sevimli filmingizni 3 ta emoji bilan tasvirlang!",
  "Guruhdagi bir kishiga samimiy iltifot yozing!",
  "Bitta qiziqarli topişmoq yozib bering!",
  "Keyingi 2 daqiqa faqat bosh harflarda yozing!",
  "Eng kulgili hazil gapni yuboring!",
];

const WORD_LIST = [
  { word: "AVATAR", hint: "Ko‘k mavjudotlar haqidagi mashhur film" },
  { word: "TITANIK", hint: "Okeanda çökkan afsonaviy kema filmi" },
  { word: "SHREK", hint: "Yaşil dev haqidagi multfilm" },
  { word: "SAMARQAND", hint: "Registon maydoni bor şahar" },
  { word: "KAMALAK", hint: "Yomğirdan söng osmonda çiqadi" },
  { word: "PALOV", hint: "Özbek milliy taomi" },
  { word: "KINOTEATR", hint: "Katta ekranda film köriladigan joy" },
];

const ANAGRAM_LIST = [
  { scrambled: "ONKI", answer: "KINO", options: ["KINO", "KONI", "INKO", "NOKI"] },
  { scrambled: "RAVTAA", answer: "AVATAR", options: ["AVATAR", "TARVAA", "RAATAV", "VARATA"] },
  { scrambled: "AMOLYSOT", answer: "SAMOLYOT", options: ["SAMOLYOT", "TOMOSYAL", "SOLAYMOT", "YALOMTOS"] },
  { scrambled: "TABIK", answer: "KITOB", options: ["KITOB", "TOBIK", "BOKIT", "BOTIK"] },
  { scrambled: "LVAOP", answer: "PALOV", options: ["PALOV", "VOLAP", "LOVPA", "POLAV"] },
  { scrambled: "OZMUBX", answer: "BUZMOX", options: ["BUZMOX", "MUZBOX", "MOXBUZ", "XOBMUZ"] },
  { scrambled: "DAQRSMANA", answer: "SAMARQAND", options: ["SAMARQAND", "QANDSAMAR", "MARQANDSA", "DAMARSANQ"] },
];

const TRIVIA_MIX = [
  { q: "Quyosh sistemasidagi eng katta sayyora?", opts: ["Mars", "Yupiter", "Venera", "Saturn"], a: 1 },
  { q: "Dunyodagi eng baland çökqi?", opts: ["Everest", "Elbrus", "K2", "Kilimanjaro"], a: 0 },
  { q: "Futbol jamoasida maydonda neçta öyinçi böladi?", opts: ["9", "10", "11", "12"], a: 2 },
  { q: "Özbekistonning poytaxti?", opts: ["Buxoro", "Samarqand", "Toşkent", "Xiva"], a: 2 },
  { q: "1 soatda neçta soniya bor?", opts: ["600", "1800", "3600", "7200"], a: 2 },
  { q: "Suvning kimyoviy formulasi?", opts: ["CO2", "H2O", "O2", "NaCl"], a: 1 },
];

const MEMORY_EMOJIS = ["🍎", "🚀", "🎬", "🐼", "⚡", "🎵", "🏆", "💎"];

// ---- Smart Bot Helpers ----
const WIN3 = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWin3(b: string[]): string {
  for (const [a, c, d] of WIN3) {
    if (b[a] && b[a] === b[c] && b[c] === b[d]) return b[a];
  }
  return b.every(Boolean) ? "DRAW" : "";
}

function bestBotMove3(b: string[]): number {
  const empty = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  for (const i of empty) {
    const t = [...b]; t[i] = "O";
    if (checkWin3(t) === "O") return i;
  }
  for (const i of empty) {
    const t = [...b]; t[i] = "X";
    if (checkWin3(t) === "X") return i;
  }
  if (!b[4]) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !b[i]);
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  return empty[0] ?? -1;
}

function checkWin4x4(b: string[]): string {
  const lines: number[][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c <= 1; c++) lines.push([r * 4 + c, r * 4 + c + 1, r * 4 + c + 2]);
  }
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r <= 1; r++) lines.push([r * 4 + c, (r + 1) * 4 + c, (r + 2) * 4 + c]);
  }
  for (let r = 0; r <= 1; r++) {
    for (let c = 0; c <= 1; c++) {
      lines.push([r * 4 + c, (r + 1) * 4 + c + 1, (r + 2) * 4 + c + 2]);
      lines.push([r * 4 + c + 2, (r + 1) * 4 + c + 1, (r + 2) * 4 + c]);
    }
  }
  for (const [x, y, z] of lines) {
    if (b[x] && b[x] === b[y] && b[y] === b[z]) return b[x];
  }
  return b.every(Boolean) ? "DRAW" : "";
}

function checkConnect4Win(grid: string[]): string {
  const R = 5, C = 6;
  const get = (r: number, c: number) => (r >= 0 && r < R && c >= 0 && c < C ? grid[r * C + c] : "");
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const p = get(r, c);
      if (!p) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        if (p === get(r + dr, c + dc) && p === get(r + 2 * dr, c + 2 * dc) && p === get(r + 3 * dr, c + 3 * dc)) {
          return p;
        }
      }
    }
  }
  return grid.every(Boolean) ? "DRAW" : "";
}

function dropConnect4(grid: string[], col: number, sym: string): boolean {
  const R = 5, C = 6;
  for (let r = R - 1; r >= 0; r--) {
    if (!grid[r * C + col]) {
      grid[r * C + col] = sym;
      return true;
    }
  }
  return false;
}

function pickConnect4BotCol(grid: string[]): number {
  const cols = [0, 1, 2, 3, 4, 5].filter((c) => !grid[c]);
  for (const c of cols) {
    const t = [...grid]; dropConnect4(t, c, "Y");
    if (checkConnect4Win(t) === "Y") return c;
  }
  for (const c of cols) {
    const t = [...grid]; dropConnect4(t, c, "R");
    if (checkConnect4Win(t) === "R") return c;
  }
  if (cols.includes(3) && Math.random() < 0.5) return 3;
  if (cols.includes(2) && Math.random() < 0.5) return 2;
  return cols[Math.floor(Math.random() * cols.length)] ?? -1;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeMathProblem(): { expr: string; ans: number; opts: number[] } {
  const ops = ["+", "-", "×"];
  const op = ops[Math.floor(Math.random() * ops.length)];
  const a = op === "×" ? 2 + Math.floor(Math.random() * 11) : 5 + Math.floor(Math.random() * 40);
  const b = op === "×" ? 2 + Math.floor(Math.random() * 9) : 2 + Math.floor(Math.random() * 25);
  const ans = op === "+" ? a + b : op === "-" ? a - b : a * b;
  const set = new Set<number>([ans]);
  while (set.size < 4) {
    set.add(ans + (Math.floor(Math.random() * 11) - 5) * (Math.random() < 0.5 ? 1 : 2));
  }
  return { expr: `${a} ${op} ${b} = ?`, ans, opts: shuffle(Array.from(set)) };
}

function makeUnoCard(): string {
  const colors = ["🔴", "🟡", "🟢", "🔵"];
  const vals = ["0", "1", "2", "3", "4", "5", "+2"];
  return `${colors[Math.floor(Math.random() * 4)]}${vals[Math.floor(Math.random() * vals.length)]}`;
}

function bjVal(hand: number[]): number {
  let sum = hand.reduce((acc, c) => acc + c, 0);
  let aces = hand.filter((c) => c === 11).length;
  while (sum > 21 && aces > 0) { sum -= 10; aces--; }
  return sum;
}

function drawBjCard(): number {
  const deck = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 11];
  return deck[Math.floor(Math.random() * deck.length)];
}

function renderSession(s: GenericGameSession, esc: (x: string) => string): RenderedGameCard {
  const st = s.state;
  const g = getGroupGameMeta(s.gameId)!;

  switch (s.gameId) {
    case "xo_bot": {
      const b: string[] = st.board;
      const win: string = st.winner;
      const status =
        win === "X" ? "🏆 <b>Tabriklaymiz, siz botni yengdingiz!</b>" :
        win === "O" ? "🤖 <b>Bot ğolib böldi!</b>" :
        win === "DRAW" ? "🤝 <b>Durang!</b>" :
        "▶️ Sizning navbatingiz (❌) — katakni tanlang:";
      return {
        text: `${g.icon} <b>${g.title}</b>\n❌ ${esc(st.pName)} vs 🤖 Bot\n\n${status}`,
        inline_keyboard: [
          [0, 1, 2].map((i) => ({ text: b[i] === "X" ? "❌" : b[i] === "O" ? "⭕️" : "▫️", callback_data: `gx2:${s.id}:${i}` })),
          [3, 4, 5].map((i) => ({ text: b[i] === "X" ? "❌" : b[i] === "O" ? "⭕️" : "▫️", callback_data: `gx2:${s.id}:${i}` })),
          [6, 7, 8].map((i) => ({ text: b[i] === "X" ? "❌" : b[i] === "O" ? "⭕️" : "▫️", callback_data: `gx2:${s.id}:${i}` })),
          footerRow(s.gameId),
        ],
      };
    }
    case "xo_big": {
      const b: string[] = st.board;
      const syms = ["❌", "⭕️", "🔺"];
      const players: PlayerRef[] = st.players;
      const curSym = syms[st.turnIdx % 3];
      const winner = st.winner as string;
      const status =
        winner === "DRAW" ? "🤝 Durang!" :
        winner ? `🏆 Ğolib: <b>${winner}</b>!` :
        `▶️ Navbat: <b>${curSym}</b> ${players[st.turnIdx % 3] ? esc(players[st.turnIdx % 3].name) : "(yangi öyinçi bosing)"}`;
      const rows = [0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => {
          const idx = r * 4 + c;
          return { text: b[idx] || "▫️", callback_data: `gx2:${s.id}:${idx}` };
        })
      );
      return {
        text: `${g.icon} <b>${g.title}</b>\nÖyinçilar: ${players.map((p, i) => `${syms[i]} ${esc(p.name)}`).join(" · ") || "kutilmoqda"}\n\n${status}`,
        inline_keyboard: [...rows, footerRow(s.gameId)],
      };
    }
    case "connect4":
    case "connect4_bot": {
      const grid: string[] = st.grid;
      const R = 5, C = 6;
      const boardText = Array.from({ length: R }, (_, r) =>
        Array.from({ length: C }, (_, c) => {
          const v = grid[r * C + c];
          return v === "R" ? "🔴" : v === "Y" ? "🟡" : "⚪️";
        }).join(" ")
      ).join("\n");
      const status =
        st.winner === "R" ? `🏆 Ğolib: 🔴 <b>${esc(st.pR?.name || "Qizil")}</b>!` :
        st.winner === "Y" ? `🏆 Ğolib: 🟡 <b>${esc(st.isBot ? "Bot" : st.pY?.name || "Sariq")}</b>!` :
        st.winner === "DRAW" ? "🤝 Durang!" :
        `▶️ Navbat: ${st.turn === "R" ? `🔴 ${esc(st.pR?.name || "bosing")}` : `🟡 ${esc(st.isBot ? "Bot" : st.pY?.name || "bosing")}`}`;
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n${boardText}\n<code>1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣</code>\n\n${status}`,
        inline_keyboard: [
          [0, 1, 2, 3, 4, 5].map((c) => ({ text: `${c + 1}⬇️`, callback_data: `gx2:${s.id}:${c}` })),
          footerRow(s.gameId),
        ],
      };
    }
    case "nim_stones":
    case "nim_bot": {
      const stones: number = st.stones;
      const win: string = st.winner;
      const status = win
        ? `🏆 <b>Ğolib: ${esc(win)}!</b>`
        : `▶️ Navbat: <b>${st.turn === 0 ? esc(st.p0.name) : st.isBot ? "🤖 Bot" : esc(st.p1?.name || "2-öyinçi")}</b>`;
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n${"🪨".repeat(Math.max(0, stones))} (<b>${stones} ta</b> qoldi)\n\n${status}`,
        inline_keyboard: [
          win
            ? footerRow(s.gameId)
            : [1, 2, 3].filter((n) => n <= stones).map((n) => ({ text: `-${n} toş`, callback_data: `gx2:${s.id}:${n}` })),
          ...(win ? [] : [footerRow(s.gameId)]),
        ],
      };
    }
    case "battleship": {
      const hits: number[] = st.hits; // 0 unknown, 1 hit, 2 miss
      const leftShips = (st.ships as number[]).filter((idx) => hits[idx] !== 1).length;
      const triesLeft = 7 - (st.misses as number);
      const status =
        leftShips === 0 ? "🏆 <b>Barcha 4 ta kema çökdirildi! Siz ğolib!</b>" :
        triesLeft <= 0 ? "💀 <b>Zarbalar tugadi! Bot ğolib.</b>" :
        `🎯 Qolgan kemalar: <b>${leftShips}</b> · Qolgan xatolar: <b>${triesLeft}</b>`;
      const rows = [0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => {
          const idx = r * 4 + c;
          const lbl = hits[idx] === 1 ? "💥" : hits[idx] === 2 ? "🌊" : "🟦";
          return { text: lbl, callback_data: `gx2:${s.id}:${idx}` };
        })
      );
      return { text: `${g.icon} <b>${g.title}</b>\n\n${status}`, inline_keyboard: [...rows, footerRow(s.gameId)] };
    }
    case "minesweeper": {
      const rev: boolean[] = st.rev;
      const mines: Set<number> = new Set(st.mines);
      const safeLeft = 13 - rev.filter((v, i) => v && !mines.has(i)).length;
      const status =
        st.boom ? "💥 <b>BOOM! Mina bosdingiz!</b>" :
        safeLeft === 0 ? "🏆 <b>Tabriklaymiz! Barcha xavfsiz kataklar oçildi!</b>" :
        `🛡 Qolgan xavfsiz kataklar: <b>${safeLeft}</b> (3 ta mina yaşirilgan)`;
      const countAdj = (idx: number) => {
        const r = Math.floor(idx / 4), c = idx % 4;
        let cnt = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4 && mines.has(nr * 4 + nc)) cnt++;
        }
        return cnt;
      };
      const rows = [0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => {
          const idx = r * 4 + c;
          const lbl = st.boom && mines.has(idx) ? "💣" : rev[idx] ? `${countAdj(idx)}` : "⬜️";
          return { text: lbl, callback_data: `gx2:${s.id}:${idx}` };
        })
      );
      return { text: `${g.icon} <b>${g.title}</b>\n\n${status}`, inline_keyboard: [...rows, footerRow(s.gameId)] };
    }
    case "memory_match": {
      const cards: string[] = st.cards;
      const matched: boolean[] = st.matched;
      const open: number[] = st.open;
      const scores: Record<string, number> = st.scores;
      const done = matched.every(Boolean);
      const scoreText = Object.entries(scores).map(([k, v]) => `${esc(k)}: <b>${v}</b>`).join(" · ");
      const rows = [0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => {
          const idx = r * 4 + c;
          const lbl = matched[idx] || open.includes(idx) ? cards[idx] : "❓";
          return { text: lbl, callback_data: `gx2:${s.id}:${idx}` };
        })
      );
      return {
        text: `${g.icon} <b>${g.title}</b>\n${scoreText ? `🏆 ${scoreText}\n` : ""}\n${done ? "🎉 <b>Barcha 8 juftlik topildi!</b>" : "Bir xil juftliklarni toping:"}`,
        inline_keyboard: [...rows, footerRow(s.gameId)],
      };
    }
    case "mafia_mini": {
      const players: PlayerRef[] = st.players;
      const phase: string = st.phase;
      if (phase === "lobby") {
        return {
          text: `${g.icon} <b>${g.title}</b>\n\nQöşilganlar (${players.length}/4):\n${players.map((p, i) => `${i + 1}. ${esc(p.name)}`).join("\n") || "—"}`,
          inline_keyboard: [
            [{ text: "✋ Qöşiliş", callback_data: `gx2:${s.id}:join` }],
            ...(players.length >= 4 ? [[{ text: "🎭 Rollarni tarqatiş", callback_data: `gx2:${s.id}:start`, style: "primary" }]] : []),
            footerRow(s.gameId),
          ],
        };
      }
      if (phase === "done") {
        return {
          text: `${g.icon} <b>${g.title} — Yakun!</b>\n\n${st.result}\n\n<b>Rollar:</b>\n${players.map((p) => `• ${esc(p.name)} — <b>${st.roles[p.id]}</b>`).join("\n")}`,
          inline_keyboard: [footerRow(s.gameId)],
        };
      }
      return {
        text: `${g.icon} <b>${g.title} — Kunduzgi ovoz beriş</b>\n\nMaxfiy rolingizni körib, şubhali öyinçiga ovoz bering!\nOvozlar: <b>${Object.keys(st.votes).length}/4</b>`,
        inline_keyboard: [
          [{ text: "👁 Rolimni köriş (maxfiy)", callback_data: `gx2:${s.id}:role` }],
          ...players.map((p) => [{ text: `🗳 ${p.name}`, callback_data: `gx2:${s.id}:vote:${p.id}` }]),
          footerRow(s.gameId),
        ],
      };
    }
    case "spy_word": {
      const players: PlayerRef[] = st.players;
      const phase: string = st.phase;
      if (phase === "lobby") {
        return {
          text: `${g.icon} <b>${g.title}</b>\n\nÖyinçilar (${players.length}/4):\n${players.map((p, i) => `${i + 1}. ${esc(p.name)}`).join("\n") || "—"}`,
          inline_keyboard: [
            [{ text: "✋ Qöşiliş", callback_data: `gx2:${s.id}:join` }],
            ...(players.length >= 3 ? [[{ text: "▶️ Boşlaş (3–4 kişi)", callback_data: `gx2:${s.id}:start`, style: "primary" }]] : []),
            footerRow(s.gameId),
          ],
        };
      }
      if (phase === "done") {
        return {
          text: `${g.icon} <b>${g.title} — Natija!</b>\n\n${st.result}\n📍 Joy: <b>${st.location}</b>\n🥸 Josus: <b>${esc(st.spyName)}</b>`,
          inline_keyboard: [footerRow(s.gameId)],
        };
      }
      return {
        text: `${g.icon} <b>${g.title}</b>\n\nHamma maxfiy sözni körsin, söng josusni tanlang!\nOvozlar: <b>${Object.keys(st.votes).length}/${players.length}</b>`,
        inline_keyboard: [
          [{ text: "👁 Maxfiy sözimni köriş", callback_data: `gx2:${s.id}:word` }],
          ...players.map((p) => [{ text: `🗳 ${p.name}`, callback_data: `gx2:${s.id}:vote:${p.id}` }]),
          footerRow(s.gameId),
        ],
      };
    }
    case "tug_war": {
      const pos: number = st.pos; // -5 Red wins, +5 Blue wins
      const bar = Array.from({ length: 11 }, (_, i) => (i - 5 === pos ? "🪢" : i < 5 ? "🟥" : i > 5 ? "🟦" : "⬜️")).join("");
      const status =
        pos <= -5 ? "🏆 <b>🔴 Qizil jamoa ğolib!</b>" :
        pos >= 5 ? "🏆 <b>🔵 Kök jamoa ğolib!</b>" :
        `Holat: <b>${pos}</b> (Qizil: -5 | Kök: +5)`;
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n${bar}\n\n${status}`,
        inline_keyboard: [
          pos <= -5 || pos >= 5
            ? footerRow(s.gameId)
            : [
                { text: "⬅️ 🔴 Qizil tort!", callback_data: `gx2:${s.id}:red` },
                { text: "🔵 Kök tort! ➡️", callback_data: `gx2:${s.id}:blue` },
              ],
          ...(pos <= -5 || pos >= 5 ? [] : [footerRow(s.gameId)]),
        ],
      };
    }
    case "truth_dare": {
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n${st.prompt ? `<b>${esc(st.lastPlayer)}</b> uçun:\n${st.prompt}` : "Tugmalardan birini tanlang — Haqiqat yoki Jasorat!"}`,
        inline_keyboard: [
          [
            { text: "💬 Haqiqat", callback_data: `gx2:${s.id}:truth` },
            { text: "🔥 Jasorat", callback_data: `gx2:${s.id}:dare` },
          ],
          footerRow(s.gameId),
        ],
      };
    }
    case "crocodile": {
      const scores: Record<string, number> = st.scores;
      const top = Object.entries(scores).map(([k, v]) => `${esc(k)}: <b>${v}</b>`).join(" · ");
      return {
        text: `${g.icon} <b>${g.title}</b>\n\nBoşlovçi: <b>${esc(st.host.name)}</b>\n<i>Boşlovçi maxfiy sözni köradi va guruhda izohlaydi!</i>${top ? `\n🏆 ${top}` : ""}`,
        inline_keyboard: [
          [{ text: "👁 Maxfiy söz (faqat boşlovçi)", callback_data: `gx2:${s.id}:word` }],
          [{ text: "✅ Men topdim! (+10 ball)", callback_data: `gx2:${s.id}:found` }],
          footerRow(s.gameId),
        ],
      };
    }
    case "hot_potato": {
      const players: PlayerRef[] = st.players;
      if (st.phase === "lobby") {
        return {
          text: `${g.icon} <b>${g.title}</b>\n\nQöşilganlar (${players.length}/4): ${players.map((p) => esc(p.name)).join(", ") || "—"}`,
          inline_keyboard: [
            [{ text: "✋ Qöşiliş", callback_data: `gx2:${s.id}:join` }],
            ...(players.length >= 2 ? [[{ text: "🧨 Bombani yoqiş!", callback_data: `gx2:${s.id}:start`, style: "danger" }]] : []),
            footerRow(s.gameId),
          ],
        };
      }
      if (st.phase === "boom") {
        return {
          text: `💥 <b>BOOM!</b>\n\nBomba <b>${esc(st.holder.name)}</b> ning qölida portladi!`,
          inline_keyboard: [footerRow(s.gameId)],
        };
      }
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n🧨 Bomba hozir <b>${esc(st.holder.name)}</b> ning qölida!\nTezroq boşqa öyinçiga uzating!`,
        inline_keyboard: [
          [{ text: "🏃 Uzatib yubor!", callback_data: `gx2:${s.id}:pass` }],
          footerRow(s.gameId),
        ],
      };
    }
    case "auction_bid": {
      const round: number = st.round;
      const done = round > 3;
      const wallets: Record<string, number> = st.wallets;
      const list = Object.entries(wallets).sort((a, b) => b[1] - a[1]).map(([k, v], i) => `${i === 0 ? "👑 " : ""}${esc(k)}: <b>${v}</b> tanga`).join("\n");
      return {
        text: `${g.icon} <b>${g.title}</b> ${done ? "— Yakun!" : `(Raund ${round}/3)`}\n\n${st.msg || "Sirli sandiqqa tanga tiking!"}\n\n${list}`,
        inline_keyboard: [
          ...(done
            ? []
            : [
                [
                  { text: "Tik: 10", callback_data: `gx2:${s.id}:10` },
                  { text: "Tik: 25", callback_data: `gx2:${s.id}:25` },
                  { text: "Tik: 40", callback_data: `gx2:${s.id}:40` },
                ],
              ]),
          footerRow(s.gameId),
        ],
      };
    }
    case "coop_boss": {
      const bHp: number = st.bossHp;
      const tHp: number = st.teamHp;
      const done = bHp <= 0 || tHp <= 0;
      const status =
        bHp <= 0 ? "🏆 <b>Jamoa Ajdarhoni yengdi!</b>" :
        tHp <= 0 ? "💀 <b>Jamoa mag‘lub böldi…</b>" :
        esc(st.log || "Şeriklikda hujum qiling!");
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n🐉 Ajdarho: <b>${Math.max(0, bHp)}/120 HP</b>\n🛡 Jamoa: <b>${Math.max(0, tHp)}/100 HP</b>\n\n${status}`,
        inline_keyboard: [
          ...(done
            ? []
            : [
                [
                  { text: "⚔️ Hujum", callback_data: `gx2:${s.id}:atk` },
                  { text: "🛡 Qalqon", callback_data: `gx2:${s.id}:def` },
                  { text: "💚 Davolaş", callback_data: `gx2:${s.id}:heal` },
                ],
              ]),
          footerRow(s.gameId),
        ],
      };
    }
    case "team_quiz": {
      const q = st.q;
      const done = st.round > 5;
      return {
        text: done
          ? `${g.icon} <b>${g.title} — Yakun!</b>\n\n🔴 Qizil: <b>${st.red}</b> · 🔵 Kök: <b>${st.blue}</b>\n${st.red > st.blue ? "🏆 Qizil jamoa ğolib!" : st.blue > st.red ? "🏆 Kök jamoa ğolib!" : "🤝 Durang!"}`
          : `${g.icon} <b>${g.title}</b> (${st.round}/5)\n🔴 ${st.red} : ${st.blue} 🔵\n\n${q.emojis}\n<b>${esc(q.clueUz)}</b>`,
        inline_keyboard: done
          ? [footerRow(s.gameId)]
          : [
              [0, 1].map((i) => ({ text: q.options[i], callback_data: `gx2:${s.id}:${i}` })),
              [2, 3].map((i) => ({ text: q.options[i], callback_data: `gx2:${s.id}:${i}` })),
              footerRow(s.gameId),
            ],
      };
    }
    case "uno_lite": {
      const players: PlayerRef[] = st.players;
      if (st.phase === "lobby") {
        return {
          text: `${g.icon} <b>${g.title}</b>\n\nÖyinçilar (${players.length}/4): ${players.map((p) => esc(p.name)).join(", ") || "—"}`,
          inline_keyboard: [
            [{ text: "✋ Qöşiliş", callback_data: `gx2:${s.id}:join` }],
            ...(players.length >= 2 ? [[{ text: "🎴 Karta tarqatiş", callback_data: `gx2:${s.id}:start`, style: "primary" }]] : []),
            footerRow(s.gameId),
          ],
        };
      }
      if (st.phase === "done") {
        return {
          text: `🏆 <b>${esc(st.winner)} barcha kartalarini tugatdi — ĞOLİB!</b>`,
          inline_keyboard: [footerRow(s.gameId)],
        };
      }
      const curP = players[st.turnIdx % players.length];
      return {
        text: `${g.icon} <b>${g.title}</b>\n\nÖrtadagi karta: <b>${st.topCard}</b>\nNavbat: <b>${esc(curP.name)}</b>\n${players.map((p) => `• ${esc(p.name)}: ${st.hands[p.id].length} karta`).join("\n")}`,
        inline_keyboard: [
          [
            { text: "👁 Kartalarim", callback_data: `gx2:${s.id}:hand` },
            { text: "➕ Karta oliş", callback_data: `gx2:${s.id}:draw` },
          ],
          [{ text: "🃏 Mos kartani taşlaş", callback_data: `gx2:${s.id}:play` }],
          footerRow(s.gameId),
        ],
      };
    }
    case "rps_bot": {
      const done = st.pScore >= 3 || st.bScore >= 3;
      return {
        text: `${g.icon} <b>${g.title}</b>\n👤 Siz: <b>${st.pScore}</b> : <b>${st.bScore}</b> 🤖 Bot\n\n${st.msg || "Tanlang:"}${done ? (st.pScore >= 3 ? "\n🏆 <b>Siz ğolib!</b>" : "\n🤖 <b>Bot ğolib!</b>") : ""}`,
        inline_keyboard: done
          ? [footerRow(s.gameId)]
          : [
              [
                { text: "✊ Toş", callback_data: `gx2:${s.id}:r` },
                { text: "✌️ Qayçi", callback_data: `gx2:${s.id}:s` },
                { text: "✋ Qoğoz", callback_data: `gx2:${s.id}:p` },
              ],
              footerRow(s.gameId),
            ],
      };
    }
    case "rps_duel": {
      const p1 = st.p1 as PlayerRef | undefined;
      const p2 = st.p2 as PlayerRef | undefined;
      const done = st.s1 >= 3 || st.s2 >= 3;
      return {
        text: `${g.icon} <b>${g.title}</b>\n${p1 ? esc(p1.name) : "1-öyinçi"}: <b>${st.s1}</b> | ${p2 ? esc(p2.name) : "2-öyinçi"}: <b>${st.s2}</b>\n\n${st.msg || "İkkalangiz ham belgi tanlang — natija bir vaqtda oçiladi!"}`,
        inline_keyboard: done
          ? [footerRow(s.gameId)]
          : [
              [
                { text: "✊ Toş", callback_data: `gx2:${s.id}:r` },
                { text: "✌️ Qayçi", callback_data: `gx2:${s.id}:s` },
                { text: "✋ Qoğoz", callback_data: `gx2:${s.id}:p` },
              ],
              footerRow(s.gameId),
            ],
      };
    }
    case "word_guess": {
      const word: string = st.word;
      const guessed: string[] = st.guessed;
      const masked = word.split("").map((ch) => (guessed.includes(ch) ? ch : "_")).join(" ");
      const won = word.split("").every((ch) => guessed.includes(ch));
      const lost = st.lives <= 0;
      const letters = shuffle(Array.from(new Set([...word.split(""), "A", "E", "I", "O", "K", "L", "M", "N", "R", "S", "T", "B"])))
        .slice(0, 10)
        .filter((l) => !guessed.includes(l));
      const rows: Array<Array<Record<string, string>>> = [];
      if (!won && !lost) {
        for (let i = 0; i < letters.length; i += 5) {
          rows.push(letters.slice(i, i + 5).map((l) => ({ text: l, callback_data: `gx2:${s.id}:${l}` })));
        }
      }
      return {
        text: `${g.icon} <b>${g.title}</b>\n💡 ${esc(st.hint)}\n\n<code>${masked}</code>\n❤️ Jon: <b>${st.lives}/6</b>${won ? "\n\n🏆 <b>Söz topildi!</b>" : lost ? `\n\n💀 Tugadi! Söz: <b>${word}</b>` : ""}`,
        inline_keyboard: [...rows, footerRow(s.gameId)],
      };
    }
    case "anagram":
    case "math_rush":
    case "trivia_mix":
    case "emoji_movie": {
      const done = st.round > 5;
      const top = Object.entries(st.scores as Record<string, number>)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k, v], i) => `${i === 0 ? "🥇 " : ""}${esc(k)}: <b>${v}</b>`)
        .join("\n");
      if (done) {
        return { text: `${g.icon} <b>${g.title} — Yakun!</b>\n\n${top || "Natija yöq"}`, inline_keyboard: [footerRow(s.gameId)] };
      }
      const prompt = st.prompt as string;
      const opts: string[] = st.opts;
      return {
        text: `${g.icon} <b>${g.title}</b> (${st.round}/5)\n\n${prompt}${top ? `\n\n${top}` : ""}`,
        inline_keyboard: [
          [
            { text: String(opts[0]), callback_data: `gx2:${s.id}:0` },
            { text: String(opts[1]), callback_data: `gx2:${s.id}:1` },
          ],
          [
            { text: String(opts[2]), callback_data: `gx2:${s.id}:2` },
            { text: String(opts[3]), callback_data: `gx2:${s.id}:3` },
          ],
          footerRow(s.gameId),
        ],
      };
    }
    case "secret_num": {
      const done = st.found || st.tries >= 6;
      const lo: number = st.lo, hi: number = st.hi;
      const mid1 = Math.max(lo, Math.floor(lo + (hi - lo) * 0.25));
      const mid2 = Math.floor((lo + hi) / 2);
      const mid3 = Math.min(hi, Math.ceil(lo + (hi - lo) * 0.75));
      const picks = Array.from(new Set([mid1, mid2, mid3]));
      return {
        text: `${g.icon} <b>${g.title}</b>\n\nOraliq: <b>${lo} – ${hi}</b> · Uriniş: <b>${st.tries}/6</b>\n${st.msg || "Qaysi raqam yaşirilgan?"}`,
        inline_keyboard: done
          ? [footerRow(s.gameId)]
          : [picks.map((n) => ({ text: `${n}`, callback_data: `gx2:${s.id}:${n}` })), footerRow(s.gameId)],
      };
    }
    case "blackjack_bot": {
      const pv = bjVal(st.player);
      const dv = st.done ? bjVal(st.dealer) : st.dealer[0];
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n👤 Siz: <b>${st.player.join(" + ")}</b> = <b>${pv}</b>\n🤖 Diler: <b>${st.done ? st.dealer.join(" + ") : `${st.dealer[0]} + ?`}</b> = <b>${dv}</b>\n\n${st.msg || "Yana karta olasizmi?"}`,
        inline_keyboard: st.done
          ? [footerRow(s.gameId)]
          : [
              [
                { text: "🃏 Yana karta", callback_data: `gx2:${s.id}:hit` },
                { text: "✋ Töxta", callback_data: `gx2:${s.id}:stand` },
              ],
              footerRow(s.gameId),
            ],
      };
    }
    case "dice_race": {
      const scores: Record<string, number> = st.scores;
      const lines = Object.entries(scores)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `• ${esc(k)}: <b>${v}/30</b> ${"▓".repeat(Math.min(10, Math.floor(v / 3)))}${"░".repeat(Math.max(0, 10 - Math.floor(v / 3)))}`);
      return {
        text: `${g.icon} <b>${g.title}</b>\n\n${st.msg || "Zar taşlab 30 ballga birinçi yeting!"}\n\n${lines.join("\n") || "<i>Birinçi zar taşlovçi öyinga kiradi!</i>"}`,
        inline_keyboard: st.winner
          ? [footerRow(s.gameId)]
          : [[{ text: "🎲 Zar taşlaş!", callback_data: `gx2:${s.id}:roll`, style: "primary" }], footerRow(s.gameId)],
      };
    }
    default:
      return { text: `${g.icon} <b>${g.title}</b>`, inline_keyboard: [footerRow(s.gameId)] };
  }
}

export function startCatalogGameSession(
  gameId: string,
  chatId: string | number,
  creator: PlayerRef,
  esc: (x: string) => string
): RenderedGameCard | null {
  const g = getGroupGameMeta(gameId);
  if (!g) return null;
  const pName = cleanName(creator.name);
  let state: Record<string, any> = {};

  switch (gameId) {
    case "xo_bot":
      state = { board: Array(9).fill(""), winner: "", pName };
      break;
    case "xo_big":
      state = { board: Array(16).fill(""), players: [{ id: creator.id, name: pName }], turnIdx: 0, winner: "" };
      break;
    case "connect4":
    case "connect4_bot":
      state = { grid: Array(30).fill(""), pR: { id: creator.id, name: pName }, pY: undefined, turn: "R", winner: "", isBot: gameId === "connect4_bot" };
      break;
    case "nim_stones":
    case "nim_bot":
      state = { stones: 15, turn: 0, p0: { id: creator.id, name: pName }, p1: undefined, winner: "", isBot: gameId === "nim_bot" };
      break;
    case "battleship":
      state = { ships: shuffle(Array.from({ length: 16 }, (_, i) => i)).slice(0, 4), hits: Array(16).fill(0), misses: 0 };
      break;
    case "minesweeper":
      state = { mines: shuffle(Array.from({ length: 16 }, (_, i) => i)).slice(0, 3), rev: Array(16).fill(false), boom: false };
      break;
    case "memory_match":
      state = { cards: shuffle([...MEMORY_EMOJIS, ...MEMORY_EMOJIS]), matched: Array(16).fill(false), open: [], scores: {} };
      break;
    case "mafia_mini":
      state = { phase: "lobby", players: [{ id: creator.id, name: pName }], roles: {}, votes: {}, result: "" };
      break;
    case "spy_word":
      state = { phase: "lobby", players: [{ id: creator.id, name: pName }], location: SPY_LOCATIONS[Math.floor(Math.random() * SPY_LOCATIONS.length)], spyId: 0, spyName: "", votes: {}, result: "" };
      break;
    case "tug_war":
      state = { pos: 0 };
      break;
    case "truth_dare":
      state = { prompt: "", lastPlayer: "" };
      break;
    case "crocodile":
      state = { host: { id: creator.id, name: pName }, word: CROCODILE_WORDS[Math.floor(Math.random() * CROCODILE_WORDS.length)], scores: {} };
      break;
    case "hot_potato":
      state = { phase: "lobby", players: [{ id: creator.id, name: pName }], holder: null, fuse: 0 };
      break;
    case "auction_bid":
      state = { round: 1, wallets: { [pName]: 100 }, msg: "" };
      break;
    case "coop_boss":
      state = { bossHp: 120, teamHp: 100, log: "" };
      break;
    case "team_quiz": {
      const bank = getQuizQuestionBank();
      const q = bank[Math.floor(Math.random() * bank.length)];
      state = { round: 1, red: 0, blue: 0, q };
      break;
    }
    case "uno_lite":
      state = { phase: "lobby", players: [{ id: creator.id, name: pName }], hands: {}, topCard: makeUnoCard(), turnIdx: 0, winner: "" };
      break;
    case "rps_bot":
      state = { pScore: 0, bScore: 0, msg: "" };
      break;
    case "rps_duel":
      state = { p1: { id: creator.id, name: pName }, p2: undefined, s1: 0, s2: 0, pick1: "", pick2: "", msg: "" };
      break;
    case "word_guess": {
      const w = WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
      state = { word: w.word, hint: w.hint, guessed: [], lives: 6 };
      break;
    }
    case "anagram": {
      const item = ANAGRAM_LIST[Math.floor(Math.random() * ANAGRAM_LIST.length)];
      state = { round: 1, prompt: `Aralaş harflar: <b>${item.scrambled}</b>`, opts: item.options, ansIdx: item.options.indexOf(item.answer), scores: {} };
      break;
    }
    case "math_rush": {
      const m = makeMathProblem();
      state = { round: 1, prompt: `<b>${m.expr}</b>`, opts: m.opts.map(String), ansIdx: m.opts.indexOf(m.ans), scores: {} };
      break;
    }
    case "trivia_mix": {
      const t = TRIVIA_MIX[Math.floor(Math.random() * TRIVIA_MIX.length)];
      state = { round: 1, prompt: `<b>${esc(t.q)}</b>`, opts: t.opts, ansIdx: t.a, scores: {} };
      break;
    }
    case "emoji_movie": {
      const bank = getQuizQuestionBank();
      const q = bank[Math.floor(Math.random() * bank.length)];
      state = { round: 1, prompt: `${q.emojis}\n<b>${esc(q.clueUz)}</b>`, opts: q.options, ansIdx: q.correctIndex, scores: {} };
      break;
    }
    case "secret_num":
      state = { secret: 1 + Math.floor(Math.random() * 50), lo: 1, hi: 50, tries: 0, found: false, msg: "" };
      break;
    case "blackjack_bot":
      state = { player: [drawBjCard(), drawBjCard()], dealer: [drawBjCard(), drawBjCard()], done: false, msg: "" };
      break;
    case "dice_race":
      state = { scores: {}, winner: "", msg: "" };
      break;
    default:
      return null;
  }

  const session = makeSession(gameId, chatId, state);
  return renderSession(session, esc);
}

export function handleCatalogGameAction(
  sessionId: string,
  arg: string,
  user: PlayerRef,
  esc: (x: string) => string
): { card?: RenderedGameCard; alert?: string; missing?: boolean } {
  const s = activeSessions.get(sessionId);
  if (!s) return { missing: true, alert: "Öyin tugagan. Yangisini boşlang!" };
  s.updatedAt = Date.now();
  const st = s.state;
  const uName = cleanName(user.name);
  let alert: string | undefined;

  switch (s.gameId) {
    case "xo_bot": {
      const idx = Number(arg);
      if (st.winner || st.board[idx]) return { card: renderSession(s, esc) };
      st.board[idx] = "X";
      st.winner = checkWin3(st.board);
      if (!st.winner) {
        const bm = bestBotMove3(st.board);
        if (bm >= 0) st.board[bm] = "O";
        st.winner = checkWin3(st.board);
      }
      break;
    }
    case "xo_big": {
      const idx = Number(arg);
      if (st.winner || st.board[idx]) return { card: renderSession(s, esc) };
      const syms = ["❌", "⭕️", "🔺"];
      const players: PlayerRef[] = st.players;
      let myIdx = players.findIndex((p) => p.id === user.id);
      if (myIdx === -1 && players.length < 3) {
        players.push({ id: user.id, name: uName });
        myIdx = players.length - 1;
      }
      if (myIdx !== st.turnIdx % 3) {
        return { alert: "Hozir sizning navbatingiz emas!" };
      }
      st.board[idx] = syms[myIdx];
      st.winner = checkWin4x4(st.board);
      if (!st.winner) st.turnIdx++;
      break;
    }
    case "connect4":
    case "connect4_bot": {
      const col = Number(arg);
      if (st.winner) return { card: renderSession(s, esc) };
      if (!st.isBot && st.turn === "Y" && !st.pY && st.pR.id !== user.id) {
        st.pY = { id: user.id, name: uName };
      }
      if (st.turn === "R" && st.pR.id !== user.id) return { alert: "Navbat 🔴 öyinçida!" };
      if (!st.isBot && st.turn === "Y" && st.pY?.id !== user.id) return { alert: "Navbat 🟡 öyinçida!" };
      if (!dropConnect4(st.grid, col, st.turn)) return { alert: "Bu ustun tölgan!" };
      st.winner = checkConnect4Win(st.grid);
      if (!st.winner) {
        if (st.isBot) {
          const bc = pickConnect4BotCol(st.grid);
          if (bc >= 0) dropConnect4(st.grid, bc, "Y");
          st.winner = checkConnect4Win(st.grid);
        } else {
          st.turn = st.turn === "R" ? "Y" : "R";
        }
      }
      break;
    }
    case "nim_stones":
    case "nim_bot": {
      const take = Number(arg);
      if (st.winner || take < 1 || take > 3 || take > st.stones) return { card: renderSession(s, esc) };
      if (!st.isBot && st.turn === 1 && !st.p1 && st.p0.id !== user.id) {
        st.p1 = { id: user.id, name: uName };
      }
      if (st.turn === 0 && st.p0.id !== user.id) return { alert: "Hozir 1-öyinçi navbati!" };
      if (!st.isBot && st.turn === 1 && st.p1?.id !== user.id) return { alert: "Hozir 2-öyinçi navbati!" };
      st.stones -= take;
      if (st.stones <= 0) {
        st.winner = uName;
      } else if (st.isBot) {
        const bTake = st.stones % 4 === 0 ? Math.min(st.stones, 1) : st.stones % 4;
        st.stones -= bTake;
        if (st.stones <= 0) st.winner = "🤖 Bot";
      } else {
        st.turn = st.turn === 0 ? 1 : 0;
      }
      break;
    }
    case "battleship": {
      const idx = Number(arg);
      if (st.hits[idx] !== 0) return { alert: "Bu katakka allaqaçon öq uzilgan!" };
      const isHit = (st.ships as number[]).includes(idx);
      st.hits[idx] = isHit ? 1 : 2;
      if (!isHit) st.misses++;
      alert = isHit ? "💥 Kema urildi!" : "🌊 Xato — suvga tuşdi.";
      break;
    }
    case "minesweeper": {
      const idx = Number(arg);
      if (st.boom || st.rev[idx]) return { card: renderSession(s, esc) };
      st.rev[idx] = true;
      if ((st.mines as number[]).includes(idx)) {
        st.boom = true;
        alert = "💥 BOOM! Mina bosdingiz!";
      }
      break;
    }
    case "memory_match": {
      const idx = Number(arg);
      if (st.matched[idx] || st.open.includes(idx)) return { card: renderSession(s, esc) };
      if (st.open.length === 2) st.open = [];
      st.open.push(idx);
      if (st.open.length === 2) {
        const [a, b] = st.open;
        if (st.cards[a] === st.cards[b]) {
          st.matched[a] = true;
          st.matched[b] = true;
          st.scores[uName] = (st.scores[uName] || 0) + 10;
          st.open = [];
          alert = `✅ Juftlik topildi! +10 ball (${st.cards[a]})`;
        }
      }
      break;
    }
    case "mafia_mini": {
      const players: PlayerRef[] = st.players;
      if (arg === "join") {
        if (!players.some((p) => p.id === user.id) && players.length < 4) {
          players.push({ id: user.id, name: uName });
        }
      } else if (arg === "start" && players.length >= 4) {
        const roles = shuffle(["🔪 Mafiya", "💊 Şifokor", "👤 Fuqaro", "👤 Fuqaro"]);
        players.forEach((p, i) => { st.roles[p.id] = roles[i]; });
        st.phase = "vote";
      } else if (arg === "role") {
        return { alert: `Maxfiy rolingiz: ${st.roles[user.id] || "Siz öyinda emassiz"}` };
      } else if (arg.startsWith("vote:")) {
        const targetId = Number(arg.split(":")[1]);
        if (!players.some((p) => p.id === user.id)) return { alert: "Siz bu partiyada qatnaşmayapsiz!" };
        st.votes[user.id] = targetId;
        alert = "🗳 Ovozingiz qabul qilindi!";
        if (Object.keys(st.votes).length >= 4) {
          const tally: Record<number, number> = {};
          Object.values(st.votes as Record<string, number>).forEach((tid) => {
            tally[tid] = (tally[tid] || 0) + 1;
          });
          const topId = Number(Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0]);
          const kicked = players.find((p) => p.id === topId);
          st.result = st.roles[topId]?.includes("Mafiya")
            ? `🎉 Fuqarolar ğolib! <b>${esc(kicked?.name || "")}</b> — Mafiya ekan!`
            : `🔪 Mafiya ğolib! Çiqarilgan: <b>${esc(kicked?.name || "")}</b> (${st.roles[topId]})`;
          st.phase = "done";
        }
      }
      break;
    }
    case "spy_word": {
      const players: PlayerRef[] = st.players;
      if (arg === "join") {
        if (!players.some((p) => p.id === user.id) && players.length < 4) {
          players.push({ id: user.id, name: uName });
        }
      } else if (arg === "start" && players.length >= 3) {
        const spy = players[Math.floor(Math.random() * players.length)];
        st.spyId = spy.id;
        st.spyName = spy.name;
        st.phase = "vote";
      } else if (arg === "word") {
        if (!players.some((p) => p.id === user.id)) return { alert: "Siz öyinda emassiz!" };
        return {
          alert: user.id === st.spyId ? "🥸 SIZ JOSUSSIZ! Joy nomini topişga harakat qiling." : `📍 Joy nomi: ${st.location}`,
        };
      } else if (arg.startsWith("vote:")) {
        if (!players.some((p) => p.id === user.id)) return { alert: "Siz öyinda emassiz!" };
        st.votes[user.id] = Number(arg.split(":")[1]);
        alert = "🗳 Ovoz berildi!";
        if (Object.keys(st.votes).length >= players.length) {
          const tally: Record<number, number> = {};
          Object.values(st.votes as Record<string, number>).forEach((tid) => {
            tally[tid] = (tally[tid] || 0) + 1;
          });
          const topId = Number(Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0]);
          st.result = topId === st.spyId ? "✅ Josus topildi! Fuqarolar ğolib!" : "🥸 Josus qutulib qoldi! Josus ğolib!";
          st.phase = "done";
        }
      }
      break;
    }
    case "tug_war": {
      if (Math.abs(st.pos) >= 5) return { card: renderSession(s, esc) };
      st.pos += arg === "red" ? -1 : 1;
      break;
    }
    case "truth_dare": {
      st.lastPlayer = uName;
      st.prompt =
        arg === "truth"
          ? `💬 <b>Haqiqat:</b> ${TRUTH_LIST[Math.floor(Math.random() * TRUTH_LIST.length)]}`
          : `🔥 <b>Jasorat:</b> ${DARE_LIST[Math.floor(Math.random() * DARE_LIST.length)]}`;
      break;
    }
    case "crocodile": {
      if (arg === "word") {
        if (user.id !== st.host.id) return { alert: "Bu sözni faqat boşlovçi körişi mumkin!" };
        return { alert: `🐊 Maxfiy söz: ${st.word}` };
      }
      if (arg === "found") {
        st.scores[uName] = (st.scores[uName] || 0) + 10;
        st.host = { id: user.id, name: uName };
        st.word = CROCODILE_WORDS[Math.floor(Math.random() * CROCODILE_WORDS.length)];
        alert = `🎉 +10 ball! Endi boşlovçi: ${uName}`;
      }
      break;
    }
    case "hot_potato": {
      const players: PlayerRef[] = st.players;
      if (arg === "join" && !players.some((p) => p.id === user.id) && players.length < 4) {
        players.push({ id: user.id, name: uName });
      } else if (arg === "start" && players.length >= 2) {
        st.phase = "live";
        st.holder = players[Math.floor(Math.random() * players.length)];
        st.fuse = 4 + Math.floor(Math.random() * 6);
      } else if (arg === "pass" && st.phase === "live") {
        st.fuse -= 1;
        if (st.fuse <= 0) {
          st.phase = "boom";
        } else {
          const others = players.filter((p) => p.id !== st.holder.id);
          st.holder = others[Math.floor(Math.random() * others.length)] || st.holder;
        }
      }
      break;
    }
    case "auction_bid": {
      if (st.round > 3) return { card: renderSession(s, esc) };
      const bid = Number(arg);
      if (st.wallets[uName] === undefined) st.wallets[uName] = 100;
      const prize = 5 + Math.floor(Math.random() * 60);
      st.wallets[uName] = Math.max(0, st.wallets[uName] - bid + prize);
      st.msg = `<b>${esc(uName)}</b> ${bid} tikdi → sandiqdan <b>+${prize}</b> tanga çiqdi!`;
      st.round++;
      break;
    }
    case "coop_boss": {
      if (st.bossHp <= 0 || st.teamHp <= 0) return { card: renderSession(s, esc) };
      if (arg === "atk") {
        const dmg = 12 + Math.floor(Math.random() * 11);
        const bossDmg = 8 + Math.floor(Math.random() * 8);
        st.bossHp -= dmg;
        if (st.bossHp > 0) st.teamHp -= bossDmg;
        st.log = `${uName} ⚔️ ${dmg} zarba berdi! Ajdarho javoban -${st.bossHp > 0 ? bossDmg : 0} HP.`;
      } else if (arg === "def") {
        const bossDmg = 3 + Math.floor(Math.random() * 4);
        st.teamHp -= bossDmg;
        st.log = `${uName} 🛡 qalqon kötarib zarbani yumşatdi (-${bossDmg} HP).`;
      } else {
        st.teamHp = Math.min(100, st.teamHp + 16);
        st.log = `${uName} 💚 jamoani +16 HP ga davoladi!`;
      }
      break;
    }
    case "team_quiz": {
      if (st.round > 5) return { card: renderSession(s, esc) };
      const pick = Number(arg);
      const isOk = pick === st.q.correctIndex;
      const side = (user.id % 2 === 0) ? "red" : "blue";
      if (isOk) st[side] += 10;
      alert = isOk
        ? `✅ Töğri! ${side === "red" ? "🔴 Qizil" : "🔵 Kök"} jamoaga +10 ball!`
        : `❌ Xato! Töğri javob: ${st.q.options[st.q.correctIndex]}`;
      const bank = getQuizQuestionBank();
      st.q = bank[Math.floor(Math.random() * bank.length)];
      st.round++;
      break;
    }
    case "uno_lite": {
      const players: PlayerRef[] = st.players;
      if (arg === "join" && !players.some((p) => p.id === user.id) && players.length < 4) {
        players.push({ id: user.id, name: uName });
      } else if (arg === "start" && players.length >= 2) {
        players.forEach((p) => { st.hands[p.id] = Array.from({ length: 5 }, makeUnoCard); });
        st.phase = "live";
      } else if (arg === "hand") {
        const h: string[] = st.hands[user.id];
        return { alert: h ? `Kartalaringiz: ${h.join("  ")}` : "Siz öyinda emassiz!" };
      } else if (arg === "draw" && st.phase === "live") {
        const cur = players[st.turnIdx % players.length];
        if (cur.id !== user.id) return { alert: `Navbat ${cur.name} da!` };
        st.hands[user.id].push(makeUnoCard());
        st.turnIdx++;
      } else if (arg === "play" && st.phase === "live") {
        const cur = players[st.turnIdx % players.length];
        if (cur.id !== user.id) return { alert: `Navbat ${cur.name} da!` };
        const hand: string[] = st.hands[user.id];
        const topColor = st.topCard.slice(0, 2);
        const topVal = st.topCard.slice(2);
        const matchIdx = hand.findIndex((c) => c.startsWith(topColor) || c.slice(2) === topVal);
        if (matchIdx === -1) return { alert: "Mos karta yöq — «➕ Karta oliş» ni bosing!" };
        st.topCard = hand.splice(matchIdx, 1)[0];
        if (hand.length === 0) {
          st.winner = uName;
          st.phase = "done";
        } else {
          st.turnIdx++;
        }
      }
      break;
    }
    case "rps_bot": {
      const names: Record<string, string> = { r: "✊ Toş", s: "✌️ Qayçi", p: "✋ Qoğoz" };
      const botPick = ["r", "s", "p"][Math.floor(Math.random() * 3)];
      if (arg === botPick) {
        st.msg = `Durang! İkkalangiz ham ${names[arg]}.`;
      } else if ((arg === "r" && botPick === "s") || (arg === "s" && botPick === "p") || (arg === "p" && botPick === "r")) {
        st.pScore++;
        st.msg = `✅ Siz yutdingiz: ${names[arg]} vs ${names[botPick]}`;
      } else {
        st.bScore++;
        st.msg = `🤖 Bot yutdi: ${names[arg]} vs ${names[botPick]}`;
      }
      break;
    }
    case "rps_duel": {
      const names: Record<string, string> = { r: "✊ Toş", s: "✌️ Qayçi", p: "✋ Qoğoz" };
      if (!st.p2 && st.p1.id !== user.id) st.p2 = { id: user.id, name: uName };
      if (user.id === st.p1.id) st.pick1 = arg;
      else if (st.p2 && user.id === st.p2.id) st.pick2 = arg;
      else return { alert: "Bu duel 2 kişilik!" };
      if (st.pick1 && st.pick2) {
        const a = st.pick1, b = st.pick2;
        if (a === b) st.msg = `Durang! (${names[a]})`;
        else if ((a === "r" && b === "s") || (a === "s" && b === "p") || (a === "p" && b === "r")) {
          st.s1++;
          st.msg = `${esc(st.p1.name)} yutdi! (${names[a]} vs ${names[b]})`;
        } else {
          st.s2++;
          st.msg = `${esc(st.p2.name)} yutdi! (${names[b]} vs ${names[a]})`;
        }
        st.pick1 = "";
        st.pick2 = "";
      } else {
        alert = "Tanlovingiz qabul qilindi! Raqibni kuting.";
      }
      break;
    }
    case "word_guess": {
      if (!st.guessed.includes(arg)) {
        st.guessed.push(arg);
        if (!st.word.includes(arg)) st.lives--;
      }
      break;
    }
    case "anagram":
    case "math_rush":
    case "trivia_mix":
    case "emoji_movie": {
      if (st.round > 5) return { card: renderSession(s, esc) };
      const pick = Number(arg);
      if (pick === st.ansIdx) {
        st.scores[uName] = (st.scores[uName] || 0) + 10;
        alert = "✅ Töğri javob! +10 ball!";
      } else {
        alert = `❌ Xato! Töğri: ${st.opts[st.ansIdx]}`;
      }
      st.round++;
      if (st.round <= 5) {
        if (s.gameId === "anagram") {
          const item = ANAGRAM_LIST[Math.floor(Math.random() * ANAGRAM_LIST.length)];
          st.prompt = `Aralaş harflar: <b>${item.scrambled}</b>`;
          st.opts = item.options;
          st.ansIdx = item.options.indexOf(item.answer);
        } else if (s.gameId === "math_rush") {
          const m = makeMathProblem();
          st.prompt = `<b>${m.expr}</b>`;
          st.opts = m.opts.map(String);
          st.ansIdx = m.opts.indexOf(m.ans);
        } else if (s.gameId === "trivia_mix") {
          const t = TRIVIA_MIX[Math.floor(Math.random() * TRIVIA_MIX.length)];
          st.prompt = `<b>${esc(t.q)}</b>`;
          st.opts = t.opts;
          st.ansIdx = t.a;
        } else {
          const bank = getQuizQuestionBank();
          const q = bank[Math.floor(Math.random() * bank.length)];
          st.prompt = `${q.emojis}\n<b>${esc(q.clueUz)}</b>`;
          st.opts = q.options;
          st.ansIdx = q.correctIndex;
        }
      }
      break;
    }
    case "secret_num": {
      const guess = Number(arg);
      st.tries++;
      if (guess === st.secret) {
        st.found = true;
        st.msg = `🏆 <b>Tabriklaymiz, ${esc(uName)}!</b> Sirli raqam <b>${st.secret}</b> edi!`;
      } else if (guess < st.secret) {
        st.lo = Math.max(st.lo, guess + 1);
        st.msg = `⬆️ <b>${guess}</b> dan KATTA!`;
      } else {
        st.hi = Math.min(st.hi, guess - 1);
        st.msg = `⬇️ <b>${guess}</b> dan KIÇIK!`;
      }
      if (!st.found && st.tries >= 6) {
        st.msg = `💀 Urinişlar tugadi! Sirli raqam: <b>${st.secret}</b>.`;
      }
      break;
    }
    case "blackjack_bot": {
      if (st.done) return { card: renderSession(s, esc) };
      if (arg === "hit") {
        st.player.push(drawBjCard());
        const pv = bjVal(st.player);
        if (pv > 21) {
          st.done = true;
          st.msg = "💀 21 dan oşib ketdi — Bot ğolib!";
        }
      } else if (arg === "stand") {
        while (bjVal(st.dealer) < 17) st.dealer.push(drawBjCard());
        const pv = bjVal(st.player), dv = bjVal(st.dealer);
        st.done = true;
        st.msg =
          dv > 21 || pv > dv ? "🏆 <b>Siz ğolib böldingiz!</b>" :
          pv < dv ? "🤖 <b>Diler-bot ğolib!</b>" :
          "🤝 <b>Durang!</b>";
      }
      break;
    }
    case "dice_race": {
      if (st.winner) return { card: renderSession(s, esc) };
      const roll = 1 + Math.floor(Math.random() * 6);
      let next = (st.scores[uName] || 0) + roll;
      let bonus = "";
      if (next === 10 || next === 20) { next += 3; bonus = " ⭐ BONUS +3!"; }
      else if (next === 13) { next -= 3; bonus = " 🕸 TUZOQ -3!"; }
      st.scores[uName] = next;
      if (next >= 30) {
        st.winner = uName;
        st.msg = `🏆 <b>${esc(uName)}</b> ${roll} taşlab <b>${next}</b> ball bilan ÇEMPİON böldi!`;
      } else {
        st.msg = `🎲 <b>${esc(uName)}</b> <b>${roll}</b> taşladi → ${next} ball.${bonus}`;
      }
      break;
    }
  }

  return { card: renderSession(s, esc), alert };
}
