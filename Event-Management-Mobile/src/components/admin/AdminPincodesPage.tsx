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

type City = {
  id: number;
  name: string;
  state: string;
};

type Pincode = {
  id: number;
  pincode: string;
  area_name: string;
  city_id?: number;
  city: string;
  state: string;
  is_active: boolean;
};

type Results = {
  count: number;
  page: number;
  total_pages: number;
  results: Pincode[];
};

type StatusFilter = "all" | "active" | "inactive";

export default function AdminPincodesPage() {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const reduced = useReducedMotion();
  const pending = useRef(false);

  const [availableWidth, setAvailableWidth] = useState(0);
  const [cities, setCities] = useState<City[]>([]);
  const [citySearch, setCitySearch] = useState("");
  const [cityId, setCityId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [area, setArea] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [searchText, setSearchText] = useState("");
  const [filters, setFilters] = useState<{
    pincode: string;
    status: StatusFilter;
    page: number;
  }>({
    pincode: "",
    status: "all",
    page: 1,
  });

  const [data, setData] = useState<Results>({
    count: 0,
    page: 1,
    total_pages: 0,
    results: [],
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Pincode | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [loadError, setLoadError] = useState("");
  const [citiesError, setCitiesError] = useState("");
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
  const listWidth = isDesktop ? innerWidth - 380 - 20 : innerWidth;
  const numCols = listWidth >= 660 ? 2 : 1;

  useEffect(() => {
    const controller = new AbortController();

    async function loadCities() {
      setCitiesLoading(true);
      setCitiesError("");

      try {
        const result = await apiRequest<City[]>("admin/catalog/cities/", {
          session: "admin",
          signal: controller.signal,
        });

        if (!Array.isArray(result)) {
          throw new Error("Unexpected city response.");
        }

        if (!controller.signal.aborted) setCities(result);
      } catch (error) {
        if (!controller.signal.aborted) {
          setCitiesError(
            error instanceof Error ? error.message : "Could not load cities.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setCitiesLoading(false);
      }
    }

    void loadCities();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPincodes() {
      setLoading(true);
      setLoadError("");

      try {
        const result = await apiRequest<Results>(
          "admin/catalog/pincodes/search/",
          {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: {
              pincode: filters.pincode,
              page: filters.page,
              page_size: 20,
              is_active:
                filters.status === "all" ? null : filters.status === "active",
            },
          },
        );

        if (
          !Array.isArray(result?.results) ||
          typeof result.total_pages !== "number"
        ) {
          throw new Error("Unexpected pincode response.");
        }

        if (!controller.signal.aborted) setData(result);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load pincodes.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadPincodes();
    return () => controller.abort();
  }, [filters, attempt]);

  function resetForm() {
    setEditingId(null);
    setCode("");
    setArea("");
    setCityId(null);
    setCitySearch("");
    setIsActive(true);
    setFormError("");
  }

  function startEdit(item: Pincode) {
    setEditingId(item.id);
    setCode(item.pincode);
    setArea(item.area_name ?? "");
    const resolvedCityId =
      item.city_id ?? cities.find((c) => c.name === item.city)?.id ?? null;
    setCityId(resolvedCityId);
    setCitySearch("");
    setIsActive(item.is_active);
    setFormError("");
    setMessage("");
    setFormOpen(true);
  }

  async function handleSubmit() {
    if (pending.current) return;

    setFormError("");
    setMessage("");

    if (!/^[1-9][0-9]{5}$/.test(code)) {
      setFormError("Enter a valid six-digit pincode starting with 1–9.");
      return;
    }

    if (cityId === null) {
      setFormError("Select a city.");
      return;
    }

    pending.current = true;
    setSaving(true);
    const isEdit = editingId !== null;

    try {
      await apiRequest<Pincode>(
        isEdit
          ? "admin/catalog/pincodes/update/"
          : "admin/catalog/pincodes/create/",
        {
          method: "POST",
          session: "admin",
          body: {
            ...(isEdit ? { id: editingId } : {}),
            code,
            city_id: cityId,
            area_name: area.trim(),
            is_active: isActive,
          },
        },
      );

      resetForm();
      if (!isDesktop) setFormOpen(false);
      setMessage(
        isEdit
          ? "Pincode updated successfully."
          : "Pincode created successfully.",
      );
      setAttempt((value) => value + 1);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : `Could not ${isEdit ? "update" : "create"} the pincode.`,
      );
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  async function handleToggleActive(item: Pincode) {
    if (togglingId !== null) return;
    setTogglingId(item.id);
    setMessage("");
    setLoadError("");

    const resolvedCityId =
      item.city_id ?? cities.find((c) => c.name === item.city)?.id;
    if (!resolvedCityId) {
      setLoadError("Could not determine the city for this pincode.");
      setTogglingId(null);
      return;
    }

    try {
      await apiRequest<Pincode>("admin/catalog/pincodes/update/", {
        method: "POST",
        session: "admin",
        body: {
          id: item.id,
          code: item.pincode,
          city_id: resolvedCityId,
          area_name: item.area_name,
          is_active: !item.is_active,
        },
      });
      setData((prev) => ({
        ...prev,
        results: prev.results.map((p) =>
          p.id === item.id ? { ...p, is_active: !item.is_active } : p,
        ),
      }));
      setMessage(
        `Pincode ${item.pincode} marked ${!item.is_active ? "active" : "inactive"}.`,
      );
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not update pincode.",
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
      await apiRequest<unknown>("admin/catalog/pincodes/delete/", {
        method: "POST",
        session: "admin",
        body: { id: deleteTarget.id },
      });

      if (editingId === deleteTarget.id) resetForm();
      setMessage(`Pincode ${deleteTarget.pincode} deleted.`);
      setDeleteTarget(null);
      setAttempt((v) => v + 1);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Could not delete pincode.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const cityQuery = citySearch.trim().toLowerCase();
  const visibleCities = cities.filter((city) =>
    `${city.name} ${city.state}`.toLowerCase().includes(cityQuery),
  );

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
          {editingId !== null ? "Edit pincode" : "Create pincode"}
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

      <View style={styles.inlineInputs}>
        <View style={[styles.fieldGroup, { width: 130 }]}>
          <Text style={[styles.label, { color: colors.text }]}>Pincode</Text>
          <TextInput
            accessibilityLabel="Pincode"
            style={inputStyle}
            value={code}
            onChangeText={(value) =>
              setCode(value.replace(/\D/g, "").slice(0, 6))
            }
            maxLength={6}
            keyboardType="number-pad"
            placeholder="411001"
            placeholderTextColor={colors.placeholder}
            editable={!saving}
          />
        </View>

        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.label, { color: colors.text }]}>
            Area (optional)
          </Text>
          <TextInput
            accessibilityLabel="Area name"
            style={inputStyle}
            value={area}
            onChangeText={setArea}
            maxLength={120}
            placeholder="Shivaji Nagar"
            placeholderTextColor={colors.placeholder}
            editable={!saving}
          />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: colors.text }]}>
          Filter and select city
        </Text>
        <TextInput
          accessibilityLabel="Filter cities"
          style={inputStyle}
          value={citySearch}
          onChangeText={setCitySearch}
          placeholder="Type city or state name…"
          placeholderTextColor={colors.placeholder}
          editable={!saving}
        />

        {citiesLoading ? (
          <ActivityIndicator color={colors.primary} style={{ alignSelf: "flex-start" }} />
        ) : citiesError ? (
          <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 12 }}>
            {citiesError}
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipOptions}
          >
            {visibleCities.slice(0, 40).map((city) => {
              const selected = cityId === city.id;
              return (
                <Pressable
                  key={city.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: saving }}
                  disabled={saving}
                  onPress={() => setCityId(city.id)}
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
                    {city.name}, {city.state}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <View style={styles.row}>
        <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>
          Active in catalog
        </Text>
        <Switch
          accessibilityLabel="Pincode active"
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
            {editingId !== null ? "Save changes" : "Create pincode"}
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
              Pincodes
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Manage serviceable postal pincodes and area labels.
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
              {formOpen ? "Close form" : "+ Add pincode"}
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
          accessibilityLabel="Search pincodes"
          style={[
            ...inputStyle,
            styles.searchInput,
            isCompactMobile && styles.searchInputFull,
          ]}
          value={searchText}
          onChangeText={(value) =>
            setSearchText(value.replace(/\D/g, "").slice(0, 6))
          }
          keyboardType="number-pad"
          placeholder="Search 6-digit pincode…"
          placeholderTextColor={colors.placeholder}
          returnKeyType="search"
          onSubmitEditing={() =>
            setFilters((prev) => ({
              ...prev,
              pincode: searchText.trim(),
              page: 1,
            }))
          }
        />

        <View style={styles.toolbarRight}>
          <View style={[styles.countBox, { backgroundColor: colors.primary }]}>
            <Text style={[styles.countValue, { color: colors.onPrimary }]}>
              {loading || loadError ? "—" : data.count}
            </Text>
            <Text style={[styles.countLabel, { color: colors.onPrimary }]}>
              Pincodes
            </Text>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setFilters((prev) => ({
                  ...prev,
                  pincode: searchText.trim(),
                  page: 1,
                }))
              }
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.primary, minHeight: 40, paddingHorizontal: 14 },
              ]}
            >
              <Text style={[styles.btnText, { color: colors.onPrimary }]}>Search</Text>
            </Pressable>

            {searchText || filters.pincode ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSearchText("");
                  setFilters((prev) => ({ ...prev, pincode: "", page: 1 }));
                }}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: colors.soft, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.btnText, { color: colors.primary }]}>Clear</Text>
              </Pressable>
            ) : null}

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
                Pincodes
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                Manage serviceable postal pincodes and area labels.
              </Text>
            </View>
            {formPanel}
          </ScrollView>
        ) : null}

        <FlatList
          key={`pin-cols-${numCols}`}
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
                      {item.pincode}
                    </Text>
                    <Text style={[styles.meta, { color: colors.muted }]}>
                      {item.city}, {item.state}
                      {item.area_name ? ` · ${item.area_name}` : ""}
                    </Text>
                  </View>
                  <StatusBadge value={item.is_active} />
                </View>

                <View style={[styles.itemFooter, { borderTopColor: colors.border }]}>
                  <View style={styles.toggleWrap}>
                    <Switch
                      accessibilityLabel={`Toggle ${item.pincode} active`}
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
                  No pincodes found
                </Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  Try clearing the search or add a new pincode.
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
        title="Delete pincode?"
        message={`Are you sure you want to delete pincode "${deleteTarget?.pincode ?? ""}"?`}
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
  desktopSidebar: { width: 380, flexGrow: 0, flexShrink: 0 },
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
  inlineInputs: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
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
    flexWrap: "wrap",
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
  itemTitle: { fontSize: 17, fontWeight: "700" },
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
