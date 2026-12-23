export type CommandCategory = "Asosiy" | "Maxfiy" | "Boşqaruv" | "Yordam";

export interface PublicBotCommand {
  command: string;
  category: CommandCategory;
  purpose: string;
  access: string;
}

/**
 * Canonical public registry of bot commands.
 * STRICT RULE: Founder-only commands are intentionally excluded and must never appear here.
 */
export const PUBLIC_BOT_COMMANDS: PublicBotCommand[] = [
  {
    command: "/start",
    category: "Asosiy",
    purpose: "Botni işga tuşiriş va asosiy menyuni oçiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/menu",
    category: "Asosiy",
    purpose: "Asosiy katalog va bölimlar menyusiga qaytiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/katalog",
    category: "Asosiy",
    purpose: "Kinolar, seriallar, multfilmlar va bölimlar katalogini oçiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/search",
    category: "Asosiy",
    purpose: "Film nomi yoki kodi böyiça tezkor qidiriş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/sevimlilar",
    category: "Asosiy",
    purpose: "Saqlangan sevimli filmlar röyxatini köriş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/tarix",
    category: "Asosiy",
    purpose: "Oxirgi körilgan filmlar va qismlar tarixini oçiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/profil",
    category: "Asosiy",
    purpose: "Şaxsiy profil, ID, obuna holati va referal statistikasini köriş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/premium",
    category: "Asosiy",
    purpose: "Premium va VIP tariflarni köriş hamda obuna sotib oliş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/konkurs",
    category: "Asosiy",
    purpose: "Oylik konkurs şartlari, reyting va qatnaşiş oynasini oçiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/maxfiy",
    category: "Maxfiy",
    purpose:
      "Yaşirilgan q-kodli maxfiy katalogga kiriş (Free: 5 ta kiriş, 5/kun qidiruv · Premium: çeksiz kiriş, 50/kun · VIP: çeksiz kiriş, 250/kun · 25 daqiqada avtomatik yopiladi)",
    access: "Barcha (tasdiqlaş bilan)",
  },
  {
    command: "/ai",
    category: "Yordam",
    purpose: "AI yordamçi bilan savol-javob, kino tavsiyasi va qidiruv",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/mybot",
    category: "Yordam",
    purpose: "Özingiz yaratgan şaxsiy botlarni boşqariş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/buyruqlar",
    category: "Yordam",
    purpose: "Uşbu buyruqlar jadvali va ularning vazifalarini köriş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/id",
    category: "Yordam",
    purpose: "Özingiz yoki istalgan profil / @username / forward xabar orqali Telegram ID raqamini topiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/oyin",
    category: "Asosiy",
    purpose: "Onlayn Şaxmat va Şaşka öyinlari hamda döstlar/tasodifiy raqib bilan bellashuv",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/chat",
    category: "Asosiy",
    purpose: "Ommaviy va şaxsiy (liçka) çat: stiker, rasm, a’zolar röyxati va takliflar (48 soatda tozalanadi)",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/top",
    category: "Asosiy",
    purpose: "Rasm/skrinşot yoki video parça orqali aniq kino yoki serial nomini topiş",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/help",
    category: "Yordam",
    purpose: "Botdan foydalaniş böyiça qisqa yörignoma va aloqa",
    access: "Barcha foydalanuvçilar",
  },
  {
    command: "/admin",
    category: "Boşqaruv",
    purpose: "Telegram içidagi admin boşqaruv panelini oçiş",
    access: "Admin / Owner",
  },
  {
    command: "/add",
    category: "Boşqaruv",
    purpose: "Admin aloqa havolasini (@username) profilga biriktiriş",
    access: "Admin / Owner",
  },
  {
    command: "/stat",
    category: "Boşqaruv",
    purpose: "Foydalanuvçilar, kinolar va tölovlar statistikasini köriş",
    access: "Admin / Owner",
  },
  {
    command: "/reklama",
    category: "Boşqaruv",
    purpose: "Foydalanuvçilar, kanallar yoki botlarga xabar yuboriş oynasi",
    access: "Admin / Owner",
  },
  {
    command: "/sozlash",
    category: "Boşqaruv",
    purpose: "AI Arxitektor yordamida bot sozlamalarini yangilaş",
    access: "Owner",
  },
];
