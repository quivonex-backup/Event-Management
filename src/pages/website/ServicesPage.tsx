import { sampleImage } from "../../lib/serviceImage";
import { AnimatedCategoryCard } from "../../components/website/AnimatedCategoryCard";
import { decodeListingId, encodeListingId } from "../../lib/urlId";
import catPhotoImg from "../../assets/categories/category-photography.jpg";
import catVideoImg from "../../assets/categories/category-videography.jpg";
import catBandImg from "../../assets/categories/category-band.jpg";
import catDjImg from "../../assets/categories/category-dj.jpg";
import catDecorImg from "../../assets/categories/category-decoration.jpg";
import catCateringImg from "../../assets/categories/category-catering.jpg";
import catMehndiImg from "../../assets/category-mehndi.jpg";
import catVenueImg from "../../assets/hero-venue.jpg";

function categoryCardImage(name: string): string {
  const lower = name.toLowerCase();
  if (/photo/.test(lower)) return catPhotoImg;
  if (/video|film|cinema/.test(lower)) return catVideoImg;
  if (/band|music|singer|orchestra/.test(lower)) return catBandImg;
  if (/dj|sound/.test(lower)) return catDjImg;
  if (/decor|mandap|flower|floral/.test(lower)) return catDecorImg;
  if (/cater|food/.test(lower)) return catCateringImg;
  if (/mehndi|mehendi|henna/.test(lower)) return catMehndiImg;
  if (/venue|hall|banquet|resort|lawn/.test(lower)) return catVenueImg;
  return sampleImage(name);
}
import { CompareToggle } from "../../components/website/ComparisonControls";
import { isVenueCategory, VENUE_SEARCH_TYPES } from "../../lib/venue";
import { searchVenueListings } from "../../api/venueListings";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  fetchBrowseCategories,
  fetchEventTypes,
  fetchVenueTypes,
  fetchStates,
  formatINR,
  formatPriceUnit,
  searchBrowseListings,
  searchCities,
  type CategoryItem,
  type EventTypeItem,
  type PublicListingCard,
  type StateItem,
} from "../../api/platform";
import {
  Breadcrumbs,
  SkeletonCardGrid,
} from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type FilterOption = { value: string; label: string };

function SupplierDropdown({ label, value, options, onChange }: {
  label: string; value: string; options: FilterOption[]; onChange: (value: string) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDetailsElement>(null);
  const [query, setQuery] = useState("");
  const [menuPosition, setMenuPosition] = useState<CSSProperties>({});
  const selected = options.find((option) => option.value === value);
  const filteredOptions = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;
  return (
    <div className="field ek-dropdown-field">
      <span id={`${id}-label`}>{label}</span>
      <details ref={root} name="supplier-filter" className="ek-filter-dropdown"
        onToggle={(event) => {
          if (!event.currentTarget.open) {
            setQuery("");
            setMenuPosition({});
            return;
          }
          if (window.matchMedia("(max-width: 48rem)").matches) {
            const rect = event.currentTarget.querySelector("summary")?.getBoundingClientRect();
            if (rect) {
              const gutter = 12;
              const maxWidth = Math.min(272, window.innerWidth - gutter * 2);
              const rightSpace = window.innerWidth - gutter - rect.left;
              const leftSpace = rect.right - gutter;
              const width = Math.min(maxWidth, Math.max(rightSpace, leftSpace));
              const left = rightSpace >= Math.min(180, maxWidth)
                ? rect.left
                : Math.max(gutter, rect.right - width);
              setMenuPosition({
                position: "fixed",
                top: rect.bottom + 6,
                left,
                right: "auto",
                bottom: "auto",
                width,
                minWidth: 0,
                maxWidth: `calc(100vw - ${gutter * 2}px)`,
                maxHeight: Math.min(window.innerHeight * 0.45, 320),
                zIndex: 1000,
              });
            }
          } else {
            setMenuPosition({});
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault(); root.current?.removeAttribute("open");
            root.current?.querySelector("summary")?.focus();
          }
        }}>
        <summary aria-labelledby={`${id}-label ${id}-value`}>
          <span id={`${id}-value`}>{selected?.label ?? value}</span>
        </summary>
        <fieldset className="ek-filter-options" style={menuPosition}>
          <legend className="ek-sr-only">{label}</legend>
          <div style={{ padding: "0.35rem 0.45rem", position: "sticky", top: 0, background: "var(--surface)", zIndex: 1 }}>
            <input
              type="search"
              value={query}
              placeholder={`Search ${label.toLowerCase()}…`}
              onChange={(e) => setQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                padding: "0.35rem 0.55rem",
                fontSize: "0.85rem",
                borderRadius: "8px",
                border: "1px solid var(--border)",
              }}
            />
          </div>
          {filteredOptions.length === 0 ? (
            <div style={{ padding: "0.5rem 0.65rem", fontSize: "0.82rem", color: "var(--muted)" }}>
              No matches
            </div>
          ) : (
            filteredOptions.map((option) => {
              const selectedOption = value === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selectedOption}
                  className={`ek-filter-option${selectedOption ? " is-selected" : ""}`}
                  style={{
                    width: "100%",
                    border: "none",
                    background: selectedOption ? "var(--soft)" : "transparent",
                    textAlign: "left",
                    font: "inherit",
                    color: selectedOption ? "var(--primary-dark)" : "inherit",
                  }}
                  onClick={() => {
                    onChange(option.value);
                    setQuery("");
                    root.current?.removeAttribute("open");
                    root.current?.querySelector("summary")?.focus();
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: "14px",
                      height: "14px",
                      borderRadius: "50%",
                      border: `2px solid ${selectedOption ? "var(--primary)" : "#9a8f96"}`,
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    {selectedOption && (
                      <span
                        style={{
                          width: "7px",
                          height: "7px",
                          borderRadius: "50%",
                          background: "var(--primary)",
                        }}
                      />
                    )}
                  </span>
                  <span style={{ flex: 1 }}>{option.label}</span>
                </button>
              );
            })
          )}
        </fieldset>
      </details>
    </div>
  );
}

export function ServicesPage({ venueOnly = false }: { venueOnly?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location, ownBusinessName } = useAuth();
  const rawCategoryFromUrl = searchParams.get("category") ?? searchParams.get("category_id") ?? "";
  const categoryFromUrl = rawCategoryFromUrl
    ? String(decodeListingId(rawCategoryFromUrl) || rawCategoryFromUrl)
    : "";
  useEffect(() => {
    if (rawCategoryFromUrl && /^\d+$/.test(rawCategoryFromUrl)) {
      const next = new URLSearchParams(searchParams);
      const key = searchParams.has("category") ? "category" : "category_id";
      next.set(key, encodeListingId(Number(rawCategoryFromUrl)));
      setSearchParams(next, { replace: true });
    }
  }, [rawCategoryFromUrl, searchParams, setSearchParams]);
  const {
    items: packageItems,
    shortlistIds,
    estimatedTotal,
    addItem,
    updateItemQuantity,
    removeItem,
    toggleShortlist,
  } = usePackage();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoryError, setCategoryError] = useState("");
  const [categoryReload, setCategoryReload] = useState(0);
  const [categorySearch, setCategorySearch] = useState("");
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<{ id: number; name: string }>();
  const [selectedCities, setSelectedCities] = useState<Array<{ id: number; name: string; state_id: number; state: string }>>([]);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locQuery, setLocQuery] = useState(() => searchParams.get("location") ?? "");
  const [locResults, setLocResults] = useState<Array<{ id: number; name: string; state_id: number; state: string }>>([]);
  const [locLoading, setLocLoading] = useState(false);
  const locCacheRef = useRef<Map<string, Array<{ id: number; name: string; state_id: number; state: string }>>>(new Map());
  const locReqIdRef = useRef(0);

  // Filter states matching BrowseSearchInputSerializer
  const selectedCategoryId = categoryFromUrl;
  const legacyIds = categories.filter(c => isVenueCategory(c.name) && c.listing_count !== 0).map(c => c.id).join(",");
  const activeCategoryId = selectedCategoryId;
  const activeCategory = categories.find((category) => String(category.id) === activeCategoryId);
  const isVenueView = venueOnly || Boolean(activeCategory && isVenueCategory(activeCategory.name));
  const selectedEventTypeId = searchParams.get("event_type_id") ?? "";
  const eventNameFromUrl = searchParams.get("event_name") ?? "";
  const cityFromUrl = searchParams.get("city_id");
  const selectedStateId = searchParams.get("state_id") ?? "";
  const selectedCityId = cityFromUrl ?? "";
  useEffect(() => {
    const q = locQuery.trim();
    const key = q.toLowerCase();
    if (!locationOpen || q.length < 2) {
      setLocResults([]);
      setLocLoading(false);
      return;
    }
    const cached = locCacheRef.current.get(key);
    if (cached) {
      setLocResults(cached);
      setLocLoading(false);
      return;
    }
    setLocLoading(true);
    const reqId = ++locReqIdRef.current;
    const timer = window.setTimeout(() => {
      searchCities({ search: q, page_size: 20 })
        .then((res) => {
          if (reqId !== locReqIdRef.current) return;
          const rows = Array.isArray(res.results) ? res.results : [];
          locCacheRef.current.set(key, rows);
          setLocResults(rows);
        })
        .catch(() => {
          if (reqId === locReqIdRef.current) setLocResults([]);
        })
        .finally(() => {
          if (reqId === locReqIdRef.current) setLocLoading(false);
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
    };
  }, [locQuery, locationOpen]);
  const venueType = venueOnly ? searchParams.get("venue_type") ?? "" : "";
  const [venueTypes, setVenueTypes] = useState<FilterOption[]>([]);
  useEffect(() => {
    if (!venueOnly) return;
    let active = true;
    fetchVenueTypes().then(types => {
      if (active) setVenueTypes(types.map(({ name }) => ({
        label: name, value: name.split(/ ?[(\/]/)[0].trim().toLowerCase(),
      })));
    }).catch(() => { /* Keep the built-in options available offline. */ });
    return () => { active = false; };
  }, [venueOnly]);
  const searchText = searchParams.get("search") ?? searchParams.get("q") ?? "";
  const minPrice = searchParams.get("min_price") ?? "";
  const maxPrice = searchParams.get("max_price") ?? "";
  const sortParam = searchParams.get("sort");
  const sort = sortParam === "price_low" || sortParam === "price_high" ? sortParam : "newest";
  const pageParam = Number(searchParams.get("page"));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const browseCity = searchParams.get("browse") === "city";
  const packageFilter = searchParams.get("package") ?? "";
  const showResults = venueOnly ||
    Boolean((browseCity && selectedCityId) || activeCategoryId || searchText.trim() || selectedEventTypeId || minPrice || maxPrice || sort !== "newest" || packageFilter);
  const [attempt, setAttempt] = useState(0);
  const area = selectedCityId
    ? (selectedPlace?.id === Number(selectedCityId) ? selectedPlace.name : undefined) || (String(location.city_id) === selectedCityId && location.city_name)
    : states.find(s => String(s.id) === selectedStateId)?.name || (String(location.state_id) === selectedStateId && location.state_name);
  const filterKey = JSON.stringify([venueOnly, venueType, activeCategoryId, selectedEventTypeId, selectedStateId,
    selectedCityId, searchText, minPrice, maxPrice, sort, packageFilter, attempt]);
  const [result, setResult] = useState<{ key: string; rows: PublicListingCard[]; count: number; pages: number; loadedPage: number; error?: string }>();
  const currentResult = result?.key === filterKey ? result : undefined;
  const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
  const rawRows = currentResult?.rows ?? [];
  const displayedListings = rawRows.filter((row) => {
    if (ownBiz && (row.business_name || "").trim().toLowerCase() === ownBiz) return false;
    if (selectedCities.length > 1) {
      const extra = row as PublicListingCard & {
        serves_all_cities?: boolean;
        cities?: Array<{ id: number; name?: string }>;
      };
      if (extra.serves_all_cities) return true;
      const cityNames = new Set(selectedCities.map((c) => c.name.trim().toLowerCase()));
      const cityIds = new Set(selectedCities.map((c) => c.id));
      const matchesSupplierCity = Boolean(row.supplier_city && cityNames.has(row.supplier_city.trim().toLowerCase()));
      const matchesRowCities = Boolean(
        extra.cities?.some((rc) => cityIds.has(rc.id) || cityNames.has((rc.name || "").trim().toLowerCase())),
      );
      return matchesSupplierCity || matchesRowCities;
    }
    return true;
  });
  const hiddenOwnCount = rawRows.length - displayedListings.length;
  const totalCount = Math.max(0, (currentResult?.count ?? 0) - hiddenOwnCount);
  const totalPages = currentResult?.pages ?? 1;
  const loading = showResults && !currentResult;
  const loadingMore = showResults && Boolean(currentResult) && (currentResult?.loadedPage ?? 1) < page;
  const apiError = currentResult?.error;
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !showResults || page >= totalPages || loading || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPage(page + 1);
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [showResults, page, totalPages, loading, loadingMore]);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [miniCartOpen, setMiniCartOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setCategoriesLoading(true);
    setCategoryError("");
    Promise.allSettled([
      fetchBrowseCategories({
        ...(selectedStateId ? { state_id: Number(selectedStateId) } : {}),
        ...(selectedCityId ? { city_id: Number(selectedCityId) } : {}),
      }),
      fetchEventTypes(),
      fetchStates(),
    ]).then(([catsRes, evsRes, statesRes]) => {
      if (!active) return;
      if (catsRes.status === "fulfilled" && Array.isArray(catsRes.value)) {
        setCategories(catsRes.value);
      } else {
        setCategoryError("Could not load categories. Please try again.");
      }
      setCategoriesLoading(false);
      if (evsRes.status === "fulfilled" && Array.isArray(evsRes.value)) {
        setEventTypes(evsRes.value);
      }
      if (statesRes.status === "fulfilled" && Array.isArray(statesRes.value)) {
        setStates(statesRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedStateId, selectedCityId, categoryReload]);


  function updateFilters(values: Record<string, string>, replace = false) {
    const next = new URLSearchParams(searchParams);
    next.delete("page");
    for (const [name, value] of Object.entries(values)) {
      if (name === "category") next.delete("category_id");
      if (name === "search") next.delete("q");
      if (value || name === "state_id" || name === "city_id") next.set(name, value);
      else next.delete(name);
    }
    setSearchParams(next, { replace, preventScrollReset: true });
  }

  function selectCategory(value: string) {
    updateFilters({ category: value });
  }

  function setPage(value: number) {
    const next = new URLSearchParams(searchParams);
    if (value > 1) next.set("page", String(value));
    else next.delete("page");
    setSearchParams(next, { preventScrollReset: true });
  }

  useEffect(() => {
    if (!showResults) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const filters: Parameters<typeof searchBrowseListings>[0] = {
          ...(activeCategoryId ? { category_id: Number(activeCategoryId) } : {}),
          ...(selectedStateId ? { state_id: Number(selectedStateId) } : {}),
          ...(selectedCityId ? { city_id: Number(selectedCityId) } : {}),
          ...(selectedEventTypeId ? { event_type_id: Number(selectedEventTypeId) } : {}),
          ...(minPrice ? { min_price: minPrice } : {}),
          ...(maxPrice ? { max_price: maxPrice } : {}),
          ...(searchText.trim() ? { search: searchText.trim() } : {}),
          ...(packageFilter === "1" ? { is_package: true } : packageFilter === "0" ? { is_package: false } : {}),
          sort, page, page_size: 50,
        };
        const response = venueOnly
          ? await searchVenueListings(filters, legacyIds ? legacyIds.split(",").map(Number) : [], venueType)
          : await searchBrowseListings(filters);
        const nextRows = response.results ?? [];
        if (active) {
          setResult((prev) => {
            const baseRows = page > 1 && prev?.key === filterKey ? prev.rows : [];
            const seen = new Set(baseRows.map((r) => r.id));
            const merged = [...baseRows, ...nextRows.filter((r) => !seen.has(r.id))];
            return {
              key: filterKey,
              rows: merged,
              count: response.count ?? merged.length,
              pages: Math.max(1, response.total_pages ?? 1),
              loadedPage: page,
            };
          });
        }
      } catch (error) {
        if (active) setResult({ key: filterKey, rows: [], count: 0, pages: 1, loadedPage: page,
          error: error instanceof Error ? error.message : "Could not load listings." });
      }
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [showResults, venueOnly, venueType, legacyIds, activeCategoryId, selectedStateId, selectedCityId, selectedEventTypeId, minPrice, maxPrice, searchText, sort, page, packageFilter, filterKey]);

  const [, setLocationReset] = useState(0);
  function clearAll() {
    setLocationReset(n => n + 1);
    setSelectedCities([]);
    setSelectedPlace(undefined);
    setLocQuery("");
    setSearchParams({ state_id: "", city_id: "" });
  }

  useEffect(() => {
    function closeOutside(event: Event) {
      if (!(event.target instanceof Node)) return;
      document.querySelectorAll<HTMLDetailsElement>('.ek-compact-search details[open]').forEach((detail) => {
        if (!detail.contains(event.target as Node)) detail.open = false;
      });
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);

  function renderFilterControls() {
    return (
      <div className="ek-horizontal-filters">
        <SupplierDropdown label="Service Category" value={activeCategoryId}
          options={[{ value: "", label: "All Categories" }, ...categories.map(c => ({ value: String(c.id), label: venueOnly ? c.name : `${c.name} (${c.listing_count ?? 0})` }))]}
          onChange={selectCategory} />
        {venueOnly && <SupplierDropdown label="Venue type" value={venueType}
          options={[{ value: "", label: "All venue types" }, { value: "hall", label: "Halls" },
            ...(venueTypes.length ? venueTypes : VENUE_SEARCH_TYPES.map(type => ({ value: type.search, label: type.label })))]}
          onChange={value => updateFilters({ venue_type: value })} />}
      </div>
    );
  }

  return (
    <div className={`container ek-page ek-services${isVenueView ? " ek-venues" : ""}`}>
      <style>{`

        .ek-services { color: var(--text); }
        .ek-services .ek-page-header { padding: 1rem 0 .75rem; }
        .ek-directory-eyebrow { display: block; color: var(--primary); font-size: .65rem; font-weight: 700; letter-spacing: .13em; margin-bottom: .45rem; }
        .ek-services .btn-primary { background: var(--primary); border-color: var(--primary); color: white; }
        .ek-services .btn-primary:hover { background: var(--primary-dark); border-color: var(--primary-dark); }
        .ek-services .btn-secondary { background: white; border: 1px solid var(--border); color: #555; }
        .ek-services .btn-accent { background: var(--soft); border: 1px solid var(--field-border); color: var(--primary-dark); }
        .ek-section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 1rem 1.5rem; margin-bottom: 1.35rem; flex-wrap: wrap; }
        .ek-section-heading h2 { margin: 0; font-size: clamp(1.65rem, 2.8vw, 2.15rem); font-weight: 800; letter-spacing: -0.02em; color: var(--text); }
        .ek-section-heading p { margin: .35rem 0 0; font-size: .95rem; color: var(--muted); }
        .ek-cat-search-form { display: flex; align-items: center; gap: .6rem; flex: 0 1 28rem; max-width: 100%; }
        .ek-cat-search-box { display: flex; align-items: center; gap: .5rem; flex: 1 1 auto; min-width: 0; min-height: 44px; padding: 0 .85rem; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); transition: border-color .16s ease, box-shadow .16s ease; }
        .ek-cat-search-box:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent); }
        .ek-cat-search-icon { color: var(--muted); pointer-events: none; display: inline-flex; flex-shrink: 0; }
        .ek-services .ek-cat-search-input, .ek-cat-search-input { flex: 1 1 auto; width: 100%; min-width: 0; min-height: 42px; padding: .45rem 0 !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important; background: transparent !important; box-shadow: none !important; color: var(--text); font: inherit; font-size: .92rem; outline: none; }
        .ek-services .ek-cat-search-input:focus, .ek-cat-search-input:focus { outline: none; box-shadow: none !important; border: 0 !important; }
        .ek-cat-search-btn { min-height: 44px; padding: 0 1.25rem; border-radius: 10px; font-weight: 600; font-size: .92rem; white-space: nowrap; flex-shrink: 0; }
        .ek-category-section { margin: 1rem 0 2.25rem; }
        .ek-category-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.35rem; }
        .ek-cat-card-wrap { min-width: 0; height: 100%; }
        .ek-category-tile {
          position: relative;
          display: grid;
          grid-template-columns: 55% minmax(0, 1fr);
          align-items: stretch;
          width: 100%;
          height: 100%;
          min-height: 13.75rem;
          padding: .65rem;
          border: 1px solid var(--border);
          border-radius: 16px;
          background: var(--surface);
          color: var(--text);
          box-shadow: 0 4px 16px rgba(32, 14, 24, 0.06), 0 1px 3px rgba(32, 14, 24, 0.04);
          text-align: left;
          cursor: pointer;
          font: inherit;
          transform-style: preserve-3d;
          will-change: transform;
          transition: transform .28s cubic-bezier(.22, 1, .36, 1), box-shadow .3s ease, border-color .28s ease;
        }
        /* Subtle neutral glass glare following cursor (no pink wash) */
        .ek-cat-glare {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          z-index: 1;
          opacity: 0;
          overflow: hidden;
          background: radial-gradient(
            300px circle at var(--spot-x, 50%) var(--spot-y, 50%),
            rgba(255, 255, 255, 0.52),
            rgba(255, 255, 255, 0.08) 45%,
            transparent 72%
          );
          transition: opacity .25s ease;
        }
        .ek-category-tile.is-hovered .ek-cat-glare { opacity: 1; }
        .ek-category-tile:hover,
        .ek-category-tile:focus-visible {
          box-shadow:
            0 16px 32px rgba(18, 22, 33, 0.13),
            0 4px 10px rgba(18, 22, 33, 0.06);
          border-color: color-mix(in srgb, var(--text) 18%, var(--border));
        }
        .ek-category-tile:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 2px;
        }
        .ek-category-tile.is-selected { border-color: var(--primary); }
        .ek-category-art {
          position: relative;
          z-index: 2;
          width: 100%;
          min-height: 12.25rem;
          border-radius: 12px;
          overflow: hidden;
          background: var(--soft);
          transition: box-shadow .32s ease;
        }
        .ek-category-tile:hover .ek-category-art,
        .ek-category-tile:focus-visible .ek-category-art {
          box-shadow: 0 8px 20px rgba(18, 22, 33, 0.16);
        }
        .ek-category-art img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          display: block;
          transition: transform .42s cubic-bezier(.22, 1, .36, 1);
        }
        .ek-category-tile:hover .ek-category-art img,
        .ek-category-tile:focus-visible .ek-category-art img {
          transform: scale(1.06);
        }
        /* Light shine sweeping once across the image */
        .ek-cat-shine {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: linear-gradient(
            115deg,
            transparent 20%,
            rgba(255, 255, 255, 0.5) 50%,
            transparent 80%
          );
          transform: translateX(-120%);
        }
        @keyframes ekCatShineSweep {
          from { transform: translateX(-120%); }
          to { transform: translateX(120%); }
        }
        .ek-category-tile:hover .ek-cat-shine,
        .ek-category-tile:focus-visible .ek-cat-shine {
          animation: ekCatShineSweep .72s cubic-bezier(.22, 1, .36, 1) forwards;
        }
        .ek-category-copy {
          position: relative;
          z-index: 3;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: .6rem;
          padding: .65rem .6rem .65rem 1.05rem;
          min-width: 0;
        }
        .ek-category-copy strong {
          font-size: 1.3rem;
          font-weight: 700;
          line-height: 1.2;
          color: var(--text);
          overflow-wrap: break-word;
        }
        .ek-category-count {
          display: inline-flex;
          align-items: center;
          gap: .45rem;
          font-size: .9rem;
          color: var(--muted);
        }
        .ek-cat-count-icon { flex-shrink: 0; opacity: .82; display: block; }
        @keyframes ekIconBounce {
          0%, 100% { transform: translateY(0); }
          35% { transform: translateY(-4px); }
          65% { transform: translateY(1px); }
        }
        .ek-category-tile:hover .ek-cat-count-icon,
        .ek-category-tile:focus-visible .ek-cat-count-icon {
          animation: ekIconBounce .45s ease;
        }
        .ek-category-cta {
          display: inline-flex;
          align-items: center;
          gap: .35rem;
          margin-top: .35rem;
          font-size: .92rem;
          font-weight: 600;
          color: var(--primary-dark, var(--primary));
        }
        .ek-category-cta-arrow {
          display: inline-block;
          transition: transform .24s cubic-bezier(.22, 1, .36, 1);
        }
        .ek-category-tile:hover .ek-category-cta-arrow,
        .ek-category-tile:focus-visible .ek-category-cta-arrow {
          transform: translateX(6px);
        }
        .ek-cat-empty { grid-column: 1 / -1; margin: 0; padding: 1.5rem; text-align: center; color: var(--muted); background: var(--surface); border: 1px dashed var(--border); border-radius: 12px; }
        @media (hover: none) {
          .ek-cat-glare { display: none !important; }
          .ek-category-tile:hover .ek-category-art,
          .ek-category-tile:hover .ek-category-copy strong,
          .ek-category-tile:hover .ek-category-count,
          .ek-category-tile:hover .ek-category-cta { transform: none !important; }
        }
        @media (max-width: 64rem) { .ek-category-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 40rem) {
          .ek-cat-search-form { flex: 1 1 100%; }
          .ek-category-grid { grid-template-columns: minmax(0, 1fr); }
          .ek-category-tile { grid-template-columns: 50% minmax(0, 1fr); min-height: 10.5rem; padding: .55rem; }
          .ek-category-art { min-height: 9rem; }
          .ek-category-copy strong { font-size: 1.12rem; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-category-tile, .ek-cat-spotlight, .ek-category-art img, .ek-category-copy strong, .ek-category-cta-arrow { transition: none !important; }
          .ek-category-tile:hover .ek-cat-shine,
          .ek-category-tile:focus-visible .ek-cat-shine,
          .ek-category-tile:hover .ek-cat-count-icon,
          .ek-category-tile:focus-visible .ek-cat-count-icon { animation: none !important; }
          .ek-category-tile:hover, .ek-category-tile:focus-visible { transform: none !important; }
        }
        .ek-services .ek-search-panel { border-radius: 8px; box-shadow: 0 3px 16px #00000005; background: white; }
        .ek-services .field input, .ek-services .field select { border: 1px solid #ddd; border-radius: 5px; background: #fff; padding: .6rem .7rem; color: #444; }
        .ek-services article.card { border-radius: 8px; border: 1px solid var(--border); box-shadow: none; overflow: hidden; background: white; }
        .ek-services .ek-service-title { font-weight: 600; }
        .ek-services .badge { border-radius: 4px; }
        .ek-services button.badge { background: var(--soft); border: 1px solid var(--field-border); color: var(--primary-dark); padding: .35rem .6rem; }
        @media (max-width: 40rem) { .ek-category-grid { grid-template-columns: minmax(0, 1fr); } }

        /* ---- Compact typography for this page ---- */
        .ek-services h1 {
          font-size: clamp(1.3rem, 2.4vw, 1.65rem);
        }
        .ek-services h3 {
          font-size: 0.95rem;
        }
        .ek-services .ek-small {
          font-size: 0.8rem;
        }
        .ek-services .ek-caption {
          font-size: 0.7rem;
        }
        .ek-services p {
          font-size: 0.86rem;
        }
        .ek-services label,
        .ek-services .field span {
          font-size: 0.78rem;
        }
        .ek-services input,
        .ek-services select {
          font-size: 0.84rem;
          min-height: 2.25rem;
        }
        .ek-services .btn {
          font-size: 0.82rem;
        }
        .ek-services .btn-sm {
          font-size: 0.78rem;
          min-height: 2rem;
          padding-inline: 0.75rem;
        }
        .ek-services .badge {
          font-size: 0.68rem;
        }

        .ek-search-layout { display: grid; grid-template-columns: minmax(0, 1fr); }
        .ek-search-panel { padding: 1rem; margin-bottom: 1rem; border: 1px solid var(--border); }
        .ek-search-toolbar { display: flex; gap: .65rem; align-items: end; flex-wrap: wrap; }
        .ek-search-query { flex: 1 1 20rem; }
        .ek-search-query input { width: 100%; }
        .ek-horizontal-filters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(12rem, 1.25fr) minmax(8rem, .85fr); gap: .8rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border); align-items: end; }
        .ek-horizontal-filters .field { min-width: 0; margin: 0; display: grid; gap: .4rem; }
        .ek-horizontal-filters input, .ek-horizontal-filters select { width: 100%; min-width: 0; }
        .ek-horizontal-filters .ek-event-types { grid-column: 1 / -1; }
        .ek-services input:focus-visible, .ek-services select:focus-visible, .ek-services button:focus-visible, .ek-services a:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }
        .ek-services .card-interactive { transition: transform .18s ease, box-shadow .18s ease; }
        .ek-services .card-interactive:hover { transform: translateY(-3px); box-shadow: 0 10px 24px #0000000d; }
        .ek-services .badge[aria-label] { transition: background .18s ease; }
        .ek-services .ek-view-toggle { display: inline-flex; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
        @media (max-width: 70rem) { .ek-horizontal-filters { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (max-width: 44rem) { .ek-horizontal-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ek-search-toolbar > .field { flex: 1 1 100%; } }
        @media (max-width: 28rem) { .ek-horizontal-filters { grid-template-columns: minmax(0, 1fr); } }
        @media (prefers-reduced-motion: reduce) { .ek-services .card-interactive { transition: none; } .ek-services .card-interactive:hover { transform: none; } }

        .directory-results { display:grid; gap:1.35rem; }
        .directory-results.directory-grid { grid-template-columns:repeat(auto-fill,minmax(min(100%,20.5rem),1fr)); }
        .ek-services article.directory-card {
          display:grid;
          grid-template-rows:auto 1fr;
          min-width:0;
          padding:0;
          border-radius:10px;
          overflow:hidden;
          background:var(--surface);
          border:1px solid var(--border);
          box-shadow:0 3px 12px rgba(16,44,72,0.05);
          transition:transform 220ms cubic-bezier(.22,1,.36,1), box-shadow 220ms ease, border-color 220ms ease;
        }
        .ek-services article.directory-card:hover {
          transform:translateY(-5px);
          box-shadow:0 18px 38px rgba(16,44,72,0.12);
          border-color:color-mix(in srgb, var(--primary) 42%, var(--border));
        }
        .directory-photo {
          position:relative;
          width:100%;
          height:230px;
          background:var(--soft);
          overflow:hidden;
        }
        .directory-photo img {
          display:block;
          width:100%;
          height:100%;
          object-fit:cover;
          transition:transform 460ms cubic-bezier(.22,1,.36,1);
        }
        .ek-services article.directory-card:hover .directory-photo img {
          transform:scale(1.06);
        }
        .directory-photo::after {
          content:"";
          position:absolute;
          inset:0;
          background:linear-gradient(180deg, rgba(0,0,0,0.16) 0%, transparent 45%, rgba(0,0,0,0.48) 100%);
          pointer-events:none;
        }
        .directory-photo > .badge,
        .directory-photo > .ek-heart-btn {
          z-index:2;
          backdrop-filter:blur(8px);
          -webkit-backdrop-filter:blur(8px);
        }
        .directory-body { display:flex; flex-direction:column; align-items:flex-start; gap:.45rem; padding:1.05rem 1.15rem 1.2rem; overflow-wrap:anywhere; min-width:0; }
        .directory-body .ek-service-title {
          margin:0;
          font-size:1.02rem;
          font-weight:700;
          line-height:1.3;
          display:-webkit-box;
          -webkit-line-clamp:2;
          -webkit-box-orient:vertical;
          overflow:hidden;
        }
        .directory-body .service-details-link { color:var(--text); text-decoration:none; }
        .directory-body .service-details-link:hover { color:var(--primary); }
        .directory-body .ek-small { font-size:.83rem; }
        .directory-footer { width:100%; margin-top:auto; display:grid; gap:.65rem; border-top:1px solid var(--border); padding-top:.7rem; }
        .directory-actions { display:grid; grid-template-columns:1fr 1fr; gap:.5rem; align-items:center; width:100%; }
        .directory-actions .btn { min-height:2.25rem; width:100%; font-size:.82rem; padding:0.4rem 0.65rem; border-radius:8px; justify-content:center; }
        .directory-body .ek-service-price { color:var(--primary-dark); font-size:1.18rem; font-weight:700; }
        .directory-body .ek-caption { font-size:.8rem; }
        @media(min-width:48rem) {
          .directory-list article.directory-card { grid-template-columns: minmax(16rem, 20rem) minmax(0,1fr); grid-template-rows:auto; min-height: 220px; }
          .directory-list .directory-photo { height:220px; max-height:220px; min-height:220px; aspect-ratio:auto; }
          .directory-list .directory-footer { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; }
        }
        .ek-search-layout article.card-interactive { position: relative; isolation: isolate; cursor: pointer; }
        .ek-search-layout .service-details-link { position: static; transform: none; }
        .service-details-link::after { content: ""; position: absolute; inset: 0; z-index: 1; }
        .ek-search-layout article.card-interactive :is(button,a:not(.service-details-link)) { position: relative; z-index: 2; }
        .ek-search-layout article:has(.service-details-link:focus-visible) { outline: 3px solid var(--primary); }
        .ek-services .ek-compact-search {
          padding: 0;
          margin: 0;
          position: relative;
          z-index: 3;
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
        }
        .ek-services .ek-compact-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .7rem; align-items: end; }
        .ek-services.ek-venues .ek-compact-row { grid-template-columns: repeat(5, minmax(0, 1fr)); }
        .ek-services .ek-compact-row .ek-horizontal-filters { display: contents; }
        .ek-services .ek-compact-row .field { display: grid; gap: .2rem; margin: 0; min-width: 0; }
        .ek-services .ek-compact-row .field > span { font-size: .72rem; line-height: 1.15; font-weight: 550; white-space: nowrap; }
        .ek-services .ek-compact-row input, .ek-services .ek-compact-row select, .ek-budget-dropdown summary { box-sizing: border-box; width: 100%; min-width: 0; height: 2.25rem; min-height: 2.25rem; padding: .3rem .55rem; font-size: .78rem; border: 1px solid #ddd; border-radius: 6px; background: white; color: #444; }
        .ek-services .ek-clear-filters { height: 2.25rem; min-height: 2.25rem; padding: 0 .4rem; white-space: nowrap; font-size: .75rem; }
        .ek-budget-dropdown { position: relative; min-width: 0; }
        .ek-budget-dropdown summary { cursor: pointer; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.35rem; }
        .ek-budget-dropdown summary:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
        .ek-budget-popover { position: absolute; top: calc(100% + .4rem); left: 0; width: min(17rem,75vw); padding: .8rem; display: grid; gap: .7rem; background: white; border: 1px solid var(--border); border-radius: 7px; box-shadow: 0 8px 24px #00000018; z-index: 5; }
        .ek-services.ek-venues .ek-compact-query { grid-column: span 2; }
        .ek-services:not(.ek-venues) .ek-compact-query { grid-column: span 2; }
        @media (min-width: 48.01rem) {
          .ek-services.ek-venues .ek-compact-row > .ek-location-field { grid-column: span 2; }
          .ek-services.ek-venues .ek-compact-row > .ek-clear-filters { grid-column: 5; width: 100%; justify-self: stretch; }
          .ek-services:not(.ek-venues) .ek-compact-row > .ek-clear-filters { width: 100%; justify-self: stretch; }
        }
        .ek-services .ek-compact-row .location-fields { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .55rem; }
        .ek-services .ek-compact-row .location-fields .field { gap: .2rem; }
        .ek-services .ek-compact-row .location-fields input,
        .ek-services .ek-compact-row .location-fields select { height: 2.25rem; min-height: 2.25rem; padding: .3rem .55rem; font-size: .78rem; }
        .ek-services .ek-compact-row .location-fields .ek-sselect-trigger { height: 2.25rem; min-height: 2.25rem; padding: .3rem .55rem; font-size: .78rem; }
        @media (max-width: 48rem) {
          .ek-services .ek-compact-row,
          .ek-services.ek-venues .ek-compact-row {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: .65rem;
          }
          .ek-services .ek-compact-row > *,
          .ek-services .ek-compact-row .ek-horizontal-filters > * {
            grid-column: auto;
            grid-row: auto;
            min-width: 0 !important;
            width: 100%;
          }
          .ek-services .ek-compact-row .field > span { white-space: normal; overflow-wrap: anywhere; }
          .ek-services .ek-compact-row input,
          .ek-services .ek-compact-row summary { min-width: 0; max-width: 100%; width: 100%; }
          .ek-services .ek-compact-row .location-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
          .ek-services .ek-compact-row .location-fields .field > span { white-space: normal; }
          .ek-services .ek-compact-row > .ek-compact-query,
          .ek-services.ek-venues .ek-compact-query,
          .ek-services .ek-compact-row > .ek-location-field { grid-column: 1 / -1 !important; }
          .ek-services .ek-compact-row > .ek-clear-filters,
          .ek-services.ek-venues .ek-compact-row > .ek-clear-filters {
            grid-column: 1 / -1 !important;
            grid-row: auto !important;
            width: auto !important;
            justify-self: start !important;
          }
          .ek-services .ek-filter-options {
            position: absolute;
            top: calc(100% + .35rem);
            left: 0;
            right: auto;
            width: min(18rem, calc(100vw - 2.5rem));
            max-height: 15rem;
            width: min(17rem, calc(100vw - 2rem));
            min-width: 0;
            max-width: calc(100vw - 2rem);
            max-height: min(45vh, 20rem);
            padding: .45rem;
            border-radius: 12px;
            box-shadow: 0 12px 30px rgba(25, 20, 35, .18);
            z-index: 1000;
            overscroll-behavior: contain;
          }
          .ek-services .ek-horizontal-filters > .ek-dropdown-field:nth-child(2) .ek-filter-options,
          .ek-services .ek-compact-row > .ek-dropdown-field:nth-child(4) .ek-filter-options {
            left: auto;
            right: 0;
          }
          .ek-services.ek-venues .ek-horizontal-filters > .ek-dropdown-field:nth-child(2) .ek-filter-options {
            width: min(17rem, calc(100vw - 2rem));
            max-width: calc(100vw - 2rem);
          }
          .ek-services .ek-filter-option { min-height: 2.75rem; padding: .65rem .75rem; }
        }
        @media (max-width: 32rem) {
          .ek-services .ek-compact-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
          .ek-services .ek-compact-row > .ek-compact-query { grid-column: 1 / -1; }
          .ek-budget-popover { left: auto; right: 0; }
        }

        .ek-services.ek-page { padding-top: .2rem; }
        .ek-services .ek-breadcrumbs { margin-bottom: .25rem; font-size: .78rem; }
        .ek-services .ek-page-header { padding: .15rem 0; margin-bottom: .6rem !important; align-items: center; gap: .5rem; }
        .ek-services .ek-directory-eyebrow { margin-bottom: .2rem; font-size: .6rem; }
        .ek-services .ek-page-header h1 { font-size: clamp(1.2rem, 2vw, 1.5rem); line-height: 1.25; }
        .ek-services .ek-page-header p { font-size: .78rem; }
        .ek-services .ek-compact-search { overflow: visible; }
        .ek-filter-dropdown { position: relative; min-width: 0; }
        .ek-services .ek-dropdown-field:has(.ek-filter-dropdown[open]) { position: relative; z-index: 60; }
        .ek-services .ek-compact-row summary { display: flex; align-items: center; justify-content: space-between; gap: .35rem; box-sizing: border-box; width: 100%; height: 2.6rem; min-height: 2.6rem; padding: .35rem .5rem; border: 1px solid #ddd; border-radius: 5px; font-size: .75rem; background: white; cursor: pointer; list-style: none; }
        .ek-services .ek-compact-row summary { color: var(--text); border-color: color-mix(in srgb, var(--primary) 16%, var(--border)); border-radius: 10px; }
        .ek-services .ek-compact-row summary::-webkit-details-marker { display: none; }
        .ek-services .ek-compact-row summary::after { content: ""; width: .35rem; height: .35rem; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(45deg); flex-shrink: 0; margin: -.15rem .15rem 0 0; }
        .ek-services .ek-compact-row summary > span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
        .ek-filter-options { position: absolute; top: calc(100% + .3rem); left: 0; z-index: 10; box-sizing: border-box; min-width: 100%; width: max-content; max-width: min(20rem, calc(100vw - 2.5rem)); max-height: 16rem; overflow: auto; margin: 0; padding: .3rem; border: 1px solid var(--border); border-radius: 6px; background: white; box-shadow: 0 8px 24px #00000018; }
        .ek-services .ek-filter-option { display: flex; align-items: center; gap: .5rem; padding: .55rem .6rem; border-radius: 4px; cursor: pointer; font-size: .78rem; white-space: normal; }
        .ek-services .ek-filter-option:hover, .ek-services .ek-filter-option:focus-within, .ek-services .ek-filter-option.is-selected { background: var(--soft); color: var(--primary-dark); }
        .ek-services .ek-filter-option input { width: .85rem; height: .85rem; min-height: 0; margin: 0; accent-color: var(--primary); flex-shrink: 0; }
        .ek-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
        .ek-services .ek-compact-row > .ek-dropdown-field:nth-last-child(2) .ek-filter-options,
        .ek-services .ek-compact-row > .ek-dropdown-field:nth-last-child(3) .ek-filter-options { left: auto; right: 0; }
        @media (max-width: 32rem) { .ek-horizontal-filters > .ek-dropdown-field:nth-child(2n) .ek-filter-options { left: auto; right: 0; } }
        .ek-selected-category-heading { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; margin: .75rem 0; }
        .ek-selected-category-heading h2 { margin: 0; font-size: 1.05rem; }

        @media (min-width: 64rem) {
          .ek-services .ek-compact-search,
          .ek-services .ek-ready-packages-banner {
            max-width: 58%;
          }
        }
        .ek-services .ek-service-hero {
          position: relative;
          z-index: 5;
          display: grid;
          align-content: start;
          gap: .8rem;
          margin-bottom: 1rem;
          margin-right: calc(-1 * clamp(12px, 2vw, 32px));
          min-height: 11rem;
          padding: clamp(.9rem, 1.8vw, 1.35rem);
          border: 0;
          border-radius: 1.25rem 0 0 1.25rem;
          background: transparent;
          box-shadow: none;
        }
        .ek-services .ek-service-hero > .ek-page-header {
          position: relative;
          z-index: 1;
          width: 100%;
        }
        .ek-services .ek-service-hero > .ek-compact-search {
          position: relative;
          z-index: 1;
          width: min(100%, 58%);
        }
        .ek-services.ek-venues .ek-service-hero > .ek-compact-search {
          width: min(100%, 72%);
          margin-left: 0;
          padding-left: 0;
        }
        .ek-services .ek-service-hero .ek-page-header {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: .75rem 1rem;
          padding: 0;
        }
        .ek-services .ek-service-hero-copy { min-width: 0; }
        .ek-service-hero-title-row { display: flex; flex-direction: column; align-items: flex-start; gap: .45rem; }
        .ek-services .ek-service-hero-copy .badge { margin-bottom: .35rem; }
        .ek-services .ek-service-hero-copy h1 { font-size: clamp(1.35rem, 2.4vw, 2rem); letter-spacing: -.025em; }
        .ek-services .ek-service-hero-copy p { max-width: none; line-height: 1.45; }
        @media (max-width: 48rem) {
          .ek-services .ek-service-hero-copy h1 { font-size: 1.28rem !important; }
          .ek-services .ek-service-hero-copy p { display: none; }
          .ek-service-back-btn { min-height: 32px !important; padding: .25rem .65rem !important; font-size: .78rem !important; }
        }
        .ek-services .ek-service-hero-actions { display: flex; justify-content: flex-end; gap: .45rem; flex-wrap: wrap; align-items: center; }
        .ek-services .ek-service-hero .ek-directory-eyebrow { color: var(--primary); }
        .ek-services .ek-service-hero .ek-compact-search {
          margin: 0;
          padding: clamp(.8rem, 1.5vw, 1.2rem);
          border: 1px solid color-mix(in srgb, var(--primary) 15%, white);
          border-radius: 1.1rem;
          background: color-mix(in srgb, white 96%, var(--soft));
          color: var(--text);
          box-shadow: 0 12px 34px rgba(19, 16, 24, .12);
          backdrop-filter: blur(12px);
          transition: box-shadow 200ms ease, transform 200ms ease;
        }
        .ek-services .ek-service-hero .ek-compact-search:focus-within {
          transform: translateY(-2px);
          box-shadow: 0 18px 42px rgba(19, 16, 24, .22), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent);
        }
        .ek-services .ek-service-hero .ek-ready-packages-banner {
          position: relative;
          z-index: 1;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: .65rem 1rem;
          width: min(100%, 58%);
          padding: .8rem 1rem;
          border: 0;
          border-radius: .9rem;
          background: linear-gradient(110deg, var(--soft-gold), color-mix(in srgb, white 92%, var(--soft)) 72%);
          box-shadow: 0 8px 22px color-mix(in srgb, var(--primary-dark) 7%, transparent);
          transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
        }
        .ek-services .ek-service-hero .ek-ready-packages-banner:hover {
          transform: translateY(-2px);
          border-color: color-mix(in srgb, var(--primary) 42%, var(--border));
          box-shadow: 0 12px 28px color-mix(in srgb, var(--primary) 12%, transparent);
        }
        .ek-services .ek-ready-packages-copy { min-width: 0; }
        .ek-services .ek-ready-packages-copy strong { color: var(--primary-dark); font-size: .96rem; }
        .ek-services .ek-ready-packages-copy p { margin: .15rem 0 0; color: var(--muted); font-size: .8rem; line-height: 1.45; }
        .ek-services .ek-ready-packages-banner .btn { white-space: nowrap; }
        .ek-services .ek-compact-row { gap: .7rem; }
        .ek-services .ek-compact-row .field > span { color: var(--text); font-size: .76rem; font-weight: 700; }
        .ek-services .ek-compact-row input,
        .ek-services .ek-compact-row summary {
          height: 2.85rem;
          min-height: 2.85rem;
          padding-inline: .8rem;
          border: 1px solid color-mix(in srgb, var(--primary) 17%, var(--border));
          border-radius: 10px;
          background: white;
          color: var(--text);
          font-size: .86rem;
          box-shadow: 0 2px 5px rgba(25, 20, 35, .035);
          transition: border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
        }
        .ek-services .ek-compact-row input::placeholder { color: color-mix(in srgb, var(--muted) 88%, white); }
        .ek-services .ek-compact-row input:focus,
        .ek-services .ek-compact-row summary:focus-visible {
          border-color: var(--primary);
          outline: none;
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 14%, transparent);
        }
        .ek-services .ek-compact-row .ek-clear-filters {
          align-self: end;
          height: 2.85rem;
          min-height: 2.85rem;
          padding-inline: 1rem;
          border: 1px solid color-mix(in srgb, var(--primary) 24%, var(--border));
          border-radius: 10px;
          background: var(--soft);
          color: var(--primary-dark);
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .ek-services .ek-compact-row .ek-clear-filters:hover { background: var(--soft-gold); border-color: var(--primary); }
        @media (max-width: 64rem) {
          .ek-services .ek-service-hero > .ek-compact-search,
          .ek-services.ek-venues .ek-service-hero > .ek-compact-search,
          .ek-services .ek-service-hero .ek-ready-packages-banner { width: 100%; }
          .ek-services .ek-service-hero .ek-page-header { grid-template-columns: minmax(0, 1fr); }
          .ek-services .ek-service-hero-actions { justify-content: flex-start; }
          .ek-services .ek-service-hero .ek-ready-packages-banner { grid-template-columns: minmax(0, 1fr); }
          .ek-services .ek-service-hero .ek-ready-packages-banner .btn { justify-self: start; }
        }
        @media (max-width: 48rem) {
          .ek-services.container { padding-inline: 0.65rem; }
          .ek-services .ek-service-hero { min-height: 0; margin-right: 0; padding: .35rem 0; border-radius: 0.85rem; }
          .ek-services .ek-service-hero .ek-page-header { grid-template-columns: minmax(0, 1fr); align-items: start; }
          .ek-services .ek-service-hero-actions { justify-content: flex-start; }
          .ek-services .ek-service-hero > .ek-page-header { width: 100%; }
          .ek-services .ek-service-hero > .ek-page-header,
          .ek-services .ek-service-hero > .ek-compact-search { width: 100%; }
          .ek-services.ek-venues .ek-service-hero > .ek-compact-search { width: 100%; margin-left: 0; }
          .ek-services .ek-service-hero .ek-ready-packages-banner { width: 100%; }
          .ek-services .ek-service-hero .ek-ready-packages-banner .btn { width: 100%; justify-content: center; }
          .ek-services .ek-service-hero .ek-compact-search { padding: .6rem; }
          .ek-services .ek-compact-search > .ek-search-toolbar { padding: 0; }
          .ek-services .ek-cat-search-input { width: 100% !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-services .ek-service-hero .ek-compact-search,
          .ek-services .ek-compact-row input,
          .ek-services .ek-compact-row summary,
          .ek-services .ek-service-hero { transition: none; }
        }

        .ek-venues article.card { padding: .75rem !important; }
      `}</style>

      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: isVenueView ? "Venues" : "Find Suppliers" }]} />

      <div className={`ek-service-hero${showResults ? " has-results" : ""}`}>
        <div className="ek-page-header" style={{ margin: 0 }}>
          <div className="ek-service-hero-copy">
            <div className="ek-service-hero-title-row">
              {showResults && !venueOnly && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm ek-service-back-btn"
                  onClick={clearAll}
                >
                  ← Back to categories
                </button>
              )}
              <h1 style={{ margin: 0 }}>{isVenueView ? "Venues" + (area ? " in " + area : "") : "Find suppliers"}</h1>
            </div>
            <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.88rem" }}>
              Browse verified venues, caterers, photographers, decorators, and ready-made packages.
            </p>
          </div>
        </div>

        {!showResults && !venueOnly && categories.length > 0 && (
          <div className="ek-ready-packages-banner">
            <div className="ek-ready-packages-copy">
              <strong>Ready-Made Packages</strong>
              <p>Browse bundled multi-service packages created by verified suppliers.</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => updateFilters({ package: "1" })}
            >
              Explore packages <span aria-hidden="true">→</span>
            </button>
          </div>
        )}

        {showResults && (
          <section
            className="ek-search-panel ek-compact-search"
            aria-label="Search and filter suppliers"
          >
            <div className="ek-compact-row">
              <label className="field ek-compact-query"><span>Search suppliers</span>
                <input type="search" value={searchText} placeholder="Search suppliers…"
                  maxLength={100} onChange={(e) => updateFilters({ search: e.target.value }, true)} />
              </label>
              {renderFilterControls()}
              <SupplierDropdown label="Sort by" value={sort}
                options={[{ value: "newest", label: "Newest First" }, { value: "price_low", label: "Price: Low to High" }, { value: "price_high", label: "Price: High to Low" }]}
                onChange={(value) => updateFilters({ sort: value === "newest" ? "" : value })} />
              <SupplierDropdown label="Type" value={searchParams.get("package") ?? ""}
                options={[{ value: "", label: "All listings" }, { value: "1", label: "Packages only" }, { value: "0", label: "Single services" }]}
                onChange={(value) => updateFilters({ package: value })} />
              <SupplierDropdown label="View" value={viewMode}
                options={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }]}
                onChange={(value) => setViewMode(value as typeof viewMode)} />
              <label className="field ek-location-field" style={{ position: "relative" }}>
                <span>Location</span>
                <input
                  type="search"
                  autoComplete="off"
                  placeholder={
                    selectedCities.length > 0
                      ? `${selectedCities.length} ${selectedCities.length === 1 ? "city" : "cities"} selected — add more…`
                      : "Search city or village…"
                  }
                  value={locQuery}
                  onFocus={() => setLocationOpen(true)}
                  onBlur={() => window.setTimeout(() => setLocationOpen(false), 150)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocQuery(val);
                    setLocationOpen(true);
                  }}
                />
                {locationOpen && (
                  <div
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label="Location options"
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      marginTop: "0.35rem",
                      maxHeight: "15rem",
                      overflowY: "auto",
                      border: "1px solid var(--border)",
                      borderRadius: "10px",
                      background: "var(--surface)",
                      boxShadow: "0 12px 28px rgba(0,0,0,0.12)",
                      padding: "0.25rem",
                      display: "grid",
                      gap: "0.15rem",
                      zIndex: 30,
                    }}
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedCities.length === 0 && !selectedCityId}
                      className="btn btn-ghost btn-sm"
                      style={{
                        justifyContent: "flex-start",
                        textAlign: "left",
                        gap: "0.55rem",
                        background: selectedCities.length === 0 && !selectedCityId ? "var(--soft)" : "transparent",
                        fontWeight: selectedCities.length === 0 && !selectedCityId ? 700 : 500,
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSelectedCities([]);
                        setSelectedPlace(undefined);
                        setLocQuery("");
                        updateFilters({ state_id: "", city_id: "" });
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: "15px",
                          height: "15px",
                          borderRadius: "999px",
                          border: selectedCities.length === 0 && !selectedCityId ? "5px solid var(--primary)" : "1.5px solid var(--border)",
                          background: "#fff",
                          flexShrink: 0,
                        }}
                      />
                      <span>All cities</span>
                    </button>
                    {locQuery.trim().length < 2 ? (
                      <span className="ek-small text-muted" style={{ padding: "0.4rem 0.65rem" }}>
                        Type at least 2 letters to search cities…
                      </span>
                    ) : locLoading ? (
                      <span className="ek-small text-muted" style={{ padding: "0.4rem 0.65rem" }}>Searching…</span>
                    ) : locResults.length === 0 ? (
                      <span className="ek-small text-muted" style={{ padding: "0.4rem 0.65rem" }}>No matching cities found</span>
                    ) : (
                      locResults.map((city) => {
                        const isSelected = selectedCities.some((c) => c.id === city.id);
                        return (
                          <button
                            key={city.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className="btn btn-ghost btn-sm"
                            style={{
                              justifyContent: "space-between",
                              textAlign: "left",
                              gap: "0.5rem",
                              background: isSelected ? "var(--soft)" : "transparent",
                              fontWeight: isSelected ? 700 : 500,
                            }}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              const next = isSelected
                                ? selectedCities.filter((c) => c.id !== city.id)
                                : [...selectedCities, city];
                              setSelectedCities(next);
                              if (next.length === 1) {
                                setSelectedPlace({ id: next[0].id, name: next[0].name });
                                updateFilters({ state_id: String(next[0].state_id), city_id: String(next[0].id) });
                              } else {
                                setSelectedPlace(undefined);
                                updateFilters({ state_id: "", city_id: "" });
                              }
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.55rem", minWidth: 0 }}>
                              <span
                                aria-hidden="true"
                                style={{
                                  width: "15px",
                                  height: "15px",
                                  borderRadius: "999px",
                                  border: isSelected ? "5px solid var(--primary)" : "1.5px solid var(--border)",
                                  background: "#fff",
                                  flexShrink: 0,
                                }}
                              />
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{city.name}</span>
                            </span>
                            <small className="text-muted" style={{ flexShrink: 0 }}>{city.state}</small>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </label>
              <button
                type="button"
                className="btn btn-secondary btn-sm ek-clear-filters"
                onClick={clearAll}
              >
                Clear all
              </button>
            </div>
          </section>
        )}
      </div>

      {(eventNameFromUrl || selectedEventTypeId) && (() => {
        const evName = eventNameFromUrl || eventTypes.find((ev) => String(ev.id) === selectedEventTypeId)?.name || "your event";
        const lower = evName.toLowerCase();
        const recommendedNames =
          /sangeet|cocktail|dj night/.test(lower)
            ? ["Venue", "DJ", "Sound", "Lighting", "Decoration", "Catering", "Photography", "Videography", "Choreograph", "Anchor"]
            : /haldi|mehndi/.test(lower)
              ? ["Venue", "Decoration", "Mehndi", "Catering", "Photography", "Videography", "Band", "DJ"]
              : /engagement|ring/.test(lower)
                ? ["Venue", "Catering", "Decoration", "Photography", "Videography", "Makeup", "DJ", "Sound", "Lighting"]
                : /marriage|wedding|reception|vivah/.test(lower)
                  ? ["Venue", "Catering", "Decoration", "Photography", "Videography", "Makeup", "Mehndi", "Band", "DJ", "Lighting", "Sound"]
                  : /baby|naming|cradle|mundan/.test(lower)
                    ? ["Venue", "Catering", "Decoration", "Photography", "Videography", "Pandit", "Makeup"]
                    : /birthday|anniversary/.test(lower)
                      ? ["Venue", "Catering", "Decoration", "Photography", "Videography", "DJ", "Lighting", "Sound"]
                      : /housewarming|griha|puja|pooja/.test(lower)
                        ? ["Catering", "Decoration", "Photography", "Pandit", "Tent", "Flower"]
                        : /corporate|conference|seminar|launch|meeting/.test(lower)
                          ? ["Venue", "Catering", "Photography", "Videography", "Sound", "Lighting", "Stage", "Anchor"]
                          : /festival|cultural|exhibition|fair/.test(lower)
                            ? ["Venue", "Tent", "Stage", "Sound", "Lighting", "Decoration", "Catering", "Photography"]
                            : ["Venue", "Catering", "Decoration", "Photography", "Videography", "Sound", "Lighting", "DJ"];

        const matchedCats = recommendedNames
          .map((rec) => categories.find((c) => c.name.toLowerCase().includes(rec.toLowerCase())))
          .filter((c, idx, arr): c is CategoryItem => Boolean(c) && arr.findIndex((x) => x?.id === c?.id) === idx);

        return (
          <section
            className="card"
            style={{
              marginBottom: "1rem",
              padding: "1rem 1.2rem",
              borderRadius: "14px",
              background: "linear-gradient(90deg, rgba(169, 29, 82, 0.06), rgba(169, 29, 82, 0.01))",
              borderColor: "rgba(169, 29, 82, 0.22)",
              display: "grid",
              gap: "0.7rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <strong style={{ fontSize: "1.02rem", color: "var(--primary-dark)" }}>
                  {packageFilter === "1"
                    ? `Ready-made packages for ${evName}`
                    : `Required & recommended services for ${evName}`}
                </strong>
                <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.86rem" }}>
                  {packageFilter === "1"
                    ? "Browse all ready-made multi-service packages or filter by a required category below."
                    : "Tap any required category below to browse verified suppliers and add them to your cart."}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => updateFilters({ event_type_id: "", event_name: "", category: "" })}
              >
                Show all services
              </button>
            </div>
            {matchedCats.length > 0 && (
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={activeCategoryId === "" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  onClick={() => updateFilters({ category: "" })}
                >
                  All for {evName}
                </button>
                {matchedCats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={activeCategoryId === String(cat.id) ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                    onClick={() => updateFilters({ category: String(cat.id) })}
                  >
                    {cat.name}
                    {typeof cat.listing_count === "number" ? ` (${cat.listing_count})` : ""}
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {browseCity && !selectedCityId && (
        <p role="status" className="card">Enter a pincode or choose a state, district and taluka to find local suppliers.</p>
      )}


      {!showResults && !venueOnly && categories.length > 0 && (() => {
        const q = categorySearch.trim().toLowerCase();
        const filteredCategories = categories.filter((c) => !q || c.name.toLowerCase().includes(q));
        return (
          <section className="ek-category-section" aria-labelledby="ek-category-heading">
            <div className="ek-section-heading">
              <div>
                <h2 id="ek-category-heading">Explore Categories</h2>
                <p>Discover and book trusted event service providers for your special occasions across India.</p>
              </div>
              <form
                className="ek-cat-search-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = categorySearch.trim();
                  if (q) {
                    const next = new URLSearchParams();
                    next.set("search", q);
                    next.set("view", "all");
                    setSearchParams(next);
                  }
                }}
                role="search"
                aria-label="Search categories and suppliers"
              >
                <div className="ek-cat-search-box">
                  <span className="ek-cat-search-icon" aria-hidden="true">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="7" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                  </span>
                  <input
                    type="search"
                    className="ek-cat-search-input"
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder="Search categories or suppliers..."
                    aria-label="Search categories or suppliers"
                  />
                </div>
                <button type="submit" className="btn btn-primary ek-cat-search-btn">Search</button>
              </form>
            </div>
            <div className="ek-category-grid" id="ek-category-grid">
              {filteredCategories.length === 0 ? (
                <p className="ek-cat-empty" style={{ margin: 0 }}>
                  No categories match &ldquo;{categorySearch.trim()}&rdquo;. Press <strong>Enter</strong> or click <strong>Search</strong> to find matching suppliers.
                </p>
              ) : (
                filteredCategories.map((category, index) => (
                  <AnimatedCategoryCard
                    key={category.id}
                    index={index}
                    name={category.name}
                    listingCount={category.listing_count ?? 0}
                    imageSrc={category.image_url || categoryCardImage(category.name)}
                    onSelect={() => selectCategory(String(category.id))}
                  />
                ))
              )}
            </div>
          </section>
        );
      })()}

      {/* Active Removable Filter Chips */}
      {(selectedCategoryId || selectedStateId || selectedCityId || selectedCities.length > 0 || selectedEventTypeId || minPrice || maxPrice) && (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.85rem", alignItems: "center" }}>
          <span className="ek-small text-muted">Active filters:</span>
          {selectedCategoryId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => selectCategory("")}>
              {categories.find((c) => String(c.id) === selectedCategoryId)?.name || `Category #${selectedCategoryId}`} ✕
            </button>
          )}
          {selectedCities.map((city) => (
            <button
              key={`city-${city.id}`}
              type="button"
              className="badge"
              style={{ cursor: "pointer" }}
              onClick={() => {
                const next = selectedCities.filter((c) => c.id !== city.id);
                setSelectedCities(next);
                if (next.length === 1) {
                  setSelectedPlace({ id: next[0].id, name: next[0].name });
                  updateFilters({ state_id: String(next[0].state_id), city_id: String(next[0].id) });
                } else {
                  setSelectedPlace(undefined);
                  updateFilters({ state_id: "", city_id: "" });
                }
              }}
            >
              {city.name} ✕
            </button>
          ))}
          {selectedEventTypeId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => updateFilters({ event_type_id: "" })}>
              {eventTypes.find((e) => String(e.id) === selectedEventTypeId)?.name || `Event #${selectedEventTypeId}`} ✕
            </button>
          )}
          {selectedCityId && selectedCities.length === 0 && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => { setLocationReset(n => n + 1); updateFilters({ city_id: "" }); }}>
              📍 {area || `City #${selectedCityId}`} ✕
            </button>
          )}
          {selectedStateId && !selectedCityId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => { setLocationReset(n => n + 1); updateFilters({ state_id: "", city_id: "" }); }}>
              {states.find((s) => String(s.id) === selectedStateId)?.name || `State #${selectedStateId}`} ✕
            </button>
          )}
          {(minPrice || maxPrice) && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => updateFilters({ min_price: "", max_price: "" })}>
              {minPrice || "0"} – {maxPrice || "∞"} ✕
            </button>
          )}
        </div>
      )}

      {showResults && !venueOnly && (
        <div className="ek-selected-category-heading">
          <button type="button" className="btn btn-secondary btn-sm"
            onClick={() => updateFilters({ browse: "", category: "", search: "", event_type_id: "", min_price: "", max_price: "", sort: "" })}>&larr; Back to categories</button>
          <h2>{activeCategory?.name ?? "Search results"}</h2>
        </div>
      )}
      {!showResults && categoriesLoading && <SkeletonCardGrid count={3} />}
      {!showResults && !categoriesLoading && categories.length === 0 && (
        <div className="card" role="status" style={{ padding: "1rem" }}>
          <p>{categoryError || "No service categories are available for these filters. Try another location."}</p>
          {categoryError && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCategoryReload((value) => value + 1)}>Retry</button>}
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearAll}>Clear filters</button>

        </div>
      )}
      {showResults && <div className="ek-search-layout">

        <div>
          <div role="status" aria-live="polite" style={{ marginBottom: "0.65rem" }} className="ek-small text-muted">
            Showing <strong>{displayedListings.length}</strong> of <strong>{totalCount}</strong> listings
          </div>

          {apiError && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <span>{apiError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((value) => value + 1)}>
                Retry
              </button>
            </div>
          )}

          {apiError ? null : loading ? (
            <SkeletonCardGrid count={6} />
          ) : displayedListings.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "2.25rem 1.25rem", display: "grid", gap: "0.7rem", justifyItems: "center" }}>
              <span style={{ fontSize: "1.75rem" }}>💐</span>
              <h3 style={{ margin: 0 }}>{isVenueView ? "No venues found" : "No suppliers found"}</h3>
              <p className="text-muted" style={{ margin: 0 }}>
                {isVenueView ? "No venues match these filters. Try another city, keyword, or budget." : "No live supplier listings match your current search or location filters."}
              </p>
              <button type="button" className="btn btn-primary" onClick={clearAll}>
                Reset Filters
              </button>

            </div>
          ) : (
            <>
              <div className={`directory-results directory-${viewMode}`}>
                {displayedListings.map((item) => {
                  const imageUrl = item.cover?.media_type !== "VIDEO" ? item.cover?.file_url : undefined;
                  const fallback = sampleImage(item.category.name);
                  const saved = shortlistIds.includes(item.id);
                  const added = packageItems.some(entry => entry.listingId === item.id);

                  return (
                    <article
                      key={item.id}
                      className="card card-interactive directory-card"
                    >
                      <div className="directory-photo">
                        <img src={imageUrl || fallback} alt="" loading="lazy"
                          onError={event => {
                            if (event.currentTarget.getAttribute("src") !== fallback) event.currentTarget.src = fallback;
                          }} />
                        <span className="badge badge-success" style={{ position: "absolute", top: "0.5rem", left: "0.5rem" }}>
                          ✓ Verified
                        </span>
                        <button
                          type="button"
                          className="ek-heart-btn"
                          aria-label={saved ? "Unsave supplier" : "Save supplier"}
                          aria-pressed={saved}
                          style={{ position: "absolute", top: "0.45rem", right: "0.45rem" }}
                          onClick={() => toggleShortlist(item.id, item.business_name)}
                        >
                          {saved ? "♥" : "♡"}
                        </button>
                        {item.rating_average != null && (
                          <span className="badge badge-gold" style={{ position: "absolute", bottom: "0.5rem", right: "0.5rem" }}>
                            ★ {Number(item.rating_average).toFixed(1)} ({item.rating_count ?? 0})
                          </span>
                        )}
                      </div>

                      <div className="directory-body">
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                            color: "var(--primary)",
                          }}
                        >
                          {item.is_package && item.package_businesses?.length
                            ? item.package_businesses.map((b) => b.category).filter(Boolean).join(" · ")
                            : item.category.name}
                        </span>
                        <h3 className="ek-service-title">
                          <Link className="service-details-link" to={`/services/${item.id}` + (isVenueView ? `?state_id=${selectedStateId}&city_id=${selectedCityId}` : "")}>{item.title}</Link>
                        </h3>
                        <div className="text-muted ek-small">
                          {item.business_name} · 📍 {isVenueView && selectedCityId && area ? area : (isVenueView && item.supplier_city ? `Based in ${item.supplier_city}` : item.supplier_city || "India")}
                        </div>

                        <div className="directory-footer">
                          <div>
                            <div className="ek-caption text-muted">{isVenueView ? "Base price" : "Price"}</div>
                            <strong className="ek-service-price">
                              {formatINR(item.price)}
                            </strong>{" "}
                            <span className="ek-caption text-muted">{formatPriceUnit(item.price_unit)}</span>
                          </div>

                          <div className="directory-actions">
                            <CompareToggle listing={item} />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                if (added) {
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                  setMiniCartOpen(true);
                                  return;
                                }
                                addItem({
                                  listingId: item.id,
                                  ...(item.is_package && item.package_businesses?.length ? { selected_package_services: item.package_businesses } : {}),
                                  rating_average: item.rating_average,
                                  rating_count: item.rating_count,
                                  categoryId: item.category.id,
                                  categoryName: item.category.name,
                                  title: item.title,
                                  supplierName: item.business_name,
                                  city: item.supplier_city || "India",
                                  price: Number(item.price) || 0,
                                  priceUnit: item.price_unit,
                                  imageUrl,
                                });
                              }}
                            >
                              {added ? "In cart ✓" : "+ Add to Cart"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {page < totalPages && (
                <div ref={loadMoreRef} style={{ textAlign: "center", padding: "1.25rem 0" }}>
                  <span className="ek-small text-muted">
                    {loadingMore ? "Loading more vendors…" : `Scroll to load more (${displayedListings.length} of ${totalCount})`}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>}

      {/* Mini-Cart Package Drawer */}
      {miniCartOpen && (
        <div className="ek-drawer-backdrop" onClick={() => setMiniCartOpen(false)}>
          <div className="ek-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, color: "var(--primary-dark)" }}>
                Your Package ({packageItems.length})
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMiniCartOpen(false)}>
                ✕
              </button>
            </div>

            {packageItems.length === 0 ? (
              <p className="text-muted">
                No services added yet. Click &ldquo;+ Add to Cart&rdquo; on any supplier card!
              </p>
            ) : (
              <>
                <div style={{ display: "grid", gap: "0.65rem" }}>
                  {packageItems.map((it) => (
                    <div key={it.id} className="card" style={{ padding: "0.65rem", display: "grid", gap: "0.3rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "0.4rem" }}>
                        <strong className="ek-small">{it.title}</strong>
                        <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: "1.5rem", padding: "0 0.35rem" }} onClick={() => removeItem(it.id)}>
                          ✕
                        </button>
                      </div>
                      <span className="ek-caption text-muted">{it.supplierName}</span>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", gap: "0.35rem", alignItems: "center" }}>
                          <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: "1.6rem", padding: "0 0.45rem" }} onClick={() => updateItemQuantity(it.id, -1)}>
                            −
                          </button>
                          <span className="ek-small">{it.quantity}</span>
                          <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: "1.6rem", padding: "0 0.45rem" }} onClick={() => updateItemQuantity(it.id, 1)}>
                            +
                          </button>
                        </div>
                        <strong className="ek-small" style={{ color: "var(--primary)" }}>{formatINR(it.price * it.quantity)}</strong>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.75rem", display: "grid", gap: "0.65rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem" }}>
                    <span>Estimated Subtotal</span>
                    <strong style={{ color: "var(--primary)", fontSize: "1rem" }}>
                      {formatINR(estimatedTotal)}
                    </strong>
                  </div>
                  <Link
                    className="btn btn-primary"
                    to="/package-builder"
                    onClick={() => setMiniCartOpen(false)}
                  >
                    Open Full Package Builder →
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ServicesPage;
