const PLACEHOLDER_START = "\uE000";
const PLACEHOLDER_END = "\uE001";

const PROTECTED_TECH_WORDS_REGEX =
  /\b(?:ChatGPT|Gemini|CINEROVA|Telegram|Instagram|TikTok|YouTube|WhatsApp|Facebook|Unauthorized|RESOURCE_EXHAUSTED|DUPLICATE_EPISODE_SLOT|category_buttons|direct_upload|smart_auto|reply_keyboard|inline_start|skipWelcomeBanner|hiddenReplyButtons|buttonOverrides|movieAddFlow|autoGroupPartsByTitle|startButtonText|mainMenuHeader|customModules|bot_architecture|recommendedCodes|webhook|polling|flash-lite|hydrogen|kill-switch|snapshot|Dashboard|YouTube)\b/gi;

const TECHNICAL_CODE_INNER_REGEX =
  /(?:[{}[\]=_/@#]|https?:\/\/|\b(?:pay|vip|err|rep|bot|adm|cat|page|movie|team|settings)-[a-z0-9-]+|\b(?:cat|page|adm|movie|ep|watch|fav|cbtn|mybot):|^[A-Z0-9_-]{3,}$|^\d[\d\s·•-]*$)/i;

/**
 * Normalizes New Uzbek (Ş/ş, Ç/ç, Ö/ö, Ğ/ğ), 1995 Uzbek (O‘/o‘, G‘/g‘, Sh/sh, Ch/ch),
 * and ASCII approximations (o', g', sh, ch) into a single canonical lowercase form for matching.
 */
export function normalizeUzbekForMatch(text: string): string {
  if (!text) return "";
  return text
    .replace(/[ıİ]/g, "i")
    .replace(/[ÖöŌōÕõ]/g, "o")
    .replace(/[Ğğ]/g, "g")
    .replace(/[ŞşȘș]/g, "sh")
    .replace(/[Çç]/g, "ch")
    .replace(/([OoGg])[‘'ʻʼ`’]/g, "$1")
    .replace(/[’ʼ‘ʻ'`]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function convertUzbekSegment(seg: string): string {
  return (
    seg
      // 1995 O‘ / o‘ / Ō / Õ -> Ö / ö (preserve tutuq ’ U+2019 & ʼ U+02BC!)
      .replace(/O[‘ʻ]|Ō|Õ/g, "Ö")
      .replace(/o[‘ʻ]|ō|õ/g, "ö")
      // 1995 G‘ / g‘ -> Ğ / ğ
      .replace(/G[‘ʻ]/g, "Ğ")
      .replace(/g[‘ʻ]/g, "ğ")
      // Fallback ASCII apostrophe after o/g when clearly Uzbek o'/g' (not tutuq words like mo'tabar)
      .replace(/\b(?!mo'tabar|Mo'tabar)([Oo])'(?=[a-zA-ZöÖğĞşŞçÇ])/g, (_, ch: string) =>
        ch === "O" ? "Ö" : "ö"
      )
      .replace(/([Gg])'(?=[a-zA-ZöÖğĞşŞçÇ])/g, (_, ch: string) =>
        ch === "G" ? "Ğ" : "ğ"
      )
      // Digraphs SH / Sh / sh -> Ş / ş (also normalize accidental Ș/ș -> Ş/ş)
      .replace(/SH(?=[A-ZÖĞŞÇ\s.,!?:;)"'»\-–—]|$)/g, "Ş")
      .replace(/Sh/g, "Ş")
      .replace(/sh/g, "ş")
      .replace(/Ș/g, "Ş")
      .replace(/ș/g, "ş")
      // Digraphs CH / Ch / ch -> Ç / ç
      .replace(/CH(?=[A-ZÖĞŞÇ\s.,!?:;)"'»\-–—]|$)/g, "Ç")
      .replace(/Ch/g, "Ç")
      .replace(/ch/g, "ç")
  );
}

/**
 * Converts Uzbek 1995 Latin text into New-Edition Uzbek Latin (Ö ö, Ğ ğ, Ş ş, Ç ç, ’),
 * while strictly protecting HTML tags/entities, URLs, slash commands, @mentions, #codes,
 * technical identifiers inside <code>...</code>, and optional explicit literals (e.g. movie titles).
 */
export function toNewUzbek(
  text: string,
  protectedLiterals: string[] = []
): string {
  if (!text) return text;

  const stash: string[] = [];
  const hold = (match: string): string => {
    const idx = stash.length;
    stash.push(match);
    return `${PLACEHOLDER_START}${idx}${PLACEHOLDER_END}`;
  };

  let working = text;

  // 1. Protect caller-supplied literals (e.g. exact movie titles, bot names, user names)
  const uniqueLiterals = Array.from(
    new Set(
      protectedLiterals
        .map((s) => s?.trim())
        .filter((s): s is string => Boolean(s) && s.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (uniqueLiterals.length > 0) {
    const litRe = new RegExp(uniqueLiterals.map(escapeRegExp).join("|"), "g");
    working = working.replace(litRe, hold);
  }

  // 2. Protect technical <code>...</code> or <pre>...</pre> values (IDs, commands, slugs, JSON)
  working = working.replace(
    /<(code|pre)>([\s\S]*?)<\/\1>/gi,
    (full, _tag: string, inner: string) => {
      if (TECHNICAL_CODE_INNER_REGEX.test(inner.trim())) {
        return hold(full);
      }
      return full;
    }
  );

  // 3. Protect URLs, Telegram links, slash commands, @handles, #codes, and redacted markers
  working = working.replace(
    /https?:\/\/[^\s<>"')\]]+|t\.me\/[^\s<>"')\]]+|\[REDACTED_[A-Z_]+\]|@[A-Za-z0-9_.]{3,}|(?<=^|[\s(«"'>])\/[a-zA-Z][a-zA-Z0-9_@]{1,40}|#[A-Za-z0-9_-]{1,24}/g,
    hold
  );

  // 4. Protect HTML tags & entities
  working = working.replace(/<\/?[a-zA-Z][^>]*>|&[a-zA-Z0-9#]+;/g, hold);

  // 5. Protect known technical & English tokens
  working = working.replace(PROTECTED_TECH_WORDS_REGEX, hold);

  // 6. Convert remaining Uzbek text
  working = convertUzbekSegment(working);

  // 7. Restore protected spans cleanly (handles nested placeholders too)
  let guard = 0;
  while (working.includes(PLACEHOLDER_START) && guard < 5) {
    working = working.replace(
      /\uE000(\d+)\uE001/g,
      (_, idxStr: string) => stash[Number(idxStr)] ?? ""
    );
    guard += 1;
  }

  return working;
}

/**
 * Strips raw Markdown tokens (**, ****, __, `, ```, ###) that break inside Telegram HTML messages,
 * while strictly protecting URLs and Telegram links.
 */
export function stripMarkdownArtifacts(text: string): string {
  if (!text) return text;
  const stash: string[] = [];
  const hold = (match: string): string => {
    const idx = stash.length;
    stash.push(match);
    return `${PLACEHOLDER_START}MD${idx}${PLACEHOLDER_END}`;
  };

  let out = text.replace(/https?:\/\/[^\s<>"')\]]+|t\.me\/[^\s<>"')\]]+/g, hold);
  out = out
    .replace(/```[a-zA-Z0-9_-]*\n?/g, "")
    .replace(/```/g, "")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/`+/g, "")
    .replace(/\*{2,}/g, "")
    .replace(/(^|[\s(«"'])\*([^*\n]{1,160}?)\*(?=[\s).,!?:;»"']|$)/gm, "$1$2")
    .replace(/_{2,}/g, "")
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "");

  let guard = 0;
  while (out.includes(PLACEHOLDER_START) && guard < 5) {
    out = out.replace(
      /\uE000MD(\d+)\uE001/g,
      (_, idxStr: string) => stash[Number(idxStr)] ?? ""
    );
    guard += 1;
  }
  return out;
}

export function toNewUzbekTelegramHtml(
  html: string,
  protectedLiterals: string[] = []
): string {
  return toNewUzbek(stripMarkdownArtifacts(html), protectedLiterals);
}

