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

type StateRecord = {
  id: number;
  name: string;
  is_active: boolean;
};

type City = {
  id: number;
  name: string;
  state: string;
  state_id: number;
  is_active: boolean;
};

type CityResults = {
  count: number;
  page: number;
  total_pages: number;
  results: City[];
};

type StatusFilter = "all" | "active" | "inactive";

export default function AdminCitiesPage() {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pending = useRef(false);

  const [availableWidth, setAvailableWidth] = useState(0);
  const [states, setStates] = useState<StateRecord[]>([]);
  const [data, setData] = useState<CityResults>({
    count: 0,
    page: 1,
    total_pages: 0,
    results: [],
  });

  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<{
    search: string;
    stateId: number | null;
    status: StatusFilter;
    page: number;
  }>({
    search: "",
    stateId: null,
    status: "all",
    page: 1,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [stateId, setStateId] = useState<number | null>(null);
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<City | null>(null);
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

    async function loadStates() {
      try {
        const result = await apiRequest<StateRecord[]>("admin/catalog/states/", {
          session: "admin",
          signal: controller.signal,
        });

        if (Array.isArray(result) && !controller.signal.aborted) {
          setStates(result);
        }
      } catch {
        // Handled via main list or state selection prompt
      }
    }

    void loadStates();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCities() {
      setLoading(true);
      setLoadError("");

      try {
        const result = await apiRequest<CityResults>(
          "admin/catalog/cities/search/",
          {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: {
              search: filters.search,
              ...(filters.stateId !== null ? { state_id: filters.stateId } : {}),
              is_active:
                filters.status === "all" ? null : filters.status === "active",
              page: filters.page,
              page_size: 20,
            },
          },
        );

        if (
          !Array.isArray(result?.results) ||
          typeof result.count !== "number" ||
          typeof result.total_pages !== "number"
        ) {
          throw new Error("The city service returned an unexpected response.");
        }

        if (!controller.signal.aborted) setData(result);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load cities.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadCities();
    return () => controller.abort();
  }, [filters, attempt]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setStateId(null);
    setIsActive(true);
    setFormError("");
  }

  function startEdit(item: City) {
    setEditingId(item.id);
    setName(item.name);
    setStateId(
      item.state_id ??
        states.find((s) => s.name === item.state)?.id ??
        null,
    );
    setIsActive(item.is_active);
    setFormError("");
    setMessage("");
    setFormOpen(true);
  }

  async function handleSubmit() {
    if (pending.current) return;

    setFormError("");
    setMessage("");

    if (!name.trim() || stateId === null) {
      setFormError("Enter a city name and select a state.");
      return;
    }

    pending.current = true;
    setSaving(true);
    const isEdit = editingId !== null;

    try {
      await apiRequest<City>(
        isEdit ? "admin/catalog/cities/update/" : "admin/catalog/cities/create/",
        {
          method: "POST",
          session: "admin",
          body: {
            ...(isEdit ? { id: editingId } : {}),
            name: name.trim(),
            state_id: stateId,
            is_active: isActive,
          },
        },
      );

      resetForm();
      if (!isDesktop) setFormOpen(false);
      setMessage(
        isEdit ? "City updated successfully." : "City created successfully.",
      );
      setAttempt((value) => value + 1);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : `Could not ${isEdit ? "update" : "create"} the city.`,
      );
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  async function handleToggleActive(item: City) {
    if (togglingId !== null) return;
    setTogglingId(item.id);
    setMessage("");
    setLoadError("");

    const resolvedStateId =
      item.state_id ?? states.find((s) => s.name === item.state)?.id;
    if (!resolvedStateId) {
      setLoadError("Could not determine the state for this city.");
      setTogglingId(null);
      return;
    }

    try {
      await apiRequest<City>("admin/catalog/cities/update/", {
        method: "POST",
        session: "admin",
        body: {
          id: item.id,
          name: item.name,
          state_id: resolvedStateId,
          is_active: !item.is_active,
        },
      });
      setData((prev) => ({
        ...prev,
        results: prev.results.map((c) =>
          c.id === item.id ? { ...c, is_active: !item.is_active } : c,
        ),
      }));
      setMessage(
        `"${item.name}" marked ${!item.is_active ? "active" : "inactive"}.`,
      );
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not update city.",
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
      await apiRequest<unknown>("admin/catalog/cities/delete/", {
        method: "POST",
        session: "admin",
        body: { id: deleteTarget.id },
      });

      if (editingId === deleteTarget.id) resetForm();
      setMessage(`"${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      setAttempt((v) => v + 1);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Could not delete city.",
      );
    } finally {
      setDeleting(false);
    }
  }

  function applySearch() {
    setFilters((prev) => ({ ...prev, search: searchInput.trim(), page: 1 }));
  }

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
          {editingId !== null ? "Edit city" : "Create city"}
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
        <Text style={[styles.label, { color: colors.text }]}>City name</Text>
        <TextInput
          accessibilityLabel="City name"
          style={inputStyle}
          value={name}
          onChangeText={setName}
          maxLength={100}
          editable={!saving}
          placeholder="Pune"
          placeholderTextColor={colors.placeholder}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: colors.text }]}>Select state</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chipOptions}
        >
          {states.map((state) => {
            const selected = stateId === state.id;
            return (
              <Pressable
                key={state.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled: saving }}
                disabled={saving}
                onPress={() => setStateId(state.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? colors.primary : colors.soft,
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
                  {state.name}
                  {state.is_active ? "" : " (Inactive)"}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {!loading && states.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Create a state before adding cities.
          </Text>
        ) : null}
      </View>

      <View style={styles.row}>
        <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>
          Active in catalog
        </Text>
        <Switch
          accessibilityLabel="City active"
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
            {editingId !== null ? "Save changes" : "Create city"}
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
              Cities
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Manage cities linked to each state for event discovery.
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
              {formOpen ? "Close form" : "+ Add city"}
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
          accessibilityLabel="Search cities"
          style={[
            ...inputStyle,
            styles.searchInput,
            isCompactMobile && styles.searchInputFull,
          ]}
          value={searchInput}
          onChangeText={setSearchInput}
          onSubmitEditing={applySearch}
          returnKeyType="search"
          placeholder="Search city or state…"
          placeholderTextColor={colors.placeholder}
        />

        <View style={styles.toolbarRight}>
          <View style={[styles.countBox, { backgroundColor: colors.primary }]}>
            <Text style={[styles.countValue, { color: colors.onPrimary }]}>
              {loading || loadError ? "—" : data.count}
            </Text>
            <Text style={[styles.countLabel, { color: colors.onPrimary }]}>
              Cities
            </Text>
          </View>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              onPress={applySearch}
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.primary, minHeight: 40, paddingHorizontal: 14 },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.onPrimary }]}>Search</Text>
            </Pressable>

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
      </View>

      <View style={styles.filtersStack}>
        <View style={styles.chipsRow}>
          {(
            [
              { key: "all", label: "All statuses" },
              { key: "active", label: "Active" },
              { key: "inactive", label: "Inactive" },
            ] as const
          ).map((opt) => {
            const selected = filters.status === opt.key;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() =>
                  setFilters((prev) => ({ ...prev, status: opt.key, page: 1 }))
                }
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

        {states.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipOptions}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: filters.stateId === null }}
              onPress={() =>
                setFilters((prev) => ({ ...prev, stateId: null, page: 1 }))
              }
              style={[
                styles.chip,
                {
                  backgroundColor:
                    filters.stateId === null ? colors.accent : colors.surface,
                  borderColor:
                    filters.stateId === null ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color:
                    filters.stateId === null ? colors.onPrimary : colors.text,
                }}
              >
                All states
              </Text>
            </Pressable>

            {states.map((st) => {
              const selected = filters.stateId === st.id;
              return (
                <Pressable
                  key={st.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() =>
                    setFilters((prev) => ({ ...prev, stateId: st.id, page: 1 }))
                  }
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? colors.accent : colors.surface,
                      borderColor: selected ? colors.accent : colors.border,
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
                    {st.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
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

      {loading && data.results.length === 0 ? (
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
                Cities
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                Manage cities linked to each state for supplier coverage.
              </Text>
            </View>
            {formPanel}
          </ScrollView>
        ) : null}

        <FlatList
          key={`cities-cols-${numCols}`}
          numColumns={numCols}
          columnWrapperStyle={numCols === 2 ? styles.gridRow : undefined}
          style={styles.listPane}
          contentContainerStyle={styles.listContent}
          data={loadError ? [] : data.results}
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
                      State: {item.state}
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
                  No cities found
                </Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  Try clearing filters or add a new city.
                </Text>
              </View>
            ) : undefined
          }
          ListFooterComponent={
            !loading && !loadError && data.total_pages > 1 ? (
              <View style={styles.pagination}>
                <Pressable
                  accessibilityRole="button"
                  disabled={filters.page <= 1}
                  onPress={() =>
                    setFilters((prev) => ({ ...prev, page: prev.page - 1 }))
                  }
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: filters.page <= 1 ? 0.45 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.btnText, { color: colors.primary }]}>
                    ← Previous
                  </Text>
                </Pressable>

                <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
                  Page {data.page} of {data.total_pages}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  disabled={filters.page >= data.total_pages}
                  onPress={() =>
                    setFilters((prev) => ({ ...prev, page: prev.page + 1 }))
                  }
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: filters.page >= data.total_pages ? 0.45 : 1,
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
          showsVerticalScrollIndicator={false}
        />
      </View>

      <ConfirmModal
        visible={deleteTarget !== null}
        title="Delete city?"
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
  desktopSplit: { flexDirection: "row", gap: 20, paddingTop: 14 },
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
  fieldGroup: { gap: 6 },
  label: { fontSize: 12, fontWeight: "600" },
  input: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 9,
    fontSize: 14,
  },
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
  filtersStack: { gap: 8 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chipOptions: { gap: 8 },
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
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 14,
  },
});
