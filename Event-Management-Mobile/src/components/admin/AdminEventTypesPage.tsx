import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { apiRequest } from "../../api/client";
import { useTheme } from "../../theme/ThemeProvider";
import {
  ADMIN_MAX_WIDTH,
  ConfirmModal,
  getPagePadding,
  pressFeedback,
  Reveal,
  SkeletonBlock,
  StatusBadge,
  useReducedMotion,
} from "./adminUi";

type EventType = {
  id: number;
  name: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
};

type StatusFilter = "all" | "active" | "inactive";

export default function AdminEventTypesPage() {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pending = useRef(false);

  const [availableWidth, setAvailableWidth] = useState(0);
  const [items, setItems] = useState<EventType[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventType | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  const effectiveWidth = availableWidth || windowWidth;
  const padding = getPagePadding(effectiveWidth);
  const innerWidth = Math.max(
    260,
    Math.min(effectiveWidth, ADMIN_MAX_WIDTH) - padding * 2,
  );
  const isDesktop = innerWidth >= 880;
  const isCompactMobile = innerWidth < 520;
  const listWidth = isDesktop ? innerWidth - 360 - 20 : innerWidth;
  const numCols = listWidth >= 660 ? 2 : 1;

  useEffect(() => {
    const controller = new AbortController();

    async function loadEventTypes() {
      setLoading(true);
      setLoadError("");

      try {
        const result = await apiRequest<EventType[]>(
          "admin/catalog/event-types/",
          {
            session: "admin",
            signal: controller.signal,
          },
        );

        if (!Array.isArray(result)) {
          throw new Error("The service returned an unexpected response.");
        }

        if (!controller.signal.aborted) setItems(result);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load event types.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadEventTypes();
    return () => controller.abort();
  }, [attempt]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setIcon("");
    setSortOrder("0");
    setIsActive(true);
    setFormError("");
  }

  function startEdit(item: EventType) {
    setEditingId(item.id);
    setName(item.name);
    setIcon(item.icon ?? "");
    setSortOrder(String(item.sort_order ?? 0));
    setIsActive(item.is_active);
    setFormError("");
    setMessage("");
    setFormOpen(true);
  }

  async function handleSubmit() {
    if (pending.current) return;

    setFormError("");
    setMessage("");

    if (!name.trim()) {
      setFormError("Enter an event type name.");
      return;
    }

    const order = Number(sortOrder);
    if (!sortOrder.trim() || !Number.isSafeInteger(order) || order < 0) {
      setFormError("Display order must be a whole number of zero or more.");
      return;
    }

    pending.current = true;
    setSaving(true);
    const isEdit = editingId !== null;

    try {
      await apiRequest<EventType>(
        isEdit
          ? "admin/catalog/event-types/update/"
          : "admin/catalog/event-types/create/",
        {
          method: "POST",
          session: "admin",
          body: {
            ...(isEdit ? { id: editingId } : {}),
            name: name.trim(),
            icon: icon.trim(),
            sort_order: order,
            is_active: isActive,
          },
        },
      );

      resetForm();
      if (!isDesktop) setFormOpen(false);
      setMessage(
        isEdit
          ? "Event type updated successfully."
          : "Event type created successfully.",
      );
      setAttempt((value) => value + 1);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : `Could not ${isEdit ? "update" : "create"} the event type.`,
      );
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  async function handleToggleActive(item: EventType) {
    if (togglingId !== null) return;
    setTogglingId(item.id);
    setMessage("");
    setLoadError("");

    try {
      await apiRequest<EventType>("admin/catalog/event-types/update/", {
        method: "POST",
        session: "admin",
        body: {
          id: item.id,
          name: item.name,
          icon: item.icon,
          sort_order: item.sort_order,
          is_active: !item.is_active,
        },
      });
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, is_active: !item.is_active } : row,
        ),
      );
      setMessage(
        `"${item.name}" marked ${!item.is_active ? "active" : "inactive"}.`,
      );
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not update event type.",
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");

    try {
      await apiRequest<unknown>("admin/catalog/event-types/delete/", {
        method: "POST",
        session: "admin",
        body: { id: deleteTarget.id },
      });

      if (editingId === deleteTarget.id) resetForm();
      setItems((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      setMessage(`"${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Could not delete event type.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const query = search.trim().toLowerCase();
  const filteredItems = items.filter((item) => {
    if (statusFilter === "active" && !item.is_active) return false;
    if (statusFilter === "inactive" && item.is_active) return false;
    if (!query) return true;
    return `${item.name} ${item.icon}`.toLowerCase().includes(query);
  });

  const inputStyle = [
    styles.input,
    {
      color: colors.text,
      backgroundColor: colors.background,
      borderColor: colors.inputBorder,
    },
  ];

  const formPanel = (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.row}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {editingId !== null ? "Edit event type" : "Create event type"}
        </Text>
        {editingId !== null ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              resetForm();
              if (!isDesktop) setFormOpen(false);
            }}
            style={[styles.smallBtn, { backgroundColor: colors.soft }]}
          >
            <Text style={[styles.smallBtnText, { color: colors.primary }]}>
              Cancel edit
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: colors.text }]}>
          Event type name
        </Text>
        <TextInput
          accessibilityLabel="Event type name"
          style={inputStyle}
          value={name}
          onChangeText={setName}
          maxLength={100}
          editable={!saving}
          placeholder="Wedding"
          placeholderTextColor={colors.placeholder}
        />
      </View>

      <View style={styles.inlineInputs}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.label, { color: colors.text }]}>Icon key</Text>
          <TextInput
            accessibilityLabel="Icon identifier"
            style={inputStyle}
            value={icon}
            onChangeText={setIcon}
            maxLength={100}
            autoCapitalize="none"
            placeholder="sparkles"
            placeholderTextColor={colors.placeholder}
            editable={!saving}
          />
        </View>

        <View style={[styles.fieldGroup, { width: 110 }]}>
          <Text style={[styles.label, { color: colors.text }]}>Order</Text>
          <TextInput
            accessibilityLabel="Display order"
            style={inputStyle}
            value={sortOrder}
            onChangeText={setSortOrder}
            keyboardType="number-pad"
            editable={!saving}
          />
        </View>
      </View>

      <View style={styles.row}>
        <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>
          Active in catalog
        </Text>
        <Switch
          accessibilityLabel="Event type active"
          value={isActive}
          onValueChange={setIsActive}
          disabled={saving}
          trackColor={{ false: colors.border, true: colors.primary }}
        />
      </View>

      {formError ? (
        <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 13 }}>
          {formError}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={() => void handleSubmit()}
        style={(state) => [
          styles.primaryBtn,
          {
            backgroundColor: pressFeedback(state).active
              ? colors.primaryPressed
              : colors.primary,
            opacity: saving ? 0.65 : 1,
          },
        ]}
      >
        {saving ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Text style={[styles.btnText, { color: colors.onPrimary }]}>
            {editingId !== null ? "Save changes" : "Create event type"}
          </Text>
        )}
      </Pressable>
    </View>
  );

  const listHeader = (
    <View style={styles.listHeader}>
      {!isDesktop ? (
        <View style={styles.mobileTop}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
              Event types
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Manage event occasions shown to customers and suppliers.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (formOpen && editingId !== null) resetForm();
              setFormOpen((v) => !v);
            }}
            style={(state) => [
              styles.primaryBtn,
              {
                paddingHorizontal: 14,
                minHeight: 42,
                backgroundColor: pressFeedback(state).active
                  ? colors.primaryPressed
                  : colors.primary,
              },
            ]}
          >
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>
              {formOpen ? "Close form" : "+ Add type"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {!isDesktop && formOpen ? formPanel : null}

      {message ? (
        <View
          style={[
            styles.banner,
            { backgroundColor: colors.soft, borderColor: colors.primary },
          ]}
        >
          <Text accessibilityLiveRegion="polite" style={{ color: colors.primary, fontSize: 13, fontWeight: "600" }}>
            {message}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.toolbar,
          isCompactMobile && styles.toolbarStacked,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <TextInput
          accessibilityLabel="Search event types"
          style={[
            ...inputStyle,
            styles.searchInput,
            isCompactMobile && styles.searchInputFull,
          ]}
          value={search}
          onChangeText={setSearch}
          placeholder="Search event types…"
          placeholderTextColor={colors.placeholder}
        />

        <View style={styles.toolbarRight}>
          <View style={[styles.countBox, { backgroundColor: colors.primary }]}>
            <Text style={[styles.countValue, { color: colors.onPrimary }]}>
              {loading ? "—" : filteredItems.length}
            </Text>
            <Text style={[styles.countLabel, { color: colors.onPrimary }]}>
              Types
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => setAttempt((v) => v + 1)}
            style={[
              styles.secondaryBtn,
              { backgroundColor: colors.soft, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.btnText, { color: colors.primary }]}>Refresh</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.chipsRow}>
        {(
          [
            { key: "all", label: "All" },
            { key: "active", label: "Active" },
            { key: "inactive", label: "Inactive" },
          ] as const
        ).map((opt) => {
          const selected = statusFilter === opt.key;
          return (
            <Pressable
              key={opt.key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setStatusFilter(opt.key)}
              style={[
                styles.chip,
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
      </View>

      {loadError ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.errorBackground, borderColor: colors.errorBorder },
          ]}
        >
          <Text accessibilityRole="alert" style={{ color: colors.error }}>
            {loadError}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAttempt((v) => v + 1)}
            style={[styles.primaryBtn, { backgroundColor: colors.primary, alignSelf: "flex-start", paddingHorizontal: 16 }]}
          >
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <View style={{ gap: 10 }}>
          <SkeletonBlock height={84} reduced={reduced} />
          <SkeletonBlock height={84} reduced={reduced} />
          <SkeletonBlock height={84} reduced={reduced} />
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      onLayout={(e) => setAvailableWidth(e.nativeEvent.layout.width)}
    >
      <View
        style={[
          styles.pageContainer,
          isDesktop && styles.desktopSplit,
          { paddingHorizontal: padding },
        ]}
      >
        {isDesktop ? (
          <ScrollView
            style={styles.desktopSidebar}
            contentContainerStyle={styles.desktopSidebarContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={{ gap: 4, marginBottom: 4 }}>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
                Event types
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                Manage event occasions, display order, and active state.
              </Text>
            </View>
            {formPanel}
          </ScrollView>
        ) : null}

        <FlatList
          key={`evt-cols-${numCols}`}
          numColumns={numCols}
          columnWrapperStyle={numCols === 2 ? styles.gridRow : undefined}
          style={styles.listPane}
          contentContainerStyle={styles.listContent}
          data={loadError ? [] : filteredItems}
          keyExtractor={(item) => String(item.id)}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={listHeader}
          renderItem={({ item, index }) => (
            <Reveal
              delay={Math.min(index * 25, 180)}
              reduced={reduced}
              style={numCols === 2 ? styles.gridCellTwo : styles.gridCellOne}
            >
              <View
                style={[
                  styles.itemCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      editingId === item.id ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={styles.row}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={[styles.itemTitle, { color: colors.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.meta, { color: colors.muted }]}>
                      Order #{item.sort_order}
                      {item.icon ? ` · Icon: ${item.icon}` : ""}
                    </Text>
                  </View>
                  <StatusBadge value={item.is_active} />
                </View>

                <View style={[styles.itemFooter, { borderTopColor: colors.border }]}>
                  <View style={styles.toggleWrap}>
                    <Switch
                      accessibilityLabel={`Toggle ${item.name} active`}
                      value={item.is_active}
                      disabled={togglingId === item.id}
                      onValueChange={() => void handleToggleActive(item)}
                      trackColor={{ false: colors.border, true: colors.primary }}
                    />
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {togglingId === item.id
                        ? "Saving…"
                        : item.is_active
                          ? "Active"
                          : "Inactive"}
                    </Text>
                  </View>

                  <View style={styles.itemActions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => startEdit(item)}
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
                        Edit
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setDeleteError("");
                        setDeleteTarget(item);
                      }}
                      style={(state) => [
                        styles.smallBtn,
                        {
                          backgroundColor: pressFeedback(state).active
                            ? colors.errorBorder
                            : colors.errorBackground,
                        },
                      ]}
                    >
                      <Text style={[styles.smallBtnText, { color: colors.error }]}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </Reveal>
          )}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={
            !loading && !loadError ? (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border, alignItems: "center" },
                ]}
              >
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>
                  {items.length === 0
                    ? "No event types yet"
                    : "No matching event types"}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  {items.length === 0
                    ? "Create an event type to categorize customer requests."
                    : "Try clearing the search or changing filters."}
                </Text>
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
          showsVerticalScrollIndicator={false}
        />
      </View>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete event type?"
        message={`Are you sure you want to delete "${deleteTarget?.name ?? ""}"?`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pageContainer: {
    flex: 1,
    width: "100%",
    maxWidth: ADMIN_MAX_WIDTH,
    alignSelf: "center",
  },
  gridRow: { gap: 10 },
  gridCellOne: { width: "100%" },
  gridCellTwo: { flex: 1, maxWidth: "49.2%", minWidth: 0 },
  desktopSplit: {
    flexDirection: "row",
    gap: 20,
    paddingTop: 14,
  },
  desktopSidebar: { width: 360, flexGrow: 0, flexShrink: 0 },
  desktopSidebarContent: { gap: 12, paddingBottom: 32 },
  listPane: { flex: 1 },
  listContent: { paddingTop: 14, paddingBottom: 32 },
  listHeader: { gap: 12, marginBottom: 12 },
  mobileTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 19 },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  banner: { padding: 12, borderWidth: 1, borderRadius: 10 },
  card: { padding: 16, borderWidth: 1, borderRadius: 14, gap: 12 },
  fieldGroup: { gap: 5 },
  label: { fontSize: 12, fontWeight: "600" },
  input: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 9,
    fontSize: 14,
  },
  inlineInputs: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    padding: 10,
    borderWidth: 1,
    borderRadius: 14,
    gap: 8,
  },
  toolbarStacked: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  toolbarRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  countBox: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 9,
    gap: 6,
  },
  countValue: { fontSize: 16, fontWeight: "700" },
  countLabel: { fontSize: 12, fontWeight: "600" },
  searchInput: { flex: 1, minWidth: 160 },
  searchInputFull: { flex: 0, width: "100%" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 999,
  },
  primaryBtn: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 10,
  },
  secondaryBtn: {
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 9,
  },
  btnText: { fontSize: 13, fontWeight: "600" },
  itemCard: { padding: 14, borderWidth: 1, borderRadius: 14, gap: 10 },
  itemTitle: { fontSize: 16, fontWeight: "700" },
  meta: { fontSize: 12 },
  itemFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toggleWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  itemActions: { flexDirection: "row", gap: 8 },
  smallBtn: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  smallBtnText: { fontSize: 12, fontWeight: "600" },
});
