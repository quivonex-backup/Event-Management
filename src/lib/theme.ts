export const THEME_STORAGE_KEY = "event-management.theme";
export const THEME_CHANNEL_NAME = "event-management.theme";

export const themes = [
  { value: "signature", label: "Sky & Sapphire", primary: "#0968ac", accent: "#ffe0a5" },
  { value: "navy", label: "Lagoon & Navy", primary: "#007570", accent: "#1c507b" },
  { value: "ocean", label: "Ocean & Coral", primary: "#006b91", accent: "#b04547" },
  { value: "plum", label: "Orchid & Lilac", primary: "#80449b", accent: "#914272" },
  { value: "emerald", label: "Jade & Citrus", primary: "#00744f", accent: "#e6f9a3" },
] as const;

export type ThemeName = (typeof themes)[number]["value"];

export function isThemeName(value: unknown): value is ThemeName {
  return themes.some((theme) => theme.value === value);
}

export function applyDocumentTheme(theme: ThemeName): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = theme;
}

export function getSavedTheme(): ThemeName {
  if (typeof window === "undefined") return "signature";

  try {
    const urlTheme = new URLSearchParams(window.location.search).get("theme");
    if (isThemeName(urlTheme)) {
      window.localStorage.setItem(THEME_STORAGE_KEY, urlTheme);
      return urlTheme;
    }
  } catch {
    // Ignore URL/storage errors.
  }

  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeName(saved) ? saved : "signature";
  } catch {
    return "signature";
  }
}

export function setActiveTheme(next: ThemeName, broadcast = true): void {
  applyDocumentTheme(next);

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Keep active in memory.
  }

  if (broadcast && typeof window !== "undefined") {
    try {
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel(THEME_CHANNEL_NAME);
        channel.postMessage({ theme: next, source: "website" });
        channel.close();
      }
    } catch {
      // Ignore unsupported BroadcastChannel contexts.
    }
  }
}

export function subscribeThemeChanges(onThemeChange: (theme: ThemeName) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const applyFromStorage = () => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isThemeName(saved)) {
        applyDocumentTheme(saved);
        onThemeChange(saved);
      }
    } catch {
      // Ignore storage access errors.
    }
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY && isThemeName(event.newValue)) {
      applyDocumentTheme(event.newValue);
      onThemeChange(event.newValue);
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener("focus", applyFromStorage);

  let channel: BroadcastChannel | null = null;
  try {
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(THEME_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<{ theme?: unknown }>) => {
        const next = event.data?.theme;
        if (isThemeName(next)) {
          applyDocumentTheme(next);
          try {
            window.localStorage.setItem(THEME_STORAGE_KEY, next);
          } catch {
            // Ignore storage errors.
          }
          onThemeChange(next);
        }
      };
    }
  } catch {
    channel = null;
  }

  let cleanupDevFocus: (() => void) | null = null;
  if (import.meta.env.DEV) {
    let lastBridgedTheme: string | null = null;
    const pollDevBridge = async () => {
      try {
        const res = await fetch("/__event_theme");
        if (!res.ok) return;
        const data = (await res.json()) as { theme?: unknown };
        if (isThemeName(data.theme) && data.theme !== lastBridgedTheme) {
          // Only overwrite if admin actually pushed a change via bridge
          if (lastBridgedTheme !== null || data.theme !== "signature") {
            applyDocumentTheme(data.theme);
            try {
              window.localStorage.setItem(THEME_STORAGE_KEY, data.theme);
            } catch {
              // Ignore storage errors.
            }
            onThemeChange(data.theme);
          }
          lastBridgedTheme = data.theme;
        }
      } catch {
        // Bridge is optional in dev.
      }
    };

    void pollDevBridge();
    window.addEventListener("focus", pollDevBridge);
    cleanupDevFocus = () => window.removeEventListener("focus", pollDevBridge);
  }

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("focus", applyFromStorage);
    if (channel) channel.close();
    if (cleanupDevFocus) cleanupDevFocus();
  };
}
