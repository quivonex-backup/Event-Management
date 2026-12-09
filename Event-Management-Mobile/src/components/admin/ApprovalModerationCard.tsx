import { useState } from "react";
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
import { ConfirmModal, pressFeedback, StatusBadge } from "./adminUi";

type Props = {
  resourceLabel: string;
  recordId: number;
  status: string;
  approveEndpoint: string;
  rejectEndpoint: string;
  currentReason?: string | null;
  onUpdated: () => void;
};

type Decision = "approve" | "reject";

export default function ApprovalModerationCard({
  resourceLabel,
  recordId,
  status,
  approveEndpoint,
  rejectEndpoint,
  currentReason,
  onUpdated,
}: Props) {
  const { colors } = useTheme();
  const normalizedStatus = String(status || "").trim().toUpperCase();
  const isApproved = normalizedStatus === "APPROVED";
  const isRejected = normalizedStatus === "REJECTED";

  const [reason, setReason] = useState(currentReason ?? "");
  const [confirmDecision, setConfirmDecision] = useState<Decision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");

  function openConfirm(decision: Decision) {
    setValidationError("");
    setRequestError("");
    setFeedbackMessage("");

    if (decision === "reject" && reason.trim().length < 3) {
      setValidationError(
        `Please enter a clear reason (at least 3 characters) before rejecting this ${resourceLabel}.`,
      );
      return;
    }

    setConfirmDecision(decision);
  }

  async function executeDecision() {
    if (!confirmDecision || submitting) return;

    const cleanReason = reason.trim();
    const endpoint =
      confirmDecision === "approve" ? approveEndpoint : rejectEndpoint;

    setSubmitting(true);
    setRequestError("");

    try {
      await apiRequest<unknown>(endpoint, {
        method: "POST",
        session: "admin",
        body: {
          id: recordId,
          ...(cleanReason ? { reason: cleanReason } : {}),
        },
      });

      setConfirmDecision(null);
      setFeedbackMessage(
        confirmDecision === "approve"
          ? `${resourceLabel.charAt(0).toUpperCase() + resourceLabel.slice(1)} approved successfully.`
          : `${resourceLabel.charAt(0).toUpperCase() + resourceLabel.slice(1)} rejected successfully.`,
      );
      onUpdated();
    } catch (err) {
      setRequestError(
        err instanceof Error
          ? err.message
          : `Could not ${confirmDecision} this ${resourceLabel}.`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.wrap, { borderTopColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text
            accessibilityRole="header"
            style={[styles.heading, { color: colors.text }]}
          >
            Moderation actions
          </Text>
          <Text style={[styles.helper, { color: colors.muted }]}>
            Approve to publish, or enter a reason and reject this {resourceLabel}.
          </Text>
        </View>
        <StatusBadge value={status || "PENDING"} />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: colors.muted }]}>
          Review note / rejection reason
        </Text>
        <TextInput
          accessibilityLabel={`Review note or rejection reason for ${resourceLabel}`}
          value={reason}
          onChangeText={(value) => {
            setReason(value);
            setValidationError("");
            setRequestError("");
          }}
          multiline
          placeholder="Optional note when approving, or required reason when rejecting…"
          placeholderTextColor={colors.placeholder}
          editable={!submitting}
          style={[
            styles.input,
            {
              color: colors.text,
              backgroundColor: colors.background,
              borderColor: validationError ? colors.error : colors.inputBorder,
            },
          ]}
        />
      </View>

      {validationError ? (
        <Text
          accessibilityRole="alert"
          style={[styles.alertText, { color: colors.error }]}
        >
          {validationError}
        </Text>
      ) : null}

      {requestError && !confirmDecision ? (
        <Text
          accessibilityRole="alert"
          style={[styles.alertText, { color: colors.error }]}
        >
          {requestError}
        </Text>
      ) : null}

      {feedbackMessage ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{feedbackMessage}</Text>
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        {!isApproved ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Approve ${resourceLabel}`}
            disabled={submitting}
            onPress={() => openConfirm("approve")}
            style={(state) => [
              styles.actionBtn,
              {
                backgroundColor: pressFeedback(state).active
                  ? "#0B532A"
                  : "#0F6B36",
                borderColor: "#0F6B36",
                opacity: submitting ? 0.6 : 1,
              },
            ]}
          >
            {submitting && confirmDecision === "approve" ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>
                {`Approve ${resourceLabel}`}
              </Text>
            )}
          </Pressable>
        ) : null}

        {!isRejected ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reject ${resourceLabel}`}
            disabled={submitting}
            onPress={() => openConfirm("reject")}
            style={(state) => [
              styles.actionBtn,
              {
                backgroundColor: pressFeedback(state).active
                  ? colors.errorBorder
                  : colors.errorBackground,
                borderColor: colors.error,
                opacity: submitting ? 0.6 : 1,
              },
            ]}
          >
            {submitting && confirmDecision === "reject" ? (
              <ActivityIndicator size="small" color={colors.error} />
            ) : (
              <Text style={[styles.actionBtnText, { color: colors.error }]}>
                {`Reject ${resourceLabel}`}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>

      <ConfirmModal
        visible={confirmDecision !== null}
        title={
          confirmDecision === "approve"
            ? `Approve ${resourceLabel}?`
            : `Reject ${resourceLabel}?`
        }
        message={
          confirmDecision === "approve"
            ? `This will mark the ${resourceLabel} as approved and make it eligible for live visibility.`
            : `This will reject the ${resourceLabel} with the reason: "${reason.trim()}".`
        }
        confirmLabel={
          confirmDecision === "approve" ? "Confirm approve" : "Confirm reject"
        }
        destructive={confirmDecision === "reject"}
        busy={submitting}
        error={confirmDecision ? requestError : ""}
        onCancel={() => {
          if (!submitting) {
            setConfirmDecision(null);
            setRequestError("");
          }
        }}
        onConfirm={() => void executeDecision()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerCopy: {
    flex: 1,
    minWidth: 180,
    gap: 3,
  },
  heading: {
    fontSize: 14,
    fontWeight: "700",
  },
  helper: {
    fontSize: 12,
    lineHeight: 18,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
  },
  input: {
    minHeight: 54,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 10,
    fontSize: 13,
    textAlignVertical: "top",
  },
  alertText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
  successBox: {
    backgroundColor: "#E6F4EA",
    borderColor: "#A7D7B8",
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  successText: {
    color: "#0F6B36",
    fontSize: 12,
    fontWeight: "600",
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  actionBtn: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
});
