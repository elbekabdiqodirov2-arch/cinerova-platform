import crypto from "crypto";

const HIDDEN_MANAGE_SECRET =
  process.env.ENCRYPTION_KEY?.trim() ||
  process.env.WEBHOOK_SECRET?.trim() ||
  crypto.randomBytes(32).toString("hex");

interface HiddenManagePayload {
  uid: number;
  name: string;
  exp: number;
}

/**
 * Signs a short-lived (6-hour) token delivered exclusively in a verified staff
 * member's private Telegram DM so /maxfiy management works even in external browsers.
 */
export function signHiddenManageToken(uid: number, name = "Xodim"): string {
  const payload: HiddenManagePayload = {
    uid: Math.floor(uid),
    name: (name || "Xodim").slice(0, 64),
    exp: Date.now() + 6 * 3600_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", HIDDEN_MANAGE_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyHiddenManageToken(
  token: string | undefined | null
): HiddenManagePayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".", 2);
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", HIDDEN_MANAGE_SECRET)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as HiddenManagePayload;
    if (
      !parsed ||
      typeof parsed.uid !== "number" ||
      !Number.isFinite(parsed.uid) ||
      parsed.uid <= 0 ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Verifies Telegram WebApp initData signature using Telegram's official WebAppData HMAC-SHA256 spec.
 * Returns the verified Telegram user { id, firstName } if valid and not older than 24 hours.
 */
export function verifyTelegramWebAppInitData(
  rawInitData: string | undefined | null,
  botTokens: string[]
): { id: number; firstName: string } | null {
  const raw = (rawInitData || "").trim();
  if (!raw || botTokens.length === 0) return null;
  const params = new URLSearchParams(raw);
  const receivedHash = params.get("hash");
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) return null;

  const authDate = Number(params.get("auth_date") || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > 86400) {
    return null;
  }

  const pairs: string[] = [];
  for (const [k, v] of params.entries()) {
    if (k === "hash") continue;
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const recBuf = Buffer.from(receivedHash.toLowerCase(), "hex");
  for (const token of botTokens) {
    if (!token) continue;
    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(token)
      .digest();
    const calcBuf = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest();
    if (recBuf.length === calcBuf.length && crypto.timingSafeEqual(recBuf, calcBuf)) {
      const userJson = params.get("user");
      if (!userJson) return null;
      try {
        const user = JSON.parse(userJson) as { id?: number; first_name?: string };
        if (typeof user.id === "number" && Number.isFinite(user.id) && user.id > 0) {
          return { id: Math.floor(user.id), firstName: (user.first_name || "Xodim").slice(0, 64) };
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}
