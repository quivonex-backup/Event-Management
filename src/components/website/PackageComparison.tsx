import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import SearchableSelect from "../ui/SearchableSelect";
import { Breadcrumbs } from "../ui/PlatformUI";
import { Link, useSearchParams } from "react-router-dom";
import {
  fetchBrowseCategories,
  fetchBrowseListingDetail,
  formatINR,
  formatPriceUnit,
  searchBrowseListings,
  type CategoryItem,
  type PublicListingCard,
  type PublicListingDetail,
} from "../../api/platform";
import { useComparison } from "../../context/useComparison";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";
import "./package-comparison.css";

/* -------------------------------------------------------------------------------------------
 * How the comparison works (kept simple so the customer can trust it)
 *
 *  1. PRICE   - compared as the total for the customer's event when we can work it out
 *               (per-plate price x guests, or a flat event / package price). If prices use
 *               different units we cannot compare them, and we say so.
 *  2. RATING  - a rating backed by many reviews counts for more than a perfect rating from one
 *               review (so 4.7 from 80 reviews beats 5.0 from 1 review).
 *  3. FIT     - does the supplier serve the customer's city and list the customer's event type.
 *
 *  The "best fit" is only named when one supplier is clearly ahead. Otherwise we say it is close.
 * ----------------------------------------------------------------------------------------- */

const PRIOR_RATING = 4; // what we assume for a supplier with little or no rating data
const PRIOR_WEIGHT = 5; // how many reviews it takes to outweigh that assumption
const UNRATED_QUALITY = 0.7; // quality score for a supplier with no ratings (equal to 3.5 stars)
const CLEAR_LEAD = 0.04; // minimum score lead to name one supplier the best fit

type Ctx = {
  guests: number;
  cityId: number | null;
  cityName: string;
  eventTypeId: number | null;
  eventTypeName: string;
};

type Insight = {
  strengths: string[];
  watch: string[];
  score: number;
  cost: number | null;
  serves: boolean | null;
  covers: boolean | null;
  /** Confirmed mismatch with the customer's city or event type: never named the best fit. */
  blocked: boolean;
  isCheapest: boolean;
  isTopRated: boolean;
  isMostReviewed: boolean;
};

type Verdict = {
  mode: "event" | "unit" | "none";
  costLabel: string;
  pickId: number | null;
  headline: string;
  reasons: string[];
  cautions: string[];
  differences: string[];
  byId: Map<number, Insight>;
};

function ratingOf(row: PublicListingCard) {
  const avg = Number(row.rating_average) || 0;
  const count = Math.max(row.rating_count ?? 0, avg > 0 ? 1 : 0);
  return { avg, count };
}

/** Rating weighed by how many reviews back it. */
function trustedRating(row: PublicListingCard): number {
  const { avg, count } = ratingOf(row);
  if (avg <= 0) return PRIOR_RATING;
  return (count * avg + PRIOR_WEIGHT * PRIOR_RATING) / (count + PRIOR_WEIGHT);
}

/** Total for the customer's event, or null when it depends on hours / days or on a missing guest count. */
function eventCost(row: PublicListingCard, guests: number): number | null {
  const price = Number(row.price) || 0;
  if (price <= 0) return null;
  switch (row.price_unit) {
    case "PER_PLATE":
      return guests > 0 ? price * guests : null;
    case "PER_EVENT":
    case "PER_PACKAGE":
      return price;
    default:
      return null;
  }
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function buildVerdict(
  group: PublicListingCard[],
  details: Record<number, PublicListingDetail | null | undefined>,
  ctx: Ctx,
): Verdict {
  const byId = new Map<number, Insight>();
  const nameOf = (id: number) => group.find((row) => row.id === id)?.business_name ?? "";

  // ---- price basis ---------------------------------------------------------------------
  const costs = group.map((row) => eventCost(row, ctx.guests));
  const allCosts = costs.every((cost) => cost !== null);
  const sameUnit = group.every(
    (row) => row.price_unit === group[0].price_unit && Number(row.price) > 0,
  );
  const mode: Verdict["mode"] = allCosts ? "event" : sameUnit ? "unit" : "none";
  const hasPerPlate = group.some((row) => row.price_unit === "PER_PLATE");
  const costLabel =
    mode === "event" && hasPerPlate ? `Total for ${ctx.guests.toLocaleString("en-IN")} guests` : "Price";

  const metric = (index: number): number | null =>
    mode === "event" ? costs[index] : mode === "unit" ? Number(group[index].price) : null;
  const metrics = group.map((_, index) => metric(index));
  const known = metrics.filter((m): m is number => m !== null);
  const minM = known.length ? Math.min(...known) : 0;
  const maxM = known.length ? Math.max(...known) : 0;
  const hasSpread = mode !== "none" && maxM > minM;
  const sorted = [...known].sort((a, b) => a - b);
  const gapToNext = sorted.length > 1 ? sorted[1] - sorted[0] : 0;

  // ---- ratings -------------------------------------------------------------------------
  const rated = group.filter((row) => ratingOf(row).avg > 0);
  const bestTrusted = [...rated].sort((a, b) => trustedRating(b) - trustedRating(a));
  const topRatedId =
    bestTrusted.length > 0 &&
    (bestTrusted.length === 1 || trustedRating(bestTrusted[0]) - trustedRating(bestTrusted[1]) > 0.05)
      ? bestTrusted[0].id
      : null;
  const byCount = [...group].sort((a, b) => ratingOf(b).count - ratingOf(a).count);
  const mostReviewedId =
    ratingOf(byCount[0]).count > 0 && ratingOf(byCount[0]).count > ratingOf(byCount[1]).count
      ? byCount[0].id
      : null;

  // ---- per supplier ----------------------------------------------------------------------
  group.forEach((row, index) => {
    const detail = details[row.id];
    const strengths: string[] = [];
    const watch: string[] = [];
    const { avg, count } = ratingOf(row);

    const m = metrics[index];
    const isCheapest = hasSpread && m === minM;
    if (isCheapest) {
      strengths.push(
        mode === "event" && hasPerPlate
          ? `Lowest cost for your event: ${formatINR(minM)}, ${formatINR(gapToNext)} less than the next option`
          : `Lowest price: ${formatINR(minM)}, ${formatINR(gapToNext)} less than the next option`,
      );
    } else if (hasSpread && m === maxM && m !== null) {
      watch.push(`Highest price: ${formatINR(maxM - minM)} more than the cheapest`);
    }

    const isTopRated = topRatedId === row.id && rated.length > 1;
    if (isTopRated) strengths.push(`Best rated: ★ ${avg.toFixed(1)} from ${plural(count, "review")}`);
    const isMostReviewed = mostReviewedId === row.id && group.length > 1;
    if (isMostReviewed && !isTopRated) strengths.push(`Most reviewed: ${plural(count, "review")}`);

    if (avg <= 0) watch.push("No ratings yet, so its quality is not proven");
    else if (count < 3) watch.push(`Only ${plural(count, "review")}, so the rating may change`);

    // fit for the customer's event
    let serves: boolean | null = null;
    if (detail?.cities?.length && (ctx.cityId || ctx.cityName)) {
      serves = detail.cities.some(
        (city) =>
          (ctx.cityId !== null && city.id === ctx.cityId) ||
          (ctx.cityName !== "" && city.name.toLowerCase() === ctx.cityName.toLowerCase()),
      );
    }
    let covers: boolean | null = null;
    if (detail?.event_types?.length && ctx.eventTypeId) {
      covers = detail.event_types.some((type) => type.id === ctx.eventTypeId);
    }
    if (serves === true) strengths.push(`Serves ${ctx.cityName || "your city"}`);
    if (serves === false) watch.push(`${ctx.cityName || "Your city"} is not in its service areas`);
    if (covers === true) strengths.push(`Lists ${ctx.eventTypeName || "your event type"}`);
    if (covers === false) watch.push(`Does not list ${ctx.eventTypeName || "your event type"}`);

    if (mode === "none" && (row.price_unit === "PER_DAY" || row.price_unit === "PER_HOUR")) {
      watch.push(`Priced ${formatPriceUnit(row.price_unit)}, so the total depends on the time you need`);
    }

    // ---- score (0 to 1), only from things we actually know -------------------------------
    // A supplier with no ratings is "unproven": it scores below a well-reviewed one.
    const quality = avg > 0 ? trustedRating(row) / 5 : UNRATED_QUALITY;
    const parts: Array<[number, number]> = [[0.45, quality]];
    if (mode !== "none" && m !== null) {
      parts.push([0.35, hasSpread ? 1 - (m - minM) / (maxM - minM) : 1]);
    }
    const fitKnown = [serves, covers].filter((v): v is boolean => v !== null);
    if (fitKnown.length) {
      parts.push([0.2, fitKnown.every(Boolean) ? 1 : 0]);
    }
    const weight = parts.reduce((sum, [w]) => sum + w, 0);
    const score = parts.reduce((sum, [w, v]) => sum + w * v, 0) / weight;

    byId.set(row.id, {
      strengths,
      watch,
      score,
      cost: costs[index],
      serves,
      covers,
      blocked: serves === false || covers === false,
      isCheapest,
      isTopRated,
      isMostReviewed,
    });
  });

  // ---- differences in plain words ----------------------------------------------------------
  const differences: string[] = [];
  if (hasSpread) {
    differences.push(
      `${costLabel} ranges from ${formatINR(minM)} to ${formatINR(maxM)}, a difference of ${formatINR(maxM - minM)}.`,
    );
  } else if (mode === "none") {
    differences.push(
      "These suppliers price in different ways (for example per plate, per event or per day), so we cannot compare one total.",
    );
    if (ctx.guests < 1 && hasPerPlate) {
      differences.push("Add your guest count in the package builder to compare total costs.");
    }
  }
  if (rated.length > 1) {
    const avgs = rated.map((row) => ratingOf(row).avg);
    const lo = Math.min(...avgs);
    const hi = Math.max(...avgs);
    if (hi > lo) differences.push(`Ratings range from ★ ${lo.toFixed(1)} to ★ ${hi.toFixed(1)}.`);
  } else if (rated.length === 1) {
    differences.push(`Only ${rated[0].business_name} has ratings so far. The others are not yet reviewed.`);
  } else {
    differences.push("None of these suppliers has ratings yet.");
  }
  const rawTop = [...rated].sort((a, b) => ratingOf(b).avg - ratingOf(a).avg)[0];
  if (rawTop && topRatedId && rawTop.id !== topRatedId) {
    differences.push(
      `${rawTop.business_name} has the highest rating (★ ${ratingOf(rawTop).avg.toFixed(1)}) but from only ${plural(
        ratingOf(rawTop).count,
        "review",
      )}. We trust ${nameOf(topRatedId)} more because more customers reviewed it.`,
    );
  }

  if (!differences.length) differences.push("These suppliers look the same on price and ratings.");

  // ---- verdict ---------------------------------------------------------------------------------
  // A supplier that does not serve the customer's city or list the event type is never the pick,
  // however cheap it is. If every supplier mismatches, we rank them all.
  const ranked = [...group].sort((a, b) => byId.get(b.id)!.score - byId.get(a.id)!.score);
  const eligible = ranked.filter((row) => !byId.get(row.id)!.blocked);
  const pool = eligible.length ? eligible : ranked;
  const lead = pool.length > 1 ? byId.get(pool[0].id)!.score - byId.get(pool[1].id)!.score : 1;
  const anyFit = [...byId.values()].some((i) => i.serves !== null || i.covers !== null);
  const hasEvidence = rated.length > 0 || mode !== "none" || anyFit;
  const blockedCount = group.length - eligible.length;
  if (blockedCount > 0 && eligible.length > 0) {
    differences.push(
      `${plural(blockedCount, "supplier")} ${blockedCount === 1 ? "does" : "do"} not match your city or event type, so ${
        blockedCount === 1 ? "it is" : "they are"
      } not recommended.`,
    );
  }

  let pickId: number | null = null;
  let headline: string;
  let reasons: string[] = [];
  let cautions: string[] = [];
  if (!hasEvidence) {
    headline = "There is not enough information to pick a winner yet.";
    reasons = ["Prices cannot be compared and there are no ratings. Open each portfolio and ask for quotes."];
  } else if (lead < CLEAR_LEAD) {
    headline = "These suppliers are very close. Choose by what matters most to you.";
    reasons = ["Each one is ahead in a different area. Check what each supplier does best below."];
  } else {
    pickId = pool[0].id;
    const top = byId.get(pickId)!;
    headline = `${nameOf(pickId)} looks like the best fit for your event.`;
    reasons = top.strengths.slice(0, 3);
    if (!reasons.length) reasons = ["It scores best overall across price, ratings and fit."];
    cautions = top.watch.slice(0, 2);
  }

  return { mode, costLabel, pickId, headline, reasons, cautions, differences, byId };
}

/** Fetches the full detail of each listing once, so fit for the customer's event can be checked. */
function useListingDetails(ids: number[]) {
  const [map, setMap] = useState<Record<number, PublicListingDetail | null>>({});
  const requested = useRef(new Set<number>());
  const key = ids.join(",");

  useEffect(() => {
    let active = true;
    const missing = ids.filter((id) => !requested.current.has(id));
    if (!missing.length) return;
    missing.forEach((id) => requested.current.add(id));

    Promise.allSettled(missing.map((id) => fetchBrowseListingDetail({ id }))).then((results) => {
      if (!active) {
        // Allow a retry on the next render if this effect was cleaned up before it finished.
        missing.forEach((id) => requested.current.delete(id));
        return;
      }
      setMap((prev) => {
        const next = { ...prev };
        results.forEach((result, index) => {
          next[missing[index]] = result.status === "fulfilled" ? result.value : null;
        });
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [key]);

  return map;
}

function SupplierDetails({
  detail,
  failed,
}: {
  detail: PublicListingDetail | null | undefined;
  failed: boolean;
}) {
  if (!detail) {
    return <p role="status">{failed ? "Additional details are unavailable." : "Loading supplier details…"}</p>;
  }
  return (
    <div>
      <p>{detail.description || detail.supplier?.about || "Contact the supplier for service details."}</p>
      {!!detail.event_types?.length && <p>Events: {detail.event_types.map((item) => item.name).join(", ")}</p>}
      {!!detail.cities?.length && <p>Service areas: {detail.cities.map((city) => city.name).join(", ")}</p>}
    </div>
  );
}

function Best({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <td className={show ? "cmp-best" : undefined}>
      {children}
      {show && <span className="cmp-tag">Best</span>}
    </td>
  );
}

function Check({ value }: { value: boolean | null }) {
  if (value === null) return <span className="text-muted">Not available</span>;
  return value ? <strong className="cmp-yes">✓ Yes</strong> : <strong className="cmp-no">✗ No</strong>;
}

export default function ComparePage() {
  const { ownBusinessName } = useAuth();
  const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
  const { listings: rawListings, toggle, clear } = useComparison();
  const listings = rawListings.filter(
    (row) => !ownBiz || row.business_name.trim().toLowerCase() !== ownBiz,
  );
  const { addItem, items, details } = usePackage();
  const [params, setParams] = useSearchParams();
  const requested = Number(params.get("category"));
  const category = requested || listings[0]?.category.id || 0;

  const [allCategories, setAllCategories] = useState<CategoryItem[]>([]);
  const [browseCatId, setBrowseCatId] = useState<number>(category);
  const activeCategoryId = browseCatId || category;
  const group = listings.filter((row) => row.category.id === activeCategoryId);
  const active = group.find((row) => row.id === Number(params.get("listing")));
  const [catBusinesses, setCatBusinesses] = useState<PublicListingCard[]>([]);
  const [loadingCatBusinesses, setLoadingCatBusinesses] = useState(false);
  const [bizSearch, setBizSearch] = useState("");
  const bizDropdownRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (bizDropdownRef.current && e.target instanceof Node && !bizDropdownRef.current.contains(e.target)) {
        bizDropdownRef.current.open = false;
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    fetchBrowseCategories()
      .then((cats) => {
        setAllCategories(cats);
        if (!browseCatId && cats.length > 0) {
          setBrowseCatId(cats[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (category && category !== browseCatId) {
      setBrowseCatId(category);
    }
  }, [category]);

  useEffect(() => {
    if (!browseCatId) return;
    let mounted = true;
    setLoadingCatBusinesses(true);
    searchBrowseListings({ category_id: browseCatId, page_size: 50 })
      .then((res) => {
        if (mounted) {
          setCatBusinesses(
            (res.results || []).filter(
              (row) => !ownBiz || row.business_name.trim().toLowerCase() !== ownBiz,
            ),
          );
        }
      })
      .catch(() => {
        if (mounted) setCatBusinesses([]);
      })
      .finally(() => {
        if (mounted) setLoadingCatBusinesses(false);
      });
    return () => {
      mounted = false;
    };
  }, [browseCatId]);

  const detailMap = useListingDetails(group.map((row) => row.id));

  const ctx: Ctx = {
    guests: Number(details.guestCount) || 0,
    cityId: Number(details.cityId) || null,
    cityName: details.cityName || "",
    eventTypeId: Number(details.eventTypeId) || null,
    eventTypeName: details.eventTypeName || "",
  };
  const verdict = useMemo(
    () => (group.length > 1 ? buildVerdict(group, detailMap, ctx) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [group.map((row) => row.id).join(","), detailMap, ctx.guests, ctx.cityId, ctx.cityName, ctx.eventTypeId, ctx.eventTypeName],
  );
  const pick = verdict?.pickId ? group.find((row) => row.id === verdict.pickId) : undefined;

  function choose(row: PublicListingCard) {
    addItem({
      listingId: row.id,
      categoryId: row.category.id,
      categoryName: row.category.name,
      supplierName: row.business_name,
      city: row.supplier_city || "India",
      title: row.title,
      price: Number(row.price) || 0,
      priceUnit: row.price_unit,
      imageUrl: row.cover?.file_url,
      quantity: row.price_unit === "PER_PLATE" ? Math.max(1, Math.min(1000, Number(details.guestCount) || 1)) : 1,
    });
  }

  function label(row: PublicListingCard) {
    return `${row.business_name}${
      group.some((other) => other.id !== row.id && other.business_name === row.business_name) ? " · " + row.title : ""
    }`;
  }

  function insightChips(row: PublicListingCard) {
    const insight = verdict?.byId.get(row.id);
    if (!insight || (!insight.strengths.length && !insight.watch.length)) return null;
    return (
      <div className="cmp-chips">
        {insight.strengths.length > 0 && (
          <ul aria-label={`Why choose ${row.business_name}`}>
            {insight.strengths.map((text) => (
              <li key={text} className="cmp-good">
                <span aria-hidden="true">✓</span> {text}
              </li>
            ))}
          </ul>
        )}
        {insight.watch.length > 0 && (
          <ul aria-label={`Check before choosing ${row.business_name}`}>
            {insight.watch.map((text) => (
              <li key={text} className="cmp-check">
                <span aria-hidden="true">!</span> {text}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <section className="container ek-page supplier-compare">
      <style>{`
        .cmp-verdict { display: grid; gap: .85rem; padding: 1rem 1.1rem; border-left: 4px solid var(--primary); }
        .cmp-verdict h2, .cmp-verdict h3 { margin: 0; }
        .cmp-verdict.is-pick { border-left-color: var(--success); background: var(--success-bg); }
        .cmp-list { margin: 0; padding-left: 1.15rem; display: grid; gap: .3rem; }
        .cmp-small { font-size: .85rem; color: var(--muted); margin: 0; }
        .cmp-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); }
        .cmp-table { width: 100%; border-collapse: collapse; }
        .cmp-table th, .cmp-table td {
          padding: .65rem .8rem;
          text-align: left;
          vertical-align: top;
          border-bottom: 1px solid var(--border);
          min-width: 10.5rem;
          overflow-wrap: anywhere;
        }
        .cmp-table thead th { background: var(--soft); }
        .cmp-table tbody th {
          position: sticky;
          left: 0;
          z-index: 1;
          min-width: 7.5rem;
          background: var(--surface);
          font-weight: 700;
        }
        .cmp-table tbody tr:last-child th, .cmp-table tbody tr:last-child td { border-bottom: 0; }
        .cmp-best { background: var(--success-bg); }
        .cmp-tag {
          display: inline-block;
          margin-left: .4rem;
          padding: .05rem .5rem;
          border-radius: 999px;
          background: var(--success);
          color: #fff;
          font-size: .72rem;
          font-weight: 700;
        }
        .cmp-yes { color: var(--success); }
        .cmp-no { color: var(--error); }
        .cmp-head-badge { display: block; margin-top: .25rem; font-size: .78rem; font-weight: 700; color: var(--success); }
        .cmp-chips { display: grid; gap: .5rem; }
        .cmp-chips ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .25rem; font-size: .88rem; }
        .cmp-good { color: var(--success); }
        .cmp-check { color: var(--text); }
        .cmp-check span { display: inline-block; width: 1.1rem; font-weight: 800; color: var(--error); }
        .cmp-section-title { margin: 1.25rem 0 .6rem; font-size: 1.1rem; }
        @media (max-width: 640px) {
          .cmp-table th, .cmp-table td { min-width: 9rem; padding: .55rem .6rem; }
          .cmp-verdict { padding: .85rem; }
        }
      `}</style>

      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Compare Suppliers" }]} />

      <div className="card compare-picker-card">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
            gap: "1rem",
            alignItems: "end",
          }}
        >
          <label className="compare-category-pick" style={{ display: "grid", gap: "0.4rem" }}>
            <span>1. Service Category</span>
            <SearchableSelect
              value={browseCatId || ""}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                setBrowseCatId(nextId);
                setParams({ category: String(nextId) });
              }}
            >
              {allCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SearchableSelect>
          </label>

          {loadingCatBusinesses ? (
            <p className="cmp-small" style={{ margin: 0 }}>Loading businesses in this category…</p>
          ) : catBusinesses.length === 0 ? (
            <p className="cmp-small" style={{ margin: 0 }}>No businesses found in this category.</p>
          ) : (
            <div style={{ display: "grid", gap: "0.4rem", minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <label style={{ fontWeight: 700, color: "var(--primary-dark)", fontSize: "0.82rem" }}>
                  2. Select Suppliers
                </label>
                <div className="compare-picker-status">
                  <span className="cmp-small">
                    <strong>{listings.filter((l) => l.category.id === browseCatId).length}</strong> / 10 selected
                  </span>
                  {listings.some((l) => l.category.id === browseCatId) && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => clear(browseCatId)}>
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <details ref={bizDropdownRef} style={{ position: "relative" }}>
              <summary
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.5rem",
                  minHeight: "2.5rem",
                  padding: "0.45rem 0.85rem",
                  border: "1px solid color-mix(in srgb, var(--primary) 22%, var(--border))",
                  borderRadius: "10px",
                  background: "var(--surface)",
                  color: "var(--text)",
                  cursor: "pointer",
                  fontSize: "0.86rem",
                  fontWeight: 600,
                  listStyle: "none",
                }}
              >
                <span>
                  {(() => {
                    const count = listings.filter((l) => l.category.id === browseCatId).length;
                    return count > 0
                      ? `${count} supplier${count === 1 ? "" : "s"} selected to compare`
                      : `Choose from ${catBusinesses.length} suppliers…`;
                  })()}
                </span>
                <span aria-hidden="true" style={{ fontSize: "0.75rem", color: "var(--muted)" }}>▾</span>
              </summary>
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 0.35rem)",
                  left: 0,
                  right: 0,
                  zIndex: 40,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  boxShadow: "0 14px 34px rgba(17, 24, 39, 0.14)",
                  padding: "0.5rem",
                  display: "grid",
                  gap: "0.4rem",
                }}
              >
                <input
                  type="search"
                  placeholder="Search supplier or city…"
                  value={bizSearch}
                  onChange={(e) => setBizSearch(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: "2.45rem",
                    padding: "0.4rem 0.7rem",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    background: "var(--page)",
                    color: "var(--text)",
                    font: "inherit",
                    fontSize: "0.88rem",
                  }}
                />
                <div style={{ maxHeight: "18rem", overflowY: "auto", display: "grid", gap: "0.2rem" }}>
                  {catBusinesses
                    .filter((biz) => {
                      const q = bizSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        biz.business_name.toLowerCase().includes(q) ||
                        (biz.supplier_city || "").toLowerCase().includes(q)
                      );
                    })
                    .map((biz) => {
                      const isSelected = listings.some((l) => l.id === biz.id);
                      const selectedCount = listings.filter((l) => l.category.id === browseCatId).length;
                      const disabled = !isSelected && selectedCount >= 10;
                      return (
                        <button
                          key={biz.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggle(biz)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "0.65rem",
                            width: "100%",
                            textAlign: "left",
                            padding: "0.55rem 0.65rem",
                            border: "none",
                            borderRadius: "8px",
                            background: isSelected ? "var(--soft)" : "transparent",
                            color: isSelected ? "var(--primary-dark)" : "var(--text)",
                            cursor: disabled ? "not-allowed" : "pointer",
                            opacity: disabled ? 0.5 : 1,
                          }}
                        >
                          <span style={{ display: "flex", alignItems: "center", gap: "0.55rem", minWidth: 0 }}>
                            <input
                              type="radio"
                              checked={isSelected}
                              readOnly
                              tabIndex={-1}
                              style={{ width: "1rem", height: "1rem", margin: 0, accentColor: "var(--primary)", flexShrink: 0 }}
                            />
                            <span style={{ display: "grid", minWidth: 0 }}>
                              <strong style={{ fontSize: "0.88rem", lineHeight: 1.25 }}>{biz.business_name}</strong>
                              <small style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
                                {biz.supplier_city || "India"} · {biz.title}
                              </small>
                            </span>
                          </span>
                          <strong style={{ fontSize: "0.84rem", whiteSpace: "nowrap", color: "var(--primary-dark)" }}>
                            {formatINR(biz.price)}
                          </strong>
                        </button>
                      );
                    })}
                </div>
              </div>
            </details>
            </div>
          )}
        </div>
      </div>
      {!group.length ? (
        <div className="card compare-empty" style={{ padding: "1.75rem 1.25rem" }}>
          <svg width="38" height="38" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="4" y="7" width="17" height="34" rx="4"/><rect x="27" y="7" width="17" height="34" rx="4"/>
            <path d="M9 16h7M9 23h7M9 30h4M32 16h7M32 23h7M32 30h4"/>
          </svg>
          <h2 style={{ fontSize: "1.12rem", margin: 0 }}>See suppliers side by side</h2>
          <p style={{ fontSize: "0.86rem", margin: 0 }}>Select <strong>Compare</strong> on two or more listings in the same category to review prices, ratings and services.</p>
          <Link className="btn btn-primary btn-sm" to="/services">
            Find suppliers
          </Link>
        </div>
      ) : (
        <>
          <p className="cmp-small" style={{ marginBottom: "0.75rem" }}>
            {group.length === 1
              ? "Add 1 more supplier in this category to compare them side by side."
              : "Compare prices, ratings, and availability below. Click any supplier to view details or remove them from the list."}
          </p>

          <nav className="comparison-tabs" aria-label="Supplier views">
            <Link aria-current={!active ? "page" : undefined} to={`?category=${category}`}>
              Overview
            </Link>
            {group.map((row) => (
              <Link
                key={row.id}
                aria-current={active?.id === row.id ? "page" : undefined}
                to={`?category=${category}&listing=${row.id}`}
              >
                {label(row)}
              </Link>
            ))}
          </nav>

          {/* ------------------------------------------------ overview: answer + table */}
          {!active && verdict && (
            <>
              <h2 className="cmp-section-title">Side by side</h2>
              <div className="cmp-wrap" tabIndex={0} role="region" aria-label="Supplier comparison table">
                <table className="cmp-table" style={{ minWidth: `${8 + group.length * 13}rem` }}>
                  <caption className="sr-only" style={{ position: "absolute", left: "-9999px" }}>
                    Comparison of {group.map((row) => row.business_name).join(", ")}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Supplier</th>
                      {group.map((row) => (
                        <th scope="col" key={row.id}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.4rem" }}>
                            <Link to={`?category=${category}&listing=${row.id}`}>{label(row)}</Link>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: "0.1rem 0.4rem", minHeight: "auto", fontSize: "0.75rem" }}
                              onClick={() => toggle(row)}
                              aria-label={`Remove ${label(row)}`}
                              title="Remove from comparison"
                            >
                              ✕
                            </button>
                          </div>
                          {verdict.pickId === row.id && <span className="cmp-head-badge">Best fit for your event</span>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Package</th>
                      {group.map((row) => (
                        <td key={row.id}>{row.title}</td>
                      ))}
                    </tr>
                    <tr>
                      <th scope="row">Listed price</th>
                      {group.map((row) => (
                        <td key={row.id}>
                          <strong>{Number(row.price) > 0 ? formatINR(row.price) : "Request quote"}</strong>{" "}
                          {formatPriceUnit(row.price_unit)}
                        </td>
                      ))}
                    </tr>
                    {verdict.mode !== "none" && (
                      <tr>
                        <th scope="row">{verdict.costLabel}</th>
                        {group.map((row) => {
                          const insight = verdict.byId.get(row.id)!;
                          const value =
                            verdict.mode === "event" ? insight.cost : Number(row.price) > 0 ? Number(row.price) : null;
                          return (
                            <Best key={row.id} show={insight.isCheapest}>
                              {value !== null ? formatINR(value) : "—"}
                            </Best>
                          );
                        })}
                      </tr>
                    )}
                    <tr>
                      <th scope="row">Rating</th>
                      {group.map((row) => {
                        const { avg } = ratingOf(row);
                        return (
                          <Best key={row.id} show={verdict.byId.get(row.id)!.isTopRated}>
                            {avg > 0 ? `★ ${avg.toFixed(1)} / 5` : "No ratings yet"}
                          </Best>
                        );
                      })}
                    </tr>
                    <tr>
                      <th scope="row">Reviews</th>
                      {group.map((row) => (
                        <Best key={row.id} show={verdict.byId.get(row.id)!.isMostReviewed}>
                          {ratingOf(row).count}
                        </Best>
                      ))}
                    </tr>
                    <tr>
                      <th scope="row">Based in</th>
                      {group.map((row) => (
                        <td key={row.id}>{row.supplier_city || "Not shown"}</td>
                      ))}
                    </tr>
                    {ctx.cityName && (
                      <tr>
                        <th scope="row">Serves {ctx.cityName}</th>
                        {group.map((row) => (
                          <td key={row.id}>
                            <Check value={verdict.byId.get(row.id)!.serves} />
                          </td>
                        ))}
                      </tr>
                    )}
                    {ctx.eventTypeName && (
                      <tr>
                        <th scope="row">Lists {ctx.eventTypeName}</th>
                        {group.map((row) => (
                          <td key={row.id}>
                            <Check value={verdict.byId.get(row.id)!.covers} />
                          </td>
                        ))}
                      </tr>
                    )}
                    <tr>
                      <th scope="row">Why choose it</th>
                      {group.map((row) => (
                        <td key={row.id}>
                          {verdict.byId.get(row.id)!.strengths.length ? (
                            <ul className="cmp-chips" style={{ margin: 0, padding: 0, listStyle: "none" }}>
                              {verdict.byId.get(row.id)!.strengths.map((text) => (
                                <li key={text} className="cmp-good">
                                  <span aria-hidden="true">✓</span> {text}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-muted">No clear advantage</span>
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th scope="row">Check first</th>
                      {group.map((row) => (
                        <td key={row.id}>
                          {verdict.byId.get(row.id)!.watch.length ? (
                            <ul className="cmp-chips" style={{ margin: 0, padding: 0, listStyle: "none" }}>
                              {verdict.byId.get(row.id)!.watch.map((text) => (
                                <li key={text} className="cmp-check">
                                  <span aria-hidden="true">!</span> {text}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-muted">Nothing to flag</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="cmp-small" style={{ marginTop: ".5rem" }}>
                Scroll sideways to see every supplier. "Best" marks the strongest supplier in that row.
              </p>

              <section className={`card cmp-verdict ${pick ? "is-pick" : ""}`} aria-labelledby="cmp-verdict-title">
                <h2 id="cmp-verdict-title">Recommendation</h2>
                <p style={{ margin: 0, fontWeight: 700 }}>{verdict.headline}</p>
                <ul className="cmp-list">
                  {verdict.reasons.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
                {verdict.cautions.length > 0 && (
                  <div>
                    <strong>Keep in mind</strong>
                    <ul className="cmp-list">
                      {verdict.cautions.map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {pick && (
                  <div className="comparison-actions">
                    {items.some((item) => item.listingId === pick.id) ? (
                      <Link className="btn btn-secondary" to="/package-builder">
                        In package · View
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={() => choose(pick)}>
                        Add {pick.business_name} to package
                      </button>
                    )}
                    <Link className="btn btn-ghost" to={`?category=${category}&listing=${pick.id}`}>
                      See details
                    </Link>
                  </div>
                )}
                <p className="cmp-small">
                  Based on price, ratings (weighted by how many reviews back them) and fit for your event. Always check
                  the portfolio and ask for a quote before you decide.
                </p>
              </section>

              <h2 className="cmp-section-title">Key differences</h2>
              <ul className="cmp-list">
                {verdict.differences.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>

              <h2 className="cmp-section-title">Suppliers</h2>
            </>
          )}

          {/* ------------------------------------------------ cards (overview and single supplier) */}
          <div className="comparison-grid" tabIndex={0} role="region" aria-label="Selected suppliers">
            {(active ? [active] : group).map((row) => (
              <article className="card" key={row.id}>
                {row.cover?.file_url ? (
                  <img src={row.cover.file_url} alt={row.title} />
                ) : (
                  <div className="comparison-placeholder">{row.category.name}</div>
                )}
                <div>
                  <h2>{row.business_name}</h2>
                  {row.title} · {row.supplier_city || "Location unavailable"}
                  {verdict?.pickId === row.id && <span className="badge">Best fit for your event</span>}
                </div>
                <div>
                  <strong>{Number(row.price) > 0 ? formatINR(row.price) : "Request quote"}</strong>{" "}
                  {formatPriceUnit(row.price_unit)}
                  {verdict?.byId.get(row.id)?.isCheapest && <span className="badge">Lowest price</span>}
                </div>
                <div>
                  {ratingOf(row).avg > 0
                    ? `★ ${ratingOf(row).avg.toFixed(1)} / 5 (${ratingOf(row).count} reviews)`
                    : "No ratings yet"}
                  {verdict?.byId.get(row.id)?.isTopRated && <span className="badge">Top rated</span>}
                </div>
                <div>{insightChips(row)}</div>
                {active && (
                  <SupplierDetails detail={detailMap[row.id]} failed={detailMap[row.id] === null} />
                )}
                <Link to={`/services/${row.id}`}>View portfolio and reviews →</Link>
                <div className="comparison-actions">
                  {items.some((item) => item.listingId === row.id) ? (
                    <Link className="btn btn-secondary" to="/package-builder">
                      In package · View
                    </Link>
                  ) : (
                    <button type="button" className="btn btn-primary" onClick={() => choose(row)}>
                      Add to cart
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost" onClick={() => toggle(row)}>
                    Remove from comparison
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
