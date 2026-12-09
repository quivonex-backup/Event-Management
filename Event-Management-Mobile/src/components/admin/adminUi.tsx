import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  type PressableStateCallbackType,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import type { ThemeColors } from "../../theme/colors";
import { useTheme } from "../../theme/ThemeProvider";

export const ADMIN_MAX_WIDTH = 1280;

export function getPagePadding(width: number): number {
  if (width >= 900) return 24;
  if (width >= 480) return 16;
  return 12;
}

export const NATIVE_DRIVER = Platform.OS !== "web";

export type PressState = PressableStateCallbackType & {
  hovered?: boolean;
  focused?: boolean;
};

export function pressFeedback(state: PressableStateCallbackType) {
  const { hovered, focused, pressed } = state as PressState;
  return {
    pressed,
    hovered: Boolean(hovered),
    focused: Boolean(focused),
    active: pressed || Boolean(hovered) || Boolean(focused),
  };
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => undefined);

    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );

    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduced;
}

export function Reveal({
  children,
  delay = 0,
  reduced,
  style,
}: {
  children: ReactNode;
  delay?: number;
  reduced: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return undefined;
    }

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 240,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
  }, [delay, progress, reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function SkeletonBlock({
  height = 72,
  reduced,
  style,
}: {
  height?: number;
  reduced: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.65);
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 650,
          useNativeDriver: NATIVE_DRIVER,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);

  return (
    <Animated.View
      accessible={false}
      style={[
        styles.skeleton,
        { height, backgroundColor: colors.soft, borderColor: colors.border, opacity },
        style,
      ]}
    />
  );
}

export function readableLabel(value: string): string {
  return value
    .replace(/\./g, " ")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function extractByPath(record: unknown, path: string): unknown {
  if (!record || typeof record !== "object") return undefined;

  const segments = path.split(".");
  let current: unknown = record;

  for (const seg of segments) {
    if (current === null || current === undefined || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[seg];
  }

  return current;
}

export function pickFirstValue(record: unknown, paths: string[]): unknown {
  for (const path of paths) {
    const val = extractByPath(record, path);
    if (val !== undefined && val !== null && val !== "") {
      return val;
    }
  }
  return undefined;
}

export function formatCurrency(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatDateTime(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value !== "string") return String(value);

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRating(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "—";
  const clamped = Math.min(5, Math.max(0, Math.round(num)));
  return `${"★".repeat(clamped)}${"☆".repeat(5 - clamped)} (${num.toFixed(1).replace(/\.0$/, "")})`;
}

export function isLikelyDateKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower.endsWith("_at") ||
    lower.endsWith("_date") ||
    lower === "date" ||
    lower === "timestamp" ||
    lower === "date_joined" ||
    lower === "last_login"
  );
}

export function isLikelyCurrencyKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower.includes("amount") ||
    lower.includes("price") ||
    lower.includes("revenue") ||
    lower.includes("budget") ||
    lower.endsWith("_fee") ||
    lower === "fee" ||
    lower === "total_paid"
  );
}

export function statusPalette(
  rawStatus: unknown,
  colors: ThemeColors,
): { bg: string; fg: string; label: string } {
  if (typeof rawStatus === "boolean") {
    return rawStatus
      ? { bg: "#E6F4EA", fg: "#0F6B36", label: "Active" }
      : { bg: colors.soft, fg: colors.muted, label: "Inactive" };
  }

  const text = String(rawStatus ?? "").trim();
  const upper = text.toUpperCase();

  if (
    [
      "APPROVED",
      "ACTIVE",
      "PAID",
      "SUCCESS",
      "SUCCEEDED",
      "COMPLETED",
      "RESOLVED",
      "VERIFIED",
      "CONFIRMED",
      "CONNECTED",
      "PUBLISHED",
      "ACCEPTED",
    ].includes(upper)
  ) {
    return { bg: "#E6F4EA", fg: "#0F6B36", label: readableLabel(text.toLowerCase()) };
  }

  if (
    [
      "PENDING",
      "PENDING_APPROVAL",
      "OPEN",
      "IN_PROGRESS",
      "UNDER_REVIEW",
      "PROCESSING",
      "NEW",
      "TRIAL",
      "WAITING",
    ].includes(upper)
  ) {
    return { bg: "#FEF3C7", fg: "#92400E", label: readableLabel(text.toLowerCase()) };
  }

  if (
    [
      "REJECTED",
      "FAILED",
      "CANCELLED",
      "CANCELED",
      "BLOCKED",
      "EXPIRED",
      "SUSPENDED",
      "INACTIVE",
      "REFUNDED",
      "DECLINED",
      "HIGH",
      "URGENT",
    ].includes(upper)
  ) {
    return {
      bg: colors.errorBackground,
      fg: colors.error,
      label: readableLabel(text.toLowerCase()),
    };
  }

  if (["CLOSED", "ARCHIVED", "LOW"].includes(upper)) {
    return { bg: colors.soft, fg: colors.muted, label: readableLabel(text.toLowerCase()) };
  }

  return {
    bg: colors.soft,
    fg: colors.primary,
    label: text ? readableLabel(text.toLowerCase()) : "—",
  };
}

export function StatusBadge({ value }: { value: unknown }) {
  const { colors } = useTheme();
  const { bg, fg, label } = statusPalette(value, colors);

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text numberOfLines={1} style={[styles.badgeText, { color: fg }]}>
        {label}
      </Text>
    </View>
  );
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  destructive = false,
  busy = false,
  error = "",
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <View style={styles.modalOverlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          disabled={busy}
          onPress={onCancel}
          style={StyleSheet.absoluteFill}
        />

        <View
          accessibilityViewIsModal
          style={[
            styles.modalCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.modalTitle, { color: colors.text }]}
          >
            {title}
          </Text>

          <Text style={[styles.modalBody, { color: colors.muted }]}>
            {message}
          </Text>

          {error ? (
            <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 13 }}>
              {error}
            </Text>
          ) : null}

          <View style={styles.modalActions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onCancel}
              style={(state) => [
                styles.modalBtn,
                {
                  backgroundColor: pressFeedback(state).active
                    ? colors.border
                    : colors.soft,
                  opacity: busy ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.modalBtnText, { color: colors.text }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={onConfirm}
              style={(state) => [
                styles.modalBtn,
                {
                  backgroundColor: destructive ? colors.error : colors.primary,
                  opacity: busy ? 0.65 : pressFeedback(state).active ? 0.88 : 1,
                },
              ]}
            >
              <Text style={[styles.modalBtnText, { color: colors.onPrimary }]}>
                {busy ? "Working…" : confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    borderRadius: 12,
    borderWidth: 1,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(10, 20, 28, 0.45)",
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalBody: {
    fontSize: 14,
    lineHeight: 21,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 6,
  },
  modalBtn: {
    minHeight: 42,
    minWidth: 90,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  modalBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
