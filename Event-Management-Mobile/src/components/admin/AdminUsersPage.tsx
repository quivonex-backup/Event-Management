import { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  type LayoutChangeEvent,
  Pressable,
  type PressableStateCallbackType,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import { ADMIN_MAX_WIDTH, getPagePadding } from "./adminUi";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

type User = {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  is_verified: boolean;
};

type Results = {
  count: number;
  page: number;
  total_pages: number;
  results: User[];
};

type Status = "all" | "active" | "inactive";

type Props = {
  onSelectUser: (userId: number) => void;
};

type Colors = ReturnType<typeof useTheme>["colors"];

/** Pressable state. Hover and focus are only reported on web. */
type PressState = PressableStateCallbackType & {
  hovered?: boolean;
  focused?: boolean;
};

const PAGE_SIZE = 15;

const MAX_PAGE_WIDTH = ADMIN_MAX_WIDTH;
const CARD_GAP = 10;

/** Content width (not window width) at or above which the table is shown. */
const TABLE_MIN_WIDTH = 760;

/** Above this text scale the table is replaced by cards. */
const TABLE_MAX_FONT_SCALE = 1.3;

const roles = [
  { value: "", label: "All users" },
  { value: "CUSTOMER", label: "Customers" },
  { value: "SUPPLIER", label: "Suppliers" },
  { value: "ADMIN", label: "Admins" },
];

const statuses: { value: Status; label: string }[] = [
  { value: "all", label: "Any status" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

/* Table columns. Widths are the minimum; the table stretches on wide screens. */
const COLUMNS = {
  index: { label: "#", width: 40 },
  name: { label: "Name", width: 160 },
  email: { label: "Email", width: 195 },
  phone: { label: "Phone", width: 112 },
  role: { label: "Role", width: 86 },
  status: { label: "Status", width: 84 },
  verified: { label: "Email status", width: 100 },
  action: { label: "Action", width: 108 },
} as const;

type ColumnKey = keyof typeof COLUMNS;

const COLUMN_ORDER = Object.keys(COLUMNS) as ColumnKey[];

const BASE_WIDTH = COLUMN_ORDER.reduce(
  (sum, key) => sum + COLUMNS[key].width,
  0,
);

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function roleTone(role: string, colors: Colors) {
  switch (role.toUpperCase()) {
    case "ADMIN":
      return { background: colors.accent, text: colors.onPrimary };
    case "SUPPLIER":
      return { background: colors.primary, text: colors.onPrimary };
    default:
      return { background: colors.soft, text: colors.primary };
  }
}

function displayName(user: User): string {
  return [user.first_name, user.last_name].filter(Boolean).join(" ");
}

function initialsOf(user: User): string {
  const letters = `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`;
  return (letters || user.email.slice(0, 1)).toUpperCase();
}

/** Reads hover, focus and press state in one place. */
function feedback(state: PressableStateCallbackType) {
  const { hovered, focused, pressed } = state as PressState;

  return {
    pressed,
    hovered: Boolean(hovered),
    focused: Boolean(focused),
    active: pressed || Boolean(hovered) || Boolean(focused),
  };
}

/** Follows the system "reduce motion" setting (also works on web). */
function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => undefined);

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

function Skeleton({
  style,
  color,
  animate,
}: {
  style: StyleProp<ViewStyle>;
  color: string;
  animate: boolean;
}) {
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (!animate) {
      opacity.setValue(0.6);
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [animate, opacity]);

  return (
    <Animated.View
      accessible={false}
      style={[style, { backgroundColor: color, opacity }]}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function AdminUsersPage({ onSelectUser }: Props) {
  const { colors } = useTheme();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const pageScroll = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<{
    search: string;
    role: string;
    status: Status;
    page: number;
  }>({
    search: "",
    role: "",
    status: "all",
    page: 1,
  });

  const [data, setData] = useState<Results>({
    count: 0,
    page: 1,
    total_pages: 0,
    results: [],
  });

  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  /* Width of the area this page lives in (excludes any sidebar and scrollbar). */
  const [measuredContentWidth, setMeasuredContentWidth] = useState(0);

  const pagePadding = getPagePadding(windowWidth);
  const contentWidth =
    measuredContentWidth > 0
      ? measuredContentWidth
      : Math.max(
          240,
          Math.min(windowWidth, MAX_PAGE_WIDTH) - pagePadding * 2,
        );

  const showCards =
    contentWidth < TABLE_MIN_WIDTH || fontScale > TABLE_MAX_FONT_SCALE;
  const cardColumns = contentWidth >= 900 ? 3 : contentWidth >= 600 ? 2 : 1;
  const cardWidth = Math.floor(
    (contentWidth - CARD_GAP * (cardColumns - 1)) / cardColumns,
  );

  const hasFilters =
    filters.search !== "" || filters.role !== "" || filters.status !== "all";

  const tableWidth = Math.max(contentWidth, BASE_WIDTH);
  const scale = tableWidth / BASE_WIDTH;
  const needsSideScroll = !showCards && contentWidth < BASE_WIDTH;

  function columnWidth(key: ColumnKey) {
    return Math.floor(COLUMNS[key].width * scale);
  }

  /* ------------------------------ Data loading ----------------------------- */

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest<Results>("admin/users/search/", {
          method: "POST",
          session: "admin",
          signal: controller.signal,
          body: {
            search: filters.search,
            ...(filters.role ? { role: filters.role } : {}),
            page: filters.page,
            page_size: PAGE_SIZE,
            is_active:
              filters.status === "all" ? null : filters.status === "active",
          },
        });

        if (
          !Array.isArray(result?.results) ||
          typeof result.count !== "number" ||
          typeof result.total_pages !== "number"
        ) {
          throw new Error("Could not read the user list.");
        }

        if (!controller.signal.aborted) setData(result);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load users.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoaded(true);
          setPulling(false);
        }
      }
    }

    void loadUsers();
    return () => controller.abort();
  }, [filters, attempt]);

  /* Search as you type, after a short pause */
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = search.trim();

      setFilters((current) =>
        current.search === next ? current : { ...current, search: next, page: 1 },
      );
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  /* -------------------------------- Actions -------------------------------- */

  function applySearch() {
    const next = search.trim();

    setFilters((current) =>
      current.search === next ? current : { ...current, search: next, page: 1 },
    );
  }

  function clearAll() {
    setSearch("");
    setFilters({ search: "", role: "", status: "all", page: 1 });
  }

  function goToPage(page: number) {
    setFilters((current) => ({ ...current, page }));
    pageScroll.current?.scrollTo({ y: 0, animated: !reduceMotion });
  }

  function onAreaLayout(event: LayoutChangeEvent) {
    setMeasuredContentWidth(Math.floor(event.nativeEvent.layout.width));
  }

  /* ------------------------------- Derived UI ------------------------------ */

  const from = data.count === 0 ? 0 : (data.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(data.page * PAGE_SIZE, data.count);

  const countLabel = !loaded
    ? "Loading accounts"
    : `${data.count} ${data.count === 1 ? "account" : "accounts"}`;

  const rows = error ? [] : data.results;

  const cell = (key: ColumnKey): StyleProp<ViewStyle> => [
    styles.cell,
    { width: columnWidth(key) },
  ];

  const emptyState =
    loaded && !loading && !error && rows.length === 0 ? (
      <View style={styles.empty}>
        <Text style={[styles.nameText, { color: colors.text }]}>
          No users found
        </Text>
        <Text
          style={[styles.caption, styles.emptyCopy, { color: colors.muted }]}
        >
          {hasFilters
            ? "Nothing matches these filters. Change the search or clear the filters."
            : "Accounts will appear here once people register."}
        </Text>
        {hasFilters ? (
          <Pressable
            accessibilityRole="button"
            onPress={clearAll}
            style={(state) => [
              styles.outlineButton,
              {
                borderColor: colors.primary,
                backgroundColor: feedback(state).active
                  ? colors.soft
                  : "transparent",
              },
            ]}
          >
            <Text style={[styles.chipText, { color: colors.primary }]}>
              Clear filters
            </Text>
          </Pressable>
        ) : null}
      </View>
    ) : null;

  /* ------------------------------ Card layout ------------------------------ */

  const cardList = (
    <View style={styles.cardGrid}>
      {!loaded && !error
        ? [0, 1, 2, 3].map((item) => (
            <Skeleton
              key={item}
              animate={!reduceMotion}
              color={colors.soft}
              style={[styles.skeletonCard, { width: cardWidth }]}
            />
          ))
        : null}

      {rows.map((item) => {
        const name = displayName(item);
        const tone = roleTone(item.role, colors);

        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`View details of ${name || item.email}`}
            onPress={() => onSelectUser(item.id)}
            style={(state) => {
              const fb = feedback(state);

              return [
                styles.card,
                styles.shadow,
                {
                  width: cardWidth,
                  backgroundColor: fb.pressed ? colors.soft : colors.surface,
                  borderColor:
                    fb.hovered || fb.focused ? colors.primary : colors.border,
                  opacity: loading ? 0.55 : 1,
                },
              ];
            }}
          >
            {(state) => {
              const fb = feedback(state);

              return (
                <>
                  {/* Identity */}
                  <View style={styles.cardTop}>
                    <View>
                      <View
                        style={[
                          styles.cardAvatar,
                          { backgroundColor: colors.soft },
                        ]}
                      >
                        <Text
                          style={[styles.cardInitials, { color: colors.primary }]}
                        >
                          {initialsOf(item)}
                        </Text>
                      </View>
                      <View
                        accessible={false}
                        style={[
                          styles.cardDot,
                          {
                            backgroundColor: item.is_active
                              ? colors.primary
                              : colors.error,
                            borderColor: colors.surface,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.cardCopy}>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.cardName,
                          { color: name ? colors.text : colors.muted },
                        ]}
                      >
                        {name || "Name not provided"}
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={[styles.cardLine, { color: colors.muted }]}
                      >
                        {item.email}
                      </Text>
                      {item.phone ? (
                        <Text
                          numberOfLines={1}
                          style={[styles.cardLine, { color: colors.muted }]}
                        >
                          {item.phone}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Tags */}
                  <View style={styles.cardTags}>
                    <Text
                      style={[
                        styles.pill,
                        { color: tone.text, backgroundColor: tone.background },
                      ]}
                    >
                      {item.role.toLowerCase()}
                    </Text>
                    <Text
                      style={[
                        styles.pill,
                        {
                          color: item.is_active ? colors.primary : colors.error,
                          backgroundColor: colors.soft,
                        },
                      ]}
                    >
                      {item.is_active ? "Active" : "Inactive"}
                    </Text>
                    <Text
                      style={[
                        styles.pill,
                        { color: colors.muted, backgroundColor: colors.soft },
                      ]}
                    >
                      {item.is_verified ? "Email verified" : "Email unverified"}
                    </Text>
                  </View>

                  {/* View details (the whole card is the button) */}
                  <View
                    style={[
                      styles.detailsFooter,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.detailsText,
                        {
                          color: colors.primary,
                          textDecorationLine: fb.active ? "underline" : "none",
                        },
                      ]}
                    >
                      View details
                    </Text>
                    <View
                      style={[
                        styles.detailsArrow,
                        {
                          backgroundColor: fb.active
                            ? colors.primary
                            : colors.soft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.detailsChevron,
                          {
                            color: fb.active ? colors.onPrimary : colors.primary,
                          },
                        ]}
                      >
                        ›
                      </Text>
                    </View>
                  </View>
                </>
              );
            }}
          </Pressable>
        );
      })}

      {emptyState}
    </View>
  );

  /* ------------------------------ Table layout ----------------------------- */

  const tableView = (
    <View
      style={[
        styles.table,
        styles.shadow,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={needsSideScroll}
        scrollEnabled={needsSideScroll}
      >
        <View style={{ width: tableWidth }}>
          <View
            style={[
              styles.row,
              styles.headerRow,
              { backgroundColor: colors.soft },
            ]}
          >
            {COLUMN_ORDER.map((key) => (
              <View key={key} style={cell(key)}>
                <Text
                  accessibilityRole="header"
                  style={[styles.headerText, { color: colors.muted }]}
                >
                  {COLUMNS[key].label}
                </Text>
              </View>
            ))}
          </View>

          {!loaded && !error ? (
            <View style={styles.skeletonBody}>
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <Skeleton
                  key={item}
                  animate={!reduceMotion}
                  color={colors.soft}
                  style={styles.skeletonRow}
                />
              ))}
            </View>
          ) : null}

          {rows.map((item, index) => {
            const name = displayName(item);
            const tone = roleTone(item.role, colors);
            const last = index === rows.length - 1;

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`View details of ${name || item.email}`}
                onPress={() => onSelectUser(item.id)}
                style={(state) => [
                  styles.row,
                  styles.bodyRow,
                  {
                    backgroundColor: feedback(state).active
                      ? colors.soft
                      : "transparent",
                    borderBottomColor: colors.border,
                    borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
                    opacity: loading ? 0.55 : 1,
                  },
                ]}
              >
                {(state) => {
                  const fb = feedback(state);

                  return (
                    <>
                      <View style={cell("index")}>
                        <Text
                          style={[styles.cellMuted, { color: colors.muted }]}
                        >
                          {(data.page - 1) * PAGE_SIZE + index + 1}
                        </Text>
                      </View>

                      <View style={[cell("name"), styles.nameCell]}>
                        <View
                          style={[styles.avatar, { backgroundColor: colors.soft }]}
                        >
                          <Text
                            style={[styles.initials, { color: colors.primary }]}
                          >
                            {initialsOf(item)}
                          </Text>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.nameText,
                            { color: name ? colors.text : colors.muted },
                          ]}
                        >
                          {name || "Not provided"}
                        </Text>
                      </View>

                      <View style={cell("email")}>
                        <Text
                          numberOfLines={2}
                          style={[styles.cellText, { color: colors.text }]}
                        >
                          {item.email}
                        </Text>
                      </View>

                      <View style={cell("phone")}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.cellText,
                            { color: item.phone ? colors.text : colors.muted },
                          ]}
                        >
                          {item.phone || "Not provided"}
                        </Text>
                      </View>

                      <View style={cell("role")}>
                        <Text
                          style={[
                            styles.pill,
                            styles.pillStart,
                            {
                              color: tone.text,
                              backgroundColor: tone.background,
                            },
                          ]}
                        >
                          {item.role.toLowerCase()}
                        </Text>
                      </View>

                      <View style={[cell("status"), styles.statusCell]}>
                        <View
                          accessible={false}
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor: item.is_active
                                ? colors.primary
                                : colors.error,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.cellText,
                            {
                              color: item.is_active ? colors.text : colors.error,
                            },
                          ]}
                        >
                          {item.is_active ? "Active" : "Inactive"}
                        </Text>
                      </View>

                      <View style={cell("verified")}>
                        <Text
                          style={[
                            styles.cellText,
                            {
                              color: item.is_verified
                                ? colors.primary
                                : colors.muted,
                            },
                          ]}
                        >
                          {item.is_verified ? "Verified" : "Not verified"}
                        </Text>
                      </View>

                      {/* Visual cue only: the whole row is the button */}
                      <View style={[cell("action"), styles.actionCell]}>
                        <Text
                          style={[
                            styles.tableActionText,
                            {
                              color: colors.primary,
                              textDecorationLine: fb.active
                                ? "underline"
                                : "none",
                            },
                          ]}
                        >
                          View details
                        </Text>
                        <Text
                          style={[
                            styles.tableActionText,
                            { color: colors.primary },
                          ]}
                        >
                          ›
                        </Text>
                      </View>
                    </>
                  );
                }}
              </Pressable>
            );
          })}

          {emptyState}
        </View>
      </ScrollView>
    </View>
  );

  /* --------------------------------- Render -------------------------------- */

  return (
    <ScrollView
      ref={pageScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.page,
        { padding: pagePadding, paddingBottom: pagePadding + 18 },
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          onRefresh={() => {
            setPulling(true);
            setAttempt((value) => value + 1);
          }}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.header} onLayout={onAreaLayout}>
        <View style={styles.headingRow}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            Users
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.caption, { color: colors.muted }]}
          >
            {countLabel}
          </Text>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <TextInput
            accessibilityLabel="Search by name, email or phone"
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name, email or phone"
            placeholderTextColor={colors.placeholder}
            maxLength={100}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={applySearch}
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: colors.inputBorder,
              },
            ]}
          />

          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => setSearch("")}
              style={(state) => [
                styles.clearButton,
                {
                  backgroundColor: feedback(state).active
                    ? colors.border
                    : colors.soft,
                },
              ]}
            >
              <Text style={[styles.clearText, { color: colors.muted }]}>
                ×
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Role chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {roles.map((role) => {
            const selected = filters.role === role.value;

            return (
              <Pressable
                key={role.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                hitSlop={{ top: 2, bottom: 2 }}
                onPress={() =>
                  setFilters((current) => ({
                    ...current,
                    role: role.value,
                    page: 1,
                  }))
                }
                style={(state) => {
                  const fb = feedback(state);

                  return [
                    styles.chip,
                    {
                      backgroundColor: selected
                        ? colors.primary
                        : colors.surface,
                      borderColor:
                        selected || fb.hovered || fb.focused
                          ? colors.primary
                          : colors.border,
                      opacity: fb.pressed ? 0.85 : 1,
                    },
                  ];
                }}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: selected ? colors.onPrimary : colors.text },
                  ]}
                >
                  {role.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Status + clear */}
        <View style={styles.toolbar}>
          <View style={[styles.segment, { backgroundColor: colors.soft }]}>
            {statuses.map((status) => {
              const selected = filters.status === status.value;

              return (
                <Pressable
                  key={status.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  hitSlop={{ top: 2, bottom: 2 }}
                  onPress={() =>
                    setFilters((current) => ({
                      ...current,
                      status: status.value,
                      page: 1,
                    }))
                  }
                  style={(state) => [
                    styles.segmentItem,
                    selected
                      ? { backgroundColor: colors.surface }
                      : feedback(state).active && {
                          backgroundColor: colors.border,
                        },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? colors.primary : colors.muted },
                    ]}
                  >
                    {status.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {hasFilters ? (
            <Pressable
              accessibilityRole="button"
              onPress={clearAll}
              style={(state) => [
                styles.textButton,
                { opacity: feedback(state).pressed ? 0.7 : 1 },
              ]}
            >
              {(state) => (
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: colors.primary,
                      textDecorationLine: feedback(state).active
                        ? "underline"
                        : "none",
                    },
                  ]}
                >
                  Clear filters
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>

        {error ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.errorBanner,
              { borderColor: colors.error, backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.errorText, { color: colors.error }]}>
              {error}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => setAttempt((value) => value + 1)}
              style={(state) => [
                styles.outlineButton,
                {
                  borderColor: colors.error,
                  backgroundColor: feedback(state).active
                    ? colors.soft
                    : "transparent",
                  opacity: loading ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: colors.error }]}>
                Try again
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Boxes on phones and tablets, table when the content area is wide */}
      {showCards ? cardList : tableView}

      {/* Footer: range, side-scroll hint, pagination */}
      {loaded && !error && data.count > 0 ? (
        <View style={styles.footer}>
          <Text style={[styles.caption, { color: colors.muted }]}>
            Showing {from} to {to} of {data.count}
            {needsSideScroll
              ? ". Swipe the table sideways to see every column."
              : ""}
          </Text>

          {data.total_pages > 1 ? (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: filters.page <= 1 || loading }}
                disabled={filters.page <= 1 || loading}
                onPress={() => goToPage(filters.page - 1)}
                style={(state) => [
                  styles.pageButton,
                  {
                    backgroundColor: feedback(state).active
                      ? colors.soft
                      : colors.surface,
                    borderColor: colors.border,
                    opacity: filters.page <= 1 ? 0.4 : 1,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.primary }]}>
                  Previous
                </Text>
              </Pressable>

              <Text style={[styles.caption, { color: colors.muted }]}>
                Page {data.page} of {data.total_pages}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  disabled: filters.page >= data.total_pages || loading,
                }}
                disabled={filters.page >= data.total_pages || loading}
                onPress={() => goToPage(filters.page + 1)}
                style={(state) => [
                  styles.pageButton,
                  {
                    backgroundColor: feedback(state).active
                      ? colors.soft
                      : colors.surface,
                    borderColor: colors.border,
                    opacity: filters.page >= data.total_pages ? 0.4 : 1,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.primary }]}>
                  Next
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                     */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: MAX_PAGE_WIDTH,
    alignSelf: "center",
  },
  shadow: {
    shadowColor: "#000000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  header: {
    gap: 10,
    marginBottom: 12,
  },
  headingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  caption: {
    fontSize: 12,
    lineHeight: 18,
  },
  searchBox: {
    justifyContent: "center",
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 22,
    paddingLeft: 16,
    paddingRight: 46,
    paddingVertical: 8,
    fontSize: 14,
  },
  clearButton: {
    position: "absolute",
    right: 8,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  clearText: {
    fontSize: 18,
    lineHeight: 20,
  },
  chips: {
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 20,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  segment: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 3,
    borderRadius: 12,
  },
  segmentItem: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  textButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  errorBanner: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    flexBasis: 200,
    fontSize: 13,
    lineHeight: 19,
  },
  outlineButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: "hidden",
    fontSize: 11,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  pillStart: {
    alignSelf: "flex-start",
  },
  empty: {
    width: "100%",
    alignItems: "center",
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyCopy: {
    textAlign: "center",
  },
  nameText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },

  /* Cards (phones and tablets) */
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: CARD_GAP,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    paddingBottom: 8,
  },
  cardAvatar: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
  cardInitials: {
    fontSize: 15,
    fontWeight: "700",
  },
  cardDot: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 14,
    height: 14,
    borderWidth: 2,
    borderRadius: 7,
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  cardName: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
  },
  cardLine: {
    fontSize: 12,
    lineHeight: 18,
  },
  cardTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  detailsFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  detailsText: {
    fontSize: 13,
    fontWeight: "700",
  },
  detailsArrow: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
  },
  detailsChevron: {
    fontSize: 18,
    lineHeight: 20,
    fontWeight: "700",
  },
  skeletonCard: {
    height: 140,
    borderRadius: 14,
  },

  /* Table (wide content area) */
  table: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerRow: {
    minHeight: 40,
  },
  bodyRow: {
    minHeight: 54,
  },
  cell: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: "center",
  },
  headerText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cellText: {
    fontSize: 13,
    lineHeight: 19,
  },
  cellMuted: {
    fontSize: 12,
  },
  nameCell: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  initials: {
    fontSize: 12,
    fontWeight: "700",
  },
  statusCell: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 7,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  actionCell: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 4,
  },
  tableActionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  skeletonBody: {
    padding: 12,
    gap: 8,
  },
  skeletonRow: {
    height: 40,
    borderRadius: 10,
  },

  /* Footer */
  footer: {
    marginTop: 12,
    gap: 10,
  },
  pagination: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pageButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 22,
  },
});