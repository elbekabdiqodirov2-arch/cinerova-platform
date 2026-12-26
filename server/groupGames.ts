import crypto from "node:crypto";
import { getQuizQuestionBank, type QuizQuestionDef } from "./arenaFeatures.ts";

// ===== 1. IN-GROUP LIVE MOVIE QUIZ (🧠 Kino Viktorinasi) =====
export interface GroupQuizSession {
  id: string;
  chatId: string;
  questionIndex: number;
  question: QuizQuestionDef;
  order: number[];
  answeredUserIds: Set<number>;
  correctUserIds: Set<number>;
  scores: Map<number, { name: string; score: number }>;
  createdAt: number;
  updatedAt: number;
}

const activeGroupQuizzes = new Map<string, GroupQuizSession>();

function pruneOldGames(): void {
  const cutoff = Date.now() - 6 * 3600_000;
  for (const [k, v] of activeGroupQuizzes.entries()) {
    if (v.updatedAt < cutoff) activeGroupQuizzes.delete(k);
  }
  for (const [k, v] of activeXoGames.entries()) {
    if (v.updatedAt < cutoff) activeXoGames.delete(k);
  }
}

function shuffledIndices(len: number): number[] {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function startGroupQuizSession(chatId: number | string): GroupQuizSession {
  pruneOldGames();
  const bank = getQuizQuestionBank();
  const order = shuffledIndices(bank.length);
  const id = crypto.randomBytes(3).toString("hex");
  const session: GroupQuizSession = {
    id,
    chatId: String(chatId),
    questionIndex: 0,
    question: bank[order[0]],
    order,
    answeredUserIds: new Set(),
    correctUserIds: new Set(),
    scores: new Map(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  activeGroupQuizzes.set(id, session);
  return session;
}

export function getGroupQuizSession(gameId: string): GroupQuizSession | null {
  return activeGroupQuizzes.get(gameId) ?? null;
}

export function answerGroupQuiz(
  gameId: string,
  userId: number,
  displayName: string,
  optionIdx: number
): {
  status: "correct" | "wrong" | "already" | "missing";
  session?: GroupQuizSession;
  correctOption?: string;
} {
  const session = activeGroupQuizzes.get(gameId);
  if (!session) return { status: "missing" };
  if (session.answeredUserIds.has(userId)) {
    return { status: "already", session };
  }
  session.answeredUserIds.add(userId);
  session.updatedAt = Date.now();
  const safeName = (displayName || "A’zo").trim().slice(0, 24);
  if (!session.scores.has(userId)) {
    session.scores.set(userId, { name: safeName, score: 0 });
  }
  const correctOption = session.question.options[session.question.correctIndex];
  if (optionIdx === session.question.correctIndex) {
    session.correctUserIds.add(userId);
    const cur = session.scores.get(userId)!;
    cur.score += 10;
    cur.name = safeName;
    return { status: "correct", session, correctOption };
  }
  return { status: "wrong", session, correctOption };
}

export function advanceGroupQuiz(gameId: string): GroupQuizSession | null {
  const session = activeGroupQuizzes.get(gameId);
  if (!session) return null;
  const bank = getQuizQuestionBank();
  session.questionIndex = (session.questionIndex + 1) % session.order.length;
  if (session.questionIndex === 0) {
    session.order = shuffledIndices(bank.length);
  }
  session.question = bank[session.order[session.questionIndex]];
  session.answeredUserIds.clear();
  session.correctUserIds.clear();
  session.updatedAt = Date.now();
  return session;
}

export function renderGroupQuizMessage(
  session: GroupQuizSession,
  escapeFn: (s: string) => string
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
} {
  const q = session.question;
  const topScores = Array.from(session.scores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const lines = [
    `🧠 <b>Guruh Kino Viktorinasi</b> (#${session.questionIndex + 1})`,
    `<i>Kategoriya: ${escapeFn(q.categoryUz)}</i>`,
    "",
    `${q.emojis}`,
    `<b>${escapeFn(q.clueUz)}</b>`,
    "",
    session.answeredUserIds.size > 0
      ? `✅ Töğri topganlar: <b>${session.correctUserIds.size}</b> / ${session.answeredUserIds.size}`
      : "<i>Variantlardan birini tanlang — har töğri javob +10 ball!</i>",
  ];
  if (topScores.length > 0) {
    lines.push("", "<b>🏆 Joriy hisob:</b>");
    topScores.forEach((s, i) => {
      const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
      lines.push(`${medal} ${escapeFn(s.name)} — <b>${s.score} ball</b>`);
    });
  }

  const opts = q.options;
  const inline_keyboard: Array<Array<Record<string, string>>> = [
    [
      { text: opts[0], callback_data: `gq:a:${session.id}:0` },
      { text: opts[1], callback_data: `gq:a:${session.id}:1` },
    ],
    [
      { text: opts[2], callback_data: `gq:a:${session.id}:2` },
      { text: opts[3], callback_data: `gq:a:${session.id}:3` },
    ],
    [
      { text: "➡️ Keyingi savol", callback_data: `gq:n:${session.id}` },
      { text: "📚 30 ta öyin", callback_data: "gc:f:all:0" },
    ],
  ];

  return { text: lines.join("\n"), inline_keyboard };
}

// ===== 2. IN-GROUP 2-PLAYER TIC-TAC-TOE (❌⭕️ X va O) =====
export interface GroupXoGame {
  id: string;
  chatId: string;
  board: Array<"" | "X" | "O">;
  playerX?: { id: number; name: string };
  playerO?: { id: number; name: string };
  turn: "X" | "O";
  winner: "" | "X" | "O" | "DRAW";
  updatedAt: number;
}

const activeXoGames = new Map<string, GroupXoGame>();
const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkXoWinner(board: Array<"" | "X" | "O">): "" | "X" | "O" | "DRAW" {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[b] === board[c]) {
      return board[a];
    }
  }
  if (board.every((cell) => cell !== "")) return "DRAW";
  return "";
}

export function startGroupXoGame(
  chatId: number | string,
  creator?: { id: number; name: string }
): GroupXoGame {
  pruneOldGames();
  const id = crypto.randomBytes(3).toString("hex");
  const game: GroupXoGame = {
    id,
    chatId: String(chatId),
    board: ["", "", "", "", "", "", "", "", ""],
    playerX: creator ? { id: creator.id, name: creator.name.slice(0, 22) } : undefined,
    turn: "X",
    winner: "",
    updatedAt: Date.now(),
  };
  activeXoGames.set(id, game);
  return game;
}

export function playGroupXoMove(
  gameId: string,
  userId: number,
  displayName: string,
  cellIdx: number
): {
  status: "ok" | "not_your_turn" | "occupied" | "finished" | "missing" | "spectator";
  game?: GroupXoGame;
} {
  const game = activeXoGames.get(gameId);
  if (!game) return { status: "missing" };
  if (game.winner) return { status: "finished", game };
  if (cellIdx < 0 || cellIdx > 8) return { status: "occupied", game };
  if (game.board[cellIdx] !== "") return { status: "occupied", game };

  const safeName = (displayName || "Öyinçi").trim().slice(0, 22);
  if (!game.playerX) {
    game.playerX = { id: userId, name: safeName };
  } else if (!game.playerO && game.playerX.id !== userId) {
    game.playerO = { id: userId, name: safeName };
  }

  const isX = game.playerX?.id === userId;
  const isO = game.playerO?.id === userId;
  if (!isX && !isO) return { status: "spectator", game };
  if (game.turn === "X" && !isX) return { status: "not_your_turn", game };
  if (game.turn === "O" && !isO) return { status: "not_your_turn", game };

  game.board[cellIdx] = game.turn;
  game.winner = checkXoWinner(game.board);
  if (!game.winner) {
    game.turn = game.turn === "X" ? "O" : "X";
  }
  game.updatedAt = Date.now();
  return { status: "ok", game };
}

export function renderGroupXoMessage(
  game: GroupXoGame,
  escapeFn: (s: string) => string
): {
  text: string;
  inline_keyboard: Array<Array<Record<string, string>>>;
} {
  const pX = game.playerX ? `<b>${escapeFn(game.playerX.name)}</b>` : "<i>kutilmoqda…</i>";
  const pO = game.playerO ? `<b>${escapeFn(game.playerO.name)}</b>` : "<i>katakka bosing</i>";
  let statusLine = "";
  if (game.winner === "X") {
    statusLine = `🏆 Ğolib: ❌ ${pX}!`;
  } else if (game.winner === "O") {
    statusLine = `🏆 Ğolib: ⭕️ ${pO}!`;
  } else if (game.winner === "DRAW") {
    statusLine = "🤝 Durang!";
  } else {
    statusLine =
      game.turn === "X"
        ? `▶️ Navbat: ❌ ${pX}`
        : `▶️ Navbat: ⭕️ ${pO}`;
  }

  const text = [
    "❌⭕️ <b>Guruhda X va O öyini</b>",
    `❌ ${pX}  vs  ⭕️ ${pO}`,
    "",
    statusLine,
  ].join("\n");

  const cellSymbol = (c: "" | "X" | "O") => (c === "X" ? "❌" : c === "O" ? "⭕️" : "▫️");
  const inline_keyboard: Array<Array<Record<string, string>>> = [
    [0, 1, 2].map((i) => ({ text: cellSymbol(game.board[i]), callback_data: `gx:m:${game.id}:${i}` })),
    [3, 4, 5].map((i) => ({ text: cellSymbol(game.board[i]), callback_data: `gx:m:${game.id}:${i}` })),
    [6, 7, 8].map((i) => ({ text: cellSymbol(game.board[i]), callback_data: `gx:m:${game.id}:${i}` })),
    [
      { text: "🔄 Yana öynaş", callback_data: "gx:new" },
      { text: "📚 30 ta öyin", callback_data: "gc:f:all:0" },
    ],
  ];

  return { text, inline_keyboard };
}

export {
  GROUP_GAME_CATALOG,
  getGroupGameMeta,
  handleCatalogGameAction,
  listGroupGamesByFilter,
  renderGameCatalogMenu,
  renderGameDetailCard,
  startCatalogGameSession,
  type GroupGameFilter,
  type GroupGameMeta,
  type GroupGameMode,
  type RenderedGameCard,
} from "./groupGamesCatalog.ts";
