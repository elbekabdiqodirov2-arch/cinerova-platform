import { useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Crown } from "lucide-react";

const CHESS_GLYPHS: Record<string, string> = {
  wK: "♔",
  wQ: "♕",
  wR: "♖",
  wB: "♗",
  wN: "♘",
  wP: "♙",
  bK: "♚",
  bQ: "♛",
  bR: "♜",
  bB: "♝",
  bN: "♞",
  bP: "♟",
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

interface ChessBoardProps {
  fen: string;
  myColor: "w" | "b" | null;
  flipped: boolean;
  canMove: boolean;
  lastMove?: { from: string; to: string } | null;
  inCheck?: boolean;
  onMove: (from: string, to: string, promotion?: string) => void;
}

export function ArenaChessBoard({
  fen,
  myColor,
  flipped,
  canMove,
  lastMove,
  inCheck,
  onMove,
}: ChessBoardProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selected || !canMove) return new Set<string>();
    const moves = chess.moves({ square: selected, verbose: true });
    return new Set(moves.map((m) => m.to));
  }, [chess, selected, canMove]);

  const checkKingSquare = useMemo(() => {
    if (!inCheck) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === "k" && p.color === turn) {
          return `${FILES[c]}${8 - r}`;
        }
      }
    }
    return null;
  }, [chess, inCheck]);

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const handleSquareClick = (sq: Square) => {
    if (!canMove || !myColor) return;
    if (selected && legalTargets.has(sq)) {
      const piece = chess.get(selected);
      const isPromo =
        piece &&
        piece.type === "p" &&
        ((piece.color === "w" && sq.endsWith("8")) || (piece.color === "b" && sq.endsWith("1")));
      if (isPromo) {
        setPendingPromo({ from: selected, to: sq });
        return;
      }
      onMove(selected, sq, "q");
      setSelected(null);
      return;
    }
    const piece = chess.get(sq);
    if (piece && piece.color === myColor && chess.turn() === myColor) {
      setSelected(sq === selected ? null : sq);
    } else {
      setSelected(null);
    }
  };

  return (
    <div className="relative w-full max-w-[520px] mx-auto select-none">
      <div className="aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-xl overflow-hidden border-2 border-slate-700/80 shadow-2xl">
        {displayRanks.map((rank, ri) =>
          displayFiles.map((file, fi) => {
            const sq = `${file}${rank}` as Square;
            const rankIdx = 8 - Number(rank);
            const fileIdx = FILES.indexOf(file);
            const isLight = (rankIdx + fileIdx) % 2 === 0;
            const piece = chess.get(sq);
            const isSelected = selected === sq;
            const isTarget = legalTargets.has(sq);
            const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isKingCheck = checkKingSquare === sq;

            let bgClass = isLight ? "bg-[#E2D9C5]" : "bg-[#6B543E]";
            if (isLast) {
              bgClass = isLight ? "bg-[#D9C97E]" : "bg-[#9E8B3A]";
            }
            if (isSelected) {
              bgClass = "bg-[#3B82F6]/85";
            }
            if (isKingCheck) {
              bgClass = "bg-red-600/85";
            }

            const key = piece ? `${piece.color}${piece.type.toUpperCase()}` : "";
            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                aria-label={`Katak ${sq}`}
                className={`relative flex items-center justify-center transition-colors duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${bgClass}`}
              >
                {fi === 0 && (
                  <span
                    className={`absolute left-1 top-0.5 text-[9px] font-mono font-semibold leading-none ${
                      isLight ? "text-[#6B543E]/80" : "text-[#E2D9C5]/80"
                    }`}
                  >
                    {rank}
                  </span>
                )}
                {ri === 7 && (
                  <span
                    className={`absolute right-1 bottom-0.5 text-[9px] font-mono font-semibold leading-none ${
                      isLight ? "text-[#6B543E]/80" : "text-[#E2D9C5]/80"
                    }`}
                  >
                    {file}
                  </span>
                )}

                {piece && (
                  <span
                    className={`text-[clamp(1.6rem,7vw,3.1rem)] leading-none transition-transform duration-150 ${
                      isSelected ? "scale-105" : ""
                    } ${
                      piece.color === "w"
                        ? "text-white drop-shadow-[0_2px_2px_rgba(15,23,42,0.85)]"
                        : "text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.35)]"
                    }`}
                  >
                    {CHESS_GLYPHS[key]}
                  </span>
                )}

                {isTarget && !piece && (
                  <span className="h-3 w-3 rounded-full bg-slate-900/40 ring-2 ring-white/40 pointer-events-none" />
                )}
                {isTarget && piece && (
                  <span className="absolute inset-1 rounded-full border-[3px] border-amber-400/90 pointer-events-none" />
                )}
              </button>
            );
          })
        )}
      </div>

      {pendingPromo && (
        <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm rounded-xl flex items-center justify-center p-4 z-10">
          <div className="bg-[#0F172A] border border-slate-600 rounded-xl p-4 space-y-3 text-center">
            <p className="text-xs font-semibold text-white">Piyodani almaştiring:</p>
            <div className="flex items-center gap-2">
              {(["q", "r", "b", "n"] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    onMove(pendingPromo.from, pendingPromo.to, promo);
                    setPendingPromo(null);
                    setSelected(null);
                  }}
                  className="h-14 w-14 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-3xl text-white flex items-center justify-center transition"
                >
                  {CHESS_GLYPHS[`${myColor || "w"}${promo.toUpperCase()}`]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ===== 8x8 Classic / Russian Şaşka Board =====
export type CheckersPieceClient = "w" | "W" | "b" | "B" | null;

export interface CheckersStateClient {
  board: CheckersPieceClient[][];
  turn: "w" | "b";
  mustContinueFrom: { r: number; c: number } | null;
  lastMove: { from: { r: number; c: number }; to: { r: number; c: number }; captured?: { r: number; c: number } } | null;
  capturedByWhite: number;
  capturedByBlack: number;
  status: "playing" | "white_won" | "black_won" | "draw";
  reason?: string;
}

const ALL_DIAG: Array<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

function isColor(p: CheckersPieceClient, c: "w" | "b"): boolean {
  if (!p) return false;
  return c === "w" ? p === "w" || p === "W" : p === "b" || p === "B";
}

function getClientCheckersLegalMoves(state: CheckersStateClient): Array<{
  from: { r: number; c: number };
  to: { r: number; c: number };
  captured?: { r: number; c: number };
}> {
  if (state.status !== "playing") return [];
  const enemy: "w" | "b" = state.turn === "w" ? "b" : "w";

  const pieceCaptures = (r: number, c: number) => {
    const p = state.board[r][c];
    if (!p) return [];
    const king = p === "W" || p === "B";
    const out: Array<{ from: { r: number; c: number }; to: { r: number; c: number }; captured: { r: number; c: number } }> = [];
    if (!king) {
      for (const [dr, dc] of ALL_DIAG) {
        const mr = r + dr, mc = c + dc, lr = r + dr * 2, lc = c + dc * 2;
        if (
          mr >= 0 && mr < 8 && mc >= 0 && mc < 8 &&
          lr >= 0 && lr < 8 && lc >= 0 && lc < 8 &&
          isColor(state.board[mr][mc], enemy) &&
          state.board[lr][lc] === null
        ) {
          out.push({ from: { r, c }, to: { r: lr, c: lc }, captured: { r: mr, c: mc } });
        }
      }
    } else {
      for (const [dr, dc] of ALL_DIAG) {
        let nr = r + dr, nc = c + dc;
        let ep: { r: number; c: number } | null = null;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const cell = state.board[nr][nc];
          if (!ep) {
            if (cell === null) { nr += dr; nc += dc; continue; }
            if (isColor(cell, enemy)) { ep = { r: nr, c: nc }; nr += dr; nc += dc; continue; }
            break;
          } else {
            if (cell === null) { out.push({ from: { r, c }, to: { r: nr, c: nc }, captured: { ...ep } }); nr += dr; nc += dc; continue; }
            break;
          }
        }
      }
    }
    return out;
  };

  if (state.mustContinueFrom) {
    return pieceCaptures(state.mustContinueFrom.r, state.mustContinueFrom.c);
  }

  const caps: Array<{ from: { r: number; c: number }; to: { r: number; c: number }; captured?: { r: number; c: number } }> = [];
  const quiet: Array<{ from: { r: number; c: number }; to: { r: number; c: number } }> = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!isColor(p, state.turn)) continue;
      caps.push(...pieceCaptures(r, c));
      const king = p === "W" || p === "B";
      if (!king) {
        const dr = state.turn === "w" ? -1 : 1;
        for (const dc of [-1, 1]) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && state.board[nr][nc] === null) {
            quiet.push({ from: { r, c }, to: { r: nr, c: nc } });
          }
        }
      } else {
        for (const [dr, dc] of ALL_DIAG) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && state.board[nr][nc] === null) {
            quiet.push({ from: { r, c }, to: { r: nr, c: nc } });
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }
  return caps.length > 0 ? caps : quiet;
}

interface CheckersBoardProps {
  state: CheckersStateClient;
  myColor: "w" | "b" | null;
  flipped: boolean;
  canMove: boolean;
  onMove: (from: { r: number; c: number }, to: { r: number; c: number }) => void;
}

export function ArenaCheckersBoard({
  state,
  myColor,
  flipped,
  canMove,
  onMove,
}: CheckersBoardProps) {
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const effectiveSelected = state.mustContinueFrom || selected;

  const legalMoves = useMemo(() => getClientCheckersLegalMoves(state), [state]);
  const hasMandatoryCapture = legalMoves.some((m) => Boolean(m.captured));

  const targetKeys = useMemo(() => {
    const out = new Set<string>();
    if (!effectiveSelected || !canMove) return out;
    for (const m of legalMoves) {
      if (m.from.r === effectiveSelected.r && m.from.c === effectiveSelected.c) {
        out.add(`${m.to.r},${m.to.c}`);
      }
    }
    return out;
  }, [legalMoves, effectiveSelected, canMove]);

  const selectableKeys = useMemo(() => {
    const out = new Set<string>();
    if (!canMove || !myColor || state.turn !== myColor) return out;
    for (const m of legalMoves) {
      out.add(`${m.from.r},${m.from.c}`);
    }
    return out;
  }, [legalMoves, canMove, myColor, state.turn]);

  const rowOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const handleCellClick = (r: number, c: number) => {
    if (!canMove || !myColor || state.turn !== myColor) return;
    if (effectiveSelected && targetKeys.has(`${r},${c}`)) {
      onMove(effectiveSelected, { r, c });
      setSelected(null);
      return;
    }
    if (!state.mustContinueFrom && selectableKeys.has(`${r},${c}`)) {
      setSelected({ r, c });
    } else if (!state.mustContinueFrom) {
      setSelected(null);
    }
  };

  return (
    <div className="w-full max-w-[520px] mx-auto space-y-2 select-none">
      {hasMandatoryCapture && canMove && state.turn === myColor && (
        <p className="text-center text-xs font-medium text-amber-300">
          {state.mustContinueFrom
            ? "Urişni davom ettiring — şunday toş bilan yana uriş mumkin."
            : "Şaşkada uriș majburiy — uriş yurişi bor toşni tanlang."}
        </p>
      )}
      <div className="aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-xl overflow-hidden border-2 border-slate-700/80 shadow-2xl">
        {rowOrder.map((r, ri) =>
          colOrder.map((c, ci) => {
            const isLight = (r + c) % 2 === 0;
            const piece = state.board[r]?.[c] ?? null;
            const isSel = effectiveSelected?.r === r && effectiveSelected?.c === c;
            const isTarget = targetKeys.has(`${r},${c}`);
            const isSelectable = selectableKeys.has(`${r},${c}`);
            const isLast =
              state.lastMove &&
              ((state.lastMove.from.r === r && state.lastMove.from.c === c) ||
                (state.lastMove.to.r === r && state.lastMove.to.c === c));

            let bg = isLight ? "bg-[#E2D9C5]" : "bg-[#1F3A32]";
            if (isLast && !isLight) bg = "bg-[#2C5B4D]";
            if (isSel) bg = "bg-[#2563EB]/90";

            const isWhite = piece === "w" || piece === "W";
            const isKing = piece === "W" || piece === "B";

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleCellClick(r, c)}
                aria-label={`Katak ${FILES[c]}${8 - r}`}
                className={`relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 transition-colors duration-100 ${bg}`}
              >
                {ci === 0 && (
                  <span className={`absolute left-1 top-0.5 text-[9px] font-mono font-semibold leading-none ${isLight ? "text-[#1F3A32]/70" : "text-[#E2D9C5]/70"}`}>
                    {8 - r}
                  </span>
                )}
                {ri === 7 && (
                  <span className={`absolute right-1 bottom-0.5 text-[9px] font-mono font-semibold leading-none ${isLight ? "text-[#1F3A32]/70" : "text-[#E2D9C5]/70"}`}>
                    {FILES[c]}
                  </span>
                )}

                {piece && (
                  <span
                    className={`w-[76%] h-[76%] rounded-full flex items-center justify-center transition-transform duration-150 ${
                      isSel ? "scale-105 ring-2 ring-sky-300" : ""
                    } ${
                      isSelectable && hasMandatoryCapture ? "ring-2 ring-amber-400" : ""
                    } ${
                      isWhite
                        ? "bg-gradient-to-b from-slate-50 to-slate-300 border-2 border-slate-500 shadow-[0_3px_0_#64748b,0_6px_12px_rgba(0,0,0,0.4)] text-amber-600"
                        : "bg-gradient-to-b from-slate-700 to-slate-950 border-2 border-slate-600 shadow-[0_3px_0_#020617,0_6px_12px_rgba(0,0,0,0.5)] text-amber-400"
                    }`}
                  >
                    {isKing ? (
                      <Crown className="w-[52%] h-[52%]" />
                    ) : (
                      <span
                        className={`w-[58%] h-[58%] rounded-full border ${
                          isWhite ? "border-slate-400/70" : "border-slate-500/60"
                        }`}
                      />
                    )}
                  </span>
                )}

                {isTarget && (
                  <span className="h-4 w-4 rounded-full bg-amber-400/85 ring-2 ring-white/70 pointer-events-none" />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
