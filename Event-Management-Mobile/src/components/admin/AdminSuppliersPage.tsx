import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

type Supplier = {
  id: number;
  user_id: number;
  business_name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  bank_verified?: boolean;
  approval_status: string;
  is_user_active: boolean;
};

type Results = {
  count: number;
  page: number;
  total_pages: number;
  results: Supplier[];
};

type Props = {
  onSelectSupplier: (supplierId: number) => void;
};

function approvalLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

export default function AdminSuppliersPage({
  onSelectSupplier,
}: Props) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const [availableWidth, setAvailableWidth] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [filters, setFilters] = useState({ search: "", page: 1 });
  const [data, setData] = useState<Results>({
    count: 0,
    page: 1,
    total_pages: 0,
    results: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);

  async function handleQuickApprove(supplier: Supplier) {
    if (approvingId !== null) return;
    setApprovingId(supplier.id);
    setActionError("");
    try {
      await apiRequest<unknown>("admin/suppliers/approve/", {
        method: "POST",
        session: "admin",
        body: { id: supplier.id },
      });
      setAttempt((value) => value + 1);
    } catch (requestError) {
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : "Could not approve supplier.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  const effectiveWidth = availableWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const innerWidth = Math.max(
    260,
    Math.min(effectiveWidth, ADMIN_MAX_WIDTH) - padding * 2,
  );
  const isCompactMobile = innerWidth < 520;
  const desktop = innerWidth >= 760;
  const numCols = !desktop && innerWidth >= 580 ? 2 : 1;

  const visibleResults = useMemo(() => {
    if (statusFilter === "ALL") return data.results;
    return data.results.filter(
      (item) => item.approval_status.toUpperCase() === statusFilter,
    );
  }, [data.results, statusFilter]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSuppliers() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest<Results>(
          "admin/suppliers/search/",
          {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: {
              search: filters.search,
              page: filters.page,
              page_size: 20,
            },
          },
        );

        if (
          !Array.isArray(result?.results) ||
          typeof result.count !== "number" ||
          typeof result.page !== "number" ||
          typeof result.total_pages !== "number"
        ) {
          throw new Error("Could not read the supplier list.");
        }

        if (!controller.signal.aborted) setData(result);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load suppliers.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadSuppliers();
    return () => controller.abort();
  }, [filters, attempt]);

  function applySearch() {
    setFilters({ search: search.trim(), page: 1 });
  }

  function resetSearch() {
    setSearch("");
    setFilters({ search: "", page: 1 });
  }

  function renderStatus(supplier: Supplier) {
    return (
      <View style={styles.statusContent}>
        <StatusBadge value={supplier.approval_status} />

        {supplier.bank_verified !== undefined && (
          <Text style={styles.smallText}>{supplier.bank_verified ? "Bank verified" : "Bank not verified"}</Text>
        )}
        {!supplier.is_user_active ? (
          <Text style={[styles.smallText, { color: colors.error }]}>
            Account inactive
          </Text>
        ) : null}
      </View>
    );
  }

  function renderActions(supplier: Supplier) {
    const upperStatus = supplier.approval_status.toUpperCase();
    const canApprove =
      upperStatus === "PENDING" || upperStatus === "PENDING_APPROVAL";

    return (
      <View style={styles.rowActions}>
        {canApprove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Approve ${supplier.business_name || supplier.email}`}
            disabled={approvingId === supplier.id}
            onPress={() => void handleQuickApprove(supplier)}
            style={({ pressed }) => [
              styles.approveButton,
              {
                backgroundColor: pressed ? "#0B532A" : "#0F6B36",
                opacity: approvingId === supplier.id ? 0.65 : 1,
              },
            ]}
          >
            <Text style={[styles.buttonText, { color: "#FFFFFF" }]}>
              {approvingId === supplier.id ? "Approving…" : "Approve"}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View ${supplier.business_name || supplier.email}`}
          onPress={() => onSelectSupplier(supplier.id)}
          style={({ pressed }) => [
            styles.viewButton,
            {
              backgroundColor: pressed ? colors.border : colors.soft,
              alignItems: "center",
            },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.primary }]}>
            View →
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      onLayout={(event) =>
        setAvailableWidth(event.nativeEvent.layout.width)
      }
    >
      <FlatList
        key={`sup-${desktop ? "table" : `cols-${numCols}`}`}
        numColumns={desktop ? 1 : numCols}
        columnWrapperStyle={!desktop && numCols === 2 ? { gap: 10 } : undefined}
        data={loading || error ? [] : visibleResults}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: padding },
        ]}
        keyboardShouldPersistTaps="handled"
        refreshing={loading}
        onRefresh={() => setAttempt((value) => value + 1)}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.text }]}>
                  Suppliers
                </Text>
                <Text style={[styles.caption, { color: colors.muted }]}>
                  Review registered vendors, approval statuses, and KYC documents.
                </Text>
              </View>

              <View style={[styles.countBox, { backgroundColor: colors.primary }]}>
                <Text style={[styles.countValue, { color: colors.onPrimary }]}>
                  {loading || error ? "—" : data.count}
                </Text>
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.countLabel, { color: colors.onPrimary }]}
                >
                  {loading
                    ? "Loading"
                    : filters.search
                      ? "Matches"
                      : "Total"}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.toolbar,
                isCompactMobile && styles.toolbarStacked,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <TextInput
                accessibilityLabel="Business, owner, email or phone"
                value={search}
                onChangeText={setSearch}
                placeholder="Search business, owner, email or phone"
                placeholderTextColor={colors.placeholder}
                maxLength={100}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={applySearch}
                style={[
                  styles.input,
                  isCompactMobile && styles.inputFull,
                  {
                    color: colors.text,
                    borderColor: colors.inputBorder,
                    backgroundColor: colors.background,
                  },
                ]}
              />

              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={applySearch}
                  style={(state) => [
                    styles.primaryButton,
                    {
                      backgroundColor: pressFeedback(state).active
                        ? colors.primaryPressed
                        : colors.primary,
                    },
                  ]}
                >
                  <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                    Search
                  </Text>
                </Pressable>

                {search || filters.search || statusFilter !== "ALL" ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setStatusFilter("ALL");
                      resetSearch();
                    }}
                    style={styles.viewButton}
                  >
                    <Text style={[styles.buttonText, { color: colors.primary }]}>
                      Clear
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  disabled={loading}
                  onPress={() => setAttempt((value) => value + 1)}
                  style={[
                    styles.secondaryButton,
                    {
                      backgroundColor: colors.soft,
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
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChips}
            >
              {[
                { key: "ALL", label: "All" },
                { key: "PENDING", label: "Pending" },
                { key: "APPROVED", label: "Approved" },
                { key: "REJECTED", label: "Rejected" },
              ].map((opt) => {
                const selected = statusFilter === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setStatusFilter(opt.key)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: selected ? colors.primary : colors.surface,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "600",
                        color: selected ? colors.onPrimary : colors.text,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {actionError ? (
              <View style={styles.feedback}>
                <Text accessibilityRole="alert" style={{ color: colors.error }}>
                  {actionError}
                </Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.feedback}>
                <Text accessibilityRole="alert" style={{ color: colors.error }}>
                  {error}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAttempt((value) => value + 1)}
                  style={styles.viewButton}
                >
                  <Text style={[styles.buttonText, { color: colors.primary }]}>
                    Try again
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {desktop && !loading && !error && visibleResults.length > 0 ? (
              <View
                style={[
                  styles.tableHeader,
                  {
                    backgroundColor: colors.soft,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.businessColumn, styles.columnLabel, { color: colors.muted }]}>
                  Business
                </Text>
                <Text style={[styles.contactColumn, styles.columnLabel, { color: colors.muted }]}>
                  Contact
                </Text>
                <Text style={[styles.locationColumn, styles.columnLabel, { color: colors.muted }]}>
                  Location
                </Text>
                <Text style={[styles.statusColumn, styles.columnLabel, { color: colors.muted }]}>
                  Status
                </Text>
                <Text style={[styles.actionColumnHeader, styles.columnLabel, { color: colors.muted }]}>
                  Action
                </Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) =>
          desktop ? (
            <View
              style={[
                styles.tableRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.businessColumn}>
                <Text style={[styles.businessName, { color: colors.text }]}>
                  {item.business_name || "Business name not provided"}
                </Text>
              </View>

              <View style={styles.contactColumn}>
                <Text style={[styles.body, { color: colors.text }]}>
                  {item.email}
                </Text>
                <Text style={[styles.smallText, { color: colors.muted }]}>
                  {item.phone || "—"}
                </Text>
              </View>

              <View style={styles.locationColumn}>
                <Text style={[styles.body, { color: colors.text }]}>
                  {item.city || "—"}
                </Text>
                <Text style={[styles.smallText, { color: colors.muted }]}>
                  {item.state || "—"}
                </Text>
              </View>

              <View style={styles.statusColumn}>{renderStatus(item)}</View>

              <View style={styles.actionColumn}>
                {renderActions(item)}
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.card,
                numCols === 2 ? styles.cardTwoCol : styles.cardOneCol,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.cardHeading}>
                <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
                  <Text style={[styles.initial, { color: colors.primary }]}>
                    {(item.business_name || item.email)
                      .trim()
                      .slice(0, 1)
                      .toUpperCase()}
                  </Text>
                </View>

                <View style={styles.cardCopy}>
                  <Text style={[styles.businessName, { color: colors.text }]}>
                    {item.business_name || "Business name not provided"}
                  </Text>

                  <Text style={[styles.smallText, { color: colors.muted }]}>
                    {[item.city, item.state].filter(Boolean).join(", ") ||
                      "Location not provided"}
                  </Text>
                </View>
              </View>

              <View style={styles.contactContent}>
                <Text style={[styles.body, { color: colors.text }]}>
                  {item.email}
                </Text>
                <Text style={[styles.smallText, { color: colors.muted }]}>
                  {item.phone || "Phone not provided"}
                </Text>
              </View>

              <View
                style={[
                  styles.cardFooter,
                  { borderTopColor: colors.border },
                ]}
              >
                {renderStatus(item)}
                {renderActions(item)}
              </View>
            </View>
          )
        }
        ListEmptyComponent={
          !loading && !error ? (
            <View style={styles.empty}>
              <Text style={[styles.businessName, { color: colors.text }]}>
                No suppliers found
              </Text>
              <Text style={[styles.caption, { color: colors.muted }]}>
                Try another search or clear the current search.
              </Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          !loading && !error && data.total_pages > 0 ? (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                disabled={filters.page <= 1}
                onPress={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page - 1,
                  }))
                }
                style={[
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: filters.page <= 1 ? 0.4 : 1,
                  },
                ]}
              >
                <Text style={[styles.buttonText, { color: colors.primary }]}>
                  Previous
                </Text>
              </Pressable>

              <Text style={[styles.caption, { color: colors.muted }]}>
                Page {data.page} of {data.total_pages}
              </Text>

              <Pressable
                accessibilityRole="button"
                disabled={filters.page >= data.total_pages}
                onPress={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
                style={[
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: filters.page >= data.total_pages ? 0.4 : 1,
                  },
                ]}
              >
                <Text style={[styles.buttonText, { color: colors.primary }]}>
                  Next
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: ADMIN_MAX_WIDTH,
    alignSelf: "center",
    paddingTop: 14,
    paddingBottom: 30,
  },
  header: {
    gap: 14,
  },
  caption: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 18,
  },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "700",
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    padding: 12,
    marginBottom: 2,
    borderWidth: 1,
    borderRadius: 14,
    gap: 10,
  },
  toolbarStacked: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  countBox: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 6,
  },
  countValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  countLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  input: {
    flex: 1,
    minWidth: 180,
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 9,
    fontSize: 14,
  },
  inputFull: {
    flex: 0,
    width: "100%",
  },
  filterChips: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 999,
  },
  primaryButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 9,
  },
  secondaryButton: {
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
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    gap: 16,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    gap: 16,
  },
  businessColumn: {
    flex: 1.3,
    minWidth: 0,
  },
  contactColumn: {
    flex: 1.3,
    minWidth: 0,
    gap: 3,
  },
  locationColumn: {
    flex: 0.9,
    minWidth: 0,
    gap: 3,
  },
  statusColumn: {
    flex: 0.9,
    minWidth: 0,
  },
  actionColumn: {
    minWidth: 168,
    alignItems: "flex-end",
  },
  actionColumnHeader: {
    minWidth: 168,
    textAlign: "right",
  },
  rowActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  approveButton: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  columnLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  businessName: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 21,
  },
  body: {
    fontSize: 12,
    lineHeight: 20,
  },
  smallText: {
    fontSize: 12,
    lineHeight: 18,
  },
  statusContent: {
    flexShrink: 1,
    alignItems: "flex-start",
    gap: 5,
  },
  badge: {
    fontSize: 11,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    overflow: "hidden",
  },
  viewButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  card: {
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderRadius: 14,
    gap: 14,
  },
  cardOneCol: {
    width: "100%",
  },
  cardTwoCol: {
    flex: 1,
    maxWidth: "49%",
    minWidth: 0,
  },
  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  initial: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  contactContent: {
    gap: 4,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  feedback: {
    gap: 8,
    marginBottom: 14,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 30,
    gap: 6,
  },
  pagination: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 16,
  },
});