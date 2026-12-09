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
  ticketId: number;
  status: string;
  onUpdated: () => void;
};

export default function SupportTicketActionsCard({
  ticketId,
  status,
  onUpdated,
}: Props) {
  const { colors } = useTheme();
  const normalizedStatus = String(status || "").trim().toUpperCase();
  const isClosed = normalizedStatus === "CLOSED";

  const [replyMessage, setReplyMessage] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  async function handleSendReply() {
    const cleanMessage = replyMessage.trim();
    setError("");
    setFeedback("");

    if (!cleanMessage) {
      setError("Please enter a reply message before sending.");
      return;
    }

    setSendingReply(true);

    try {
      await apiRequest<unknown>("admin/support/tickets/reply/", {
        method: "POST",
        session: "admin",
        body: { id: ticketId, message: cleanMessage },
      });

      setReplyMessage("");
      setFeedback("Reply sent successfully.");
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send support reply.",
      );
    } finally {
      setSendingReply(false);
    }
  }

  async function handleCloseTicket() {
    if (closing) return;

    setClosing(true);
    setError("");
    setFeedback("");

    try {
      await apiRequest<unknown>("admin/support/tickets/close/", {
        method: "POST",
        session: "admin",
        body: { id: ticketId },
      });

      setConfirmClose(false);
      setFeedback("Ticket closed.");
      onUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not close this ticket.",
      );
    } finally {
      setClosing(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text
            accessibilityRole="header"
            style={[styles.heading, { color: colors.text }]}
          >
            Support actions
          </Text>
          <Text style={[styles.helper, { color: colors.muted }]}>
            Respond directly to the requester or close the ticket once resolved.
          </Text>
        </View>
        <StatusBadge value={status || "OPEN"} />
      </View>

      <TextInput
        accessibilityLabel="Support ticket admin reply"
        value={replyMessage}
        onChangeText={(value) => {
          setReplyMessage(value);
          setError("");
        }}
        multiline
        editable={!sendingReply && !closing && !isClosed}
        placeholder={
          isClosed
            ? "This support ticket is closed."
            : "Write a response to send to the requester…"
        }
        placeholderTextColor={colors.placeholder}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.background,
            borderColor: error ? colors.error : colors.inputBorder,
            opacity: isClosed ? 0.65 : 1,
          },
        ]}
      />

      {error && !confirmClose ? (
        <Text accessibilityRole="alert" style={[styles.alert, { color: colors.error }]}>
          {error}
        </Text>
      ) : null}

      {feedback ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{feedback}</Text>
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          disabled={sendingReply || closing || isClosed}
          onPress={() => void handleSendReply()}
          style={(state) => [
            styles.btn,
            {
              backgroundColor: pressFeedback(state).active
                ? colors.primaryPressed
                : colors.primary,
              borderColor: colors.primary,
              opacity: sendingReply || closing || isClosed ? 0.55 : 1,
            },
          ]}
        >
          {sendingReply ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>
              Send reply
            </Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={sendingReply || closing || isClosed}
          onPress={() => {
            setError("");
            setConfirmClose(true);
          }}
          style={(state) => [
            styles.btn,
            {
              backgroundColor: isClosed
                ? colors.soft
                : pressFeedback(state).active
                  ? colors.errorBorder
                  : colors.errorBackground,
              borderColor: isClosed ? colors.border : colors.error,
              opacity: sendingReply || closing ? 0.55 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.btnText,
              { color: isClosed ? colors.muted : colors.error },
            ]}
          >
            {isClosed ? "Ticket closed" : "Close ticket"}
          </Text>
        </Pressable>
      </View>

      <ConfirmModal
        visible={confirmClose}
        title="Close support ticket?"
        message="This marks the support conversation as closed. The requester will no longer see it as open."
        confirmLabel="Close ticket"
        destructive
        busy={closing}
        error={confirmClose ? error : ""}
        onCancel={() => {
          if (!closing) {
            setConfirmClose(false);
            setError("");
          }
        }}
        onConfirm={() => void handleCloseTicket()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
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
    fontSize: 15,
    fontWeight: "700",
  },
  helper: {
    fontSize: 12,
    lineHeight: 18,
  },
  input: {
    minHeight: 74,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 10,
    fontSize: 13,
    textAlignVertical: "top",
  },
  alert: {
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
  btn: {
    flexGrow: 1,
    flexBasis: 140,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  btnText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
