import { Chess, type Move } from "chess.js";
import { GoogleGenAI } from "@google/genai";
import {
  applyCheckersMove,
  getLegalCheckersMoves,
  isCheckersKing,
  type CheckersMove,
  type CheckersState,
} from "./checkers.ts";

const AI_MODEL = "gemini-helium";

let sharedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) return null;
  if (!sharedGeminiClient) {
    sharedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return sharedGeminiClient;
}

// Piece-Square Tables (from White's perspective: index 0 = a8, index 63 = h1)
const PIECE_VALUE: Record<string, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

const PST_PAWN = [
  0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5,  5, 10, 27, 27, 10,  5,  5,
  0,  0,  0, 24, 24,  0,  0,  0,
  5, -5,-10,  0,  0,-10, -5,  5,
  5, 10, 10,-22,-22, 10, 10,  5,
  0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_KNIGHT = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 12, 16, 16, 12,  0,-30,
  -30,  5, 16, 22, 22, 16,  5,-30,
  -30,  0, 16, 22, 22, 16,  0,-30,
  -30,  5, 12, 16, 16, 12,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const PST_BISHOP = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  6, 10, 10,  6,  0,-10,
  -10,  5,  6, 12, 12,  6,  5,-10,
  -10,  0, 10, 12, 12, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  6,  0,  0,  0,  0,  6,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
];

const PST_ROOK = [
  0,  0,  0,  0,  0,  0,  0,  0,
  5, 12, 12, 12, 12, 12, 12,  5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  0,  0,  0,  6,  6,  0,  0,  0,
];

const PST_QUEEN = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
   -5,  0,  5,  5,  5,  5,  0, -5,
    0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20,
];

const PST_KING_MID = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 32, 12,  0,  0, 12, 32, 20,
];

const PST_KING_END = [
  -50,-40,-30,-20,-20,-30,-40,-50,
  -30,-20,-10,  0,  0,-10,-20,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-30,  0,  0,  0,  0,-30,-30,
  -50,-30,-30,-30,-30,-30,-30,-50,
];

function evaluateChessBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === "w" ? -100000 : 100000;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }

  const board = chess.board();
  let whiteMaterial = 0;
  let blackMaterial = 0;
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type !== "k") {
        if (p.color === "w") whiteMaterial += PIECE_VALUE[p.type] || 0;
        else blackMaterial += PIECE_VALUE[p.type] || 0;
      }
    }
  }
  const isEndgame = whiteMaterial + blackMaterial <= 2600;

  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const base = PIECE_VALUE[p.type] || 0;
      const idx = p.color === "w" ? r * 8 + c : (7 - r) * 8 + c;
      let pos = 0;
      switch (p.type) {
        case "p": pos = PST_PAWN[idx]; break;
        case "n": pos = PST_KNIGHT[idx]; break;
        case "b":
          pos = PST_BISHOP[idx];
          if (p.color === "w") whiteBishops++;
          else blackBishops++;
          break;
        case "r": pos = PST_ROOK[idx]; break;
        case "q": pos = PST_QUEEN[idx]; break;
        case "k": pos = isEndgame ? PST_KING_END[idx] : PST_KING_MID[idx]; break;
      }
      score += p.color === "w" ? base + pos : -(base + pos);
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) score += 35;
  if (blackBishops >= 2) score -= 35;

  // Light bonus for checking opponent
  if (chess.isCheck()) {
    score += chess.turn() === "w" ? -20 : 20;
  }

  return score;
}

function orderChessMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    const scoreMove = (m: Move) => {
      let s = 0;
      if (m.captured) {
        s += 10 * (PIECE_VALUE[m.captured] || 0) - (PIECE_VALUE[m.piece] || 0);
      }
      if (m.promotion) s += 800;
      if (m.san.includes("#")) s += 10000;
      else if (m.san.includes("+")) s += 120;
      if (["d4", "d5", "e4", "e5"].includes(m.to)) s += 25;
      return s;
    };
    return scoreMove(b) - scoreMove(a);
  });
}

function quiescenceChess(
  chess: Chess,
  alpha: number,
  beta: number,
  colorSign: number,
  depthLeft: number
): number {
  const standPat = colorSign * evaluateChessBoard(chess);
  if (depthLeft <= 0) return standPat;
  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;

  const caps = orderChessMoves(
    chess.moves({ verbose: true }).filter((m) => Boolean(m.captured || m.promotion))
  );
  for (const m of caps) {
    chess.move(m);
    const val = -quiescenceChess(chess, -beta, -alpha, -colorSign, depthLeft - 1);
    chess.undo();
    if (val >= beta) return beta;
    if (val > alpha) alpha = val;
  }
  return alpha;
}

function negamaxChess(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  colorSign: number,
  deadlineMs: number
): number {
  if (chess.isCheckmate()) return -100000 - depth;
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0;
  }
  if (depth <= 0 || Date.now() >= deadlineMs) {
    return quiescenceChess(chess, alpha, beta, colorSign, 2);
  }
  const moves = orderChessMoves(chess.moves({ verbose: true }));
  let best = -Infinity;
  for (const m of moves) {
    chess.move(m);
    const val = -negamaxChess(chess, depth - 1, -beta, -alpha, -colorSign, deadlineMs);
    chess.undo();
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  return best;
}

export function getTopChessMoves(
  fen: string,
  topN = 4,
  depth = 2,
  budgetMs = 950
): Array<{ move: Move; scoreCp: number }> {
  const chess = new Chess(fen);
  const moves = orderChessMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return [];
  const colorSign = chess.turn() === "w" ? 1 : -1;
  const deadline = Date.now() + budgetMs;

  const results: Array<{ move: Move; scoreCp: number }> = [];
  for (const m of moves) {
    chess.move(m);
    let scoreCp: number;
    if (chess.isCheckmate()) {
      scoreCp = 100000;
    } else {
      scoreCp = -negamaxChess(chess, depth, -150000, 150000, -colorSign, deadline);
    }
    chess.undo();
    results.push({ move: m, scoreCp });
    if (scoreCp >= 99000) break; // Instant mate-in-1!
  }
  results.sort((a, b) => b.scoreCp - a.scoreCp);
  return results.slice(0, Math.max(1, topN));
}

export function evaluateChessPositionForTurn(fen: string): number {
  const chess = new Chess(fen);
  const colorSign = chess.turn() === "w" ? 1 : -1;
  return colorSign * evaluateChessBoard(chess);
}

// ===== Strong Russian/Classic Checkers Engine =====

export function evaluateCheckersState(state: CheckersState): number {
  if (state.status === "white_won") return 100000;
  if (state.status === "black_won") return -100000;
  if (state.status === "draw") return 0;

  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const isW = p === "w" || p === "W";
      const king = isCheckersKing(p);
      let val = king ? 340 : 100;
      if (!king) {
        // Advancement bonus
        val += isW ? (7 - r) * 8 : r * 8;
        // Back row defender bonus
        if (isW && r === 7) val += 14;
        if (!isW && r === 0) val += 14;
      } else {
        // Central control for flying king
        const dist = Math.abs(c - 3.5) + Math.abs(r - 3.5);
        val += Math.round((7 - dist) * 6);
      }
      // Center file bonus
      if (c >= 2 && c <= 5 && r >= 2 && r <= 5) val += 10;
      // Edge safety for regular men
      if (!king && (c === 0 || c === 7)) val += 6;
      score += isW ? val : -val;
    }
  }
  return score;
}

function negamaxCheckers(
  state: CheckersState,
  depth: number,
  alpha: number,
  beta: number,
  deadlineMs: number
): number {
  const colorSign = state.turn === "w" ? 1 : -1;
  if (state.status !== "playing") {
    return colorSign * evaluateCheckersState(state);
  }
  if (depth <= 0 || Date.now() >= deadlineMs) {
    return colorSign * evaluateCheckersState(state);
  }

  const legal = getLegalCheckersMoves(state);
  if (legal.length === 0) {
    return -100000 - depth;
  }

  // Order captures & promotions first
  legal.sort((a, b) => {
    const sa = (a.captured ? 10 : 0) + (a.promoted ? 8 : 0);
    const sb = (b.captured ? 10 : 0) + (b.promoted ? 8 : 0);
    return sb - sa;
  });

  let best = -Infinity;
  for (const m of legal) {
    const res = applyCheckersMove(state, m.from, m.to);
    if (!res.ok) continue;
    const sameTurn = res.state.turn === state.turn;
    const nextDepth = res.move.captured && depth === 1 ? 1 : sameTurn ? depth : depth - 1;
    const val = sameTurn
      ? negamaxCheckers(res.state, nextDepth, alpha, beta, deadlineMs)
      : -negamaxCheckers(res.state, nextDepth, -beta, -alpha, deadlineMs);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? colorSign * evaluateCheckersState(state) : best;
}

export function getTopCheckersMoves(
  state: CheckersState,
  topN = 4,
  depth = 5,
  budgetMs = 950
): Array<{ move: CheckersMove; score: number }> {
  const legal = getLegalCheckersMoves(state);
  if (legal.length === 0) return [];
  const deadline = Date.now() + budgetMs;

  const out: Array<{ move: CheckersMove; score: number }> = [];
  for (const m of legal) {
    const res = applyCheckersMove(state, m.from, m.to);
    if (!res.ok) continue;
    const sameTurn = res.state.turn === state.turn;
    const score = sameTurn
      ? negamaxCheckers(res.state, depth, -150000, 150000, deadline)
      : -negamaxCheckers(res.state, depth - 1, -150000, 150000, deadline);
    out.push({ move: m, score });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, Math.max(1, topN));
}

async function askGeminiPickIndex(params: {
  gameType: "chess" | "checkers";
  boardSummary: string;
  candidates: Array<{ notation: string; score: number }>;
  wantComment: boolean;
}): Promise<{ index: number; comment?: string } | null> {
  const ai = getGeminiClient();
  if (!ai || params.candidates.length === 0) return null;

  // Keep only near-optimal candidates so AI never blunders on purpose
  const bestScore = params.candidates[0].score;
  const strongOnly = params.candidates.filter((c, idx) => idx === 0 || bestScore - c.score <= 65);
  if (strongOnly.length <= 1 && !params.wantComment) {
    return { index: 0 };
  }

  const listText = strongOnly
    .map((c, idx) => `${idx}: ${c.notation} (baholash: ${c.score})`)
    .join("\n");

  const prompt = [
    params.gameType === "chess"
      ? "Sen kuchli grossmeyster shaxmat AI san."
      : "Sen kuchli klassik shashka AI san.",
    `Holat: ${params.boardSummary}`,
    "Eng kuchli nomzod yurishlar:",
    listText,
    params.wantComment
      ? "Eng strategik va qiyin yurish indexini tanla hamda raqibga 1 qisqa (maks 10 so'z) o'zbekcha javob yoz."
      : "Eng strategik va qiyin yurish indexini tanla.",
  ].join("\n");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2400);
    const interaction = await Promise.race([
      ai.interactions.create({
        model: AI_MODEL,
        input: prompt,
        system_instruction:
          "Faqat JSON qaytar. O'zbekcha yoz (qisqa, aqlli, do'stona raqobat ruhida).",
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              index: { type: "integer", description: "Nomzod yurish indeksi" },
              comment: { type: "string", description: "Ixtiyoriy qisqa izoh" },
            },
            required: ["index"],
          },
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("ai_timeout")), 2500)
      ),
    ]);
    clearTimeout(timer);
    controller.abort();
    const raw = interaction.output_text?.trim();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { index?: unknown; comment?: unknown };
    const idx = Number(parsed.index);
    const safeIdx =
      Number.isInteger(idx) && idx >= 0 && idx < strongOnly.length ? idx : 0;
    const comment =
      typeof parsed.comment === "string" && parsed.comment.trim()
        ? parsed.comment.trim().slice(0, 140)
        : undefined;
    return { index: safeIdx, comment };
  } catch {
    return null;
  }
}

export async function pickAiChessMove(fen: string, movesCount: number): Promise<{
  from: string;
  to: string;
  promotion: string;
  san: string;
  comment?: string;
} | null> {
  // Depth 2 + quiescence 2 (depth 3 in endgames / fewer moves) -> strong tactical club player
  const top = getTopChessMoves(fen, 4, movesCount >= 18 ? 2 : 2, 1100);
  if (top.length === 0) return null;
  if (top[0].scoreCp >= 99000) {
    const m = top[0].move;
    return {
      from: m.from,
      to: m.to,
      promotion: m.promotion || "q",
      san: m.san,
      comment: "Mot yaqinlaşıb qoldi!",
    };
  }
  const wantComment = movesCount > 0 && movesCount % 6 === 0;
  const pick = await askGeminiPickIndex({
    gameType: "chess",
    boardSummary: `FEN: ${fen}, yurishlar soni: ${movesCount}`,
    candidates: top.map((t) => ({ notation: t.move.san, score: t.scoreCp })),
    wantComment,
  });
  const chosen = top[pick?.index ?? 0]?.move ?? top[0].move;
  return {
    from: chosen.from,
    to: chosen.to,
    promotion: chosen.promotion || "q",
    san: chosen.san,
    comment: pick?.comment,
  };
}

export async function pickAiCheckersMove(
  state: CheckersState,
  movesCount: number
): Promise<{
  move: CheckersMove;
  comment?: string;
} | null> {
  const top = getTopCheckersMoves(state, 4, 5, 1000);
  if (top.length === 0) return null;
  const files = "abcdefgh";
  const fmt = (m: CheckersMove) =>
    `${files[m.from.c]}${8 - m.from.r}${m.captured ? "×" : "-"}${files[m.to.c]}${8 - m.to.r}`;
  const wantComment = movesCount > 0 && movesCount % 8 === 0;
  const pick = await askGeminiPickIndex({
    gameType: "checkers",
    boardSummary: `Navbat: ${state.turn === "w" ? "Oq" : "Qora"}, olinganlar: Oq ${state.capturedByWhite} / Qora ${state.capturedByBlack}`,
    candidates: top.map((t) => ({ notation: fmt(t.move), score: t.score })),
    wantComment,
  });
  const chosen = top[pick?.index ?? 0]?.move ?? top[0].move;
  return { move: chosen, comment: pick?.comment };
}

export async function generateAiGameChatReply(params: {
  gameType: "chess" | "checkers";
  userMessage: string;
  movesCount: number;
  statusText: string;
}): Promise<string | null> {
  const ai = getGeminiClient();
  if (!ai) {
    return "Yaxşi yuriş qiling — men diqqat bilan kuzatyapman!";
  }
  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: AI_MODEL,
        input: [
          `O‘yin: ${params.gameType === "chess" ? "Şaxmat" : "Şaşka"} (${params.movesCount} yuriş).`,
          `Holat: ${params.statusText}`,
          `Raqib xabari: ${params.userMessage.slice(0, 200)}`,
          "Qisqa, aqlli va samimiy 1 jumlali javob ber.",
        ].join("\n"),
        system_instruction:
          "Sen CINEROVA Arena dagi kuchli AI raqibsan. Faqat o'zbek tilida (yangi imloda, 1 qisqa jumla) javob ber.",
        generation_config: { thinking_level: "low" },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("chat_timeout")), 3000)
      ),
    ]);
    return interaction.output_text?.trim().slice(0, 220) || null;
  } catch {
    return "Qiziqarli partiya! Diqqatni jamlab davom eting.";
  }
}
