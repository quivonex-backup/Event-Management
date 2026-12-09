import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Linking,
  Platform,
  Pressable,
  type PressableStateCallbackType,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import { ADMIN_MAX_WIDTH, getPagePadding } from "./adminUi";

/* -------------------------------------------------------------------------- */
/* Types and constants                                                        */
/* -------------------------------------------------------------------------- */

type UserDetails = {
  id: number;
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  is_verified: boolean;
  date_joined: string;
  last_login: string | null;
};

type AdminUserDetailsPageProps = {
  userId: number;
  onBack: () => void;
  /** Optional content (for example block/unblock actions) shown under the card, inside the same scroll area. */
  footer?: ReactNode;
};

/** Pressable state. Hover and focus are only reported on web. */
type PressState = PressableStateCallbackType & {
  hovered?: boolean;
  focused?: boolean;
};

const MAX_PAGE_WIDTH = ADMIN_MAX_WIDTH;

/** The native animation driver is not available on web. */
const NATIVE_DRIVER = Platform.OS !== "web";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
}

function feedback(state: PressableStateCallbackType) {
  const { pressed, hovered, focused } = state as PressState;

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

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                      */
/* -------------------------------------------------------------------------- */

/** Fades and slides its content in once when it first appears. */
function Reveal({
  children,
  delay,
  reduced,
}: {
  children: ReactNode;
  delay: number;
  reduced: boolean;
}) {
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return undefined;
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });

    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [8, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Pulsing placeholder shown during the first load. */
function Skeleton({ color, reduced }: { color: string; reduced: boolean }) {
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.6);
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: NATIVE_DRIVER,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [reduced, opacity]);

  return (
    <Animated.View
      accessible={false}
      style={[styles.skeleton, { backgroundColor: color, opacity }]}
    />
  );
}

/** Compact button with a small press-scale and hover/focus colour change. */
function ActionButton({
  label,
  accessibilityLabel,
  onPress,
  reduced,
  solid,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  reduced: boolean;
  solid: boolean;
}) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  function scaleTo(value: number) {
    if (reduced) return;

    Animated.spring(scale, {
      toValue: value,
      speed: 40,
      bounciness: 0,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      onPressIn={() => scaleTo(0.96)}
      onPressOut={() => scaleTo(1)}
    >
      {(state) => {
        const fb = feedback(state);

        return (
          <Animated.View
            style={[
              styles.actionButton,
              {
                transform: [{ scale }],
                backgroundColor: solid
                  ? colors.primary
                  : fb.active
                    ? colors.border
                    : colors.soft,
                borderColor: fb.focused ? colors.primary : "transparent",
                opacity: solid && fb.active ? 0.88 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.actionText,
                { color: solid ? colors.onPrimary : colors.primary },
              ]}
            >
              {label}
            </Text>
          </Animated.View>
        );
      }}
    </Pressable>
  );
}

/** Small label above a value. */
function Field({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <Text selectable style={[styles.value, { color: colors.text }]}>
        {value || "—"}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function AdminUserDetailsPage({
  userId,
  onBack,
  footer,
}: AdminUserDetailsPageProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [user, setUser] = useState<UserDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [pulling, setPulling] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const padding = getPagePadding(width);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      setLoading(true);
      setError("");

      try {
        if (!Number.isSafeInteger(userId) || userId < 1) {
          throw new Error("Invalid user ID.");
        }

        const result = await apiRequest<UserDetails>(
          "admin/users/detail/",
          {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: {
              id: userId,
            },
          },
        );

        if (
          result?.id !== userId ||
          typeof result.email !== "string" ||
          typeof result.is_active !== "boolean"
        ) {
          throw new Error("The user service returned an unexpected response.");
        }

        if (!controller.signal.aborted) setUser(result);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load user details.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setPulling(false);
        }
      }
    }

    void loadUser();

    return () => controller.abort();
  }, [userId, attempt]);

  /* Keep showing the last loaded user while refreshing, but never another user's data */
  const visibleUser = user && user.id === userId ? user : null;

  const fullName = visibleUser
    ? [visibleUser.first_name, visibleUser.last_name].filter(Boolean).join(" ")
    : "";

  const initials = visibleUser
    ? (
        `${visibleUser.first_name?.[0] ?? ""}${visibleUser.last_name?.[0] ?? ""}` ||
        visibleUser.email.slice(0, 1)
      ).toUpperCase()
    : "";

  function openLink(url: string) {
    Linking.openURL(url).catch(() => undefined);
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { padding }]}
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
      {/* Back + title on one line */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to users"
          hitSlop={{ top: 4, bottom: 4 }}
          onPress={onBack}
          style={(state) => [
            styles.backButton,
            {
              backgroundColor: feedback(state).active
                ? colors.border
                : colors.soft,
            },
          ]}
        >
          <Text style={[styles.backText, { color: colors.primary }]}>
            ‹ Users
          </Text>
        </Pressable>

        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.text }]}
        >
          User details
        </Text>
      </View>

      {loading && !visibleUser && !error ? (
        <View accessibilityLabel="Loading user details">
          <Skeleton color={colors.soft} reduced={reduced} />
        </View>
      ) : null}

      {error ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.error },
          ]}
        >
          <Text
            accessibilityRole="alert"
            style={[styles.errorText, { color: colors.error }]}
          >
            {error}
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => setAttempt((value) => value + 1)}
            style={(state) => [
              styles.retryButton,
              {
                backgroundColor: colors.primary,
                opacity: loading ? 0.5 : feedback(state).active ? 0.85 : 1,
              },
            ]}
          >
            <Text style={[styles.actionText, { color: colors.onPrimary }]}>
              {loading ? "Loading…" : "Try again"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {visibleUser ? (
        <View
          key={visibleUser.id}
          style={[styles.stack, { opacity: loading ? 0.6 : 1 }]}
        >
          <Reveal delay={0} reduced={reduced}>
            {/* One compact card: identity, actions and all details */}
            <View
              style={[
                styles.card,
                styles.shadow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.headerRow}>
                <View style={styles.identity}>
                  <View
                    style={[styles.avatar, { backgroundColor: colors.soft }]}
                  >
                    <Text style={[styles.initials, { color: colors.primary }]}>
                      {initials}
                    </Text>
                    <View
                      accessible={false}
                      style={[
                        styles.avatarDot,
                        {
                          backgroundColor: visibleUser.is_active
                            ? colors.primary
                            : colors.error,
                          borderColor: colors.surface,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.identityCopy}>
                    <Text
                      selectable
                      style={[
                        styles.name,
                        { color: fullName ? colors.text : colors.muted },
                      ]}
                    >
                      {fullName || "Name not provided"}
                    </Text>

                    <View style={styles.tags}>
                      <Text
                        style={[
                          styles.pill,
                          {
                            color: colors.primary,
                            backgroundColor: colors.soft,
                          },
                        ]}
                      >
                        {visibleUser.role.toLowerCase()}
                      </Text>
                      <Text
                        style={[
                          styles.pill,
                          {
                            color: visibleUser.is_active
                              ? colors.primary
                              : colors.error,
                            backgroundColor: colors.soft,
                          },
                        ]}
                      >
                        {visibleUser.is_active ? "Active" : "Inactive"}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.actions}>
                  <ActionButton
                    label="Email"
                    accessibilityLabel={`Send an email to ${visibleUser.email}`}
                    reduced={reduced}
                    solid
                    onPress={() => openLink(`mailto:${visibleUser.email}`)}
                  />
                  {visibleUser.phone ? (
                    <ActionButton
                      label="Call"
                      accessibilityLabel={`Call ${visibleUser.phone}`}
                      reduced={reduced}
                      solid={false}
                      onPress={() => openLink(`tel:${visibleUser.phone}`)}
                    />
                  ) : null}
                </View>
              </View>

              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />

              <View style={styles.fields}>
                <Field label="Email address" value={visibleUser.email} />
                <Field label="Phone number" value={visibleUser.phone} />
                <Field
                  label="Email verified"
                  value={visibleUser.is_verified ? "Yes" : "No"}
                />
                <Field
                  label="Joined"
                  value={formatDate(visibleUser.date_joined)}
                />
                <Field
                  label="Last login"
                  value={formatDate(visibleUser.last_login)}
                />
              </View>
            </View>
          </Reveal>

          {footer ? (
            <Reveal delay={120} reduced={reduced}>
              {footer}
            </Reveal>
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
  content: {
    width: "100%",
    maxWidth: MAX_PAGE_WIDTH,
    alignSelf: "center",
    paddingBottom: 24,
    gap: 10,
  },
  stack: {
    gap: 10,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
  },
  backButton: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  backText: {
    fontSize: 13,
    fontWeight: "600",
  },
  shadow: {
    shadowColor: "#000000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  card: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
    gap: 12,
  },

  /* Header */
  headerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  identity: {
    flex: 1,
    flexBasis: 220,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  identityCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  initials: {
    fontSize: 14,
    fontWeight: "700",
  },
  avatarDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderWidth: 2,
    borderRadius: 6,
  },
  name: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
    fontSize: 10,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    minHeight: 36,
    minWidth: 70,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: 8,
  },
  actionText: {
    fontSize: 12,
    fontWeight: "700",
  },

  /* Details */
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  fields: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 12,
  },
  field: {
    flexGrow: 1,
    flexBasis: 170,
    minWidth: 0,
    gap: 1,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
  },
  value: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },

  /* Loading and errors */
  skeleton: {
    height: 150,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: "flex-start",
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 8,
  },
});