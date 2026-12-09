import * as SecureStore from "expo-secure-store";

export type SessionType = "user" | "admin";

export type AuthTokens = {
  access: string;
  refresh: string;
};

const STORAGE_KEYS: Record<SessionType, string> = {
  user: "ek_user_tokens",
  admin: "ek_admin_tokens",
};

export async function saveTokens(
  tokens: AuthTokens,
  sessionType: SessionType = "user",
): Promise<void> {
  await SecureStore.setItemAsync(
    STORAGE_KEYS[sessionType],
    JSON.stringify(tokens),
  );
}

export async function getTokens(
  sessionType: SessionType = "user",
): Promise<AuthTokens | null> {
  const raw = await SecureStore.getItemAsync(STORAGE_KEYS[sessionType]);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AuthTokens> | null;
    if (
      parsed &&
      typeof parsed.access === "string" &&
      typeof parsed.refresh === "string"
    ) {
      return {
        access: parsed.access,
        refresh: parsed.refresh,
      };
    }
  } catch {
    // Ignore malformed stored token payloads and treat the session as signed out.
  }

  return null;
}

export async function getAccessToken(
  sessionType: SessionType = "user",
): Promise<string | null> {
  const tokens = await getTokens(sessionType);
  return tokens?.access ?? null;
}

export async function clearTokens(
  sessionType: SessionType = "user",
): Promise<void> {
  await SecureStore.deleteItemAsync(STORAGE_KEYS[sessionType]);
}
