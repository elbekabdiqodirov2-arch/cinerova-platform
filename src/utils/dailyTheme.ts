import { resolveDailyAtmosphere } from "./atmosphere";

export interface DailyPalette {
  nameUz: string;
  baseBg: string;
  baseBorder: string;
  baseText: string;
  selectedBg: string;
  selectedBorder: string;
  selectedText: string;
}

/**
 * Full-spectrum daily-rotating cohesive palettes for web Mini Apps.
 * Every button on the screen shares ONE unified base color per day,
 * and the selected/active button stands out in a distinct daily accent color
 * (zarğaldoq, oq, binafşa, oç moviy, zumrad, oltin, feruza, etc.).
 */
export const DAILY_WEB_PALETTES: DailyPalette[] = [
  { nameUz: "Kök + Zarğaldoq", baseBg: "#1D4ED8", baseBorder: "#2563EB", baseText: "#FFFFFF", selectedBg: "#EA580C", selectedBorder: "#FB923C", selectedText: "#FFFFFF" },
  { nameUz: "Zumrad + Oq", baseBg: "#047857", baseBorder: "#10B981", baseText: "#FFFFFF", selectedBg: "#F8FAFC", selectedBorder: "#FFFFFF", selectedText: "#0F172A" },
  { nameUz: "Binafşa + Oç moviy", baseBg: "#6D28D9", baseBorder: "#8B5CF6", baseText: "#FFFFFF", selectedBg: "#38BDF8", selectedBorder: "#7DD3FC", selectedText: "#082F49" },
  { nameUz: "Oç moviy + Zarğaldoq", baseBg: "#0284C7", baseBorder: "#38BDF8", baseText: "#FFFFFF", selectedBg: "#F97316", selectedBorder: "#FDBA74", selectedText: "#FFFFFF" },
  { nameUz: "Indigo + Oq", baseBg: "#4338CA", baseBorder: "#6366F1", baseText: "#FFFFFF", selectedBg: "#FFFFFF", selectedBorder: "#E2E8F0", selectedText: "#1E1B4B" },
  { nameUz: "Feruza + Binafşa", baseBg: "#0F766E", baseBorder: "#14B8A6", baseText: "#FFFFFF", selectedBg: "#A855F7", selectedBorder: "#C084FC", selectedText: "#FFFFFF" },
  { nameUz: "Qoramtir kök + Oç moviy", baseBg: "#1E3A8A", baseBorder: "#3B82F6", baseText: "#FFFFFF", selectedBg: "#7DD3FC", selectedBorder: "#BAE6FD", selectedText: "#0C4A6E" },
  { nameUz: "Zarğaldoq + Oq", baseBg: "#C2410C", baseBorder: "#EA580C", baseText: "#FFFFFF", selectedBg: "#FFFFFF", selectedBorder: "#FED7AA", selectedText: "#7C2D12" },
  { nameUz: "Siyohrang + Oltin", baseBg: "#5B21B6", baseBorder: "#7C3AED", baseText: "#FFFFFF", selectedBg: "#F59E0B", selectedBorder: "#FCD34D", selectedText: "#451A03" },
  { nameUz: "Moviy + Binafşa", baseBg: "#2563EB", baseBorder: "#60A5FA", baseText: "#FFFFFF", selectedBg: "#9333EA", selectedBorder: "#C084FC", selectedText: "#FFFFFF" },
  { nameUz: "Yaşil + Oç moviy", baseBg: "#15803D", baseBorder: "#22C55E", baseText: "#FFFFFF", selectedBg: "#38BDF8", selectedBorder: "#7DD3FC", selectedText: "#082F49" },
  { nameUz: "Kulrang-kök + Zarğaldoq", baseBg: "#334155", baseBorder: "#475569", baseText: "#F8FAFC", selectedBg: "#F97316", selectedBorder: "#FB923C", selectedText: "#FFFFFF" },
];

export function getTashkentDay(dateMs: number = Date.now()): number {
  const tashkentDate = new Date(dateMs + 5 * 3600_000);
  return Math.max(1, Math.min(31, tashkentDate.getUTCDate()));
}

export function getDailyWebPalette(dateMs: number = Date.now()): DailyPalette {
  const atmosphere = resolveDailyAtmosphere(dateMs);
  if (atmosphere.holiday) {
    return {
      nameUz: atmosphere.palette.nameUz,
      baseBg: atmosphere.palette.buttonBaseBg,
      baseBorder: atmosphere.palette.buttonBaseBorder,
      baseText: atmosphere.palette.buttonBaseText,
      selectedBg: atmosphere.palette.buttonSelectedBg,
      selectedBorder: atmosphere.palette.buttonSelectedBorder,
      selectedText: atmosphere.palette.buttonSelectedText,
    };
  }
  const day = getTashkentDay(dateMs);
  return DAILY_WEB_PALETTES[(day - 1) % DAILY_WEB_PALETTES.length];
}
