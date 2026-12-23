/**
 * Server-authoritative 8x8 Classic / Russian Şaşka (Checkers) Engine.
 *
 * Rules:
 * - White ('w'/'W') starts on rows 5, 6, 7 and moves UP (toward row 0).
 * - Black ('b'/'B') starts on rows 0, 1, 2 and moves DOWN (toward row 7).
 * - Uppercase pieces ('W'/'B') are flying kings (damka).
 * - Mandatory capture (majburiy uriş): if any capture exists for the active side, only captures are legal.
 * - Regular pieces capture BOTH forward and backward diagonally over 1 opponent piece.
 * - Flying kings slide any number of empty squares diagonally and capture any opponent piece along the line.
 * - Multi-jump chaining (ketma-ket uriş): if after capturing the same piece can capture again, turn stays on it.
 * - Mid-turn promotion to damka immediately grants damka powers for continuing jumps.
 * - 40 quiet king-only half-moves result in a draw.
 */

export type CheckersPiece = "w" | "W" | "b" | "B" | null;
export type CheckersColor = "w" | "b";

export interface CheckersSquare {
  r: number;
  c: number;
}

export interface CheckersMove {
  from: CheckersSquare;
  to: CheckersSquare;
  captured?: CheckersSquare;
  promoted?: boolean;
}

export interface CheckersState {
  board: CheckersPiece[][];
  turn: CheckersColor;
  mustContinueFrom: CheckersSquare | null;
  lastMove: CheckersMove | null;
  capturedByWhite: number;
  capturedByBlack: number;
  quietKingHalfMoves: number;
  status: "playing" | "white_won" | "black_won" | "draw";
  reason?: string;
}

const ALL_DIAG: Array<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export function isCheckersPieceColor(
  piece: CheckersPiece,
  color: CheckersColor
): boolean {
  if (!piece) return false;
  return color === "w" ? piece === "w" || piece === "W" : piece === "b" || piece === "B";
}

export function isCheckersKing(piece: CheckersPiece): boolean {
  return piece === "W" || piece === "B";
}

export function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function createInitialCheckersState(): CheckersState {
  const board: CheckersPiece[][] = Array.from({ length: 8 }, () =>
    Array<CheckersPiece>(8).fill(null)
  );
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r <= 2) board[r][c] = "b";
        else if (r >= 5) board[r][c] = "w";
      }
    }
  }
  return {
    board,
    turn: "w",
    mustContinueFrom: null,
    lastMove: null,
    capturedByWhite: 0,
    capturedByBlack: 0,
    quietKingHalfMoves: 0,
    status: "playing",
  };
}

function getPieceCaptures(
  board: CheckersPiece[][],
  r: number,
  c: number
): CheckersMove[] {
  const piece = board[r][c];
  if (!piece) return [];
  const color: CheckersColor = piece === "w" || piece === "W" ? "w" : "b";
  const enemy: CheckersColor = color === "w" ? "b" : "w";
  const king = isCheckersKing(piece);
  const moves: CheckersMove[] = [];

  if (!king) {
    // Regular pieces in Russian/Classic Şaşka capture in ALL 4 diagonal directions
    for (const [dr, dc] of ALL_DIAG) {
      const mr = r + dr;
      const mc = c + dc;
      const lr = r + dr * 2;
      const lc = c + dc * 2;
      if (
        inBounds(mr, mc) &&
        inBounds(lr, lc) &&
        isCheckersPieceColor(board[mr][mc], enemy) &&
        board[lr][lc] === null
      ) {
        const promoted = (color === "w" && lr === 0) || (color === "b" && lr === 7);
        moves.push({
          from: { r, c },
          to: { r: lr, c: lc },
          captured: { r: mr, c: mc },
          promoted,
        });
      }
    }
  } else {
    // Flying king (damka) slides any distance diagonally and captures onto any empty square behind
    for (const [dr, dc] of ALL_DIAG) {
      let nr = r + dr;
      let nc = c + dc;
      let enemyPos: CheckersSquare | null = null;
      while (inBounds(nr, nc)) {
        const cell = board[nr][nc];
        if (!enemyPos) {
          if (cell === null) {
            nr += dr;
            nc += dc;
            continue;
          }
          if (isCheckersPieceColor(cell, enemy)) {
            enemyPos = { r: nr, c: nc };
            nr += dr;
            nc += dc;
            continue;
          }
          break; // blocked by own piece
        } else {
          if (cell === null) {
            moves.push({
              from: { r, c },
              to: { r: nr, c: nc },
              captured: { ...enemyPos },
              promoted: false,
            });
            nr += dr;
            nc += dc;
            continue;
          }
          break; // blocked behind enemy piece
        }
      }
    }
  }
  return moves;
}

function getPieceQuietMoves(
  board: CheckersPiece[][],
  r: number,
  c: number
): CheckersMove[] {
  const piece = board[r][c];
  if (!piece) return [];
  const color: CheckersColor = piece === "w" || piece === "W" ? "w" : "b";
  const king = isCheckersKing(piece);
  const moves: CheckersMove[] = [];

  if (!king) {
    const dir = color === "w" ? -1 : 1;
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === null) {
        const promoted = (color === "w" && nr === 0) || (color === "b" && nr === 7);
        moves.push({
          from: { r, c },
          to: { r: nr, c: nc },
          promoted,
        });
      }
    }
  } else {
    for (const [dr, dc] of ALL_DIAG) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc) && board[nr][nc] === null) {
        moves.push({
          from: { r, c },
          to: { r: nr, c: nc },
          promoted: false,
        });
        nr += dr;
        nc += dc;
      }
    }
  }
  return moves;
}

export function getLegalCheckersMoves(state: CheckersState): CheckersMove[] {
  if (state.status !== "playing") return [];

  if (state.mustContinueFrom) {
    const { r, c } = state.mustContinueFrom;
    if (!inBounds(r, c) || !isCheckersPieceColor(state.board[r][c], state.turn)) {
      return [];
    }
    return getPieceCaptures(state.board, r, c);
  }

  const captures: CheckersMove[] = [];
  const quiet: CheckersMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (!isCheckersPieceColor(state.board[r][c], state.turn)) continue;
      captures.push(...getPieceCaptures(state.board, r, c));
      quiet.push(...getPieceQuietMoves(state.board, r, c));
    }
  }

  // Mandatory capture rule
  return captures.length > 0 ? captures : quiet;
}

function countPieces(board: CheckersPiece[][]): { w: number; b: number } {
  let w = 0;
  let b = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === "w" || p === "W") w++;
      else if (p === "b" || p === "B") b++;
    }
  }
  return { w, b };
}

export function applyCheckersMove(
  state: CheckersState,
  from: CheckersSquare,
  to: CheckersSquare
): { ok: true; state: CheckersState; move: CheckersMove } | { ok: false; error: string } {
  if (state.status !== "playing") {
    return { ok: false, error: "Öyin allaqaçon yakunlangan." };
  }
  const legal = getLegalCheckersMoves(state);
  const chosen = legal.find(
    (m) =>
      m.from.r === from.r &&
      m.from.c === from.c &&
      m.to.r === to.r &&
      m.to.c === to.c
  );
  if (!chosen) {
    const hasCapture = legal.some((m) => Boolean(m.captured));
    return {
      ok: false,
      error: hasCapture
        ? "Şaşkada uriș majburiy — uriş yurişini tanlang."
        : "Bu yuriş qoidalarga zid.",
    };
  }

  const nextBoard: CheckersPiece[][] = state.board.map((row) => [...row]);
  const movingPiece = nextBoard[from.r][from.c]!;
  nextBoard[from.r][from.c] = null;

  let promoted = false;
  let placedPiece: CheckersPiece = movingPiece;
  if (movingPiece === "w" && to.r === 0) {
    placedPiece = "W";
    promoted = true;
  } else if (movingPiece === "b" && to.r === 7) {
    placedPiece = "B";
    promoted = true;
  }
  nextBoard[to.r][to.c] = placedPiece;

  let capturedByWhite = state.capturedByWhite;
  let capturedByBlack = state.capturedByBlack;
  let mustContinueFrom: CheckersSquare | null = null;
  let nextTurn: CheckersColor = state.turn === "w" ? "b" : "w";
  let quietKingHalfMoves = state.quietKingHalfMoves;

  if (chosen.captured) {
    nextBoard[chosen.captured.r][chosen.captured.c] = null;
    if (state.turn === "w") capturedByWhite++;
    else capturedByBlack++;
    quietKingHalfMoves = 0;

    // Russian/Classic multi-jump check (damka mid-turn promotion keeps jumping!)
    const followUps = getPieceCaptures(nextBoard, to.r, to.c);
    if (followUps.length > 0) {
      mustContinueFrom = { r: to.r, c: to.c };
      nextTurn = state.turn;
    }
  } else {
    if (isCheckersKing(movingPiece)) {
      quietKingHalfMoves++;
    } else {
      quietKingHalfMoves = 0;
    }
  }

  const moveRecord: CheckersMove = {
    from,
    to,
    ...(chosen.captured ? { captured: chosen.captured } : {}),
    ...(promoted ? { promoted: true } : {}),
  };

  let status: CheckersState["status"] = "playing";
  let reason: string | undefined;

  const counts = countPieces(nextBoard);
  if (counts.w === 0) {
    status = "black_won";
    reason = "Qoralar barcha toşlarni oldi.";
  } else if (counts.b === 0) {
    status = "white_won";
    reason = "Oqlar barcha toşlarni oldi.";
  } else if (quietKingHalfMoves >= 40) {
    status = "draw";
    reason = "40 ta urişsiz damka yurişi — durang.";
  } else {
    const tempNext: CheckersState = {
      board: nextBoard,
      turn: nextTurn,
      mustContinueFrom,
      lastMove: moveRecord,
      capturedByWhite,
      capturedByBlack,
      quietKingHalfMoves,
      status: "playing",
    };
    const nextLegal = getLegalCheckersMoves(tempNext);
    if (nextLegal.length === 0) {
      status = nextTurn === "w" ? "black_won" : "white_won";
      reason = nextTurn === "w" ? "Oqlarda yuriş qolmadi." : "Qoralarda yuriş qolmadi.";
    }
  }

  return {
    ok: true,
    move: moveRecord,
    state: {
      board: nextBoard,
      turn: nextTurn,
      mustContinueFrom,
      lastMove: moveRecord,
      capturedByWhite,
      capturedByBlack,
      quietKingHalfMoves,
      status,
      reason,
    },
  };
}

/**
 * Simple tactical move picker for optional "Bot bilan maşq" practice mode.
 */
export function pickBotCheckersMove(state: CheckersState): CheckersMove | null {
  const legal = getLegalCheckersMoves(state);
  if (legal.length === 0) return null;
  let best = legal[0];
  let bestScore = -Infinity;
  for (const m of legal) {
    let score = Math.random() * 0.4;
    if (m.captured) score += 10;
    if (m.promoted) score += 6;
    const centerDist = Math.abs(m.to.c - 3.5) + Math.abs(m.to.r - 3.5);
    score += (7 - centerDist) * 0.25;
    if (state.turn === "b" && m.to.r > m.from.r) score += 0.3;
    if (state.turn === "w" && m.to.r < m.from.r) score += 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function formatCheckersCoord(sq: CheckersSquare): string {
  const files = "abcdefgh";
  return `${files[sq.c] || "?"}${8 - sq.r}`;
}
