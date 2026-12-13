import { CompareButtons } from "../../components/website/PackageComparison";
import { useEffect, useRef, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { extractFieldErrors } from "../../api/client";
import {
  addCustomerRequestItem,
  createCustomerRequest,
  fetchBrowseCategories,
  fetchCatalogCategories,
  fetchEventTypes,
  fetchStates,
  fetchVenueTypes,
  formatINR,
  formatPriceUnit,
  getCustomerRequestDetail,
  lookupPincode,
  type PincodeLookupResult,
  removeCustomerRequestItem,
  updateCustomerRequestItem,
  searchBrowseListings,
  searchCities,
  submitCustomerRequest,
  updateCustomerRequest,
  type CategoryItem,
  type CityItem,
  type CustomerRequestDetail,
  type EventTypeItem,
  type PublicListingCard,
  type StateItem,
  type VenueTypeItem,
} from "../../api/platform";
import {
  Breadcrumbs,
  ConfirmModal,
  DonutBreakdownChart,
  StatusBadge,
  Stepper,
} from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

const WIZARD_STEPS = [
  "Event Details",
  "Select Services",
  "Budget",
  "Review",
];

const ALLOCATION_COLORS = [
  "#5B3FD1",
  "#F5B93E",
  "#FF6B6B",
  "#22A06B",
  "#3B82F6",
];

// Limits enforced by the backend (event_requests/serializers.py)
const MAX_GUESTS = 100000; // RequestInputSerializer.guest_count: 1 - 100000
const MAX_BUDGET = 9999999999; // budget is DecimalField(max_digits=12, decimal_places=2)
// ItemAddInputSerializer / ItemUpdateInputSerializer: quantity 1 - 1000.
// NOTE: this is lower than MAX_GUESTS. For a per-plate service with more than 1,000 guests the
// saved quantity is capped. Raise max_value in both serializers to 100000 to remove the gap.
const MAX_ITEM_QTY = 1000;
const MAX_COMPARE = 3;

// listings/serializers.py BrowseSearchInputSerializer: page_size 1 - 50
const LISTING_PAGE_SIZE = 20;
const COVER_LOOKUP_SIZE = 50;

/**
 * "best_fit" is a UI-only sort: the API cannot sort by the cost for a given guest count
 * (it only sorts by the raw listed price, which mixes per-plate and flat prices).
 * We fetch cheapest-first and then order by the estimated cost for the customer's guests.
 */
type ListingSort = "best_fit" | "price_low" | "price_high" | "newest";

function apiSort(sort: ListingSort): "newest" | "price_low" | "price_high" {
  return sort === "best_fit" ? "price_low" : sort;
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** Backend rule: the event date must be AFTER today, so the earliest date is tomorrow. */
function minEventDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

type CostEstimate = { amount: number | null; basis: string };

/**
 * Backend total = listing price x item quantity (event_requests/services.py estimated_total).
 * A per-plate price therefore needs quantity = guests; flat prices are 1; per-day / per-hour
 * prices depend on a duration the customer has not entered, so they cannot be compared in rupees.
 */
function estimateListingCost(listing: PublicListingCard, guests: number): CostEstimate {
  const price = Number(listing.price) || 0;
  switch (listing.price_unit) {
    case "PER_PLATE": {
      if (guests < 1) return { amount: null, basis: "Enter your guest count to see the total" };
      const plates = Math.min(guests, MAX_ITEM_QTY);
      const capped = guests > MAX_ITEM_QTY;
      return {
        amount: price * plates,
        basis: `${plates.toLocaleString("en-IN")} plates × ${formatINR(price)}${
          capped ? " (saved quantity is limited to 1,000)" : ""
        }`,
      };
    }
    case "PER_EVENT":
      return { amount: price, basis: "Flat price for the event" };
    case "PER_PACKAGE":
      return { amount: price, basis: "Flat package price" };
    case "PER_DAY":
      return { amount: null, basis: "Per day: depends on the days you need" };
    default:
      return { amount: null, basis: "Per hour: depends on the hours you need" };
  }
}

/** What the typed quantity means for each price unit. */
function quantityUnitLabel(priceUnit: string): string {
  switch (priceUnit) {
    case "PER_PLATE":
      return "plates";
    case "PER_DAY":
      return "days";
    case "PER_HOUR":
      return "hours";
    default:
      return "qty";
  }
}

/**
 * A number the customer TYPES (no +/- buttons). The value is only committed on blur / Enter,
 * so typing "12" does not briefly save "1". Empty or 0 falls back to the last valid value.
 */
function QuantityInput({
  value,
  max,
  label,
  onCommit,
}: {
  value: number;
  max: number;
  label: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  function commit() {
    const parsed = parseInt(draft, 10);
    const next = Number.isFinite(parsed) ? Math.min(max, Math.max(1, parsed)) : value;
    setDraft(String(next));
    if (next !== value) onCommit(next);
  }

  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
      <input
        className="ek-qty-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={String(max).length}
        value={draft}
        aria-label={`Quantity in ${label}`}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
      <span className="ek-caption text-muted">{label}</span>
    </label>
  );
}

const SERVICE_SUGGESTIONS = {
  photography: { match: /photograph|videograph|cinematograph/i, reason: "Capture key moments and group photos." },
  venue: { match: /venue|banquet|resort|lawn|hall/i, reason: "Find a space suited to your event." },
  catering: { match: /catering|caterer|food|beverage/i, reason: "Plan meals, snacks, and drinks for guests." },
  decor: { match: /decor|florist|flower/i, reason: "Set up the space and style the event." },
  entertainment: { match: /entertain|music|(^|\W)dj(\W|$)|perform/i, reason: "Plan music or activities for guests." },
  makeup: { match: /makeup|make.up|beauty/i, reason: "Arrange makeup or styling for the occasion." },
  cake: { match: /cake|bakery|dessert/i, reason: "Arrange a cake or desserts for the celebration." },
  audio: { match: /audiovisual|audio|sound|lighting|production|stage/i, reason: "Set up microphones, lighting, or presentation equipment." },
};

function suggestServices(eventName: string, categories: CategoryItem[]) {
  type Service = keyof typeof SERVICE_SUGGESTIONS;
  const serviceKeys: Service[] = /wedd|reception|engagement|sangeet|mehendi/i.test(eventName)
    ? ["venue", "catering", "photography", "decor", "makeup", "entertainment"]
    : /birth.?day|anniversar|baby shower|party/i.test(eventName)
      ? ["decor", "cake", "photography", "catering", "entertainment"]
      : /corporate|conference|seminar|meeting|workshop|launch/i.test(eventName)
        ? ["venue", "audio", "catering", "photography", "decor"]
        : ["venue", "catering", "photography", "decor", "audio"];

  const used = new Set<number>();
  return serviceKeys.flatMap((key) => {
    const { match, reason } = SERVICE_SUGGESTIONS[key];
    const category = categories.find((item) => match.test(item.name) && !used.has(item.id));
    if (!category) return [];
    used.add(category.id);
    return [{ category, reason }];
  });
}

export function PackageBuilderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const draftIdParam = searchParams.get("draftId");
  const { user, location } = useAuth();
  const {
    items,
    details,
    estimatedTotal,
    addItem,
    compareCategory,
    updateItemQuantity,
    removeItem,
    updateDetails,
    clearPackage,
    showToast,
  } = usePackage();

  const [step, setStep] = useState(0);
  const [editingDraftId, setEditingDraftId] = useState<number | null>(
    draftIdParam ? Number(draftIdParam) : null,
  );
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [serviceSearch, setServiceSearch] = useState("");
  const [activeCategoryTab, setActiveCategoryTab] = useState<number | null>(null);
  const [listingSort, setListingSort] = useState<ListingSort>("best_fit");
  const [onlyEventMatch, setOnlyEventMatch] = useState(true);
  const [onlyFitsBudget, setOnlyFitsBudget] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [attemptedStep0, setAttemptedStep0] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Compare tray (client side: the backend does not expose other suppliers' quotes to the customer)
  const [compareList, setCompareList] = useState<PublicListingCard[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [citiesError, setCitiesError] = useState("");
  const [cityAttempt, setCityAttempt] = useState(0);
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [venueTypes, setVenueTypes] = useState<VenueTypeItem[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [allCategories, setAllCategories] = useState<CategoryItem[]>([]);
  const [placeCategories, setPlaceCategories] = useState<CategoryItem[]>([]);
  const [catalogListings, setCatalogListings] = useState<PublicListingCard[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [listingError, setListingError] = useState("");
  const [listingAttempt, setListingAttempt] = useState(0);
  const listingVersion = useRef(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listingPage, setListingPage] = useState(1);
  const [hasMoreListings, setHasMoreListings] = useState(false);
  // Ids of vendors (in the current category + city) that cover the chosen event type.
  // Only needed while the "only vendors who cover my event" filter is OFF, to tag each card.
  const [coveredIds, setCoveredIds] = useState<Set<number> | null>(null);
  const [pincodeResult, setPincodeResult] = useState<{ code: string; places: PincodeLookupResult[]; unavailable?: boolean }>();
  const [submitting, setSubmitting] = useState(false);
  const savingRequest = useRef(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Confirmed/Saved real request from backend
  const [submittedRequest, setSubmittedRequest] =
    useState<CustomerRequestDetail | null>(null);

  const minDate = minEventDate();
  const guestsNum = parseInt(details.guestCount, 10) || 0;
  const budgetTarget = Number(details.budget) || 0;
  const venuePincode = details.venuePincode.trim();
  const currentPincodeResult = pincodeResult?.code === venuePincode ? pincodeResult : undefined;
  const pincodeChecking = /^[1-9]\d{5}$/.test(venuePincode) && !currentPincodeResult;
  const pincodePlaces = currentPincodeResult?.places ?? [];
  const pincodeCity = pincodePlaces[0];
  const pincodeMismatch = pincodePlaces.length > 0 && Boolean(details.cityId) &&
    !pincodePlaces.some((place) => place.city_id === Number(details.cityId));
  const uniquePincodeCity = pincodeCity && pincodePlaces.every((place) => place.city_id === pincodeCity.city_id)
    ? pincodeCity : undefined;

  const eventLabel = details.eventTypeName || "your event";

  // Category tiles: counts for the chosen place when available, otherwise the full catalog.
  const categories = placeCategories.length > 0 ? placeCategories : allCategories;
  const suggestedServices = details.eventTypeName ? suggestServices(details.eventTypeName, categories) : [];

  // ---------------------------------------------------------------------------
  // Form validation for step 1 (mirrors the backend rules in event_requests/serializers.py)
  // ---------------------------------------------------------------------------
  const step0Errors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!details.eventTypeId) errs.eventType = "Select an event type.";
    if (!details.eventDate) errs.eventDate = "Choose your event date.";
    else if (details.eventDate < minDate) errs.eventDate = "Event date must be in the future.";
    if (!/^\d+$/.test(details.guestCount) || guestsNum < 1) {
      errs.guests = "Type the number of guests (at least 1).";
    } else if (guestsNum > MAX_GUESTS) {
      errs.guests = `Guests cannot be more than ${MAX_GUESTS.toLocaleString("en-IN")}.`;
    }
    if (details.budget.trim() !== "") {
      if (!/^\d+(\.\d{1,2})?$/.test(details.budget.trim())) errs.budget = "Type the budget in rupees, numbers only.";
      else if (Number(details.budget) > MAX_BUDGET) errs.budget = "That budget is too large.";
    }
    // Backend pincode rule: 6 digits, first digit 1-9, and it must belong to the chosen city.
    if (details.venuePincode && !/^[1-9]\d{5}$/.test(details.venuePincode)) errs.pincode = "Enter a valid 6-digit pincode (cannot start with 0).";
    if (pincodeMismatch) errs.pincode = `Select a city served by this pincode${uniquePincodeCity ? ` (${uniquePincodeCity.city})` : ""}.`;
    if (!details.stateId) errs.state = "Select a state.";
    if (!details.cityId) errs.city = "Select a city.";
    if (details.notes.length > 3000) errs.notes = "Notes can be up to 3000 characters.";
    return errs;
  }, [
    details.eventTypeId,
    details.eventDate,
    details.guestCount,
    details.budget,
    details.venuePincode,
    pincodeMismatch,
    uniquePincodeCity,
    details.stateId,
    details.cityId,
    details.notes,
    guestsNum,
    minDate,
  ]);

  const touch = (key: string) => setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  /** Show an error after the field was left once, or after the user tried to continue. */
  const shownErr = (key: string): string | undefined =>
    attemptedStep0 || touched[key] ? step0Errors[key] : undefined;

  // ---------------------------------------------------------------------------
  // Catalog loading
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    setCatalogError("");
    Promise.allSettled([
      fetchEventTypes(),
      fetchStates(),
      fetchCatalogCategories(),
      fetchVenueTypes(),
    ]).then(([evRes, stRes, allCatRes, venueRes]) => {
      if (!active) return;
      setCatalogLoading(false);
      if (
        evRes.status === "rejected" || stRes.status === "rejected" ||
        venueRes.status === "rejected" || allCatRes.status === "rejected"
      ) {
        setCatalogError("Some selection options could not be loaded. Please retry.");
      }
      // Venue types remain optional when the catalog is empty or unavailable.
      if (venueRes.status === "fulfilled" && Array.isArray(venueRes.value)) {
        setVenueTypes(venueRes.value);
        // Drop a remembered choice that is no longer an active venue type (backend would 400).
        if (
          details.venueTypeId &&
          !venueRes.value.some((v) => v.id === details.venueTypeId)
        ) {
          updateDetails({ venueTypeId: "", venueTypeName: "" });
        }
      }
      if (evRes.status === "fulfilled" && Array.isArray(evRes.value)) {
        setEventTypes(evRes.value);
        if (!details.eventTypeId && evRes.value.length > 0) {
          const match = evRes.value.find(
            (e) => e.name.toLowerCase() === details.eventTypeName.toLowerCase(),
          );
          if (match) {
            updateDetails({ eventTypeId: match.id, eventTypeName: match.name });
          }
        }
      }
      if (stRes.status === "fulfilled" && Array.isArray(stRes.value)) {
        setStates(stRes.value);
      }
      if (allCatRes.status === "fulfilled" && Array.isArray(allCatRes.value)) {
        setAllCategories(allCatRes.value);
      }
    });
    return () => {
      active = false;
    };
  }, [catalogAttempt]);

  // Category tiles with listing_count for the chosen place. Re-runs when the state / city changes
  // (the site-header location is applied after the first render, so this must not run only once).
  useEffect(() => {
    let active = true;
    fetchBrowseCategories({
      ...(details.stateId ? { state_id: Number(details.stateId) } : {}),
      ...(details.cityId ? { city_id: Number(details.cityId) } : {}),
    })
      .then((res) => {
        if (active && Array.isArray(res)) setPlaceCategories(res);
      })
      .catch(() => {
        if (active) setPlaceCategories([]);
      });
    return () => {
      active = false;
    };
  }, [details.stateId, details.cityId, catalogAttempt]);

  // Sync default state/city from site header if builder has none
  useEffect(() => {
    if (!details.cityId && (location.state_id || location.city_id)) {
      updateDetails({
        ...(location.state_id ? { stateId: location.state_id } : {}),
        ...(location.city_id ? { cityId: location.city_id } : {}),
        ...(location.city_name ? { cityName: location.city_name } : {}),
      });
    }
  }, [location.state_id, location.city_id, location.city_name]);

  // Load cities whenever selected state changes
  useEffect(() => {
    if (!details.stateId) {
      setCities([]);
      setCitiesLoading(false);
      setCitiesError("");
      return;
    }
    let active = true;
    setCitiesLoading(true);
    setCitiesError("");
    setCities([]);
    searchCities({ state_id: Number(details.stateId), page_size: 200 })
      .then((res) => {
        if (active) setCities(res.results ?? []);
      })
      .catch(() => {
        if (active) setCitiesError("Could not load cities. Please retry.");
      })
      .finally(() => {
        if (active) setCitiesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [details.stateId, cityAttempt]);

  // ---------------------------------------------------------------------------
  // Live vendor search (POST /browse/listings/search/ -> listings/views.py)
  //
  // A vendor card is returned only when ALL of these are true:
  //   1. listing APPROVED, supplier APPROVED + active, category active, supplier plan running now
  //   2. the listing serves the chosen city (listing.cities)         <- always applied
  //   3. the listing is tagged for the chosen event (listing.event_types) <- only when event_type_id is sent
  // A listing that has no event types ticked is hidden while the event filter is on.
  // ---------------------------------------------------------------------------
  function listingQuery(page: number, pageSize: number, withEvent: boolean) {
    return {
      ...(activeCategoryTab ? { category_id: activeCategoryTab } : {}),
      ...(details.stateId ? { state_id: Number(details.stateId) } : {}),
      ...(details.cityId ? { city_id: Number(details.cityId) } : {}),
      ...(withEvent && details.eventTypeId
        ? { event_type_id: Number(details.eventTypeId) }
        : {}),
      ...(serviceSearch.trim() ? { search: serviceSearch.trim() } : {}),
      sort: apiSort(listingSort),
      page,
      page_size: pageSize,
    };
  }

  useEffect(() => {
    if (step !== 1) return;
    let active = true;
    listingVersion.current += 1;
    setLoadingServices(true);
    setLoadingMore(false);
    setListingError("");
    searchBrowseListings(listingQuery(1, LISTING_PAGE_SIZE, onlyEventMatch))
      .then((res) => {
        if (!active) return;
        const rows = res.results ?? [];
        setCatalogListings(rows);
        setListingPage(1);
        setHasMoreListings(1 < (res.total_pages ?? 1));
      })
      .catch((error) => {
        if (!active) return;
        setCatalogListings([]);
        setHasMoreListings(false);
        setListingError(error instanceof Error ? error.message : "Could not load vendors.");
      })
      .finally(() => {
        if (active) setLoadingServices(false);
      });
    return () => {
      active = false;
      listingVersion.current += 1;
    };
  }, [
    step,
    listingAttempt,
    activeCategoryTab,
    details.stateId,
    details.cityId,
    details.eventTypeId,
    onlyEventMatch,
    listingSort,
    serviceSearch,
  ]);

  async function loadMoreListings() {
    if (loadingMore || loadingServices) return;
    const version = listingVersion.current;
    setLoadingMore(true);
    try {
      const next = listingPage + 1;
      const res = await searchBrowseListings(listingQuery(next, LISTING_PAGE_SIZE, onlyEventMatch));
      if (version !== listingVersion.current) return;
      const rows = res.results ?? [];
      setCatalogListings((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...rows.filter((x) => !seen.has(x.id))];
      });
      setListingPage(next);
      setHasMoreListings(next < (res.total_pages ?? 1));
    } catch {
      if (version !== listingVersion.current) return;
      showToast("Could not load more vendors. Please try again.", { tone: "info" });
    } finally {
      if (version === listingVersion.current) setLoadingMore(false);
    }
  }

  // When the event filter is OFF we still want to tell the customer which vendors DO cover the event.
  useEffect(() => {
    if (step !== 1 || onlyEventMatch || !details.eventTypeId) {
      setCoveredIds(null);
      return;
    }
    let active = true;
    searchBrowseListings(listingQuery(1, COVER_LOOKUP_SIZE, true))
      .then((res) => {
        if (!active) return;
        const rows = res.results ?? [];
        // A full page may be cut off: then we cannot be sure about the other vendors, so show no tag.
        setCoveredIds(rows.length >= COVER_LOOKUP_SIZE ? null : new Set(rows.map((r) => r.id)));
      })
      .catch(() => {
        if (active) setCoveredIds(null);
      });
    return () => {
      active = false;
    };
  }, [
    step,
    activeCategoryTab,
    details.stateId,
    details.cityId,
    details.eventTypeId,
    onlyEventMatch,
    serviceSearch,
  ]);

  // If resuming an existing server draft (?draftId=)
  useEffect(() => {
    if (!draftIdParam || !user) return;
    const id = Number(draftIdParam);
    if (!Number.isFinite(id) || id <= 0) return;

    let active = true;
    getCustomerRequestDetail(id)
      .then((det) => {
        if (!active) return;
        setEditingDraftId(det.id);
        updateDetails({
          eventTypeId: det.event_type.id,
          eventTypeName: det.event_type.name,
          eventDate: det.event_date,
          stateId: det.city.state_id,
          cityId: det.city.id,
          cityName: det.city.name,
          venueTypeId: det.venue_type?.id ?? "",
          venueTypeName: det.venue_type?.name ?? "",
          venue: det.venue ?? "",
          venueAddress: det.venue_address ?? "",
          landmark: det.landmark ?? "",
          venuePincode: det.venue_pincode ?? "",
          guestCount: det.guest_count ? String(det.guest_count) : "",
          // The API returns "200000.00": keep whole rupees so the typed field stays digits-only.
          budget: det.budget ? String(Math.round(Number(det.budget))) : "",
          notes: det.notes ?? "",
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [draftIdParam, user]);

  // Per-plate services (catering...) are priced per guest, so their quantity always follows the guest count.
  useEffect(() => {
    if (guestsNum < 1) return;
    const target = Math.min(MAX_ITEM_QTY, guestsNum);
    for (const it of items) {
      if (it.priceUnit === "PER_PLATE" && it.quantity !== target) {
        updateItemQuantity(it.id, target - it.quantity);
      }
    }
  }, [guestsNum, items]);

  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(venuePincode)) return;
    let active = true;

    void lookupPincode(venuePincode).then((result) => {
      if (!active) return;
      const places = result.found ? result.results : [];
      setPincodeResult({ code: venuePincode, places });
      const first = places[0];
      if (first && places.every((place) => place.city_id === first.city_id)) {
        updateDetails({ stateId: first.state_id, cityId: first.city_id, cityName: first.city });
        clearPincodeError();
      }
    }).catch(() => {
      if (active) setPincodeResult({ code: venuePincode, places: [], unavailable: true });
    });

    return () => { active = false; };
  }, [venuePincode, updateDetails]);

  function clearPincodeError() {
    setFieldErrors((previous) => {
      if (!previous.venue_pincode) return previous;
      const { venue_pincode: _pincode, ...remaining } = previous;
      return remaining;
    });
  }

  function validateMove(target: number): boolean {
    setFormError("");
    if (target >= 2 && (pincodeChecking || Object.keys(step0Errors).length > 0)) {
      setAttemptedStep0(true);
      setFormError("Complete the highlighted event details before continuing.");
      setStep(0);
      return false;
    }
    if (target >= 2 && items.length === 0) {
      setFormError("Add at least one service category or supplier listing before continuing.");
      return false;
    }
    return true;
  }

  function goStep(target: number) {
    if (target > step && !validateMove(target)) return;
    setFormError("");
    setStep(target);
  }

  function browseCategory(categoryId: number | null) {
    if (step !== 1 || activeCategoryTab !== categoryId || serviceSearch) {
      listingVersion.current += 1;
      setCatalogListings([]);
      setCoveredIds(null);
      setListingError("");
      setHasMoreListings(false);
      setLoadingServices(true);
    }
    setActiveCategoryTab(categoryId);
    setServiceSearch("");
    setFormError("");
    setStep(1);
  }

  // ---------------------------------------------------------------------------
  // Budget maths shared by the vendor cards and the compare table
  // ---------------------------------------------------------------------------

  /**
   * Budget left for a vendor of this category: total budget minus everything already chosen in
   * OTHER categories (a vendor you pick here replaces the one you picked in the same category).
   */
  function budgetLeftFor(categoryId: number): number | null {
    if (budgetTarget <= 0) return null;
    const others = items
      .filter((i) => i.categoryId !== categoryId)
      .reduce((sum, i) => sum + i.price * i.quantity, 0);
    return budgetTarget - others;
  }

  /** Does this vendor cover the chosen event? null = unknown (nothing to show). */
  function coversEvent(srv: PublicListingCard): boolean | null {
    if (!details.eventTypeId) return null;
    if (onlyEventMatch) return true;
    return coveredIds ? coveredIds.has(srv.id) : null;
  }

  // Vendor cards: estimated cost for THIS customer, optional budget filter, and the "best fit" order.
  const shownListings = useMemo(() => {
    let rows = catalogListings.map((srv) => ({
      srv,
      est: estimateListingCost(srv, guestsNum),
      left: budgetLeftFor(srv.category.id),
    }));
    if (onlyFitsBudget && budgetTarget > 0) {
      rows = rows.filter(({ est, left }) => est.amount === null || left === null || est.amount <= left);
    }
    if (listingSort === "best_fit") {
      rows = [...rows].sort((a, b) => {
        if (a.est.amount === null && b.est.amount === null) return 0;
        if (a.est.amount === null) return 1;
        if (b.est.amount === null) return -1;
        return a.est.amount - b.est.amount;
      });
    }
    return rows;
  }, [catalogListings, guestsNum, onlyFitsBudget, budgetTarget, listingSort, items]);

  // ---------------------------------------------------------------------------
  // Adding / comparing vendors
  // ---------------------------------------------------------------------------
  function addListingToPackage(srv: PublicListingCard) {
    addItem({
      listingId: srv.id,
      rating_average: srv.rating_average,
      rating_count: srv.rating_count,
      categoryId: srv.category.id,
      categoryName: srv.category.name,
      title: srv.title,
      supplierName: srv.business_name,
      city: srv.supplier_city || "India",
      price: Number(srv.price) || 0,
      priceUnit: srv.price_unit,
      imageUrl: srv.cover?.file_url,
      ...(srv.price_unit === "PER_PLATE" && guestsNum > 0
        ? { quantity: Math.min(guestsNum, MAX_ITEM_QTY) }
        : {}),
    });
  }

  function toggleListingInPackage(srv: PublicListingCard) {
    const found = items.find((i) => i.listingId === srv.id);
    if (found) removeItem(found.id);
    else addListingToPackage(srv);
  }

  function toggleCompare(srv: PublicListingCard) {
    if (compareList.some((x) => x.id === srv.id)) {
      setCompareList(compareList.filter((x) => x.id !== srv.id));
      return;
    }
    if (compareList.length >= MAX_COMPARE) {
      showToast(`You can compare up to ${MAX_COMPARE} vendors at a time.`, { tone: "info" });
      return;
    }
    if (compareList.length > 0 && compareList[0].category.id !== srv.category.id) {
      showToast("Compare vendors from the same category.", { tone: "info" });
      return;
    }
    setCompareList([...compareList, srv]);
    if (compareList.length + 1 === MAX_COMPARE) setCompareOpen(true);
  }

  /** Typed quantity -> the context only knows "change by", so send the difference. */
  function setItemQuantity(item: (typeof items)[number], next: number) {
    if (next !== item.quantity) updateItemQuantity(item.id, next - item.quantity);
  }

  async function persistRequestOnBackend(submitImmediately: boolean) {
    if (savingRequest.current) return;
    setFormError("");
    setFieldErrors({});

    if (!user) {
      setFormError("Please sign in or register first to save or submit your event request.");
      return;
    }
    if (pincodeChecking || Object.keys(step0Errors).length > 0) {
      setAttemptedStep0(true);
      setFormError("Please fix the highlighted event details first.");
      setStep(0);
      return;
    }
    if (submitImmediately && !details.venuePincode.trim()) {
      setFieldErrors({ venue_pincode: "Add the venue pincode before submitting." });
      setFormError("Add the venue pincode before submitting.");
      setStep(0);
      return;
    }
    if ((submitImmediately && items.length === 0) || items.length > 30) {
      setFormError(items.length > 30 ? "A request can include up to 30 services." : "Add at least one service before submitting.");
      setStep(1);
      return;
    }
    if (submitImmediately && !termsAccepted) {
      setFormError("Please confirm event details before submitting.");
      return;
    }

    savingRequest.current = true;
    setSubmitting(true);
    try {
      const payload = {
        event_type_id: Number(details.eventTypeId),
        event_date: details.eventDate,
        city_id: Number(details.cityId),
        // Optional. When editing a draft, null clears a previously chosen venue type.
        ...(details.venueTypeId
          ? { venue_type_id: Number(details.venueTypeId) }
          : editingDraftId
            ? { venue_type_id: null }
            : {}),
        venue: details.venue.trim(),
        venue_address: details.venueAddress.trim(),
        landmark: details.landmark.trim(),
        venue_pincode: details.venuePincode.trim(),
        guest_count: guestsNum,
        budget: details.budget.trim() || null,
        notes: details.notes.trim(),
      };

      let working = editingDraftId
        ? await updateCustomerRequest({ id: editingDraftId, ...payload })
        : await createCustomerRequest(payload);
      setEditingDraftId(working.id);

      const remaining = [...working.items];
      const additions: typeof items = [];
      for (const item of items) {
        const match = remaining.findIndex((existing) =>
          existing.category.id === item.categoryId &&
          (existing.preferred_listing?.id ?? null) === (item.listingId ?? null),
        );
        if (match < 0) {
          additions.push(item);
          continue;
        }
        const [existing] = remaining.splice(match, 1);
        const notes = item.notes?.trim() ?? "";
        if (existing.quantity !== item.quantity || (existing.notes ?? "") !== notes) {
          working = await updateCustomerRequestItem({ id: existing.id, quantity: item.quantity, notes });
        }
      }

      // Make room only when needed before adding services to a nearly full draft.
      while (working.items.length + additions.length > 30 && remaining.length) {
        working = await removeCustomerRequestItem(remaining.pop()!.id);
      }
      for (const item of additions) {
        working = await addCustomerRequestItem({
          request_id: working.id,
          category_id: item.categoryId,
          ...(item.listingId ? { preferred_listing_id: item.listingId } : {}),
          quantity: Math.min(MAX_ITEM_QTY, Math.max(1, item.quantity)),
          notes: item.notes?.trim() ?? "",
        });
      }
      for (const existing of remaining) {
        working = await removeCustomerRequestItem(existing.id);
      }

      const finalReq = submitImmediately
        ? await submitCustomerRequest(working.id)
        : working;

      clearPackage();
      setSubmittedRequest(finalReq);
      showToast(
        submitImmediately
          ? "Your event request has been submitted!"
          : "Draft saved to your Event Karya account!",
        { tone: "success" },
      );
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(
        err instanceof Error ? err.message : "Could not save your event request.",
      );
    } finally {
      savingRequest.current = false;
      setSubmitting(false);
    }
  }

  function downloadSummary() {
    if (!submittedRequest) return;
    const text = [
      `Event Karya — Event Request Summary`,
      `Request ID: #${submittedRequest.id}`,
      `Status: ${submittedRequest.status}`,
      `Event: ${submittedRequest.event_type.name}`,
      `Date: ${submittedRequest.event_date}`,
      `City: ${submittedRequest.city.name}, ${submittedRequest.city.state}`,
      `Venue Type: ${submittedRequest.venue_type?.name || "N/A"}`,
      `Pincode: ${submittedRequest.venue_pincode || "N/A"}`,
      `Guests: ${submittedRequest.guest_count ?? "N/A"}`,
      `Budget: ${submittedRequest.budget ? formatINR(submittedRequest.budget) : "N/A"}`,
      `Estimated Preferred Listings Total: ${submittedRequest.estimated_total ? formatINR(submittedRequest.estimated_total) : "0"}`,
      `Services:`,
      ...submittedRequest.items.map(
        (s) =>
          `- ${s.category.name}${s.preferred_listing ? `: ${s.preferred_listing.title}` : ""} (qty ${s.quantity})`,
      ),
    ].join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `request-${submittedRequest.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Real Confirmation Screen after live API call succeeds
  if (submittedRequest) {
    return (
      <div className="container ek-page" style={{ maxWidth: "52rem" }}>
        <section
          className="card"
          style={{
            textAlign: "center",
            display: "grid",
            gap: "1.25rem",
            borderTop: "5px solid var(--success)",
            background: "linear-gradient(180deg, var(--success-bg) 0%, var(--surface) 22%)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", gap: "0.75rem", fontSize: "1.35rem" }} aria-hidden="true">
            <span>🎊</span>
            <span
              className="ek-pop-check"
              style={{
                width: "4.25rem",
                height: "4.25rem",
                borderRadius: "999px",
                background: "var(--success)",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                fontSize: "2.1rem",
                fontWeight: 800,
              }}
            >
              ✓
            </span>
            <span>✨</span>
          </div>

          <div>
            <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
              {submittedRequest.status === "DRAFT"
                ? `Draft #${submittedRequest.id} Saved!`
                : `Your request #${submittedRequest.id} has been submitted!`}
            </h1>
            <p className="text-muted" style={{ margin: "0.4rem auto 0", maxWidth: "46ch" }}>
              {submittedRequest.status === "DRAFT"
                ? "Your draft is saved in My Requests. Edit or submit it whenever your plans are ready."
                : "Our team is matching verified local suppliers and will notify you as they respond."}
            </p>
          </div>

          <div className="card" style={{ textAlign: "left", background: "var(--soft)", display: "grid", gap: "0.65rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
              <strong>Request #{submittedRequest.id}</strong>
              <StatusBadge status={submittedRequest.status} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))", gap: "0.55rem", fontSize: "0.9rem" }}>
              <div><span className="text-muted">Event: </span><strong>{submittedRequest.event_type.name}</strong></div>
              <div><span className="text-muted">Date: </span><strong>{submittedRequest.event_date}</strong></div>
              <div><span className="text-muted">City: </span><strong>{submittedRequest.city.name}, {submittedRequest.city.state_code}</strong></div>
              {submittedRequest.guest_count && (
                <div><span className="text-muted">Guests: </span><strong>{submittedRequest.guest_count}</strong></div>
              )}
              {submittedRequest.budget && (
                <div><span className="text-muted">Budget: </span><strong>{formatINR(submittedRequest.budget)}</strong></div>
              )}
            </div>
            <div style={{ fontSize: "0.86rem" }}>
              <strong>Requested Services ({submittedRequest.items.length}):</strong>{" "}
              <span className="text-muted">
                {submittedRequest.items
                  .map(
                    (it) =>
                      `${it.category.name}${it.preferred_listing ? ` (${it.preferred_listing.title})` : ""}`,
                  )
                  .join(" · ")}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(`/customer/requests/${submittedRequest.id}`)}
            >
              Track Request #{submittedRequest.id}
            </button>
            <button type="button" className="btn btn-secondary" onClick={downloadSummary}>
              ⬇ Download Summary
            </button>
            <Link className="btn btn-ghost" to="/">
              Back to Home
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const progressPct = Math.round(((step + 1) / WIZARD_STEPS.length) * 100);
  const budgetStatus =
    budgetTarget === 0
      ? { tone: "alert", msg: "Enter a total event budget above to compare estimated item pricing." }
      : estimatedTotal <= budgetTarget * 0.9
        ? { tone: "alert-success", msg: `Under budget by ${formatINR(budgetTarget - estimatedTotal)}.` }
        : estimatedTotal <= budgetTarget * 1.1
          ? { tone: "alert-warn", msg: "Right near your target budget." }
          : { tone: "alert-error", msg: `Over target budget by ${formatINR(estimatedTotal - budgetTarget)}.` };

  const donutMap = new Map<string, number>();
  for (const item of items) {
    const subtotal = item.price * item.quantity;
    if (subtotal > 0) {
      donutMap.set(
        item.categoryName,
        (donutMap.get(item.categoryName) ?? 0) + subtotal,
      );
    }
  }
  const donutSlices = Array.from(donutMap.entries()).map(([label, value], i) => ({
    label,
    value,
    color: ALLOCATION_COLORS[i % ALLOCATION_COLORS.length],
  }));

  const activeCategoryObj = categories.find((c) => c.id === activeCategoryTab);
  const chosenCategoryIds = new Set(items.map((i) => i.categoryId));

  // More than one priced vendor in a category: the estimate counts all of them.
  const vendorsPerCategory = new Map<string, number>();
  for (const item of items) {
    if (item.price > 0) {
      vendorsPerCategory.set(item.categoryName, (vendorsPerCategory.get(item.categoryName) ?? 0) + 1);
    }
  }
  const duplicateCategories = Array.from(vendorsPerCategory.entries())
    .filter(([, n]) => n > 1)
    .map(([name]) => name);

  const hasPerPlateItems = items.some((i) => i.priceUnit === "PER_PLATE");

  // Compare table values
  const compareRows = compareList.map((srv) => ({
    srv,
    est: estimateListingCost(srv, guestsNum),
    left: budgetLeftFor(srv.category.id),
  }));
  const comparableAmounts = compareRows
    .map((r) => r.est.amount)
    .filter((a): a is number => a !== null);
  const lowestAmount = comparableAmounts.length > 1 ? Math.min(...comparableAmounts) : null;
  const topRating = Math.max(0, ...compareList.map((s) => Number(s.rating_average ?? 0)));
  const compareUnits = new Set(compareList.map((s) => s.price_unit));

  return (
    <div className="container ek-page ek-builder-dropdowns">
      <style>{`
        .ek-builder-dropdowns { min-width: 0; }
        .ek-builder-dropdowns .field { min-width: 0; }
        .ek-builder-dropdowns select {
          appearance: auto !important;
          background-image: none !important;
          width: 100%; max-width: 100%; min-width: 0; min-height: 46px;
          box-sizing: border-box; padding: 11px 12px;
          border: 1px solid var(--border); border-radius: 9px;
          background-color: var(--surface); color: var(--text);
          font: inherit; font-size: 16px; cursor: pointer;
        }
        .ek-builder-dropdowns select:disabled { opacity: .65; cursor: not-allowed; }
        .ek-builder-dropdowns select:focus-visible {
          outline: 2px solid var(--primary); outline-offset: 3px;
        }
        .ek-builder-dropdowns [aria-invalid="true"] { border-color: var(--error); }
        @media (max-width: 640px) {
          .ek-builder-dropdowns .ek-grid-2 { grid-template-columns: minmax(0, 1fr); }
        }

        .ek-form-section {
          display: grid;
          gap: 0.9rem;
          padding-top: 0.9rem;
          border-top: 1px solid var(--border);
        }
        .ek-form-section:first-of-type { border-top: 0; padding-top: 0; }
        .ek-form-section > h3 {
          margin: 0;
          font-size: 0.82rem;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: var(--muted);
        }

        .ek-wizard-grid {
          display: grid;
          grid-template-columns: minmax(0, 68%) minmax(0, 32%);
          gap: 1.5rem;
          align-items: start;
        }

        .ek-wizard-sidebar {
          position: sticky;
          top: 5.25rem;
          display: grid;
          gap: 0.9rem;
        }

        .ek-mobile-summary-bar { display: none; }

        .ek-match-box {
          display: grid;
          gap: 0.55rem;
          padding: 0.85rem 1rem;
          border-radius: 12px;
          background: var(--soft);
          border: 1px solid var(--border);
          font-size: 0.86rem;
        }
        .ek-match-chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
        .ek-match-chips span {
          padding: 0.2rem 0.65rem;
          border-radius: 999px;
          background: var(--surface);
          border: 1px solid var(--border);
          font-size: 0.78rem;
          font-weight: 600;
        }
        .ek-basis {
          margin: 0;
          padding-left: 1.1rem;
          display: grid;
          gap: 0.3rem;
        }

        .ek-builder-suggestions {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
          gap: .55rem;
        }
        .ek-builder-suggestions button {
          display: grid;
          gap: .25rem;
          min-height: 44px;
          padding: .7rem;
          text-align: left;
          background: var(--surface);
          color: var(--text);
          border: 1px solid var(--border);
          border-radius: .7rem;
          cursor: pointer;
        }
        .ek-builder-suggestions button:hover { border-color: var(--primary); }
        .ek-builder-suggestions button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
        .ek-builder-suggestions button span { color: var(--muted); font-size: .85rem; }
        .ek-builder-suggestions + .btn { justify-self: start; }

        /* Category chips (like the WedMeGood category tiles) */
        .ek-chip-row {
          display: flex;
          gap: 0.5rem;
          overflow-x: auto;
          padding-bottom: 0.3rem;
          scrollbar-width: thin;
        }
        .ek-chip {
          flex: 0 0 auto;
          min-height: 2.3rem;
          padding: 0.35rem 0.85rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 0.86rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        .ek-chip.is-active {
          background: var(--primary);
          border-color: var(--primary);
          color: #fff;
        }
        .ek-chip:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

        .ek-vendor-pick {
          padding: 0.85rem;
          display: grid;
          gap: 0.55rem;
          align-content: start;
        }
        .ek-tags { display: flex; flex-wrap: wrap; gap: 0.35rem; }
        .ek-tag {
          display: inline-block;
          padding: 0.1rem 0.55rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--soft);
          font-size: 0.72rem;
          font-weight: 700;
        }
        .ek-tag-ok { background: var(--success-bg); color: var(--success-fg); border-color: transparent; }
        .ek-tag-bad { color: var(--error); border-color: var(--error); background: var(--surface); }

        .ek-qty-input {
          width: 4.6rem;
          min-height: 1.9rem;
          padding: 0.2rem 0.45rem;
          text-align: center;
          border: 1px solid var(--border);
          border-radius: 8px;
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 0.9rem;
        }

        .ek-compare-check {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }
        .ek-compare-check input { width: auto; min-height: 0; }
        .ek-compare-tray {
          position: sticky;
          bottom: 0.75rem;
          z-index: 20;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.6rem;
          padding: 0.7rem 0.9rem;
          border-radius: 12px;
          background: var(--surface);
          border: 1px solid var(--primary);
          box-shadow: var(--shadow-hover);
        }
        .ek-compare-scroll { overflow-x: auto; }
        .ek-compare-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 34rem;
          font-size: 0.86rem;
        }
        .ek-compare-table th,
        .ek-compare-table td {
          padding: 0.6rem 0.7rem;
          border-bottom: 1px solid var(--border);
          text-align: left;
          vertical-align: top;
        }
        .ek-compare-table th:first-child {
          width: 8.5rem;
          color: var(--muted);
          font-weight: 600;
        }
        .ek-compare-best {
          display: inline-block;
          margin-top: 0.25rem;
          padding: 0.1rem 0.5rem;
          border-radius: 999px;
          background: var(--success-bg);
          color: var(--success-fg);
          font-size: 0.7rem;
          font-weight: 700;
        }

        @media (max-width: 60rem) {
          .ek-wizard-grid { grid-template-columns: 1fr; }
          .ek-wizard-sidebar { display: none; }
          .ek-compare-tray { bottom: 8.6rem; }
          .ek-mobile-summary-bar {
            position: fixed;
            left: 0;
            right: 0;
            bottom: 4.1rem;
            z-index: 42;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 0.7rem 1rem;
            background: var(--surface);
            border-top: 1px solid var(--border);
            box-shadow: 0 -8px 24px rgba(31, 27, 46, 0.12);
          }
        }
      `}</style>

      <Breadcrumbs
        items={[{ label: "Home", to: "/" }, { label: "Event Package Builder" }]}
      />

      <div className="ek-page-header" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>
            {editingDraftId
              ? `Edit Event Request #${editingDraftId}`
              : "Event Package Builder"}
          </h1>
          <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
            ✓ Auto-saved locally · Step {step + 1} of 4 ({progressPct}%)
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setLeaveConfirmOpen(true)}
          >
            Leave Builder
          </button>
        )}
      </div>

      {/* Progress bar & Stepper */}
      <div style={{ display: "grid", gap: "0.75rem", marginBottom: "1.4rem" }}>
        <div style={{ height: "8px", borderRadius: "999px", background: "var(--soft)", overflow: "hidden" }}>
          <div
            style={{
              width: `${progressPct}%`,
              height: "100%",
              background: "linear-gradient(90deg, var(--primary), var(--accent))",
              transition: "width 240ms ease-out",
            }}
          />
        </div>
        <Stepper steps={WIZARD_STEPS} currentStep={step} onSelectStep={goStep} />
      </div>

      {catalogError && (
        <div className="alert alert-warn" role="status" style={{ marginBottom: "1rem", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span>{catalogError}</span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={catalogLoading}
            onClick={() => setCatalogAttempt((value) => value + 1)}>Retry selection options</button>
        </div>
      )}

      {formError && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: "1rem" }}>
          <div>{formError}</div>
          {Object.entries(fieldErrors).map(([k, v]) => (
            <div key={k} className="ek-small">
              <strong>{k}:</strong> {v}
            </div>
          ))}
        </div>
      )}

      <div className="ek-wizard-grid">
        {/* LEFT MAIN STEP */}
        <section className="card" style={{ display: "grid", gap: "1.15rem" }}>
          {step === 0 && (
            <>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>1. Event Details</h2>

              <form
                noValidate
                style={{ display: "grid", gap: "1.15rem" }}
                onSubmit={(e) => {
                  e.preventDefault();
                  goStep(1);
                }}
              >
                {/* ---- Section: Event ---- */}
                <div className="ek-form-section">
                  <h3>Your event</h3>

                  <div className="field">
                    <label htmlFor="builder-event-type">Event Type *</label>
                    <select
                      id="builder-event-type"
                      value={details.eventTypeId || ""}
                      disabled={catalogLoading || submitting}
                      required
                      aria-invalid={Boolean(shownErr("eventType") || fieldErrors.event_type_id)}
                      aria-describedby={details.eventTypeId ? "builder-event-type-basis" : undefined}
                      onBlur={() => touch("eventType")}
                      onChange={(event) => {
                        const selected = eventTypes.find((item) => item.id === Number(event.target.value));
                        updateDetails({
                          eventTypeId: selected?.id ?? "",
                          eventTypeName: selected?.name ?? "",
                        });
                        setActiveCategoryTab(null);
                        setServiceSearch("");
                        setOnlyEventMatch(true);
                        if (selected && items.length > 0) {
                          showToast(
                            `Vendor suggestions now follow "${selected.name}". Please re-check the services you already added.`,
                            { tone: "info" },
                          );
                        }
                      }}
                    >
                      <option value="">{catalogLoading ? "Loading event types…" : "Select event type"}</option>
                      {details.eventTypeId && !eventTypes.some((item) => item.id === Number(details.eventTypeId)) && (
                        <option value={details.eventTypeId}>{details.eventTypeName || "Previously selected event"}</option>
                      )}
                      {eventTypes.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                    {(shownErr("eventType") || fieldErrors.event_type_id) && (
                      <span className="field-error" role="alert">
                        {shownErr("eventType") || fieldErrors.event_type_id}
                      </span>
                    )}
                    {!catalogLoading && eventTypes.length === 0 && !catalogError && (
                      <span className="field-hint">No event types are currently available.</span>
                    )}
                  </div>

                  {details.eventTypeId && (
                    <section id="builder-event-type-basis" className="ek-match-box">
                      <strong>Suggested services for {eventLabel}</strong>
                      <span className="text-muted">Start with what you need. You can browse vendors before filling in the rest of your event details.</span>
                      <div className="ek-builder-suggestions">
                        {suggestedServices.map(({ category, reason }) => (
                          <button key={category.id} type="button" onClick={() => browseCategory(category.id)}>
                            <strong>{category.name}</strong>
                            <span>{reason}</span>
                          </button>
                        ))}
                      </div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => browseCategory(null)}>
                        Browse all service categories
                      </button>
                    </section>
                  )}

                  <div className="ek-grid-2">
                    <label className="field">
                      <span>Event Date *</span>
                      <input
                        type="date"
                        min={minDate}
                        value={details.eventDate}
                        aria-invalid={Boolean(shownErr("eventDate") || fieldErrors.event_date)}
                        onBlur={() => touch("eventDate")}
                        onChange={(e) => updateDetails({ eventDate: e.target.value })}
                      />
                      <span className="field-hint">Must be a future date.</span>
                      {(shownErr("eventDate") || fieldErrors.event_date) && (
                        <span className="field-error" role="alert">
                          {shownErr("eventDate") || fieldErrors.event_date}
                        </span>
                      )}
                    </label>

                    <label className="field">
                      <span>Expected Guests *</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={details.guestCount}
                        placeholder="Type number of guests, e.g. 250"
                        aria-invalid={Boolean(shownErr("guests") || fieldErrors.guest_count)}
                        onBlur={() => touch("guests")}
                        onChange={(e) =>
                          updateDetails({
                            guestCount: e.target.value.replace(/\D/g, "").replace(/^0+/, ""),
                          })
                        }
                      />
                      <span className="field-hint">
                        {guestsNum > 0 ? `${guestsNum.toLocaleString("en-IN")} guests. ` : ""}
                        Type the exact number. Per-plate services (catering) are multiplied by this count.
                      </span>
                      {(shownErr("guests") || fieldErrors.guest_count) && (
                        <span className="field-error" role="alert">
                          {shownErr("guests") || fieldErrors.guest_count}
                        </span>
                      )}
                    </label>
                  </div>

                  <label className="field">
                    <span>Total Budget in ₹ (optional)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={10}
                      value={details.budget}
                      placeholder="Type your total budget, e.g. 500000"
                      aria-invalid={Boolean(shownErr("budget") || fieldErrors.budget)}
                      onBlur={() => touch("budget")}
                      onChange={(e) => updateDetails({ budget: e.target.value.replace(/\D/g, "").replace(/^0+/, "") })}
                    />
                    <span className="field-hint">
                      {budgetTarget > 0 ? `${formatINR(budgetTarget)}. ` : ""}
                      With a budget, every vendor card shows how much of it is left if you choose that vendor.
                    </span>
                    {(shownErr("budget") || fieldErrors.budget) && (
                      <span className="field-error" role="alert">
                        {shownErr("budget") || fieldErrors.budget}
                      </span>
                    )}
                  </label>
                </div>

                {/* ---- Section: Venue & location ---- */}
                <div className="ek-form-section">
                  <h3>Venue &amp; location</h3>

                  <div className="ek-grid-2">
                    <label className="field">
                      <span>Venue pincode (required to submit)</span>
                      <input
                        inputMode="numeric"
                        autoComplete="postal-code"
                        maxLength={6}
                        value={details.venuePincode}
                        aria-invalid={Boolean(shownErr("pincode") || fieldErrors.venue_pincode)}
                        onChange={(e) => {
                          updateDetails({ venuePincode: e.target.value.replace(/\D/g, "") });
                          clearPincodeError();
                        }}
                        onBlur={() => touch("pincode")}
                        placeholder="411045"
                      />
                      {pincodeChecking && <span className="field-hint" role="status">Checking pincode...</span>}
                      {uniquePincodeCity && !pincodeMismatch && (
                        <span className="field-hint" role="status">Venue city: {uniquePincodeCity.city}, {uniquePincodeCity.state}</span>
                      )}
                      {currentPincodeResult && !pincodePlaces.length && (
                        <span className="field-hint">
                          {currentPincodeResult.unavailable ? "Pincode lookup is unavailable. Check the city before continuing." : "No city found for this pincode. Check the code or select your city manually."}
                        </span>
                      )}
                      {(pincodeMismatch || shownErr("pincode") || fieldErrors.venue_pincode) && (
                        <span className="field-error" role="alert">
                          {pincodeMismatch ? step0Errors.pincode : shownErr("pincode") || fieldErrors.venue_pincode}
                        </span>
                      )}
                    </label>

                    <label className="field">
                      <span>Venue Place Name</span>
                      <input
                        maxLength={255}
                        value={details.venue}
                        onChange={(e) => updateDetails({ venue: e.target.value })}
                        placeholder="Royal Banquet Hall"
                      />
                    </label>
                  </div>

                  <div className="field">
                    <label htmlFor="builder-venue-type">Venue Type (optional)</label>
                    <select
                      id="builder-venue-type"
                      value={details.venueTypeId || ""}
                      disabled={catalogLoading || submitting}
                      aria-invalid={Boolean(fieldErrors.venue_type_id)}
                      aria-describedby="builder-venue-type-hint"
                      onChange={(event) => {
                        const selected = venueTypes.find((item) => item.id === Number(event.target.value));
                        updateDetails({
                          venueTypeId: selected?.id ?? "",
                          venueTypeName: selected?.name ?? "",
                        });
                      }}
                    >
                      <option value="">{catalogLoading ? "Loading venue types…" : "Not specified"}</option>
                      {details.venueTypeId && !venueTypes.some((item) => item.id === Number(details.venueTypeId)) && (
                        <option value={details.venueTypeId}>{details.venueTypeName || "Previously selected venue type"}</option>
                      )}
                      {venueTypes.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                    <span id="builder-venue-type-hint" className="field-hint">
                      Choose the type of place for your event, or leave this blank. It is shared with the
                      suppliers and does not filter vendors.
                      {!catalogLoading && venueTypes.length === 0 ? " No venue types are currently available." : ""}
                    </span>
                    {fieldErrors.venue_type_id && (
                      <span className="field-error" role="alert">{fieldErrors.venue_type_id}</span>
                    )}
                  </div>

                  <div className="ek-grid-2">
                    <label className="field">
                      <span>State *</span>
                      <select
                        disabled={catalogLoading || submitting}
                        required
                        aria-invalid={Boolean(shownErr("state") || fieldErrors.state_id)}
                        value={details.stateId}
                        onBlur={() => touch("state")}
                        onChange={(e) =>
                          updateDetails({
                            stateId: e.target.value ? Number(e.target.value) : "",
                            cityId: "",
                            cityName: "",
                          })
                        }
                      >
                        <option value="">Select state</option>
                        {states.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      {shownErr("state") && (
                        <span className="field-error" role="alert">{shownErr("state")}</span>
                      )}
                    </label>

                    <label className="field">
                      <span>City *</span>
                      <select
                        disabled={!details.stateId || citiesLoading || submitting}
                        required
                        aria-invalid={Boolean(shownErr("city") || fieldErrors.city_id)}
                        value={details.cityId}
                        onBlur={() => touch("city")}
                        onChange={(e) => {
                          const cid = e.target.value ? Number(e.target.value) : "";
                          const c = cities.find((x) => x.id === cid);
                          updateDetails({
                            cityId: cid,
                            cityName: c?.name ?? "",
                          });
                          if (cid && items.length > 0) {
                            showToast(
                              "City changed. A vendor can only be matched if it serves this city, so please re-check the services you added.",
                              { tone: "info" },
                            );
                          }
                        }}
                      >
                        <option value="">{!details.stateId ? "Select a state first" : citiesLoading ? "Loading cities…" : "Select city"}</option>
                        {details.cityId && !cities.some((item) => item.id === Number(details.cityId)) && (
                          <option value={details.cityId}>{details.cityName || "Previously selected city"}</option>
                        )}
                        {cities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      {(shownErr("city") || fieldErrors.city_id) && (
                        <span className="field-error" role="alert">
                          {shownErr("city") || fieldErrors.city_id}
                        </span>
                      )}
                    </label>
                    {pincodeMismatch && uniquePincodeCity && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
                        updateDetails({ stateId: uniquePincodeCity.state_id, cityId: uniquePincodeCity.city_id, cityName: uniquePincodeCity.city });
                        clearPincodeError();
                      }}>
                        Use {uniquePincodeCity.city}
                      </button>
                    )}
                  </div>

                  {citiesError && (
                    <div className="alert alert-error" role="alert" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                      <span>{citiesError}</span>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={citiesLoading}
                        onClick={() => setCityAttempt((value) => value + 1)}>Retry cities</button>
                    </div>
                  )}

                  <div className="ek-grid-2">
                    <label className="field">
                      <span>Street / Venue Address</span>
                      <input
                        maxLength={500}
                        value={details.venueAddress}
                        onChange={(e) => updateDetails({ venueAddress: e.target.value })}
                        placeholder="Street, area, hall address"
                      />
                    </label>

                    <label className="field">
                      <span>Landmark</span>
                      <input
                        maxLength={150}
                        value={details.landmark}
                        onChange={(e) => updateDetails({ landmark: e.target.value })}
                        placeholder="Near Baner High Street"
                      />
                    </label>
                  </div>
                </div>

                {/* ---- Section: Notes ---- */}
                <div className="ek-form-section">
                  <h3>Anything else</h3>
                  <label className="field">
                    <span>Special Notes</span>
                    <textarea
                      rows={2}
                      maxLength={3000}
                      value={details.notes}
                      onChange={(e) => updateDetails({ notes: e.target.value })}
                      placeholder="Theme preferences, dietary notes, or setup timings..."
                    />
                    <span className="field-hint">{details.notes.length} / 3000</span>
                    {shownErr("notes") && (
                      <span className="field-error" role="alert">{shownErr("notes")}</span>
                    )}
                  </label>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: ".5rem" }}>
                  {user && (
                    <button type="button" className="btn btn-secondary" disabled={submitting}
                      onClick={() => void persistRequestOnBackend(false)}>
                      Save as draft
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    Save &amp; Continue →
                  </button>
                </div>
              </form>
            </>
          )}

          {step === 1 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                  2. Select Services
                </h2>
                {activeCategoryObj && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      addItem({
                        categoryId: activeCategoryObj.id,
                        categoryName: activeCategoryObj.name,
                        title: `Custom ${activeCategoryObj.name} Requirement`,
                        supplierName: "To be matched by Event Karya",
                        city: details.cityName || "India",
                        price: 0,
                        priceUnit: "PER_EVENT",
                      })
                    }
                  >
                    + Request Category Without Specific Listing
                  </button>
                )}
              </div>

              <div className="ek-match-box">
                <strong>{activeCategoryObj ? `Browse ${activeCategoryObj.name}` : "Browse service categories"}</strong>
                <span className="text-muted">
                  {details.cityName ? `Serving ${details.cityName}.` : "Browsing all locations. Choose a city in Event details to narrow your search."}{" "}
                  A preferred vendor is a request for coordination.
                </span>
                {suggestedServices.length > 0 && (
                  <div className="ek-chip-row" role="group" aria-label="Suggested service categories">
                    {suggestedServices.map(({ category }) => (
                      <button key={category.id} type="button" className={`ek-chip ${activeCategoryTab === category.id ? "is-active" : ""}`}
                        aria-pressed={activeCategoryTab === category.id} onClick={() => browseCategory(category.id)}>
                        {category.name}
                      </button>
                    ))}
                  </div>
                )}
                {guestsNum > MAX_ITEM_QTY && <span>Per-plate totals are limited to {MAX_ITEM_QTY.toLocaleString("en-IN")} plates per service.</span>}
              </div>

              <div style={{ display: "grid", gap: "0.65rem" }}>
                <input
                  type="search"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  aria-label="Search vendors"
                  maxLength={100}
                  placeholder="Search vendors by name or service"
                />

                {/* Category chips: ✓ marks categories already in your package */}
                <div>
                  <div className="ek-chip-row" role="group" aria-label="Service categories">
                    <button
                      type="button"
                      className={`ek-chip ${activeCategoryTab === null ? "is-active" : ""}`}
                      aria-pressed={activeCategoryTab === null}
                      onClick={() => browseCategory(null)}
                    >
                      All services
                    </button>
                    {categories.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`ek-chip ${activeCategoryTab === item.id ? "is-active" : ""}`}
                        aria-pressed={activeCategoryTab === item.id}
                        onClick={() => browseCategory(item.id)}
                      >
                        {chosenCategoryIds.has(item.id) ? "✓ " : ""}
                        {item.name}
                        {typeof item.listing_count === "number" ? ` (${item.listing_count})` : ""}
                      </button>
                    ))}
                  </div>
                  <span className="ek-caption text-muted">
                    Numbers count live listings in {details.cityName || "your area"} for all event types. ✓ means
                    the category is already in your package.
                  </span>
                </div>

                <div className="field">
                  <label htmlFor="builder-listing-sort">Sort vendors</label>
                  <select
                    id="builder-listing-sort"
                    value={listingSort}
                    onChange={(event) => setListingSort(event.target.value as ListingSort)}
                  >
                    <option value="best_fit">Best fit for my guests (lowest estimated cost)</option>
                    <option value="price_low">Listed price: Low to High</option>
                    <option value="price_high">Listed price: High to Low</option>
                    <option value="newest">Newest first</option>
                  </select>
                </div>

                <label style={{ display: "flex", gap: "0.55rem", alignItems: "center", fontSize: "0.88rem" }}>
                  <input
                    type="checkbox"
                    checked={onlyEventMatch}
                    onChange={(e) => setOnlyEventMatch(e.target.checked)}
                    style={{ width: "auto", minHeight: 0 }}
                  />
                  <span>Only show vendors who cover <strong>{eventLabel}</strong></span>
                </label>

                {budgetTarget > 0 && (
                  <label style={{ display: "flex", gap: "0.55rem", alignItems: "center", fontSize: "0.88rem" }}>
                    <input
                      type="checkbox"
                      checked={onlyFitsBudget}
                      onChange={(e) => setOnlyFitsBudget(e.target.checked)}
                      style={{ width: "auto", minHeight: 0 }}
                    />
                    <span>Only show vendors that fit my remaining budget</span>
                  </label>
                )}
              </div>

              {loadingServices ? (
                <p className="text-muted">Loading live supplier listings…</p>
              ) : listingError ? (
                <div className="alert alert-error" role="alert">
                  {listingError}{" "}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setListingAttempt((attempt) => attempt + 1)}>Retry</button>
                </div>
              ) : shownListings.length === 0 ? (
                <div className="card" style={{ textAlign: "center", padding: "2rem", background: "var(--soft)", display: "grid", gap: "0.65rem", justifyItems: "center" }}>
                  <p className="text-muted" style={{ margin: 0 }}>
                    {onlyFitsBudget && catalogListings.length > 0
                      ? "No vendor here fits your remaining budget."
                      : `No vendors found${onlyEventMatch ? ` for ${eventLabel}` : ""} in this category and city yet.`}{" "}
                    You can still request quotes for the category above!
                  </p>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", justifyContent: "center" }}>
                    {onlyEventMatch && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOnlyEventMatch(false)}>
                        Show all vendors in this category
                      </button>
                    )}
                    {onlyFitsBudget && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOnlyFitsBudget(false)}>
                        Ignore my budget
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="ek-grid-2">
                  {shownListings.map(({ srv, est, left }) => {
                    const added = items.some((x) => x.listingId === srv.id);
                    const comparing = compareList.some((x) => x.id === srv.id);
                    const covers = coversEvent(srv);
                    const share =
                      est.amount !== null && budgetTarget > 0
                        ? Math.round((est.amount / budgetTarget) * 100)
                        : null;
                    const afterThis = est.amount !== null && left !== null ? left - est.amount : null;
                    return (
                      <article
                        key={srv.id}
                        className="card ek-vendor-pick"
                        style={{
                          borderColor: added ? "var(--success)" : "var(--border)",
                          background: added ? "var(--success-bg)" : "var(--surface)",
                        }}
                      >
                        {srv.cover?.file_url && (
                          <img
                            src={srv.cover.file_url}
                            alt={srv.title}
                            loading="lazy"
                            style={{ width: "100%", height: "7.5rem", objectFit: "cover", borderRadius: "10px" }}
                          />
                        )}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                          <strong>{srv.business_name}</strong>
                          {srv.rating_average != null ? (
                            <span className="badge badge-gold">
                              ★ {Number(srv.rating_average).toFixed(1)} ({srv.rating_count ?? 0})
                            </span>
                          ) : (
                            <span className="ek-caption text-muted">No reviews yet</span>
                          )}
                        </div>
                        <span className="ek-small text-muted">
                          {srv.title} · 📍 {srv.supplier_city || "India"}
                        </span>

                        <div className="ek-tags">
                          {covers === true && <span className="ek-tag ek-tag-ok">✓ Covers {eventLabel}</span>}
                          {covers === false && <span className="ek-tag ek-tag-bad">Does not list {eventLabel}</span>}
                          {details.cityName && <span className="ek-tag">Serves {details.cityName}</span>}
                        </div>

                        <div>
                          <strong style={{ color: "var(--primary)" }}>
                            {formatINR(srv.price)}{" "}
                            <span className="ek-caption text-muted">{formatPriceUnit(srv.price_unit)}</span>
                          </strong>
                          <div className="ek-caption text-muted">
                            {est.amount !== null
                              ? `For your event: ${formatINR(est.amount)} (${est.basis})`
                              : est.basis}
                            {share !== null ? ` · ${share}% of your budget` : ""}
                          </div>
                          {afterThis !== null && (
                            <div
                              className="ek-caption"
                              style={{ color: afterThis >= 0 ? "var(--success)" : "var(--error)", fontWeight: 600 }}
                            >
                              {afterThis >= 0
                                ? `Leaves ${formatINR(afterThis)} of your budget`
                                : `Over your remaining budget by ${formatINR(-afterThis)}`}
                            </div>
                          )}
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                          <label className="ek-compare-check">
                            <input
                              type="checkbox"
                              checked={comparing}
                              onChange={() => toggleCompare(srv)}
                            />
                            Compare
                          </label>
                          <button
                            type="button"
                            className={`btn btn-sm ${added ? "btn-secondary" : "btn-primary"}`}
                            onClick={() => toggleListingInPackage(srv)}
                          >
                            {added ? "Added ✓" : "+ Add"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {hasMoreListings && !loadingServices && (
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={loadingMore}
                    onClick={() => void loadMoreListings()}
                  >
                    {loadingMore ? "Loading…" : "Load more vendors"}
                  </button>
                </div>
              )}

              {compareList.length > 0 && (
                <div className="ek-compare-tray" role="status">
                  <span className="ek-small">
                    <strong>{compareList.length}</strong> of {MAX_COMPARE} selected for comparison
                    {" "}({compareList[0].category.name})
                  </span>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCompareList([])}>
                      Clear
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={compareList.length < 2}
                      onClick={() => setCompareOpen(true)}
                    >
                      {compareList.length < 2 ? "Select 1 more to compare" : "Compare now"}
                    </button>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <button type="button" className="btn btn-secondary" onClick={() => goStep(0)}>
                  ← Back
                </button>
                <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
                  Save &amp; Continue →
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                3. Budget Allocation
              </h2>

              <label className="field">
                <span>Total Event Budget (₹)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={10}
                  value={details.budget}
                  aria-invalid={Boolean(step0Errors.budget || fieldErrors.budget)}
                  onChange={(e) => updateDetails({ budget: e.target.value.replace(/\D/g, "").replace(/^0+/, "") })}
                  placeholder="Type your total budget, e.g. 200000"
                />
                <span className="field-hint">
                  {budgetTarget > 0 ? `${formatINR(budgetTarget)}. ` : ""}
                  Type the amount in rupees. It is optional, but it lets you see how each vendor affects your budget.
                </span>
                {(step0Errors.budget || fieldErrors.budget) && (
                  <span className="field-error" role="alert">{step0Errors.budget || fieldErrors.budget}</span>
                )}
              </label>

              <div className={`alert ${budgetStatus.tone}`}>
                <strong>Estimated Preferred Listings Total: {formatINR(estimatedTotal)}</strong>
                <div className="ek-small">{budgetStatus.msg}</div>
                <div className="ek-caption text-muted">
                  Only services with a chosen vendor are counted. Category-only requests get their price from quotes.
                </div>
              </div>

              {duplicateCategories.length > 0 && (
                <div className="alert alert-warn" role="status">
                  <strong>More than one vendor in {duplicateCategories.join(", ")}.</strong>
                  <div className="ek-small">
                    The estimate adds up every vendor you added. Keep one preferred vendor per category for an
                    accurate total, or leave the rest out: our team will still ask other suppliers for quotes.
                  </div>
                </div>
              )}

              {hasPerPlateItems && guestsNum > MAX_ITEM_QTY && (
                <div className="alert alert-warn" role="status">
                  Per-plate services are limited to {MAX_ITEM_QTY.toLocaleString("en-IN")} plates when saved, while
                  you expect {guestsNum.toLocaleString("en-IN")} guests, so their total here is lower than the real
                  cost. The supplier quote will use your full guest count.
                </div>
              )}

              {donutSlices.length > 0 && (
                <DonutBreakdownChart
                  slices={donutSlices}
                  centerValue={formatINR(estimatedTotal)}
                  centerLabel="Estimated Split"
                />
              )}

              {items.length > 0 && (
                <div className="card" style={{ background: "var(--soft)", display: "grid", gap: "0.45rem" }}>
                  <strong>Where your budget goes</strong>
                  {items.map((i) => {
                    const line = i.price * i.quantity;
                    const pct = budgetTarget > 0 && line > 0 ? Math.round((line / budgetTarget) * 100) : null;
                    return (
                      <div key={i.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", fontSize: "0.86rem" }}>
                        <span>
                          {i.categoryName}: {i.title}
                          {i.priceUnit === "PER_PLATE" ? ` (${i.quantity} plates)` : i.quantity > 1 ? ` × ${i.quantity}` : ""}
                        </span>
                        <strong style={{ whiteSpace: "nowrap" }}>
                          {line > 0 ? `${formatINR(line)}${pct !== null ? ` · ${pct}%` : ""}` : "Quote requested"}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <button type="button" className="btn btn-secondary" onClick={() => goStep(1)}>
                  ← Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (step0Errors.budget) {
                      setFormError("Please fix the budget amount to continue.");
                      return;
                    }
                    goStep(3);
                  }}
                >
                  Review &amp; Submit →
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                4. Review &amp; Submit Request
              </h2>

              {!user && (
                <div className="alert alert-warn" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                  <span>Your package draft is saved locally. Sign in or register to submit it to Event Karya.</span>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link className="btn btn-primary btn-sm" to="/login?redirect=/package-builder">
                      Sign In
                    </Link>
                    <Link className="btn btn-accent btn-sm" to="/register">
                      Register
                    </Link>
                  </div>
                </div>
              )}

              <div className="card" style={{ background: "var(--soft)", display: "grid", gap: "0.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>Event Details</strong>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(0)}>
                    Edit
                  </button>
                </div>
                <div className="ek-small">
                  <strong>{details.eventTypeName}</strong> · {details.eventDate} ·{" "}
                  {guestsNum > 0 ? guestsNum.toLocaleString("en-IN") : "N/A"} guests · {details.cityName}{" "}
                  {details.venuePincode ? `(${details.venuePincode})` : ""}
                </div>
                {(details.venue || details.venueTypeName) && (
                  <div className="ek-caption text-muted">
                    Venue:{" "}
                    {[details.venueTypeName, details.venue].filter(Boolean).join(" · ")}{" "}
                    {details.venueAddress ? `· ${details.venueAddress}` : ""}
                  </div>
                )}
              </div>

              <div className="card" style={{ display: "grid", gap: "0.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>Selected Services ({items.length})</strong>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(1)}>
                    Edit
                  </button>
                </div>
                {items.map((i) => (
                  <div key={i.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}>
                    <span>
                      {i.categoryName}: {i.title} × {i.quantity}
                    </span>
                    <strong>{i.price > 0 ? formatINR(i.price * i.quantity) : "Quote requested"}</strong>
                  </div>
                ))}
              </div>

              <label style={{ display: "flex", gap: "0.55rem", alignItems: "center", fontSize: "0.88rem" }}>
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  style={{ width: "auto" }}
                />
                <span>I confirm event details and want matched suppliers to contact me via Event Karya.</span>
              </label>
              <p className="ek-small text-muted">
                Review our <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</Link> and{" "}
              <Link to="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms and Conditions</Link> before submitting.
              </p>

              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                <button type="button" className="btn btn-secondary" onClick={() => goStep(2)}>
                  ← Back
                </button>
                <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting || !user}
                    onClick={() => void persistRequestOnBackend(false)}
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={submitting || !user}
                    onClick={() => void persistRequestOnBackend(true)}
                  >
                    {submitting ? "Submitting…" : "Submit Request ✓"}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* RIGHT 32% STICKY SIDEBAR */}
        <aside className="card ek-wizard-sidebar">
          <CompareButtons />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, color: "var(--primary-dark)" }}>Package Summary</h3>
            <span className="badge badge-gold">{items.length} items</span>
          </div>
          <div className="ek-small text-muted">
            {details.eventTypeName || "Event"} · {details.eventDate || "Select date"}
            {guestsNum > 0 ? ` · ${guestsNum.toLocaleString("en-IN")} guests` : ""}
          </div>

          {items.length === 0 ? (
            <p className="text-muted ek-small">No services added yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "0.55rem", maxHeight: "19rem", overflowY: "auto" }}>
              {items.map((item) => (
                <div key={item.id} style={{ padding: "0.6rem", borderRadius: "10px", border: "1px solid var(--border)", display: "grid", gap: "0.3rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "0.4rem" }}>
                    <div style={{ display: "grid" }}>
                      <strong className="ek-small">{item.title}</strong>
                      <span className="ek-caption text-muted">{item.categoryName}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: "1.4rem", padding: "0 0.3rem" }}
                      aria-label={`Remove ${item.title}`}
                      onClick={() => removeItem(item.id)}
                    >
                      ✕
                    </button>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                    {item.priceUnit === "PER_PLATE" ? (
                      <span className="ek-caption text-muted">{item.quantity.toLocaleString("en-IN")} plates (= guests)</span>
                    ) : (
                      <QuantityInput
                        value={item.quantity}
                        max={MAX_ITEM_QTY}
                        label={quantityUnitLabel(item.priceUnit)}
                        onCommit={(next) => setItemQuantity(item, next)}
                      />
                    )}
                    <strong style={{ color: "var(--primary)" }}>
                      {item.price > 0 ? formatINR(item.price * item.quantity) : "Category Quote"}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.75rem", display: "grid", gap: "0.4rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Estimated Total</span>
              <strong style={{ fontSize: "1.25rem", color: "var(--primary)" }}>
                {formatINR(estimatedTotal)}
              </strong>
            </div>
            {budgetTarget > 0 && (
              <>
                <div style={{ height: "6px", borderRadius: "999px", background: "var(--soft)", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.round((estimatedTotal / budgetTarget) * 100))}%`,
                      height: "100%",
                      background: estimatedTotal > budgetTarget ? "var(--error)" : "var(--success)",
                    }}
                  />
                </div>
                <div className="ek-caption text-muted">
                  Target Budget: {formatINR(budgetTarget)} ·{" "}
                  {estimatedTotal <= budgetTarget
                    ? `${formatINR(budgetTarget - estimatedTotal)} left`
                    : `${formatINR(estimatedTotal - budgetTarget)} over`}
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Summary Bar */}
      <div className="ek-mobile-summary-bar">
        <div>
          <div className="ek-caption text-muted">{items.length} service(s)</div>
          <strong style={{ color: "var(--primary)" }}>{formatINR(estimatedTotal)}</strong>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMobileSummaryOpen((v) => !v)}>
            {mobileSummaryOpen ? "Hide" : "Summary"}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={submitting}
            onClick={() => (step < 3 ? goStep(step + 1) : void persistRequestOnBackend(true))}
          >
            {step < 3 ? "Next →" : "Submit"}
          </button>
        </div>
      </div>

      {mobileSummaryOpen && (
        <div className="ek-modal-backdrop" onClick={() => setMobileSummaryOpen(false)}>
          <div className="ek-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Package Summary ({formatINR(estimatedTotal)})</h3>
            {items.map((i) => (
              <div key={i.id} style={{ display: "flex", justifyContent: "space-between", paddingBlock: "0.35rem" }}>
                <span>{i.title} × {i.quantity}</span>
                <strong>{formatINR(i.price * i.quantity)}</strong>
              </div>
            ))}
            <button type="button" className="btn btn-primary" style={{ marginTop: "1rem", width: "100%" }} onClick={() => setMobileSummaryOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}

      {/* Vendor comparison */}
      {compareOpen && compareRows.length >= 2 && (
        <div className="ek-modal-backdrop" onClick={() => setCompareOpen(false)}>
          <div
            className="ek-modal-dialog"
            style={{ maxWidth: "min(58rem, 96vw)", width: "100%" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <h3 style={{ margin: 0 }}>
                Compare {compareList[0].category.name} vendors
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCompareOpen(false)} aria-label="Close comparison">
                ✕
              </button>
            </div>
            <p className="ek-small text-muted" style={{ margin: "0.4rem 0 0.8rem" }}>
              Costs are worked out for {guestsNum > 0 ? `${guestsNum.toLocaleString("en-IN")} guests` : "your event"}
              {details.cityName ? ` in ${details.cityName}` : ""}. Final prices come from supplier quotes after you
              submit your request.
            </p>

            {compareUnits.size > 1 && (
              <div className="alert alert-warn" role="status" style={{ marginBottom: "0.8rem" }}>
                These vendors charge in different ways (for example per plate and per event). Compare the
                “Cost for your event” and “Cost per guest” rows, not the listed price.
              </div>
            )}

            <div className="ek-compare-scroll">
              <table className="ek-compare-table">
                <tbody>
                  <tr>
                    <th scope="row">Vendor</th>
                    {compareRows.map(({ srv }) => (
                      <td key={srv.id}>
                        <strong>{srv.business_name}</strong>
                        <div className="ek-caption text-muted">{srv.title}</div>
                        {items.some((x) => x.listingId === srv.id) && (
                          <span className="ek-tag ek-tag-ok">In your package</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Covers {eventLabel}</th>
                    {compareRows.map(({ srv }) => {
                      const covers = coversEvent(srv);
                      return (
                        <td key={srv.id}>
                          {covers === true ? (
                            <span className="ek-tag ek-tag-ok">✓ Yes</span>
                          ) : covers === false ? (
                            <span className="ek-tag ek-tag-bad">Not listed</span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">Listed price</th>
                    {compareRows.map(({ srv }) => (
                      <td key={srv.id}>
                        {formatINR(srv.price)}{" "}
                        <span className="ek-caption text-muted">{formatPriceUnit(srv.price_unit)}</span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Cost for your event</th>
                    {compareRows.map(({ srv, est }) => (
                      <td key={srv.id}>
                        {est.amount !== null ? (
                          <>
                            <strong>{formatINR(est.amount)}</strong>
                            <div className="ek-caption text-muted">{est.basis}</div>
                            {lowestAmount !== null && est.amount === lowestAmount && (
                              <span className="ek-compare-best">Lowest cost</span>
                            )}
                          </>
                        ) : (
                          <span className="text-muted">{est.basis}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Cost per guest</th>
                    {compareRows.map(({ srv, est }) => (
                      <td key={srv.id}>
                        {est.amount !== null && guestsNum > 0
                          ? formatINR(Math.round(est.amount / guestsNum))
                          : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Compared with the cheapest</th>
                    {compareRows.map(({ srv, est }) => {
                      if (est.amount === null || lowestAmount === null) return <td key={srv.id}>—</td>;
                      const diff = est.amount - lowestAmount;
                      return (
                        <td key={srv.id}>
                          {diff === 0
                            ? "Cheapest"
                            : `+${formatINR(diff)}${lowestAmount > 0 ? ` (+${Math.round((diff / lowestAmount) * 100)}%)` : ""}`}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">Share of budget</th>
                    {compareRows.map(({ srv, est }) => (
                      <td key={srv.id}>
                        {est.amount !== null && budgetTarget > 0
                          ? `${Math.round((est.amount / budgetTarget) * 100)}%`
                          : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Budget left if chosen</th>
                    {compareRows.map(({ srv, est, left }) => {
                      if (est.amount === null || left === null) return <td key={srv.id}>—</td>;
                      const after = left - est.amount;
                      return (
                        <td
                          key={srv.id}
                          style={{ color: after >= 0 ? "var(--success)" : "var(--error)", fontWeight: 600 }}
                        >
                          {after >= 0 ? formatINR(after) : `Over by ${formatINR(-after)}`}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">Rating</th>
                    {compareRows.map(({ srv }) => {
                      const r = Number(srv.rating_average ?? 0);
                      return (
                        <td key={srv.id}>
                          {srv.rating_average != null ? (
                            <>
                              ★ {r.toFixed(1)} ({srv.rating_count ?? 0} reviews)
                              {topRating > 0 && r === topRating && compareList.length > 1 && (
                                <div><span className="ek-compare-best">Top rated</span></div>
                              )}
                            </>
                          ) : (
                            <span className="text-muted">No reviews yet</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">Based in</th>
                    {compareRows.map(({ srv }) => (
                      <td key={srv.id}>{srv.supplier_city || "India"}</td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Details</th>
                    {compareRows.map(({ srv }) => (
                      <td key={srv.id}>
                        <Link to={`/services/${srv.id}`} target="_blank" rel="noreferrer">
                          View full listing ↗
                        </Link>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Choose one and remove the other compared listings</th>
                    {compareRows.map(({ srv }) => {
                      const added = items.some((x) => x.listingId === srv.id);
                      return (
                        <td key={srv.id}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              for (const item of items) {
                                if (item.listingId !== srv.id && compareList.some(option => option.id === item.listingId)) {
                                  removeItem(item.id);
                                }
                              }
                              if (!added) addListingToPackage(srv);
                              else showToast(`Kept ${srv.title} in your package`, { tone: "success" });
                              compareCategory(null);
                              setCompareOpen(false);
                              setCompareList([]);
                            }}
                          >
                            Choose this supplier
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={leaveConfirmOpen}
        title="Leave Package Builder?"
        message="Your draft package is saved locally in this browser."
        confirmLabel="Leave Builder"
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          navigate("/services");
        }}
        onCancel={() => setLeaveConfirmOpen(false)}
      />
    </div>
  );
}

export default PackageBuilderPage;
