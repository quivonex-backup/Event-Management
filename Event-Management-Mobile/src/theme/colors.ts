export type ThemeName =
  | "signature"
  | "ocean"
  | "indigo"
  | "emerald"
  | "berry"
  | "plum";

export type ThemeColors = {
  primary: string;
  primaryPressed: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  inputBorder: string;
  placeholder: string;
  soft: string;
  onPrimary: string;
  error: string;
  errorBackground: string;
  errorBorder: string;
};

export type ThemeDefinition = {
  name: ThemeName;
  label: string;
  subtitle: string;
  colors: ThemeColors;
};

const sharedColors = {
  surface: "#FFFFFF",
  onPrimary: "#FFFFFF",
  error: "#E11D48",
  errorBackground: "#FFF1F2",
  errorBorder: "#FECDD3",
};

export const themes: Record<ThemeName, ThemeDefinition> = {
  signature: {
    name: "signature",
    label: "Seafoam & Coral",
    subtitle: "Mint & Sunset Coral",
    colors: {
      ...sharedColors,
      primary: "#0D9488",
      primaryPressed: "#0F766E",
      accent: "#F43F5E",
      background: "#FBF9F6",
      text: "#0F172A",
      muted: "#475569",
      border: "#E2E8F0",
      inputBorder: "#94A3B8",
      placeholder: "#64748B",
      soft: "#CCFBF1",
    },
  },

  ocean: {
    name: "ocean",
    label: "Azure & Sunburst",
    subtitle: "Sky & Tangerine",
    colors: {
      ...sharedColors,
      primary: "#0284C7",
      primaryPressed: "#0369A1",
      accent: "#F97316",
      background: "#F8FAFC",
      text: "#0F172A",
      muted: "#475569",
      border: "#DBEAFE",
      inputBorder: "#93C5FD",
      placeholder: "#64748B",
      soft: "#E0F2FE",
    },
  },

  indigo: {
    name: "indigo",
    label: "Royal Indigo",
    subtitle: "Indigo & Blush",
    colors: {
      ...sharedColors,
      primary: "#4F46E5",
      primaryPressed: "#4338CA",
      accent: "#EC4899",
      background: "#FAFAFF",
      text: "#1E1B4B",
      muted: "#4F4D75",
      border: "#E0E7FF",
      inputBorder: "#A5B4FC",
      placeholder: "#6B6994",
      soft: "#E0E7FF",
    },
  },

  emerald: {
    name: "emerald",
    label: "Eucalyptus & Coral",
    subtitle: "Sage & Persimmon",
    colors: {
      ...sharedColors,
      primary: "#059669",
      primaryPressed: "#047857",
      accent: "#E85D45",
      background: "#FAFDFB",
      text: "#062E22",
      muted: "#42665A",
      border: "#D1FAE5",
      inputBorder: "#6EE7B7",
      placeholder: "#557D6F",
      soft: "#D1FAE5",
    },
  },

  berry: {
    name: "berry",
    label: "Persimmon Fresh",
    subtitle: "Persimmon & Mint",
    colors: {
      ...sharedColors,
      primary: "#E85D45",
      primaryPressed: "#C8432C",
      accent: "#0D9488",
      background: "#FFFBF9",
      text: "#1F171A",
      muted: "#6B5359",
      border: "#FADBD3",
      inputBorder: "#F5A998",
      placeholder: "#876B72",
      soft: "#FFEAE4",
    },
  },

  plum: {
    name: "plum",
    label: "Electric Lilac",
    subtitle: "Violet & Mint",
    colors: {
      ...sharedColors,
      primary: "#7C3AED",
      primaryPressed: "#6D28D9",
      accent: "#10B981",
      background: "#FAF8FF",
      text: "#1E113A",
      muted: "#5B4B80",
      border: "#E9D5FF",
      inputBorder: "#C4B5FD",
      placeholder: "#77659E",
      soft: "#EDE9FE",
    },
  },
};

export const DEFAULT_THEME: ThemeName = "signature";

export const themeOptions: ThemeDefinition[] = [
  themes.signature,
  themes.ocean,
  themes.indigo,
  themes.emerald,
  themes.berry,
  themes.plum,
];

export function isThemeName(value: unknown): value is ThemeName {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(themes, value)
  );
}
