import { GoogleGenAI } from "@google/genai";
import { getDb, getMovieByCode, getMovies } from "./database.ts";
import { resolveDailyAtmosphere } from "../src/utils/atmosphere.ts";

export const ARENA_HOST_BOT_ID = 999_999_999;
export const ARENA_HOST_BOT_NAME = "CINEROVA Bot";
export const ARENA_HOST_BOT_USERNAME = "CINEROVA_Bot";

export interface QuizQuestionDef {
  id: string;
  emojis: string;
  clueUz: string;
  categoryUz: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanationUz: string;
  holidayTag?: "new_year" | "navruz" | "independence_day";
}

export interface QuizQuestionPublic {
  id: string;
  emojis: string;
  clueUz: string;
  categoryUz: string;
  options: [string, string, string, string];
  holidayTag?: "new_year" | "navruz" | "independence_day";
}

export interface QuizLeaderRow {
  userId: number;
  displayName: string;
  score: number;
  gamesPlayed: number;
  correctTotal: number;
  bestStreak: number;
}

const QUIZ_BANK: ReadonlyArray<QuizQuestionDef> = [
  {
    id: "ny_home_alone",
    emojis: "🏠 👦 🪤 🎄",
    clueUz: "Oila bayramga ketib qoladi, uyda yolğiz qolgan bola esa ögrilarga aqlli tuzoqlar qöyadi.",
    categoryUz: "Yangi yil",
    options: ["Uyda yolğiz", "Grinç", "Elf", "Qutb ekspressi"],
    correctIndex: 0,
    explanationUz: "Mashhur «Uyda yolğiz» (Home Alone) — Yangi yil oqşomining eng sevimli komediyasi!",
    holidayTag: "new_year",
  },
  {
    id: "ny_grinch",
    emojis: "💚 🎄 😈 🎁",
    clueUz: "Yaşil mavjudot butun şahardan Yangi yil va sovğalarni oğirlaşga qaror qiladi.",
    categoryUz: "Yangi yil",
    options: ["Şrek", "Grinç", "Maska", "Avatar"],
    correctIndex: 1,
    explanationUz: "«Grinç» — bayramni yöq qilmoqçi bölib, oxirida mehr kuchini tuşungan qahramon.",
    holidayTag: "new_year",
  },
  {
    id: "ny_frozen",
    emojis: "❄️ 👸 ⛄ 🏰",
    clueUz: "Malika muz sehri bilan mamlakatni qişga aylantiradi, singlisi esa uni qutqarişga çiqadi.",
    categoryUz: "Yangi yil",
    options: ["Muz yurak", "Rapunsel", "Zoluşka", "Jasur qalb"],
    correctIndex: 0,
    explanationUz: "«Muz yurak» (Frozen) — Olaf va Elza bilan qişki afsona!",
    holidayTag: "new_year",
  },
  {
    id: "ny_polar",
    emojis: "🚂 ❄️ 🔔 🎅",
    clueUz: "Tunda keladigan sehrli poezd bolani Şimoliy Qutbga — Qorbobo oldiga olib boradi.",
    categoryUz: "Yangi yil",
    options: ["Garri Potter", "Qutb ekspressi", "Narniya", "Xobbit"],
    correctIndex: 1,
    explanationUz: "«Qutb ekspressi» (Polar Express) — Yangi yil mö’jizalariga işonç haqidagi film.",
    holidayTag: "new_year",
  },
  {
    id: "m_avengers",
    emojis: "🛡️ ⚡ 🔨 🧤",
    clueUz: "Yer yuzining eng kuçli qahramonlari birlaşib, çeksizlik toşlarini yiqqan dushmanga qarşi jang qiladi.",
    categoryUz: "Fantastika",
    options: ["Adolat ligasi", "Qasoskorlar", "X-Odamlar", "Transformerlar"],
    correctIndex: 1,
    explanationUz: "«Qasoskorlar» (Avengers) — Marvel olamining bosh françizasi!",
  },
  {
    id: "m_ironman",
    emojis: "🤖 ❤️ ⚡ 🏭",
    clueUz: "Daho ixtiroçi görda qolib, özi uçun temir zirhli kostyum yaratadi va superqahramonga aylanadi.",
    categoryUz: "Fantastika",
    options: ["Robokop", "Terminator", "Temir odam", "Qora pantera"],
    correctIndex: 2,
    explanationUz: "«Temir odam» (Iron Man) — Toni Stark hikoyasi.",
  },
  {
    id: "m_spiderman",
    emojis: "🕷️ 🕸️ 🏙️ 📸",
    clueUz: "Labaratoriyada çiqqan jonzot çaqişidan söng ösmir binolar orasida tör bilan uça boşlaydi.",
    categoryUz: "Fantastika",
    options: ["Betmen", "Örgimçak odam", "Çumoli odam", "Fleș"],
    correctIndex: 1,
    explanationUz: "«Örgimçak odam» (Spider-Man) — Piter Parker sarguzashtlari.",
  },
  {
    id: "m_aquaman",
    emojis: "🌊 🔱 👑 🦈",
    clueUz: "Dengiz tubidagi Atlantida şahzoda­si quruqlik va okean örta­sidagi uruşni töxtatadi.",
    categoryUz: "Fantastika",
    options: ["Akvamen", "Karib dengizi qaroqçilari", "Megalodon", "Avatar 2"],
    correctIndex: 0,
    explanationUz: "«Akvamen» — DC olamidagi okean qiroli!",
  },
  {
    id: "m_squid",
    emojis: "🦑 🟢 🔺 💸",
    clueUz: "Qarzga botgan odamlar katta pul yutib oliş uçun bolalik öyinlarining xavfli turiga qöşiladi.",
    categoryUz: "Serial",
    options: ["Qog‘oz uy", "Kalmar öyini", "Alisa chegara ortida", "Qora oyna"],
    correctIndex: 1,
    explanationUz: "«Kalmar öyini» (Squid Game) — dunyoga mashhur Koreya seriali.",
  },
  {
    id: "m_wednesday",
    emojis: "🖤 🖐️ 🎻 🏫",
    clueUz: "Qora libosli sirli qiz Nevermore akademiyasida qadimiy jinoyat sirlarini oçadi.",
    categoryUz: "Serial",
    options: ["Uenzdey", "Sabrina", "Riverdeyl", "G‘aroyib işlar"],
    correctIndex: 0,
    explanationUz: "«Uenzdey» (Wednesday) — Adamslar oilasining mashhur qizi.",
  },
  {
    id: "m_titanic",
    emojis: "🚢 🧊 💎 🎻",
    clueUz: "Ulkan kemaning ilk safarida ikki yoş tanishadi, ammo muztog‘ barchasini özgarti­radi.",
    categoryUz: "Drama",
    options: ["Perl Xarbor", "Titanik", "Piyodalar", "Buyuk Getsbi"],
    correctIndex: 1,
    explanationUz: "«Titanik» — Jek va Rouzning abadiy muhabbat qissasi.",
  },
  {
    id: "m_matrix",
    emojis: "🕶️ 💊 🟢 💻",
    clueUz: "Dasturçi haqiqiy dunyo virtual simulyatsiya ekanini bilib, qizil yoki kök dori tanlashi kerak.",
    categoryUz: "Fantastika",
    options: ["Matritsa", "Muqaddima", "Interstellar", "Yuguruvçi"],
    correctIndex: 0,
    explanationUz: "«Matritsa» (The Matrix) — Neo haqidagi klassik fantastika.",
  },
  {
    id: "m_hp",
    emojis: "⚡ 🧙‍♂️ 🦉 🚂",
    clueUz: "Peshonasida çakmoq izi bölgan bola sehrgarlar maktabiga boradigan poezdga 9¾ platformadan çiqadi.",
    categoryUz: "Sarguzasht",
    options: ["Uzuklar hukmdori", "Garri Potter", "Narniya", "Persi Jekson"],
    correctIndex: 1,
    explanationUz: "«Garri Potter» — Xogvarts va sehr dunyosi!",
  },
  {
    id: "m_avatar",
    emojis: "🔵 🌳 🦅 🪐",
    clueUz: "Askar begona sayyoradagi moviy xalq hayotini örganib, ularning tomoniga ötadi.",
    categoryUz: "Fantastika",
    options: ["Dyuna", "Avatar", "Yulduzlar jangi", "Galaktika qöriqçilari"],
    correctIndex: 1,
    explanationUz: "«Avatar» — Pandora sayyorasi haqidagi afsonaviy film.",
  },
  {
    id: "m_interstellar",
    emojis: "🚀 🕳️ ⏳ Corn",
    clueUz: "Yer xavf ostida qolganda olimlar qora tuynuk orqali yangi sayyora qidirişga uça­di.",
    categoryUz: "Fantastika",
    options: ["Marslik", "Interstellar", "Gravitatsiya", "Prometey"],
    correctIndex: 1,
    explanationUz: "«Interstellar» — vaqt, sevgi va qora tuynuk haqidagi şedevr.",
  },
  {
    id: "m_uz_shumbola",
    emojis: "👦 🥁 🍇 🌙",
    clueUz: "Özbek klassik filmi: topqir bola «yaxşi» deb aytiş odatini olgan boyning uyiga xizmatga kiradi.",
    categoryUz: "Özbek kino",
    options: ["Mahallada duv-duv gap", "Şum bola", "Suyunçi", "Abdullajon"],
    correctIndex: 1,
    explanationUz: "«Şum bola» — Ğafur Ğulom asari asosidagi ölmaydigan özbek filmi!",
  },
  {
    id: "m_uz_abdullajon",
    emojis: "🛸 🍉 🚜 👽",
    clueUz: "Özbek qişloğiga begona sayyoralik tuşadi va ulkan tarvuzlar ösa boşlaydi.",
    categoryUz: "Özbek kino",
    options: ["Abdullajon", "Bomba", "Osmondagi bolalar", "Kelinlar qözğoloni"],
    correctIndex: 0,
    explanationUz: "«Abdullajon» — öşa mashhur fantaziya komediyasi!",
  },
  {
    id: "m_shrek",
    emojis: "🟢 🐴 🏰 🧅",
    clueUz: "Botqoqda yashovçi bahaybat mavjudot gapiradigan eşak bilan malikani qutqarişga ketadi.",
    categoryUz: "Multfilm",
    options: ["Şrek", "Kung Fu Panda", "Madagaskar", "Etik kiygan muşuk"],
    correctIndex: 0,
    explanationUz: "«Şrek» — hazilga töla afsonaviy multfilm!",
  },
  {
    id: "m_panda",
    emojis: "🐼 🍜 🥋 🐉",
    clueUz: "Lapşa sotadigan qo‘pol, lekin mehribon ayiq kutilmaganda Ajdarho Jangçisi deb e’lon qilinadi.",
    categoryUz: "Multfilm",
    options: ["Kung Fu Panda", "Madagaskar", "Zveropolis", "Hayvonlar jangi"],
    correctIndex: 0,
    explanationUz: "«Kung Fu Panda» — Po va Besh Qahramon hikoyasi!",
  },
  {
    id: "m_batman",
    emojis: "🦇 🌃 🃏 🚗",
    clueUz: "Qorong‘u Gotem şahrini niqobli boy qahramon kulib turgan telba raqibdan qöriqlaydi.",
    categoryUz: "Fantastika",
    options: ["Supermen", "Betmen", "Jon Uik", "Venom"],
    correctIndex: 1,
    explanationUz: "«Betmen» (The Dark Knight) — Bryus Ueyn afsonasi.",
  },
  {
    id: "m_johnwick",
    emojis: "🐶 ✏️ 💼 🔫",
    clueUz: "Sobiq qotilning tinç hayotini buzib, uning sevimli itini va maşinasini tortib olishadi.",
    categoryUz: "Jangari",
    options: ["Jon Uik", "Jek Riçer", "Tenet", "Börn"],
    correctIndex: 0,
    explanationUz: "«Jon Uik» — Kianu Rivz ishtirokidagi mashhur jangari françiza.",
  },
  {
    id: "m_got",
    emojis: "🐉 ⚔️ ❄️ 👑",
    clueUz: "Yetti qirollik Temir taxt uçun kurashadi, şimoldan esa sovuq «Qiş yaqinlaşmoqda» degan xabar keladi.",
    categoryUz: "Serial",
    options: ["Vikinglar", "Taxtlar öyini", "Jodugar", "Uzuklar hukmdori"],
    correctIndex: 1,
    explanationUz: "«Taxtlar öyini» (Game of Thrones) — epik fantaziya seriali.",
  },
];

export function getQuizQuestionBank(): ReadonlyArray<QuizQuestionDef> {
  return QUIZ_BANK;
}

let quizSchemaReady = false;
export function ensureArenaQuizSchema(): void {
  if (quizSchemaReady) return;
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS arena_quiz_stats (
      user_id INTEGER PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT 'A’zo',
      score INTEGER NOT NULL DEFAULT 0,
      games_played INTEGER NOT NULL DEFAULT 0,
      correct_total INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );
  `);
  quizSchemaReady = true;
}

export function getQuizQuestionsForRound(
  round = 0,
  dateMs: number = Date.now()
): {
  holidayLabel: string | null;
  holidayNameUz: string | null;
  questions: QuizQuestionPublic[];
} {
  const atm = resolveDailyAtmosphere(dateMs);
  const activeHolidayId = atm.holiday?.id;
  const prioritized = [...QUIZ_BANK].sort((a, b) => {
    const aMatch = activeHolidayId && a.holidayTag === activeHolidayId ? 1 : 0;
    const bMatch = activeHolidayId && b.holidayTag === activeHolidayId ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return 0;
  });

  // Deterministic rotation by dayOfYear + round
  const seed = (atm.dayOfYear * 7 + Math.max(0, Math.floor(round)) * 5) % prioritized.length;
  const picked: QuizQuestionDef[] = [];

  // Put up to 2 holiday questions first when active
  const holidayPool = activeHolidayId
    ? prioritized.filter((q) => q.holidayTag === activeHolidayId)
    : [];
  for (let i = 0; i < Math.min(2, holidayPool.length); i += 1) {
    picked.push(holidayPool[(i + round) % holidayPool.length]);
  }
  // Fill remaining up to 5 with varied non-duplicate questions
  const used = new Set(picked.map((q) => q.id));
  const generalPool = prioritized.filter((q) => !used.has(q.id));
  for (let i = 0; picked.length < 5 && i < generalPool.length; i += 1) {
    picked.push(generalPool[(seed + i * 3) % generalPool.length]);
  }

  const holidayLabel = atm.holiday ? `${atm.holiday.emoji} ${atm.holiday.nameUz} viktorinasi` : null;
  return {
    holidayLabel,
    holidayNameUz: holidayLabel,
    questions: picked.map((q) => ({
      id: q.id,
      emojis: q.emojis.replace("Corn", "🌽"),
      clueUz: q.clueUz,
      categoryUz: q.categoryUz,
      options: q.options,
      holidayTag: q.holidayTag,
    })),
  };
}

export function gradeQuizSubmission(params: {
  userId: number;
  displayName: string;
  answers: Array<{ questionId: string; selectedIndex: number }>;
}): {
  correctCount: number;
  totalQuestions: number;
  earnedPoints: number;
  streak: number;
  results: Array<{
    questionId: string;
    correct: boolean;
    correctIndex: number;
    explanationUz: string;
  }>;
  totalScore: number;
} {
  ensureArenaQuizSchema();
  const qMap = new Map(QUIZ_BANK.map((q) => [q.id, q]));
  let correctCount = 0;
  let currentStreak = 0;
  let bestStreak = 0;

  const results = params.answers
    .map((ans) => {
      const def = qMap.get(String(ans.questionId));
      if (!def) return null;
      const isOk = Number(ans.selectedIndex) === def.correctIndex;
      if (isOk) {
        correctCount += 1;
        currentStreak += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
      } else {
        currentStreak = 0;
      }
      return {
        questionId: def.id,
        correct: isOk,
        correctIndex: def.correctIndex,
        explanationUz: def.explanationUz,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const earnedPoints = correctCount * 10 + (correctCount === results.length && results.length >= 5 ? 15 : 0);
  const now = Date.now();
  const db = getDb();
  const existing = db
    .prepare("SELECT score, games_played, correct_total, best_streak FROM arena_quiz_stats WHERE user_id = ?")
    .get(params.userId) as
    | { score: number; games_played: number; correct_total: number; best_streak: number }
    | undefined;

  let totalScore = earnedPoints;
  if (params.userId > 0) {
    if (existing) {
      totalScore = existing.score + earnedPoints;
      db.prepare(
        `UPDATE arena_quiz_stats
         SET display_name = ?, score = ?, games_played = games_played + 1,
             correct_total = correct_total + ?, best_streak = ?, updated_at = ?
         WHERE user_id = ?`
      ).run(
        params.displayName.slice(0, 60) || "A’zo",
        totalScore,
        correctCount,
        Math.max(existing.best_streak, bestStreak),
        now,
        params.userId
      );
    } else {
      db.prepare(
        `INSERT INTO arena_quiz_stats (user_id, display_name, score, games_played, correct_total, best_streak, updated_at)
         VALUES (?, ?, ?, 1, ?, ?, ?)`
      ).run(
        params.userId,
        params.displayName.slice(0, 60) || "A’zo",
        totalScore,
        correctCount,
        bestStreak,
        now
      );
    }
  }

  return {
    correctCount,
    totalQuestions: results.length,
    earnedPoints,
    streak: bestStreak,
    results,
    totalScore,
  };
}

export function listQuizLeaderboard(limit = 20): QuizLeaderRow[] {
  ensureArenaQuizSchema();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT user_id, display_name, score, games_played, correct_total, best_streak
       FROM arena_quiz_stats
       ORDER BY score DESC, correct_total DESC, updated_at ASC
       LIMIT ?`
    )
    .all(Math.max(1, Math.min(50, limit))) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    userId: Number(r.user_id),
    displayName: String(r.display_name || "A’zo"),
    score: Number(r.score || 0),
    gamesPlayed: Number(r.games_played || 0),
    correctTotal: Number(r.correct_total || 0),
    bestStreak: Number(r.best_streak || 0),
  }));
}

export interface DiscussionMovieSummary {
  code: string;
  title: string;
  year: number;
  categoryId: string;
  genre: string;
  quality: string;
  roomId: string;
}

export function listArenaDiscussionMovies(limit = 30): DiscussionMovieSummary[] {
  const all = getMovies(false).filter((m) => !/^q\d+/i.test(m.code));
  return all.slice(0, limit).map((m) => ({
    code: m.code,
    title: m.title,
    year: m.year,
    categoryId: m.categoryId,
    genre: m.genre || "",
    quality: m.quality || "",
    roomId: `movie:${m.code.toLowerCase()}`,
  }));
}

export function resolveMovieForDiscussionRoom(roomId: string): { code: string; title: string; year: number; genre: string } | null {
  const match = roomId.match(/^movie:([A-Za-z0-9_-]{1,24})$/);
  if (!match) return null;
  const code = match[1];
  const mv = getMovieByCode(code) || getMovies(false).find((m) => m.code.toLowerCase() === code.toLowerCase());
  if (mv) {
    return { code: mv.code, title: mv.title, year: mv.year, genre: mv.genre || "" };
  }
  return { code, title: `#${code} film muhokamasi`, year: 2026, genre: "Kino" };
}

export function buildDiscussionStarterMessage(movieTitle: string, movieYear: number): string {
  const starters = [
    `🎬 «${movieTitle}» (${movieYear}) muhokamasiga xuş kelibsiz! Eng kuchli yoki kutilmagan sahna qaysi böldi?`,
    `🍿 «${movieTitle}» (${movieYear}) haqida fikringizni bo‘lişing! 10 balldan neça ball berasiz va nega?`,
    `✨ «${movieTitle}» (${movieYear}) xonasidamiz! Sizga qaysi qahramon köproq yoqdi — va qaysi biri asabingizga tegdi?`,
  ];
  return starters[Math.abs(movieTitle.length + movieYear) % starters.length];
}

const roomLastBotReplyAt = new Map<string, number>();

export async function generateDiscussionBotReply(params: {
  roomId: string;
  userText: string;
  userName: string;
  recentTexts?: string[];
  force?: boolean;
}): Promise<string | null> {
  const now = Date.now();
  const isMovieRoom = params.roomId.startsWith("movie:");
  const mentionsBot = /(?:@?bot|cinerova|\bsavol\b|nima deysan|fikring)/iu.test(params.userText);

  if (!isMovieRoom && !mentionsBot && !params.force) {
    return null;
  }

  const lastAt = roomLastBotReplyAt.get(params.roomId) || 0;
  if (!params.force && now - lastAt < 10_000) {
    return null;
  }
  roomLastBotReplyAt.set(params.roomId, now);

  const movieInfo = isMovieRoom ? resolveMovieForDiscussionRoom(params.roomId) : null;
  const movieTitle = movieInfo?.title || "bu film";

  // Try live Gemini reply if configured
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const contextSnippet = (params.recentTexts || []).slice(-4).join("\n");
      const prompt = [
        "Sen CINEROVA Telegram kino klubi başlovçisisisan (qisqa, samimiy, qiziqarli).",
        "Faqat Yangi özbek alifbosida (Ö ö, Ğ ğ, Ş ş, Ç ç, ’) yoz.",
        movieInfo ? `Muhokama qilinayotgan film: «${movieTitle}» (${movieInfo.year}).` : "Umumiy kino çati.",
        contextSnippet ? `Oldingi gaplar:\n${contextSnippet}` : "",
        `${params.userName} yozdi: "${params.userText}"`,
        "Vazifa: 1 qisqa iliq reaksiya + muhokamani qizdiradigan 1 ta qiziqarli qöşimça savol ber. Jami maksimal 2 jumla, markdownsiz, spoylersiz.",
      ]
        .filter(Boolean)
        .join("\n");

      const resp = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      const text = (resp.text || "").replace(/[*_`#]+/g, "").trim();
      if (text && text.length >= 12 && text.length <= 360) {
        return text;
      }
    } catch {
      // Gracefully fall back to curated contextual follow-up questions
    }
  }

  // Smart curated New-Edition Uzbek follow-up question fallback
  const t = params.userText.toLowerCase();
  if (/zor|zo'r|zo‘r|ajoyib|yoqdi|dahshat|10\/10|supper|super/iu.test(t)) {
    return `${params.userName}, qöyib yuradigan bitta savol: «${movieTitle}»da rejissyor bitta sahnani özgarti­rişi kerak bölsa, qaysi joyini özgarti­rardingiz?`;
  }
  if (/yomon|zerikarli|yoqmadi|bolmaydi|bömadi|zaif/iu.test(t)) {
    return `Qiziq fikr, ${params.userName}! «${movieTitle}»da aynan nima yetişmadi — syujetmi, aktyorlikmi yoki yakuni?`;
  }
  if (/oxir|yakun|final|tugaş|tugash/iu.test(t)) {
    return `Yakuni köpçilikni öylantirib qöydi! Sizningça, «${movieTitle}»ning bunday tugagani adolatli böldimi yoki boşqaçaroq yakun kutganmidingiz?`;
  }
  if (/qism|davomi|2|3|fasl|serial/iu.test(t)) {
    return `Davomini hamma kutyapti! Agar «${movieTitle}»ning keyingi qismi çiqsa, qaysi qahramon qaytib kelişini eng köp istaysiz?`;
  }
  const generalFollowUps = [
    `Qiziq fikr, ${params.userName}! Bu filmni birinçi marta kimga — döstingizgami yoki oilangizgami tavsiya qilgan bölardingiz?`,
    `«${movieTitle}»ni bir og‘iz söz bilan ta’riflasangiz, qaysi sözni tanlardingiz?`,
    `Sizningça, «${movieTitle}»dagi eng kuchli qaror qaysi qahramonga tegişli böldi?`,
    `Boshqa a’zolar nima deydi: bu film öşa janrdagi eng yaxşi 5 talikka kira oladimi?`,
  ];
  return generalFollowUps[Math.floor(now / 1000) % generalFollowUps.length];
}
