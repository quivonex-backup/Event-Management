import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import {
  ADMIN_MAX_WIDTH,
  getPagePadding,
  pressFeedback,
  StatusBadge,
} from "./adminUi";
import AdminUserStatusActions from "./AdminUserStatusActions";
import ApprovalModerationCard from "./ApprovalModerationCard";

type SupplierDocument = {
  id: number;
  document_type: string;
  original_name: string;
  file_url: string | null;
};

type SupplierDetails = {
  id: number;
  user_id: number;
  email: string;
  phone: string;
  business_name: string;
  owner_name: string;
  bank_verified?: boolean;
  bank_registered_name?: string;
  bank_ifsc?: string;
  bank_last4?: string;
  city: string;
  state: string;
  pincode: string;
  address: string;
  about: string;
  approval_status: string;
  status_reason: string;
  is_user_active: boolean;
  reviewed_at: string | null;
  reviewed_by_email: string | null;
  documents: SupplierDocument[];
};

type Props = {
  supplierId: number;
  onBack: () => void;
};

function readableLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN");
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.detailRow}>
      <Text style={[styles.label, { color: colors.muted }]}>
        {label}
      </Text>
      <Text selectable style={[styles.value, { color: colors.text }]}>
        {value?.trim() || "—"}
      </Text>
    </View>
  );
}

export default function AdminSupplierDetailsPage({
  supplierId,
  onBack,
}: Props) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [availableWidth, setAvailableWidth] = useState(0);
  const [supplier, setSupplier] = useState<SupplierDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [documentError, setDocumentError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const effectiveWidth = availableWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const desktop = effectiveWidth >= 850;

  useEffect(() => {
    const controller = new AbortController();

    async function loadSupplier() {
      setLoading(true);
      setError("");
      setDocumentError("");
      setSupplier(null);

      try {
        if (!Number.isSafeInteger(supplierId) || supplierId < 1) {
          throw new Error("Invalid supplier ID.");
        }

        const result = await apiRequest<SupplierDetails>(
          "admin/suppliers/detail/",
          {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: { id: supplierId },
          },
        );

        if (
          result?.id !== supplierId ||
          typeof result.email !== "string" ||
          !Array.isArray(result.documents)
        ) {
          throw new Error("Could not read supplier details.");
        }

        if (!controller.signal.aborted) setSupplier(result);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load supplier details.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSupplier();
    return () => controller.abort();
  }, [supplierId, attempt]);

  async function openDocument(url: string | null) {
    setDocumentError("");

    if (!url || !/^https?:\/\//i.test(url)) {
      setDocumentError("Document unavailable. Refresh the page and try again.");
      return;
    }

    try {
      await Linking.openURL(url);
    } catch {
      setDocumentError("Could not open the document. Refresh and try again.");
    }
  }

  const panelStyle = [
    styles.panel,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
  ];

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      onLayout={(event) =>
        setAvailableWidth(event.nativeEvent.layout.width)
      }
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: padding },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => setAttempt((value) => value + 1)}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.page}>
          <View style={styles.toolbar}>
            <Pressable
              accessibilityRole="button"
              onPress={onBack}
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: pressed
                    ? colors.soft
                    : colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.primary }]}>
                ← Suppliers
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => setAttempt((value) => value + 1)}
              style={[
                styles.button,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: loading ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.primary }]}>
                Refresh
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <ActivityIndicator
              style={styles.loading}
              size="large"
              color={colors.primary}
            />
          ) : error ? (
            <View style={panelStyle}>
              <Text accessibilityRole="alert" style={{ color: colors.error }}>
                {error}
              </Text>
            </View>
          ) : supplier ? (
            <>
              <View style={panelStyle}>
                <View style={styles.profileHeading}>
                  <View
                    style={[styles.avatar, { backgroundColor: colors.soft }]}
                  >
                    <Text style={[styles.initial, { color: colors.primary }]}>
                      {(supplier.business_name || supplier.email)
                        .trim()
                        .slice(0, 1)
                        .toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.profileCopy}>
                    <Text
                      accessibilityRole="header"
                      style={[styles.title, { color: colors.text }]}
                    >
                      {supplier.business_name || "Supplier profile"}
                    </Text>

                    <Text style={[styles.caption, { color: colors.muted }]}>
                      {[supplier.city, supplier.state]
                        .filter(Boolean)
                        .join(", ") || "Location not provided"}
                    </Text>
                  </View>
                </View>

                <View style={styles.badges}>
                  <StatusBadge value={supplier.approval_status} />

                  <Text
                    style={[
                      styles.caption,
                      {
                        color: supplier.is_user_active
                          ? colors.primary
                          : colors.error,
                        fontWeight: "600",
                      },
                    ]}
                  >
                    Account {supplier.is_user_active ? "active" : "inactive"}
                  </Text>
                </View>

                <View style={styles.quickContact}>
                  {supplier.email ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        Linking.openURL(`mailto:${supplier.email}`).catch(
                          () => undefined,
                        );
                      }}
                      style={(state) => [
                        styles.contactBtn,
                        {
                          backgroundColor: pressFeedback(state).active
                            ? colors.primaryPressed
                            : colors.primary,
                        },
                      ]}
                    >
                      <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                        Email supplier
                      </Text>
                    </Pressable>
                  ) : null}

                  {supplier.phone ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        Linking.openURL(`tel:${supplier.phone}`).catch(
                          () => undefined,
                        );
                      }}
                      style={(state) => [
                        styles.contactBtn,
                        {
                          backgroundColor: pressFeedback(state).active
                            ? colors.border
                            : colors.soft,
                        },
                      ]}
                    >
                      <Text style={[styles.buttonText, { color: colors.primary }]}>
                        Call
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View
                style={[
                  styles.sections,
                  desktop && styles.desktopSections,
                ]}
              >
                <View style={[...panelStyle, desktop && styles.businessPanel]}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.sectionTitle, { color: colors.text }]}
                  >
                    Business details
                  </Text>

                  <View style={styles.detailGrid}>
                    <View style={styles.detailColumn}>
                      <DetailRow
                        label="Business name"
                        value={supplier.business_name}
                      />
                      <DetailRow label="Owner" value={supplier.owner_name} />
                      <DetailRow label="Email" value={supplier.email} />
                      <DetailRow label="Phone" value={supplier.phone} />
                    </View>

                    <View style={styles.detailColumn}>
                      <DetailRow label="City" value={supplier.city} />
                      <DetailRow label="State" value={supplier.state} />
                      <DetailRow label="Pincode" value={supplier.pincode} />
                      <DetailRow label="Address" value={supplier.address} />
                    </View>
                  </View>

                  {supplier.bank_verified !== undefined && (
                    <View style={[styles.about, { borderTopColor: colors.border }]}>
                      <DetailRow label="Bank verification" value={supplier.bank_verified ? "Verified" : "Not verified"} />
                      {supplier.bank_last4 ? <DetailRow label="Account" value={"Ending in " + supplier.bank_last4.slice(-4)} /> : null}
                      {supplier.bank_registered_name ? <DetailRow label="Registered name" value={supplier.bank_registered_name} /> : null}
                      {supplier.bank_ifsc ? <DetailRow label="IFSC" value={supplier.bank_ifsc} /> : null}
                    </View>
                  )}

                  {supplier.about ? (
                    <View
                      style={[
                        styles.about,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <DetailRow label="About the business" value={supplier.about} />
                    </View>
                  ) : null}
                </View>

                <View style={[...panelStyle, desktop && styles.approvalPanel]}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.sectionTitle, { color: colors.text }]}
                  >
                    Approval history
                  </Text>

                  <DetailRow
                    label="Status"
                    value={readableLabel(supplier.approval_status)}
                  />
                  <DetailRow label="Reason" value={supplier.status_reason} />
                  <DetailRow
                    label="Reviewed by"
                    value={supplier.reviewed_by_email}
                  />
                  <DetailRow
                    label="Reviewed at"
                    value={formatDate(supplier.reviewed_at)}
                  />

                  <ApprovalModerationCard
                    resourceLabel="supplier"
                    recordId={supplier.id}
                    status={supplier.approval_status}
                    approveEndpoint="admin/suppliers/approve/"
                    rejectEndpoint="admin/suppliers/reject/"
                    currentReason={supplier.status_reason}
                    onUpdated={() => setAttempt((value) => value + 1)}
                  />

                  {supplier.user_id > 0 ? (
                    <View
                      style={[
                        styles.about,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <AdminUserStatusActions
                        userId={supplier.user_id}
                        isActive={supplier.is_user_active}
                        onUpdated={() => setAttempt((value) => value + 1)}
                      />
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={panelStyle}>
                <View style={styles.documentHeading}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.sectionTitle, { color: colors.text }]}
                  >
                    KYC documents
                  </Text>

                  <Text style={[styles.caption, { color: colors.muted }]}>
                    {supplier.documents.length} uploaded
                  </Text>
                </View>

                {desktop && supplier.documents.length > 0 ? (
                  <View
                    style={[
                      styles.documentTableHeader,
                      { backgroundColor: colors.soft },
                    ]}
                  >
                    <Text style={[styles.typeColumn, styles.label, { color: colors.muted }]}>
                      Document type
                    </Text>
                    <Text style={[styles.filenameColumn, styles.label, { color: colors.muted }]}>
                      File name
                    </Text>
                    <Text style={[styles.actionColumn, styles.label, { color: colors.muted }]}>
                      Action
                    </Text>
                  </View>
                ) : null}

                {supplier.documents.length === 0 ? (
                  <Text style={[styles.caption, { color: colors.muted }]}>
                    No documents have been uploaded.
                  </Text>
                ) : (
                  supplier.documents.map((document) => (
                    <View
                      key={document.id}
                      style={[
                        styles.document,
                        desktop && styles.documentDesktop,
                        { borderColor: colors.border },
                      ]}
                    >
                      <Text
                        style={[
                          styles.value,
                          desktop && styles.typeColumn,
                          { color: colors.text },
                        ]}
                      >
                        {readableLabel(document.document_type)}
                      </Text>

                      <Text
                        style={[
                          styles.caption,
                          desktop && styles.filenameColumn,
                          { color: colors.muted },
                        ]}
                      >
                        {document.original_name}
                      </Text>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${document.original_name}`}
                        onPress={() => void openDocument(document.file_url)}
                        style={({ pressed }) => [
                          styles.documentButton,
                          desktop && styles.actionColumn,
                          {
                            backgroundColor: pressed
                              ? colors.border
                              : colors.soft,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.buttonText, { color: colors.primary }]}
                        >
                          Open ↗
                        </Text>
                      </Pressable>
                    </View>
                  ))
                )}

                {documentError ? (
                  <Text accessibilityRole="alert" style={{ color: colors.error }}>
                    {documentError}
                  </Text>
                ) : null}
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingTop: 14,
    paddingBottom: 30,
  },
  page: {
    width: "100%",
    maxWidth: ADMIN_MAX_WIDTH,
    alignSelf: "center",
    gap: 14,
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  button: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 9,
  },
  buttonText: {
    fontSize: 12,
    fontWeight: "600",
  },
  panel: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 14,
    gap: 16,
  },
  profileHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
  },
  initial: {
    fontSize: 19,
    fontWeight: "700",
  },
  profileCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontSize: 19,
    fontWeight: "700",
    lineHeight: 27,
  },
  caption: {
    fontSize: 12,
    lineHeight: 19,
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  quickContact: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  contactBtn: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 9,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    fontSize: 11,
    fontWeight: "600",
  },
  sections: {
    gap: 14,
  },
  desktopSections: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  businessPanel: {
    flexGrow: 2,
    flexBasis: 0,
    minWidth: 0,
  },
  approvalPanel: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  detailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 20,
  },
  detailColumn: {
    flexGrow: 1,
    flexBasis: 200,
    minWidth: 0,
    gap: 16,
  },
  detailRow: {
    gap: 4,
  },
  label: {
    fontSize: 11,
    lineHeight: 17,
  },
  value: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 21,
  },
  about: {
    paddingTop: 14,
    borderTopWidth: 1,
  },
  documentHeading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  documentTableHeader: {
    flexDirection: "row",
    padding: 12,
    borderRadius: 8,
    gap: 16,
  },
  document: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
    gap: 10,
  },
  documentDesktop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  typeColumn: {
    flex: 1,
    minWidth: 0,
  },
  filenameColumn: {
    flex: 2,
    minWidth: 0,
  },
  actionColumn: {
    minWidth: 96,
    alignItems: "flex-end",
  },
  documentButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  loading: {
    marginVertical: 30,
  },
});