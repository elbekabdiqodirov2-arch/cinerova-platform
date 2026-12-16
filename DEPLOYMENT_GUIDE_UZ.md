# CINEROVA — Ishga tushirish va Foydalanish Qo‘llanmasi

Ushbu qo‘llanma **CINEROVA • Premium Kino** platformasini Windows 11 va Linux (Ubuntu/Debian) muhitlarida ishga tushirish, muhit o‘zgaruvchilarini sozlash, SQLite ma’lumotlar bazasini saqlash va Telegram / Gemini AI integratsiyalarini ulash tartibini tushuntiradi.

---

## 1. Tizim talablari

- **Node.js:** `v22.0.0` yoki undan yuqori (`node:sqlite` ichki drayveri uchun majburiy)
- **npm:** `v10+`
- **Telegram Bot Token:** `@BotFather` orqali olingan asosiy bot tokeni
- **Gemini API Key:** Google AI Studio orqali olingan Gemini API kaliti (ixtiyoriy — kalit kiritilmasa, deterministik oflayn zaxira rejimi ishlaydi)

---

## 2. Muhit o‘zgaruvchilari (`.env` konfiguratsiyasi)

Loyiha ildiz papkasida `.env` faylini yarating (yoki `.env.example` dan nusxa oling):

```env
# Asosiy Telegram bot tokeni (@BotFather dan)
BOT_TOKEN=1234567890:AAH...

# Platforma egasi (Founder) ning doimiy Telegram ID si (o‘zgarmas)
FOUNDER_ID=8744954482
OWNER_ID=8744954482

# Google Gemini AI API kaliti (AI katalog yordamchisi va boshqaruv buyruqlari uchun)
GEMINI_API_KEY=AIza...

# Shaxsiy bot tokenlarini shifrlash kaliti (kamida 32 belgili maxfiy satr)
ENCRYPTION_KEY=cinerova_maxfiy_shifrlash_kaliti_32_belgi

# Server tashqi manzili (ixtiyoriy; webhook rejimi uchun https:// manzil)
APP_URL=https://sizning-domeningiz.uz

# SQLite ma'lumotlar bazasi joylashuvi (standart: database/cinerova.db)
DATABASE_PATH=database/cinerova.db
```

### Tashqi API va tokenlar haqida izoh:
- **`BOT_TOKEN`**: Telegram bilan jonli ulanish (`long-polling` yoki `webhook`) uchun shart. Busiz faqat veb boshqaruv paneli va simulyator ishlaydi.
- **`FOUNDER_ID`** (yoki `OWNER_ID`): Ushbu Telegram ID ga ega foydalanuvchi har doim **Founder** maqomiga ega bo‘ladi. Hech qanday AI buyrug‘i, Admin yoki Owner uni lavozimidan tushira olmaydi.
- **`GEMINI_API_KEY`**: Tabiiy tildagi kino qidiruvi, imlo tuzatish tavsiyasi, katalog auditi va xatolarni AI tahlil qilish uchun ishlatiladi. Kalit bo‘lmagan holatda tizim xavfsiz deterministik rejimda ishlaydi.

---

## 3. Linux (Ubuntu / Debian) da ishga tushirish

```bash
# 1. Node.js 22+ mavjudligini tekshirish
node -v

# 2. Bog‘liqliklarni o‘rnatish
npm install

# 3. Ishlab chiqarish (production) build yaratish
npm run build

# 4. Avtomatik testlarni ishga tushirish
npm test

# 5. Serverni ishga tushirish (3000-portda)
npm start
```

Doimiy fon rejimida ishlatish uchun `pm2` tavsiya etiladi:

```bash
npm install -g pm2
pm2 start "npm start" --name cinerova
pm2 save
```

---

## 4. Windows 11 da ishga tushirish (PowerShell)

```powershell
# 1. Node.js 22+ ni tekshirish
node -v

# 2. Kutubxonalarni o‘rnatish
npm install

# 3. .env faylini yaratib, yuqoridagi kalitlarni kiritish
Copy-Item .env.example .env

# 4. Testlarni tekshirish va loyihani yig‘ish
npm test
npm run build

# 5. Platformani ishga tushirish
npm start
```

Server ishga tushgandan so‘ng brauzerda `http://localhost:3000` manzilini oching.

---

## 5. Ma’lumotlar bazasi va Xavfsizlik

- Barcha ma’lumotlar **`database/cinerova.db`** (SQLite WAL rejimida) faylida saqlanadi va qayta ishga tushirishlarda yo‘qolmaydi.
- Shaxsiy botlarning tokenlari bazada **AES-256-GCM** bilan shifrlangan holda saqlanadi, log va xatoliklarga esa `redactSecrets` filtri orqali tushmaydi.
- Tizim xatolari, Admin/Owner faoliyatlari va kunlik hisobotlar avtomatik ravishda `FOUNDER_ID` ga Telegram orqali yuboriladi.
- Serial qismlari `(movie_id, season, episode_number)` bo‘yicha noyob indeks bilan himoyalangan — bir joyga tasodifiy dublikat qism tushishi SQLite darajasida bloklanadi.

---

## 6. Telegram Bot Asosiy Buyruqlari

- `/start` — Kutib olish va «🚀 Boshlash» tugmasi
- `/ai` — Yagona AI Yordamchi va (xodimlar uchun) AI Boshqaruv rejimi
- `/admin` — Founder / Owner / Admin boshqaruv paneli (statistika, tezkor kino/serial qo‘shish, bo‘shliqlar tahlili, kunlik hisobot, xatolar)
- `/jadval` — Vakolatli xodimlar uchun kino kodlari jadvali
- `/cancel` — Faol kiritish jarayonini bekor qilish
