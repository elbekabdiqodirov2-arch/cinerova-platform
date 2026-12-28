import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Chess, type Square } from "chess.js";
import { ARENA_RANK_TIERS, type ArenaRankTheme } from "../utils/arenaRanks";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ===== Sculpted Inline SVG Staunton Chess Pieces =====
export function ChessPieceSvg({
  code,
  theme,
  className = "w-[86%] h-[86%]",
}: {
  code: string;
  theme: ArenaRankTheme;
  className?: string;
}) {
  const isWhite = code.startsWith("w");
  const type = code[1]?.toUpperCase() || "P";
  const fill = isWhite ? theme.whitePieceFill : theme.blackPieceFill;
  const stroke = isWhite ? theme.whitePieceStroke : theme.blackPieceStroke;
  const accent = isWhite ? theme.whitePieceAccent : theme.blackPieceAccent;
  const sw = theme.id >= 4 ? 1.7 : 1.5;

  const isLuxury = theme.id >= 3;
  const filterVal = theme.pieceGlow
    ? `drop-shadow(${theme.pieceGlow})`
    : isWhite
      ? "drop-shadow(0 2px 3px rgba(0,0,0,0.45))"
      : "drop-shadow(0 2px 3px rgba(0,0,0,0.55))";

  const svgStyle: CSSProperties = { filter: filterVal };

  return (
    <svg
      viewBox="0 0 45 45"
      className={`${className} pointer-events-none select-none`}
      style={svgStyle}
      aria-hidden="true"
    >
      {type === "P" && (
        <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill={fill}
          />
          <path d="M13 37.5h19" stroke={accent} strokeWidth={isLuxury ? 2.1 : 1.5} />
          <path d="M17.5 26.2h10" stroke={accent} strokeWidth={1.3} />
          {isLuxury && <circle cx="22.5" cy="13" r="1.4" fill={accent} stroke="none" />}
        </g>
      )}

      {type === "R" && (
        <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM14 29.5v-13h17v13H14zM14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"
            fill={fill}
          />
          <path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" stroke={accent} strokeWidth={isLuxury ? 1.7 : 1.2} />
          {isLuxury && (
            <>
              <rect x="19" y="20" width="7" height="5" rx="1.2" fill={accent} stroke="none" opacity={0.85} />
              <path d="M10.5 37.5h24" stroke={accent} strokeWidth={1.6} />
            </>
          )}
        </g>
      )}

      {type === "N" && (
        <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"
            fill={fill}
          />
          <path
            d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"
            fill={fill}
          />
          <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z" fill={accent} stroke={stroke} strokeWidth={0.8} />
          <path d="M15 15.5a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill={accent} stroke="none" />
          <path
            d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75s3.25 10.31 2.75 20.25"
            fill="none"
            stroke={accent}
            strokeWidth={isLuxury ? 1.9 : 1.3}
          />
          <path d="M15 37.2h23" stroke={accent} strokeWidth={isLuxury ? 1.8 : 1.2} />
        </g>
      )}

      {type === "B" && (
        <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"
            fill={fill}
          />
          <path
            d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"
            fill={fill}
          />
          <circle cx="22.5" cy="8" r="2.6" fill={isLuxury ? accent : fill} />
          <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke={accent} strokeWidth={isLuxury ? 1.8 : 1.4} />
        </g>
      )}

      {type === "Q" && (
        <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"
            fill={fill}
          />
          <path
            d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
            fill={fill}
          />
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0M11 36.5c7-1 16-1 23 0" fill="none" stroke={accent} strokeWidth={isLuxury ? 1.8 : 1.3} />
          {[
            [6, 12],
            [14, 9],
            [22.5, 8],
            [31, 9],
            [39, 12],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={isLuxury ? 2.2 : 1.9} fill={isLuxury ? accent : fill} />
          ))}
        </g>
      )}

      {type === "K" && (
        <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={isLuxury ? accent : stroke} strokeWidth={isLuxury ? 2.5 : 2} />
          <path
            d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
            fill={fill}
          />
          <path
            d="M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7"
            fill={fill}
          />
          <path
            d="M12.5 30c5.5-3 14.5-3 20 0M12.5 33.5c5.5-3 14.5-3 20 0M12.5 37c5.5-3 14.5-3 20 0"
            fill="none"
            stroke={accent}
            strokeWidth={isLuxury ? 1.9 : 1.4}
          />
          {isLuxury && <circle cx="22.5" cy="18.5" r="1.7" fill={accent} stroke="none" />}
        </g>
      )}
    </svg>
  );
}

// ===== Compact 4x4 Swatch Preview for 5-tier Rank Showcase =====
export function ArenaMiniBoardPreview({
  theme,
  mode = "chess",
}: {
  theme: ArenaRankTheme;
  mode?: "chess" | "checkers";
}) {
  return (
    <div
      className="w-16 h-16 rounded-lg p-[3px] shrink-0"
      style={{
        background: theme.frameBg,
        border: `1.5px solid ${theme.frameBorder}`,
        boxShadow: theme.frameShadow,
      }}
    >
      <div className="w-full h-full grid grid-cols-4 grid-rows-4 rounded-[4px] overflow-hidden">
        {Array.from({ length: 16 }).map((_, idx) => {
          const r = Math.floor(idx / 4);
          const c = idx % 4;
          const isLight = (r + c) % 2 === 0;
          const bg =
            mode === "checkers"
              ? isLight
                ? theme.checkerLightSquare
                : theme.checkerDarkSquare
              : isLight
                ? theme.lightSquare
                : theme.darkSquare;
          return (
            <div key={idx} className="relative flex items-center justify-center" style={{ backgroundColor: bg }}>
              {mode === "chess" && idx === 5 && <ChessPieceSvg code="wK" theme={theme} className="w-full h-full" />}
              {mode === "chess" && idx === 10 && <ChessPieceSvg code="bQ" theme={theme} className="w-full h-full" />}
              {mode === "checkers" && idx === 5 && (
                <span
                  className="w-[74%] h-[74%] rounded-full border"
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${theme.whitePieceFill}, ${theme.whitePieceAccent})`,
                    borderColor: theme.whitePieceStroke,
                  }}
                />
              )}
              {mode === "checkers" && idx === 10 && (
                <span
                  className="w-[74%] h-[74%] rounded-full border"
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${theme.blackPieceAccent}, ${theme.blackPieceFill})`,
                    borderColor: theme.blackPieceStroke,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===== Ornamental Corner Flashes for High Rank Tiers (Oltin / Olmos / Şohona) =====
function LuxuryCorners({ theme }: { theme: ArenaRankTheme }) {
  if (theme.id < 3) return null;
  const color = theme.accentHex;
  const size = theme.id === 5 ? 16 : 12;
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 left-1.5 rounded-tl-md"
        style={{ width: size, height: size, borderTop: `2px solid ${color}`, borderLeft: `2px solid ${color}`, opacity: 0.78 }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 rounded-tr-md"
        style={{ width: size, height: size, borderTop: `2px solid ${color}`, borderRight: `2px solid ${color}`, opacity: 0.78 }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-bl-md"
        style={{ width: size, height: size, borderBottom: `2px solid ${color}`, borderLeft: `2px solid ${color}`, opacity: 0.78 }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-br-md"
        style={{ width: size, height: size, borderBottom: `2px solid ${color}`, borderRight: `2px solid ${color}`, opacity: 0.78 }}
      />
    </>
  );
}

interface ChessBoardProps {
  fen: string;
  myColor: "w" | "b" | null;
  flipped: boolean;
  canMove: boolean;
  lastMove?: { from: string; to: string } | null;
  inCheck?: boolean;
  theme?: ArenaRankTheme;
  onMove: (from: string, to: string, promotion?: string) => void;
}

function sqToCoords(sq: string, flipped: boolean): { row: number; col: number } {
  const fileIdx = FILES.indexOf(sq[0] || "a");
  const rankIdx = 8 - Number(sq[1] || "1");
  return flipped
    ? { row: 7 - rankIdx, col: 7 - fileIdx }
    : { row: rankIdx, col: fileIdx };
}

export function ArenaChessBoard({
  fen,
  myColor,
  flipped,
  canMove,
  lastMove,
  inCheck,
  theme = ARENA_RANK_TIERS[0],
  onMove,
}: ChessBoardProps) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);

  // Smooth piece sliding animation when lastMove changes
  const [slideState, setSlideState] = useState<{
    key: string;
    toSq: string;
    dxPct: number;
    dyPct: number;
    settled: boolean;
  } | null>(null);
  const prevMoveKeyRef = useRef<string>("");

  useEffect(() => {
    if (!lastMove?.from || !lastMove?.to) {
      prevMoveKeyRef.current = "";
      setSlideState(null);
      return;
    }
    const moveKey = `${lastMove.from}-${lastMove.to}-${fen}`;
    if (moveKey === prevMoveKeyRef.current) return;
    prevMoveKeyRef.current = moveKey;
    if (prefersReducedMotion()) return;

    const fromPos = sqToCoords(lastMove.from, flipped);
    const toPos = sqToCoords(lastMove.to, flipped);
    const dxPct = (fromPos.col - toPos.col) * 100;
    const dyPct = (fromPos.row - toPos.row) * 100;
    if (dxPct === 0 && dyPct === 0) return;

    setSlideState({ key: moveKey, toSq: lastMove.to, dxPct, dyPct, settled: false });
    const raf = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        setSlideState((prev) =>
          prev && prev.key === moveKey ? { ...prev, settled: true } : prev
        );
      });
      return () => window.cancelAnimationFrame(raf2);
    });
    const timer = window.setTimeout(() => {
      setSlideState((prev) => (prev && prev.key === moveKey ? null : prev));
    }, 320);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [lastMove?.from, lastMove?.to, fen, flipped]);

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
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      <div
        className="relative rounded-2xl p-2.5 sm:p-3.5"
        style={{
          background: theme.frameBg,
          border: `2px solid ${theme.frameBorder}`,
          boxShadow: theme.frameShadow,
        }}
      >
        <LuxuryCorners theme={theme} />

        <div
          className="aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-lg overflow-hidden"
          style={{ border: `1px solid ${theme.frameBorder}` }}
        >
          {displayRanks.map((rank, ri) =>
            displayFiles.map((file, fi) => {
              const sq = `${file}${rank}` as Square;
              const rankIdx = 8 - Number(rank);
              const fileIdx = FILES.indexOf(file);
              const isLight = (rankIdx + fileIdx) % 2 === 0;
              const piece = chess.get(sq);
              const isSelected = selected === sq;
              const isLast = Boolean(lastMove && (lastMove.from === sq || lastMove.to === sq));
              const isKingCheck = checkKingSquare === sq;

              const baseColor = isLight ? theme.lightSquare : theme.darkSquare;
              const coordColor = isLight ? theme.coordLight : theme.coordDark;
              const key = piece ? `${piece.color}${piece.type.toUpperCase()}` : "";

              const isSlidingHere = slideState && slideState.toSq === sq && Boolean(piece);
              const pieceTransformStyle: CSSProperties = isSlidingHere
                ? {
                    transform: slideState.settled
                      ? "translate3d(0, 0, 0)"
                      : `translate3d(${slideState.dxPct}%, ${slideState.dyPct}%, 0)`,
                    transition: slideState.settled
                      ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
                      : "none",
                    willChange: "transform",
                    zIndex: 20,
                  }
                : {
                    transform: isSelected ? "scale(1.06) translateY(-2px)" : "translate3d(0, 0, 0)",
                    transition: "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)",
                  };

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  aria-label={`Katak ${sq}`}
                  className="relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  style={{
                    backgroundColor: baseColor,
                    boxShadow: isKingCheck
                      ? "inset 0 0 0 3px #ef4444, inset 0 0 18px rgba(239,68,68,0.65)"
                      : isSelected
                        ? `inset 0 0 0 3px ${theme.selectedBorder}, inset 0 0 14px ${theme.lastMoveOverlay}`
                        : undefined,
                  }}
                >
                  {/* Last move subtle wash (zero dots!) */}
                  {isLast && !isKingCheck && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: theme.lastMoveOverlay }}
                    />
                  )}

                  {fi === 0 && (
                    <span
                      className="pointer-events-none absolute left-1 top-0.5 text-[9px] font-mono font-bold leading-none opacity-80"
                      style={{ color: coordColor }}
                    >
                      {rank}
                    </span>
                  )}
                  {ri === 7 && (
                    <span
                      className="pointer-events-none absolute right-1 bottom-0.5 text-[9px] font-mono font-bold leading-none opacity-80"
                      style={{ color: coordColor }}
                    >
                      {file}
                    </span>
                  )}

                  {piece && (
                    <span
                      className="relative w-full h-full flex items-center justify-center"
                      style={pieceTransformStyle}
                    >
                      <ChessPieceSvg code={key} theme={theme} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {pendingPromo && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm rounded-2xl flex items-center justify-center p-4 z-30">
          <div
            className="rounded-2xl p-4 space-y-3 text-center shadow-2xl"
            style={{
              background: theme.frameBg,
              border: `1.5px solid ${theme.frameBorder}`,
            }}
          >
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
                  className="h-14 w-14 rounded-xl bg-slate-900/75 hover:bg-slate-800 border border-white/20 flex items-center justify-center transition hover:scale-105"
                >
                  <ChessPieceSvg
                    code={`${myColor || "w"}${promo.toUpperCase()}`}
                    theme={theme}
                    className="w-11 h-11"
                  />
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

function CheckerCrownSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" className="w-[54%] h-[54%]" fill={color} aria-hidden="true">
      <path d="M3 18h18l-1.5-10-4.5 4.2L12 6l-3 6.2L4.5 8 3 18zm1 2h16a1 1 0 0 1 0 2H4a1 1 0 0 1 0-2z" />
    </svg>
  );
}

interface CheckersBoardProps {
  state: CheckersStateClient;
  myColor: "w" | "b" | null;
  flipped: boolean;
  canMove: boolean;
  theme?: ArenaRankTheme;
  onMove: (from: { r: number; c: number }, to: { r: number; c: number }) => void;
}

export function ArenaCheckersBoard({
  state,
  myColor,
  flipped,
  canMove,
  theme = ARENA_RANK_TIERS[0],
  onMove,
}: CheckersBoardProps) {
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const effectiveSelected = state.mustContinueFrom || selected;

  // Smooth piece sliding animation when lastMove changes
  const [slideState, setSlideState] = useState<{
    key: string;
    toR: number;
    toC: number;
    dxPct: number;
    dyPct: number;
    settled: boolean;
  } | null>(null);
  const prevKeyRef = useRef<string>("");

  useEffect(() => {
    const lm = state.lastMove;
    if (!lm) {
      prevKeyRef.current = "";
      setSlideState(null);
      return;
    }
    const key = `${lm.from.r},${lm.from.c}-${lm.to.r},${lm.to.c}-${state.capturedByWhite}-${state.capturedByBlack}-${state.turn}`;
    if (key === prevKeyRef.current) return;
    prevKeyRef.current = key;
    if (prefersReducedMotion()) return;

    const fromVR = flipped ? 7 - lm.from.r : lm.from.r;
    const fromVC = flipped ? 7 - lm.from.c : lm.from.c;
    const toVR = flipped ? 7 - lm.to.r : lm.to.r;
    const toVC = flipped ? 7 - lm.to.c : lm.to.c;
    const dxPct = (fromVC - toVC) * 100;
    const dyPct = (fromVR - toVR) * 100;
    if (dxPct === 0 && dyPct === 0) return;

    setSlideState({ key, toR: lm.to.r, toC: lm.to.c, dxPct, dyPct, settled: false });
    const raf = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        setSlideState((prev) => (prev && prev.key === key ? { ...prev, settled: true } : prev));
      });
      return () => window.cancelAnimationFrame(raf2);
    });
    const timer = window.setTimeout(() => {
      setSlideState((prev) => (prev && prev.key === key ? null : prev));
    }, 320);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [state.lastMove, state.capturedByWhite, state.capturedByBlack, state.turn, flipped]);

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
    <div className="w-full max-w-[540px] mx-auto space-y-2 select-none">
      {hasMandatoryCapture && canMove && state.turn === myColor && (
        <p className="text-center text-xs font-medium text-amber-300">
          {state.mustContinueFrom
            ? "Urişni davom ettiring — şunday toş bilan yana uriş mumkin."
            : "Şaşkada uriş majburiy — uriş yurişi bor toşni tanlang."}
        </p>
      )}
      <div
        className="relative rounded-2xl p-2.5 sm:p-3.5"
        style={{
          background: theme.frameBg,
          border: `2px solid ${theme.frameBorder}`,
          boxShadow: theme.frameShadow,
        }}
      >
        <LuxuryCorners theme={theme} />

        <div
          className="aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-lg overflow-hidden"
          style={{ border: `1px solid ${theme.frameBorder}` }}
        >
          {rowOrder.map((r, ri) =>
            colOrder.map((c, ci) => {
              const isLight = (r + c) % 2 === 0;
              const piece = state.board[r]?.[c] ?? null;
              const isSel = effectiveSelected?.r === r && effectiveSelected?.c === c;
              const isSelectable = selectableKeys.has(`${r},${c}`);
              const isLast = Boolean(
                state.lastMove &&
                  ((state.lastMove.from.r === r && state.lastMove.from.c === c) ||
                    (state.lastMove.to.r === r && state.lastMove.to.c === c))
              );

              const isWhite = piece === "w" || piece === "W";
              const isKing = piece === "W" || piece === "B";
              const baseColor = isLight ? theme.checkerLightSquare : theme.checkerDarkSquare;
              const coordColor = isLight ? theme.coordLight : theme.coordDark;

              const isSlidingHere =
                slideState && slideState.toR === r && slideState.toC === c && Boolean(piece);
              const stoneTransformStyle: CSSProperties = isSlidingHere
                ? {
                    transform: slideState.settled
                      ? "translate3d(0, 0, 0)"
                      : `translate3d(${slideState.dxPct}%, ${slideState.dyPct}%, 0)`,
                    transition: slideState.settled
                      ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
                      : "none",
                    willChange: "transform",
                    zIndex: 20,
                  }
                : {
                    transform: isSel ? "scale(1.07) translateY(-2px)" : "translate3d(0, 0, 0)",
                    transition: "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)",
                  };

              const stoneBg = isWhite
                ? `radial-gradient(circle at 34% 26%, #FFFFFF 0%, ${theme.whitePieceFill} 42%, ${theme.whitePieceAccent} 100%)`
                : `radial-gradient(circle at 34% 26%, ${theme.id >= 3 ? theme.blackPieceAccent : "#475569"} 0%, ${theme.blackPieceFill} 52%, #050506 100%)`;

              const stoneBorder = isWhite ? theme.whitePieceStroke : theme.blackPieceStroke;
              const stoneRimShadow = isWhite
                ? `0 3px 0 ${theme.whitePieceStroke}, 0 6px 12px rgba(0,0,0,0.45)${theme.pieceGlow ? `, ${theme.pieceGlow}` : ""}`
                : `0 3px 0 #020408, 0 6px 14px rgba(0,0,0,0.58)${theme.pieceGlow ? `, ${theme.pieceGlow}` : ""}`;

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  aria-label={`Katak ${FILES[c]}${8 - r}`}
                  className="relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  style={{
                    backgroundColor: baseColor,
                    boxShadow: isSel
                      ? `inset 0 0 0 3px ${theme.selectedBorder}, inset 0 0 14px ${theme.lastMoveOverlay}`
                      : undefined,
                  }}
                >
                  {/* Last move subtle wash (zero dots!) */}
                  {isLast && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: theme.lastMoveOverlay }}
                    />
                  )}

                  {ci === 0 && (
                    <span
                      className="pointer-events-none absolute left-1 top-0.5 text-[9px] font-mono font-bold leading-none opacity-80"
                      style={{ color: coordColor }}
                    >
                      {8 - r}
                    </span>
                  )}
                  {ri === 7 && (
                    <span
                      className="pointer-events-none absolute right-1 bottom-0.5 text-[9px] font-mono font-bold leading-none opacity-80"
                      style={{ color: coordColor }}
                    >
                      {FILES[c]}
                    </span>
                  )}

                  {piece && (
                    <span
                      className={`relative w-[78%] h-[78%] rounded-full flex items-center justify-center ${
                        isSelectable && hasMandatoryCapture ? "ring-2 ring-amber-400" : ""
                      }`}
                      style={{
                        ...stoneTransformStyle,
                        background: stoneBg,
                        border: `2px solid ${stoneBorder}`,
                        boxShadow: stoneRimShadow,
                      }}
                    >
                      {isKing ? (
                        <CheckerCrownSvg color={theme.id >= 3 ? theme.accentHex : isWhite ? "#b45309" : "#facc15"} />
                      ) : (
                        <>
                          <span
                            className="w-[66%] h-[66%] rounded-full border flex items-center justify-center"
                            style={{
                              borderColor: isWhite ? `${theme.whitePieceStroke}55` : `${theme.blackPieceAccent}80`,
                            }}
                          >
                            <span
                              className="w-[46%] h-[46%] rounded-full border"
                              style={{
                                borderColor: isWhite ? `${theme.whitePieceStroke}40` : `${theme.blackPieceAccent}55`,
                              }}
                            />
                          </span>
                        </>
                      )}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
