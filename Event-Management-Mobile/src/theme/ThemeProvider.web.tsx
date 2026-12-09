import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_THEME,
  isThemeName,
  themes,
  type ThemeColors,
  type ThemeName,
} from "./colors";

const STORAGE_KEY = "event-management.theme";
const CHANNEL_NAME = "event-management.theme";
const LOCAL_WEBSITE_BRIDGE_URLS = [
  "http://localhost:5173/__event_theme",
  "http://127.0.0.1:5173/__event_theme",
];

type ThemeContextValue = {
  themeName: ThemeName;
  colors: ThemeColors;
  setTheme: (name: ThemeName) => void;
  isThemeReady: boolean;
  storageError: string | null;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(
  undefined,
);

function getSavedTheme(): ThemeName {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isThemeName(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [themeName, setThemeName] = useState<ThemeName>(getSavedTheme);
  const [storageError, setStorageError] = useState<string | null>(null);

  function syncThemeEverywhere(name: ThemeName) {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem(STORAGE_KEY, name);
    } catch {
      setStorageError(
        "The theme is active, but your selection could not be saved.",
      );
    }

    try {
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channel.postMessage({ theme: name, source: "admin" });
        channel.close();
      }
    } catch {
      // BroadcastChannel may be blocked in restricted contexts.
    }

    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      for (const bridgeUrl of LOCAL_WEBSITE_BRIDGE_URLS) {
        void fetch(bridgeUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ theme: name }),
        }).catch(() => undefined);
      }
    }
  }

  function setTheme(name: ThemeName) {
    if (!isThemeName(name)) return;

    setThemeName(name);
    setStorageError(null);
    syncThemeEverywhere(name);
  }

  return (
    <ThemeContext.Provider
      value={{
        themeName,
        colors: themes[themeName].colors,
        setTheme,
        isThemeReady: true,
        storageError,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }

  return context;
}

export default ThemeProvider;