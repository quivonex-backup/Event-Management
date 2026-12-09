import { getApiUrl } from "./config";
import {
  getAccessToken,
  type SessionType,
} from "./tokenStorage.web";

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

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  session?: SessionType;
  signal?: AbortSignal;
};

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

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = getApiUrl(path);

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (/^https?:\/\/[^/]+\.ngrok-free\.dev(?:\/|$)/i.test(url)) {
    headers["ngrok-skip-browser-warning"] = "true";
  }

  if (options.session) {
    const accessToken = await getAccessToken(options.session);

    if (!accessToken) {
      throw new ApiError("Please log in to continue.", 401);
    }

    headers.Authorization = `Bearer ${accessToken}`;
  }

  let body: string | FormData | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  let responseText: string;

  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body,
      signal: options.signal,
    });

    responseText = await response.text();
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    throw new ApiError(
      "Could not connect. Check your connection and try again.",
      0,
    );
  }

  let data: unknown = null;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new ApiError(
        "The service returned an unexpected response. Please try again.",
        response.status,
      );
    }
  }

  if (!response.ok) {
    const messages = [...new Set(collectMessages(data))];

    throw new ApiError(
      messages.join(" ") || "The request could not be completed.",
      response.status,
      data,
    );
  }

  return data as T;
}