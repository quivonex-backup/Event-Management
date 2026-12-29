import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "mr" | "hi";

const STORAGE_KEY = "ek_lang";

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  en: "EN",
  mr: "मराठी",
  hi: "हिंदी",
};

declare global {
  interface Window {
    ekGoogleTranslateInit?: () => void;
    google?: {
      translate?: {
        TranslateElement?: new (
          options: { pageLanguage: string; includedLanguages: string; autoDisplay?: boolean },
          elementId: string,
        ) => unknown;
      };
    };
  }
}

function setGoogTransCookie(lang: AppLanguage) {
  if (lang === "en") {
    document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/";
    if (window.location.hostname.includes(".")) {
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${window.location.hostname}`;
    }
    return;
  }
  const value = `/en/${lang}`;
  document.cookie = `googtrans=${value}; path=/`;
  if (window.location.hostname.includes(".")) {
    document.cookie = `googtrans=${value}; path=/; domain=.${window.location.hostname}`;
  }
}

function triggerGoogleCombo(lang: AppLanguage): boolean {
  const combo = document.querySelector<HTMLSelectElement>(".goog-te-combo");
  if (!combo) return false;
  if (combo.value !== lang) {
    combo.value = lang;
    combo.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return true;
}

/** Optional direct Google Cloud Translation API v2 helper (used when VITE_GOOGLE_TRANSLATE_API_KEY is set). */
export async function translateWithGoogleApi(text: string, target: AppLanguage): Promise<string> {
  const apiKey = import.meta.env.VITE_GOOGLE_TRANSLATE_API_KEY as string | undefined;
  if (!apiKey || target === "en" || !text.trim()) return text;
  const res = await fetch(
    `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: text, source: "en", target, format: "text" }),
    },
  );
  if (!res.ok) return text;
  const json = (await res.json()) as { data?: { translations?: Array<{ translatedText?: string }> } };
  return json.data?.translations?.[0]?.translatedText ?? text;
}

const DICTIONARY: Record<AppLanguage, Record<string, string>> = {
  en: {
    "nav.home": "Home",
    "nav.venues": "Venues",
    "nav.vendors": "Vendors",
    "nav.packages": "Packages",
    "nav.compare": "Compare",
    "nav.einvite": "E-invite",
    "nav.about": "About",
    "nav.contact": "Contact",
    "top.writeReview": "✍ Write A Review",
    "top.myListings": "My listings",
  },
  mr: {
    "nav.home": "मुख्यपृष्ठ",
    "nav.venues": "मंगल कार्यालय / ठिकाणे",
    "nav.vendors": "विक्रेते",
    "nav.packages": "पॅकेजेस",
    "nav.compare": "तुलना",
    "nav.einvite": "ई-निमंत्रण",
    "nav.about": "आमच्याबद्दल",
    "nav.contact": "संपर्क",
    "top.writeReview": "✍ अभिप्राय लिहा",
    "top.myListings": "माझ्या सेवा",
  },
  hi: {
    "nav.home": "होम",
    "nav.venues": "वेन्यू",
    "nav.vendors": "वेंडर्स",
    "nav.packages": "पैकेज",
    "nav.compare": "तुलना",
    "nav.einvite": "ई-निमंत्रण",
    "nav.about": "हमारे बारे में",
    "nav.contact": "संपर्क",
    "top.writeReview": "✍ समीक्षा लिखें",
    "top.myListings": "मेरी लिस्टिंग",
  },
};

type LanguageContextValue = {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: (key: string, fallback?: string) => string;
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key, fallback) => fallback ?? key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "mr" || saved === "hi") return saved;
    } catch {
      /* ignore */
    }
    return "en";
  });

  useEffect(() => {
    if (!document.getElementById("google_translate_element")) {
      const host = document.createElement("div");
      host.id = "google_translate_element";
      document.body.appendChild(host);
    }

    window.ekGoogleTranslateInit = () => {
      const TranslateElement = window.google?.translate?.TranslateElement;
      if (!TranslateElement) return;
      new TranslateElement(
        { pageLanguage: "en", includedLanguages: "en,mr,hi", autoDisplay: false },
        "google_translate_element",
      );
      if (lang !== "en") {
        setTimeout(() => triggerGoogleCombo(lang), 250);
      }
    };

    if (!document.getElementById("ek-google-translate-script")) {
      const script = document.createElement("script");
      script.id = "ek-google-translate-script";
      script.src = "https://translate.google.com/translate_a/element.js?cb=ekGoogleTranslateInit";
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    setGoogTransCookie(lang);
    if (!triggerGoogleCombo(lang) && lang !== "en") {
      const timer = setTimeout(() => triggerGoogleCombo(lang), 450);
      return () => clearTimeout(timer);
    }
  }, [lang]);

  function setLang(next: AppLanguage) {
    setLangState(next);
    setGoogTransCookie(next);
    if (next === "en") {
      // Reload cleanly if Google Translate had rewritten text nodes back to English
      if (document.documentElement.classList.contains("translated-ltr")) {
        window.location.reload();
        return;
      }
    }
    triggerGoogleCombo(next);
  }

  function t(key: string, fallback?: string) {
    return DICTIONARY[lang][key] ?? DICTIONARY.en[key] ?? fallback ?? key;
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
