export type ArenaRankTierId = 1 | 2 | 3 | 4 | 5;

export type ArenaTimeControlMin = 10 | 15 | 20 | 25;

export const ARENA_TIME_CONTROLS: ReadonlyArray<{
  minutes: ArenaTimeControlMin;
  incrementSec: number;
  label: string;
  descUz: string;
}> = [
  { minutes: 10, incrementSec: 5, label: "10 min + 5s", descUz: "Tezkor" },
  { minutes: 15, incrementSec: 5, label: "15 min + 5s", descUz: "Klassik" },
  { minutes: 20, incrementSec: 5, label: "20 min + 5s", descUz: "Çuqur" },
  { minutes: 25, incrementSec: 5, label: "25 min + 5s", descUz: "Turnir" },
];

export const ARENA_INCREMENT_SEC = 5;
export const ARENA_DEFAULT_RATING = 1200;
export const ARENA_MIN_RATING = 100;

export interface ArenaRankTheme {
  id: ArenaRankTierId;
  key: "bronze" | "silver" | "gold" | "diamond" | "royal";
  nameUz: string;
  badgeIcon: string;
  minRating: number;
  maxRating: number | null;
  taglineUz: string;
  boardDescUz: string;
  // Colors used for board & UI
  accentHex: string;
  frameBg: string;
  frameBorder: string;
  frameShadow: string;
  lightSquare: string;
  darkSquare: string;
  lightSquareAlt: string;
  darkSquareAlt: string;
  checkerLightSquare: string;
  checkerDarkSquare: string;
  lastMoveOverlay: string;
  selectedBorder: string;
  coordLight: string;
  coordDark: string;
  // Piece styling
  whitePieceFill: string;
  whitePieceStroke: string;
  whitePieceAccent: string;
  blackPieceFill: string;
  blackPieceStroke: string;
  blackPieceAccent: string;
  pieceGlow?: string;
}

export const ARENA_RANK_TIERS: ReadonlyArray<ArenaRankTheme> = [
  {
    id: 1,
    key: "bronze",
    nameUz: "Bronza",
    badgeIcon: "🥉",
    minRating: 0,
    maxRating: 1199,
    taglineUz: "Boşlanğiç daraja",
    boardDescUz: "Yonğoq yoğoç doska · Fil suyagi toşlar",
    accentHex: "#CD7F32",
    frameBg: "linear-gradient(145deg, #4A2E1B 0%, #2B190D 100%)",
    frameBorder: "#8C5B34",
    frameShadow: "0 18px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,214,170,0.22)",
    lightSquare: "#EAD9BD",
    darkSquare: "#8B5E3C",
    lightSquareAlt: "#E3CFAF",
    darkSquareAlt: "#7E5333",
    checkerLightSquare: "#EFE0C6",
    checkerDarkSquare: "#6E4427",
    lastMoveOverlay: "rgba(217, 168, 56, 0.36)",
    selectedBorder: "#F59E0B",
    coordLight: "#6E4427",
    coordDark: "#EAD9BD",
    whitePieceFill: "#FFF8EC",
    whitePieceStroke: "#4E3422",
    whitePieceAccent: "#D2B48C",
    blackPieceFill: "#3B281B",
    blackPieceStroke: "#140B06",
    blackPieceAccent: "#A67C52",
  },
  {
    id: 2,
    key: "silver",
    nameUz: "Kumuş",
    badgeIcon: "🥈",
    minRating: 1200,
    maxRating: 1499,
    taglineUz: "Işonçli raqib",
    boardDescUz: "Marmar doska · Kumuş qoplamali toşlar",
    accentHex: "#CBD5E1",
    frameBg: "linear-gradient(145deg, #475569 0%, #1E293B 60%, #334155 100%)",
    frameBorder: "#94A3B8",
    frameShadow: "0 20px 44px rgba(0,0,0,0.6), inset 0 1px 0 rgba(241,245,249,0.38)",
    lightSquare: "#E2E8F0",
    darkSquare: "#52657D",
    lightSquareAlt: "#D7E0EB",
    darkSquareAlt: "#475970",
    checkerLightSquare: "#E6ECF2",
    checkerDarkSquare: "#3A4E63",
    lastMoveOverlay: "rgba(56, 189, 248, 0.32)",
    selectedBorder: "#38BDF8",
    coordLight: "#334155",
    coordDark: "#E2E8F0",
    whitePieceFill: "#F8FAFC",
    whitePieceStroke: "#334155",
    whitePieceAccent: "#94A3B8",
    blackPieceFill: "#1E293B",
    blackPieceStroke: "#020617",
    blackPieceAccent: "#94A3B8",
  },
  {
    id: 3,
    key: "gold",
    nameUz: "Oltin",
    badgeIcon: "🥇",
    minRating: 1500,
    maxRating: 1799,
    taglineUz: "Mahoratli usta",
    boardDescUz: "Zumrad va zarhal doska · Oltin hoshiyali toşlar",
    accentHex: "#F59E0B",
    frameBg: "linear-gradient(145deg, #784F0F 0%, #241908 45%, #8F6214 100%)",
    frameBorder: "#F5C542",
    frameShadow: "0 22px 48px rgba(0,0,0,0.65), 0 0 28px rgba(245,197,66,0.18), inset 0 1px 0 rgba(255,240,178,0.5)",
    lightSquare: "#F3E9D2",
    darkSquare: "#1F5D4B",
    lightSquareAlt: "#EAE0C6",
    darkSquareAlt: "#184E3F",
    checkerLightSquare: "#F5ECD7",
    checkerDarkSquare: "#184E3F",
    lastMoveOverlay: "rgba(245, 197, 66, 0.34)",
    selectedBorder: "#FBBF24",
    coordLight: "#184E3F",
    coordDark: "#F5DF9C",
    whitePieceFill: "#FFFDF5",
    whitePieceStroke: "#5C3D0C",
    whitePieceAccent: "#EAB308",
    blackPieceFill: "#1B2E28",
    blackPieceStroke: "#09130F",
    blackPieceAccent: "#EAB308",
    pieceGlow: "0 4px 10px rgba(245,197,66,0.28)",
  },
  {
    id: 4,
    key: "diamond",
    nameUz: "Olmos",
    badgeIcon: "💎",
    minRating: 1800,
    maxRating: 2099,
    taglineUz: "Elita strateg",
    boardDescUz: "Moviy safir va platina doska · Billur toşlar",
    accentHex: "#38BDF8",
    frameBg: "linear-gradient(145deg, #0E345A 0%, #07162A 50%, #164E83 100%)",
    frameBorder: "#7DD3FC",
    frameShadow: "0 24px 52px rgba(2,12,27,0.75), 0 0 34px rgba(56,189,248,0.22), inset 0 1px 0 rgba(224,242,254,0.55)",
    lightSquare: "#E0F2FE",
    darkSquare: "#1D4E7A",
    lightSquareAlt: "#D0E9FA",
    darkSquareAlt: "#164066",
    checkerLightSquare: "#E4F4FF",
    checkerDarkSquare: "#133A5E",
    lastMoveOverlay: "rgba(56, 189, 248, 0.38)",
    selectedBorder: "#7DD3FC",
    coordLight: "#164066",
    coordDark: "#BAE6FD",
    whitePieceFill: "#F0F9FF",
    whitePieceStroke: "#0C4A6E",
    whitePieceAccent: "#38BDF8",
    blackPieceFill: "#0F2540",
    blackPieceStroke: "#020A18",
    blackPieceAccent: "#7DD3FC",
    pieceGlow: "0 4px 12px rgba(56,189,248,0.34)",
  },
  {
    id: 5,
    key: "royal",
    nameUz: "Şohona",
    badgeIcon: "👑",
    minRating: 2100,
    maxRating: null,
    taglineUz: "Afsonaviy grossmeyster",
    boardDescUz: "Obsidian va 24K oltin taxta · Qirollik toşlari",
    accentHex: "#FDE047",
    frameBg: "linear-gradient(145deg, #27201A 0%, #0B0908 35%, #3B2D12 70%, #14110F 100%)",
    frameBorder: "#FDE047",
    frameShadow: "0 26px 60px rgba(0,0,0,0.82), 0 0 40px rgba(250,204,21,0.28), inset 0 1px 0 rgba(254,240,138,0.65)",
    lightSquare: "#F7ECD0",
    darkSquare: "#26201B",
    lightSquareAlt: "#EFE0B8",
    darkSquareAlt: "#1C1713",
    checkerLightSquare: "#F9F0D8",
    checkerDarkSquare: "#1E1915",
    lastMoveOverlay: "rgba(253, 224, 71, 0.35)",
    selectedBorder: "#FDE047",
    coordLight: "#574119",
    coordDark: "#FDE047",
    whitePieceFill: "#FFFDF2",
    whitePieceStroke: "#713F12",
    whitePieceAccent: "#FACC15",
    blackPieceFill: "#14110F",
    blackPieceStroke: "#D4AF37",
    blackPieceAccent: "#FDE047",
    pieceGlow: "0 4px 14px rgba(250,204,21,0.45)",
  },
];

export function getArenaRankByRating(rating: number): ArenaRankTheme {
  const safe = Number.isFinite(rating) ? rating : ARENA_DEFAULT_RATING;
  for (let i = ARENA_RANK_TIERS.length - 1; i >= 0; i--) {
    if (safe >= ARENA_RANK_TIERS[i].minRating) {
      return ARENA_RANK_TIERS[i];
    }
  }
  return ARENA_RANK_TIERS[0];
}

export function getArenaNextRankProgress(rating: number): {
  current: ArenaRankTheme;
  next: ArenaRankTheme | null;
  progressPct: number;
  pointsNeeded: number;
} {
  const current = getArenaRankByRating(rating);
  const idx = ARENA_RANK_TIERS.findIndex((t) => t.id === current.id);
  const next = idx >= 0 && idx < ARENA_RANK_TIERS.length - 1 ? ARENA_RANK_TIERS[idx + 1] : null;
  if (!next) {
    return { current, next: null, progressPct: 100, pointsNeeded: 0 };
  }
  const span = Math.max(1, next.minRating - current.minRating);
  const gained = Math.max(0, rating - current.minRating);
  return {
    current,
    next,
    progressPct: Math.max(0, Math.min(100, Math.round((gained / span) * 100))),
    pointsNeeded: Math.max(0, next.minRating - rating),
  };
}

export function normalizeTimeControlMin(raw: unknown): ArenaTimeControlMin {
  const n = Number(raw);
  if (n === 10 || n === 15 || n === 20 || n === 25) return n;
  return 10;
}

export function computeArenaEloDelta(params: {
  whiteRating: number;
  blackRating: number;
  winnerColor: "w" | "b" | "draw";
  isBotMatch?: boolean;
}): { w: number; b: number } {
  const k = params.isBotMatch ? 28 : 32;
  const expectedW = 1 / (1 + Math.pow(10, (params.blackRating - params.whiteRating) / 400));
  const scoreW = params.winnerColor === "w" ? 1 : params.winnerColor === "b" ? 0 : 0.5;
  let deltaW = Math.round(k * (scoreW - expectedW));
  if (params.winnerColor === "w" && deltaW < 8) deltaW = 8;
  if (params.winnerColor === "b" && deltaW > -8) deltaW = -8;
  if (params.winnerColor === "draw" && params.isBotMatch) {
    deltaW = 2;
  }
  return { w: deltaW, b: -deltaW };
}

export function formatClockMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSec = Math.ceil(safe / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
