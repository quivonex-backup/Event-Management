import { useEffect, useMemo, useState } from "react";
import {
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
import type { AdminRecord } from "../../types/admin";
import {
  ADMIN_MAX_WIDTH,
  formatCurrency,
  formatDateTime,
  getPagePadding,
  isLikelyCurrencyKey,
  isLikelyDateKey,
  pressFeedback,
  readableLabel,
  Reveal,
  SkeletonBlock,
  useReducedMotion,
} from "./adminUi";

function isRecord(value: unknown): value is AdminRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const palette = [
  "#075563",
  "#842350",
  "#059669",
  "#D97706",
  "#4F46E5",
  "#0284C7",
];

function formatMetricValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (isLikelyCurrencyKey(key)) return formatCurrency(value);
  if (isLikelyDateKey(key)) return formatDateTime(value);
  if (typeof value === "number") return value.toLocaleString("en-IN");
  return String(value);
}

function buildCsvReport(report: AdminRecord): string {
  const lines = ["Section,Metric,Value"];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  for (const [key, value] of Object.entries(report)) {
    if (isRecord(value)) {
      for (const [subKey, subVal] of Object.entries(value)) {
        lines.push(
          [
            escape(readableLabel(key)),
            escape(readableLabel(subKey)),
            escape(formatMetricValue(subKey, subVal)),
          ].join(","),
        );
      }
    } else if (Array.isArray(value)) {
      lines.push(
        [
          escape("Overview"),
          escape(readableLabel(key)),
          escape(`${value.length} items`),
        ].join(","),
      );
    } else {
      lines.push(
        [
          escape("Overview"),
          escape(readableLabel(key)),
          escape(formatMetricValue(key, value)),
        ].join(","),
      );
    }
  }

  return lines.join("\n");
}

export default function AdminReportsPage() {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [availableWidth, setAvailableWidth] = useState(0);
  const [report, setReport] = useState<AdminRecord | null>(null);
  const [selectedSection, setSelectedSection] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [exportMessage, setExportMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [updatedAt, setUpdatedAt] = useState("");

  const effectiveWidth = availableWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const innerWidth = Math.max(
    260,
    Math.min(effectiveWidth, ADMIN_MAX_WIDTH),
  );
  const isDesktop = innerWidth >= 820;
  const isTablet = innerWidth >= 560;

  useEffect(() => {
    const controller = new AbortController();

    async function loadReports() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest<unknown>("admin/reports/", {
          method: "GET",
          session: "admin",
          signal: controller.signal,
        });

        if (!isRecord(result)) {
          throw new Error("The reporting service returned an unexpected format.");
        }

        if (!controller.signal.aborted) {
          setReport(result);
          setUpdatedAt(
            new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load reports.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadReports();
    return () => controller.abort();
  }, [attempt]);

  const parsed = useMemo(() => {
    if (!report) {
      return {
        kpis: [] as [string, unknown][],
        sections: [] as [string, AdminRecord][],
        lists: [] as [string, unknown[]][],
      };
    }

    const kpis: [string, unknown][] = [];
    const sections: [string, AdminRecord][] = [];
    const lists: [string, unknown[]][] = [];

    for (const [key, value] of Object.entries(report)) {
      if (Array.isArray(value)) {
        lists.push([key, value]);
      } else if (isRecord(value)) {
        sections.push([key, value]);
      } else {
        kpis.push([key, value]);
      }
    }

    return { kpis, sections, lists };
  }, [report]);

  const query = search.trim().toLowerCase();

  const filteredKpis = parsed.kpis.filter(
    ([key, value]) =>
      !query ||
      `${readableLabel(key)} ${String(value)}`.toLowerCase().includes(query),
  );

  const sectionNames = [
    "ALL",
    ...parsed.sections.map(([key]) => key),
    ...parsed.lists.map(([key]) => key),
  ];

  const visibleSections = parsed.sections.filter(([key, obj]) => {
    if (selectedSection !== "ALL" && selectedSection !== key) return false;
    if (!query) return true;
    if (readableLabel(key).toLowerCase().includes(query)) return true;
    return Object.entries(obj).some(([k, v]) =>
      `${readableLabel(k)} ${String(v)}`.toLowerCase().includes(query),
    );
  });

  const visibleLists = parsed.lists.filter(([key]) => {
    if (selectedSection !== "ALL" && selectedSection !== key) return false;
    if (!query) return true;
    return readableLabel(key).toLowerCase().includes(query);
  });

  async function handleExportCsv() {
    if (!report) return;
    setExportMessage("");

    const csv = buildCsvReport(report);

    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setExportMessage("CSV report downloaded.");
        return;
      }

      await Share.share({
        title: "Admin Report Summary",
        message: csv,
      });
      setExportMessage("Report summary ready to share.");
    } catch {
      setExportMessage("Could not export the report right now.");
    }
  }

  const cardColumns = isDesktop ? 4 : isTablet ? 2 : 1;

  const kpiRows: [string, unknown][][] = [];
  for (let i = 0; i < filteredKpis.length; i += cardColumns) {
    kpiRows.push(filteredKpis.slice(i, i + cardColumns));
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: padding },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setAttempt((v) => v + 1);
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={styles.page}
          onLayout={(e) => setAvailableWidth(e.nativeEvent.layout.width)}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: colors.text }]}
              >
                Reports and exports
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                Live platform metrics, operational breakdowns, and CSV export
                {updatedAt ? ` · Updated ${updatedAt}` : ""}.
              </Text>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                disabled={!report || loading}
                onPress={() => void handleExportCsv()}
                style={(state) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.primaryPressed
                      : colors.primary,
                    opacity: !report || loading ? 0.55 : 1,
                  },
                ]}
              >
                <Text style={[styles.btnText, { color: colors.onPrimary }]}>
                  Export CSV ↗
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={loading}
                onPress={() => setAttempt((v) => v + 1)}
                style={(state) => [
                  styles.secondaryBtn,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.border
                      : colors.surface,
                    borderColor: colors.border,
                    opacity: loading ? 0.6 : 1,
                  },
                ]}
              >
                <Text style={[styles.btnText, { color: colors.primary }]}>
                  Refresh
                </Text>
              </Pressable>
            </View>
          </View>

          {exportMessage ? (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.soft, borderColor: colors.primary },
              ]}
            >
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "600" }}>
                {exportMessage}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.filterBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <TextInput
              accessibilityLabel="Filter report metrics"
              value={search}
              onChangeText={setSearch}
              placeholder="Filter metrics or sections…"
              placeholderTextColor={colors.placeholder}
              style={[
                styles.searchInput,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.inputBorder,
                },
              ]}
            />

            {sectionNames.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {sectionNames.map((name) => {
                  const selected = selectedSection === name;
                  return (
                    <Pressable
                      key={name}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setSelectedSection(name)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? colors.primary : colors.soft,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: selected ? colors.onPrimary : colors.text },
                        ]}
                      >
                        {name === "ALL" ? "All sections" : readableLabel(name)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>

          {loading && !report ? (
            <View style={styles.skeletonWrap}>
              <SkeletonBlock height={90} reduced={reduced} />
              <SkeletonBlock height={160} reduced={reduced} />
              <SkeletonBlock height={160} reduced={reduced} />
            </View>
          ) : error ? (
            <View
              style={[
                styles.panel,
                {
                  backgroundColor: colors.errorBackground,
                  borderColor: colors.errorBorder,
                },
              ]}
            >
              <Text accessibilityRole="alert" style={{ color: colors.error }}>
                {error}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAttempt((v) => v + 1)}
                style={[styles.primaryBtn, { backgroundColor: colors.primary, alignSelf: "flex-start" }]}
              >
                <Text style={[styles.btnText, { color: colors.onPrimary }]}>
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : report ? (
            <>
              {filteredKpis.length > 0 && selectedSection === "ALL" ? (
                <View style={styles.kpiGrid}>
                  {kpiRows.map((row, rowIndex) => (
                    <View key={rowIndex} style={styles.kpiRow}>
                      {row.map(([key, value], colIndex) => {
                        const idx = rowIndex * cardColumns + colIndex;
                        const accent = palette[idx % palette.length];
                        return (
                          <Reveal
                            key={key}
                            delay={Math.min(idx * 40, 240)}
                            reduced={reduced}
                            style={styles.kpiCell}
                          >
                            <View
                              style={[
                                styles.kpiCard,
                                {
                                  flex: 1,
                                  backgroundColor: colors.surface,
                                  borderColor: colors.border,
                                  borderTopColor: accent,
                                },
                              ]}
                            >
                              <Text style={[styles.kpiLabel, { color: colors.muted }]}>
                                {readableLabel(key)}
                              </Text>
                              <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                style={[styles.kpiValue, { color: accent }]}
                              >
                                {formatMetricValue(key, value)}
                              </Text>
                            </View>
                          </Reveal>
                        );
                      })}
                      {row.length < cardColumns
                        ? Array.from({ length: cardColumns - row.length }).map(
                            (_, spacerIdx) => (
                              <View
                                key={`spacer-${spacerIdx}`}
                                style={styles.kpiCell}
                              />
                            ),
                          )
                        : null}
                    </View>
                  ))}
                </View>
              ) : null}

              {visibleSections.length > 0 ? (
                <View style={isTablet ? styles.twoColGrid : styles.stack}>
                  {visibleSections.map(([sectionKey, obj], idx) => {
                    const entries = Object.entries(obj).filter(([k, v]) =>
                      !query ||
                      `${readableLabel(sectionKey)} ${readableLabel(k)} ${String(v)}`
                        .toLowerCase()
                        .includes(query),
                    );
                    const numericTotal = entries.reduce((sum, [, val]) => {
                      const num = Number(val);
                      return Number.isFinite(num) && num > 0 ? sum + num : sum;
                    }, 0);

                    return (
                      <Reveal
                        key={sectionKey}
                        delay={Math.min(idx * 50, 200)}
                        reduced={reduced}
                        style={isTablet ? styles.twoColItem : undefined}
                      >
                        <View
                          style={[
                            styles.panel,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Text
                            accessibilityRole="header"
                            style={[styles.sectionTitle, { color: colors.text }]}
                          >
                            {readableLabel(sectionKey)}
                          </Text>

                          {entries.map(([k, v], rowIdx) => {
                            const num = Number(v);
                            const isShareable =
                              numericTotal > 0 &&
                              Number.isFinite(num) &&
                              num >= 0 &&
                              !isLikelyCurrencyKey(k) &&
                              !isLikelyDateKey(k);
                            const pct = isShareable
                              ? Math.min(100, Math.round((num / numericTotal) * 100))
                              : 0;
                            const barColor = palette[rowIdx % palette.length];

                            return (
                              <View key={k} style={styles.metricRow}>
                                <View style={styles.metricRowHead}>
                                  <Text style={[styles.metricKey, { color: colors.text }]}>
                                    {readableLabel(k)}
                                  </Text>
                                  <Text style={[styles.metricVal, { color: colors.primary }]}>
                                    {typeof v === "object" && v !== null
                                      ? JSON.stringify(v)
                                      : formatMetricValue(k, v)}
                                  </Text>
                                </View>

                                {isShareable ? (
                                  <View style={[styles.track, { backgroundColor: colors.soft }]}>
                                    <View
                                      style={[
                                        styles.fill,
                                        {
                                          width: `${pct}%`,
                                          backgroundColor: barColor,
                                        },
                                      ]}
                                    />
                                  </View>
                                ) : null}
                              </View>
                            );
                          })}
                        </View>
                      </Reveal>
                    );
                  })}
                </View>
              ) : null}

              {visibleLists.map(([listKey, items]) => (
                <View
                  key={listKey}
                  style={[
                    styles.panel,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text
                    accessibilityRole="header"
                    style={[styles.sectionTitle, { color: colors.text }]}
                  >
                    {readableLabel(listKey)} ({items.length})
                  </Text>

                  {items.length === 0 ? (
                    <Text style={{ color: colors.muted, fontSize: 13 }}>
                      No entries recorded.
                    </Text>
                  ) : (
                    items.map((item, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.listRow,
                          {
                            borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                            borderTopColor: colors.border,
                          },
                        ]}
                      >
                        {isRecord(item) ? (
                          Object.entries(item).map(([k, v]) => (
                            <View key={k} style={styles.metricRowHead}>
                              <Text style={{ color: colors.muted, fontSize: 12 }}>
                                {readableLabel(k)}
                              </Text>
                              <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                                {formatMetricValue(k, v)}
                              </Text>
                            </View>
                          ))
                        ) : (
                          <Text style={{ color: colors.text, fontSize: 13 }}>
                            {String(item)}
                          </Text>
                        )}
                      </View>
                    ))
                  )}
                </View>
              ))}
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 14, paddingBottom: 32 },
  page: {
    width: "100%",
    maxWidth: ADMIN_MAX_WIDTH,
    alignSelf: "center",
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headerCopy: { flex: 1, minWidth: 220, gap: 3 },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 19 },
  headerActions: { flexDirection: "row", gap: 8 },
  primaryBtn: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  secondaryBtn: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  btnText: { fontSize: 13, fontWeight: "600" },
  banner: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
  },
  filterBar: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 14,
    gap: 10,
  },
  searchInput: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 9,
    fontSize: 14,
  },
  chipsRow: { gap: 8 },
  chip: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 999,
  },
  chipText: { fontSize: 12, fontWeight: "600" },
  skeletonWrap: { gap: 12 },
  kpiGrid: {
    gap: 12,
  },
  kpiRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
  },
  kpiCell: {
    flex: 1,
    minWidth: 0,
  },
  kpiCard: {
    padding: 16,
    borderWidth: 1,
    borderTopWidth: 4,
    borderRadius: 12,
    gap: 6,
  },
  kpiLabel: { fontSize: 12, fontWeight: "600" },
  kpiValue: { fontSize: 22, fontWeight: "700" },
  stack: { gap: 12 },
  twoColGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  twoColItem: {
    width: "49%",
  },
  panel: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 14,
    gap: 12,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  metricRow: { gap: 6 },
  metricRowHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  metricKey: { fontSize: 13, flex: 1 },
  metricVal: { fontSize: 13, fontWeight: "700" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  listRow: { paddingTop: 10, gap: 6 },
});
