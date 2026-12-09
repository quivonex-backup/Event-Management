import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";

import {
  DEFAULT_THEME,
  isThemeName,
  themes,
  type ThemeColors,
  type ThemeName,
} from "./colors";

const THEME_STORAGE_KEY = "event-management.theme";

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

type ThemeProviderProps = {
  children: ReactNode;
};

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [themeName, setThemeName] = useState<ThemeName>(DEFAULT_THEME);
  const [isThemeReady, setIsThemeReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const userSelectedTheme = useRef(false);
  const writes = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;

    async function restoreTheme() {
      try {
        const savedTheme = await SecureStore.getItemAsync(
          THEME_STORAGE_KEY,
        );

        if (
          active &&
          !userSelectedTheme.current &&
          isThemeName(savedTheme)
        ) {
          setThemeName(savedTheme);
        }
      } catch {
        if (active) {
          setStorageError("Your saved color theme could not be loaded.");
        }
      } finally {
        if (active) setIsThemeReady(true);
      }
    }

    void restoreTheme();

    return () => {
      active = false;
    };
  }, []);

  function setTheme(name: ThemeName) {
    if (!isThemeName(name)) return;

    userSelectedTheme.current = true;
    setThemeName(name);
    setStorageError(null);

    // Preserve selection order when themes are changed quickly.
    writes.current = writes.current
      .catch(() => undefined)
      .then(async () => {
        try {
          await SecureStore.setItemAsync(THEME_STORAGE_KEY, name);
          setStorageError(null);
        } catch {
          setStorageError(
            "The theme is active, but your selection could not be saved.",
          );
        }
      });
  }

  return (
    <ThemeContext.Provider
      value={{
        themeName,
        colors: themes[themeName].colors,
        setTheme,
        isThemeReady,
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