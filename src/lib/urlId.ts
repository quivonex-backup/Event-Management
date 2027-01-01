const SALT = 0x5f3759df;

/**
 * Obfuscates a numeric ID into a URL-safe token (e.g. 28 -> "ek_...").
 */
export function encodeListingId(id: number | string): string {
  const num = Number(id);
  if (!Number.isFinite(num) || num <= 0) return String(id);
  const mixed = (Math.floor(num) ^ SALT) >>> 0;
  const raw = `ek:${mixed.toString(36)}`;
  return "ek_" + btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Decodes an obfuscated URL token back to a numeric ID.
 * Falls back to plain numeric IDs so existing links/bookmarks continue to work.
 */
export function decodeListingId(token: string | undefined): number {
  if (!token) return 0;
  if (/^\d+$/.test(token)) return Number(token);
  if (token.startsWith("ek_")) {
    try {
      const b64 = token.slice(3).replace(/-/g, "+").replace(/_/g, "/");
      const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      const raw = atob(padded);
      if (raw.startsWith("ek:")) {
        const mixed = parseInt(raw.slice(3), 36);
        const id = (mixed ^ SALT) >>> 0;
        if (Number.isFinite(id) && id > 0) return id;
      }
    } catch {
      return 0;
    }
  }
  return 0;
}
