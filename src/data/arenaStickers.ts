export type StickerCategory = "reactions" | "cinema" | "games" | "greetings";

export interface ArenaSticker {
  id: string;
  category: StickerCategory;
  emoji: string;
  label: string;
  bg: string;
  accent: string;
}

export const STICKER_CATEGORIES: Array<{ id: StickerCategory; label: string }> = [
  { id: "greetings", label: "Salom" },
  { id: "reactions", label: "Reaksiya" },
  { id: "games", label: "Öyin" },
  { id: "cinema", label: "Kino" },
];

export const ARENA_STICKERS: ArenaSticker[] = [
  // Greetings
  { id: "hi_wave", category: "greetings", emoji: "👋", label: "Salom!", bg: "#1E3A8A", accent: "#60A5FA" },
  { id: "hi_handshake", category: "greetings", emoji: "🤝", label: "Yaxşi öyin!", bg: "#065F46", accent: "#34D399" },
  { id: "hi_respect", category: "greetings", emoji: "🫡", label: "Hurmat!", bg: "#312E81", accent: "#A5B4FC" },
  { id: "hi_welcome", category: "greetings", emoji: "✨", label: "Xuş kelibsiz", bg: "#581C87", accent: "#C084FC" },
  { id: "hi_coffee", category: "greetings", emoji: "☕", label: "Qahva + öyin", bg: "#451A03", accent: "#F59E0B" },
  { id: "hi_night", category: "greetings", emoji: "🌙", label: "Xayrli tun", bg: "#0F172A", accent: "#93C5FD" },
  { id: "hi_star", category: "greetings", emoji: "🌟", label: "Ajoyib!", bg: "#713F12", accent: "#FDE047" },
  { id: "hi_bye", category: "greetings", emoji: "✌️", label: "Körüşgunça", bg: "#134E4A", accent: "#2DD4BF" },

  // Reactions
  { id: "rx_laugh", category: "reactions", emoji: "😂", label: "Ha-ha!", bg: "#7C2D12", accent: "#FB923C" },
  { id: "rx_fire", category: "reactions", emoji: "🔥", label: "Öt!", bg: "#7F1D1D", accent: "#F87171" },
  { id: "rx_clap", category: "reactions", emoji: "👏", label: "Ofarin!", bg: "#064E3B", accent: "#4ADE80" },
  { id: "rx_wow", category: "reactions", emoji: "🤯", label: "Vau!", bg: "#4C1D95", accent: "#A78BFA" },
  { id: "rx_cool", category: "reactions", emoji: "😎", label: "Zör!", bg: "#0C4A6E", accent: "#38BDF8" },
  { id: "rx_think", category: "reactions", emoji: "🤔", label: "Öylayapman...", bg: "#334155", accent: "#CBD5E1" },
  { id: "rx_sad", category: "reactions", emoji: "😅", label: "Xato böldi", bg: "#1E293B", accent: "#94A3B8" },
  { id: "rx_heart", category: "reactions", emoji: "❤️", label: "Rahmat!", bg: "#881337", accent: "#FB7185" },

  // Games
  { id: "gm_king", category: "games", emoji: "♔", label: "Şoh!", bg: "#1E3A8A", accent: "#FBBF24" },
  { id: "gm_queen", category: "games", emoji: "♛", label: "Damka!", bg: "#581C87", accent: "#FDE68A" },
  { id: "gm_knight", category: "games", emoji: "♞", label: "Zör yuriş!", bg: "#065F46", accent: "#6EE7B7" },
  { id: "gm_trophy", category: "games", emoji: "🏆", label: "Ğalaba!", bg: "#78350F", accent: "#FCD34D" },
  { id: "gm_target", category: "games", emoji: "🎯", label: "Aniq!", bg: "#7F1D1D", accent: "#FCA5A5" },
  { id: "gm_sword", category: "games", emoji: "⚔️", label: "Revanş?", bg: "#1E293B", accent: "#F97316" },
  { id: "gm_dice", category: "games", emoji: "🎲", label: "Öynaymizmi?", bg: "#0F766E", accent: "#5EEAD4" },
  { id: "gm_clock", category: "games", emoji: "⏳", label: "Sizning navbat", bg: "#312E81", accent: "#93C5FD" },

  // Cinema
  { id: "cn_film", category: "cinema", emoji: "🎬", label: "Kino vaqti!", bg: "#1E1B4B", accent: "#818CF8" },
  { id: "cn_popcorn", category: "cinema", emoji: "🍿", label: "Popkorn tayyor", bg: "#7C2D12", accent: "#FDBA74" },
  { id: "cn_ticket", category: "cinema", emoji: "🎟️", label: "Premyera!", bg: "#831843", accent: "#F9A8D4" },
  { id: "cn_camera", category: "cinema", emoji: "🎥", label: "Şedevr!", bg: "#0F172A", accent: "#38BDF8" },
  { id: "cn_mask", category: "cinema", emoji: "🎭", label: "Drama", bg: "#4C1D95", accent: "#DDD6FE" },
  { id: "cn_boom", category: "cinema", emoji: "💥", label: "Ekşn!", bg: "#7F1D1D", accent: "#FBBF24" },
  { id: "cn_eyes", category: "cinema", emoji: "👀", label: "Tavsiya bering", bg: "#1E293B", accent: "#60A5FA" },
  { id: "cn_top", category: "cinema", emoji: "🥇", label: "10/10 kino", bg: "#713F12", accent: "#FDE047" },
];

export function findArenaSticker(id: string | null | undefined): ArenaSticker | null {
  if (!id) return null;
  return ARENA_STICKERS.find((s) => s.id === id) || null;
}
