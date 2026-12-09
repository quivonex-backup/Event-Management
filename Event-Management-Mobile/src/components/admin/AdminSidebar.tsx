import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import ThemeSwitcher from "../ThemeSwitcher";
import { useTheme } from "../../theme/ThemeProvider";
import type { AdminScreen } from "../../types/navigation";
import { pressFeedback } from "./adminUi";

export const adminMenuGroups = [
  {
    title: "Overview",
    items: [{ key: "dashboard", label: "Dashboard" }],
  },
  {
    title: "People",
    items: [
      { key: "users", label: "Users" },
      { key: "suppliers", label: "Suppliers" },
    ],
  },
  {
    title: "Catalog",
    items: [
      { key: "categories", label: "Categories" },
      { key: "event-types", label: "Event types" },
      { key: "states", label: "States" },
      { key: "cities", label: "Cities" },
      { key: "pincodes", label: "Pincodes" },
      { key: "listings", label: "Listings" },
    ],
  },
  {
    title: "Business",
    items: [
      { key: "requests", label: "Event requests" },
      { key: "subscription-plans", label: "Subscription plans" },
      { key: "subscriptions", label: "Subscriptions" },
      { key: "payments", label: "Payments" },
    ],
  },
  {
    title: "Management",
    items: [
      { key: "reviews", label: "Reviews" },
      { key: "support", label: "Support tickets" },
      { key: "notifications", label: "Notifications" },
      { key: "audit-logs", label: "Audit logs" },
      { key: "reports", label: "Reports and exports" },
    ],
  },
] as const;

export type { AdminScreen } from "../../types/navigation";

type Props = {
  open: boolean;
  variant?: "inline" | "modal";
  activeScreen: AdminScreen;
  onOpen: () => void;
  onClose: () => void;
  onSelect: (screen: AdminScreen) => void;
};

function findGroup(screen: AdminScreen): string {
  return (
    adminMenuGroups.find((group) =>
      group.items.some((item) => item.key === screen),
    )?.title ?? "Overview"
  );
}

function NavIcon({
  screen,
  color,
  size = 18,
}: {
  screen: AdminScreen;
  color: string;
  size?: number;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (screen) {
    case "dashboard":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={3} y={3} width={7} height={7} rx={1.5} {...stroke} />
          <Rect x={14} y={3} width={7} height={7} rx={1.5} {...stroke} />
          <Rect x={3} y={14} width={7} height={7} rx={1.5} {...stroke} />
          <Rect x={14} y={14} width={7} height={7} rx={1.5} {...stroke} />
        </Svg>
      );
    case "users":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" {...stroke} />
          <Circle cx={9} cy={7} r={4} {...stroke} />
          <Path d="M22 21v-2a4 4 0 0 0-3-3.87" {...stroke} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...stroke} />
        </Svg>
      );
    case "suppliers":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M3 9l2-5h14l2 5" {...stroke} />
          <Path d="M4 9v11h16V9" {...stroke} />
          <Path d="M9 20v-6h6v6" {...stroke} />
        </Svg>
      );
    case "categories":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" {...stroke} />
          <Circle cx={7} cy={7} r={1.2} fill={color} />
        </Svg>
      );
    case "event-types":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={3} y={4} width={18} height={18} rx={2} {...stroke} />
          <Path d="M16 2v4M8 2v4M3 10h18" {...stroke} />
          <Path d="M12 14l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 16.3l2-.3 1-2Z" {...stroke} />
        </Svg>
      );
    case "states":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" {...stroke} />
          <Path d="M9 3v15M15 6v15" {...stroke} />
        </Svg>
      );
    case "cities":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M3 21h18" {...stroke} />
          <Path d="M5 21V7l5-3v17" {...stroke} />
          <Path d="M10 21V11l9-4v14" {...stroke} />
          <Path d="M14 14h2M14 17h2" {...stroke} />
        </Svg>
      );
    case "pincodes":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" {...stroke} />
          <Circle cx={12} cy={10} r={3} {...stroke} />
        </Svg>
      );
    case "listings":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M8 6h13M8 12h13M8 18h13" {...stroke} />
          <Circle cx={4} cy={6} r={1} fill={color} />
          <Circle cx={4} cy={12} r={1} fill={color} />
          <Circle cx={4} cy={18} r={1} fill={color} />
        </Svg>
      );
    case "requests":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={4} y={4} width={16} height={16} rx={2} {...stroke} />
          <Path d="M4 13h4l2 3h4l2-3h4" {...stroke} />
        </Svg>
      );
    case "subscription-plans":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 2L2 7l10 5 10-5-10-5Z" {...stroke} />
          <Path d="M2 12l10 5 10-5" {...stroke} />
          <Path d="M2 17l10 5 10-5" {...stroke} />
        </Svg>
      );
    case "subscriptions":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M17 2l4 4-4 4" {...stroke} />
          <Path d="M3 11v-1a4 4 0 0 1 4-4h14" {...stroke} />
          <Path d="M7 22l-4-4 4-4" {...stroke} />
          <Path d="M21 13v1a4 4 0 0 1-4 4H3" {...stroke} />
        </Svg>
      );
    case "payments":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x={2} y={5} width={20} height={14} rx={2} {...stroke} />
          <Path d="M2 10h20" {...stroke} />
          <Path d="M6 15h4" {...stroke} />
        </Svg>
      );
    case "reviews":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z" {...stroke} />
        </Svg>
      );
    case "support":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z" {...stroke} />
          <Path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 2-2 2" {...stroke} />
          <Circle cx={12} cy={15.5} r={0.8} fill={color} />
        </Svg>
      );
    case "notifications":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9Z" {...stroke} />
          <Path d="M13.73 21a2 2 0 0 1-3.46 0" {...stroke} />
        </Svg>
      );
    case "audit-logs":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" {...stroke} />
          <Path d="M9 12l2 2 4-4" {...stroke} />
        </Svg>
      );
    case "reports":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M18 20V10M12 20V4M6 20v-6" {...stroke} />
        </Svg>
      );
  }
}

function ChevronDoubleIcon({
  direction,
  color,
}: {
  direction: "left" | "right";
  color: string;
}) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      {direction === "left" ? (
        <>
          <Path d="M11 17l-5-5 5-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M18 17l-5-5 5-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <Path d="M13 17l5-5-5-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M6 17l5-5-5-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
}

function PaletteIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.85} />
      <Circle cx={9} cy={10} r={1.3} fill={color} />
      <Circle cx={15} cy={10} r={1.3} fill={color} />
      <Circle cx={12} cy={15} r={1.3} fill={color} />
    </Svg>
  );
}

export default function AdminSidebar({
  open,
  variant = "inline",
  activeScreen,
  onOpen,
  onClose,
  onSelect,
}: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

  const [search, setSearch] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(
    findGroup(activeScreen),
  );
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  useEffect(() => {
    setExpandedGroup(findGroup(activeScreen));
    if (variant === "modal" && open) {
      setSearch("");
      setAppearanceOpen(false);
    }
  }, [activeScreen, open, variant]);

  if (variant === "inline" && !open) {
    return (
      <View
        accessibilityRole="menubar"
        style={[
          styles.rail,
          {
            width: 62,
            backgroundColor: colors.surface,
            borderRightColor: colors.border,
          },
        ]}
      >
        <View style={[styles.railTop, { borderBottomColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open sidebar"
            onPress={onOpen}
            style={(state) => [
              styles.railBtn,
              {
                backgroundColor: pressFeedback(state).active
                  ? colors.border
                  : colors.soft,
              },
            ]}
          >
            <ChevronDoubleIcon direction="right" color={colors.primary} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.railContent}
          showsVerticalScrollIndicator={false}
        >
          {adminMenuGroups.map((group, groupIndex) => (
            <View key={group.title} style={styles.railGroup}>
              {groupIndex > 0 ? (
                <View
                  style={[
                    styles.railDivider,
                    { backgroundColor: colors.border },
                  ]}
                />
              ) : null}

              {group.items.map((item) => {
                const selected = item.key === activeScreen;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected }}
                    onPress={() => onSelect(item.key)}
                    style={(state) => {
                      const fb = pressFeedback(state);
                      return [
                        styles.railItem,
                        {
                          backgroundColor: selected
                            ? colors.primary
                            : fb.active
                              ? colors.soft
                              : "transparent",
                          borderColor: fb.focused
                            ? colors.primary
                            : "transparent",
                        },
                      ];
                    }}
                  >
                    <NavIcon
                      screen={item.key}
                      color={selected ? colors.onPrimary : colors.text}
                      size={18}
                    />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>

        <View style={[styles.railBottom, { borderTopColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open appearance settings"
            onPress={() => {
              setAppearanceOpen(true);
              onOpen();
            }}
            style={(state) => [
              styles.railBtn,
              {
                backgroundColor: pressFeedback(state).active
                  ? colors.soft
                  : "transparent",
              },
            ]}
          >
            <PaletteIcon color={colors.muted} />
          </Pressable>
        </View>
      </View>
    );
  }

  const query = search.trim().toLowerCase();

  const filteredGroups = adminMenuGroups
    .map((group) => ({
      title: group.title,
      items: group.items.filter((item) =>
        `${group.title} ${item.label}`.toLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const drawerContent = (
    <View
      style={[
        styles.drawer,
        {
          width: variant === "modal" ? Math.min(width * 0.88, 320) : 268,
          backgroundColor: colors.surface,
          borderRightColor: colors.border,
        },
      ]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.brand}>
          <Text
            numberOfLines={1}
            style={[styles.brandName, { color: colors.primary }]}
          >
            {variant === "modal" ? "Event Management" : "Navigation"}
          </Text>
          <Text numberOfLines={1} style={[styles.caption, { color: colors.muted }]}>
            {variant === "modal" ? "Admin panel" : "All admin tools"}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sidebar"
          onPress={onClose}
          style={(state) => [
            styles.closeButton,
            {
              backgroundColor: pressFeedback(state).active
                ? colors.border
                : colors.soft,
            },
          ]}
        >
          {variant === "modal" ? (
            <Text
              accessible={false}
              style={{ color: colors.primary, fontSize: 22, lineHeight: 24 }}
            >
              ×
            </Text>
          ) : (
            <ChevronDoubleIcon direction="left" color={colors.primary} />
          )}
        </Pressable>
      </View>

      <View style={styles.searchArea}>
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: colors.soft, borderColor: colors.border },
          ]}
        >
          <TextInput
            accessibilityLabel="Find an admin page"
            value={search}
            onChangeText={setSearch}
            placeholder="Find a page…"
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.input, { color: colors.text }]}
          />
          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear page search"
              onPress={() => setSearch("")}
              style={styles.clearBtn}
            >
              <Text style={{ color: colors.muted, fontSize: 16, fontWeight: "700" }}>
                ×
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.menuContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator
      >
        {filteredGroups.map((group) => {
          if (group.title === "Overview") {
            const selected = activeScreen === "dashboard";
            return (
              <Pressable
                key={group.title}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onSelect("dashboard")}
                style={(state) => [
                  styles.dashboardButton,
                  {
                    backgroundColor: selected
                      ? colors.primary
                      : pressFeedback(state).active
                        ? colors.soft
                        : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <NavIcon
                  screen="dashboard"
                  color={selected ? colors.onPrimary : colors.primary}
                />
                <Text
                  style={[
                    styles.groupLabel,
                    {
                      flex: 1,
                      color: selected ? colors.onPrimary : colors.text,
                    },
                  ]}
                >
                  Dashboard
                </Text>
              </Pressable>
            );
          }

          const expanded = Boolean(query) || expandedGroup === group.title;
          const containsActive = group.items.some(
            (item) => item.key === activeScreen,
          );

          return (
            <View
              key={group.title}
              style={[
                styles.group,
                {
                  borderColor: containsActive ? colors.primary : colors.border,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() =>
                  setExpandedGroup(
                    expandedGroup === group.title ? null : group.title,
                  )
                }
                style={(state) => [
                  styles.groupButton,
                  {
                    backgroundColor:
                      expanded || pressFeedback(state).active
                        ? colors.soft
                        : colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.groupLabel,
                    {
                      color: containsActive ? colors.primary : colors.text,
                    },
                  ]}
                >
                  {group.title}
                </Text>

                <Text
                  accessible={false}
                  style={[styles.expandMark, { color: colors.muted }]}
                >
                  {expanded ? "▴" : "▾"}
                </Text>
              </Pressable>

              {expanded ? (
                <View style={styles.groupItems}>
                  {group.items.map((item) => {
                    const selected = item.key === activeScreen;

                    return (
                      <Pressable
                        key={item.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => onSelect(item.key)}
                        style={(state) => [
                          styles.menuItem,
                          {
                            backgroundColor: selected
                              ? colors.primary
                              : pressFeedback(state).active
                                ? colors.soft
                                : colors.surface,
                          },
                        ]}
                      >
                        <NavIcon
                          screen={item.key}
                          color={selected ? colors.onPrimary : colors.muted}
                          size={16}
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.itemLabel,
                            {
                              color: selected ? colors.onPrimary : colors.text,
                              fontWeight: selected ? "600" : "400",
                            },
                          ]}
                        >
                          {item.label}
                        </Text>

                        {selected ? (
                          <Text
                            accessible={false}
                            style={{ color: colors.onPrimary, fontSize: 12 }}
                          >
                            ✓
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}

        {filteredGroups.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.groupLabel, { color: colors.text }]}>
              No matching pages
            </Text>

            <Pressable
              accessibilityRole="button"
              onPress={() => setSearch("")}
              style={styles.groupButton}
            >
              <Text style={{ color: colors.primary, fontWeight: "600" }}>
                Clear search
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.appearance, { borderTopColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: appearanceOpen }}
            onPress={() => setAppearanceOpen((v) => !v)}
            style={styles.groupButton}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <PaletteIcon color={colors.primary} />
              <Text style={[styles.groupLabel, { color: colors.text }]}>
                Appearance
              </Text>
            </View>
            <Text
              accessible={false}
              style={[styles.expandMark, { color: colors.muted }]}
            >
              {appearanceOpen ? "▴" : "▾"}
            </Text>
          </Pressable>

          {appearanceOpen ? (
            <View style={styles.themeArea}>
              <ThemeSwitcher />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );

  if (variant === "modal") {
    return (
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <SafeAreaProvider>
          <View style={styles.modalOverlay}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close navigation"
              onPress={onClose}
              style={styles.modalBackdrop}
            />
            <SafeAreaView
              accessibilityViewIsModal
              style={{ height: "100%" }}
            >
              {drawerContent}
            </SafeAreaView>
          </View>
        </SafeAreaProvider>
      </Modal>
    );
  }

  return drawerContent;
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(10, 25, 30, 0.38)",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  rail: {
    height: "100%",
    borderRightWidth: 1,
    alignItems: "center",
  },
  railTop: {
    width: "100%",
    paddingVertical: 10,
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  railBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  railContent: {
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 4,
  },
  railGroup: {
    alignItems: "center",
    gap: 4,
  },
  railDivider: {
    width: 24,
    height: 1,
    marginVertical: 4,
  },
  railItem: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  railBottom: {
    width: "100%",
    paddingVertical: 10,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  drawer: {
    height: "100%",
    borderRightWidth: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  brand: {
    flex: 1,
    minWidth: 0,
  },
  brandName: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  caption: {
    marginTop: 1,
    fontSize: 11,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  searchArea: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    minHeight: 40,
  },
  input: {
    flex: 1,
    minHeight: 38,
    fontSize: 13,
  },
  clearBtn: {
    padding: 4,
  },
  scroll: {
    flex: 1,
  },
  menuContent: {
    paddingHorizontal: 12,
    paddingBottom: 20,
    gap: 8,
  },
  dashboardButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  group: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: "hidden",
  },
  groupButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  groupLabel: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
  expandMark: {
    fontSize: 17,
  },
  groupItems: {
    padding: 5,
    gap: 2,
  },
  menuItem: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 9,
  },
  itemLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  empty: {
    padding: 14,
  },
  appearance: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
  },
  themeArea: {
    paddingHorizontal: 6,
    paddingTop: 6,
  },
});
