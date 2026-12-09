export type ThemeName = "signature" | "ocean" | "plum" | "emerald";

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
    label: "Teal & Berry",
    subtitle: "Default brand theme",
    colors: {
      ...sharedColors,
      primary: "#0D7A6F",
      primaryPressed: "#095C53",
      accent: "#BE185D",
      background: "#FAF9F7",
      text: "#0F2623",
      muted: "#48625E",
      border: "#D5E4E1",
      inputBorder: "#8AB8B1",
      placeholder: "#5C7873",
      soft: "#E0F2F0",
    },
  },

  ocean: {
    name: "ocean",
    label: "Ocean Blue",
    subtitle: "Clean & professional",
    colors: {
      ...sharedColors,
      primary: "#0284C7",
      primaryPressed: "#0369A1",
      accent: "#0891B2",
      background: "#F5F9FF",
      text: "#0B2545",
      muted: "#476480",
      border: "#CCE2FA",
      inputBorder: "#7CB3E0",
      placeholder: "#5E7B96",
      soft: "#E0F2FE",
    },
  },

  plum: {
    name: "plum",
    label: "Royal Plum",
    subtitle: "Premium celebrations",
    colors: {
      ...sharedColors,
      primary: "#7E22CE",
      primaryPressed: "#6B21A8",
      accent: "#D97706",
      background: "#FAF7FF",
      text: "#24103E",
      muted: "#5C4978",
      border: "#E4D5FC",
      inputBorder: "#B898F0",
      placeholder: "#766394",
      soft: "#F3E8FF",
    },
  },

  emerald: {
    name: "emerald",
    label: "Forest & Rose",
    subtitle: "Soft & welcoming",
    colors: {
      ...sharedColors,
      primary: "#1E6B52",
      primaryPressed: "#15513E",
      accent: "#D44D6D",
      background: "#F9FBF9",
      text: "#142B22",
      muted: "#4C665B",
      border: "#D3E3D8",
      inputBorder: "#8EB89D",
      placeholder: "#617D70",
      soft: "#E3F1E8",
    },
  },
};

export const DEFAULT_THEME: ThemeName = "signature";

export const themeOptions: ThemeDefinition[] = [
  themes.signature,
  themes.ocean,
  themes.plum,
  themes.emerald,
];

export function isThemeName(value: unknown): value is ThemeName {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(themes, value)
  );
}
