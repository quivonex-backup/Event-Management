import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import {
  fetchBrowseCategories,
  fetchCities,
  fetchEventTypes,
  fetchStates,
  formatINR,
  formatPriceUnit,
  searchBrowseListings,
  searchCities,
  type CategoryItem,
  type CityItem,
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

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location } = useAuth();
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
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [apiListings, setApiListings] = useState<PublicListingCard[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filter states matching BrowseSearchInputSerializer
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    () => searchParams.get("category") ?? "",
  );
  const [selectedEventTypeId, setSelectedEventTypeId] = useState<string>(
    () => searchParams.get("event_type_id") ?? "",
  );
  const [selectedStateId, setSelectedStateId] = useState<string>(
    () => searchParams.get("state_id") ?? (location.state_id ? String(location.state_id) : ""),
  );
  const [selectedCityId, setSelectedCityId] = useState<string>(
    () => searchParams.get("city_id") ?? (location.city_id ? String(location.city_id) : ""),
  );
  const [searchText, setSearchText] = useState(searchParams.get("search") ?? "");
  const [minPrice, setMinPrice] = useState(searchParams.get("min_price") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("max_price") ?? "");
  const [minRating, setMinRating] = useState("");
  const [sort, setSort] = useState<"newest" | "price_low" | "price_high" | "top_rated">("newest");
  const [page, setPage] = useState(1);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    let active = true;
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
      }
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
  }, [selectedStateId, selectedCityId]);

  useEffect(() => {
    let active = true;
    if (selectedStateId) {
      searchCities({ state_id: Number(selectedStateId), page_size: 200 })
        .then((res) => {
          if (active) setCities(res.results ?? []);
        })
        .catch(() => undefined);
    } else {
      fetchCities()
        .then((res) => {
          if (active && Array.isArray(res)) setCities(res);
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, [selectedStateId]);

  async function runSearch(targetPage = page) {
    setLoading(true);
    setApiError("");
    try {
      const apiSort: "newest" | "price_low" | "price_high" =
        sort === "top_rated" ? "newest" : sort;

      const res = await searchBrowseListings({
        ...(selectedCategoryId ? { category_id: Number(selectedCategoryId) } : {}),
        ...(selectedStateId ? { state_id: Number(selectedStateId) } : {}),
        ...(selectedCityId ? { city_id: Number(selectedCityId) } : {}),
        ...(selectedEventTypeId ? { event_type_id: Number(selectedEventTypeId) } : {}),
        ...(minPrice.trim() ? { min_price: minPrice.trim() } : {}),
        ...(maxPrice.trim() ? { max_price: maxPrice.trim() } : {}),
        ...(searchText.trim() ? { search: searchText.trim() } : {}),
        sort: apiSort,
        page: targetPage,
        page_size: 12,
      });
      setApiListings(res.results ?? []);
      setTotalCount(res.count ?? 0);
      setTotalPages(Math.max(1, res.total_pages ?? 1));
    } catch (err) {
      setApiListings([]);
      setTotalCount(0);
      setApiError(
        err instanceof Error ? err.message : "Could not load supplier listings.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch(page);
  }, [
    selectedCategoryId,
    selectedEventTypeId,
    selectedStateId,
    selectedCityId,
    searchText,
    minPrice,
    maxPrice,
    sort,
    page,
  ]);

  const displayedListings = useMemo(() => {
    let rows = apiListings.filter((item) => {
      if (minRating && (item.rating_average ?? 0) < Number(minRating)) {
        return false;
      }
      return true;
    });
    if (sort === "top_rated") {
      rows = [...rows].sort(
        (a, b) => (b.rating_average ?? 0) - (a.rating_average ?? 0),
      );
    }
    return rows;
  }, [apiListings, minRating, sort]);

  function clearAll() {
    setSelectedCategoryId("");
    setSelectedEventTypeId("");
    setSelectedStateId("");
    setSelectedCityId("");
    setSearchText("");
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setSort("newest");
    setPage(1);
    setSearchParams({});
  }

  function renderFilterControls() {
    return (
      <div style={{ display: "grid", gap: "1.1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Filters</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll}>
            Clear all
          </button>
        </div>

        {/* Category Radio */}
        <div className="field">
          <label>Service Category</label>
          <select
            value={selectedCategoryId}
            onChange={(e) => {
              setSelectedCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.listing_count ?? 0})
              </option>
            ))}
          </select>
        </div>

        {/* State -> City */}
        <label className="field">
          <span>State</span>
          <select
            value={selectedStateId}
            onChange={(e) => {
              setSelectedStateId(e.target.value);
              setSelectedCityId("");
              setPage(1);
            }}
          >
            <option value="">All States</option>
            {states.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>City</span>
          <select
            value={selectedCityId}
            onChange={(e) => {
              setSelectedCityId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.state_code})
              </option>
            ))}
          </select>
        </label>

        {/* Price Range Min/Max */}
        <div className="field">
          <label>Price Range (₹)</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.45rem" }}>
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              aria-label="Minimum price"
            />
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              aria-label="Maximum price"
            />
          </div>
        </div>

        {/* Rating */}
        <label className="field">
          <span>Minimum Rating</span>
          <select value={minRating} onChange={(e) => setMinRating(e.target.value)}>
            <option value="">All Ratings</option>
            <option value="4">4★ &amp; above</option>
            <option value="3">3★ &amp; above</option>
          </select>
        </label>

        {/* Event Type Chips */}
        {eventTypes.length > 0 && (
          <div className="field">
            <label>Event Type</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              {eventTypes.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className={`btn btn-sm ${
                    selectedEventTypeId === String(ev.id) ? "btn-primary" : "btn-secondary"
                  }`}
                  style={{ borderRadius: "999px", minHeight: "2rem" }}
                  onClick={() => {
                    setSelectedEventTypeId(
                      selectedEventTypeId === String(ev.id) ? "" : String(ev.id),
                    );
                    setPage(1);
                  }}
                >
                  {ev.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="container ek-page">
      <style>{`
        .ek-search-layout {
          display: grid;
          grid-template-columns: 17.5rem minmax(0, 1fr);
          gap: 1.5rem;
          align-items: start;
        }

        .ek-filter-sidebar {
          position: sticky;
          top: 5.25rem;
        }

        .ek-mobile-filter-btn { display: none; }

        .ek-service-list-card {
          display: grid;
          grid-template-columns: min(16rem, 100%) minmax(0, 1fr);
          gap: 1.15rem;
          align-items: center;
          padding: 1rem;
        }

        @media (max-width: 60rem) {
          .ek-search-layout { grid-template-columns: 1fr; }
          .ek-filter-sidebar { display: none; }
          .ek-mobile-filter-btn { display: inline-flex; }
        }

        @media (max-width: 44rem) {
          .ek-service-list-card { grid-template-columns: 1fr; }
        }
      `}</style>

      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Find Suppliers" }]} />

      <div className="ek-page-header" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>Find Event Suppliers</h1>
          <p className="text-muted" style={{ margin: "0.3rem 0 0" }}>
            Live verified supplier listings filtered directly from Event Karya catalog.
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm ek-mobile-filter-btn"
            onClick={() => setMobileFilterOpen(true)}
          >
            ⚙ Filters
          </button>
          <button
            type="button"
            className="btn btn-accent btn-sm"
            onClick={() => setMiniCartOpen(true)}
          >
            ✨ Your Package ({packageItems.length})
          </button>
        </div>
      </div>

      {/* Top Search & Sort Bar */}
      <div className="card" style={{ marginBottom: "1.25rem", padding: "0.9rem", display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center" }}>
        <input
          type="search"
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPage(1);
          }}
          placeholder="Search listing title, supplier name, or description..."
          style={{ flex: "1 1 16rem" }}
          aria-label="Search suppliers"
        />
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as typeof sort);
            setPage(1);
          }}
          style={{ width: "auto", minWidth: "12rem" }}
          aria-label="Sort results"
        >
          <option value="newest">Newest First</option>
          <option value="price_low">Price: Low to High</option>
          <option value="price_high">Price: High to Low</option>
          <option value="top_rated">Top Rated</option>
        </select>

        <div style={{ display: "inline-flex", border: "1px solid var(--border)", borderRadius: "10px", overflow: "hidden" }}>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === "grid" ? "btn-primary" : "btn-ghost"}`}
            style={{ borderRadius: 0 }}
            onClick={() => setViewMode("grid")}
          >
            Grid
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === "list" ? "btn-primary" : "btn-ghost"}`}
            style={{ borderRadius: 0 }}
            onClick={() => setViewMode("list")}
          >
            List
          </button>
        </div>
      </div>

      {/* Active Removable Filter Chips */}
      {(selectedCategoryId || selectedStateId || selectedCityId || selectedEventTypeId || minRating || minPrice || maxPrice) && (
        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginBottom: "1rem", alignItems: "center" }}>
          <span className="ek-small text-muted">Active filters:</span>
          {selectedCategoryId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => setSelectedCategoryId("")}>
              {categories.find((c) => String(c.id) === selectedCategoryId)?.name || `Category #${selectedCategoryId}`} ✕
            </button>
          )}
          {selectedEventTypeId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => setSelectedEventTypeId("")}>
              {eventTypes.find((e) => String(e.id) === selectedEventTypeId)?.name || `Event #${selectedEventTypeId}`} ✕
            </button>
          )}
          {selectedCityId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => setSelectedCityId("")}>
              📍 {cities.find((c) => String(c.id) === selectedCityId)?.name || `City #${selectedCityId}`} ✕
            </button>
          )}
          {selectedStateId && !selectedCityId && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => setSelectedStateId("")}>
              {states.find((s) => String(s.id) === selectedStateId)?.name || `State #${selectedStateId}`} ✕
            </button>
          )}
          {minRating && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => setMinRating("")}>
              ★ {minRating}+ ✕
            </button>
          )}
          {(minPrice || maxPrice) && (
            <button type="button" className="badge" style={{ cursor: "pointer" }} onClick={() => { setMinPrice(""); setMaxPrice(""); }}>
              {minPrice || "0"} – {maxPrice || "∞"} ✕
            </button>
          )}
        </div>
      )}

      <div className="ek-search-layout">
        <aside className="card ek-filter-sidebar">{renderFilterControls()}</aside>

        <div>
          <div style={{ marginBottom: "0.75rem" }} className="ek-small text-muted">
            Showing <strong>{displayedListings.length}</strong> of <strong>{totalCount}</strong> verified supplier listing(s)
          </div>

          {apiError && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <span>{apiError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void runSearch(page)}>
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <SkeletonCardGrid count={6} />
          ) : displayedListings.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "3rem 1.5rem", display: "grid", gap: "0.85rem", justifyItems: "center" }}>
              <span style={{ fontSize: "2.25rem" }}>💐</span>
              <h3 style={{ margin: 0 }}>No suppliers found</h3>
              <p className="text-muted" style={{ margin: 0 }}>
                No live supplier listings match your current search or location filters.
              </p>
              <button type="button" className="btn btn-primary" onClick={clearAll}>
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div
                style={
                  viewMode === "grid"
                    ? {
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 17.5rem), 1fr))",
                        gap: "1.15rem",
                      }
                    : { display: "grid", gap: "1rem" }
                }
              >
                {displayedListings.map((item) => {
                  const imageUrl = item.cover?.file_url ?? undefined;
                  const saved = shortlistIds.includes(item.id);

                  return (
                    <article
                      key={item.id}
                      className={
                        viewMode === "list"
                          ? "card card-interactive ek-service-list-card"
                          : "card card-interactive"
                      }
                      style={
                        viewMode === "list"
                          ? undefined
                          : { display: "grid", gap: "0.75rem", alignContent: "space-between", padding: "1rem" }
                      }
                    >
                      <div
                        style={{
                          position: "relative",
                          height: viewMode === "list" ? "11rem" : "12rem",
                          borderRadius: "var(--radius-sm)",
                          overflow: "hidden",
                          background: "linear-gradient(135deg, var(--primary), var(--coral))",
                          display: "grid",
                          placeItems: "center",
                          color: "#fff",
                        }}
                      >
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={item.title}
                            loading="lazy"
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          <span style={{ fontSize: "2.5rem" }}>✨</span>
                        )}
                        <span className="badge badge-success" style={{ position: "absolute", top: "0.6rem", left: "0.6rem" }}>
                          ✓ Verified
                        </span>
                        <button
                          type="button"
                          className="ek-heart-btn"
                          aria-label={saved ? "Unsave supplier" : "Save supplier"}
                          style={{ position: "absolute", top: "0.55rem", right: "0.55rem" }}
                          onClick={() => toggleShortlist(item.id, item.business_name)}
                        >
                          {saved ? "♥" : "♡"}
                        </button>
                        {item.rating_average != null && (
                          <span className="badge badge-gold" style={{ position: "absolute", bottom: "0.6rem", right: "0.6rem" }}>
                            ★ {Number(item.rating_average).toFixed(1)} ({item.rating_count ?? 0})
                          </span>
                        )}
                      </div>

                      <div style={{ display: "grid", gap: "0.55rem" }}>
                        <span className="badge" style={{ width: "fit-content" }}>
                          {item.category.name}
                        </span>
                        <h3 style={{ margin: 0, fontSize: "1.1rem" }}>{item.title}</h3>
                        <div className="text-muted ek-small">
                          {item.business_name} · 📍 {item.supplier_city || "India"}
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.6rem", paddingTop: "0.6rem", borderTop: "1px solid var(--border)" }}>
                          <div>
                            <div className="ek-caption text-muted">Price</div>
                            <strong style={{ color: "var(--primary)", fontSize: "1.05rem" }}>
                              {formatINR(item.price)}
                            </strong>{" "}
                            <span className="ek-caption text-muted">{formatPriceUnit(item.price_unit)}</span>
                          </div>

                          <div style={{ display: "flex", gap: "0.45rem" }}>
                            <Link className="btn btn-secondary btn-sm" to={`/services/${item.id}`}>
                              View Details
                            </Link>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() =>
                                addItem({
                                  listingId: item.id,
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
                              + Add to Package
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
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
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet Filter Drawer */}
      {mobileFilterOpen && (
        <div className="ek-drawer-backdrop" onClick={() => setMobileFilterOpen(false)}>
          <div className="ek-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Filter Suppliers</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMobileFilterOpen(false)}>
                Apply &amp; Close
              </button>
            </div>
            {renderFilterControls()}
          </div>
        </div>
      )}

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
                <div style={{ display: "grid", gap: "0.75rem" }}>
                  {packageItems.map((it) => (
                    <div key={it.id} className="card" style={{ padding: "0.75rem", display: "grid", gap: "0.35rem" }}>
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
                        <strong style={{ color: "var(--primary)" }}>{formatINR(it.price * it.quantity)}</strong>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.85rem", display: "grid", gap: "0.75rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Estimated Subtotal</span>
                    <strong style={{ color: "var(--primary)", fontSize: "1.15rem" }}>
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
