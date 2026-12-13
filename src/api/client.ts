const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || "/api/v1"
).replace(/\/+$/, "");

const usesNgrok = /^https?:\/\/[^/]+\.ngrok-free\.dev(?:\/|$)/i.test(
  API_BASE_URL,
);

export const SESSION_KEYS = {
  user: "event-management.session",
} as const;

export type SessionType = keyof typeof SESSION_KEYS;

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(message: string, status: number, details: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function extractFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const details = error.details;
  if (typeof details !== "object" || details === null) return {};

  const record = details as Record<string, unknown>;
  const errorsObj =
    typeof record.errors === "object" && record.errors !== null
      ? (record.errors as Record<string, unknown>)
      : record;

  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(errorsObj)) {
    if (key === "message") continue;
    if (Array.isArray(value) && typeof value[0] === "string") {
      out[key] = value[0];
    } else if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

function collectMessages(value: unknown): string[] {
  if (typeof value === "string") return [value];

  if (Array.isArray(value)) {
    return value.flatMap(collectMessages);
  }

  if (typeof value === "object" && value !== null) {
    return Object.values(value).flatMap(collectMessages);
  }

  return [];
}

function readStoredSession(sessionType: SessionType): Record<string, unknown> | null {
  try {
    const stored = sessionStorage.getItem(SESSION_KEYS[sessionType]);
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function getAccessToken(sessionType: SessionType): string | null {
  const session = readStoredSession(sessionType);
  return typeof session?.access === "string" ? session.access : null;
}

function getRefreshToken(sessionType: SessionType): string | null {
  const session = readStoredSession(sessionType);
  return typeof session?.refresh === "string" ? session.refresh : null;
}

export const SESSION_EXPIRED_EVENT = "event-karya.session-expired";

const refreshLocks = new Map<string, Promise<string | null>>();

async function refreshSessionToken(sessionType: SessionType): Promise<string | null> {
  const refresh = getRefreshToken(sessionType);
  if (!refresh) return null;
  const existingLock = refreshLocks.get(refresh);
  if (existingLock) return existingLock;

  function expireSession() {
    if (getRefreshToken(sessionType) !== refresh) return;
    sessionStorage.removeItem(SESSION_KEYS[sessionType]);
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  const task = (async () => {
    const headers = new Headers({
      Accept: "application/json",
      "Content-Type": "application/json",
    });
    if (usesNgrok) headers.set("ngrok-skip-browser-warning", "true");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: "POST",
        headers,
        body: JSON.stringify({ refresh }),
      });
      if (!response.ok) {
        expireSession();
        return null;
      }
      const data = (await response.json()) as { access?: unknown; refresh?: unknown };
      if (typeof data.access !== "string" || !data.access) {
        expireSession();
        return null;
      }
      const existing = readStoredSession(sessionType);
      if (!existing || existing.refresh !== refresh) return null;
      sessionStorage.setItem(SESSION_KEYS[sessionType], JSON.stringify({
        ...existing,
        access: data.access,
        refresh: typeof data.refresh === "string" ? data.refresh : refresh,
      }));
      return data.access;
    } catch {
      expireSession();
      return null;
    } finally {
      refreshLocks.delete(refresh);
    }
  })();

  refreshLocks.set(refresh, task);
  return task;
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  session?: SessionType;
  signal?: AbortSignal;
};

async function executeFetch(
  normalizedPath: string,
  options: RequestOptions,
  overrideToken?: string | null,
): Promise<Response> {
  const headers = new Headers({
    Accept: "application/json",
  });

  if (usesNgrok) {
    headers.set("ngrok-skip-browser-warning", "true");
  }

  if (options.session) {
    const token = overrideToken ?? getAccessToken(options.session);
    if (!token) {
      throw new ApiError("Please log in to continue.", 401);
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  try {
    return await fetch(`${API_BASE_URL}/${normalizedPath}`, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    throw new ApiError("Could not connect. Please try again shortly.", 0);
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const normalizedPath = path.replace(/^\/+/, "");
  const requestSession = options.session ? readStoredSession(options.session) : null;
  let response = await executeFetch(normalizedPath, options);

  const isAuthBypass =
    normalizedPath.startsWith("auth/login") ||
    normalizedPath.startsWith("auth/token/refresh") ||
    normalizedPath.startsWith("auth/logout");

  if (response.status === 401 && options.session && !isAuthBypass) {
    const activeSession = readStoredSession(options.session);
    const requestUser = requestSession?.user as { id?: number } | undefined;
    const activeUser = activeSession?.user as { id?: number } | undefined;
    if (requestUser?.id && requestUser.id === activeUser?.id) {
      const refreshedAccess = requestSession?.access !== activeSession?.access
        ? getAccessToken(options.session)
        : await refreshSessionToken(options.session);
      if (refreshedAccess) response = await executeFetch(normalizedPath, options, refreshedAccess);
    }
  }

  const text = await response.text();
  let data: unknown = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      const isNgrokOffline = /ERR_NGROK_3200|ngrok/i.test(text);
      throw new ApiError(
        isNgrokOffline
          ? "Backend tunnel is offline (ERR_NGROK_3200). Update VITE_API_BASE_URL in .env to your active backend URL."
          : response.ok
            ? "The server returned an unexpected response."
            : "The request could not be completed. Please try again.",
        response.status,
      );
    }
  }

  if (!response.ok) {
    const record =
      typeof data === "object" && data !== null
        ? (data as Record<string, unknown>)
        : null;
    const directMessage =
      record && typeof record.message === "string" && record.message.trim()
        ? record.message.trim()
        : null;
    const messages = [...new Set(collectMessages(data))];

    throw new ApiError(
      directMessage ||
        messages.join(" ") ||
        "The request could not be completed.",
      response.status,
      data,
    );
  }

  return data as T;
}
