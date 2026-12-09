import { useState } from "react";
import {
  Pressable,
  type PressableStateCallbackType,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  DEFAULT_THEME,
  themeOptions,
  themes,
  type ThemeName,
} from "../theme/colors";
import { useTheme } from "../theme/ThemeProvider";

type PressState = PressableStateCallbackType & {
  hovered?: boolean;
  focused?: boolean;
};

function isActive(state: PressableStateCallbackType) {
  const { pressed, hovered, focused } = state as PressState;
  return pressed || Boolean(hovered) || Boolean(focused);
}

export default function ThemeSwitcher() {
  const {
    colors,
    themeName,
    setTheme,
    isThemeReady,
    storageError,
  } = useTheme();

  const [containerWidth, setContainerWidth] = useState(0);
  const [justApplied, setJustApplied] = useState<string>("");
  const twoColumns = containerWidth === 0 || containerWidth >= 200;
  const activeDef = themes[themeName];

  function selectPalette(name: ThemeName, label: string) {
    setTheme(name);
    setJustApplied(`Applied ${label}`);
  }

  function cycleNextPalette() {
    const idx = themeOptions.findIndex((item) => item.name === themeName);
    const next = themeOptions[(idx + 1) % themeOptions.length];
    selectPalette(next.name, next.label);
  }

  return (
    <View
      style={styles.container}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.heading, { color: colors.text }]}>
            Fresh palettes
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={1}
            style={[styles.subHeading, { color: colors.muted }]}
          >
            {justApplied || `Active: ${activeDef.label}`}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {themeName !== DEFAULT_THEME ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset to default theme"
              disabled={!isThemeReady}
              onPress={() =>
                selectPalette(DEFAULT_THEME, themes[DEFAULT_THEME].label)
              }
              style={(state) => [
                styles.miniBtn,
                {
                  backgroundColor: isActive(state) ? colors.border : colors.soft,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.miniBtnText, { color: colors.muted }]}>
                Reset
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch to next palette"
            disabled={!isThemeReady}
            onPress={cycleNextPalette}
            style={(state) => [
              styles.miniBtn,
              {
                backgroundColor: isActive(state)
                  ? colors.primaryPressed
                  : colors.primary,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.miniBtnText, { color: colors.onPrimary }]}>
              Next ↻
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.grid}>
        {themeOptions.map((theme) => {
          const selected = themeName === theme.name;
          const tc = theme.colors;

          return (
            <Pressable
              key={theme.name}
              accessibilityRole="radio"
              accessibilityLabel={`${theme.label} (${theme.subtitle})`}
              accessibilityState={{
                checked: selected,
                disabled: !isThemeReady,
              }}
              disabled={!isThemeReady}
              onPress={() => selectPalette(theme.name, theme.label)}
              style={(state) => {
                const active = isActive(state);
                return [
                  styles.card,
                  twoColumns ? styles.cardHalf : styles.cardFull,
                  {
                    backgroundColor: selected
                      ? tc.soft
                      : active
                        ? colors.soft
                        : colors.surface,
                    borderColor: selected
                      ? tc.primary
                      : active
                        ? tc.primary
                        : colors.border,
                    borderWidth: selected ? 2 : 1,
                    transform: [{ scale: state.pressed ? 0.96 : 1 }],
                  },
                ];
              }}
            >
              {/* Mini UI Preview */}
              <View
                accessible={false}
                style={[
                  styles.previewBox,
                  {
                    backgroundColor: tc.background,
                    borderColor: tc.border,
                  },
                ]}
              >
                <View
                  style={[styles.previewHeader, { backgroundColor: tc.primary }]}
                >
                  <View style={styles.previewBarDot} />
                  <View
                    style={[
                      styles.previewAccentDot,
                      { backgroundColor: tc.accent },
                    ]}
                  />
                </View>

                <View style={styles.previewBody}>
                  <View
                    style={[
                      styles.previewCard,
                      { backgroundColor: tc.surface, borderColor: tc.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.previewLinePrimary,
                        { backgroundColor: tc.primary },
                      ]}
                    />
                    <View
                      style={[
                        styles.previewLineMuted,
                        { backgroundColor: tc.border },
                      ]}
                    />
                  </View>
                </View>
              </View>

              {/* Palette Name & Token Strip */}
              <View style={styles.meta}>
                <View style={styles.titleRow}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.optionTitle,
                      {
                        color: selected ? tc.primary : colors.text,
                        fontWeight: selected ? "700" : "600",
                      },
                    ]}
                  >
                    {theme.label}
                  </Text>
                  {selected ? (
                    <View
                      style={[
                        styles.checkBadge,
                        { backgroundColor: tc.primary },
                      ]}
                    >
                      <Text style={styles.checkText}>✓</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.subRow}>
                  <View style={styles.dots}>
                    <View
                      style={[styles.dot, { backgroundColor: tc.primary }]}
                    />
                    <View
                      style={[styles.dot, { backgroundColor: tc.accent }]}
                    />
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: tc.soft,
                          borderWidth: 1,
                          borderColor: tc.border,
                        },
                      ]}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.subtitle, { color: colors.muted }]}
                  >
                    {theme.subtitle}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      {storageError ? (
        <Text
          style={[styles.feedback, { color: colors.error }]}
          accessibilityLiveRegion="polite"
        >
          {storageError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heading: {
    fontSize: 13,
    fontWeight: "700",
  },
  subHeading: {
    fontSize: 11,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  miniBtn: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  miniBtnText: {
    fontSize: 11,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
  },
  card: {
    borderRadius: 12,
    padding: 7,
    gap: 7,
  },
  cardHalf: {
    width: "48.2%",
  },
  cardFull: {
    width: "100%",
  },
  previewBox: {
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    overflow: "hidden",
  },
  previewHeader: {
    height: 13,
    paddingHorizontal: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  previewBarDot: {
    width: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.75)",
  },
  previewAccentDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },
  previewBody: {
    flex: 1,
    padding: 4,
    justifyContent: "center",
  },
  previewCard: {
    flex: 1,
    borderRadius: 4,
    borderWidth: 1,
    paddingHorizontal: 5,
    justifyContent: "center",
    gap: 3,
  },
  previewLinePrimary: {
    width: "55%",
    height: 4,
    borderRadius: 2,
  },
  previewLineMuted: {
    width: "80%",
    height: 3,
    borderRadius: 2,
  },
  meta: {
    gap: 3,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  optionTitle: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
  },
  checkBadge: {
    width: 15,
    height: 15,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    lineHeight: 11,
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  subtitle: {
    flex: 1,
    fontSize: 10,
    lineHeight: 13,
  },
  feedback: {
    fontSize: 12,
    lineHeight: 18,
  },
});
