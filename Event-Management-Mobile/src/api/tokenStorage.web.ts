export type SessionType = "user" | "admin";

export type AuthTokens = {
  access: string;
  refresh: string;
};

const tokenKeys: Record<SessionType, string> = {
  user: "event-management.user.tokens",
  admin: "event-management.admin.tokens",
};

function isAuthTokens(value: unknown): value is AuthTokens {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const tokens = value as Record<string, unknown>;

  return (
    typeof tokens.access === "string" &&
    tokens.access.length > 0 &&
    typeof tokens.refresh === "string" &&
    tokens.refresh.length > 0
  );
}

export async function saveTokens(
  tokens: AuthTokens,
  sessionType: SessionType = "user",
): Promise<void> {
  if (!isAuthTokens(tokens)) {
    throw new Error("The login service returned invalid tokens.");
  }

  window.sessionStorage.setItem(
    tokenKeys[sessionType],
    JSON.stringify({
      access: tokens.access,
      refresh: tokens.refresh,
    }),
  );
}

export async function getTokens(
  sessionType: SessionType = "user",
): Promise<AuthTokens | null> {
  const stored = window.sessionStorage.getItem(tokenKeys[sessionType]);

  if (!stored) return null;

  let parsed: unknown;

  try {
    parsed = JSON.parse(stored);
  } catch {
    await clearTokens(sessionType);
    return null;
  }

  if (!isAuthTokens(parsed)) {
    await clearTokens(sessionType);
    return null;
  }

  return parsed;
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
  window.sessionStorage.removeItem(tokenKeys[sessionType]);
}