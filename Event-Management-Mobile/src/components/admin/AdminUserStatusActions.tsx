import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";

type AdminUserStatusActionsProps = {
  userId: number;
  isActive: boolean;
  onUpdated: () => void;
};

export default function AdminUserStatusActions({
  userId,
  isActive,
  onUpdated,
}: AdminUserStatusActionsProps) {
  const { colors } = useTheme();
  const pending = useRef(false);

  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const action = isActive ? "block" : "unblock";
  const actionLabel = isActive ? "Block user" : "Unblock user";
  /* Blocking is destructive, so it uses the error colour */
  const accent = isActive ? colors.error : colors.primary;

  function cancelAction() {
    setConfirming(false);
    setReason("");
    setError("");
  }

  async function handleConfirm() {
    if (pending.current) return;

    setError("");

    const cleanedReason = reason.trim();

    if (isActive && !cleanedReason) {
      setError("Enter a reason for blocking this user.");
      return;
    }

    pending.current = true;
    setSaving(true);

    let succeeded = false;

    try {
      await apiRequest<unknown>(`admin/users/${action}/`, {
        method: "POST",
        session: "admin",
        body: {
          id: userId,
          reason: cleanedReason,
        },
      });

      succeeded = true;
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not update account access.",
      );
    } finally {
      pending.current = false;
      setSaving(false);
    }

    if (succeeded) {
      cancelAction();
      onUpdated();
    }
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            Account access
          </Text>
          <Text style={[styles.description, { color: colors.muted }]}>
            {isActive
              ? "Blocking prevents login and ends active sessions."
              : "Unblocking allows this user to log in again."}
          </Text>
        </View>

        {!confirming ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => setConfirming(true)}
            style={(state) => [
              styles.button,
              {
                borderColor: accent,
                opacity: state.pressed ? 0.7 : 1,
                /* hovered is only reported on web */
                backgroundColor: (state as { hovered?: boolean }).hovered
                  ? colors.soft
                  : "transparent",
                transform: [{ scale: state.pressed ? 0.96 : 1 }],
              },
            ]}
          >
            <Text style={[styles.buttonText, { color: accent }]}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {confirming ? (
        <>
          <TextInput
            accessibilityLabel={`Reason for ${action}ing`}
            placeholder={
              isActive ? "Reason for blocking (required)" : "Reason (optional)"
            }
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: error ? colors.error : colors.inputBorder,
              },
            ]}
            value={reason}
            onChangeText={(value) => {
              setReason(value);
              setError("");
            }}
            maxLength={1000}
            multiline
            autoFocus
            editable={!saving}
          />

          {error ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.description, { color: colors.error }]}
            >
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              hitSlop={6}
              disabled={saving}
              onPress={cancelAction}
              style={({ pressed }) => [
                styles.button,
                {
                  borderColor: colors.border,
                  opacity: saving ? 0.6 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>
                Cancel
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Confirm ${action}`}
              accessibilityState={{ disabled: saving, busy: saving }}
              hitSlop={6}
              disabled={saving}
              onPress={() => void handleConfirm()}
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: accent,
                  borderColor: accent,
                  opacity: saving ? 0.6 : pressed ? 0.8 : 1,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                  Confirm {action}
                </Text>
              )}
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
    gap: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
  },
  description: {
    fontSize: 12,
    lineHeight: 17,
  },
  input: {
    minHeight: 64,
    padding: 8,
    borderWidth: 1,
    borderRadius: 8,
    fontSize: 13,
    textAlignVertical: "top",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 8,
  },
  button: {
    minHeight: 34,
    minWidth: 80,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 8,
  },
  buttonText: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "none",
  },
});