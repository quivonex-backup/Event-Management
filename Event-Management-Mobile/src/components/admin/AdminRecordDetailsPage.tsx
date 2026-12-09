import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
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
import type { AdminRecord } from "../../types/admin";
import {
  ADMIN_MAX_WIDTH,
  formatCurrency,
  formatDateTime,
  formatRating,
  getPagePadding,
  isLikelyCurrencyKey,
  isLikelyDateKey,
  pickFirstValue,
  pressFeedback,
  readableLabel,
  Reveal,
  SkeletonBlock,
  StatusBadge,
  useReducedMotion,
} from "./adminUi";

type Props = {
  title: string;
  endpoint: string;
  recordId: number;
  onBack: () => void;
  titlePaths?: string[];
  subtitlePaths?: string[];
  statusPath?: string;
  currencyPaths?: string[];
  datePaths?: string[];
  renderActions?: (record: AdminRecord, refresh: () => void) => ReactNode;
};

function isRecord(value: unknown): value is AdminRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

function isEmail(key: string, value: string): boolean {
  return key.toLowerCase().includes("email") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isPhone(key: string, value: string): boolean {
  return (
    (key.toLowerCase().includes("phone") || key.toLowerCase().includes("mobile")) &&
    /^[+\d\s()-]{7,}$/.test(value.trim())
  );
}

function formatPrimitive(
  key: string,
  value: unknown,
  currencyPaths: string[] = [],
  datePaths: string[] = [],
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (currencyPaths.includes(key) || isLikelyCurrencyKey(key)) {
    return formatCurrency(value);
  }
  if (datePaths.includes(key) || isLikelyDateKey(key)) {
    return formatDateTime(value);
  }
  if (key.toLowerCase() === "rating") {
    return formatRating(value);
  }
  return String(value);
}

function DetailField({
  fieldKey,
  value,
  currencyPaths,
  datePaths,
}: {
  fieldKey: string;
  value: unknown;
  currencyPaths?: string[];
  datePaths?: string[];
}) {
  const { colors } = useTheme();
  const formatted = formatPrimitive(fieldKey, value, currencyPaths, datePaths);
  const strVal = typeof value === "string" ? value.trim() : "";

  const linkUrl = strVal
    ? isUrl(strVal)
      ? strVal
      : isEmail(fieldKey, strVal)
        ? `mailto:${strVal}`
        : isPhone(fieldKey, strVal)
          ? `tel:${strVal.replace(/\s+/g, "")}`
          : null
    : null;

  return (
    <View style={[styles.field, { borderBottomColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.muted }]}>
        {readableLabel(fieldKey)}
      </Text>

      {linkUrl ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            Linking.openURL(linkUrl).catch(() => undefined);
          }}
        >
          <Text style={[styles.linkValue, { color: colors.primary }]}>
            {formatted} ↗
          </Text>
        </Pressable>
      ) : (
        <Text selectable style={[styles.value, { color: colors.text }]}>
          {formatted}
        </Text>
      )}
    </View>
  );
}

export default function AdminRecordDetailsPage({
  title,
  endpoint,
  recordId,
  onBack,
  titlePaths,
  subtitlePaths,
  statusPath,
  currencyPaths = [],
  datePaths = [],
  renderActions,
}: Props) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [availableWidth, setAvailableWidth] = useState(0);
  const [record, setRecord] = useState<AdminRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const effectiveWidth = availableWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const innerWidth = Math.max(
    260,
    Math.min(effectiveWidth, ADMIN_MAX_WIDTH),
  );
  const isDesktop = innerWidth >= 640;

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecord() {
      setLoading(true);
      setError("");

      try {
        if (!Number.isSafeInteger(recordId) || recordId < 1) {
          throw new Error("Invalid record ID.");
        }

        const result = await apiRequest<unknown>(endpoint, {
          method: "POST",
          session: "admin",
          signal: controller.signal,
          body: { id: recordId },
        });

        if (!isRecord(result)) {
          throw new Error("The service returned unexpected details.");
        }

        if (!controller.signal.aborted) setRecord(result);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : `Could not load ${title.toLowerCase()}.`,
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadRecord();
    return () => controller.abort();
  }, [attempt, endpoint, recordId, title]);

  const sections = useMemo(() => {
    if (!record) {
      return {
        primitives: [] as [string, unknown][],
        nestedObjects: [] as [string, AdminRecord][],
        arrays: [] as [string, unknown[]][],
      };
    }

    const primitives: [string, unknown][] = [];
    const nestedObjects: [string, AdminRecord][] = [];
    const arrays: [string, unknown[]][] = [];

    for (const [key, value] of Object.entries(record)) {
      if (Array.isArray(value)) {
        arrays.push([key, value]);
      } else if (isRecord(value)) {
        nestedObjects.push([key, value]);
      } else {
        primitives.push([key, value]);
      }
    }

    return { primitives, nestedObjects, arrays };
  }, [record]);

  const heroTitle = record
    ? String(
        pickFirstValue(
          record,
          titlePaths ?? [
            "title",
            "name",
            "subject",
            "business_name",
            "full_name",
            "reference",
            "transaction_id",
            "ticket_number",
            "email",
          ],
        ) ?? `${title} #${recordId}`,
      )
    : `${title} #${recordId}`;

  const heroSubtitle = record
    ? String(
        pickFirstValue(
          record,
          subtitlePaths ?? [
            "supplier.business_name",
            "supplier_name",
            "customer_name",
            "user.email",
            "user_email",
            "email",
            "category.name",
            "category",
          ],
        ) ?? "",
      )
    : "";

  const statusVal = record
    ? pickFirstValue(
        record,
        [
          ...(statusPath ? [statusPath] : []),
          "status",
          "approval_status",
          "payment_status",
          "is_active",
        ],
      )
    : undefined;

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
      >
        <View
          style={styles.page}
          onLayout={(e) => setAvailableWidth(e.nativeEvent.layout.width)}
        >
          <View style={styles.toolbar}>
            <Pressable
              accessibilityRole="button"
              onPress={onBack}
              style={(state) => [
                styles.toolbarBtn,
                {
                  backgroundColor: pressFeedback(state).active
                    ? colors.border
                    : colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.toolbarBtnText, { color: colors.primary }]}>
                ← Back to {title}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={() => setAttempt((v) => v + 1)}
              style={(state) => [
                styles.toolbarBtn,
                {
                  backgroundColor: pressFeedback(state).active
                    ? colors.border
                    : colors.surface,
                  borderColor: colors.border,
                  opacity: loading ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.toolbarBtnText, { color: colors.primary }]}>
                Refresh
              </Text>
            </Pressable>
          </View>

          {loading && !record ? (
            <View style={styles.skeletonWrap}>
              <SkeletonBlock height={100} reduced={reduced} />
              <SkeletonBlock height={220} reduced={reduced} />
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
                style={[styles.retryBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: colors.onPrimary, fontWeight: "600" }}>
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : record ? (
            <>
              <Reveal delay={0} reduced={reduced}>
                <View
                  style={[
                    styles.panel,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.heroRow}>
                    <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
                      <Text style={[styles.avatarText, { color: colors.primary }]}>
                        {heroTitle.trim().slice(0, 1).toUpperCase() || "#"}
                      </Text>
                    </View>

                    <View style={styles.heroCopy}>
                      <Text
                        accessibilityRole="header"
                        style={[styles.heroTitle, { color: colors.text }]}
                      >
                        {heroTitle}
                      </Text>
                      {heroSubtitle && heroSubtitle !== heroTitle ? (
                        <Text style={[styles.heroSub, { color: colors.muted }]}>
                          {heroSubtitle}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.badgeRow}>
                    <View style={[styles.idPill, { backgroundColor: colors.soft }]}>
                      <Text style={[styles.idPillText, { color: colors.primary }]}>
                        Record #{recordId}
                      </Text>
                    </View>
                    {statusVal !== undefined && statusVal !== null && statusVal !== "" ? (
                      <StatusBadge value={statusVal} />
                    ) : null}
                  </View>
                </View>
              </Reveal>

              {renderActions ? (
                <Reveal delay={40} reduced={reduced}>
                  <View
                    style={[
                      styles.panel,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    {renderActions(record, () => setAttempt((v) => v + 1))}
                  </View>
                </Reveal>
              ) : null}

              {sections.primitives.length > 0 ? (
                <Reveal delay={70} reduced={reduced}>
                  <View
                    style={[
                      styles.panel,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text
                      accessibilityRole="header"
                      style={[styles.sectionTitle, { color: colors.text }]}
                    >
                      Overview
                    </Text>

                    <View style={isDesktop ? styles.gridTwo : styles.stack}>
                      {sections.primitives.map(([key, value]) => (
                        <View
                          key={key}
                          style={isDesktop ? styles.gridItemTwo : undefined}
                        >
                          <DetailField
                            fieldKey={key}
                            value={value}
                            currencyPaths={currencyPaths}
                            datePaths={datePaths}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                </Reveal>
              ) : null}

              {sections.nestedObjects.length > 0 ? (
                <View style={isDesktop ? styles.gridTwo : styles.stack}>
                  {sections.nestedObjects.map(([sectionKey, obj], idx) => (
                    <Reveal
                      key={sectionKey}
                      delay={120 + idx * 40}
                      reduced={reduced}
                      style={isDesktop ? styles.gridItemTwo : undefined}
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

                        {Object.entries(obj).map(([k, v]) => (
                          <DetailField
                            key={k}
                            fieldKey={k}
                            value={
                              typeof v === "object" && v !== null
                                ? JSON.stringify(v)
                                : v
                            }
                            currencyPaths={currencyPaths}
                            datePaths={datePaths}
                          />
                        ))}
                      </View>
                    </Reveal>
                  ))}
                </View>
              ) : null}

              {sections.arrays.map(([arrayKey, items], idx) => (
                <Reveal
                  key={arrayKey}
                  delay={160 + idx * 40}
                  reduced={reduced}
                >
                  <View
                    style={[
                      styles.panel,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.arrayHeader}>
                      <Text
                        accessibilityRole="header"
                        style={[styles.sectionTitle, { color: colors.text }]}
                      >
                        {readableLabel(arrayKey)}
                      </Text>
                      <Text style={[styles.countBadge, { color: colors.muted }]}>
                        {items.length} {items.length === 1 ? "item" : "items"}
                      </Text>
                    </View>

                    {items.length === 0 ? (
                      <Text style={{ color: colors.muted, fontSize: 13 }}>
                        No items recorded.
                      </Text>
                    ) : (
                      items.map((entry, itemIndex) => (
                        <View
                          key={itemIndex}
                          style={[
                            styles.subCard,
                            {
                              backgroundColor: colors.background,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          {isRecord(entry) ? (
                            Object.entries(entry).map(([k, v]) => (
                              <DetailField
                                key={k}
                                fieldKey={k}
                                value={
                                  typeof v === "object" && v !== null
                                    ? JSON.stringify(v)
                                    : v
                                }
                                currencyPaths={currencyPaths}
                                datePaths={datePaths}
                              />
                            ))
                          ) : (
                            <Text selectable style={[styles.value, { color: colors.text }]}>
                              {String(entry)}
                            </Text>
                          )}
                        </View>
                      ))
                    )}
                  </View>
                </Reveal>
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
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  toolbarBtn: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  toolbarBtnText: { fontSize: 13, fontWeight: "600" },
  skeletonWrap: { gap: 14 },
  panel: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 14,
    gap: 12,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontWeight: "700" },
  heroCopy: { flex: 1, minWidth: 0, gap: 3 },
  heroTitle: { fontSize: 20, fontWeight: "700", lineHeight: 27 },
  heroSub: { fontSize: 13, lineHeight: 19 },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  idPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  idPillText: { fontSize: 12, fontWeight: "700" },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  stack: { gap: 12 },
  gridTwo: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  gridItemTwo: {
    width: "49%",
    minWidth: 0,
  },
  field: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  label: { fontSize: 11, fontWeight: "600" },
  value: { fontSize: 14, lineHeight: 20 },
  linkValue: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  arrayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  countBadge: { fontSize: 12, fontWeight: "600" },
  subCard: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 10,
    gap: 4,
  },
  retryBtn: {
    minHeight: 42,
    alignSelf: "flex-start",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
  },
});
