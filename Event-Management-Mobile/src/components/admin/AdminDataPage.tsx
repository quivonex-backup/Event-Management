import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import type {
  AdminColumnDef,
  AdminColumnFormat,
  AdminFilterOption,
  AdminPagedResponse,
  AdminRecord,
  AdminResourceDefinition,
} from "../../types/admin";
import {
  ADMIN_MAX_WIDTH,
  extractByPath,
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

const PAGE_SIZE = 20;

type SortMode = "default" | "newest" | "name";

type Props = {
  definition: AdminResourceDefinition;
  onSelectRecord?: (id: number) => void;
};

function isRecord(value: unknown): value is AdminRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPage(value: unknown): AdminPagedResponse {
  if (Array.isArray(value)) {
    if (!value.every(isRecord)) {
      throw new Error("The service returned an unexpected list.");
    }
    return { results: value, count: value.length, page: 1, total_pages: 1 };
  }

  if (
    !isRecord(value) ||
    !Array.isArray(value.results) ||
    !value.results.every(isRecord)
  ) {
    throw new Error("The service returned an unexpected list.");
  }

  return {
    results: value.results,
    count: typeof value.count === "number" ? value.count : undefined,
    page: typeof value.page === "number" ? value.page : undefined,
    total_pages:
      typeof value.total_pages === "number" ? value.total_pages : undefined,
  };
}

function getRecordId(record: AdminRecord): number | null {
  const id = record.id;
  return typeof id === "number" && Number.isSafeInteger(id) ? id : null;
}

function stringifySearchable(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(stringifySearchable).join(" ");
  }
  if (typeof value === "object") {
    return Object.values(value).map(stringifySearchable).join(" ");
  }
  return "";
}

function formatSmartValue(
  key: string,
  value: unknown,
  definition: AdminResourceDefinition,
  explicitFormat?: AdminColumnFormat,
): string {
  if (value === null || value === undefined || value === "") return "—";

  if (explicitFormat === "currency" || definition.currencyPaths?.includes(key) || isLikelyCurrencyKey(key)) {
    return formatCurrency(value);
  }

  if (explicitFormat === "date" || definition.datePaths?.includes(key) || isLikelyDateKey(key)) {
    return formatDateTime(value);
  }

  if (explicitFormat === "rating" || definition.ratingPaths?.includes(key)) {
    return formatRating(value);
  }

  if (typeof value === "boolean" || explicitFormat === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "None";
    return value
      .slice(0, 3)
      .map((item) =>
        isRecord(item)
          ? String(
              pickFirstValue(item, ["name", "title", "label", "email", "id"]) ??
                "Item",
            )
          : String(item),
      )
      .join(", ");
  }

  if (isRecord(value)) {
    const label = pickFirstValue(value, [
      "business_name",
      "full_name",
      "name",
      "title",
      "email",
      "code",
      "id",
    ]);
    return label !== undefined ? String(label) : "Details available";
  }

  return String(value);
}

function getRecordTitle(
  record: AdminRecord,
  index: number,
  definition: AdminResourceDefinition,
): string {
  const paths = definition.titlePaths ?? [
    "title",
    "name",
    "subject",
    "business_name",
    "full_name",
    "company_name",
    "event_title",
    "reference",
    "transaction_id",
    "ticket_number",
    "email",
    "action",
    "supplier.business_name",
    "user.email",
  ];

  const picked = pickFirstValue(record, paths);
  if (picked !== undefined && picked !== null && String(picked).trim()) {
    return String(picked);
  }

  const id = getRecordId(record);
  const label = definition.singularTitle ?? "Record";
  return `${label} #${id ?? index + 1}`;
}

function getRecordSubtitle(
  record: AdminRecord,
  definition: AdminResourceDefinition,
  title: string,
): string {
  const paths = definition.subtitlePaths ?? [
    "supplier_name",
    "supplier.business_name",
    "customer_name",
    "user_email",
    "user.email",
    "email",
    "category",
    "category.name",
    "city",
    "plan_name",
    "plan.name",
    "actor_email",
  ];

  for (const path of paths) {
    const val = extractByPath(record, path);
    if (val !== undefined && val !== null && String(val).trim()) {
      const str = String(val).trim();
      if (str !== title) return str;
    }
  }

  return "";
}

function getTimestamp(record: AdminRecord): number {
  const raw = pickFirstValue(record, [
    "created_at",
    "updated_at",
    "paid_at",
    "event_date",
    "timestamp",
  ]);
  if (typeof raw !== "string") return 0;
  const ts = Date.parse(raw);
  return Number.isNaN(ts) ? 0 : ts;
}

function resolveStatusValue(
  record: AdminRecord,
  definition: AdminResourceDefinition,
): unknown {
  const statusColPaths =
    definition.columns?.find(
      (col) => col.key === "status" || col.format === "badge",
    )?.paths ?? [];

  return pickFirstValue(
    record,
    Array.from(
      new Set([
        ...(definition.statusPath ? [definition.statusPath] : []),
        ...statusColPaths,
        "approval_status",
        "status",
        "payment_status",
        "is_active",
        "is_read",
      ]),
    ),
  );
}

function isPendingApproval(value: unknown): boolean {
  const upper = String(value ?? "").trim().toUpperCase();
  return upper === "PENDING" || upper === "PENDING_APPROVAL";
}

function canQuickApproveRecord(
  record: AdminRecord,
  definition: AdminResourceDefinition,
): boolean {
  if (!definition.approveEndpoint) return false;
  const primary = resolveStatusValue(record, definition);
  const statusUpper = String(record.status ?? "").trim().toUpperCase();
  const approvalUpper = String(record.approval_status ?? "").trim().toUpperCase();
  if (statusUpper === "APPROVED" || approvalUpper === "APPROVED") return false;
  return isPendingApproval(primary);
}

function RecordCard({
  record,
  index,
  definition,
  onSelect,
  onQuickApprove,
  approvingId,
  onMarkRead,
  markingReadId,
  twoColumns,
  reduced,
}: {
  record: AdminRecord;
  index: number;
  definition: AdminResourceDefinition;
  onSelect?: (id: number) => void;
  onQuickApprove?: (id: number) => void;
  approvingId?: number | null;
  onMarkRead?: (id: number) => void;
  markingReadId?: number | null;
  twoColumns: boolean;
  reduced: boolean;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const id = getRecordId(record);
  const title = getRecordTitle(record, index, definition);
  const subtitle = getRecordSubtitle(record, definition, title);

  const statusVal = resolveStatusValue(record, definition);

  const badgePills = (definition.badgePaths ?? [])
    .map((path) => ({
      path,
      value: extractByPath(record, path),
    }))
    .filter(({ value }) => value !== undefined && value !== null && value !== "");

  const allEntries = Object.entries(record).filter(
    ([key, value]) =>
      key !== "id" &&
      key !== definition.statusPath &&
      value !== undefined &&
      value !== null &&
      value !== "",
  );

  const visibleEntries = expanded ? allEntries : allEntries.slice(0, 4);
  const canExpand = allEntries.length > 4 && !onSelect;
  const canInspect = Boolean(onSelect && id !== null);

  return (
    <Reveal
      delay={Math.min(index * 30, 220)}
      reduced={reduced}
      style={twoColumns ? styles.gridCellTwo : styles.gridCellOne}
    >
      <Pressable
        accessibilityRole={canInspect ? "button" : undefined}
        disabled={!canInspect}
        onPress={() => {
          if (onSelect && id !== null) onSelect(id);
        }}
        style={(state) => {
          const fb = pressFeedback(state);
          return [
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: canInspect && fb.active ? colors.primary : colors.border,
              transform: [{ scale: canInspect && fb.pressed ? 0.985 : 1 }],
            },
          ];
        }}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.avatar, { backgroundColor: colors.soft }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {title.trim().slice(0, 1).toUpperCase() || "#"}
            </Text>
          </View>

          <View style={styles.cardTitleWrap}>
            <Text
              numberOfLines={2}
              accessibilityRole="header"
              style={[styles.cardTitle, { color: colors.text }]}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                style={[styles.cardSubtitle, { color: colors.muted }]}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>

          {statusVal !== undefined && statusVal !== null && statusVal !== "" ? (
            <StatusBadge value={statusVal} />
          ) : null}
        </View>

        {badgePills.length > 0 ? (
          <View style={styles.pillRow}>
            {badgePills.map(({ path, value }) => (
              <View
                key={path}
                style={[styles.metaPill, { backgroundColor: colors.soft }]}
              >
                <Text style={[styles.metaPillText, { color: colors.primary }]}>
                  {readableLabel(path.split(".").pop() ?? path)}:{" "}
                  {formatSmartValue(path, value, definition)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.fieldsGrid}>
          {visibleEntries.map(([key, value]) => (
            <View key={key} style={styles.fieldCell}>
              <Text numberOfLines={1} style={[styles.fieldKey, { color: colors.muted }]}>
                {readableLabel(key)}
              </Text>
              <Text
                numberOfLines={expanded ? 6 : 2}
                style={[styles.fieldVal, { color: colors.text }]}
              >
                {formatSmartValue(key, value, definition)}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
          <Text style={[styles.idLabel, { color: colors.muted }]}>
            {id !== null ? `ID #${id}` : "Entry"}
          </Text>

          <View style={styles.cardFooterActions}>
            {canExpand ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setExpanded((prev) => !prev)}
                style={(state) => [
                  styles.smallBtn,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.border
                      : colors.soft,
                  },
                ]}
              >
                <Text style={[styles.smallBtnText, { color: colors.primary }]}>
                  {expanded ? "Show less ▴" : `Show all (${allEntries.length}) ▾`}
                </Text>
              </Pressable>
            ) : null}

            {onQuickApprove && id !== null && canQuickApproveRecord(record, definition) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Approve ${title}`}
                disabled={approvingId === id}
                onPress={(e) => {
                  e?.stopPropagation?.();
                  onQuickApprove(id);
                }}
                style={(state) => [
                  styles.smallBtn,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? "#0B532A"
                      : "#0F6B36",
                    opacity: approvingId === id ? 0.65 : 1,
                  },
                ]}
              >
                <Text style={[styles.smallBtnText, { color: "#FFFFFF" }]}>
                  {approvingId === id ? "Approving…" : "Approve"}
                </Text>
              </Pressable>
            ) : null}

            {onMarkRead && id !== null && record.is_read === false ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark ${title} as read`}
                disabled={markingReadId === id}
                onPress={() => onMarkRead(id)}
                style={(state) => [
                  styles.smallBtn,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.border
                      : colors.soft,
                    opacity: markingReadId === id ? 0.65 : 1,
                  },
                ]}
              >
                <Text style={[styles.smallBtnText, { color: colors.primary }]}>
                  {markingReadId === id ? "Saving…" : "Mark read"}
                </Text>
              </Pressable>
            ) : null}

            {canInspect && id !== null && onSelect ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View details for ${title}`}
                onPress={() => onSelect(id)}
                style={(state) => [
                  styles.smallBtn,
                  {
                    backgroundColor: pressFeedback(state).active
                      ? colors.primaryPressed
                      : colors.primary,
                  },
                ]}
              >
                <Text style={[styles.smallBtnText, { color: colors.onPrimary }]}>
                  View details →
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Reveal>
  );
}

function TableCellValue({
  record,
  index,
  column,
  definition,
}: {
  record: AdminRecord;
  index: number;
  column: AdminColumnDef;
  definition: AdminResourceDefinition;
}) {
  const { colors } = useTheme();
  const value = pickFirstValue(record, column.paths);

  if (column.format === "badge") {
    return value !== undefined && value !== null && value !== "" ? (
      <StatusBadge value={value} />
    ) : (
      <Text style={[styles.cellText, { color: colors.muted }]}>—</Text>
    );
  }

  const formatted =
    column.key === "title" && (value === undefined || value === null || value === "")
      ? getRecordTitle(record, index, definition)
      : formatSmartValue(
          column.paths[0] ?? column.key,
          value,
          definition,
          column.format,
        );

  return (
    <Text
      numberOfLines={2}
      style={[
        styles.cellText,
        {
          color: column.key === "title" ? colors.text : colors.muted,
          fontWeight: column.key === "title" ? "600" : "400",
        },
      ]}
    >
      {formatted}
    </Text>
  );
}

export default function AdminDataPage({ definition, onSelectRecord }: Props) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [availableWidth, setAvailableWidth] = useState(0);
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("default");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [markingReadId, setMarkingReadId] = useState<number | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [attempt, setAttempt] = useState(0);

  async function handleQuickApprove(recordId: number) {
    if (!definition.approveEndpoint || approvingId !== null) return;
    setApprovingId(recordId);
    setActionError("");
    try {
      await apiRequest<unknown>(definition.approveEndpoint, {
        method: "POST",
        session: "admin",
        body: { id: recordId },
      });
      setAttempt((v) => v + 1);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not approve record.",
      );
    } finally {
      setApprovingId(null);
    }
  }

  async function handleMarkRead(recordId: number) {
    if (!definition.markReadEndpoint || markingReadId !== null) return;
    setMarkingReadId(recordId);
    setActionError("");
    try {
      await apiRequest<unknown>(definition.markReadEndpoint, {
        method: "POST",
        session: "admin",
        body: { ids: [recordId] },
      });
      setAttempt((v) => v + 1);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not mark notification as read.",
      );
    } finally {
      setMarkingReadId(null);
    }
  }

  async function handleMarkAllRead() {
    if (!definition.markReadEndpoint || markingAllRead) return;
    setMarkingAllRead(true);
    setActionError("");
    try {
      await apiRequest<unknown>(definition.markReadEndpoint, {
        method: "POST",
        session: "admin",
        body: { all: true },
      });
      setAttempt((v) => v + 1);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not mark all notifications as read.",
      );
    } finally {
      setMarkingAllRead(false);
    }
  }

  const effectiveWidth = availableWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const innerWidth = Math.max(
    260,
    Math.min(effectiveWidth, ADMIN_MAX_WIDTH) - padding * 2,
  );
  const isCompactMobile = innerWidth < 520;
  const isGet = definition.method === "GET";
  const isDesktop = innerWidth >= 760 && Boolean(definition.columns?.length);
  const numGridColumns = innerWidth >= 600 && !isDesktop ? 2 : 1;

  useEffect(() => {
    setSearch("");
    setAppliedSearch("");
    setActiveFilter("ALL");
    setSortMode("default");
    setPage(1);
  }, [definition.endpoint]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecords() {
      setLoading(true);
      setError("");

      try {
        const method = definition.method ?? "POST";
        const result = await apiRequest<unknown>(definition.endpoint, {
          method,
          session: "admin",
          signal: controller.signal,
          ...(method === "POST"
            ? {
                body: {
                  search: appliedSearch,
                  page,
                  page_size: PAGE_SIZE,
                },
              }
            : {}),
        });

        const parsed = readPage(result);

        if (!controller.signal.aborted) {
          setRecords(parsed.results);
          setCount(parsed.count ?? parsed.results.length);
          setTotalPages(
            parsed.total_pages && parsed.total_pages > 0
              ? parsed.total_pages
              : 1,
          );
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : `Could not load ${definition.title.toLowerCase()}.`,
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadRecords();
    return () => controller.abort();
  }, [
    appliedSearch,
    attempt,
    definition.endpoint,
    definition.method,
    definition.title,
    page,
  ]);

  const filterPath = definition.filterPath ?? definition.statusPath ?? "status";

  const derivedFilterOptions = useMemo<AdminFilterOption[]>(() => {
    if (definition.filterOptions && definition.filterOptions.length > 0) {
      return [{ value: "ALL", label: "All" }, ...definition.filterOptions];
    }

    const seen = new Map<string, string>();
    const filterPaths = Array.from(
      new Set([
        filterPath,
        ...(definition.statusPath ? [definition.statusPath] : []),
        "status",
        "approval_status",
      ]),
    );
    for (const row of records) {
      const raw = definition.filterPath
        ? pickFirstValue(row, filterPaths)
        : extractByPath(row, filterPath);
      if (raw === undefined || raw === null || raw === "") continue;
      if (typeof raw === "boolean") {
        seen.set(String(raw), raw ? "Active" : "Inactive");
      } else {
        const str = String(raw).trim();
        if (str) seen.set(str.toUpperCase(), readableLabel(str.toLowerCase()));
      }
    }

    if (seen.size <= 1) return [];
    return [
      { value: "ALL", label: "All" },
      ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [definition.filterOptions, filterPath, records]);

  const displayedRecords = useMemo(() => {
    let list = [...records];

    // On GET endpoints, search runs client-side against all fields.
    if (isGet && appliedSearch) {
      const q = appliedSearch.toLowerCase();
      list = list.filter((row) =>
        stringifySearchable(row).toLowerCase().includes(q),
      );
    }

    if (activeFilter !== "ALL") {
      const filterPaths = Array.from(
        new Set([
          filterPath,
          ...(definition.statusPath ? [definition.statusPath] : []),
          "status",
          "approval_status",
        ]),
      );
      list = list.filter((row) => {
        const raw = definition.filterPath
          ? pickFirstValue(row, filterPaths)
          : extractByPath(row, filterPath);
        if (raw === undefined || raw === null) return false;
        if (typeof raw === "boolean") {
          return String(raw) === activeFilter;
        }
        return String(raw).trim().toUpperCase() === activeFilter.toUpperCase();
      });
    }

    if (sortMode === "newest") {
      list.sort((a, b) => getTimestamp(b) - getTimestamp(a));
    } else if (sortMode === "name") {
      list.sort((a, b) =>
        getRecordTitle(a, 0, definition).localeCompare(
          getRecordTitle(b, 0, definition),
        ),
      );
    }

    return list;
  }, [activeFilter, appliedSearch, definition, filterPath, isGet, records, sortMode]);

  function applySearch() {
    setPage(1);
    setAppliedSearch(search.trim());
  }

  function clearSearch() {
    setSearch("");
    setAppliedSearch("");
    setActiveFilter("ALL");
    setSortMode("default");
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    search || appliedSearch || activeFilter !== "ALL" || sortMode !== "default",
  );

  const listHeader = (
    <View style={styles.headerWrap}>
      <View style={styles.titleBlock}>
        <View style={styles.titleCopy}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {definition.title}
          </Text>
          <Text style={[styles.description, { color: colors.muted }]}>
            {definition.description}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {definition.markReadEndpoint ? (
            <Pressable
              accessibilityRole="button"
              disabled={markingAllRead || loading || records.length === 0}
              onPress={() => void handleMarkAllRead()}
              style={(state) => [
                styles.secondaryBtn,
                {
                  backgroundColor: pressFeedback(state).active
                    ? colors.border
                    : colors.surface,
                  borderColor: colors.border,
                  opacity:
                    markingAllRead || loading || records.length === 0 ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.primary }]}>
                {markingAllRead ? "Marking…" : "Mark all read"}
              </Text>
            </Pressable>
          ) : null}

          <View style={[styles.countBox, { backgroundColor: colors.primary }]}>
            <Text style={[styles.countValue, { color: colors.onPrimary }]}>
              {loading || error
                ? "—"
                : isGet || activeFilter !== "ALL"
                  ? displayedRecords.length
                  : (count ?? displayedRecords.length)}
            </Text>
            <Text style={[styles.countLabel, { color: colors.onPrimary }]}>
              {loading
                ? "Loading"
                : appliedSearch || activeFilter !== "ALL"
                  ? "Matches"
                  : "Total"}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.toolbar,
          isCompactMobile && styles.toolbarStacked,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.searchBox,
            isCompactMobile && styles.searchBoxFull,
            {
              backgroundColor: colors.background,
              borderColor: colors.inputBorder,
            },
          ]}
        >
          <TextInput
            accessibilityLabel={`Search ${definition.title.toLowerCase()}`}
            value={search}
            onChangeText={(val) => {
              setSearch(val);
              if (isGet) setAppliedSearch(val.trim());
            }}
            onSubmitEditing={applySearch}
            returnKeyType="search"
            placeholder={
              definition.searchPlaceholder ??
              `Search ${definition.title.toLowerCase()}…`
            }
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: colors.text }]}
          />

          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search input"
              onPress={() => {
                setSearch("");
                setAppliedSearch("");
                setPage(1);
              }}
              style={styles.clearInlineBtn}
            >
              <Text style={{ color: colors.muted, fontSize: 16, fontWeight: "700" }}>
                ×
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.toolbarActions}>
          <Pressable
            accessibilityRole="button"
            onPress={applySearch}
            style={(state) => [
              styles.primaryBtn,
              {
                backgroundColor: pressFeedback(state).active
                  ? colors.primaryPressed
                  : colors.primary,
              },
            ]}
          >
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>
              Search
            </Text>
          </Pressable>

          {hasActiveFilters ? (
            <Pressable
              accessibilityRole="button"
              onPress={clearSearch}
              style={(state) => [
                styles.secondaryBtn,
                {
                  backgroundColor: pressFeedback(state).active
                    ? colors.border
                    : colors.soft,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.primary }]}>
                Reset
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => setAttempt((v) => v + 1)}
            style={(state) => [
              styles.secondaryBtn,
              {
                backgroundColor: pressFeedback(state).active
                  ? colors.border
                  : colors.soft,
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

      <View style={styles.controlsRow}>
        {derivedFilterOptions.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {derivedFilterOptions.map((opt) => {
              const selected = activeFilter === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setActiveFilter(opt.value)}
                  style={(state) => [
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.primary : colors.surface,
                      borderColor:
                        selected || pressFeedback(state).active
                          ? colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? colors.onPrimary : colors.text },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={styles.sortGroup}>
          {(
            [
              { key: "default", label: "Default" },
              { key: "newest", label: "Newest" },
              { key: "name", label: "A–Z" },
            ] as const
          ).map((option) => {
            const selected = sortMode === option.key;
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setSortMode(option.key)}
                style={[
                  styles.sortChip,
                  {
                    backgroundColor: selected ? colors.soft : "transparent",
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    { color: selected ? colors.primary : colors.muted },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {actionError ? (
        <View
          style={[
            styles.feedbackCard,
            {
              backgroundColor: colors.errorBackground,
              borderColor: colors.errorBorder,
            },
          ]}
        >
          <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 13 }}>
            {actionError}
          </Text>
        </View>
      ) : null}

      {error ? (
        <View
          style={[
            styles.feedbackCard,
            {
              backgroundColor: colors.errorBackground,
              borderColor: colors.errorBorder,
            },
          ]}
        >
          <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 13 }}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => setAttempt((v) => v + 1)}
            style={[styles.primaryBtn, { backgroundColor: colors.primary, alignSelf: "flex-start" }]}
          >
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>
              Try again
            </Text>
          </Pressable>
        </View>
      ) : null}

      {loading && records.length === 0 ? (
        <View style={styles.skeletonList}>
          <SkeletonBlock height={88} reduced={reduced} />
          <SkeletonBlock height={88} reduced={reduced} />
          <SkeletonBlock height={88} reduced={reduced} />
        </View>
      ) : null}

      {isDesktop && !error && displayedRecords.length > 0 && definition.columns ? (
        <View
          style={[
            styles.tableHeader,
            { backgroundColor: colors.soft, borderColor: colors.border },
          ]}
        >
          {definition.columns.map((col) => (
            <Text
              key={col.key}
              style={[
                styles.tableHeaderText,
                {
                  color: colors.muted,
                  flex: col.width ? undefined : (col.flex ?? 1),
                  width: col.width,
                },
              ]}
            >
              {col.label}
            </Text>
          ))}
          {onSelectRecord || definition.approveEndpoint || definition.markReadEndpoint ? (
            <Text
              style={[
                styles.tableHeaderText,
                {
                  color: colors.muted,
                  minWidth:
                    definition.approveEndpoint || definition.markReadEndpoint
                      ? 184
                      : 108,
                  textAlign: "right",
                },
              ]}
            >
              Action
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      onLayout={(event) => setAvailableWidth(event.nativeEvent.layout.width)}
    >
      <FlatList
        key={`${isDesktop ? "table" : `grid-${numGridColumns}`}`}
        data={error ? [] : displayedRecords}
        numColumns={isDesktop ? 1 : numGridColumns}
        columnWrapperStyle={
          !isDesktop && numGridColumns > 1 ? styles.gridRow : undefined
        }
        keyExtractor={(item, index) => String(getRecordId(item) ?? index)}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: padding },
        ]}
        ListHeaderComponent={listHeader}
        renderItem={({ item, index }) => {
          const id = getRecordId(item);

          if (isDesktop && definition.columns) {
            const canInspect = Boolean(onSelectRecord && id !== null);
            return (
              <Pressable
                accessibilityRole={canInspect ? "button" : undefined}
                disabled={!canInspect}
                onPress={() => {
                  if (onSelectRecord && id !== null) onSelectRecord(id);
                }}
                style={(state) => [
                  styles.tableRow,
                  {
                    backgroundColor: pressFeedback(state).active && canInspect
                      ? colors.soft
                      : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                {definition.columns.map((col) => (
                  <View
                    key={col.key}
                    style={{
                      flex: col.width ? undefined : (col.flex ?? 1),
                      width: col.width,
                      minWidth: 0,
                    }}
                  >
                    <TableCellValue
                      record={item}
                      index={index}
                      column={col}
                      definition={definition}
                    />
                  </View>
                ))}

                {onSelectRecord || definition.approveEndpoint || definition.markReadEndpoint ? (
                  <View
                    style={[
                      styles.tableActionCol,
                      {
                        minWidth:
                          definition.approveEndpoint || definition.markReadEndpoint
                            ? 184
                            : 108,
                      },
                    ]}
                  >
                    {definition.approveEndpoint &&
                    id !== null &&
                    canQuickApproveRecord(item, definition) ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={approvingId === id}
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          void handleQuickApprove(id);
                        }}
                        style={(state) => [
                          styles.smallBtn,
                          {
                            backgroundColor: pressFeedback(state).active
                              ? "#0B532A"
                              : "#0F6B36",
                            opacity: approvingId === id ? 0.65 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.smallBtnText, { color: "#FFFFFF" }]}>
                          {approvingId === id ? "Approving…" : "Approve"}
                        </Text>
                      </Pressable>
                    ) : null}

                    {definition.markReadEndpoint &&
                    id !== null &&
                    item.is_read === false ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={markingReadId === id}
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          void handleMarkRead(id);
                        }}
                        style={(state) => [
                          styles.smallBtn,
                          {
                            backgroundColor: pressFeedback(state).active
                              ? colors.border
                              : colors.soft,
                            opacity: markingReadId === id ? 0.65 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.smallBtnText, { color: colors.primary }]}>
                          {markingReadId === id ? "Saving…" : "Mark read"}
                        </Text>
                      </Pressable>
                    ) : null}

                    {onSelectRecord && id !== null ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          onSelectRecord(id);
                        }}
                        style={(state) => [
                          styles.smallBtn,
                          {
                            backgroundColor: pressFeedback(state).active
                              ? colors.primaryPressed
                              : colors.soft,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.smallBtnText,
                            {
                              color: colors.primary,
                            },
                          ]}
                        >
                          View →
                        </Text>
                      </Pressable>
                    ) : id === null ? (
                      <Text style={{ color: colors.muted }}>—</Text>
                    ) : null}
                  </View>
                ) : null}
              </Pressable>
            );
          }

          return (
            <RecordCard
              record={item}
              index={index}
              definition={definition}
              onSelect={onSelectRecord}
              onQuickApprove={
                definition.approveEndpoint
                  ? (recordId) => void handleQuickApprove(recordId)
                  : undefined
              }
              approvingId={approvingId}
              onMarkRead={
                definition.markReadEndpoint
                  ? (recordId) => void handleMarkRead(recordId)
                  : undefined
              }
              markingReadId={markingReadId}
              twoColumns={numGridColumns === 2}
              reduced={reduced}
            />
          );
        }}
        ListEmptyComponent={
          !loading && !error ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {definition.emptyTitle ?? `No ${definition.title.toLowerCase()} found`}
              </Text>
              <Text style={[styles.emptyCopy, { color: colors.muted }]}>
                {hasActiveFilters
                  ? "No records match the current search or filter."
                  : (definition.emptyDescription ?? "There are no records to display yet.")}
              </Text>
              {hasActiveFilters ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={clearSearch}
                  style={[styles.secondaryBtn, { backgroundColor: colors.soft, borderColor: colors.border }]}
                >
                  <Text style={[styles.btnText, { color: colors.primary }]}>
                    Reset filters
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous page"
                disabled={page <= 1 || loading}
                onPress={() => setPage((v) => Math.max(1, v - 1))}
                style={[
                  styles.pageBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: page <= 1 ? 0.45 : 1,
                  },
                ]}
              >
                <Text style={[styles.btnText, { color: colors.primary }]}>
                  ← Previous
                </Text>
              </Pressable>

              <Text style={[styles.pageInfo, { color: colors.muted }]}>
                Page {page} of {totalPages}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next page"
                disabled={page >= totalPages || loading}
                onPress={() => setPage((v) => Math.min(totalPages, v + 1))}
                style={[
                  styles.pageBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: page >= totalPages ? 0.45 : 1,
                  },
                ]}
              >
                <Text style={[styles.btnText, { color: colors.primary }]}>
                  Next →
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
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
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: ADMIN_MAX_WIDTH,
    alignSelf: "center",
    paddingTop: 16,
    paddingBottom: 32,
  },
  headerWrap: {
    gap: 12,
    marginBottom: 12,
  },
  titleBlock: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  titleCopy: {
    flex: 1,
    minWidth: 200,
    gap: 3,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    padding: 12,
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
  searchBox: {
    flex: 1,
    minWidth: 180,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
  },
  searchBoxFull: {
    flex: 0,
    width: "100%",
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    fontSize: 14,
  },
  clearInlineBtn: {
    padding: 6,
    marginLeft: 4,
  },
  toolbarActions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  primaryBtn: {
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    borderRadius: 9,
  },
  secondaryBtn: {
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 9,
  },
  btnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  controlsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  chipsScroll: {
    flexGrow: 0,
    gap: 6,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  sortGroup: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  sortChip: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  sortChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  feedbackCard: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
    gap: 10,
  },
  skeletonList: {
    gap: 10,
    marginTop: 4,
  },
  gridRow: {
    gap: 12,
  },
  gridCellOne: {
    width: "100%",
  },
  gridCellTwo: {
    flex: 1,
    maxWidth: "49%",
    minWidth: 0,
  },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    gap: 14,
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: "700",
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    gap: 14,
  },
  tableActionCol: {
    minWidth: 108,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  cellText: {
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
  },
  cardSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  metaPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: "600",
  },
  fieldsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  fieldCell: {
    width: "48%",
    minWidth: 0,
    gap: 2,
  },
  fieldKey: {
    fontSize: 11,
    fontWeight: "600",
  },
  fieldVal: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
  },
  cardFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  idLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  cardFooterActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  smallBtn: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: "600",
  },
  emptyCard: {
    padding: 24,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  emptyCopy: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 12,
  },
  pageBtn: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
  },
  pageInfo: {
    fontSize: 13,
    fontWeight: "600",
  },
});
