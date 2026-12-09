import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import { ADMIN_MAX_WIDTH, getPagePadding } from "./adminUi";

type RecordData = Record<string, unknown>;

type ReportKey =
  | "revenue"
  | "requests"
  | "suppliers"
  | "reviews"
  | "support";

type ReportState = Partial<Record<ReportKey, RecordData>>;

const REPORTS: {
  key: ReportKey;
  title: string;
  endpoint: string;
}[] = [
  {
    key: "revenue",
    title: "Revenue",
    endpoint: "admin/reports/revenue/",
  },
  {
    key: "requests",
    title: "Event requests",
    endpoint: "admin/reports/requests/",
  },
  {
    key: "suppliers",
    title: "Suppliers",
    endpoint: "admin/reports/suppliers/",
  },
  {
    key: "reviews",
    title: "Reviews",
    endpoint: "admin/reports/reviews/",
  },
  {
    key: "support",
    title: "Support",
    endpoint: "admin/reports/support/",
  },
];

const LABELS: Record<string, string> = {
  total: "Total",
  total_online: "Online revenue",
  total_manual: "Manual revenue",
  count: "Transactions",
  rows: "Revenue by period",
  by_plan: "Revenue by plan",
  by_status: "Status breakdown",
  by_city: "Requests by city",
  by_event_type: "Requests by event type",
  by_category: "Category breakdown",
  by_role: "Tickets by user role",
  by_month: "Monthly activity",
  connected_requests: "Connected requests",
  connection_rate_percent: "Connection rate",
  avg_first_response_hours: "Average first response",
  avg_first_reply_hours: "Average first reply",
  avg_resolution_hours: "Average resolution time",
  answer_rate_percent: "Answer rate",
  not_delivered_percent: "Not delivered",
  replied_percent: "Supplier reply rate",
  results: "Supplier performance",
  leads_received: "Received",
  leads_answered: "Answered",
  leads_won: "Accepted / quoted",
  jobs_done: "Jobs done",
  business_name: "Business",
  average_rating: "Average rating",
  highest_rated: "Highest rated suppliers",
  lowest_rated: "Lowest rated suppliers",
  not_delivered: "Not delivered",
  open_by_admin: "Open tickets by admin",
  previous_period: "Previous period",
  stars: "Rating distribution",
  city__name: "City",
  event_type__name: "Event type",
  category__name: "Service category",
  high_priority_open: "High priority open",
  unassigned_open: "Unassigned open",
  resolved_or_closed: "Resolved / closed",
};

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function label(key: string): string {
  if (LABELS[key]) return LABELS[key];

  return key
    .replace(/__/g, " ")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function money(value: unknown): string {
  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(number);
}

function formatValue(
  key: string,
  value: unknown,
  section: string,
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";

  const currency =
    ["amount", "price", "total_online", "total_manual"].includes(key) ||
    (section === "revenue" && ["total", "online", "manual"].includes(key));

  if (currency) return money(value);

  if (key.endsWith("_percent")) return `${value}%`;
  if (key.endsWith("_hours")) return `${value} hrs`;

  if (key === "average_rating") {
    const number = Number(value);
    return Number.isFinite(number) ? `${number.toFixed(1)} / 5` : "—";
  }

  if (key.endsWith("_at")) {
    const date = new Date(String(value));

    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleString("en-IN");
  }

  if (typeof value === "number") return value.toLocaleString("en-IN");
  return String(value);
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function csvContent(reports: ReportState): string {
  const rows: string[][] = [["Report", "Field", "Value"]];

  function visit(value: unknown, report: string, path: string) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        visit(item, report, `${path}[${index + 1}]`);
      });
    } else if (isRecord(value)) {
      Object.entries(value).forEach(([key, item]) => {
        visit(item, report, path ? `${path}.${key}` : key);
      });
    } else {
      rows.push([report, path, value == null ? "" : String(value)]);
    }
  }

  Object.entries(reports).forEach(([key, value]) => {
    visit(value, key, "");
  });

  return rows
    .map((row) =>
      row
        .map((value) => {
          const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
}

function ReportBlock({
  title,
  data,
  section,
  desktop,
}: {
  title: string;
  data: unknown;
  section: string;
  desktop: boolean;
}) {
  const { colors } = useTheme();

  const textStyle = { color: colors.text };
  const mutedStyle = { color: colors.muted };

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return (
        <View style={styles.block}>
          <Text style={[styles.sectionTitle, textStyle]}>{title}</Text>
          <Text style={[styles.caption, mutedStyle]}>
            No records for this period.
          </Text>
        </View>
      );
    }

    const records = data.filter(isRecord);
    const columns = Array.from(
      new Set(
        records.flatMap((record) =>
          Object.entries(record)
            .filter(([, value]) => value === null || typeof value !== "object")
            .map(([key]) => key),
        ),
      ),
    );

    return (
      <View style={styles.block}>
        <Text style={[styles.sectionTitle, textStyle]}>
          {title} · {data.length}
        </Text>

        {desktop && records.length === data.length ? (
          <ScrollView horizontal>
            <View style={{ minWidth: "100%" }}>
              <View
                style={[
                  styles.tableRow,
                  { backgroundColor: colors.soft },
                ]}
              >
                {columns.map((key) => (
                  <Text
                    key={key}
                    style={[
                      styles.tableCell,
                      styles.tableHeading,
                      textStyle,
                    ]}
                  >
                    {label(key)}
                  </Text>
                ))}
              </View>

              {records.map((record, index) => (
                <View
                  key={index}
                  style={[
                    styles.tableRow,
                    styles.tableBody,
                    { borderColor: colors.border },
                  ]}
                >
                  {columns.map((key) => (
                    <Text
                      key={key}
                      selectable
                      style={[styles.tableCell, textStyle]}
                    >
                      {formatValue(key, record[key], section)}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          data.map((item, index) => (
            <View
              key={index}
              style={[
                styles.recordCard,
                { borderColor: colors.border },
              ]}
            >
              {isRecord(item) ? (
                <ReportBlock
                  title=""
                  data={item}
                  section={section}
                  desktop={false}
                />
              ) : (
                <Text style={[styles.bodyText, textStyle]}>
                  {formatValue("", item, section)}
                </Text>
              )}
            </View>
          ))
        )}

        {desktop &&
          records.map((record, index) => {
            const nested = Object.fromEntries(
              Object.entries(record).filter(
                ([, value]) => value !== null && typeof value === "object",
              ),
            );

            return Object.keys(nested).length ? (
              <ReportBlock
                key={`nested-${index}`}
                title={`Record ${index + 1} details`}
                data={nested}
                section={section}
                desktop={desktop}
              />
            ) : null;
          })}
      </View>
    );
  }

  if (!isRecord(data)) {
    return (
      <View style={styles.metricRow}>
        <Text style={[styles.metricLabel, mutedStyle]}>{title}</Text>
        <Text selectable style={[styles.metricValue, textStyle]}>
          {formatValue("", data, section)}
        </Text>
      </View>
    );
  }

  const simple = Object.entries(data).filter(
    ([, value]) => value === null || typeof value !== "object",
  );
  const nested = Object.entries(data).filter(
    ([, value]) => value !== null && typeof value === "object",
  );

  return (
    <View style={styles.block}>
      {title ? (
        <Text style={[styles.sectionTitle, textStyle]}>{title}</Text>
      ) : null}

      {simple.map(([key, value]) => (
        <View
          key={key}
          style={[
            styles.metricRow,
            { borderBottomColor: colors.border },
          ]}
        >
          <Text style={[styles.metricLabel, mutedStyle]}>{label(key)}</Text>
          <Text selectable style={[styles.metricValue, textStyle]}>
            {formatValue(key, value, section)}
          </Text>
        </View>
      ))}

      {nested.map(([key, value]) => (
        <ReportBlock
          key={key}
          title={label(key)}
          data={value}
          section={section}
          desktop={desktop}
        />
      ))}

      {!simple.length && !nested.length ? (
        <Text style={[styles.caption, mutedStyle]}>No data available.</Text>
      ) : null}
    </View>
  );
}

export default function AdminReportsPage() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

  const pending = useRef(false);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [reports, setReports] = useState<ReportState>({});
  const [errors, setErrors] = useState<Partial<Record<ReportKey, string>>>({});
  const [active, setActive] = useState<ReportKey>("revenue");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [updatedAt, setUpdatedAt] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dateError, setDateError] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });

  const pageWidth = measuredWidth || width;
  const desktop = pageWidth >= 780;
  const compact = pageWidth < 520;
  const summaryCols =
    pageWidth >= 620 ? 4 : pageWidth >= 380 ? 2 : 1;
  const summaryCardWidth =
    measuredWidth > 0
      ? Math.floor((measuredWidth - 10 * (summaryCols - 1)) / summaryCols)
      : undefined;
  const selected = REPORTS.find((item) => item.key === active)!;
  const current = reports[active];

  useEffect(() => {
    const controller = new AbortController();
    pending.current = true;
    setLoading(true);
    setNotice("");

    async function loadReports() {
      const results = await Promise.allSettled(
        REPORTS.map(async (definition) => {
          const response = await apiRequest<unknown>(definition.endpoint, {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: {
              ...(range.from ? { date_from: range.from } : {}),
              ...(range.to ? { date_to: range.to } : {}),
            },
          });

          if (!isRecord(response)) {
            throw new Error("The report returned an unexpected format.");
          }

          return response;
        }),
      );

      if (controller.signal.aborted) return;

      const nextReports: ReportState = {};
      const nextErrors: Partial<Record<ReportKey, string>> = {};

      results.forEach((result, index) => {
        const key = REPORTS[index].key;

        if (result.status === "fulfilled") {
          nextReports[key] = result.value;
        } else {
          nextErrors[key] =
            result.reason instanceof Error
              ? result.reason.message
              : "Could not load this report.";
        }
      });

      setReports(nextReports);
      setErrors(nextErrors);
      setUpdatedAt(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
      pending.current = false;
      setLoading(false);
    }

    void loadReports();

    return () => controller.abort();
  }, [range, attempt]);

  function refresh() {
    if (pending.current) return;
    pending.current = true;
    setAttempt((value) => value + 1);
  }

  function applyDates() {
    if (pending.current) return;

    const from = dateFrom.trim();
    const to = dateTo.trim();

    if ((from && !isDate(from)) || (to && !isDate(to))) {
      setDateError("Enter valid dates using YYYY-MM-DD.");
      return;
    }

    if (from && to && from > to) {
      setDateError("The end date must be on or after the start date.");
      return;
    }

    setDateError("");
    setRange({ from, to });
  }

  async function exportReport() {
    if (exporting || loading || !current) return;

    setExporting(true);
    setNotice("");

    try {
      const csv = csvContent({ [active]: current });

      if (Platform.OS === "web" && typeof document !== "undefined") {
        const url = URL.createObjectURL(
          new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
        );
        const link = document.createElement("a");

        try {
          link.href = url;
          link.download = `${active}-report.csv`;
          document.body.appendChild(link);
          link.click();
        } finally {
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }

        setNotice("Report downloaded.");
      } else {
        const result = await Share.share({
          title: `${selected.title} report`,
          message: csv,
        });

        if (result.action === Share.sharedAction) {
          setNotice("Report shared.");
        }
      }
    } catch {
      setNotice("Could not export the report. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  const reviewSummary = isRecord(reports.reviews?.summary)
    ? reports.reviews.summary
    : null;
  const supportSummary = isRecord(reports.support?.summary)
    ? reports.support.summary
    : null;

  const summary = [
    {
      key: "revenue" as const,
      title: "Revenue",
      value: reports.revenue ? money(reports.revenue.total) : "—",
    },
    {
      key: "requests" as const,
      title: "Event requests",
      value: reports.requests
        ? formatValue("total", reports.requests.total, "requests")
        : "—",
    },
    {
      key: "reviews" as const,
      title: "Average rating",
      value: reviewSummary
        ? formatValue("average_rating", reviewSummary.average_rating, "reviews")
        : "—",
    },
    {
      key: "support" as const,
      title: "Open tickets",
      value: supportSummary
        ? formatValue("open", supportSummary.open, "support")
        : "—",
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: getPagePadding(width) },
      ]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={refresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <View
        style={styles.page}
        onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
            >
              Reports
            </Text>
            <Text style={[styles.caption, { color: colors.muted }]}>
              {loading
                ? "Updating reports…"
                : `Updated ${updatedAt}`}
              {" · "}
              {range.from || range.to
                ? `${range.from || "Start"} to ${range.to || "Today"}`
                : "All time"}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={refresh}
              style={({ pressed }) => [
                styles.button,
                {
                  borderColor: colors.border,
                  backgroundColor: pressed ? colors.soft : colors.surface,
                  opacity: loading ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.primary }]}>
                Refresh
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={loading || exporting || !current}
              onPress={() => void exportReport()}
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                  opacity: pressed || loading || exporting || !current ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                {exporting
                  ? "Exporting…"
                  : Platform.OS === "web"
                    ? "Export CSV"
                    : "Share report"}
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.filterRow}>
            {[
              { title: "From", value: dateFrom, change: setDateFrom },
              { title: "To", value: dateTo, change: setDateTo },
            ].map((field) => (
              <View
                key={field.title}
                style={[styles.dateField, compact && styles.fullWidth]}
              >
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>
                  {field.title}
                </Text>
                <TextInput
                  accessibilityLabel={`${field.title} date, YYYY-MM-DD`}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.muted}
                  value={field.value}
                  onChangeText={(value) => {
                    field.change(value);
                    setDateError("");
                  }}
                  autoCorrect={false}
                  autoCapitalize="none"
                  maxLength={10}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                    },
                  ]}
                />
              </View>
            ))}

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={applyDates}
              style={[
                styles.button,
                {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                  opacity: loading ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
                Apply
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => {
                setDateFrom("");
                setDateTo("");
                setDateError("");
                setRange({ from: "", to: "" });
              }}
              style={[
                styles.button,
                {
                  borderColor: colors.border,
                  opacity: loading ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.primary }]}>
                Clear
              </Text>
            </Pressable>
          </View>

          {dateError ? (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              {dateError}
            </Text>
          ) : null}
        </View>

        <View style={styles.summaryGrid}>
          {summary.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}: ${item.value}. Open report`}
              onPress={() => setActive(item.key)}
              style={({ pressed }) => [
                styles.summaryCard,
                {
                  width:
                    summaryCardWidth ??
                    (summaryCols === 4
                      ? "24%"
                      : summaryCols === 2
                        ? "48.8%"
                        : "100%"),
                  backgroundColor: pressed ? colors.soft : colors.surface,
                  borderColor:
                    active === item.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.caption, { color: colors.muted }]}
              >
                {item.title}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.summaryValue, { color: colors.primary }]}
              >
                {loading ? "…" : item.value}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.tabs}>
          {REPORTS.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active === item.key }}
              onPress={() => setActive(item.key)}
              style={({ pressed }) => [
                styles.tab,
                {
                  backgroundColor:
                    active === item.key
                      ? colors.primary
                      : pressed
                        ? colors.soft
                        : colors.surface,
                  borderColor:
                    active === item.key ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.buttonText,
                  {
                    color:
                      active === item.key ? colors.onPrimary : colors.text,
                  },
                ]}
              >
                {item.title}
                {errors[item.key] ? " !" : ""}
              </Text>
            </Pressable>
          ))}
        </View>

        {notice ? (
          <Text
            accessibilityRole="status"
            style={[styles.caption, { color: colors.primary }]}
          >
            {notice}
          </Text>
        ) : null}

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionTitle, { color: colors.text }]}
            >
              {selected.title} report
            </Text>
            {loading ? <ActivityIndicator color={colors.primary} /> : null}
          </View>

          {loading && !current ? (
            <Text style={[styles.caption, { color: colors.muted }]}>
              Loading report…
            </Text>
          ) : errors[active] ? (
            <View style={styles.block}>
              <Text accessibilityRole="alert" style={{ color: colors.error }}>
                {errors[active]}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={refresh}
                style={[
                  styles.button,
                  {
                    alignSelf: "flex-start",
                    backgroundColor: colors.soft,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.buttonText, { color: colors.primary }]}>
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : current ? (
            <ReportBlock
              title=""
              data={current}
              section={active}
              desktop={desktop}
            />
          ) : (
            <Text style={[styles.caption, { color: colors.muted }]}>
              No report available.
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 16,
    paddingBottom: 36,
  },
  page: {
    width: "100%",
    maxWidth: ADMIN_MAX_WIDTH,
    alignSelf: "center",
    gap: 14,
  },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerCopy: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: "700",
  },
  caption: {
    fontSize: 12,
    lineHeight: 19,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  panel: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
    gap: 14,
    minWidth: 0,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    gap: 10,
  },
  dateField: {
    flexGrow: 1,
    flexBasis: 160,
    minWidth: 0,
    gap: 5,
  },
  fullWidth: {
    flexBasis: "100%",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
    fontSize: 13,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 10,
  },
  summaryCard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 10,
    gap: 3,
    minWidth: 0,
    minHeight: 64,
    justifyContent: "center",
  },
  summaryValue: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    flexShrink: 1,
  },
  tabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tab: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 9,
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    flexShrink: 1,
  },
  block: {
    gap: 10,
    minWidth: 0,
  },
  metricRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    columnGap: 14,
    rowGap: 4,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  metricLabel: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 130,
    fontSize: 13,
    lineHeight: 20,
  },
  metricValue: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "600",
  },
  recordCard: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 9,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 20,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "stretch",
    paddingHorizontal: 8,
  },
  tableBody: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableCell: {
    width: 156,
    paddingHorizontal: 10,
    paddingVertical: 12,
    fontSize: 12,
    lineHeight: 19,
  },
  tableHeading: {
    fontWeight: "700",
  },
});