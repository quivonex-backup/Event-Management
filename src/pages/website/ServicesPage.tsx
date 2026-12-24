import { sampleImage } from "../../lib/serviceImage";
import { CompareToggle } from "../../components/website/ComparisonControls";
import { isVenueCategory, VENUE_SEARCH_TYPES } from "../../lib/venue";
import { searchVenueListings } from "../../api/venueListings";
import { useEffect, useId, useRef, useState } from "react";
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
  const selected = options.find((option) => option.value === value);
  const filteredOptions = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;
  return (
    <div className="field ek-dropdown-field">
      <span id={`${id}-label`}>{label}</span>
      <details ref={root} name="supplier-filter" className="ek-filter-dropdown"
        onToggle={(event) => {
          if (!event.currentTarget.open) setQuery("");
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
        <fieldset className="ek-filter-options">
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
  const categoryFromUrl = searchParams.get("category") ?? searchParams.get("category_id") ?? "";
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
  const [locationOpen, setLocationOpen] = useState(false);
  const [locQuery, setLocQuery] = useState("");
  const [locResults, setLocResults] = useState<Array<{ id: number; name: string; state_id: number; state: string }>>([]);
  const [locLoading, setLocLoading] = useState(false);

  // Filter states matching BrowseSearchInputSerializer
  const selectedCategoryId = categoryFromUrl;
  const legacyIds = categories.filter(c => isVenueCategory(c.name) && c.listing_count !== 0).map(c => c.id).join(",");
  const activeCategoryId = selectedCategoryId;
  const activeCategory = categories.find((category) => String(category.id) === activeCategoryId);
  const isVenueView = venueOnly || Boolean(activeCategory && isVenueCategory(activeCategory.name));
  const selectedEventTypeId = searchParams.get("event_type_id") ?? "";
  const cityFromUrl = searchParams.get("city_id");
  const selectedStateId = searchParams.get("state_id") ?? "";
  const selectedCityId = cityFromUrl ?? "";
  useEffect(() => {
    const q = locQuery.trim();
    if (!locationOpen || q.length < 1) {
      setLocResults([]);
      setLocLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setLocLoading(true);
      searchCities({ ...(selectedStateId ? { state_id: Number(selectedStateId) } : {}), search: q, page_size: 30 })
        .then((res) => {
          if (active) setLocResults(res.results ?? []);
        })
        .catch(() => {
          if (active) setLocResults([]);
        })
        .finally(() => {
          if (active) setLocLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [locQuery, selectedStateId, locationOpen]);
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
  const showResults = venueOnly ||
    Boolean((browseCity && selectedCityId) || activeCategoryId || searchText.trim() || selectedEventTypeId || minPrice || maxPrice || sort !== "newest");
  const [attempt, setAttempt] = useState(0);
  const area = selectedCityId
    ? (selectedPlace?.id === Number(selectedCityId) ? selectedPlace.name : undefined) || (String(location.city_id) === selectedCityId && location.city_name)
    : states.find(s => String(s.id) === selectedStateId)?.name || (String(location.state_id) === selectedStateId && location.state_name);
  const searchKey = JSON.stringify([venueOnly, venueType, activeCategoryId, selectedEventTypeId, selectedStateId,
    selectedCityId, searchText, minPrice, maxPrice, sort, page, attempt]);
  const [result, setResult] = useState<{ key: string; rows: PublicListingCard[]; count: number; pages: number; error?: string }>();
  const currentResult = result?.key === searchKey ? result : undefined;
  const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
  const displayedListings = (currentResult?.rows ?? []).filter(
    (row) => !ownBiz || row.business_name.trim().toLowerCase() !== ownBiz,
  );
  const totalCount = currentResult?.count ?? 0;
  const totalPages = currentResult?.pages ?? 1;
  const loading = showResults && !currentResult;
  const apiError = currentResult?.error;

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
          sort, page, page_size: 12,
        };
        const response = venueOnly
          ? await searchVenueListings(filters, legacyIds ? legacyIds.split(",").map(Number) : [], venueType)
          : await searchBrowseListings(filters);
        if (active) setResult({ key: searchKey, rows: response.results ?? [], count: response.count ?? 0, pages: Math.max(1, response.total_pages ?? 1) });
      } catch (error) {
        if (active) setResult({ key: searchKey, rows: [], count: 0, pages: 1,
          error: error instanceof Error ? error.message : "Could not load listings." });
      }
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [showResults, venueOnly, venueType, legacyIds, activeCategoryId, selectedStateId, selectedCityId, selectedEventTypeId, minPrice, maxPrice, searchText, sort, page, searchKey]);

  const [, setLocationReset] = useState(0);
  function clearAll() {
    setLocationReset(n => n + 1);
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
        .ek-section-heading { display: flex; align-items: center; justify-content: space-between; gap: .75rem; margin-bottom: .85rem; flex-wrap: wrap; }
        .ek-section-heading h2 { margin: 0; font-size: 1.12rem; font-weight: 600; }
        .ek-section-heading p { margin: .3rem 0 0; }
        .ek-category-section { margin: .5rem 0 1.5rem; }
        .ek-category-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem 1rem; }
        .ek-category-tile { position: relative; display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 10rem; height: 10rem; padding: 0; border: 2px solid transparent; border-radius: 6px; overflow: hidden; color: #424242; text-align: left; cursor: pointer; font: inherit; transition: box-shadow .18s ease, border-color .18s ease; }
        .ek-category-tile:hover { box-shadow: 0 5px 16px #00000012; border-color: var(--primary); }
        .ek-category-tile.is-selected { border-color: var(--primary); }
        .ek-category-copy { display: grid; gap: .6rem; padding: 1rem; width: 56%; position: relative; z-index: 1; }
        .ek-category-copy strong { font-size: 1.1rem; font-weight: 600; }
        .ek-category-copy > span { font-size: .75rem; line-height: 1.5; }
        .ek-category-copy strong span { margin-left: .35rem; color: var(--primary-dark); }
        .ek-category-art { width: 44%; height: 100%; flex-shrink: 0; align-self: stretch; border-radius: 55% 0 0 55%; overflow: hidden; display: grid; place-items: center; background: #ffffff40; }
        .ek-category-art img { width: 100%; height: 100%; object-fit: cover; }
        .ek-category-tone-0 { background: var(--soft-gold); }
        .ek-category-tone-1 { background: var(--soft); }
        .ek-category-tone-2 { background: var(--surface-elevated); }
        .ek-category-tone-3 { background: color-mix(in srgb, var(--primary) 13%, var(--surface)); }
        .ek-category-tone-4 { background: color-mix(in srgb, var(--plum) 12%, var(--surface)); }
        .ek-category-tone-5 { background: var(--page); }
        .ek-services .ek-search-panel { border-radius: 8px; box-shadow: 0 3px 16px #00000005; background: white; }
        .ek-services .field input, .ek-services .field select { border: 1px solid #ddd; border-radius: 5px; background: #fff; padding: .6rem .7rem; color: #444; }
        .ek-services article.card { border-radius: 8px; border: 1px solid var(--border); box-shadow: none; overflow: hidden; background: white; }
        .ek-services .ek-service-title { font-weight: 600; }
        .ek-services .badge { border-radius: 4px; }
        .ek-services button.badge { background: var(--soft); border: 1px solid var(--field-border); color: var(--primary-dark); padding: .35rem .6rem; }
        @media (max-width: 40rem) { .ek-category-grid { grid-template-columns: minmax(0, 1fr); } .ek-category-tile { min-height: 8rem; height: 8rem; } }
        @media (prefers-reduced-motion: reduce) { .ek-category-tile { transition: none; } }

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
          border-radius:16px;
          overflow:hidden;
          background:var(--surface);
          border:1px solid var(--border);
          box-shadow:0 4px 18px rgba(16,44,72,0.06);
          transition:transform 240ms cubic-bezier(.22,1,.36,1), box-shadow 240ms ease, border-color 240ms ease;
        }
        .ek-services article.directory-card:hover {
          transform:translateY(-5px);
          box-shadow:0 18px 38px rgba(16,44,72,0.12);
          border-color:color-mix(in srgb, var(--primary) 42%, var(--border));
        }
        .directory-photo {
          position:relative;
          width:100%;
          aspect-ratio:16 / 10;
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
        .directory-body { display:flex; flex-direction:column; align-items:flex-start; gap:.45rem; padding:1rem 1.15rem 1.15rem; overflow-wrap:anywhere; min-width:0; }
        .directory-body .ek-service-title { margin:0; font-size:1.08rem; font-weight:700; line-height:1.3; }
        .directory-body .service-details-link { color:var(--text); text-decoration:none; }
        .directory-body .service-details-link:hover { color:var(--primary); }
        .directory-body .ek-small { font-size:.85rem; }
        .directory-footer { width:100%; margin-top:auto; display:grid; gap:.75rem; border-top:1px solid var(--border); padding-top:.8rem; }
        .directory-actions { display:flex; flex-wrap:wrap; gap:.45rem; align-items:center; }
        .directory-actions .btn { min-height:2.25rem; font-size:.82rem; padding:0.38rem 0.75rem; border-radius:999px; }
        .directory-body .ek-service-price { color:var(--primary-dark); font-size:1.18rem; font-weight:700; }
        .directory-body .ek-caption { font-size:.8rem; }
        @media(min-width:48rem) {
          .directory-list article.directory-card { grid-template-columns: minmax(16rem,32%) minmax(0,1fr); grid-template-rows:auto; }
          .directory-list .directory-photo { height:100%; min-height:15rem; aspect-ratio:auto; }
          .directory-list .directory-footer { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; }
        }
        .ek-search-layout article.card-interactive { position: relative; isolation: isolate; cursor: pointer; }
        .ek-search-layout .service-details-link { position: static; transform: none; }
        .service-details-link::after { content: ""; position: absolute; inset: 0; z-index: 1; }
        .ek-search-layout article.card-interactive :is(button,a:not(.service-details-link)) { position: relative; z-index: 2; }
        .ek-search-layout article:has(.service-details-link:focus-visible) { outline: 3px solid var(--primary); }
        .ek-services .ek-compact-search { padding: .55rem .65rem; margin: .35rem 0 .75rem; position: relative; z-index: 3; }
        .ek-services .ek-compact-row { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: .55rem; align-items: end; }
        .ek-services .ek-compact-row .ek-horizontal-filters { display: contents; }
        .ek-services .ek-compact-row .field { display: grid; gap: .2rem; margin: 0; min-width: 0; }
        .ek-services .ek-compact-row .field > span { font-size: .72rem; line-height: 1.15; font-weight: 550; white-space: nowrap; }
        .ek-services .ek-compact-row input, .ek-services .ek-compact-row select, .ek-budget-dropdown summary { box-sizing: border-box; width: 100%; min-width: 0; height: 2.25rem; min-height: 2.25rem; padding: .3rem .55rem; font-size: .78rem; border: 1px solid #ddd; border-radius: 6px; background: white; color: #444; }
        .ek-services .ek-clear-filters { height: 2.25rem; min-height: 2.25rem; padding: 0 .4rem; white-space: nowrap; font-size: .75rem; }
        .ek-budget-dropdown { position: relative; min-width: 0; }
        .ek-budget-dropdown summary { cursor: pointer; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.35rem; }
        .ek-budget-dropdown summary:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
        .ek-budget-popover { position: absolute; top: calc(100% + .4rem); left: 0; width: min(17rem,75vw); padding: .8rem; display: grid; gap: .7rem; background: white; border: 1px solid var(--border); border-radius: 7px; box-shadow: 0 8px 24px #00000018; z-index: 5; }
        .ek-services.ek-venues .ek-compact-query { grid-column: span 3; }
        .ek-services:not(.ek-venues) .ek-compact-query { grid-column: span 4; }
        .ek-services .ek-compact-row .location-fields { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .55rem; }
        .ek-services .ek-compact-row .location-fields .field { gap: .2rem; }
        .ek-services .ek-compact-row .location-fields input,
        .ek-services .ek-compact-row .location-fields select { height: 2.25rem; min-height: 2.25rem; padding: .3rem .55rem; font-size: .78rem; }
        .ek-services .ek-compact-row .location-fields .ek-sselect-trigger { height: 2.25rem; min-height: 2.25rem; padding: .3rem .55rem; font-size: .78rem; }
        @media (max-width: 48rem) {
          .ek-services .ek-compact-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
          .ek-services .ek-compact-row .location-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
          .ek-services .ek-compact-row .location-fields .field > span { white-space: normal; }
          .ek-services .ek-compact-row > .ek-compact-query { grid-column: 1 / -1; }
          .ek-services .ek-clear-filters { grid-column: 1 / -1; justify-self: start; }
        }
        @media (max-width: 32rem) {
          .ek-services .ek-compact-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
          .ek-services .ek-compact-row > .ek-compact-query { grid-column: 1 / -1; }
          .ek-budget-popover { left: auto; right: 0; }
        }

        .ek-services.ek-page { padding-top: .75rem; }
        .ek-services .ek-breadcrumbs { margin-bottom: .5rem; font-size: .78rem; }
        .ek-services .ek-page-header { padding: .15rem 0; margin-bottom: .6rem !important; align-items: center; gap: .5rem; }
        .ek-services .ek-directory-eyebrow { margin-bottom: .2rem; font-size: .6rem; }
        .ek-services .ek-page-header h1 { font-size: clamp(1.2rem, 2vw, 1.5rem); line-height: 1.25; }
        .ek-services .ek-page-header p { font-size: .78rem; }
        .ek-services .ek-compact-search { overflow: visible; }
        .ek-filter-dropdown { position: relative; min-width: 0; }
        .ek-services .ek-compact-row summary { display: flex; align-items: center; justify-content: space-between; gap: .35rem; box-sizing: border-box; width: 100%; height: 2.6rem; min-height: 2.6rem; padding: .35rem .5rem; border: 1px solid #ddd; border-radius: 5px; font-size: .75rem; background: white; cursor: pointer; list-style: none; }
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

        .ek-venues article.card { padding: .75rem !important; }
      `}</style>

      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: isVenueView ? "Venues" : "Find Suppliers" }]} />

      <div className="ek-page-header" style={{ marginBottom: "0.85rem" }}>
        <div>
          <h1>{isVenueView ? "Venues" + (area ? " in " + area : "") : "Find suppliers"}</h1>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          {showResults && !venueOnly && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={clearAll}
            >
              ← Back to categories
            </button>
          )}
          <button
            type="button"
            className="btn btn-accent btn-sm"
            onClick={() => setMiniCartOpen(true)}
          >
            Your Package ({packageItems.length})
          </button>
        </div>
      </div>

      {browseCity && !selectedCityId && (
        <p role="status" className="card">Enter a pincode or choose a state, district and taluka to find local suppliers.</p>
      )}
      {showResults && (
      <section className="card ek-search-panel ek-compact-search" aria-label="Search and filter suppliers">
        <div className="ek-compact-row">
          <label className="field ek-compact-query"><span>Search suppliers</span>
            <input type="search" value={searchText} placeholder="Search suppliers…"
              maxLength={100} onChange={(e) => updateFilters({ search: e.target.value }, true)} />
          </label>
          {renderFilterControls()}
          <SupplierDropdown label="Sort by" value={sort}
            options={[{ value: "newest", label: "Newest First" }, { value: "price_low", label: "Price: Low to High" }, { value: "price_high", label: "Price: High to Low" }]}
            onChange={(value) => updateFilters({ sort: value === "newest" ? "" : value })} />
          <SupplierDropdown label="View" value={viewMode}
            options={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }]}
            onChange={(value) => setViewMode(value as typeof viewMode)} />
          <label className="field" style={{ position: "relative", minWidth: "13rem" }}>
            <span>Location</span>
            <input
              type="search"
              autoComplete="off"
              placeholder="Search city or village…"
              value={locQuery}
              onFocus={() => setLocationOpen(true)}
              onBlur={() => window.setTimeout(() => setLocationOpen(false), 150)}
              onChange={(e) => {
                const val = e.target.value;
                setLocQuery(val);
                setLocationOpen(true);
                if (!val.trim()) {
                  updateFilters({ state_id: "", city_id: "" });
                }
              }}
            />
            {locationOpen && locQuery.trim().length >= 1 && (
              <div
                role="listbox"
                style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  right: 0,
                  marginTop: "0.35rem",
                  maxHeight: "14rem",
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
                {locLoading ? (
                  <span className="ek-small text-muted" style={{ padding: "0.4rem 0.6rem" }}>Searching…</span>
                ) : locResults.length === 0 ? (
                  <span className="ek-small text-muted" style={{ padding: "0.4rem 0.6rem" }}>No matching cities found</span>
                ) : (
                  locResults.map((city) => (
                    <button
                      key={city.id}
                      type="button"
                      role="option"
                      className="btn btn-ghost btn-sm"
                      style={{ justifyContent: "space-between", textAlign: "left" }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSelectedPlace({ id: city.id, name: city.name });
                        setLocQuery(city.name);
                        updateFilters({ state_id: String(city.state_id), city_id: String(city.id) });
                        setLocationOpen(false);
                      }}
                    >
                      <span>{city.name}</span>
                      <small className="text-muted">{city.state}</small>
                    </button>
                  ))
                )}
              </div>
            )}
          </label>
          <button type="button" className="btn btn-ghost btn-sm ek-clear-filters" onClick={clearAll}>Clear all</button>
        </div>
      </section>
      )}


      {!showResults && !venueOnly && categories.length > 0 && (
        <section className="ek-category-section" aria-labelledby="ek-category-heading">
          <div className="ek-section-heading">
            <div>
              <h2 id="ek-category-heading">Categories</h2>
            </div>
            <input
              type="search"
              value={categorySearch}
              onChange={(e) => setCategorySearch(e.target.value)}
              placeholder="Search categories…"
              aria-label="Search categories"
              style={{
                width: "min(100%, 260px)",
                minHeight: "38px",
                padding: "0.4rem 0.75rem",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                background: "var(--surface)",
                color: "var(--text)",
                font: "inherit",
                fontSize: "0.9rem",
              }}
            />
          </div>
          <div className="ek-category-grid" id="ek-category-grid">
            {categories
              .filter((c) => !categorySearch.trim() || c.name.toLowerCase().includes(categorySearch.trim().toLowerCase()))
              .map((category, index) => {
              return (
                <button key={category.id} type="button"
                  className={`ek-category-tile ek-category-tone-${index % 6}`}
                  onClick={() => selectCategory(String(category.id))}>
                  <span className="ek-category-copy">
                    <strong>{category.name} <span aria-hidden="true">&rsaquo;</span></strong>
                    <span>{category.listing_count ?? 0} listings · Explore suppliers</span>
                  </span>
                  <span className="ek-category-art" aria-hidden="true">
                    <img src={sampleImage(category.name)} alt="" loading="lazy" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Removable Filter Chips */}
      {(selectedCategoryId || selectedStateId || selectedCityId || selectedEventTypeId || minPrice || maxPrice) && (
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.85rem", alignItems: "center" }}>
          <span className="ek-small text-muted">Active filters:</span>
          {selectedCategoryId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => selectCategory("")}>
              {categories.find((c) => String(c.id) === selectedCategoryId)?.name || `Category #${selectedCategoryId}`} ✕
            </button>
          )}
          {selectedEventTypeId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => updateFilters({ event_type_id: "" })}>
              {eventTypes.find((e) => String(e.id) === selectedEventTypeId)?.name || `Event #${selectedEventTypeId}`} ✕
            </button>
          )}
          {selectedCityId && (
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
                          {item.category.name}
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
                              onClick={() => added ? setMiniCartOpen(true) :
                                addItem({
                                  listingId: item.id,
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
                                })
                              }
                            >
                              {added ? "In package ✓" : "+ Add to Package"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage(Math.max(1, page - 1))}
                  >
                    ← Previous
                  </button>
                  <span className="ek-small text-muted">
                    Page <strong>{page}</strong> of <strong>{totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                  >
                    Next →
                  </button>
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
                No services added yet. Click &ldquo;+ Add to Package&rdquo; on any supplier card!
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
