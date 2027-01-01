import LocationFields from "../../components/website/LocationFields";
import planningHeroImg from "../../assets/hero-planning-generated.png";
import SearchableSelect from "../../components/ui/SearchableSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { firstUnavailable, listingFields, matchDraftItems, rankedListings } from "../../lib/requestItems";
import { sampleImage } from "../../lib/serviceImage";

import { ApiError, extractFieldErrors } from "../../api/client";
import { describeTiming, periodAt, periods, readRequestNotes, requestNotes } from "../../lib/eventTiming";
import {
  addCustomerRequestItem,
  createCustomerRequest,
  createSubmissionFeeOrder,
  fetchBrowseCategories,
  fetchBrowseListingDetail,
  fetchCatalogCategories,
  fetchEventTypes,
  fetchVenueTypes,
  fetchStates,
  formatINR,
  formatPriceUnit,
  getCustomerRequestDetail,
  removeCustomerRequestItem,
  searchBrowseListings,
  submitCustomerRequest,
  updateCustomerRequest,
  updateCustomerRequestItem,
  verifySubmissionFeePayment,
  type CategoryItem,
  type CustomerRequestDetail,
  type EventTypeItem,
  type VenueTypeItem,
  type PublicListingCard,
  type PublicListingDetail,
  type StateItem,
} from "../../api/platform";
import {
  Breadcrumbs,
  ConfirmModal,
  StatusBadge,
  Stepper,
} from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";
import { decodeListingId, encodeListingId } from "../../lib/urlId";

/**
 * Package builder in 3 short steps:
 *   1. Event   - only what a supplier needs: type, date, guests, pincode, city (+ optional budget)
 *   2. Services - pick vendors by category
 *   3. Review  - check and send
 *
 * Optional extras (venue name, venue type, street address, landmark, notes) are no longer asked.
 * If a saved draft already has them they are kept and sent back unchanged.
 */
type PkgServiceEntry = {
  category?: string;
  details?: string;
  price?: string | number;
  price_unit?: string;
  selected?: boolean;
};

function getItemPackageServices(item: unknown): PkgServiceEntry[] | undefined {
  const row = item as {
    selected_package_services?: PkgServiceEntry[];
    selectedPackageServices?: PkgServiceEntry[];
  };
  return row.selected_package_services ?? row.selectedPackageServices;
}

const MAX_GUESTS = 100000;
const MAX_BUDGET = 9999999999;
// Item quantity is limited to 1 - 1000 by the backend.
const MAX_ITEM_QTY = 1000;
const LISTING_PAGE_SIZE = 20;

const STARTER_TEMPLATES = [
  {
    id: "wedding",
    icon: "💒",
    title: "Mangal Karyalay Wedding",
    eventKeyword: "marriage",
    guests: "250",
    budget: "350000",
    period: "Full day",
    subtitle: "250 guests · ₹3,50,000 budget",
  },
  {
    id: "haldi",
    icon: "🌼",
    title: "Intimate Haldi & Mehendi",
    eventKeyword: "engagement",
    guests: "80",
    budget: "75000",
    period: "Morning",
    subtitle: "80 guests · ₹75,000 budget",
  },
  {
    id: "birthday",
    icon: "🎂",
    title: "Birthday / Naming Ceremony",
    eventKeyword: "birthday",
    guests: "100",
    budget: "50000",
    period: "Evening",
    subtitle: "100 guests · ₹50,000 budget",
  },
  {
    id: "corporate",
    icon: "✨",
    title: "Reception / Corporate Gala",
    eventKeyword: "corporate",
    guests: "150",
    budget: "200000",
    period: "Night",
    subtitle: "150 guests · ₹2,00,000 budget",
  },
] as const;

const MUHURAT_DATES = [
  { date: "2026-12-20", label: "20 Dec" },
  { date: "2026-12-24", label: "24 Dec" },
  { date: "2026-12-27", label: "27 Dec" },
  { date: "2027-01-18", label: "18 Jan" },
  { date: "2027-01-22", label: "22 Jan" },
  { date: "2027-02-05", label: "5 Feb" },
  { date: "2027-02-14", label: "14 Feb" },
  { date: "2027-02-19", label: "19 Feb" },
  { date: "2027-03-04", label: "4 Mar" },
];

const BUDGET_PALETTE = ["#a61b58", "#d4a853", "#2b6cb0", "#16a34a", "#7c3aed", "#ea580c"];

type ListingSort = "best_fit" | "price_low" | "price_high";

/** "best_fit" is UI-only: fetch cheapest first, then order by the cost for the customer's guests. */
function apiSort(sort: ListingSort): "price_low" | "price_high" {
  return sort === "price_high" ? "price_high" : "price_low";
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** The event date must be after today, so the earliest date is tomorrow. */
function minEventDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

type CostEstimate = { amount: number | null; basis: string };

function estimateListingCost(listing: PublicListingCard, guests: number): CostEstimate {
  const price = Number(listing.price) || 0;
  switch (listing.price_unit) {
    case "PER_PLATE": {
      if (guests < 1) return { amount: null, basis: "Add your guest count to see the total" };
      const plates = Math.min(guests, MAX_ITEM_QTY);
      return {
        amount: price * plates,
        basis: `${plates.toLocaleString("en-IN")} plates × ${formatINR(price)}`,
      };
    }
    case "PER_EVENT":
      return { amount: price, basis: "Flat price for the event" };
    case "PER_PACKAGE":
      return { amount: price, basis: "Flat package price" };
    case "PER_DAY":
      return { amount: null, basis: "Price per day" };
    default:
      return { amount: null, basis: "Price per hour" };
  }
}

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

/** Typed or stepped quantity. The typed value is saved on blur / Enter, so typing "12" never saves "1". */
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
    <div className="pb-qty">
      <button type="button" aria-label={`Decrease ${label}`} disabled={value <= 1} onClick={() => onCommit(value - 1)}>
        −
      </button>
      <input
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
      <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onCommit(value + 1)}>
        +
      </button>
      <span className="ek-caption text-muted">{label}</span>
    </div>
  );
}

export function PackageBuilderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const draftIdParam = searchParams.get("draftId");
  const { user, location, ownBusinessName } = useAuth();
  const {
    items,
    details,
    estimatedTotal,
    addItem,
    replaceItems,
    updateItemQuantity,
    removeItem,
    updateDetails,
    clearPackage,
    showToast,
  } = usePackage();

  const [step, setStep] = useState(0);
  const [eventSubStep, setEventSubStep] = useState<0 | 1>(0);
  const [, setReviewBack] = useState(0);
  const [editingDraftId, setEditingDraftId] = useState<number | null>(
    draftIdParam ? decodeListingId(draftIdParam) || null : null,
  );
  const [showPostSubmit, setShowPostSubmit] = useState(
    () => !draftIdParam && localStorage.getItem("ek_last_submitted_ok") === "1",
  );
  useEffect(() => {
    if (items.length > 0 && showPostSubmit) {
      localStorage.removeItem("ek_last_submitted_ok");
      setShowPostSubmit(false);
    }
  }, [items.length, showPostSubmit]);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [serviceSearch, setServiceSearch] = useState("");
  const [activeCategoryTab, setActiveCategoryTab] = useState<number | null>(null);
  const [packagesOnly, setPackagesOnly] = useState(false);
  const [detailModalListing, setDetailModalListing] = useState<PublicListingCard | null>(null);
  const [listingSort, setListingSort] = useState<ListingSort>("best_fit");
  const [onlyEventMatch, setOnlyEventMatch] = useState(true);
  const summaryDialog = useRef<HTMLDialogElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [sendBlockers, setSendBlockers] = useState<Array<{ label: string; action?: () => void; actionLabel?: string }>>([]);
  const [isOtherEventType, setIsOtherEventType] = useState(false);
  const [customEventType, setCustomEventType] = useState("");
  const [detailCard, setDetailCard] = useState<{
    srv: PublicListingCard;
    est: { amount: number | null; basis: string };
    left: number | null;
  } | null>(null);
  const [detailData, setDetailData] = useState<PublicListingDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function openListingDetail(
    srv: PublicListingCard,
    est: { amount: number | null; basis: string },
    left: number | null,
  ) {
    setDetailCard({ srv, est, left });
    setDetailData(null);
    setDetailLoading(true);
    try {
      const full = await fetchBrowseListingDetail({
        id: srv.id,
        state_id: details.stateId ? Number(details.stateId) : undefined,
        city_id: details.cityId ? Number(details.cityId) : undefined,
      });
      setDetailData(full);
    } catch {
      // Keep card summary visible if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  }
  const [attemptedStep0, setAttemptedStep0] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [, setVenueTypes] = useState<VenueTypeItem[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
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
  const [pincodeChecking, setPincodeChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionFeePrompt, setSubmissionFeePrompt] = useState("");
  const [pendingFeeRequestId, setPendingFeeRequestId] = useState<number | null>(null);
  const [feeCheckoutBusy, setFeeCheckoutBusy] = useState(false);
  const [successPopupOpen, setSuccessPopupOpen] = useState(false);
  const savingRequest = useRef(false);
  const [rejectedItem, setRejectedItem] = useState<{ id: string; backupId?: number } | null>(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedRequest, setSubmittedRequest] = useState<CustomerRequestDetail | null>(null);

  // Move the view to the progress bar on a step change, or to the first problem after an error.
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step && !formError) return;
    lastStep.current = step;
    const frame = requestAnimationFrame(() => {
      const target = formError
        ? (document.querySelector<HTMLElement>('.pb-form [aria-invalid="true"]:not(:disabled)') ??
          document.querySelector<HTMLElement>(".pb-alert"))
        : progressRef.current;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [step, formError]);

  // Keep inline guidance and surface the same problem in the site-wide popup.
  useEffect(() => {
    if (formError) showToast(formError, { tone: "error" });
  }, [formError, showToast]);
  useEffect(() => {
    if (catalogError) showToast(catalogError, { tone: "error" });
  }, [catalogError, showToast]);
  useEffect(() => {
    if (listingError) showToast(listingError, { tone: "error" });
  }, [listingError, showToast]);

  const minDate = minEventDate();
  const guestsNum = parseInt(details.guestCount, 10) || 0;
  const budgetTarget = Number(details.budget) || 0;

  const eventLabel = (isOtherEventType ? customEventType.trim() : details.eventTypeName) || "your event";
  const categories = placeCategories.length > 0 ? placeCategories : allCategories;

  // ---------------------------------------------------------------------------
  // Event details needed for review. Drafts may omit the time of day.
  // ---------------------------------------------------------------------------
  const step0Errors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (isOtherEventType) {
      if (!customEventType.trim()) errs.eventType = "Enter your event type.";
    } else if (!details.eventTypeId) {
      errs.eventType = "Select the type of event.";
    }
    if (!details.eventDate) errs.eventDate = "Choose your event date.";
    else if (details.eventDate < minDate) errs.eventDate = "Choose a date after today.";
    // Time of day is optional
    if (details.startTime && details.startTime === details.endTime) {
      errs.endTime = "Choose a different end time or leave it blank.";
    }
    if (!/^\d+$/.test(details.guestCount) || guestsNum < 1) {
      errs.guests = "Enter how many guests are coming.";
    } else if (guestsNum > MAX_GUESTS) {
      errs.guests = `Guests cannot be more than ${MAX_GUESTS.toLocaleString("en-IN")}.`;
    }
    if (details.budget.trim() !== "") {
      if (!/^\d+(\.\d{1,2})?$/.test(details.budget.trim())) errs.budget = "Enter the budget in rupees, numbers only.";
      else if (Number(details.budget) > MAX_BUDGET) errs.budget = "That budget is too large.";
    }
    if (details.venuePincode && !/^[1-9]\d{5}$/.test(details.venuePincode)) {
      errs.pincode = "Enter a valid 6-digit pincode.";
    }
    if (!details.stateId) errs.state = "Select a state.";
    if (!details.cityId) errs.city = "Select a city.";
    return errs;
  }, [
    details.eventTypeId,
    isOtherEventType,
    customEventType,
    details.eventDate,
    details.period,
    details.startTime,
    details.endTime,
    details.guestCount,
    details.budget,
    details.venuePincode,
    details.stateId,
    details.cityId,
    guestsNum,
    minDate,
  ]);

  const touch = (key: string) => setTouched((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  const shownErr = (key: string): string | undefined =>
    attemptedStep0 || touched[key] ? step0Errors[key] : undefined;

  // ---------------------------------------------------------------------------
  // Catalog loading
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    setCatalogError("");
    // Optional venue choices must not delay the required event and location fields.
    fetchVenueTypes().then(types => {
      if (active) setVenueTypes(types);
    }).catch(() => {
      if (active) setVenueTypes([]);
    });
    Promise.allSettled([fetchEventTypes(), fetchStates(), fetchCatalogCategories()]).then(
      ([evRes, stRes, catRes]) => {
        if (!active) return;
        setCatalogLoading(false);
        if (evRes.status === "rejected" || stRes.status === "rejected" || catRes.status === "rejected") {
          setCatalogError("Some options could not be loaded. Please try again.");
        }
        if (evRes.status === "fulfilled" && Array.isArray(evRes.value)) {
          setEventTypes(evRes.value);
          if (!details.eventTypeId && evRes.value.length > 0) {
            const match = evRes.value.find(
              (e) => e.name.toLowerCase() === details.eventTypeName.toLowerCase(),
            );
            if (match) updateDetails({ eventTypeId: match.id, eventTypeName: match.name });
          }
        }
        if (stRes.status === "fulfilled" && Array.isArray(stRes.value)) setStates(stRes.value);
        if (catRes.status === "fulfilled" && Array.isArray(catRes.value)) setAllCategories(catRes.value);
      },
    );
    return () => {
      active = false;
    };
  }, [catalogAttempt]);

  // Category chips with live vendor counts for the chosen place.
  useEffect(() => {
    let active = true;
    fetchBrowseCategories({})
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

  // Use the city chosen in the site header when the builder has none yet.
  useEffect(() => {
    if (!details.cityId && (location.state_id || location.city_id)) {
      updateDetails({
        ...(location.state_id ? { stateId: location.state_id } : {}),
        ...(location.city_id ? { cityId: location.city_id } : {}),
        ...(location.city_name ? { cityName: location.city_name } : {}),
      });
    }
  }, [location.state_id, location.city_id, location.city_name]);


  // ---------------------------------------------------------------------------
  // Live vendor search. A vendor is listed only if it is approved, serves the chosen city,
  // and (while "only vendors for my event" is on) is tagged for the chosen event type.
  // ---------------------------------------------------------------------------
  function listingQuery(page: number) {
    return {
      ...(activeCategoryTab ? { category_id: activeCategoryTab } : {}),
      ...(packagesOnly ? { is_package: true } : {}),
      ...(!packagesOnly && onlyEventMatch && !serviceSearch.trim() && !isOtherEventType && details.eventTypeId ? { event_type_id: Number(details.eventTypeId) } : {}),
      ...(serviceSearch.trim() ? { search: serviceSearch.trim() } : {}),
      sort: apiSort(listingSort),
      page,
      page_size: LISTING_PAGE_SIZE,
    };
  }

  useEffect(() => {
    if (step !== 1) return;
    let active = true;
    listingVersion.current += 1;
    setLoadingServices(true);
    setLoadingMore(false);
    setListingError("");
    searchBrowseListings(listingQuery(1))
      .then((res) => {
        if (!active) return;
        const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
        setCatalogListings(
          (res.results ?? []).filter(
            (row) => !ownBiz || row.business_name.trim().toLowerCase() !== ownBiz,
          ),
        );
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
    packagesOnly,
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
      const res = await searchBrowseListings(listingQuery(next));
      if (version !== listingVersion.current) return;
      const rows = res.results ?? [];
      const ownBiz = ownBusinessName?.trim().toLowerCase() || "";
      setCatalogListings((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [
          ...prev,
          ...rows.filter(
            (x) => !seen.has(x.id) && (!ownBiz || (x.business_name || "").trim().toLowerCase() !== ownBiz),
          ),
        ];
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

  // Resume a saved draft (?draftId=). Hidden extras are loaded too so they are not lost on save.
  useEffect(() => {
    if (!draftIdParam || !user) return;
    const id = decodeListingId(draftIdParam);
    if (!Number.isFinite(id) || id <= 0) return;
    if (/^\d+$/.test(draftIdParam)) {
      const next = new URLSearchParams(searchParams);
      next.set("draftId", encodeListingId(id));
      navigate(`/package-builder?${next.toString()}`, { replace: true });
    }

    let active = true;
    getCustomerRequestDetail(id)
      .then((det) => {
        if (!active) return;
        setEditingDraftId(det.id);
        replaceItems(det.items.map(item => {
          const [listing, ...backups] = rankedListings(item);
          return {
            id: listing ? 'listing-' + listing.id : 'draft-' + item.id,
            listingId: listing?.id,
            backups,
            title: listing?.title ?? "Choose a supplier",
            supplierName: item.supplier_preferences?.find(p => p.listing.id === listing?.id)?.business_name ?? "",
            city: det.city.name,
            categoryId: item.category.id,
            categoryName: item.category.name,
            price: Number(listing?.price ?? 0),
            priceUnit: listing?.price_unit ?? "PER_EVENT",
            quantity: item.quantity,
            notes: item.notes,
          };
        }));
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
          budget: det.budget ? String(Math.round(Number(det.budget))) : "",
          ...readRequestNotes(det.notes ?? ""),
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [draftIdParam, user, replaceItems]);

  // Per-plate services follow the guest count.
  useEffect(() => {
    if (guestsNum < 1) return;
    const target = Math.min(MAX_ITEM_QTY, guestsNum);
    for (const it of items) {
      if (it.priceUnit === "PER_PLATE" && it.quantity !== target) {
        updateItemQuantity(it.id, target - it.quantity);
      }
    }
  }, [guestsNum, items]);


  function clearPincodeError() {
    setFieldErrors((previous) => {
      if (!previous.venue_pincode) return previous;
      const { venue_pincode: _pincode, ...remaining } = previous;
      return remaining;
    });
  }

  function hasBasicEventErrors(): boolean {
    return Boolean(step0Errors.eventType || step0Errors.eventDate || step0Errors.guests || step0Errors.period || step0Errors.endTime);
  }

  function goToLocationStep() {
    setFormError("");
    if (hasBasicEventErrors()) {
      setAttemptedStep0(true);
      const exactErrors = [
        step0Errors.eventType,
        step0Errors.eventDate,
        step0Errors.guests,
        step0Errors.period,
        step0Errors.endTime,
      ].filter(Boolean);
      setFormError(exactErrors.length > 0 ? exactErrors.join(" • ") : "Please complete the required event fields.");
      setEventSubStep(0);
      setStep(0);
      return;
    }
    setAttemptedStep0(false);
    setEventSubStep(1);
    setStep(0);
  }

  function validateMove(target: number): boolean {
    setFormError("");
    if (target >= 2 && (pincodeChecking || Object.keys(step0Errors).length > 0)) {
      setAttemptedStep0(true);
      setFormError(
        pincodeChecking
          ? "Checking your pincode. Please try again in a moment."
          : "Complete the highlighted event details first.",
      );
      setEventSubStep(hasBasicEventErrors() ? 0 : 1);
      setStep(0);
      return false;
    }
    if (target >= 2 && items.length === 0) {
      setFormError("Add a vendor before reviewing.");
      setStep(1);
      return false;
    }
    return true;
  }

  function goStep(target: number) {
    if (target > step && !validateMove(target)) return;
    setFormError("");
    setRejectedItem(null);
    if (target !== step) setTermsAccepted(false);
    if (target === 2 && step !== 2) setReviewBack(step);
    setStep(target);
  }

  function browseCategory(categoryId: number | null) {
    if (step !== 1 || activeCategoryTab !== categoryId || serviceSearch) {
      listingVersion.current += 1;
      setCatalogListings([]);
      setListingError("");
      setHasMoreListings(false);
      setLoadingServices(true);
    }
    setPackagesOnly(false);
    setActiveCategoryTab(categoryId);
    setServiceSearch("");
    setFormError("");
    setStep(1);
  }

  // Vendor cards: estimated cost for this customer and what is left of the budget.
  const shownListings = useMemo(() => {
    const rows = catalogListings.map((srv) => ({
      srv,
      est: estimateListingCost(srv, guestsNum),
      left:
        budgetTarget > 0
          ? budgetTarget -
            estimatedTotal +
            items
              .filter((item) => item.listingId === srv.id)
              .reduce((sum, item) => sum + item.price * item.quantity, 0)
          : null,
    }));
    if (listingSort === "best_fit") {
      return [...rows].sort((a, b) => {
        if (a.est.amount === null && b.est.amount === null) return 0;
        if (a.est.amount === null) return 1;
        if (b.est.amount === null) return -1;
        return a.est.amount - b.est.amount;
      });
    }
    return rows;
  }, [catalogListings, guestsNum, budgetTarget, listingSort, items, estimatedTotal]);

  // ---------------------------------------------------------------------------
  // Package actions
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

  function setItemQuantity(item: (typeof items)[number], next: number) {
    if (next === item.quantity) return;
    setTermsAccepted(false);
    updateItemQuantity(item.id, next - item.quantity);
  }

  function preferences(item: typeof items[number]) {
    return item.listingId ? [...new Set([item.listingId, ...(item.backups ?? []).map(b => b.id)])] : undefined;
  }

  async function persistRequestOnBackend(submitImmediately: boolean) {
    if (savingRequest.current) return;
    setFormError("");
    setFieldErrors({});

    if (!user) {
      setFormError("Sign in or register first to save or send your request.");
      return;
    }
    if (pincodeChecking || Object.keys(step0Errors).some(key => submitImmediately || key !== "period")) {
      setAttemptedStep0(true);
      setFormError("Please fix the highlighted event details first.");
      setEventSubStep(hasBasicEventErrors() ? 0 : 1);
      setStep(0);
      return;
    }
    if (submitImmediately && !details.venuePincode.trim()) {
      setFieldErrors({ venue_pincode: "Add the venue pincode before sending." });
      setFormError("Add the venue pincode before sending.");
      setEventSubStep(1);
      setStep(0);
      return;
    }
    if ((submitImmediately && items.length === 0) || items.length > 30) {
      setFormError(
        items.length > 30 ? "A request can include up to 30 services." : "Add at least one service before sending.",
      );
      setStep(1);
      return;
    }
    if (submitImmediately && !termsAccepted) {
      setFormError("Please confirm your event details before sending.");
      return;
    }

    let savingItem: typeof items[number] | undefined;
    setRejectedItem(null);
    savingRequest.current = true;
    setSubmitting(true);
    setSubmissionFeePrompt("");
    try {
      const unavailable = await firstUnavailable(items, Number(details.cityId), async id => {
        try {
          return await fetchBrowseListingDetail({ id });
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) return null;
          // A failed public lookup must not prevent the authenticated API from validating.
          return undefined;
        }
      });
      if (unavailable) {
        const { item, backup, cities } = unavailable;
        setRejectedItem({ id: item.id, backupId: backup?.id });
        const label = backup ? "Backup: " + backup.title : [item.title, item.supplierName].filter(Boolean).join(" - ");
        const area = cities.length ? " Service cities include " + cities.slice(0, 3).map(c => c.name).join(", ") + "." : "";
        setFormError(label + " is unavailable in " + (details.cityName || "the event city") + "." + area);
        return;
      }

      const otherItem = eventTypes.find((item) => /^others?$/i.test(item.name.trim()));
      const resolvedEventTypeId = isOtherEventType
        ? Number(otherItem?.id ?? eventTypes[0]?.id ?? details.eventTypeId)
        : Number(details.eventTypeId);
      const customTypeLine = isOtherEventType && customEventType.trim()
        ? `Custom event type: ${customEventType.trim()}`
        : "";
      const combinedNotes = [requestNotes(details), customTypeLine].filter(Boolean).join("\n");

      const payload = {
        event_type_id: resolvedEventTypeId,
        event_date: details.eventDate,
        city_id: Number(details.cityId),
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
        notes: combinedNotes,
      };

      let working = editingDraftId
        ? await updateCustomerRequest({ id: editingDraftId, ...payload })
        : await createCustomerRequest(payload);
      setEditingDraftId(working.id);

      const { pairs, remaining } = matchDraftItems(working.items, items);
      const additions: typeof items = [];
      for (const { item, existing } of pairs) {
        if (!existing) {
          additions.push(item);
          continue;
        }
        const notes = item.notes?.trim() ?? "";
        const ids = preferences(item);
        const rankingChanged = ids && ids.join() !== rankedListings(existing).map(listing => listing.id).join();
        if (rankingChanged || existing.quantity !== item.quantity || (existing.notes ?? "") !== notes) {
          savingItem = item;
          working = await updateCustomerRequestItem({
            id: existing.id, ...listingFields(ids), quantity: item.quantity, notes,
          });
        }
      }

      savingItem = undefined;
      while (working.items.length + additions.length > 30 && remaining.length) {
        working = await removeCustomerRequestItem(remaining.pop()!.id);
      }
      for (const item of additions) {
        savingItem = item;
        working = await addCustomerRequestItem({
          request_id: working.id,
          category_id: item.categoryId,
          ...listingFields(preferences(item)),
          quantity: Math.min(MAX_ITEM_QTY, Math.max(1, item.quantity)),
          notes: item.notes?.trim() ?? "",
          ...((item as { selected_package_services?: unknown[] }).selected_package_services?.length
            ? { selected_package_services: (item as { selected_package_services?: never[] }).selected_package_services }
            : {}),
        });
      }
      savingItem = undefined;
      for (const existing of remaining) {
        working = await removeCustomerRequestItem(existing.id);
      }

      const finalReq = submitImmediately
        ? await (() => {
            setPendingFeeRequestId(working.id);
            return submitCustomerRequest(working.id);
          })()
        : working;

      clearPackage();
      setSubmittedRequest(finalReq);
      setSuccessPopupOpen(true);
      if (submitImmediately) {
        localStorage.setItem("ek_last_submitted_ok", "1");
        setShowPostSubmit(true);
      }
      showToast(
        submitImmediately ? "Your request has been sent!" : "Draft saved to your account.",
        { tone: "success" },
      );
    } catch (err) {
      const errors = extractFieldErrors(err);
      const listingError = errors.preferred_listing_id || errors.preferred_listing_ids;
      if (savingItem && listingError) {
        setRejectedItem({ id: savingItem.id });
        setFormError([savingItem.title, savingItem.supplierName, listingError].filter(Boolean).join(" - "));
        return;
      }
      setFieldErrors(errors);
      if (errors.submission_fee) {
        setSubmissionFeePrompt(errors.submission_fee);
        setFormError(errors.submission_fee);
        return;
      }
      const firstFieldMsg = Object.values(errors).find((v) => typeof v === "string" && v.trim());
      setFormError(
        firstFieldMsg ||
          (err instanceof Error && err.message ? err.message : "Something went wrong while saving your request. Please check your details and try again."),
      );
    } finally {
      savingRequest.current = false;
      setSubmitting(false);
    }
  }

  async function startSubmissionFeeRazorpay() {
    if (!pendingFeeRequestId || feeCheckoutBusy) return;
    setFeeCheckoutBusy(true);
    try {
      const RazorpayCtor = (window as unknown as {
        Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
      }).Razorpay;
      if (typeof RazorpayCtor !== "function") {
        throw new Error("Could not load Razorpay. Check your connection and try again.");
      }
      const order = await createSubmissionFeeOrder(pendingFeeRequestId);
      const checkout = new RazorpayCtor({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        order_id: order.order_id,
        name: "Event Karya",
        description: "Event Request Submission Fee (₹100)",
        modal: {
          ondismiss: () => {
            setFeeCheckoutBusy(false);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await verifySubmissionFeePayment({
              id: pendingFeeRequestId,
              ...response,
            });
            const finalReq = await submitCustomerRequest(pendingFeeRequestId);
            clearPackage();
            setFormError("");
            setSubmissionFeePrompt("");
            setPendingFeeRequestId(null);
            setSubmittedRequest(finalReq);
            setSuccessPopupOpen(true);
            showToast("₹100 fee paid and your request has been sent!", { tone: "success" });
          } catch (err) {
            setFormError(err instanceof Error ? err.message : "Could not verify payment. Please try again.");
          } finally {
            setFeeCheckoutBusy(false);
          }
        },
      });
      checkout.open();
    } catch (err) {
      setFeeCheckoutBusy(false);
      setFormError(err instanceof Error ? err.message : "Could not start Razorpay checkout.");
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
      submittedRequest.notes || "",
      [submittedRequest.venue_type?.name, submittedRequest.venue, submittedRequest.venue_address, submittedRequest.landmark].filter(Boolean).join(", "),
      `City: ${submittedRequest.city.name}, ${submittedRequest.city.state}`,
      `Pincode: ${submittedRequest.venue_pincode || "N/A"}`,
      `Guests: ${submittedRequest.guest_count ?? "N/A"}`,
      `Budget: ${submittedRequest.budget ? formatINR(submittedRequest.budget) : "N/A"}`,
      `Estimated Preferred Listings Total: ${submittedRequest.estimated_total ? formatINR(submittedRequest.estimated_total) : "0"}`,
      `Services:`,
      ...submittedRequest.items.map(
        (s) => `- ${s.category.name}${s.preferred_listing ? `: ${s.preferred_listing.title}` : ""} (qty ${s.quantity})`,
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

  // ---------------------------------------------------------------------------
  // Done screen
  // ---------------------------------------------------------------------------
  if (submittedRequest) {
    const isDraft = submittedRequest.status === "DRAFT";
    return (
      <div className="container ek-page" style={{ maxWidth: "46rem" }}>
        {successPopupOpen && createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Submission confirmation"
            onClick={() => setSuccessPopupOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(15, 23, 42, 0.6)",
              display: "grid",
              placeItems: "center",
              padding: "1rem",
            }}
          >
            <div
              className="card"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(92vw, 26rem)",
                padding: "1.5rem",
                borderRadius: "16px",
                textAlign: "center",
                display: "grid",
                gap: "0.85rem",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  justifySelf: "center",
                  width: "3.25rem",
                  height: "3.25rem",
                  borderRadius: "999px",
                  background: "var(--success)",
                  color: "#fff",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "1.5rem",
                  fontWeight: 800,
                }}
              >
                ✓
              </span>
              <h3 style={{ margin: 0 }}>
                {isDraft ? `Draft #${submittedRequest.id} Saved!` : `Request #${submittedRequest.id} Successfully Submitted!`}
              </h3>
              <p className="ek-small text-muted" style={{ margin: 0 }}>
                {isDraft
                  ? "Your draft has been saved to your account."
                  : "Your event request has been submitted and suppliers have been notified."}
              </p>
              <div style={{ display: "flex", gap: "0.5rem", justifyContent: "center" }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSuccessPopupOpen(false)}>
                  View Summary
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/customer/requests/${submittedRequest.id}`)}>
                  Track Request →
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
        <section
          className="card"
          style={{
            textAlign: "center",
            display: "grid",
            gap: "1.1rem",
            borderTop: "5px solid var(--success)",
            background: "linear-gradient(180deg, var(--success-bg) 0%, var(--surface) 22%)",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              justifySelf: "center",
              width: "4rem",
              height: "4rem",
              borderRadius: "999px",
              background: "var(--success)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
              fontSize: "2rem",
              fontWeight: 800,
            }}
          >
            ✓
          </span>

          <div>
            <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
              {isDraft ? `Draft #${submittedRequest.id} saved` : `Request #${submittedRequest.id} sent`}
            </h1>
            <p className="text-muted" style={{ margin: "0.4rem auto 0", maxWidth: "44ch" }}>
              {isDraft
                ? "Find it under My Requests. Edit or send it whenever you are ready."
                : "Your first choices have been contacted. Review replies in My Requests."}
            </p>
          </div>

          <div className="card" style={{ textAlign: "left", background: "var(--soft)", display: "grid", gap: "0.6rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
              <strong>Request #{submittedRequest.id}</strong>
              <StatusBadge status={submittedRequest.status} />
            </div>
            <div className="ek-small" style={{ display: "grid", gap: "0.3rem" }}>
              <div>
                <span className="text-muted">Event: </span>
                <strong>{submittedRequest.event_type?.name || details.eventTypeName || "Event"}</strong> on <strong>{submittedRequest.event_date || details.eventDate}</strong>
                {submittedRequest.notes && <div style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{submittedRequest.notes}</div>}
              </div>
              <div>
                <span className="text-muted">City: </span>
                <strong>
                  {[submittedRequest.city?.name || details.cityName, submittedRequest.city?.state_code].filter(Boolean).join(", ") || "Not specified"}
                </strong>
                {submittedRequest.guest_count ? (
                  <>
                    {" "}
                    · <strong>{submittedRequest.guest_count}</strong> guests
                  </>
                ) : null}
              </div>
              {submittedRequest.budget && (
                <div>
                  <span className="text-muted">Budget: </span>
                  <strong>{formatINR(submittedRequest.budget)}</strong>
                </div>
              )}
              <div>
                <span className="text-muted">Services ({(submittedRequest.items ?? []).length}): </span>
                {(submittedRequest.items ?? [])
                  .map((it) => `${it.category?.name || "Service"}${it.preferred_listing ? ` (${it.preferred_listing.title})` : ""}`)
                  .join(", ")}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.65rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" onClick={() => navigate(`/customer/requests/${submittedRequest.id}`)}>
              Track request
            </button>
            <button type="button" className="btn btn-secondary" onClick={downloadSummary}>
              Download summary
            </button>
            <Link className="btn btn-ghost" to="/">
              Back to home
            </Link>
          </div>
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Derived values for rendering
  // ---------------------------------------------------------------------------
  const hasServices = items.length > 0;
  const nextStep = 2;
  const steps = ["Event & Timing", "Location & Budget", "Review & Send"];
  const visibleStep = step === 0 ? eventSubStep : 2;
  const completedMilestones = [
    Boolean(isOtherEventType ? customEventType.trim() : details.eventTypeId),
    Boolean(details.eventDate && details.eventDate >= minDate),
    guestsNum >= 1,
    Boolean(details.stateId && details.cityId),
    /^[1-9]\d{5}$/.test(details.venuePincode.trim()),
    termsAccepted,
  ].filter(Boolean).length;
  const progressPct = Math.round((completedMilestones / 6) * 100);
  const budgetStatus =
    budgetTarget === 0
      ? null
      : estimatedTotal <= budgetTarget * 0.9
        ? { tone: "alert-success", msg: `Under budget by ${formatINR(budgetTarget - estimatedTotal)}.` }
        : estimatedTotal <= budgetTarget * 1.1
          ? { tone: "alert-warn", msg: "Close to your budget." }
          : { tone: "alert-error", msg: `Over budget by ${formatINR(estimatedTotal - budgetTarget)}.` };

  const chosenCategoryIds = new Set(items.map((i) => i.categoryId));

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

  const summary = (
    <>
      <div className="pb-sum-head">
        <h3>Your package</h3>
        <span
          className="badge"
          style={{
            background: "color-mix(in srgb, var(--primary) 12%, transparent)",
            color: "var(--primary-dark, var(--primary))",
            fontWeight: 700,
            fontSize: "0.78rem",
            padding: "0.24rem 0.65rem",
          }}
        >
          {items.length} {items.length === 1 ? "service" : "services"}
        </span>
      </div>
      <div className="pb-sum-meta">
        {details.eventTypeName || "Event"} · {details.eventDate || "Pick a date"}
        {details.period && " · " + describeTiming(details)}
        {guestsNum > 0 ? ` · ${guestsNum.toLocaleString("en-IN")} guests` : ""}
      </div>

      {items.length === 0 ? (
        <div className="pb-empty">
          <strong>No services yet</strong>
          <p className="text-muted">Pick a vendor.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              summaryDialog.current?.close();
              browseCategory(null);
            }}
          >
            Browse services
          </button>
        </div>
      ) : (
        <div className="pb-sum-list">
          {items.map((item) => {
            const rawServices = getItemPackageServices(item);
            return (
            <div key={item.id} className="pb-sum-item">
              <div className="pb-sum-item-top">
                <span className="badge" style={{ width: "fit-content", fontSize: "0.68rem" }}>
                  {rawServices?.length ? "Package" : item.categoryName}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm pb-sum-remove"
                  aria-label={`Remove ${item.title}`}
                  onClick={() => {
                    setTermsAccepted(false);
                    removeItem(item.id);
                  }}
                >
                  ✕
                </button>
              </div>
              <div className="pb-sum-item-heading">
                <strong>{item.title}</strong>
                {item.supplierName && (
                  <span className="pb-sum-supplier">Supplier: {item.supplierName}</span>
                )}
              </div>
              {rawServices?.length ? (
                <div className="pb-sum-svcs">
                  {rawServices.map((svc, idx) => {
                    const isChecked = svc.selected !== false;
                    return (
                      <label
                        key={idx}
                        className={`pb-sum-svc-row${isChecked ? "" : " is-off"}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            const list = rawServices.map((s, sIdx) =>
                              sIdx === idx ? { ...s, selected: !isChecked } : s,
                            );
                            replaceItems(
                              items.map((row) =>
                                row.id === item.id
                                  ? { ...row, selected_package_services: list } as typeof row
                                  : row,
                              ),
                            );
                          }}
                        />
                        <span className="pb-sum-svc-body">
                          <span className="pb-sum-svc-line">
                            <strong>{svc.category}</strong>
                            {svc.price !== undefined && svc.price !== "" && (
                              <span className="pb-sum-svc-price">{formatINR(Number(svc.price) || 0)}</span>
                            )}
                          </span>
                          {svc.details ? (
                            <span className="pb-sum-svc-desc">{svc.details}</span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : null}
              {item.backups?.map((b, index) => (
                <div key={b.id} className="ek-caption text-muted">
                  Choice {index + 2} · {b.title}
                </div>
              ))}
              <div className="pb-sum-item-bottom">
                <span className="ek-caption text-muted">
                  {item.priceUnit === "PER_PLATE" ? `${item.quantity.toLocaleString("en-IN")} plates` : "Subtotal"}
                </span>
                <strong style={{ color: "var(--primary)", fontSize: "0.98rem" }}>
                  {(() => {
                    const rawPkg = getItemPackageServices(item);
                    const activePkg = rawPkg?.filter((s) => s.selected !== false);
                    if (activePkg && rawPkg?.length) {
                      const tot = activePkg.reduce((sum, s) => {
                        const up = Number(s.price) || 0;
                        const u = (s.price_unit || "").toUpperCase();
                        const perPlate = u === "PER_PLATE" || (!u && /cater/i.test(s.category || ""));
                        return sum + (perPlate && guestsNum > 0 ? up * guestsNum : up);
                      }, 0);
                      return formatINR(tot);
                    }
                    return item.price > 0 ? formatINR(item.price * item.quantity) : "Quote requested";
                  })()}
                </strong>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {items.some((item) => !item.price) && (
        <small className="text-muted">Services waiting for quotes are not in the total.</small>
      )}

      <div className="pb-sum-total">
        <div aria-live="polite" className="pb-sum-total-row">
          <span>Estimated total</span>
          <strong>
            {formatINR(
              items.reduce((sum, it) => {
                const rawPkg = getItemPackageServices(it);
                const activePkg = rawPkg?.filter((s) => s.selected !== false);
                if (activePkg && rawPkg?.length) {
                  return (
                    sum +
                    activePkg.reduce((sSum, s) => {
                      const up = Number(s.price) || 0;
                      const u = (s.price_unit || "").toUpperCase();
                      const perPlate = u === "PER_PLATE" || (!u && /cater/i.test(s.category || ""));
                      return sSum + (perPlate && guestsNum > 0 ? up * guestsNum : up);
                    }, 0)
                  );
                }
                return sum + (it.price > 0 ? it.price * it.quantity : 0);
              }, 0),
            )}
          </strong>
        </div>
        {items.length > 0 && (() => {
          const byCat = new Map<string, number>();
          for (const it of items) {
            const rawPkg = getItemPackageServices(it);
            const pkgServices = rawPkg?.filter((s) => s.selected !== false);
            if (pkgServices && pkgServices.length > 0) {
              const hasPrices = pkgServices.some((s) => Number(s.price) > 0);
              if (hasPrices) {
                for (const s of pkgServices) {
                  const up = Number(s.price) || 0;
                  const u = (s.price_unit || "").toUpperCase();
                  const perPlate = u === "PER_PLATE" || (!u && /cater/i.test(s.category || ""));
                  const sAmt = perPlate && guestsNum > 0 ? up * guestsNum : up;
                  const cat = s.category || "Package";
                  if (sAmt > 0) byCat.set(cat, (byCat.get(cat) ?? 0) + sAmt);
                }
              } else {
                const amt = it.price > 0 ? it.price * it.quantity : 0;
                if (amt > 0) byCat.set("Package", (byCat.get("Package") ?? 0) + amt);
              }
            } else if (!rawPkg?.length) {
              const amt = it.price > 0 ? it.price * it.quantity : 0;
              if (amt > 0) byCat.set(it.categoryName, (byCat.get(it.categoryName) ?? 0) + amt);
            }
          }
          const entries = Array.from(byCat.entries());
          if (!entries.length) return null;
          return (
            <div style={{ display: "grid", gap: "0.4rem", marginTop: "0.35rem" }}>
              <div
                aria-label="Category budget breakdown"
                style={{
                  display: "flex",
                  height: "8px",
                  borderRadius: "999px",
                  overflow: "hidden",
                  background: "var(--surface-elevated, #f3edf0)",
                  gap: "2px",
                }}
              >
                {entries.map(([cat, amt], idx) => (
                  <div
                    key={cat}
                    title={`${cat}: ${formatINR(amt)} (${Math.round((amt / estimatedTotal) * 100)}%)`}
                    style={{
                      width: `${Math.max(4, (amt / estimatedTotal) * 100)}%`,
                      background: BUDGET_PALETTE[idx % BUDGET_PALETTE.length],
                    }}
                  />
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem 0.65rem" }}>
                {entries.map(([cat, amt], idx) => (
                  <span key={cat} className="ek-caption text-muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: BUDGET_PALETTE[idx % BUDGET_PALETTE.length] }} />
                    {cat} {Math.round((amt / estimatedTotal) * 100)}%
                  </span>
                ))}
              </div>
            </div>
          );
        })()}
        {budgetTarget > 0 && (
          <>
            <div className="pb-meter">
              <div
                style={{
                  width: `${Math.min(100, Math.round((estimatedTotal / budgetTarget) * 100))}%`,
                  background: estimatedTotal > budgetTarget ? "var(--error)" : "var(--success)",
                }}
              />
            </div>
            <div className="ek-caption text-muted">
              Budget {formatINR(budgetTarget)} ·{" "}
              {estimatedTotal <= budgetTarget
                ? `${formatINR(budgetTarget - estimatedTotal)} left`
                : `${formatINR(estimatedTotal - budgetTarget)} over`}
            </div>
          </>
        )}
      </div>
    </>
  );

  // ---------------------------------------------------------------------------
  // Page
  // ---------------------------------------------------------------------------
  return (
    <div className={`container ek-page pb-page${step === 0 ? " pb-step-event" : ""}`}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;600;700&display=swap" />
      <style>{`
        .pb-page { min-width: 0; padding-top: 0; }
        .pb-page > .ek-breadcrumbs { margin-top: 0; margin-bottom: .55rem; }
        .pb-page select,
        .pb-page input[type="text"],
        .pb-page input[type="date"],
        .pb-page input[type="search"] {
          width: 100%;
          min-width: 0;
          min-height: 46px;
          box-sizing: border-box;
          font-size: 16px; /* stops iOS from zooming in on focus */
        }
        .pb-page select {
          appearance: auto !important;
          background-image: none !important;
          padding: 11px 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background-color: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 16px;
          cursor: pointer;
        }
        .pb-page select:disabled { opacity: .65; cursor: not-allowed; }
        .pb-page select:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; }
        .pb-page [aria-invalid="true"] { border-color: var(--error); }

        .pb-head {
          position: relative;
          isolation: isolate;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
          min-height: 4.25rem;
          margin-bottom: .25rem;
          margin-inline: calc(-1 * clamp(12px, 2vw, 32px));
          margin-top: 0;
          padding: .35rem clamp(12px, 2vw, 32px) .45rem !important;
          border: none;
          border-radius: 0;
          background-image:
            linear-gradient(90deg, var(--page) 0%, color-mix(in srgb, var(--page) 78%, transparent) 42%, color-mix(in srgb, var(--page) 16%, transparent) 100%),
            linear-gradient(0deg, var(--page), transparent 62%),
            url("${planningHeroImg}");
          background-position: center, center, right center;
          background-size: cover;
          background-repeat: no-repeat;
          box-shadow: none;
        }
        .pb-head-copy { max-width: 48rem; min-width: 0; color: var(--text); }
        .pb-head .ek-breadcrumbs { margin: 0 0 .15rem; font-size: .8rem; }
        .pb-head-kicker { display: inline-flex; align-items: center; gap: .45rem; margin-bottom: .55rem; padding: .3rem .7rem; border: 1px solid rgba(177, 111, 39, .28); border-radius: 999px; background: rgba(255, 255, 255, .82); color: #80511f; font-size: .75rem; font-weight: 700; letter-spacing: .045em; text-transform: uppercase; }
        .pb-head-kicker::before { content: ""; width: .42rem; height: .42rem; border-radius: 50%; background: var(--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 14%, transparent); }
        .pb-head h1 { margin: 0; color: #261c27; font-size: clamp(1.35rem, 2.2vw, 1.75rem); line-height: 1.15; letter-spacing: -.03em; }
        .pb-head p { margin: .15rem 0 0; }
        .pb-head-description { max-width: 40rem; color: #514650; font-size: .86rem; line-height: 1.38; }
        .pb-head-progress { display: inline-flex; align-items: center; gap: .4rem; margin-top: .8rem !important; padding: .35rem .75rem; border: 1px solid rgba(85, 65, 64, .14); border-radius: 999px; background: rgba(255, 255, 255, .78); color: #554448; }
        .pb-leave-row { display: flex; justify-content: flex-end; margin: -.55rem 0 .65rem; }
        .pb-leave-action { min-height: 2rem; padding: .2rem .35rem; border: 0; background: transparent; color: var(--muted); box-shadow: none; }
        .pb-leave-action:hover { color: var(--primary-dark); text-decoration: underline; }

        .pb-progress {
          position: sticky;
          top: 4.5rem;
          z-index: 30;
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: .4rem .65rem;
          margin-bottom: .65rem;
          padding: .3rem .6rem !important;
          border-radius: 10px !important;
          background: color-mix(in srgb, var(--surface) 96%, transparent) !important;
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          box-shadow: 0 3px 12px rgba(17, 24, 39, .06);
          scroll-margin-top: 6rem;
          outline: none;
          overflow: hidden;
        }
        .pb-progress-top {
          order: 2;
          margin-left: auto;
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: .4rem;
          flex-shrink: 0;
        }
        .pb-progress-label {
          display: none;
        }
        .pb-progress .ek-stepper {
          order: 1;
          flex: 1 1 auto;
          min-width: 0;
          gap: .4rem !important;
        }
        .pb-progress .ek-step-pill {
          min-height: 1.75rem !important;
          padding: .15rem .55rem !important;
          font-size: .78rem !important;
        }
        .pb-bar {
          order: 3;
          flex: 0 0 100%;
          height: 3px;
          margin: .05rem -.6rem -.3rem;
          width: calc(100% + 1.2rem);
          border-radius: 0;
          background: var(--soft);
          overflow: hidden;
        }
        .pb-bar > div {
          height: 100%;
          background: linear-gradient(90deg, var(--primary), var(--accent));
          transition: width 240ms ease-out;
        }
        @media (max-width: 40rem) {
          .pb-head { min-height: 0 !important; padding: .45rem .85rem .5rem !important; }
          .pb-head h1 { font-size: 1.35rem !important; }
          .pb-head-description { display: none; }
          .pb-progress { padding: .35rem .5rem !important; gap: .3rem; }
          .pb-progress-top { display: none; }
          .pb-progress .ek-step-pill { min-height: 1.75rem !important; padding: .15rem .38rem !important; font-size: .72rem !important; }
          .pb-bar { margin: .05rem -.5rem -.35rem; width: calc(100% + 1rem); }
        }

        .pb-alert { margin-bottom: 1rem; }
        .pb-alert:focus { outline: none; }

        /* One column on phones; form + sticky summary from 960px */
        .pb-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 1rem;
          align-items: start;
          padding-bottom: 1.5rem;
        }
        .pb-main { display: grid; gap: 1.15rem; min-width: 0; }
        .pb-aside { display: none; }
        .pb-mbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: .5rem;
          padding: .38rem .75rem;
          background: var(--soft);
          border: 1px solid var(--border);
          border-radius: 10px;
        }
        .pb-mbar-sum {
          display: flex;
          justify-content: space-between;
          align-items: center;
          width: 100%;
          gap: .5rem;
          min-height: 30px;
          padding: 0;
          text-align: left;
          background: none;
          border: 0;
          color: var(--text);
          font: inherit;
          cursor: pointer;
        }
        .pb-mbar-sum span { font-size: .8rem; color: var(--muted); }
        @media (min-width: 960px) {
          .pb-grid {
            grid-template-columns: minmax(0, 1.35fr) minmax(22rem, 1fr);
            gap: 1.25rem;
            padding-bottom: 1rem;
          }
          .pb-main {
            grid-column: 1;
            grid-row: 1;
            padding: 1.35rem 1.45rem !important;
            border-radius: 14px !important;
          }
          .pb-aside {
            grid-column: 2;
            grid-row: 1;
            display: grid;
            gap: .85rem;
            padding: 1.35rem 1.4rem;
            border-radius: 14px !important;
            position: sticky;
            top: 8.25rem;
            max-height: calc(100dvh - 9.25rem);
            overflow-y: auto;
            scrollbar-width: thin;
            scrollbar-color: color-mix(in srgb, var(--primary) 26%, transparent) transparent;
          }
          .pb-aside .pb-sum-item { padding: .9rem 1rem; gap: .6rem; }
          .pb-aside .pb-sum-item-heading strong { font-size: 1.04rem; }
          .pb-aside .pb-sum-svc-desc { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4; }
          .pb-aside::-webkit-scrollbar { width: 5px; }
          .pb-aside::-webkit-scrollbar-track { background: transparent; }
          .pb-aside::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--primary) 26%, transparent); border-radius: 999px; }
          .pb-mbar { display: none; }
        }

        .pb-section { display: grid; gap: .85rem; }
        .pb-form { display: grid; gap: 1rem !important; }
        .pb-form > .pb-section { padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
        .pb-form > .pb-section + .pb-section { padding-top: .95rem; border-top: 1px solid var(--border); }
        .pb-form .field { display: grid; gap: .32rem; min-width: 0; }
        .pb-form .field > span, .pb-form .field > label { color: var(--text); font-size: .83rem; font-weight: 600; line-height: 1.3; }
        .pb-form :is(input[type="text"],input[type="date"],input[type="time"],input[type="number"],textarea) { box-sizing: border-box; width: 100%; min-width: 0; min-height: 42px; padding: .55rem .75rem; border: 1px solid var(--border); border-radius: .65rem; background: var(--surface); color: var(--text); font: inherit; font-size: 15px; transition: border-color .15s ease, box-shadow .15s ease; }
        .pb-form textarea { min-height: 5.5rem; resize: vertical; }
        .pb-form :is(input,textarea):focus-visible { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 15%, transparent); }
        .pb-form .ek-sselect-trigger { width: 100%; min-height: 42px; border-radius: .65rem; }
        .pb-form .location-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .7rem; }
        .pb-form .location-fields .field > span { white-space: normal; }
        .pb-form .field-hint { line-height: 1.45; }
        .pb-form .pb-section > h3 { font-size: .92rem; letter-spacing: .01em; color: var(--primary-dark); padding-bottom: .35rem; border-bottom: 1px solid var(--border); }
        .pb-guests { display: grid; grid-template-columns: minmax(0, 1fr); gap: .42rem; align-items: stretch; }
        .pb-guests .pb-chips { min-height: 0; align-items: center; padding: 0; border: 0; border-radius: 0; background: transparent; gap: .38rem; }
        .pb-guests .pb-chips > span { flex-basis: auto; margin: 0 .15rem 0 0; font-size: .76rem; font-weight: 600; color: var(--muted); }
        .pb-guests .pb-chip { min-height: 1.95rem; padding: .18rem .68rem; font-size: .8rem; font-weight: 600; }
        .pb-intro-copy { margin: .25rem 0 0; max-width: 42rem; font-size: .88rem; line-height: 1.5; }
        .pb-starters { overflow: hidden; border: 1px solid var(--border); border-radius: .8rem; background: var(--surface); }
        .pb-starters > summary { display: flex; justify-content: space-between; align-items: center; gap: .75rem; padding: .75rem .9rem; color: var(--primary-dark); cursor: pointer; list-style: none; }
        .pb-starters > summary::-webkit-details-marker { display: none; }
        .pb-starters > summary > span:first-child { display: grid; gap: .12rem; }
        .pb-starters > summary strong { font-size: .86rem; }
        .pb-starters > summary small { color: var(--muted); font-size: .76rem; }
        .pb-starters-toggle { display: grid; width: 1.7rem; height: 1.7rem; place-items: center; flex: none; border: 1px solid var(--border); border-radius: 50%; font-size: 1rem; }
        .pb-starters[open] .pb-starters-toggle { transform: rotate(45deg); }
        .pb-starters > div { padding: 0 .75rem .75rem; }
        .pb-starters > div > div:first-child { display: none !important; }
        .pb-starters > div > div:last-child { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
        .pb-starters > div > div:last-child .btn { min-height: 3.1rem; border-radius: .65rem !important; }
        .pb-actions { padding-top: .8rem; border-top: 1px solid var(--border); }
        .pb-actions .pb-right .btn-primary { min-width: 10.5rem; }
        .pb-actions .pb-right .btn-secondary { min-width: 7rem; }
        .pb-form details.pb-section { background: var(--soft); }
        .pb-form details.pb-section > div > .pb-section { padding: .75rem; border: 1px solid var(--border); border-radius: .7rem; background: var(--surface); }
        .pb-form details.pb-section > summary { list-style: none; }
        .pb-form details.pb-section > summary::-webkit-details-marker { display: none; }
        .pb-form details.pb-section > summary::after { content: "+"; display: grid; width: 1.6rem; height: 1.6rem; place-items: center; flex: none; border: 1px solid var(--border); border-radius: 50%; color: var(--primary-dark); }
        .pb-form details.pb-section[open] > summary::after { content: "−"; }
        .pb-head h1 { font-size: clamp(1.35rem, 2.2vw, 1.7rem); line-height: 1.25; margin: 0; }
        .pb-card h2 { font-size: clamp(1.1rem, 1.6vw, 1.3rem); line-height: 1.3; }
        .pb-section > h3 { margin: 0; font-size: 1rem; color: var(--primary-dark); }
        .pb-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .9rem; }
        .pb-date-label { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
        .pb-muhurat { display: grid; gap: .45rem; margin-top: .5rem; padding: .65rem .75rem; border: 1px solid var(--border); border-radius: .75rem; background: var(--soft); }
        .pb-muhurat-title { font-size: .78rem; font-weight: 600; color: var(--muted); }
        .pb-muhurat-options { display: flex; flex-wrap: wrap; gap: .45rem; }
        .pb-muhurat .pb-chip { min-height: 36px; padding: .3rem .75rem; font-size: .82rem; background: var(--surface); }
        .pb-muhurat .pb-chip[aria-pressed="true"] { background: var(--primary); }
        @media (max-width: 959px) {
          .pb-page { padding-bottom: 5.5rem; }
        }
        @media (max-width: 640px) {
          .pb-page.container { padding-inline: 8px !important; }
          .pb-main { padding: 0 !important; border: none !important; background: transparent !important; box-shadow: none !important; border-radius: 0 !important; }
          .pb-form > .pb-section { padding: .75rem; border: 1px solid var(--border); border-radius: .85rem; background: var(--surface); }
          .pb-head { min-height: 0; align-items: flex-start; gap: .6rem; margin-inline: 0; padding: .75rem !important; border-radius: 1rem; background-image: none; background-color: var(--soft); }
          .pb-head-copy { flex: 1 1 100%; color: #261c27; }
          .pb-head .ek-breadcrumbs, .pb-head .ek-breadcrumbs a { color: var(--muted); }
          .pb-head h1 { max-width: 18ch; font-size: clamp(1.5rem, 7vw, 2rem); color: #261c27; }
          .pb-head-description { max-width: 34rem; font-size: .9rem; color: #514650; }
          .pb-head-kicker, .pb-head-progress { background: rgba(255, 255, 255, .8); color: #554448; border-color: rgba(85, 65, 64, .15); }
          .pb-head-progress { max-width: 100%; flex-wrap: wrap; border-radius: .75rem; }
          .pb-progress { padding: .5rem .65rem !important; top: 3.75rem; }
          .pb-progress .ek-stepper { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: .3rem; }
          .pb-progress .ek-step-pill { flex-direction: row !important; justify-content: center; align-items: center; text-align: left; gap: .3rem; padding: .35rem .3rem !important; font-size: .68rem !important; line-height: 1.15; min-height: 2.35rem !important; }
          .pb-leave-row { margin: -.4rem 0 .55rem; }
          .pb-two { grid-template-columns: minmax(0, 1fr); }
          .pb-guests { grid-template-columns: minmax(0, 1fr); gap: .6rem; }
          .pb-guests .pb-chips { min-height: 0; }
          .pb-form > .pb-section { padding: .75rem; border-radius: .8rem; }
          .pb-form .location-fields { gap: .55rem; }
          .pb-form .pb-muhurat { padding: .6rem; }
          .pb-starters > div > div:last-child { grid-template-columns: minmax(0, 1fr) !important; }
          .pb-actions { align-items: stretch; }
          .pb-actions .pb-right { width: 100%; }
          .pb-actions .pb-right .btn { flex: 1 1 0; min-width: 0; }
        }
        @media (max-width: 380px) {
          .pb-form .location-fields { grid-template-columns: minmax(0, 1fr); }
          .pb-muhurat-options .pb-chip { flex: 1 1 auto; }
        }

        .pb-chips { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
        .pb-chips > span { font-size: .82rem; color: var(--muted); margin-right: .15rem; }
        .pb-chip {
          min-height: 40px;
          padding: .3rem .85rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: .86rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        .pb-chip[aria-pressed="true"] { background: var(--primary); border-color: var(--primary); color: #fff; }
        .pb-chip:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

        .pb-catrow {
          display: flex;
          gap: .5rem;
          overflow-x: auto;
          padding-bottom: .15rem;
          scrollbar-width: none;
          -ms-overflow-style: none;
          scroll-snap-type: x proximity;
        }
        .pb-catrow::-webkit-scrollbar { display: none; }
        .pb-catrow .pb-chip { flex: 0 0 auto; scroll-snap-align: start; }

        .pb-tools { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 15rem); gap: .65rem; align-items: end; }
        @media (max-width: 640px) { .pb-tools { grid-template-columns: minmax(0, 1fr); } }

        .pb-cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
          gap: .85rem;
        }
        .pb-card { padding: .85rem; display: grid; gap: .7rem; align-content: start; min-width: 0; overflow: hidden; }
        .pb-card.is-added { border-color: var(--success); background: var(--success-bg); }
        .pb-card-media { position: relative; isolation: isolate; height: 12rem; margin: -.85rem -.85rem 0; overflow: hidden; background: var(--soft); }
        .pb-card-img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; border-radius: 0; opacity: 1 !important; filter: saturate(1.45) contrast(1.12) brightness(1.04) !important; }
        .pb-card-media::after { content: ""; position: absolute; inset: 35% 0 0; z-index: 0; background: linear-gradient(180deg, transparent, rgba(20, 16, 18, .76)); pointer-events: none; }
        .pb-card-media .pb-card-top { position: absolute; z-index: 1; inset: auto .75rem .75rem; color: #fff; align-items: end; }
        .pb-card-media .pb-card-top strong { text-shadow: 0 1px 4px rgba(0,0,0,.65); }
        .pb-card-media .ek-caption { color: #fff !important; }
        .pb-card-media .badge { border-color: rgba(255,255,255,.55); box-shadow: 0 2px 10px rgba(0,0,0,.16); }
        .pb-card-top { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
        .pb-card-top strong { overflow-wrap: anywhere; }
        .pb-card .btn { width: 100%; min-height: 44px; }

        .pb-empty {
          display: grid;
          gap: .5rem;
          justify-items: center;
          text-align: center;
          padding: 1.5rem 1rem;
          border-radius: 12px;
          background: var(--soft);
        }
        .pb-empty p { margin: 0; }

        .pb-actions { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .6rem; }
        .pb-actions .pb-right { display: flex; gap: .55rem; flex-wrap: wrap; }
        @media (max-width: 640px) {
          .pb-actions, .pb-actions .pb-right { width: 100%; }
          .pb-actions .btn { flex: 1 1 100%; min-height: 46px; }
        }

        .pb-box { background: var(--soft); border-radius: 12px; padding: .9rem 1rem; display: grid; gap: .5rem; }
        .pb-box-head { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
        .pb-line { display: flex; justify-content: space-between; gap: .75rem; font-size: .9rem; }
        .pb-line > span { min-width: 0; overflow-wrap: anywhere; }

        .pb-sum-head { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
        .pb-sum-head h3 { margin: 0; color: var(--primary-dark); font-size: 1.1rem; }
        .pb-sum-meta { padding: .42rem .65rem; border-radius: 8px; background: var(--soft); color: var(--muted); font-size: .79rem; font-weight: 500; }
        .pb-sum-list { display: grid; gap: .7rem; }
        .pb-sum-item { padding: .75rem; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); display: grid; gap: .5rem; box-shadow: 0 2px 8px rgba(32, 14, 24, .03); }
        .pb-sum-item-top { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
        .pb-sum-item-heading { display: grid; gap: .15rem; min-width: 0; }
        .pb-sum-item-heading strong { font-size: .95rem; line-height: 1.25; color: var(--text); }
        .pb-sum-supplier { font-size: .76rem; color: var(--primary-dark); font-weight: 600; }
        .pb-sum-remove { flex-shrink: 0; width: 28px !important; min-width: 28px !important; height: 28px !important; min-height: 28px !important; padding: 0 !important; border-radius: 999px !important; display: inline-flex; align-items: center; justify-content: center; font-size: .8rem; border: 1px solid transparent !important; color: var(--muted) !important; }
        .pb-sum-remove:hover { background: var(--soft) !important; border-color: var(--border) !important; color: var(--primary-dark) !important; }
        .pb-sum-svcs { display: grid; border-radius: 9px; border: 1px solid var(--border); background: var(--page); overflow: hidden; }
        .pb-sum-svc-row { display: flex; align-items: flex-start; gap: .45rem; padding: .48rem .58rem; cursor: pointer; color: var(--text); border-top: 1px solid var(--border); transition: background .14s ease; }
        .pb-sum-svc-row:first-child { border-top: 0; }
        .pb-sum-svc-row:hover { background: color-mix(in srgb, var(--primary) 4%, var(--page)); }
        .pb-sum-svc-row.is-off { opacity: .62; }
        .pb-sum-svc-row.is-off .pb-sum-svc-line { text-decoration: line-through; }
        .pb-sum-svc-row input[type="checkbox"] { width: auto; flex-shrink: 0; margin: .18rem 0 0; accent-color: var(--primary); }
        .pb-sum-svc-body { display: grid; gap: .12rem; flex: 1; min-width: 0; }
        .pb-sum-svc-line { display: flex; justify-content: space-between; align-items: baseline; gap: .45rem; font-size: .8rem; line-height: 1.25; }
        .pb-sum-svc-price { white-space: nowrap; font-weight: 600; color: var(--text); font-size: .78rem; flex-shrink: 0; }
        .pb-sum-svc-desc { font-size: .72rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .pb-sum-item-bottom { display: flex; justify-content: space-between; align-items: center; gap: .4rem; flex-wrap: wrap; border-top: 1px dashed var(--border); padding-top: .45rem; }
        .pb-sum-total { border-top: 1px solid var(--border); padding-top: .75rem; display: grid; gap: .4rem; }
        .pb-sum-total-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: .4rem; }
        .pb-sum-total-row strong { font-size: 1.25rem; color: var(--primary); }
        .pb-meter { height: 6px; border-radius: 999px; background: var(--soft); overflow: hidden; }
        .pb-meter > div { height: 100%; }

        .pb-qty { display: inline-flex; align-items: center; gap: .35rem; }
        .pb-qty button {
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 8px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 1.1rem;
          cursor: pointer;
        }
        .pb-qty button:disabled { opacity: .45; cursor: not-allowed; }
        .pb-qty input {
          width: 4rem !important;
          min-height: 2.25rem !important;
          padding: .2rem .4rem;
          text-align: center;
          border: 1px solid var(--border);
          border-radius: 8px;
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 16px;
        }

        .pb-sheet {
          width: min(100%, 32rem);
          max-width: 100%;
          max-height: 88dvh;
          margin: auto auto 0;
          padding: 0;
          border: 0;
          border-radius: 18px 18px 0 0;
          background: var(--surface);
          color: var(--text);
          overflow: hidden;
          box-shadow: 0 -10px 36px rgba(0, 0, 0, .2);
        }
        .pb-sheet[open] {
          display: flex;
          flex-direction: column;
        }
        .pb-sheet::backdrop { background: rgba(0, 0, 0, .5); }
        .pb-sheet-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: .75rem;
          padding: .85rem 1rem;
          border-bottom: 1px solid var(--border);
          background: var(--surface);
          flex-shrink: 0;
        }
        .pb-sheet-head-title {
          display: flex;
          align-items: center;
          gap: .5rem;
          min-width: 0;
        }
        .pb-sheet-head-title h3 {
          margin: 0;
          font-size: 1.05rem;
          color: var(--primary-dark);
        }
        .pb-sheet-close {
          width: 36px;
          height: 36px;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          font-size: 1rem;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: background .15s ease, border-color .15s ease, color .15s ease;
        }
        .pb-sheet-close:hover, .pb-sheet-close:focus-visible {
          background: var(--soft);
          border-color: var(--primary);
          color: var(--primary-dark);
        }
        .pb-sheet-body {
          display: grid;
          gap: .8rem;
          padding: .9rem 1rem;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior: contain;
          flex: 1 1 auto;
        }
        .pb-sheet-body > .pb-sum-head { display: none; }
        .pb-sheet-foot {
          padding: .75rem 1rem calc(.75rem + env(safe-area-inset-bottom));
          border-top: 1px solid var(--border);
          background: var(--surface);
          flex-shrink: 0;
        }
        .pb-sheet-done { width: 100%; min-height: 46px; }
        @media (max-width: 36rem) {
          .pb-sheet { width: 100%; max-height: 90dvh; }
          .pb-sheet-body { padding: .8rem .85rem; }
          .pb-sum-item { padding: .65rem; }
        }

        @media (prefers-reduced-motion: reduce) { .pb-bar > div { transition: none; } }
        .pb-aside-title { margin: 0; font-size: 1.05rem; color: var(--primary-dark); }
        .pb-aside-row {
          display: flex;
          justify-content: space-between;
          gap: .75rem;
          padding-bottom: .5rem;
          border-bottom: 1px solid var(--border);
          font-size: .9rem;
        }
        .pb-aside-row > span { color: var(--muted); }
        .pb-aside-row > strong { text-align: right; color: var(--text); overflow-wrap: anywhere; }
        .pb-step-event .pb-aside .btn-primary { min-height: 46px; }
        .pb-step-event .pb-aside .btn-secondary { min-height: 44px; }
      `}</style>

      <header
        className="pb-head"
        style={{
          padding: "clamp(1rem, 3vw, 2rem)",
          color: "#261c27",
        }}
      >
        <div className="pb-head-copy">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Make Your Event Plan" }]} />
          <h1>{editingDraftId ? "Edit request" : "Make Your Event Plan"}</h1>
          <p className="ek-small pb-head-description" style={{ margin: 0 }}>
            Fill in your event details and send one request to verified suppliers.
          </p>
        </div>
      </header>

      {showPostSubmit && items.length === 0 && !draftIdParam && (
        <section
          className="card"
          style={{
            maxWidth: "560px",
            margin: "2.5rem auto",
            padding: "2.25rem 1.75rem",
            textAlign: "center",
            display: "grid",
            justifyItems: "center",
            gap: "0.9rem",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "999px",
              background: "color-mix(in srgb, var(--success, #168064) 14%, transparent)",
              color: "var(--success, #168064)",
              display: "grid",
              placeItems: "center",
              fontSize: "1.75rem",
              fontWeight: 700,
            }}
          >
            ✓
          </div>
          <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
            You have submitted successfully!
          </h2>
          <p className="text-muted" style={{ margin: 0, maxWidth: "40ch" }}>
            Your event request has been sent to verified suppliers. Track updates in My Requests, or start a new package below.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center", marginTop: "0.35rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                localStorage.removeItem("ek_last_submitted_ok");
                setShowPostSubmit(false);
                setSubmittedRequest(null);
                setStep(0);
              }}
            >
              Create new package
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate("/customer/requests")}
            >
              View my requests
            </button>
          </div>
        </section>
      )}

      {showPostSubmit && items.length === 0 && !draftIdParam && (
        <style>{`.pb-progress, .pb-grid, .pb-layout, .pb-step-bar, .pb-mobile-summary, .pb-summary { display: none !important; }`}</style>
      )}

      <div
        ref={progressRef}
        tabIndex={-1}
        className="card pb-progress"
      >
        <div className="pb-progress-top">
          <strong className="pb-progress-label">
            Step {visibleStep + 1} of {steps.length}: {steps[visibleStep]}
          </strong>
          <span className="badge badge-gold" style={{ fontSize: "0.72rem", fontWeight: 700, flexShrink: 0, padding: "0.18rem 0.5rem" }}>
            {progressPct}%
          </span>
        </div>
        <div className="pb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPct}>
          <div style={{ width: `${progressPct}%` }} />
        </div>
        <Stepper
          steps={steps}
          currentStep={visibleStep}
          onSelectStep={(index) => {
            if (index === 0) {
              setEventSubStep(0);
              goStep(0);
            } else if (index === 1) {
              goToLocationStep();
            } else {
              goStep(2);
            }
          }}
        />
      </div>

      {catalogError && (
        <div className="alert alert-warn pb-alert" role="status" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span>{catalogError}</span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={catalogLoading} onClick={() => setCatalogAttempt((v) => v + 1)}>
            Try again
          </button>
        </div>
      )}

      {formError && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Form notice"
          onClick={() => setFormError("")}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.6)",
            display: "grid",
            placeItems: "center",
            padding: "1rem",
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(92vw, 26rem)",
              padding: "1.35rem",
              borderRadius: "16px",
              display: "grid",
              gap: "0.85rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--error, #b42318)" }}>
                {submissionFeePrompt ? "₹100 Order Fee Required" : "Please Check Your Details"}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFormError("")}>✕</button>
            </div>
            <p style={{ margin: 0, fontSize: "0.92rem", lineHeight: 1.55 }}>{formError}</p>
            {(() => {
              const activeErrors = { ...(attemptedStep0 ? step0Errors : {}), ...fieldErrors };
              const entries = Object.entries(activeErrors).filter(([, msg]) => Boolean(msg));
              if (!entries.length) return null;
              const labels: Record<string, string> = {
                event_type_id: "Event Type",
                eventTypeId: "Event Type",
                event_date: "Event Date",
                eventDate: "Event Date",
                city_id: "City / Village",
                cityId: "City / Village",
                city: "City / Village",
                state_id: "State",
                stateId: "State",
                state: "State",
                venue_pincode: "Venue Pincode",
                venuePincode: "Venue Pincode",
                pincode: "Venue Pincode",
                guest_count: "Guests",
                guestCount: "Guests",
                guests: "Guests",
                budget: "Budget",
                title: "Event Title",
                notes: "Notes",
                submission_fee: "Order Fee",
              };
              const visibleEntries = step === 0 && eventSubStep === 0
                ? entries.filter(([key]) => ["eventType", "eventDate", "guests", "period", "endTime"].includes(key))
                : entries;
              return (
                <ul style={{ margin: 0, paddingLeft: "1.15rem", display: "grid", gap: "0.3rem", fontSize: "0.86rem", color: "var(--error, #b42318)" }}>
                  {visibleEntries.map(([key, msg]) => {
                    const label = labels[key] || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                    return (
                      <li key={key}>
                        <strong>{label}:</strong> {msg}
                      </li>
                    );
                  })}
                </ul>
              );
            })()}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", flexWrap: "wrap" }}>
              {submissionFeePrompt && pendingFeeRequestId && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={feeCheckoutBusy}
                  onClick={() => void startSubmissionFeeRazorpay()}
                >
                  {feeCheckoutBusy ? "Opening Razorpay…" : "Pay ₹100 via Razorpay →"}
                </button>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFormError("")}>
                OK
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {formError && (
        <div className="alert alert-error pb-alert" tabIndex={-1} role="alert">
          <div>{formError}</div>
          {items.filter(item => item.id === rejectedItem?.id).map(item => (
            <button key={item.id} type="button" className="btn btn-secondary btn-sm"
              onClick={() => {
                setTermsAccepted(false);
                setRejectedItem(null);
                if (rejectedItem?.backupId) {
                  replaceItems(items.map(row => row.id === item.id
                    ? { ...row, backups: row.backups?.filter(b => b.id !== rejectedItem.backupId) }
                    : row));
                  setFormError("");
                  return;
                }
                removeItem(item.id);
                setOnlyEventMatch(false);
                browseCategory(item.categoryId);
              }}>
              {rejectedItem?.backupId ? "Remove unavailable backup" :
                "Remove " + item.title + (item.backups?.length ? " and backups" : "") + " and browse " + item.categoryName}
            </button>
          ))}
          {rejectedItem && step !== 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => goStep(0)}>
              Check event city
            </button>
          )}
          {Object.entries(fieldErrors).map(([k, v]) => (
            <div key={k} className="ek-small">
              <strong>{k}:</strong> {v}
            </div>
          ))}
        </div>
      )}

      <div className="pb-grid">
        <section className="card pb-main">
          {/* Phone: summary trigger at the top of the box */}
          <div className="pb-mbar">
            <button
              type="button"
              className="pb-mbar-sum"
              aria-haspopup="dialog"
              onClick={() => summaryDialog.current?.showModal()}
              style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <span>Package ({items.length}) · tap to view</span>
              <strong>{formatINR(estimatedTotal)}</strong>
            </button>
          </div>
          {/* ------------------------------------------------------------ STEP 1: EVENT & TIMING */}
          {step === 0 && eventSubStep === 0 && (
            <>
              <div>
                <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Step 1: Tell us about your event</h2>
                <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
                  Choose your event type, date, guest count, and preferred timing.
                </p>
              </div>

              <form
                noValidate
                className="pb-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  goToLocationStep();
                }}
              >
                <div className="pb-section">
                  <h3>Event</h3>

                  <div className="pb-two">
                    <div className="field">
                      <label htmlFor="pb-event-type">Event type *</label>
                    <SearchableSelect
                      id="pb-event-type"
                      value={isOtherEventType ? "__OTHER__" : details.eventTypeId || ""}
                      disabled={catalogLoading || submitting}
                      required
                      aria-invalid={Boolean(shownErr("eventType") || fieldErrors.event_type_id)}
                      onBlur={() => touch("eventType")}
                      onChange={(event) => {
                        const val = event.target.value;
                        if (val === "__OTHER__") {
                          setIsOtherEventType(true);
                          updateDetails({ eventTypeId: "", eventTypeName: customEventType.trim() || "Other" });
                          setActiveCategoryTab(null);
                          setServiceSearch("");
                          setOnlyEventMatch(false);
                          return;
                        }
                        setIsOtherEventType(false);
                        setCustomEventType("");
                        const selected = eventTypes.find((item) => item.id === Number(val));
                        updateDetails({ eventTypeId: selected?.id ?? "", eventTypeName: selected?.name ?? "" });
                        setActiveCategoryTab(null);
                        setServiceSearch("");
                        setOnlyEventMatch(true);
                        if (selected && items.length > 0) {
                          showToast(`Vendors now follow "${selected.name}". Please re-check the services you added.`, { tone: "info" });
                        }
                      }}
                    >
                      <option value="">{catalogLoading ? "Loading…" : "Select event type"}</option>
                      {!isOtherEventType && details.eventTypeId && !eventTypes.some((item) => item.id === Number(details.eventTypeId)) && (
                        <option value={details.eventTypeId}>{details.eventTypeName || "Selected event"}</option>
                      )}
                      {eventTypes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                      <option value="__OTHER__">Other (specify manually)</option>
                    </SearchableSelect>
                    {isOtherEventType && (
                      <input
                        type="text"
                        placeholder="Type your event type (e.g. Baby Shower, Sangeet, Engagement)"
                        value={customEventType}
                        disabled={submitting}
                        required
                        style={{ marginTop: "0.5rem" }}
                        onBlur={() => touch("eventType")}
                        onChange={(e) => {
                          const text = e.target.value;
                          setCustomEventType(text);
                          updateDetails({ eventTypeName: text.trim() || "Other" });
                        }}
                      />
                    )}
                    {(shownErr("eventType") || fieldErrors.event_type_id) && (
                      <span className="field-error" role="alert">
                        {shownErr("eventType") || fieldErrors.event_type_id}
                      </span>
                    )}
                    </div>

                    <label className="field">
                      <span className="pb-date-label">
                        Event date *{" "}
                        {MUHURAT_DATES.some((m) => m.date === details.eventDate) && (
                          <span className="badge badge-gold" style={{ marginLeft: "0.35rem", fontSize: "0.7rem" }}>
                            ✨ Auspicious Muhurat
                          </span>
                        )}
                      </span>
                      <input
                        type="date"
                        required
                        min={minDate}
                        value={details.eventDate}
                        aria-invalid={Boolean(shownErr("eventDate") || fieldErrors.event_date)}
                        onBlur={() => touch("eventDate")}
                        onChange={(e) => updateDetails({ eventDate: e.target.value })}
                      />
                      {(shownErr("eventDate") || fieldErrors.event_date) && (
                        <span className="field-error" role="alert">
                          {shownErr("eventDate") || fieldErrors.event_date}
                        </span>
                      )}
                    </label>
                  </div>

                  <div className="pb-guests">
                  <label className="field">
                    <span>Guests *</span>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={details.guestCount}
                        placeholder="e.g. 250"
                        aria-invalid={Boolean(shownErr("guests") || fieldErrors.guest_count)}
                        onBlur={() => touch("guests")}
                        onChange={(e) =>
                          updateDetails({ guestCount: e.target.value.replace(/\D/g, "").replace(/^0+/, "") })
                        }
                      />
                      {(shownErr("guests") || fieldErrors.guest_count) && (
                        <span className="field-error" role="alert">
                          {shownErr("guests") || fieldErrors.guest_count}
                        </span>
                      )}
                    </label>

                  <div className="pb-chips" role="group" aria-label="Quick guest counts">
                    <span>Quick pick</span>
                    {[50, 100, 150, 250, 500].map((count) => (
                      <button
                        key={count}
                        type="button"
                        className="pb-chip"
                        aria-pressed={guestsNum === count}
                        onClick={() => updateDetails({ guestCount: String(count) })}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                  </div>

                  <div className="pb-guests">
                    <label className="field">
                      <span>Budget in ₹ (optional)</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={10}
                        value={details.budget}
                        placeholder="e.g. 350000"
                        aria-invalid={Boolean(shownErr("budget") || fieldErrors.budget)}
                        onBlur={() => touch("budget")}
                        onChange={(e) =>
                          updateDetails({ budget: e.target.value.replace(/\D/g, "").replace(/^0+/, "") })
                        }
                      />
                      {(shownErr("budget") || fieldErrors.budget) && (
                        <span className="field-error" role="alert">
                          {shownErr("budget") || fieldErrors.budget}
                        </span>
                      )}
                    </label>

                    <div className="pb-chips" role="group" aria-label="Quick budgets">
                      <span>Quick pick</span>
                      {[50000, 100000, 250000, 500000].map((amount) => (
                        <button
                          key={amount}
                          type="button"
                          className="pb-chip"
                          aria-pressed={budgetTarget === amount}
                          onClick={() => updateDetails({ budget: String(amount) })}
                        >
                          {formatINR(amount)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <details className="pb-section">
                  <summary style={{ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: "0.6rem", cursor: "pointer", fontWeight: 700, color: "var(--primary-dark)", listStyle: "none" }}>
                    <span>Function timing</span>
                  </summary>
                  <div style={{ display: "grid", gap: "0.75rem", marginTop: "0.75rem" }}>
                  <div className="field">
                    <span>Time of day (optional)</span>
                    <div className="pb-chips" role="group" aria-label="Time of day" tabIndex={-1}
                      aria-invalid={Boolean(shownErr("period"))}>
                      {periods.map((period) => (
                        <button key={period} type="button" className="pb-chip"
                          aria-pressed={details.period === period}
                          onClick={() => {
                            touch("period");
                            const keepTimes = period === "Full day" || period === periodAt(details.startTime);
                            updateDetails({ period, ...(!keepTimes && { startTime: "", endTime: "" }) });
                          }}>
                          {period}
                        </button>
                      ))}
                    </div>
                    {shownErr("period") && <span className="field-error" role="alert">{shownErr("period")}</span>}
                  </div>
                  <div className="pb-two">
                    <label className="field">
                      <span>Start time (optional)</span>
                      <input type="time" value={details.startTime}
                        onChange={e => {
                          const startTime = e.target.value;
                          updateDetails({
                            startTime,
                            period: !startTime || details.period === "Full day" ? details.period : periodAt(startTime),
                            endTime: startTime ? details.endTime : "",
                          });
                        }}
                      />
                    </label>
                    <label className="field">
                      <span>End time (optional)</span>
                      <input type="time" value={details.endTime} disabled={!details.startTime}
                        aria-invalid={Boolean(shownErr("endTime"))}
                        onBlur={() => touch("endTime")}
                        onChange={e => updateDetails({ endTime: e.target.value })}
                      />
                      {shownErr("endTime") && <span className="field-error" role="alert">{shownErr("endTime")}</span>}
                    </label>
                  </div>
                  <span className="field-hint" aria-live="polite">
                    {details.endTime && details.endTime < details.startTime
                      ? "This function ends the next day."
                      : "Use the venue’s local time. A start time updates the time of day automatically."}
                  </span>
                  </div>
                </details>

                <div className="pb-actions">
                  <div className="pb-right" style={{ width: "100%", justifyContent: "flex-end" }}>
                    {user && (
                      <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => void persistRequestOnBackend(false)}>
                        Save draft
                      </button>
                    )}
                    <button type="submit" className="btn btn-primary" disabled={submitting} style={{ whiteSpace: "nowrap" }}>
                      Next: Location →
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}

          {/* ------------------------------------------------------------ STEP 2: LOCATION & BUDGET */}
          {step === 0 && eventSubStep === 1 && (
            <>
              <div>
                <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Step 2: Event Location</h2>
                <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
                  Enter your venue pincode and address so suppliers can check availability.
                </p>
              </div>

              <form
                noValidate
                className="pb-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  goStep(nextStep);
                }}
              >
                <div className="pb-section">
                  <h3>Location</h3>

                  <LocationFields states={states} stateId={details.stateId} cityId={details.cityId}
                    cityName={details.cityName} pincode={details.venuePincode}
                    pinLabel="Venue pincode (required to send)" disabled={submitting}
                    onChecking={setPincodeChecking}
                    onChange={({ pincode, ...place }) => {
                      clearPincodeError();
                      updateDetails({ ...place, venuePincode: pincode });
                    }} />
                  {[shownErr("pincode") || fieldErrors.venue_pincode, shownErr("state"), shownErr("city") || fieldErrors.city_id]
                    .map((message, index) => message && <span key={index} className="field-error">{message}</span>)}

                  <label className="field">
                    <span>Special notes (optional)</span>
                    <textarea
                      rows={2}
                      value={details.notes}
                      placeholder="Any special requests or venue details…"
                      onChange={e => updateDetails({ notes: e.target.value })}
                    />
                  </label>
                </div>

                <div
                className="card"
                style={{
                  padding: "0.75rem 1rem",
                  background: submissionFeePrompt ? "var(--soft, #fdf2f6)" : "var(--page)",
                  borderColor: submissionFeePrompt ? "var(--primary)" : "var(--border)",
                  display: "grid",
                  gap: "0.35rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.9rem" }}>Event order fee</strong>
                  <span className="badge" style={{ fontSize: "0.78rem" }}>
                    {submissionFeePrompt ? "₹100 required" : "Free (₹0) first order"}
                  </span>
                </div>
                {submissionFeePrompt ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--primary-dark)" }}>
                      {submissionFeePrompt}
                    </p>
                    {pendingFeeRequestId && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={feeCheckoutBusy}
                        onClick={() => void startSubmissionFeeRazorpay()}
                      >
                        {feeCheckoutBusy ? "Opening Razorpay…" : "Pay ₹100 via Razorpay →"}
                      </button>
                    )}
                  </div>
                ) : (
                  <small className="text-muted">
                    Your first event order is Free (₹0). Subsequent event orders require a ₹100 submission fee.
                  </small>
                )}
              </div>

              <div className="pb-actions">
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setEventSubStep(0)}>
                      ← Back: Event
                    </button>
                  </div>
                  <div className="pb-right">
                    {user && (
                      <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => void persistRequestOnBackend(false)}>
                        Save draft
                      </button>
                    )}
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      Next: Review &amp; Send →
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}

          {/* ------------------------------------------------------------ STEP 3: SERVICES */}
          {step === 1 && (
            <>
              <div>
                <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Step 3: {hasServices ? "Edit your services" : "Choose your services"}</h2>
                <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
                  {details.cityName ? `Vendors in ${details.cityName}` : "Vendors in all cities"} for {eventLabel}. Tap a
                  category to narrow the list.
                </p>
              </div>

              <div className="pb-actions" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setEventSubStep(1); goStep(0); }}>
                  ← Back: Location &amp; Budget
                </button>
                <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
                  Next: Review &amp; Send →
                </button>
              </div>

              <div>
                <div className="pb-catrow" role="group" aria-label="Service categories">
                  <button type="button" className="pb-chip" aria-pressed={activeCategoryTab === null && !packagesOnly} onClick={() => browseCategory(null)}>
                    All
                  </button>
                  <button
                    type="button"
                    className="pb-chip"
                    aria-pressed={packagesOnly}
                    onClick={() => {
                      setActiveCategoryTab(null);
                      setPackagesOnly((v) => !v);
                    }}
                  >
                    Ready-made Packages
                  </button>
                  {categories.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="pb-chip"
                      aria-pressed={activeCategoryTab === item.id}
                      onClick={() => browseCategory(item.id)}
                    >
                      {chosenCategoryIds.has(item.id) ? "✓ " : ""}
                      {item.name}
                      {typeof item.listing_count === "number" ? ` (${item.listing_count})` : ""}
                    </button>
                  ))}
                </div>
                <span className="ek-caption text-muted">A tick means you already added this category.</span>
              </div>

              <div className="pb-tools">
                <input
                  type="search"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  aria-label="Search vendors"
                  maxLength={100}
                  placeholder="Search by vendor or service"
                />
                <SearchableSelect
                  id="pb-sort"
                  aria-label="Sort vendors"
                  value={listingSort}
                  onChange={(event) => setListingSort(event.target.value as ListingSort)}
                >
                  <option value="best_fit">Best fit for my guests</option>
                  <option value="price_low">Price: low to high</option>
                  <option value="price_high">Price: high to low</option>
                </SearchableSelect>
              </div>

              {loadingServices ? (
                <p className="text-muted" role="status">
                  Loading vendors…
                </p>
              ) : listingError ? (
                <div className="alert alert-error" role="alert" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <span>{listingError}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setListingAttempt((v) => v + 1)}>
                    Try again
                  </button>
                </div>
              ) : shownListings.length === 0 ? (
                <div className="pb-empty">
                  <strong>No vendors found yet</strong>
                  <p className="text-muted">
                    {onlyEventMatch
                      ? `No vendor in this category lists ${eventLabel} in your city.`
                      : "No vendor in this category serves your city yet."}{" "}
                    Try another category.
                  </p>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", justifyContent: "center" }}>
                    {serviceSearch && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setServiceSearch("")}>
                        Clear search
                      </button>
                    )}
                    {onlyEventMatch && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOnlyEventMatch(false)}>
                        Show all vendors in this category
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {!onlyEventMatch && (
                    <div className="alert alert-info" role="status" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                      <span>Showing all vendors, including ones that did not list {eventLabel}.</span>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOnlyEventMatch(true)}>
                        Only for {eventLabel}
                      </button>
                    </div>
                  )}
                  <div className="pb-cards">
                    {shownListings.map(({ srv, est, left }) => {
                      const added = items.some((x) => x.listingId === srv.id);
                      const afterThis = est.amount !== null && left !== null ? left - est.amount : null;
                      return (
                        <article
                          key={srv.id}
                          className={`card pb-card ${added ? "is-added" : ""}`}
                          role="button"
                          tabIndex={0}
                          style={{ cursor: "pointer" }}
                          onClick={() => void openListingDetail(srv, est, left)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              void openListingDetail(srv, est, left);
                            }
                          }}
                        >
                          <div className="pb-card-media">
                            <img
                              className="pb-card-img"
                              src={srv.cover?.file_url || sampleImage(`${srv.category.name} ${srv.title}`)}
                              alt={`${srv.category.name}: ${srv.title}`}
                              loading="lazy"
                            />
                          </div>
                          <div className="pb-card-top">
                            <strong>{srv.business_name}</strong>
                            {srv.rating_average != null ? (
                              <span className="badge badge-gold">
                                ★ {Number(srv.rating_average).toFixed(1)} ({srv.rating_count ?? 0})
                              </span>
                            ) : (
                              <span className="ek-caption text-muted">New</span>
                            )}
                          </div>
                          <span className="ek-small text-muted">
                            {srv.title} · {srv.supplier_city || "India"}
                          </span>

                          <div>
                            <strong style={{ color: "var(--primary)" }}>
                              {formatINR(srv.price)} <span className="ek-caption text-muted">{formatPriceUnit(srv.price_unit)}</span>
                            </strong>
                            <div className="ek-caption text-muted">
                              {est.amount !== null ? `For your event: ${formatINR(est.amount)} (${est.basis})` : est.basis}
                            </div>
                            {afterThis !== null && (
                              <div className="ek-caption" style={{ color: afterThis >= 0 ? "var(--success)" : "var(--error)", fontWeight: 600 }}>
                                {afterThis >= 0
                                  ? `Leaves ${formatINR(afterThis)} of your budget`
                                  : `${formatINR(-afterThis)} over your budget`}
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginTop: "auto" }}>
                            <button
                              type="button"
                              className="ek-caption"
                              style={{ color: "var(--primary)", fontWeight: 600, background: "transparent", border: "none", padding: 0, cursor: "pointer" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDetailModalListing(srv);
                              }}
                            >
                              View details →
                            </button>
                          </div>

                          <button
                            type="button"
                            className={`btn btn-sm ${added ? "btn-secondary" : "btn-primary"}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleListingInPackage(srv);
                            }}
                          >
                            {added ? "Remove" : "Add to cart"}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}

              {hasMoreListings && !loadingServices && (
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={loadingMore} onClick={() => void loadMoreListings()}>
                    {loadingMore ? "Loading…" : "Show more vendors"}
                  </button>
                </div>
              )}

              <div
                className="card"
                style={{
                  padding: "0.75rem 1rem",
                  background: submissionFeePrompt ? "var(--soft, #fdf2f6)" : "var(--page)",
                  borderColor: submissionFeePrompt ? "var(--primary)" : "var(--border)",
                  display: "grid",
                  gap: "0.35rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.9rem" }}>Event order fee</strong>
                  <span className="badge" style={{ fontSize: "0.78rem" }}>
                    {submissionFeePrompt ? "₹100 required" : "Free (₹0) first order"}
                  </span>
                </div>
                {submissionFeePrompt ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--primary-dark)" }}>
                      {submissionFeePrompt}
                    </p>
                    {pendingFeeRequestId && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={feeCheckoutBusy}
                        onClick={() => void startSubmissionFeeRazorpay()}
                      >
                        {feeCheckoutBusy ? "Opening Razorpay…" : "Pay ₹100 via Razorpay →"}
                      </button>
                    )}
                  </div>
                ) : (
                  <small className="text-muted">
                    Your first event order is Free (₹0). Subsequent event orders require a ₹100 submission fee.
                  </small>
                )}
              </div>

              <div className="pb-actions">
                <button type="button" className="btn btn-secondary" onClick={() => { setEventSubStep(1); goStep(0); }}>
                  ← Back: Location &amp; Budget
                </button>
                <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
                  Next: Review &amp; Send →
                </button>
              </div>
            </>
          )}

          {/* ------------------------------------------------------------ STEP 4: REVIEW */}
          {step === 2 && (
            <>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Step 3: Review and send</h2>

              {!user && (
                <div className="alert alert-warn" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                  <span>Sign in or register to send your request. Your package is kept here meanwhile.</span>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link className="btn btn-primary btn-sm" to="/login?redirect=/package-builder">
                      Sign in
                    </Link>
                    <Link className="btn btn-accent btn-sm" to="/register">
                      Register
                    </Link>
                  </div>
                </div>
              )}

              <div
                className="pb-box"
                style={{
                  padding: "0.65rem 0.85rem",
                  gap: "0.45rem",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                }}
              >
                <div className="pb-box-head" style={{ flexWrap: "wrap", gap: "0.4rem" }}>
                  <strong style={{ fontSize: "0.92rem", color: "var(--primary-dark)" }}>Event &amp; Location</strong>
                  <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: "1.65rem", padding: "0.12rem 0.55rem", fontSize: "0.75rem", color: "var(--primary-dark)" }}
                      onClick={() => { setEventSubStep(0); goStep(0); }}
                    >
                      Edit Event
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: "1.65rem", padding: "0.12rem 0.55rem", fontSize: "0.75rem", color: "var(--primary-dark)" }}
                      onClick={() => { setEventSubStep(1); goStep(0); }}
                    >
                      Edit Location
                    </button>
                  </div>
                </div>
                {(() => {
                  const timingText = describeTiming(details);
                  const metaItems: Array<{ label: string; value: string }> = [
                    { label: "Event", value: details.eventTypeName || "Not set" },
                    { label: "Date", value: details.eventDate || "Not set" },
                    ...(timingText ? [{ label: "Timing", value: timingText }] : []),
                    { label: "Guests", value: guestsNum > 0 ? guestsNum.toLocaleString("en-IN") : "Not set" },
                    {
                      label: "Location",
                      value: `${details.cityName || "Not set"}${details.venuePincode ? ` (${details.venuePincode})` : ""}`,
                    },
                    ...(budgetTarget > 0 ? [{ label: "Budget", value: formatINR(budgetTarget) }] : []),
                  ];
                  return (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.3rem 0.45rem",
                      }}
                    >
                      {metaItems.map((entry) => (
                        <span
                          key={entry.label}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.28rem",
                            padding: "0.2rem 0.5rem",
                            borderRadius: "6px",
                            background: "var(--soft)",
                            fontSize: "0.78rem",
                            lineHeight: 1.3,
                          }}
                        >
                          <span style={{ color: "var(--muted)" }}>{entry.label}:</span>
                          <strong style={{ color: "var(--text)" }}>{entry.value}</strong>
                        </span>
                      ))}
                    </div>
                  );
                })()}
                {[details.venueTypeName, details.venue, details.venueAddress, details.landmark].filter(Boolean).length > 0 && (
                  <div
                    className="ek-small text-muted"
                    style={{
                      overflowWrap: "anywhere",
                      paddingTop: "0.45rem",
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <strong style={{ color: "var(--text)" }}>Venue: </strong>
                    {[details.venueTypeName, details.venue, details.venueAddress, details.landmark].filter(Boolean).join(", ")}
                  </div>
                )}
                {details.notes && (
                  <div
                    className="ek-small text-muted"
                    style={{
                      whiteSpace: "pre-line",
                      overflowWrap: "anywhere",
                      paddingTop: "0.35rem",
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <strong style={{ color: "var(--text)" }}>Notes: </strong>
                    {details.notes}
                  </div>
                )}
              </div>

              <div className="pb-box" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <div className="pb-box-head">
                  <strong>Services ({items.length})</strong>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => goStep(1)}>
                    Edit
                  </button>
                </div>
                {items.map((i) => {
                  const rawPkgServices = getItemPackageServices(i);
                  const pkgServices = rawPkgServices?.filter((s) => s.selected !== false);
                  const calcSvc = (svc: { category?: string; price?: string | number; price_unit?: string }) => {
                    const unitPrice = Number(svc.price) || 0;
                    const unit = (svc.price_unit || "").toUpperCase();
                    const isPerPlate = unit === "PER_PLATE" || (!unit && /cater/i.test(svc.category || ""));
                    if (isPerPlate && guestsNum > 0) {
                      return {
                        total: unitPrice * guestsNum,
                        label: `${formatINR(unitPrice)}/plate × ${guestsNum.toLocaleString("en-IN")} guests`,
                      };
                    }
                    const unitText = unit ? formatPriceUnit(unit as typeof i.priceUnit) : "per event";
                    return {
                      total: unitPrice,
                      label: `${formatINR(unitPrice)} ${unitText}`,
                    };
                  };
                  const pkgTotal = pkgServices && pkgServices.length > 0 && pkgServices.some((s) => Number(s.price) > 0)
                    ? pkgServices.reduce((sum, s) => sum + calcSvc(s).total, 0)
                    : i.price > 0 ? i.price * i.quantity : 0;

                  return (
                  <div
                    key={i.id}
                    style={{
                      display: "grid",
                      gap: "0.55rem",
                      width: "100%",
                      padding: "0.75rem 0",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
                      <div style={{ minWidth: 0, display: "grid", gap: "0.3rem" }}>
                        <strong style={{ fontSize: "0.96rem", lineHeight: 1.25 }}>
                          {pkgServices?.length ? "Package" : i.categoryName}: {i.title}
                        </strong>
                        {i.supplierName && (
                          <span className="badge" style={{ width: "fit-content", fontSize: "0.72rem" }}>
                            Supplier: {i.supplierName}
                          </span>
                        )}
                      </div>
                      <strong style={{ whiteSpace: "nowrap", fontSize: "0.98rem", color: "var(--primary)", flexShrink: 0 }}>
                        {pkgTotal > 0 ? formatINR(pkgTotal) : "Quote requested"}
                      </strong>
                    </div>
                    {pkgServices && pkgServices.length > 0 && (
                      <div
                        style={{
                          display: "grid",
                          width: "100%",
                          borderRadius: "10px",
                          background: "var(--page)",
                          border: "1px solid var(--border)",
                          overflow: "hidden",
                        }}
                        className="ek-small"
                      >
                        {pkgServices.map((svc, idx) => {
                          const row = calcSvc(svc);
                          return (
                            <div
                              key={idx}
                              style={{
                                display: "grid",
                                gap: "0.2rem",
                                padding: "0.6rem 0.75rem",
                                borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                              }}
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "0.6rem" }}>
                                <strong style={{ color: "var(--text)", fontSize: "0.86rem" }}>{svc.category}</strong>
                                {Number(svc.price) > 0 && (
                                  <strong style={{ whiteSpace: "nowrap", color: "var(--text)", fontSize: "0.86rem", flexShrink: 0 }}>
                                    {formatINR(row.total)}
                                  </strong>
                                )}
                              </div>
                              {Number(svc.price) > 0 && (
                                <div className="ek-caption text-muted">{row.label}</div>
                              )}
                              {svc.details ? (
                                <div
                                  className="text-muted"
                                  style={{
                                    fontSize: "0.8rem",
                                    lineHeight: 1.5,
                                    whiteSpace: "pre-wrap",
                                    overflowWrap: "anywhere",
                                  }}
                                >
                                  {svc.details}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {!i.listingId && <small> Remove this service and choose a supplier before sending.</small>}
                    {i.backups?.map((backup, index) => (
                      <span key={backup.id} style={{ display: "block" }} className="ek-small">
                        Choice {index + 2} &middot; {backup.title}{" "}
                        <button type="button" className="btn btn-secondary btn-sm"
                          onClick={() => replaceItems(items.map(item => item.id === i.id
                            ? { ...item, backups: item.backups?.filter(b => b.id !== backup.id) }
                            : item))}>Remove backup</button>
                      </span>
                    ))}
                  </div>
                  );
                })}
                <div className="pb-line" style={{ borderTop: "1px solid var(--border)", paddingTop: "0.5rem" }}>
                  <span>Estimated total</span>
                  <strong style={{ color: "var(--primary)" }}>
                    {formatINR(
                      items.reduce((sum, i) => {
                        const rawPkgServices = getItemPackageServices(i);
                        const pkgServices = rawPkgServices?.filter((s) => s.selected !== false);
                        if (pkgServices && pkgServices.length > 0 && pkgServices.some((s) => Number(s.price) > 0)) {
                          return (
                            sum +
                            pkgServices.reduce((sSum, svc) => {
                              const unitPrice = Number(svc.price) || 0;
                              const unit = (svc.price_unit || "").toUpperCase();
                              const isPerPlate = unit === "PER_PLATE" || (!unit && /cater/i.test(svc.category || ""));
                              return sSum + (isPerPlate && guestsNum > 0 ? unitPrice * guestsNum : unitPrice);
                            }, 0)
                          );
                        }
                        return sum + (i.price > 0 ? i.price * i.quantity : 0);
                      }, 0),
                    )}
                  </strong>
                </div>
              </div>

              {budgetStatus && (
                <div className={`alert ${budgetStatus.tone}`} role="status">
                  {budgetStatus.msg}
                </div>
              )}

              {duplicateCategories.length > 0 && (
                <div className="alert alert-warn" role="status">
                  You added more than one vendor in {duplicateCategories.join(", ")}. The total counts all of them. Keep
                  one per category for a clearer estimate.
                </div>
              )}

              {hasPerPlateItems && guestsNum > MAX_ITEM_QTY && (
                <div className="alert alert-warn" role="status">
                  Per-plate services are saved for up to {MAX_ITEM_QTY.toLocaleString("en-IN")} plates, so the total here is
                  lower than the real cost for {guestsNum.toLocaleString("en-IN")} guests. The supplier quote will use your
                  full guest count.
                </div>
              )}

              {!details.venuePincode.trim() && (
                <div className="alert alert-warn" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <span>Add your venue pincode to send this request. You can still save a draft.</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEventSubStep(1); goStep(0); }}>
                    Add pincode
                  </button>
                </div>
              )}

              {!items.length && (
                <button type="button" className="btn btn-secondary" onClick={() => goStep(1)}>
                  Add a service to continue
                </button>
              )}

              <label style={{ display: "flex", gap: "0.6rem", alignItems: "flex-start", fontSize: "0.9rem" }}>
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  style={{ width: "1.25rem", height: "1.25rem", marginTop: "0.1rem", flex: "0 0 auto" }}
                />
                <span>I agree to contact one supplier at a time per service, in my chosen order.</span>
              </label>
              <p className="ek-small text-muted" style={{ margin: 0 }}>
                By sending, you agree to our{" "}
                <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link to="/terms-and-conditions" target="_blank" rel="noopener noreferrer">
                  Terms
                </Link>
                .
              </p>

              <div
                className="card"
                style={{
                  padding: "0.75rem 1rem",
                  background: submissionFeePrompt ? "var(--soft, #fdf2f6)" : "var(--page)",
                  borderColor: submissionFeePrompt ? "var(--primary)" : "var(--border)",
                  display: "grid",
                  gap: "0.35rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.9rem" }}>Event order fee</strong>
                  <span className="badge" style={{ fontSize: "0.78rem" }}>
                    {submissionFeePrompt ? "₹100 required" : "Free (₹0) first order"}
                  </span>
                </div>
                {submissionFeePrompt ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--primary-dark)" }}>
                      {submissionFeePrompt}
                    </p>
                    {pendingFeeRequestId && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={feeCheckoutBusy}
                        onClick={() => void startSubmissionFeeRazorpay()}
                      >
                        {feeCheckoutBusy ? "Opening Razorpay…" : "Pay ₹100 via Razorpay →"}
                      </button>
                    )}
                  </div>
                ) : (
                  <small className="text-muted">
                    Your first event order is Free (₹0). Subsequent event orders require a ₹100 submission fee.
                  </small>
                )}
              </div>

              <div className="pb-actions">
                <button type="button" className="btn btn-secondary" onClick={() => { setEventSubStep(1); goStep(0); }}>
                  ← Back: Location &amp; Budget
                </button>
                <div className="pb-right">
                  <button type="button" className="btn btn-secondary" disabled={submitting || !user} onClick={() => void persistRequestOnBackend(false)}>
                    Save draft
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={submitting}
                    onClick={() => {
                      const blockers: Array<{ label: string; action?: () => void; actionLabel?: string }> = [];
                      if (!user) {
                        blockers.push({ label: "Sign in or register to send your event request." });
                      }
                      if (items.length === 0) {
                        blockers.push({
                          label: "Add at least one service or package.",
                          actionLabel: "Browse",
                          action: () => browseCategory(null),
                        });
                      } else if (!items.every((i) => i.listingId)) {
                        blockers.push({
                          label: "Select a supplier for every service in your package.",
                        });
                      }
                      if (!details.venuePincode.trim()) {
                        blockers.push({
                          label: "Venue pincode is required to send this request.",
                          actionLabel: "Add pincode →",
                          action: () => {
                            setEventSubStep(1);
                            goStep(0);
                          },
                        });
                      }
                      if (!termsAccepted) {
                        blockers.push({
                          label: "Please check the box agreeing to contact one supplier at a time per service.",
                        });
                      }
                      if (blockers.length > 0) {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                        setSendBlockers(blockers);
                        return;
                      }
                      setSubmitConfirmOpen(true);
                    }}
                  >
                    {submitting ? "Sending…" : "Send request"}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        <aside className="card pb-aside">
          {step !== 0 || items.length > 0 ? summary : (
            <>
              <h3 className="pb-aside-title">Your event so far</h3>
              {[
                ["Event", details.eventTypeName || "Not chosen"],
                ["Date", details.eventDate || "Not chosen"],
                ["Guests", guestsNum > 0 ? guestsNum.toLocaleString("en-IN") : "Not set"],
                ["Time", details.period || "Not chosen"],
                ["City", details.cityName || "Not chosen"],
                ...(items.length ? [["Estimated total", formatINR(estimatedTotal)]] : []),
              ].map(([label, value]) => (
                <div key={label} className="pb-aside-row">
                  <span>{label}</span><strong>{value}</strong>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={() => (eventSubStep === 0 ? goToLocationStep() : goStep(nextStep))}
              >
                {eventSubStep === 0 ? "Next: Location & Budget →" : hasServices ? "Next: Review package →" : "Next: Choose services →"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => navigate("/services")}
              >
                + Add Supplier / Services
              </button>
              {user && (
                <button type="button" className="btn btn-secondary" disabled={submitting}
                  onClick={() => void persistRequestOnBackend(false)}>
                  Save draft
                </button>
              )}
            </>
          )}
        </aside>
      </div>

      <dialog
        ref={summaryDialog}
        className="pb-sheet"
        aria-label="Package summary"
        onClick={(e) => {
          if (e.target === e.currentTarget) summaryDialog.current?.close();
        }}
      >
        <div className="pb-sheet-head">
          <div className="pb-sheet-head-title">
            <h3>Your package</h3>
            <span className="badge badge-gold">
              {items.length} {items.length === 1 ? "service" : "services"}
            </span>
          </div>
          <button
            type="button"
            className="pb-sheet-close"
            aria-label="Close package summary"
            onClick={() => summaryDialog.current?.close()}
          >
            ✕
          </button>
        </div>
        <div className="pb-sheet-body">{summary}</div>
        <div className="pb-sheet-foot">
          <button type="button" className="btn btn-primary pb-sheet-done" onClick={() => summaryDialog.current?.close()}>
            Done
          </button>
        </div>
      </dialog>

      {detailCard && (() => {
        const srv = detailCard.srv;
        const added = items.some((x) => x.listingId === srv.id);
        const media = detailData?.media?.length ? detailData.media : srv.cover ? [srv.cover] : [];
        const cities = detailData?.cities?.map((c) => c.name).filter(Boolean) ?? [];
        const eventTypes = detailData?.event_types?.map((e) => e.name).filter(Boolean) ?? [];
        return createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pb-detail-title"
            onClick={() => setDetailCard(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1200,
              background: "rgba(16, 24, 40, 0.55)",
              display: "grid",
              placeItems: "center",
              padding: "1rem",
            }}
          >
            <div
              className="card"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(640px, 100%)",
                maxHeight: "90dvh",
                overflowY: "auto",
                borderRadius: "18px",
                padding: "1.35rem",
                display: "grid",
                gap: "1rem",
                boxShadow: "0 24px 60px rgba(16, 24, 40, 0.28)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
                <div style={{ display: "grid", gap: "0.2rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <h2 id="pb-detail-title" style={{ margin: 0, fontSize: "1.2rem", color: "var(--primary-dark)" }}>
                      {srv.title}
                    </h2>
                    {srv.rating_average != null ? (
                      <span className="badge badge-gold">
                        ★ {Number(srv.rating_average).toFixed(1)} ({srv.rating_count ?? 0})
                      </span>
                    ) : (
                      <span className="badge">New</span>
                    )}
                  </div>
                  <span className="ek-small text-muted">
                    {srv.business_name} · {srv.category.name} · {detailData?.supplier?.city || srv.supplier_city || "India"}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close details"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDetailCard(null)}
                >
                  ✕
                </button>
              </div>

              {media.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: media.length > 1 ? "repeat(auto-fit, minmax(180px, 1fr))" : "1fr", gap: "0.6rem" }}>
                  {media.slice(0, 4).map((m, idx) => (
                    <img
                      key={m.id ?? idx}
                      src={m.file_url || undefined}
                      alt={srv.title}
                      style={{
                        width: "100%",
                        height: media.length === 1 ? "210px" : "140px",
                        objectFit: "cover",
                        borderRadius: "12px",
                        border: "1px solid var(--border)",
                      }}
                    />
                  ))}
                </div>
              )}

              <div
                style={{
                  padding: "0.9rem 1rem",
                  borderRadius: "12px",
                  background: "var(--soft)",
                  border: "1px solid var(--line)",
                  display: "grid",
                  gap: "0.3rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: "0.45rem", flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "1.15rem", color: "var(--primary)" }}>{formatINR(srv.price)}</strong>
                  <span className="ek-small text-muted">{formatPriceUnit(srv.price_unit)}</span>
                </div>
                <div className="ek-small text-muted">
                  {detailCard.est.amount !== null
                    ? `Estimated for your event: ${formatINR(detailCard.est.amount)} (${detailCard.est.basis})`
                    : detailCard.est.basis}
                </div>
              </div>

              {detailLoading ? (
                <p className="ek-small text-muted" style={{ margin: 0 }}>Loading full package details…</p>
              ) : (
                <div style={{ display: "grid", gap: "0.8rem" }}>
                  {detailData?.description && (
                    <div>
                      <strong style={{ display: "block", fontSize: "0.88rem", marginBottom: "0.25rem", color: "var(--primary-dark)" }}>
                        Package description
                      </strong>
                      <p className="ek-small" style={{ margin: 0, whiteSpace: "pre-line", lineHeight: 1.55 }}>
                        {detailData.description}
                      </p>
                    </div>
                  )}

                  {eventTypes.length > 0 && (
                    <div>
                      <strong style={{ display: "block", fontSize: "0.88rem", marginBottom: "0.35rem", color: "var(--primary-dark)" }}>
                        Suitable for events
                      </strong>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                        {eventTypes.map((ev) => (
                          <span key={ev} className="badge">{ev}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {(detailData?.serves_all_cities || cities.length > 0) && (
                    <div>
                      <strong style={{ display: "block", fontSize: "0.88rem", marginBottom: "0.25rem", color: "var(--primary-dark)" }}>
                        Service locations
                      </strong>
                      <p className="ek-small text-muted" style={{ margin: 0 }}>
                        {detailData?.serves_all_cities ? "Available across all cities" : cities.join(", ")}
                      </p>
                    </div>
                  )}

                  {detailData?.supplier?.about && (
                    <div>
                      <strong style={{ display: "block", fontSize: "0.88rem", marginBottom: "0.25rem", color: "var(--primary-dark)" }}>
                        About {detailData.supplier.business_name || srv.business_name}
                      </strong>
                      <p className="ek-small text-muted" style={{ margin: 0, lineHeight: 1.5 }}>
                        {detailData.supplier.about}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.6rem", paddingTop: "0.5rem", borderTop: "1px solid var(--border)" }}>
                <Link to={`/services/${srv.id}`} className="btn btn-secondary btn-sm">
                  Open full page
                </Link>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailCard(null)}>
                    Close
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${added ? "btn-secondary" : "btn-primary"}`}
                    onClick={() => toggleListingInPackage(srv)}
                  >
                    {added ? "Remove from cart" : "Add to cart"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      <ConfirmModal
        open={submitConfirmOpen}
        title="Submit event request?"
        message="For each service, we contact one supplier at a time in your chosen order. A decline, rejection or timeout moves to the next choice. Accepting a reply shares contact details."
        confirmLabel="Yes, Submit Request"
        onConfirm={() => {
          setSubmitConfirmOpen(false);
          void persistRequestOnBackend(true);
        }}
        onCancel={() => setSubmitConfirmOpen(false)}
      />

      {sendBlockers.length > 0 && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cannot send request yet"
          onClick={() => setSendBlockers([])}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: "rgba(15, 23, 42, 0.58)",
            display: "grid",
            alignItems: "start",
            justifyItems: "center",
            padding: "5.5rem 1rem 1rem",
            overflowY: "auto",
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(94vw, 26rem)",
              padding: "1.25rem",
              borderRadius: "16px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow: "0 20px 48px rgba(0,0,0,0.22)",
              display: "grid",
              gap: "0.85rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--primary-dark)" }}>
                Before you send
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSendBlockers([])}
                style={{
                  width: "30px",
                  height: "30px",
                  borderRadius: "999px",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--text)",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>
            <p className="ek-small text-muted" style={{ margin: 0 }}>
              Please complete the following before sending your request:
            </p>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: "0.45rem" }}>
              {sendBlockers.map((item) => (
                <li
                  key={item.label}
                  style={{
                    padding: "0.55rem 0.75rem",
                    borderRadius: "10px",
                    border: "1px solid color-mix(in srgb, var(--error, #b42318) 28%, var(--border))",
                    background: "color-mix(in srgb, var(--error, #b42318) 6%, var(--surface))",
                    color: "var(--error, #b42318)",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <span>• {item.label}</span>
                  {item.action && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flexShrink: 0, minHeight: "28px", padding: "0.15rem 0.55rem", fontSize: "0.75rem" }}
                      onClick={() => {
                        setSendBlockers([]);
                        item.action?.();
                      }}
                    >
                      {item.actionLabel || "Fix →"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setSendBlockers([])}>
                OK
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <ConfirmModal
        open={leaveConfirmOpen}
        title="Leave the package builder?"
        message="Your package is saved in this browser, so you can come back to it."
        confirmLabel="Leave"
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          navigate("/services");
        }}
        onCancel={() => setLeaveConfirmOpen(false)}
      />
      {detailModalListing && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={detailModalListing.title}
          onClick={() => setDetailModalListing(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 120,
            background: "rgba(18, 22, 33, 0.55)",
            display: "grid",
            placeItems: "center",
            padding: "1rem",
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(540px, 100%)",
              maxHeight: "88vh",
              overflowY: "auto",
              padding: "1.25rem",
              borderRadius: "18px",
              display: "grid",
              gap: "0.85rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem" }}>
              <div>
                <h3 style={{ margin: 0, color: "var(--primary-dark)" }}>{detailModalListing.title}</h3>
                <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
                  {detailModalListing.business_name} · {detailModalListing.category?.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close details"
                className="btn btn-secondary btn-sm"
                onClick={() => setDetailModalListing(null)}
              >
                ×
              </button>
            </div>
            {detailModalListing.cover?.file_url && (
              <img
                src={detailModalListing.cover.file_url}
                alt={detailModalListing.title}
                style={{ width: "100%", height: "210px", objectFit: "cover", borderRadius: "12px" }}
              />
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
              <strong style={{ fontSize: "1.15rem", color: "var(--primary)" }}>
                {formatINR(detailModalListing.price)}
              </strong>
              {detailModalListing.is_package && <span className="badge badge-gold">Ready-made Package</span>}
            </div>
            {(detailModalListing as PublicListingCard & { description?: string }).description && (
              <p className="ek-small text-muted" style={{ margin: 0, lineHeight: 1.55 }}>
                {(detailModalListing as PublicListingCard & { description?: string }).description}
              </p>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "0.25rem" }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDetailModalListing(null)}>
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default PackageBuilderPage;
