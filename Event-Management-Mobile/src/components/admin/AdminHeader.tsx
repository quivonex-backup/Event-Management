import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { logout } from "../../api/auth";
import { useTheme } from "../../theme/ThemeProvider";
import ThemeSwitcher from "../ThemeSwitcher";
import { getPagePadding, pressFeedback } from "./adminUi";

type AdminHeaderProps = {
  title: string;
  onMenuPress: () => void;
  onNotificationsPress: () => void;
  onLogoutSuccess: () => void;
  menuOpen?: boolean;
  notificationsActive?: boolean;
  unreadNotifications?: number;
};

function BellIcon({ color, size = 19 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M13.73 21a2 2 0 0 1-3.46 0"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PaletteIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Circle cx={9} cy={10} r={1.4} fill={color} />
      <Circle cx={15} cy={10} r={1.4} fill={color} />
      <Circle cx={12} cy={15} r={1.4} fill={color} />
    </Svg>
  );
}

function LogoutIcon({ color, size = 17 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M16 17l5-5-5-5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M21 12H9"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function AdminHeader({
  title,
  onMenuPress,
  onNotificationsPress,
  onLogoutSuccess,
  menuOpen = false,
  notificationsActive = false,
  unreadNotifications = 0,
}: AdminHeaderProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const pending = useRef(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const compact = width < 400;
  const showLabels = width >= 540;
  const paddingHorizontal = getPagePadding(width);

  function closeConfirmation() {
    if (pending.current) return;

    setConfirmLogout(false);
    setError("");
  }

  async function handleLogout() {
    if (pending.current) return;

    pending.current = true;
    setLoggingOut(true);
    setError("");

    let succeeded = false;

    try {
      await logout("admin");
      succeeded = true;
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "Could not log out. Please try again.",
      );
    } finally {
      pending.current = false;
      setLoggingOut(false);
    }

    if (succeeded) {
      setConfirmLogout(false);
      onLogoutSuccess();
    }
  }

  return (
    <>
      <View
        style={[
          styles.headerOuter,
          {
            backgroundColor: colors.primary,
            borderBottomColor: colors.accent,
          },
        ]}
      >
        <View
          style={[
            styles.headerInner,
            {
              paddingHorizontal,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? "Close admin menu" : "Open admin menu"}
            accessibilityState={{ expanded: menuOpen }}
            onPress={onMenuPress}
            style={(state) => {
              const fb = pressFeedback(state);
              return [
                styles.menuButton,
                {
                  backgroundColor: fb.active
                    ? "rgba(255, 255, 255, 0.28)"
                    : "rgba(255, 255, 255, 0.16)",
                  borderColor: "rgba(255, 255, 255, 0.22)",
                  transform: [{ scale: fb.pressed ? 0.95 : 1 }],
                },
              ];
            }}
          >
            <View style={styles.menuLines} accessible={false}>
              <View
                style={[styles.menuLine, { backgroundColor: colors.onPrimary }]}
              />
              <View
                style={[
                  styles.menuLine,
                  styles.shortLine,
                  { backgroundColor: colors.onPrimary },
                ]}
              />
              <View
                style={[styles.menuLine, { backgroundColor: colors.onPrimary }]}
              />
            </View>
          </Pressable>

          <View style={styles.titleContainer}>
            <View style={styles.brandRow}>
              <View
                style={[
                  styles.brandDot,
                  { backgroundColor: colors.onPrimary },
                ]}
              />
              <Text
                numberOfLines={1}
                style={[styles.caption, { color: "rgba(255, 255, 255, 0.8)" }]}
              >
                ADMIN PANEL
              </Text>
            </View>

            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              accessibilityRole="header"
              style={[
                styles.title,
                compact && styles.titleCompact,
                { color: colors.onPrimary },
              ]}
            >
              {title}
            </Text>
          </View>

          <View style={styles.rightActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose color palette"
              onPress={() => setPaletteOpen(true)}
              style={(state) => {
                const fb = pressFeedback(state);
                return [
                  styles.actionPill,
                  {
                    backgroundColor: paletteOpen
                      ? colors.surface
                      : fb.active
                        ? "rgba(255, 255, 255, 0.28)"
                        : "rgba(255, 255, 255, 0.16)",
                    borderColor: paletteOpen
                      ? colors.surface
                      : "rgba(255, 255, 255, 0.24)",
                    transform: [{ scale: fb.pressed ? 0.96 : 1 }],
                  },
                ];
              }}
            >
              <PaletteIcon
                color={paletteOpen ? colors.primary : colors.onPrimary}
              />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                unreadNotifications > 0
                  ? `Notifications (${unreadNotifications} unread)`
                  : "Notifications"
              }
              accessibilityState={{ selected: notificationsActive }}
              onPress={onNotificationsPress}
              style={(state) => {
                const fb = pressFeedback(state);
                return [
                  styles.actionPill,
                  showLabels && styles.actionPillWide,
                  {
                    backgroundColor: notificationsActive
                      ? colors.surface
                      : fb.active
                        ? "rgba(255, 255, 255, 0.28)"
                        : "rgba(255, 255, 255, 0.16)",
                    borderColor: notificationsActive
                      ? colors.surface
                      : "rgba(255, 255, 255, 0.24)",
                    transform: [{ scale: fb.pressed ? 0.96 : 1 }],
                  },
                ];
              }}
            >
              <View style={styles.bellWrap}>
                <BellIcon
                  color={notificationsActive ? colors.primary : colors.onPrimary}
                />
                {unreadNotifications > 0 ? (
                  <View
                    style={[
                      styles.notifBadge,
                      {
                        backgroundColor: colors.accent,
                        borderColor: notificationsActive
                          ? colors.surface
                          : colors.primary,
                      },
                    ]}
                  >
                    <Text style={styles.notifBadgeText}>
                      {unreadNotifications > 99 ? "99+" : unreadNotifications}
                    </Text>
                  </View>
                ) : null}
              </View>

              {showLabels ? (
                <Text
                  style={[
                    styles.actionText,
                    {
                      color: notificationsActive
                        ? colors.primary
                        : colors.onPrimary,
                    },
                  ]}
                >
                  Alerts
                </Text>
              ) : null}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log out of admin account"
              onPress={() => {
                setError("");
                setConfirmLogout(true);
              }}
              style={(state) => {
                const fb = pressFeedback(state);
                return [
                  styles.actionPill,
                  !compact && styles.logoutPill,
                  {
                    backgroundColor: fb.active
                      ? "rgba(255, 255, 255, 0.28)"
                      : "rgba(255, 255, 255, 0.16)",
                    borderColor: "rgba(255, 255, 255, 0.28)",
                    transform: [{ scale: fb.pressed ? 0.96 : 1 }],
                  },
                ];
              }}
            >
              <LogoutIcon color={colors.onPrimary} />
              {!compact ? (
                <Text style={[styles.actionText, { color: colors.onPrimary }]}>
                  Log out
                </Text>
              ) : null}
            </Pressable>
          </View>
        </View>
      </View>

      <Modal
        visible={paletteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPaletteOpen(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Close color palette picker"
            onPress={() => setPaletteOpen(false)}
          />

          <View
            accessibilityViewIsModal
            style={[
              styles.dialog,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <ThemeSwitcher />

            <Pressable
              accessibilityRole="button"
              onPress={() => setPaletteOpen(false)}
              style={(state) => [
                styles.dialogButton,
                {
                  flexGrow: 0,
                  backgroundColor: pressFeedback(state).active
                    ? colors.primaryPressed
                    : colors.primary,
                },
              ]}
            >
              <Text style={[styles.dialogButtonText, { color: colors.onPrimary }]}>
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={confirmLogout}
        transparent
        animationType="fade"
        onRequestClose={closeConfirmation}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Cancel logout"
            disabled={loggingOut}
            onPress={closeConfirmation}
          />

          <View
            accessibilityViewIsModal
            style={[
              styles.dialog,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[styles.dialogTitle, { color: colors.text }]}
            >
              Log out?
            </Text>

            <Text style={[styles.dialogDescription, { color: colors.muted }]}>
              You can sign in again whenever you need to manage your events.
            </Text>

            {error ? (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[styles.errorText, { color: colors.error }]}
              >
                {error}
              </Text>
            ) : null}

            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                disabled={loggingOut}
                onPress={closeConfirmation}
                style={(state) => [
                  styles.dialogButton,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.border
                      : colors.soft,
                    opacity: loggingOut ? 0.6 : 1,
                  },
                ]}
              >
                <Text style={[styles.dialogButtonText, { color: colors.text }]}>
                  Stay signed in
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  disabled: loggingOut,
                  busy: loggingOut,
                }}
                disabled={loggingOut}
                onPress={() => void handleLogout()}
                style={(state) => [
                  styles.dialogButton,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.primaryPressed
                      : colors.primary,
                    opacity: loggingOut ? 0.7 : 1,
                  },
                ]}
              >
                {loggingOut ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <Text
                    style={[
                      styles.dialogButtonText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Log out
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerOuter: {
    borderBottomWidth: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  headerInner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  menuButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
  },
  menuLines: {
    width: 18,
    gap: 4,
  },
  menuLine: {
    height: 2,
    width: 18,
    borderRadius: 2,
  },
  shortLine: {
    width: 12,
  },
  titleContainer: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.85,
  },
  caption: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.9,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  titleCompact: {
    fontSize: 16,
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  actionPill: {
    minWidth: 42,
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    gap: 6,
  },
  actionPillWide: {
    paddingHorizontal: 12,
  },
  logoutPill: {
    paddingHorizontal: 12,
  },
  bellWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadge: {
    position: "absolute",
    top: -6,
    right: -8,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    lineHeight: 12,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "700",
  },
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
    padding: 24,
    borderWidth: 1,
    borderRadius: 20,
    gap: 14,
  },
  dialogTitle: {
    fontSize: 22,
    fontWeight: "700",
  },
  dialogDescription: {
    fontSize: 14,
    lineHeight: 22,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 20,
  },
  dialogActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  dialogButton: {
    flexGrow: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  dialogButtonText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
});
