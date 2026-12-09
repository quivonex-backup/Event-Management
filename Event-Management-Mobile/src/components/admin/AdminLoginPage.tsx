import { type ComponentRef, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { login, type AuthUser } from "../../api/auth";
import { useTheme } from "../../theme/ThemeProvider";

type Props = {
  onLoginSuccess: (user: AuthUser) => void;
};

export default function AdminLoginPage({ onLoginSuccess }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const pending = useRef(false);
  const compact = width < 480;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState<"email" | "password" | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hovered, setHovered] = useState(false);

  const emailError =
    submitted && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? "Enter a valid email address."
      : "";

  const passwordError =
    submitted && !password ? "Enter your password." : "";

  async function handleLogin() {
    if (pending.current) return;

    setSubmitted(true);
    setError("");

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !password
    ) {
      return;
    }

    pending.current = true;
    setSaving(true);

    let account: AuthUser;

    try {
      account = await login(
        { email: email.trim(), password },
        "admin",
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not sign in. Please try again.",
      );
      return;
    } finally {
      pending.current = false;
      setSaving(false);
    }

    setPassword("");
    onLoginSuccess(account);
  }

  function fieldBorder(field: "email" | "password", invalid: boolean) {
    if (invalid) return colors.error;
    return focused === field ? colors.primary : colors.inputBorder;
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          compact && styles.contentCompact,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.card,
            compact && styles.cardCompact,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopColor: colors.primary,
            },
          ]}
        >
          <View style={styles.brand}>
            <View
              style={[
                styles.brandMark,
                { backgroundColor: colors.soft },
              ]}
            >
              <Text style={[styles.brandInitials, { color: colors.primary }]}>
                EM
              </Text>
            </View>

            <View style={styles.brandCopy}>
              <Text style={[styles.brandName, { color: colors.text }]}>
                Event Management
              </Text>
              <Text style={[styles.brandCaption, { color: colors.muted }]}>
                Administration
              </Text>
            </View>
          </View>

          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            Welcome back
          </Text>

          <Text style={[styles.description, { color: colors.muted }]}>
            Sign in to manage your events, suppliers and bookings.
          </Text>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>
              Email address
            </Text>

            <TextInput
              accessibilityLabel="Email address"
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: fieldBorder("email", Boolean(emailError)),
                },
              ]}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setError("");
              }}
              placeholder="name@company.com"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="username"
              textContentType="username"
              maxLength={254}
              editable={!saving}
              returnKeyType="next"
              onFocus={() => setFocused("email")}
              onBlur={() => setFocused(null)}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            {emailError ? (
              <Text style={[styles.fieldError, { color: colors.error }]}>
                {emailError}
              </Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>
              Password
            </Text>

            <View
              style={[
                styles.passwordField,
                {
                  borderColor: fieldBorder(
                    "password",
                    Boolean(passwordError),
                  ),
                },
              ]}
            >
              <TextInput
                ref={passwordRef}
                accessibilityLabel="Password"
                style={[styles.passwordInput, { color: colors.text }]}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setError("");
                }}
                placeholder="Enter your password"
                placeholderTextColor={colors.placeholder}
                secureTextEntry={!visible}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                maxLength={128}
                editable={!saving}
                returnKeyType="go"
                onFocus={() => setFocused("password")}
                onBlur={() => setFocused(null)}
                onSubmitEditing={() => void handleLogin()}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={visible ? "Hide password" : "Show password"}
                onPress={() => setVisible((value) => !value)}
                style={styles.visibilityButton}
              >
                <Text style={[styles.visibilityText, { color: colors.primary }]}>
                  {visible ? "Hide" : "Show"}
                </Text>
              </Pressable>
            </View>

            {passwordError ? (
              <Text style={[styles.fieldError, { color: colors.error }]}>
                {passwordError}
              </Text>
            ) : null}
          </View>

          {error ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: colors.errorBackground,
                  borderColor: colors.errorBorder,
                },
              ]}
            >
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[styles.errorText, { color: colors.error }]}
              >
                {error}
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
            disabled={saving}
            onHoverIn={() => setHovered(true)}
            onHoverOut={() => setHovered(false)}
            onPress={() => void handleLogin()}
            style={({ pressed }) => [
              styles.submitButton,
              {
                backgroundColor:
                  pressed || hovered
                    ? colors.primaryPressed
                    : colors.primary,
                opacity: saving ? 0.7 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : null}

            <Text style={[styles.submitText, { color: colors.onPrimary }]}>
              {saving ? "Signing in…" : "Sign in"}
            </Text>

            {!saving ? (
              <Text
                accessible={false}
                style={[styles.arrow, { color: colors.onPrimary }]}
              >
                →
              </Text>
            ) : null}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  contentCompact: {
    paddingHorizontal: 14,
    paddingVertical: 20,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    padding: 28,
    borderWidth: 1,
    borderTopWidth: 4,
    borderRadius: 22,
    shadowColor: "#18383D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3,
  },
  cardCompact: {
    padding: 20,
    borderRadius: 18,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 36,
  },
  brandMark: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  brandInitials: {
    fontSize: 18,
    fontWeight: "800",
  },
  brandCopy: {
    flex: 1,
  },
  brandName: {
    fontSize: 16,
    fontWeight: "700",
  },
  brandCaption: {
    marginTop: 3,
    fontSize: 13,
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  description: {
    marginTop: 10,
    marginBottom: 28,
    fontSize: 15,
    lineHeight: 24,
  },
  field: {
    gap: 8,
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
  },
  input: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 12,
    fontSize: 16,
  },
  passwordField: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 16,
  },
  visibilityButton: {
    minWidth: 58,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  visibilityText: {
    fontSize: 13,
    fontWeight: "700",
  },
  fieldError: {
    fontSize: 13,
    lineHeight: 20,
  },
  errorBox: {
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 22,
  },
  submitButton: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 14,
    borderRadius: 12,
    gap: 10,
    marginTop: 4,
  },
  submitText: {
    fontSize: 16,
    fontWeight: "700",
  },
  arrow: {
    fontSize: 21,
  },
});