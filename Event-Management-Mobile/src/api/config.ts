const configuredUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

export function getApiBaseUrl(): string {
  if (!configuredUrl) {
    throw new Error("The API address has not been configured.");
  }

  return configuredUrl.replace(/\/+$/, "");
}

export function getApiUrl(path: string): string {
  return `${getApiBaseUrl()}/${path.replace(/^\/+/, "")}`;
}