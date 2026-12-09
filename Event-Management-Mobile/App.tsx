import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import AdminLoginPage from "./src/components/admin/AdminLoginPage";
import AdminLayout from "./src/layouts/AdminLayout";

import { getCurrentUser, type AuthUser } from "./src/api/auth";
import { ApiError } from "./src/api/client";
import { clearTokens, getTokens } from "./src/api/tokenStorage";
import {
  ThemeProvider,
  useTheme,
} from "./src/theme/ThemeProvider";

function AdminApp() {
  const { colors, isThemeReady } = useTheme();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      setCheckingSession(true);
      setError("");

      try {
        const tokens = await getTokens("admin");

        if (!tokens || controller.signal.aborted) return;

        const account = await getCurrentUser(
          "admin",
          controller.signal,
        );

        if (account.role !== "ADMIN") {
          await clearTokens("admin");
          return;
        }

        if (!controller.signal.aborted) {
          setUser(account);
        }
      } catch (sessionError) {
        if (controller.signal.aborted) return;

        if (
          sessionError instanceof ApiError &&
          (sessionError.status === 401 || sessionError.status === 403)
        ) {
          try {
            await clearTokens("admin");
          } catch {
            if (!controller.signal.aborted) {
              setError("Could not clear your expired session. Please retry.");
            }
          }
        } else {
          setError(
            sessionError instanceof Error
              ? sessionError.message
              : "Could not check your saved session.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setCheckingSession(false);
        }
      }
    }

    void restoreSession();

    return () => controller.abort();
  }, [attempt]);

  if (!isThemeReady || checkingSession) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />

        <Text style={[styles.message, { color: colors.muted }]}>
          Opening admin panel…
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View
        style={[
          styles.centered,
          { backgroundColor: colors.background },
        ]}
      >
        <Text
          accessibilityRole="alert"
          style={[styles.message, { color: colors.error }]}
        >
          {error}
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => setAttempt((value) => value + 1)}
          style={[
            styles.button,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text
            style={[
              styles.buttonText,
              { color: colors.onPrimary },
            ]}
          >
            Try again
          </Text>
        </Pressable>
      </View>
    );
  }

  if (!user) {
    return <AdminLoginPage onLoginSuccess={setUser} />;
  }

  return <AdminLayout onLogoutSuccess={() => setUser(null)} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <StatusBar style="dark" />
      <AdminApp />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 20,
  },
  message: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
  button: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: "600",
  },
});