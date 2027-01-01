import LocationFields from "../../components/website/LocationFields";
import SearchableSelect from "../../components/ui/SearchableSelect";
import type { LocationSelection } from "../../components/website/LocationFields";
import { describeLocations, readLocations, type LocationRate } from "../../lib/locationRates";
import ListingMenus from "../../components/website/ListingMenus";
import { describeMenus, readMenus, type ListingMenu } from "../../lib/listingMenus";
import ListingPicker from "../../components/website/ListingPicker";
import { choiceIds, describeChoices, readChoices, type ListingChoice } from "../../lib/listingChoices";
import KycDocuments from "../../components/website/KycDocuments";
import ListingMediaPicker from "../../components/website/ListingMediaPicker";
import { describeVenue, emptyVenue, readVenue, venueReady, venueRates, venueUnits, validVenueRate, type VenueDetails } from "../../lib/venueDetails";
import { isVenueCategory } from "../../lib/venue";
import ProfileSummary from "../../components/website/ProfileSummary";
import { SupplierOverview } from "../../components/website/DashboardOverview";
import { supplierNavigation } from "../../components/website/supplierNavigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useLocation, useParams, useSearchParams } from "react-router-dom";


import {
  acceptSupplierLead,
  createPaymentOrder,
  createSupplierListing,
  declineSupplierLead,
  deleteListingMedia,
  deleteSupplierListing,
  fetchCatalogCategories,
  fetchCities,
  fetchEventTypes,
  fetchVenueTypes,
  fetchStates,
  fetchSubscriptionPlans,
  formatINR,
  formatPriceUnit,
  getPaymentInvoice,
  getSupplierDashboard,
  getSupplierKycDocuments,
  getSupplierLeadDetail,
  getSupplierListingDetail,
  getSupplierProfile,
  getSupplierSubscription,
  getSupplierSubscriptionHistory,
  markSupplierLeadDone,
  quoteSupplierLead,
  reorderListingMedia,
  replySupplierReview,
  searchCities,
  searchSupplierLeads,
  searchSupplierListings,
  searchSupplierPayments,
  searchSupplierReviews,
  setListingCoverMedia,
  submitSupplierListing,
  updateSupplierListing,
  updateSupplierProfile,
  uploadListingMedia,
  verifyPaymentOrder,
  type CategoryItem,
  type CityItem,
  type EventTypeItem,
  type KycDocument,
  type PublicReviewSummary,
  type StateItem,
  type SubscriptionPlan,
  type SupplierDashboard,
  type SupplierInvoice,
  type SupplierLeadCard,
  type SupplierLeadDetail,
  type SupplierListingCard,
  type SupplierListingDetail,
  type SupplierPaymentItem,
  type SupplierProfile,
  type SupplierReviewItem,
  type SupplierSubscriptionRecord,
  type SupplierSubscriptionStatus,
} from "../../api/platform";
import {
  ConfirmModal,
  DonutBreakdownChart,
  LineTrendSvg,
  MiniTrendChart,
  SkeletonCardGrid,
  StatusBadge,
} from "../../components/ui/PlatformUI";
import PortalWorkspace from "../../components/website/PortalWorkspace";
import SupportNotificationsPanel from "../../components/website/SupportNotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: "payment.failed", handler: () => void) => void;
    };
  }
}

type Section =
  | "dashboard"
  | "profile"
  | "kyc"
  | "listings"
  | "create-listing"
  | "leads"
  | "subscription"
  | "payments"
  | "reviews"
  | "support";

function ensureRazorpayLoaded(): Promise<boolean> {
  if (typeof window.Razorpay === "function") return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(typeof window.Razorpay === "function");
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function listingRate(item: SupplierListingCard) {
  const venueLabel = isVenueCategory(item.category.name) && venueUnits[item.price_unit];
  return venueLabel ? `${venueLabel} · ${formatINR(item.price)}`
    : `${item.category.name} · ${formatINR(item.price)} ${formatPriceUnit(item.price_unit)}`;
}

export function SupplierPortalPage({ section }: { section: Section }) {
  const { user, loading: accountLoading, refreshUser, isApprovedSupplier } = useAuth();
  const location = useLocation();
  const { showToast } = usePackage();
  const { listingId, leadId, paymentId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Business Profile & Onboarding State
  const [profile, setProfile] = useState<SupplierProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [profileStateId, setProfileStateId] = useState<number | "">("");
  const [profileCityId, setProfileCityId] = useState<number | "">("");
  const [profilePincode, setProfilePincode] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [profileAbout, setProfileAbout] = useState("");
  const [profileError, setProfileError] = useState("");

  // KYC
  const [kycDocs, setKycDocs] = useState<KycDocument[]>([]);

  // Pickers
  const [states, setStates] = useState<StateItem[]>([]);
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<CityItem[]>([]);
  const [cityLoading, setCityLoading] = useState(false);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const cityCacheRef = useRef<Map<string, CityItem[]>>(new Map());
  const cityReqIdRef = useRef(0);

  useEffect(() => {
    if (!cityDropdownOpen) return;
    const q = cityQuery.trim();
    const key = q.toLowerCase();
    if (q.length < 2) {
      setCityLoading(false);
      setCityResults([]);
      return;
    }
    const cached = cityCacheRef.current.get(key);
    if (cached) {
      setCityLoading(false);
      setCityResults(cached);
      return;
    }
    setCityLoading(true);
    const reqId = ++cityReqIdRef.current;
    const timer = window.setTimeout(() => {
      searchCities({ search: q, page_size: 20 })
        .then((res) => {
          if (reqId !== cityReqIdRef.current) return;
          const rows = Array.isArray(res?.results) ? res.results : [];
          cityCacheRef.current.set(key, rows);
          setCityResults(rows);
        })
        .catch(() => {
          if (reqId === cityReqIdRef.current) setCityResults([]);
        })
        .finally(() => {
          if (reqId === cityReqIdRef.current) setCityLoading(false);
        });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [cityQuery, cityDropdownOpen]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);

  // Dashboard (Page 10)
  const [dashboard, setDashboard] = useState<SupplierDashboard | null>(null);
  const [dashboardError, setDashboardError] = useState("");
  const [loadingDash, setLoadingDash] = useState(false);

  // Subscriptions & Payments (Page 11)
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedOrderPlanId, setSelectedOrderPlanId] = useState<number | null>(() => {
    const pid = searchParams.get("plan_id");
    return pid ? Number(pid) : null;
  });
  const [subStatus, setSubStatus] = useState<SupplierSubscriptionStatus | null>(null);
  const [subHistory, setSubHistory] = useState<SupplierSubscriptionRecord[]>([]);
  const [payments, setPayments] = useState<SupplierPaymentItem[]>([]);
  const [recordError, setRecordError] = useState("");
  const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
  const [paymentMessage, setPaymentMessage] = useState("");

  // Listings (Page 12)
  const [listings, setListings] = useState<SupplierListingCard[]>([]);
  const [listingSearch, setListingSearch] = useState("");
  const [viewingPackageDetail, setViewingPackageDetail] = useState(false);
  const [listingStatusTab, setListingStatusTab] = useState("ALL");
  const [listingView, setListingView] = useState<"grid" | "table">("grid");
  const [deleteListingId, setDeleteListingId] = useState<number | null>(null);
  const [editingListing, setEditingListing] = useState<SupplierListingDetail | null>(null);

  // Add / Edit Listing Fields
  const [lTitle, setLTitle] = useState("");
  const [lIsPackage, setLIsPackage] = useState(false);
  const [lPackageBusinesses, setLPackageBusinesses] = useState<
    Array<{ category: string; details: string; price: string; price_unit: string; files: File[] }>
  >([{ category: "", details: "", price: "", price_unit: "PER_EVENT", files: [] }]);
  const [lCatId, setLCatId] = useState<number | "">("");
  const [lPrice, setLPrice] = useState("");
  const [lPriceUnit, setLPriceUnit] = useState("PER_EVENT");
  const categoryName = categories.find(category => category.id === lCatId)?.name ?? "";
  const venueListing = isVenueCategory(categoryName);
  const [menus, setMenus] = useState<ListingMenu[]>([]);
  const [venue, setVenue] = useState<VenueDetails>(emptyVenue);
  const [venueTypes, setVenueTypes] = useState<string[]>([]);
  useEffect(() => {
    if (!venueListing || section !== "create-listing") return;
    let active = true;
    fetchVenueTypes().then(types => {
      if (active) setVenueTypes(types.map(type => type.name));
    }).catch(() => { if (active) setVenueTypes([]); });
    return () => { active = false; };
  }, [venueListing, section]);
  const [locations, setLocations] = useState<LocationRate[]>([]);
  const serviceCategory = categories.find(c => !isVenueCategory(c.name));
  const additionalRates = venueRates.filter(([key]) => key !== "rental" || lPriceUnit !== "PER_EVENT");
  const allowPerPlate = venueListing || /\bcater(?:ing|ers?)\b/i.test(categoryName);
  const needsPriceUnit = lPriceUnit === "PER_PLATE" && !allowPerPlate;
  const [lDesc, setLDesc] = useState("");
  const [listingEvents, setListingEvents] = useState<ListingChoice[]>([]);
  const [allCitiesSelected, setAllCitiesSelected] = useState(false);
  const [listingPlace, setListingPlace] = useState<LocationSelection>({ pincode: "", stateId: "", cityId: "", cityName: "" });
  const nationwide = !venueListing && allCitiesSelected;
  const [listingCities, setListingCities] = useState<ListingChoice[]>([]);
  const lEventTypeIds = choiceIds(listingEvents);
  const lCityIds = choiceIds(listingCities);
  const [mediaProgress, setMediaProgress] = useState("");
  const [listingMediaFiles, setListingMediaFiles] = useState<File[]>([]);
  const [listingFormError, setListingFormError] = useState("");
  const [listingStep, setListingStep] = useState(0);
  const [confirmSubmitListing, setConfirmSubmitListing] = useState(false);
  const [missingListingFields, setMissingListingFields] = useState<Array<{ label: string; step: number }>>([]);
  const [openListingMenuId, setOpenListingMenuId] = useState<number | null>(null);
  const listingDraftKey = `ek_supplier_listing_draft_${user?.id || "anon"}`;

  useEffect(() => {
    if (editingListing) return;
    try {
      const raw = localStorage.getItem(listingDraftKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d.lTitle === "string") setLTitle(d.lTitle);
      if (typeof d.lIsPackage === "boolean") setLIsPackage(d.lIsPackage);
      if (typeof d.lCatId === "number" || d.lCatId === "") setLCatId(d.lCatId);
      if (typeof d.lPrice === "string") setLPrice(d.lPrice);
      if (typeof d.lPriceUnit === "string") setLPriceUnit(d.lPriceUnit);
      if (typeof d.lDesc === "string") setLDesc(d.lDesc);
      if (Array.isArray(d.listingEvents)) setListingEvents(d.listingEvents);
      if (typeof d.allCitiesSelected === "boolean") setAllCitiesSelected(d.allCitiesSelected);
      if (Array.isArray(d.listingCities)) setListingCities(d.listingCities);
      if (typeof d.listingStep === "number") setListingStep(d.listingStep);
      if (Array.isArray(d.lPackageBusinesses) && d.lPackageBusinesses.length > 0) {
        setLPackageBusinesses(
          d.lPackageBusinesses.map((b: { category?: string; details?: string; price?: string; price_unit?: string }) => ({
            category: b.category || "",
            details: b.details || "",
            price: b.price || "",
            price_unit: b.price_unit || "PER_EVENT",
            files: [],
          })),
        );
      }
    } catch {
      // ignore corrupted draft
    }
  }, [listingDraftKey, editingListing]);

  useEffect(() => {
    if (editingListing) return;
    try {
      localStorage.setItem(
        listingDraftKey,
        JSON.stringify({
          lTitle,
          lIsPackage,
          lCatId,
          lPrice,
          lPriceUnit,
          lDesc,
          listingEvents,
          allCitiesSelected,
          listingCities,
          listingStep,
          lPackageBusinesses: lPackageBusinesses.map(({ category, details, price, price_unit }) => ({
            category,
            details,
            price,
            price_unit,
          })),
        }),
      );
    } catch {
      // ignore storage errors
    }
  }, [
    listingDraftKey,
    editingListing,
    lTitle,
    lIsPackage,
    lCatId,
    lPrice,
    lPriceUnit,
    lDesc,
    listingEvents,
    allCitiesSelected,
    listingCities,
    listingStep,
    lPackageBusinesses,
  ]);

  // Leads (Page 13)
  const [leadError, setLeadError] = useState(false);
  const [leads, setLeads] = useState<SupplierLeadCard[]>([]);
  const [leadTab, setLeadTab] = useState("ALL");
  const [leadSearch, setLeadSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState<SupplierLeadDetail | null>(null);
  const [leadDetailError, setLeadDetailError] = useState("");
  const [leadDetailAttempt, setLeadDetailAttempt] = useState(0);
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);
  const [quotePriceInput, setQuotePriceInput] = useState("");
  const [quoteMessageInput, setQuoteMessageInput] = useState("");
  const [acceptMsgInput, setAcceptMsgInput] = useState("");
  const [declineReasonInput, setDeclineReasonInput] = useState("");
  const [declineModalOpen, setDeclineModalOpen] = useState(false);

  // Reviews (Page 14 / supplier reviews)
  const [supReviews, setSupReviews] = useState<SupplierReviewItem[]>([]);
  const [supReviewSummary, setSupReviewSummary] = useState<PublicReviewSummary | null>(null);
  const [ratingFilter, setRatingFilter] = useState<number | "">("");
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const [busy, setBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const activeCheckout = useRef(false);

  const inboxPage = section === "support";
  useEffect(() => {
    if (inboxPage) return;
    Promise.allSettled([
      fetchStates(),
      fetchCatalogCategories(),
      fetchEventTypes(),
      fetchSubscriptionPlans(),
    ]).then(([st, cat, ev, pl]) => {
      if (st.status === "fulfilled" && Array.isArray(st.value)) setStates(st.value);
      if (cat.status === "fulfilled" && Array.isArray(cat.value)) {
        setCategories(cat.value);
        const first = cat.value.find(c => !isVenueCategory(c.name));
        if (first) setLCatId(prev => prev || first.id);
      }
      if (ev.status === "fulfilled" && Array.isArray(ev.value)) setEventTypes(ev.value);
      if (pl.status === "fulfilled" && Array.isArray(pl.value)) {
        setPlans(pl.value);
        if (pl.value.length > 0) {
          setSelectedOrderPlanId((prev) => prev ?? pl.value[0].id);
        }
      }
    });
  }, [inboxPage]);


  const [editingBusiness, setEditingBusiness] = useState(false);
  function fillBusinessProfile(prof: SupplierProfile) {
    setProfile(prof);
    setBusinessName(prof.business_name);
    setOwnerName(prof.owner_name ?? "");
    setProfileStateId(prof.state_id ?? "");
    setProfileCityId(prof.city_id ?? "");
    setProfilePincode(prof.pincode ?? "");
    setProfileAddress(prof.address ?? "");
    setProfileAbout(prof.about ?? "");
  }

  const supplierRefreshVersion = useRef(0);

  async function refreshSupplierData() {
    if (!user) return;
    const version = ++supplierRefreshVersion.current;
    setProfileLoading(true);
    setSubStatus(null);
    try {
      const prof = await getSupplierProfile();
      if (version !== supplierRefreshVersion.current) return;
      fillBusinessProfile(prof);
      if (prof.approval_status !== "APPROVED") {
        await refreshUser();
        return;
      }
    } catch {
      if (version !== supplierRefreshVersion.current) return;
      setProfile(null);
      setSubStatus(null);
      return;
    } finally {
      if (version === supplierRefreshVersion.current) setProfileLoading(false);
    }

    if (!isApprovedSupplier) return;

    setLoadingDash(true);
    setDashboardError("");
    const [dashRes, kycRes, listRes, leadRes, subRes, histRes, payRes] =
      await Promise.allSettled([
        getSupplierDashboard(),
        getSupplierKycDocuments(),
        searchSupplierListings({
          ...(listingStatusTab !== "ALL"
            ? { status: listingStatusTab as SupplierListingCard["status"] }
            : {}),
          page: 1,
          page_size: 50,
        }),
        searchSupplierLeads({ page: 1, page_size: 50 }),
        getSupplierSubscription(),
        getSupplierSubscriptionHistory(),
        searchSupplierPayments({ page: 1, page_size: 25 }),
      ]);

    if (version !== supplierRefreshVersion.current) return;
    if (dashRes.status === "fulfilled") {
      setDashboard(dashRes.value);
    } else {
      setDashboardError(
        dashRes.reason instanceof Error
          ? dashRes.reason.message
          : "Dashboard unavailable until supplier approval.",
      );
    }
    setLoadingDash(false);

    if (kycRes.status === "fulfilled" && Array.isArray(kycRes.value)) {
      setKycDocs(kycRes.value);
    }
    if (listRes.status === "fulfilled") {
      setListings(listRes.value.results ?? []);
    }
    setLeadError(leadRes.status === "rejected");
    if (leadRes.status === "fulfilled") {
      setLeads(leadRes.value.results ?? []);
    }
    setSubStatus(subRes.status === "fulfilled" ? subRes.value : null);
    if (histRes.status === "fulfilled") setSubHistory(histRes.value ?? []);
    if (payRes.status === "fulfilled") setPayments(payRes.value.results ?? []);
  }

  useEffect(() => {
    if (section === "support") return;
    void refreshSupplierData();
    return () => { supplierRefreshVersion.current += 1; };
  }, [user?.id, isApprovedSupplier, section, listingStatusTab]);

  useEffect(() => {
    if (!isApprovedSupplier || section !== "reviews") return;
    searchSupplierReviews({
      ...(ratingFilter !== "" ? { rating: Number(ratingFilter) } : {}),
      page: 1,
      page_size: 25,
    })
      .then((res) => {
        setSupReviews(res.results ?? []);
        setSupReviewSummary(res.summary ?? null);
      })
      .catch(() => undefined);
  }, [isApprovedSupplier, section, ratingFilter]);

  useEffect(() => {
    let active = true;
    setRecordError("");
    setInvoice(null);
    if (paymentId && isApprovedSupplier) {
      getPaymentInvoice(Number(paymentId)).then(result => {
        if (active) setInvoice(result);
      }).catch(() => { if (active) setRecordError("This invoice could not be loaded. Check the payment status and try again."); });
      return () => { active = false; };
    }
    if (!listingId || !isApprovedSupplier) {
      setEditingListing(null);
      return;
    }
    setEditingListing(null);
    getSupplierListingDetail(Number(listingId))
      .then((det) => {
        if (!active) return;
        setEditingListing(det);
        setLTitle(det.title);
        setLCatId(det.category.id);
        setLPrice(det.price);
        setLPriceUnit(det.price_unit);
        const details = isVenueCategory(det.category.name)
          ? readVenue(det.description ?? "")
          : { description: det.description ?? "", venue: emptyVenue };
        const savedMenus = readMenus(details.description);
        setMenus(savedMenus.menus);
        const savedLocations = readLocations(savedMenus.description);
        setLocations(savedLocations.rates);
        const manual = readChoices(savedLocations.description);
        setLDesc(manual.description);
        setAllCitiesSelected(det.serves_all_cities === true);
        setListingPlace({ pincode: "", stateId: "", cityId: "", cityName: "" });
        setVenue(details.venue);
        setListingEvents([...det.event_types, ...manual.events]);
        setListingCities([...det.cities.map(city => ({ id: city.id, name: [city.name, city.state || city.state_code].filter(Boolean).join(", ") })), ...manual.cities]);
      })
      .catch((err) => {
        if (active) setRecordError(err instanceof Error ? err.message : "Could not load listing.");
      });
    return () => { active = false; };
  }, [listingId, paymentId, isApprovedSupplier]);

  useEffect(() => {
    if (!leadId || !isApprovedSupplier) return;
    let active = true;
    setLeadDetailError("");
    setSelectedLead(null);
    getSupplierLeadDetail(Number(leadId)).then((result) => {
      if (!active) return;
      setSelectedLead(result);
      setQuotePriceInput(result.quoted_price ?? "");
      setQuoteMessageInput(result.supplier_message ?? "");
      setLeads((previous) => {
        const exists = previous.some((item) => item.id === result.id);
        return exists
          ? previous.map((item) => item.id === result.id ? { ...item, ...result } : item)
          : [result, ...previous];
      });
    }).catch((error) => {
      if (active) setLeadDetailError(error instanceof Error ? error.message : "Could not load this lead.");
    });
    return () => { active = false; };
  }, [leadId, isApprovedSupplier, leadDetailAttempt]);

  function resetListingForm() {
    setListingMediaFiles([]);
    setListingFormError("");
    setEditingListing(null);
    setLCatId(serviceCategory?.id ?? "");
    setLPriceUnit("PER_EVENT");
    setLTitle("");
    setLPrice("");
    setLDesc("");
    setVenue(emptyVenue);
    setMenus([]);
    setLocations([]);
    setListingEvents([]);
    setListingCities([]);
    setAllCitiesSelected(false);
    setListingPlace({ pincode: "", stateId: "", cityId: "", cityName: "" });
  }

  async function handleUpdateSupplier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileError("");
    if (!profileCityId) {
      setProfileError("Select a city or village.");
      return;
    }
    setBusy(true);
    try {
      const updated = await updateSupplierProfile({
        business_name: businessName.trim(),
        ...(profileCityId ? { city_id: Number(profileCityId) } : {}),
        pincode: profilePincode.trim(),
        owner_name: ownerName.trim(),
        address: profileAddress.trim(),
        about: profileAbout.trim(),
      });
      fillBusinessProfile(updated);
      setEditingBusiness(false);
      await refreshUser();
      showToast("Supplier business profile updated!", { tone: "success" });
    } catch (err) {
        setProfileError(
        err instanceof Error ? err.message : "Could not update profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleAttemptSubmitListing() {
    const missing: Array<{ label: string; step: number }> = [];
    const packageFiles = lIsPackage ? lPackageBusinesses.flatMap((b) => b.files) : [];
    const allMediaFiles = [...listingMediaFiles, ...packageFiles];
    const hasPhoto = Boolean(editingListing?.media.some((item) => item.media_type !== "VIDEO"))
      || allMediaFiles.some((file) => file.type.startsWith("image/"));
    const packageTotalVal = lPackageBusinesses.reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    if (!lTitle.trim()) {
      missing.push({ label: lIsPackage ? "Package title" : "Listing title", step: 0 });
    }
    if (!lIsPackage && !lCatId) {
      missing.push({ label: "Category", step: 0 });
    }
    if (!venueListing && !nationwide && lCityIds.length === 0) {
      missing.push({ label: "Service coverage (choose All cities or select a city)", step: 0 });
    }
    if (venueListing && !venueReady(venue)) {
      missing.push({ label: "Venue details (type, setting, address & guest capacity)", step: 0 });
    }
    if (lIsPackage) {
      if (packageTotalVal <= 0) {
        missing.push({ label: "At least one package service with a valid price", step: 0 });
      }
    } else {
      if (!lPrice.trim() || Number(lPrice) <= 0) {
        missing.push({ label: "Price (must be greater than 0)", step: 1 });
      }
      if (needsPriceUnit || lPriceUnit === "__other__" || !lPriceUnit.trim()) {
        missing.push({ label: "Price unit", step: 1 });
      }
    }
    if (!hasPhoto) {
      missing.push({
        label: lIsPackage ? "At least one photo (add inside a package category)" : "At least one photo",
        step: lIsPackage ? 0 : 2,
      });
    }

    if (missing.length > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setMissingListingFields(missing);
      return;
    }
    setConfirmSubmitListing(true);
  }

  async function handleSaveOrSubmitListing(submitForApproval: boolean) {
    if (!canPost || busy) return;
    setListingFormError("");
    const packageFiles = lIsPackage ? lPackageBusinesses.flatMap((b) => b.files) : [];
    const allMediaFiles = [...listingMediaFiles, ...packageFiles];
    const packageTotalVal = lPackageBusinesses.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    if (submitForApproval && !editingListing?.media.some(item => item.media_type !== "VIDEO")
      && !allMediaFiles.some(file => file.type.startsWith("image/"))) {
      setListingFormError("Add at least one photo before submitting, or save as a draft.");
      return;
    }
    if (!lTitle.trim() || (!lIsPackage && (!lCatId || !lPrice.trim())) || (lIsPackage && packageTotalVal <= 0)) {
      setListingFormError(lIsPackage ? "Package title and at least one business price are required." : "Title, category, and price are required.");
      return;
    }
    if (venueListing && submitForApproval && !venueReady(venue)) {
      setListingFormError("Enter the venue type, setting, address and a whole-number guest capacity above zero.");
      return;
    }
    if (venueListing && [lPrice, ...additionalRates.map(([key]) => venue[key]).filter(Boolean)]
      .some(value => value && !validVenueRate(value))) {
      setListingFormError("Enter positive venue rates with up to two decimal places.");
      return;
    }
    if (allowPerPlate && menus.some(menu => !menu.name.trim() || !validVenueRate(menu.price))) {
      setListingFormError("Give each menu a name and a positive price per plate, or remove the unused menu.");
      return;
    }
    const rates = locations.filter(row => row.name.trim() || row.inside || row.outside);
    if (rates.some(row => !row.name.trim() || !(row.inside || row.outside) ||
      [row.inside, row.outside].some(amount => amount && !validVenueRate(amount)))) {
      setListingFormError("Enter a venue name and at least one positive inside or outside rate, or remove the venue.");
      return;
    }
    const text = describeLocations(describeChoices(lDesc, listingEvents, nationwide ? [] : listingCities), rates);
    const description = describeMenus(text, allowPerPlate ? menus : []);
    const listingDescription = venueListing ? describeVenue(description, {
      ...venue, rental: lPriceUnit === "PER_EVENT" ? undefined : venue.rental,
    }) : description;
    if (venueListing && listingCities.length !== 1) {
      setListingFormError("Choose one state and one city for this venue.");
      return;
    }
    if (submitForApproval && !nationwide && !lCityIds.length) {
      setListingFormError(venueListing ? "Select a venue city from the search results." :
        "Choose All cities or select at least one service city from the search results.");
      return;
    }
    const coverage = { serves_all_cities: nationwide, city_ids: nationwide ? [] : lCityIds };
    const packageTotal = lPackageBusinesses.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const effectivePrice = lIsPackage ? String(packageTotal) : lPrice.trim();
    const effectiveUnit = lIsPackage ? "PER_PACKAGE" : lPriceUnit;
    if (!lIsPackage && (needsPriceUnit || lPriceUnit === "__other__" || !lPriceUnit.trim())) {
      setListingFormError(
        lPriceUnit === "__other__" || !lPriceUnit.trim()
          ? "Please enter your custom price unit."
          : "Choose a price unit for this category and check the price before saving.",
      );
      return;
    }
    if (lIsPackage && packageTotal <= 0) {
      setListingFormError("Enter a valid price for at least one business in the package.");
      return;
    }
    const packagePayload = lIsPackage
      ? {
          is_package: true,
          package_businesses: lPackageBusinesses
            .filter((b) => b.category.trim() && b.category !== "__other__")
            .map(({ category, details, price, price_unit }) => ({
              category: category.trim(),
              details: details.trim(),
              ...(price.trim() ? { price: price.trim() } : {}),
              ...(price_unit && price_unit !== "__other__" ? { price_unit } : {}),
            })),
        }
      : { is_package: false };
    const effectiveCatId = Number(lCatId) || categories[0]?.id || 1;
    setBusy(true);
    try {
      let current: SupplierListingDetail;
      if (editingListing) {
        current = await updateSupplierListing({
          id: editingListing.id,
          category_id: effectiveCatId,
          title: lTitle.trim(),
          price: effectivePrice,
          price_unit: effectiveUnit,
          description: listingDescription,
          event_type_ids: lEventTypeIds,
          ...coverage,
          ...packagePayload,
        });
      } else {
        current = await createSupplierListing({
          category_id: effectiveCatId,
          title: lTitle.trim(),
          price: effectivePrice,
          price_unit: effectiveUnit,
          description: listingDescription,
          ...(lEventTypeIds.length ? { event_type_ids: lEventTypeIds } : {}),
          ...coverage,
          ...packagePayload,
        });
      }

      // Keep the draft ID and remove each successful upload so retrying cannot duplicate them.
      setEditingListing(current);
      const uploadedImageCount = allMediaFiles.filter((file) => file.type.startsWith("image/")).length;
      if ((current.serves_all_cities ?? false) !== nationwide) {
        setListingFormError("The server did not confirm your selected service coverage. Check the listing before submitting it for approval.");
        return;
      }
      for (const [index, file] of allMediaFiles.entries()) {
        setMediaProgress("Uploading " + (index + 1) + " of " + allMediaFiles.length + " · " + file.name);
        try {
          const uploaded = await uploadListingMedia({ listing_id: current.id, file });
          current = { ...current, media: [...(current.media ?? []), uploaded] };
          setEditingListing(current);
          setListingMediaFiles(remaining => remaining.filter(item => item !== file));
          if (lIsPackage) {
            setLPackageBusinesses(prev => prev.map(b => ({ ...b, files: b.files.filter(f => f !== file) })));
          }
        } catch (error) {
          setListingFormError("Listing saved. Could not upload " + file.name + ". " +
            (error instanceof Error ? error.message : "Try saving again."));
          return;
        }
      }
      setMediaProgress("");

      if (submitForApproval) {
        current = await submitSupplierListing(current.id);
        try { localStorage.removeItem(listingDraftKey); } catch { /* ignore */ }
        showToast(
          `${uploadedImageCount ? `${uploadedImageCount} image${uploadedImageCount === 1 ? "" : "s"} uploaded successfully. ` : ""}Listing submitted for admin approval!`,
          { tone: "success" },
        );
      } else {
        showToast(
          `${uploadedImageCount ? `${uploadedImageCount} image${uploadedImageCount === 1 ? "" : "s"} uploaded successfully. ` : ""}Listing saved.`,
          { tone: "success" },
        );
      }
      setEditingListing(current);
      await refreshSupplierData();
      if (submitForApproval || !listingId) {
        navigate(`/supplier/listings/${current.id}${submitForApproval ? "" : "/edit"}`, { replace: true });
      }
    } catch (err) {
      setListingFormError(
        err instanceof Error ? err.message : "Could not save listing.",
      );
    } finally {
      setMediaProgress("");
      setBusy(false);
    }
  }

  async function startRazorpayCheckout(plan: SubscriptionPlan) {
    if (activeCheckout.current) return;
    if (profile?.approval_status !== "APPROVED" || Number(plan.price) < 1) {
      setPaymentMessage(profile?.approval_status !== "APPROVED" ? "Your business profile needs approval before you can purchase a plan." : "This plan is available through support.");
      return;
    }
    activeCheckout.current = true;
    setCheckoutBusy(true);
    setPaymentMessage("");
    let paymentFailed = false;
    let verifying = false;

    function finishCheckout() {
      activeCheckout.current = false;
      setCheckoutBusy(false);
    }

    try {
      const ready = await ensureRazorpayLoaded();
      if (!ready || !window.Razorpay) {
        throw new Error("Could not load Razorpay. Check your connection and try again.");
      }
      const order = await createPaymentOrder(plan.id);
      const checkout = new window.Razorpay({
        ...order.checkout,
        modal: {
          ondismiss: () => {
            if (verifying) return;
            setPaymentMessage(paymentFailed ? "Payment failed. Check payment history before trying again." : "Checkout closed. Check payment history if you completed a payment.");
            finishCheckout();
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          if (verifying) return;
          verifying = true;
          setPaymentMessage("Verifying your payment...");
          try {
            const payment = await verifyPaymentOrder(response);
            if (payment.status !== "PAID") {
              setPaymentMessage("Payment is pending. Check payment history before trying again.");
              return;
            }
            setPaymentMessage(payment.invoice_number
              ? `Payment confirmed. Invoice #${payment.invoice_number} is available in payment history.`
              : "Payment confirmed. Check Subscriptions for the plan's start and end dates.");
            showToast("Subscription payment confirmed.", { tone: "success" });
            await refreshSupplierData();
          } catch {
            setPaymentMessage("Payment could not be confirmed yet. Check payment history before trying again.");
          } finally {
            finishCheckout();
          }
        },
      });
      checkout.on("payment.failed", () => {
        paymentFailed = true;
        setPaymentMessage("Payment failed. You can retry in checkout or close it to check payment history.");
      });
      checkout.open();
    } catch (error) {
      setPaymentMessage(error instanceof Error ? error.message : "Could not start checkout.");
      finishCheckout();
    }
  }

  if (accountLoading) return <div className="container ek-page" role="status">Loading your workspace...</div>;

  if (!user || !isApprovedSupplier) return null;

  const billingView = searchParams.get("view");
  const showingHistory = location.pathname.endsWith("/subscription/history") || billingView === "history";
  const showingPayments = !showingHistory && (billingView === "payments" ||
    (section === "payments" && !searchParams.has("plan_id")));
  const showingPlans = !showingHistory && !showingPayments;
  const supplierLinks = supplierNavigation(location.pathname, dashboard?.cards.new_leads);
  const query = searchParams.get("q") ?? "";
  const filter = searchParams.get("filter") ?? "";
  const matches = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const durations = [...new Set(plans.map(plan => plan.duration_months))].sort((a, b) => a - b);
  const statuses = [...new Set((showingHistory ? subHistory : payments).map(item => item.status))];
  const visiblePlans = plans.filter(plan =>
    (matches(plan.name) && (!filter || String(plan.duration_months) === filter)) ||
    (subStatus?.has_active_plan && subStatus.current?.plan_id === plan.id),
  );
  const visibleHistory = subHistory.filter(item => matches(item.plan_name) && (!filter || item.status === filter));
  const visiblePayments = payments.filter(item => matches([item.plan_name, item.invoice_number].join(" ")) && (!filter || item.status === filter));

  function updateFilters(text: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (text) next.set("q", text);
    else next.delete("q");
    if (value) next.set("filter", value);
    else next.delete("filter");
    setInvoice(null);
    setSearchParams(next, { replace: true });
  }

  const selectedPlan =
    plans.find((p) => p.id === selectedOrderPlanId) ?? plans[0] ?? null;

  const filteredListings = listings.filter((l) => {
    if (!listingSearch.trim()) return true;
    const q = listingSearch.trim().toLowerCase();
    return (
      l.title.toLowerCase().includes(q) ||
      l.category.name.toLowerCase().includes(q)
    );
  });

  function listingActions(item: SupplierListingCard) {
    const isOpen = openListingMenuId === item.id;
    return (
      <div style={{ position: "relative", display: "inline-block" }}>
        <button
          type="button"
          aria-label="Listing options"
          aria-expanded={isOpen}
          onClick={(e) => {
            e.stopPropagation();
            setOpenListingMenuId(isOpen ? null : item.id);
          }}
          style={{
            width: "2rem",
            height: "2rem",
            borderRadius: "999px",
            border: "1px solid var(--border)",
            background: "var(--surface)",
            color: "var(--text)",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
            fontSize: "1.1rem",
            lineHeight: 1,
            boxShadow: "var(--shadow)",
          }}
        >
          ⋮
        </button>
        {isOpen && (
          <div
            role="menu"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              top: "2.35rem",
              right: 0,
              minWidth: "10.5rem",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              boxShadow: "var(--shadow-hover, 0 12px 28px rgba(0,0,0,0.12))",
              padding: "0.35rem",
              display: "grid",
              gap: "0.2rem",
              zIndex: 20,
            }}
          >
            <Link
              className="btn btn-ghost btn-sm"
              style={{ justifyContent: "flex-start" }}
              to={`/supplier/listings/${item.id}`}
              onClick={() => setOpenListingMenuId(null)}
            >
              View details
            </Link>
            {canPost && item.status !== "PENDING_APPROVAL" && (
              <Link
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: "flex-start" }}
                to={`/supplier/listings/${item.id}/edit`}
                onClick={() => setOpenListingMenuId(null)}
              >
                Edit / Media
              </Link>
            )}
            {canPost && (item.status === "DRAFT" || item.status === "REJECTED") && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: "flex-start", color: "var(--primary)" }}
                onClick={async () => {
                  setOpenListingMenuId(null);
                  try {
                    if (isVenueCategory(item.category.name)) {
                      const draft = await getSupplierListingDetail(item.id);
                      if (!venueReady(readVenue(draft.description ?? "").venue)) {
                        navigate(`/supplier/listings/${item.id}/edit`);
                        showToast("Complete the venue details before submitting.", { tone: "info" });
                        return;
                      }
                    }
                    await submitSupplierListing(item.id);
                    showToast("Submitted for approval!", { tone: "success" });
                    await refreshSupplierData();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Cannot submit.", { tone: "error" });
                  }
                }}
              >
                Submit for Approval
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ justifyContent: "flex-start", color: "var(--error)" }}
              onClick={() => {
                setOpenListingMenuId(null);
                setDeleteListingId(item.id);
              }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    );
  }

  const matchingLeads = leads.filter((l) => {
    const q = leadSearch.trim().toLowerCase();
    if (q && !`${l.id} ${l.category} ${l.event_type} ${l.city}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
  const stages = [
    ["NEW", "New or viewed", "#3877ad"],
    ["QUOTED", "Quoted", "#b57518"],
    ["ACCEPTED", "Accepted", "#168064"],
    ["CLOSED", "Closed", "#965275"],
  ];
  function stage(lead: SupplierLeadCard) {
    if (lead.is_expired) return "CLOSED";
    if (lead.status === "SENT" || lead.status === "VIEWED") return "NEW";
    return ["QUOTED", "ACCEPTED"].includes(lead.status) ? lead.status : "CLOSED";
  }
  const filteredLeads = matchingLeads.filter(l => leadTab === "ALL" || stage(l) === leadTab);
  const counts = stages.map(([id]) => matchingLeads.filter(l => stage(l) === id).length);


  if (section === "support") {
    const support = location.pathname.endsWith("/support");
    return <PortalWorkspace mode="supplier" links={supplierLinks}
      title={support ? "Help & support" : "Notifications"}
      description={support ? "Ask a question or follow up on a ticket." : "Open a business update to see the related listing, lead or payment."}>
      <SupportNotificationsPanel scope="supplier" />
    </PortalWorkspace>;
  }

  const businessComplete = Boolean(profile?.business_name?.trim() && profile.city_id && /^\d{6}$/.test(profile.pincode?.trim()));
  const canPost = profile?.approval_status === "APPROVED" && subStatus?.has_active_plan === true;
  if (!profile || profile.approval_status !== "APPROVED") {
    return (
      <PortalWorkspace mode="supplier" links={supplierLinks} title="Supplier workspace"
        description={profileLoading ? "Checking business profile..." : "Could not verify your business profile."}>
        {!profileLoading && <button className="btn btn-secondary" onClick={() => void refreshSupplierData()}>Retry</button>}
      </PortalWorkspace>
    );
  }

  const gallery = location.pathname.endsWith("/media");
  if (paymentId) {
    return (
      <PortalWorkspace mode="supplier" links={supplierLinks} title="Payment invoice"
        description="Review the invoice or save a PDF for your records."
        action={<Link className="btn btn-secondary" to="/supplier/subscription?view=payments">Back to payments</Link>}>
        {recordError ? <p role="alert">{recordError}</p> : !invoice ? <p role="status">Loading invoice...</p> : (
          <section className="ek-print-invoice">

                  <div className="card" style={{ background: "var(--soft)", display: "grid", gap: "0.45rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong>Tax Invoice #{invoice.invoice_number} ({invoice.invoice_date})</strong>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                        Print / Save PDF
                      </button>
                    </div>
                    <div className="ek-small">
                      <strong>Seller:</strong> {invoice.seller.name} ({invoice.seller.gstin}) · {invoice.seller.address}
                    </div>
                    <div className="ek-small">
                      <strong>Buyer:</strong> {invoice.buyer.business_name} ({invoice.buyer.city}) · {invoice.buyer.email}
                    </div>
                    <div className="ek-small">
                      <strong>Item:</strong> {invoice.item.description} ({invoice.item.period_from} to {invoice.item.period_to}) — <strong>{formatINR(invoice.amount)}</strong>
                    </div>
                  </div>
          </section>
        )}
      </PortalWorkspace>
    );
  }

  if (listingId && (section === "listings" || !editingListing || editingListing.id !== Number(listingId))) {
    const item = editingListing?.id === Number(listingId) ? editingListing : null;
    return (
      <PortalWorkspace mode="supplier" links={supplierLinks} title={gallery ? "Listing media" : "Listing details"}
        description={item?.title ?? "Your service listing"}>
        {recordError ? <p role="alert">{recordError}</p> : !item ? <p role="status">Loading listing...</p> : (
          <section className="card" style={{ display: "grid", gap: "1rem" }}>
            <div className="ek-portal-item-actions">
              <Link className="btn btn-secondary" to="/supplier/listings">← Back to listings</Link>
              <Link className="btn btn-secondary" to={`/supplier/listings/${item.id}${gallery ? "" : "/media"}`}>{gallery ? "Listing details" : "View media"}</Link>
              {canPost && item.status !== "PENDING_APPROVAL" && <Link className="btn btn-primary" to={`/supplier/listings/${item.id}/edit`}>Edit listing & media</Link>}
            </div>
            {gallery ? (
              item.media.length ? <div className="ek-grid">{item.media.map(file =>
                file.media_type === "VIDEO" ? <video key={file.id} controls src={file.file_url || undefined} style={{width:"100%"}} />
                  : <img key={file.id} src={file.file_url || undefined} alt={file.caption || item.title} style={{width:"100%",borderRadius:12}} />
              )}</div> : <p>No photos or videos uploaded yet.</p>
            ) : (
              <>
                <div><StatusBadge status={item.status} /></div>
                <strong>{listingRate(item)}</strong>
                {item.status_reason && <p>{item.status_reason}</p>}
                <p style={{ whiteSpace: "pre-line" }}>{item.description || "No description yet."}</p>
                <div>Events: {item.event_types.map(event => event.name).join(", ") || "None selected"}</div>
                <div>Locations: {item.serves_all_cities ? "All cities (Pan India)" : item.cities.map(city => city.name).join(", ") || "None selected"}</div>
              </>
            )}
          </section>
        )}
      </PortalWorkspace>
    );
  }

  const headings = {
    dashboard: { title: profile?.business_name || "Supplier overview", description: "See new leads, connected jobs, and your current listing allowance." },
    profile: { title: "Business profile", description: "Manage the business details customers see." },
    kyc: { title: "Verification documents", description: "Verify your bank account and manage business documents." },
    listings: { title: "Service listings", description: "Manage your published services and check which drafts need attention." },
    "create-listing": { title: listingId ? "Edit listing" : "New listing", description: "Describe your service, set its price, and add portfolio photos." },
    subscription: { title: "Subscription plans", description: "Compare limits and see when your current or upcoming plan runs." },
    payments: { title: "Payments & invoices", description: "Check payment status and open invoices for confirmed payments." },
    leads: { title: leadId ? `Lead #${leadId}` : "Leads & jobs", description: "Review incoming requests, respond with a quote, and track connected jobs." },
    reviews: { title: "Customer reviews", description: "Read feedback on completed services and respond publicly." },
  };
  const heading = section === "subscription" || section === "payments"
    ? { title: "Subscription & billing", description: "Manage your plan and invoices." }
    : headings[section];

  return (
    <PortalWorkspace
      mode="supplier"
      title={heading.title}
      description={heading.description}
      links={supplierLinks}
      action={isApprovedSupplier && (leadId && section === "leads"
        ? <Link className="btn btn-secondary" to="/supplier/leads">Back to leads</Link>
        : section === "listings" && canPost
          ? <Link className="btn btn-primary" to="/supplier/listings/create" onClick={resetListingForm}>New listing</Link>
          : section === "dashboard" && <Link className="btn btn-primary" to="/supplier/leads">View leads</Link>)}
    >
          {section === "kyc" && (
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Bank account and documents</h2>
              <p>Manage bank verification and supporting documents from your business profile.</p>
              <Link className="btn btn-primary" to="/supplier/profile">Open business profile</Link>
            </section>
          )}
          {section === "profile" && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              {profileLoading ? (
                <p className="text-muted">Loading supplier profile…</p>
              ) : (
                section === "profile" ? (

                  <div style={{ display: "grid", gap: "1rem" }}>
                    <section
                      className="card"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "0.85rem",
                        background: "linear-gradient(120deg, var(--soft), var(--soft-gold))",
                        borderColor: "var(--line)",
                        borderRadius: "16px",
                        padding: "1.1rem 1.35rem",
                        boxShadow: "var(--shadow)",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", flexWrap: "wrap" }}>
                        <div
                          style={{
                            width: "44px",
                            height: "44px",
                            borderRadius: "12px",
                            background: "linear-gradient(135deg, var(--primary), var(--primary-dark))",
                            color: "#fff",
                            display: "grid",
                            placeItems: "center",
                            fontSize: "1.2rem",
                            fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          💼
                        </div>
                        <div style={{ display: "grid", gap: "0.2rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
                            <strong style={{ color: "var(--primary-dark)", fontSize: "1.05rem" }}>
                              {profile.business_name || "Business Profile"}
                            </strong>
                            <StatusBadge status={profile.approval_status} />
                          </div>
                          <span className="muted" style={{ fontSize: "0.86rem" }}>
                            {[profile.city, profile.state, profile.pincode].filter(Boolean).join(", ") || "Complete your business details and KYC to start receiving leads."}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                        <Link to="/supplier/listings" className="btn btn-sm btn-primary">
                          📋 Manage listings
                        </Link>
                      </div>
                    </section>

                    <section
                      className="card"
                      style={{
                        display: "grid",
                        gap: "1.1rem",
                        borderRadius: "16px",
                        padding: "1.4rem",
                        boxShadow: "var(--shadow)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "0.5rem",
                          paddingBottom: "0.75rem",
                          borderBottom: "1px solid var(--line)",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                          <span
                            style={{
                              padding: "0.25rem 0.6rem",
                              borderRadius: "999px",
                              background: "var(--soft)",
                              color: "var(--primary-dark)",
                              fontSize: "0.8rem",
                              fontWeight: 700,
                            }}
                          >
                            🏢 Business details
                          </span>
                        </div>
                        <span className="muted" style={{ fontSize: "0.82rem" }}>
                          Visible on your public vendor profile
                        </span>
                      </div>
                    {profileError && (
                      <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{profileError}</p>
                    )}
                    {businessComplete && !editingBusiness ? (
                      <ProfileSummary
                        name={profile.business_name}
                        fields={[
                          ["Owner", profile.owner_name],
                          ["Email", profile.email || user.email],
                          ["Mobile number", profile.phone || user.phone],
                          ["State", profile.state || states.find(s => s.id === profileStateId)?.name],
                          ["City", profile.city],
                          ["Pincode", profile.pincode],
                          ["Address", profile.address],
                          ["About the business", profile.about],
                          ["Aadhaar Card", profile.aadhaar_number],
                          ["Visiting Card", profile.visiting_card_details],
                          ["Shop Act License", profile.shop_act_license_number],
                          ...(profile.business_details?.length
                            ? profile.is_package
                              ? [["Business Package", profile.business_details.map((b) => `${b.category}: ${b.details}`).join(" | ")] as [string, string]]
                              : [[profile.business_details[0].category || "Business Category", profile.business_details[0].details] as [string, string]]
                            : []),
                        ]}
                        onEdit={() => setEditingBusiness(true)}
                      />
                    ) : (
                    <form onSubmit={handleUpdateSupplier} style={{ display: "grid", gap: "0.9rem" }}>
                      <div className="ek-grid-2">
                        <label className="field"><span>Business Name *</span><input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></label>
                        <label className="field"><span>Owner Name</span><input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} /></label>
                      </div>
                      <LocationFields required states={states} stateId={profileStateId} cityId={profileCityId}
                        cityName={profile.city} pincode={profilePincode} disabled={busy}
                        onChange={value => {
                          setProfilePincode(value.pincode);
                          setProfileStateId(value.stateId);
                          setProfileCityId(value.cityId);
                        }} />
                      <label className="field"><span>Address</span><input value={profileAddress} onChange={e => setProfileAddress(e.target.value)} /></label>
                      <label className="field"><span>About Business</span><textarea rows={3} value={profileAbout} onChange={(e) => setProfileAbout(e.target.value)} /></label>
                      <div className="profile-form-actions">
                        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
                        {editingBusiness && <button type="button" className="btn btn-secondary" disabled={busy}
                          onClick={() => { fillBusinessProfile(profile); setProfileError(""); setEditingBusiness(false); }}>Cancel</button>}
                      </div>
                    </form>
                    )}
                  </section>
                  </div>
                ) : null
              )}
            </div>
          )}

          {/* PAGE 10: SUPPLIER DASHBOARD */}
          {section === "dashboard" && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              {loadingDash && !dashboard ? (
                <SkeletonCardGrid count={4} />
              ) : dashboardError || !dashboard ? (
                <div className="card" style={{ padding: "2rem" }}>
                  <h2 style={{ marginTop: 0 }}>Dashboard unavailable</h2>
                  <button className="btn btn-secondary" onClick={() => void refreshSupplierData()}>Retry</button>
                  <p className="text-muted" style={{ marginBottom: 0 }}>
                    {dashboardError || "No supplier dashboard metrics available yet."}
                  </p>
                </div>
              ) : (
                <>
                  <SupplierOverview data={dashboard} leads={leads} canPost={canPost} verified={Boolean(subStatus)} leadError={leadError} businessDetailsCount={profile?.business_details?.length ?? 0} />
                  <h2 className="ek-portal-section-heading">Business performance</h2>
                  <div className="ek-grid">
                    <section className="card" style={{ display: "grid", gap: "0.65rem" }}>
                      <strong>6-Month Lead Trend</strong>
                      <LineTrendSvg
                        points={dashboard.trends.map((t) => ({ label: t.month, value: t.leads }))}
                      />
                    </section>

                    <section className="card" style={{ display: "grid", gap: "0.65rem" }}>
                      <strong>Monthly Connections</strong>
                      <MiniTrendChart
                        data={dashboard.trends.map((t) => ({ label: t.month, value: t.connections }))}
                      />
                    </section>

                    <section className="card" style={{ display: "grid", gap: "0.65rem" }}>
                      <strong>90-Day Response &amp; Jobs</strong>
                      <DonutBreakdownChart
                        centerValue={`${dashboard.cards.answer_rate_percent_90_days}%`}
                        centerLabel="Answer Rate"
                        slices={[
                          { label: "Upcoming Jobs", value: dashboard.cards.upcoming_jobs, color: "#5B3FD1" },
                          { label: "Completed Jobs", value: dashboard.cards.completed_jobs, color: "#22A06B" },
                          { label: "New Leads", value: dashboard.cards.new_leads, color: "#F5B93E" },
                        ]}
                      />
                    </section>
                  </div>

                  <div>
                    <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                      <h3 style={{ margin: 0 }}>Listing Performance ({dashboard.by_listing.length})</h3>
                      {dashboard.by_listing.length === 0 ? (
                        <p className="text-muted ek-small" style={{ margin: 0 }}>
                          Create your first listing to track per-listing leads and conversions.
                        </p>
                      ) : (
                        dashboard.by_listing.map((row) => (
                          <div key={row.listing_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>
                            <div>
                              <Link to={`/supplier/listings/${row.listing_id}`}>{row.title}</Link>
                              <div className="ek-caption text-muted">
                                {row.leads} leads · {row.won} responded · {row.connections} connected
                              </div>
                            </div>
                            <StatusBadge status={row.status} />
                          </div>
                        ))
                      )}
                    </section>
                  </div>
                </>
              )}
            </div>
          )}

          {/* PAGE 11: SUBSCRIPTION PLANS & RAZORPAY PAYMENTS */}
          {(section === "subscription" || section === "payments") && (
            <div className="billing-page">
              {showingPlans && subStatus && (
                subStatus.has_active_plan && subStatus.current ? (
                  <section className="card plan-summary" aria-label="Current subscription">
                    <div className="plan-name">
                      <span>Active plan</span>
                      <strong>{subStatus.current.plan_name}</strong>
                    </div>
                    <div>
                      <small>Time remaining</small>
                      <strong>{subStatus.days_left} {subStatus.days_left === 1 ? "day" : "days"} left</strong>
                      {subStatus.current.expires_at && <small>Ends {new Date(subStatus.current.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small>}
                    </div>
                    <div>
                      <small>Listings used</small>
                      <strong>{Math.max(subStatus.listings_used, profile?.business_details?.length ?? 0)} of {subStatus.listings_limit}</strong>
                      {subStatus.listings_limit > 0 && <progress aria-label="Listings used" value={Math.max(subStatus.listings_used, profile?.business_details?.length ?? 0)} max={subStatus.listings_limit} />}
                    </div>
                  </section>
                ) : <p className="alert alert-warn">Choose a plan below to publish listings.</p>
              )}
              <div className="card ek-billing-controls">
                <nav aria-label="Subscription and billing">
                  <Link to="/supplier/subscription" aria-current={showingPlans ? "page" : undefined}>Plans</Link>
                  <Link to="/supplier/subscription?view=history" aria-current={showingHistory ? "page" : undefined}>History</Link>
                  <Link to="/supplier/subscription?view=payments" aria-current={showingPayments ? "page" : undefined}>Payments</Link>
                </nav>
                <div className="ek-portal-toolbar">
                  <label>Search
                    <input type="search" value={query} placeholder={showingPayments ? "Plan or invoice number" : "Plan name"}
                      onChange={event => updateFilters(event.target.value, filter)} />
                  </label>
                  <label>{showingPlans ? "Duration" : "Status"}
                    <SearchableSelect value={filter} onChange={event => updateFilters(query, event.target.value)}>
                      <option value="">{showingPlans ? "All durations" : "All statuses"}</option>
                      {showingPlans ? durations.map(months => (
                        <option key={months} value={months}>{months} {months === 1 ? "month" : "months"}</option>
                      )) : statuses.map(status => <option key={status}>{status}</option>)}
                    </SearchableSelect>
                  </label>
                  <button type="button" className="btn btn-secondary" disabled={!query && !filter} onClick={() => updateFilters("", "")}>Clear filters</button>
                </div>
              </div>
              {showingPlans && Boolean(subStatus?.upcoming.length) && (
                <section className="card" aria-label="Upcoming subscription periods">
                  <h3>Upcoming subscription periods</h3>
                  <ul>
                    {subStatus?.upcoming.map((period) => (
                      <li key={period.id}>
                        {period.plan_name} starts {new Date(period.starts_at).toLocaleDateString()} and ends {new Date(period.expires_at).toLocaleDateString()}.
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {paymentMessage && (
                <div
                  className={`alert ${paymentMessage.toLowerCase().includes("confirmed") ? "alert-success" : "alert-info"}`}
                  role="status"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                    padding: "1rem 1.25rem",
                    borderRadius: "14px",
                  }}
                >
                  <span>
                    {paymentMessage.toLowerCase().includes("confirmed") ? "✓ " : ""}
                    <strong>{paymentMessage}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPaymentMessage("")}
                  >
                    ✕
                  </button>
                </div>
              )}

              {showingPlans && (visiblePlans.length === 0 ? (
                <div className="card text-muted">{plans.length ? "No matching plans." : "No subscription plans available yet."}</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 16rem), 1fr))", gap: ".85rem" }}>
                  {[...visiblePlans].sort((a, b) => {
                    const aActive = subStatus?.has_active_plan && subStatus.current?.plan_id === a.id ? 1 : 0;
                    const bActive = subStatus?.has_active_plan && subStatus.current?.plan_id === b.id ? 1 : 0;
                    return bActive - aActive;
                  }).map((p) => {
                    const hasActivePlan = Boolean(subStatus?.has_active_plan);
                    const sel = !hasActivePlan && selectedPlan?.id === p.id;
                    const isActivePlan = Boolean(
                      hasActivePlan && subStatus?.current?.plan_id === p.id,
                    );
                    return (
                      <article
                        key={p.id}
                        className="card card-interactive"
                        onClick={() => { if (!hasActivePlan) setSelectedOrderPlanId(p.id); }}
                        style={{
                          cursor: hasActivePlan ? "default" : "pointer",
                          borderRadius: "16px",
                          padding: "1.25rem",
                          border: isActivePlan ? "2px solid var(--success)" : sel ? "2px solid var(--primary)" : p.is_featured ? "2px solid var(--accent)" : "1px solid var(--border)",
                          background: isActivePlan ? "linear-gradient(180deg, color-mix(in srgb, var(--success) 9%, var(--surface)) 0%, var(--surface) 38%)" : sel ? "var(--soft)" : "var(--surface)",
                          boxShadow: sel ? "0 12px 28px color-mix(in srgb, var(--primary) 16%, transparent)" : undefined,
                          display: "grid",
                          gap: "0.8rem",
                          transition: "transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease, background 220ms ease",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <h3 style={{ margin: 0 }}>{p.name}</h3>
                          {isActivePlan ? (
                            <span className="badge" style={{ background: "var(--success)", color: "#fff", fontWeight: 700 }}>Active</span>
                          ) : p.is_featured && <span className="badge badge-gold">Featured</span>}
                        </div>
                        {p.description && <p className="ek-small text-muted" style={{ margin: 0 }}>{p.description}</p>}
                        <strong style={{ fontSize: "1.4rem", color: "var(--primary)" }}>{formatINR(p.price)}</strong>
                        <span className="ek-small text-muted">
                          Up to {p.max_active_listings} active listings · {p.duration_months} {p.duration_months === 1 ? "month" : "months"}
                        </span>
                        {isActivePlan && subStatus?.current && (
                          <span className="ek-small text-muted">
                            Active until <strong>{new Date(subStatus.current.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</strong>
                          </span>
                        )}
                        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${sel ? "btn-accent" : "btn-secondary"}`}
                            disabled={hasActivePlan}
                            onClick={() => { if (!hasActivePlan) setSelectedOrderPlanId(p.id); }}
                          >
                            {isActivePlan ? "Active Plan" : hasActivePlan ? "Current plan active" : sel ? "Selected" : "Select"}
                          </button>
                          {!hasActivePlan && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={checkoutBusy || profile?.approval_status !== "APPROVED" || Number(p.price) < 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                void startRazorpayCheckout(p);
                              }}
                            >
                              Pay {formatINR(p.price)} →
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}

              {showingPayments && (
              <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                <h2 style={{ margin: 0 }}>Recent payments ({visiblePayments.length})</h2>
                {visiblePayments.length === 0 ? (
                  <p className="text-muted" style={{ margin: 0 }}>{payments.length ? "No matching payments." : "No payments recorded yet."}</p>
                ) : (
                  visiblePayments.map((p) => (
                    <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", paddingBottom: "0.6rem", borderBottom: "1px solid var(--border)" }}>
                      <div>
                        <strong>{p.plan_name} · {formatINR(p.amount)}</strong>
                        <div className="ek-caption text-muted">
                          {new Date(p.created_at).toLocaleString()}
                          {p.invoice_number ? ` · Invoice #${p.invoice_number}` : ""}
                          {p.failure_reason ? ` · ${p.failure_reason}` : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <StatusBadge status={p.status} />
                        {p.status === "PAID" && (
                          <Link className="btn btn-secondary btn-sm" to={`/supplier/payments/${p.id}/invoice`}>View invoice</Link>
                        )}
                      </div>
                    </div>
                  ))
                )}

              </section>

              )}

              {showingHistory && (
                <section className="card" style={{ display: "grid", gap: "0.65rem" }}>
                  <h3 style={{ margin: 0 }}>Subscription Periods ({visibleHistory.length})</h3>
                  {!visibleHistory.length && <p className="text-muted">{subHistory.length ? "No matching subscriptions." : "No subscription periods recorded yet."}</p>}
                  {visibleHistory.map((rec) => (
                    <div key={rec.id} style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>
                      <span><strong>{rec.plan_name}</strong> ({rec.max_active_listings} listings)</span>
                      <span className="ek-small text-muted">
                        {new Date(rec.starts_at).toLocaleDateString()} – {new Date(rec.expires_at).toLocaleDateString()} · <StatusBadge status={rec.status} />
                      </span>
                    </div>
                  ))}
                </section>
              )}
            </div>
          )}

          {/* PAGE 12: MANAGE LISTINGS */}
          {(section === "listings" || section === "create-listing") && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              {!canPost && (
                <section className="card">
                  <h2>{loadingDash ? "Checking your subscription…" : subStatus ? "Activate a plan to post your business" : "Could not verify your subscription"}</h2>
                  <p>An active plan is required to create, edit, submit or resume a listing.</p>
                  <Link className="btn btn-primary" to="/supplier/subscription">View subscription plans</Link>
                  {!loadingDash && !subStatus && <button className="btn btn-secondary" onClick={() => void refreshSupplierData()}>Retry</button>}
                </section>
              )}
              {section === "listings" ? (
                <section className="card inventory">
                  <div>
                    <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Your listings ({listings.length})</h2>
                  </div>

                  <div className="ek-portal-toolbar">
                    <label>Search listings
                      <input type="search" value={listingSearch} onChange={(event) => setListingSearch(event.target.value)} placeholder="Listing title or category" />
                    </label>
                    <label>Status
                      <SearchableSelect value={listingStatusTab} onChange={(event) => setListingStatusTab(event.target.value)}>
                        <option value="ALL">All statuses</option>
                        <option value="APPROVED">Approved</option>
                        <option value="PENDING_APPROVAL">Pending approval</option>
                        <option value="REJECTED">Rejected</option>
                        <option value="DRAFT">Draft</option>
                        <option value="PAUSED">Paused</option>
                      </SearchableSelect>
                    </label>
                    <label>Layout
                      <SearchableSelect value={listingView} onChange={(event) => setListingView(event.target.value === "table" ? "table" : "grid")}>
                        <option value="grid">Cards</option>
                        <option value="table">Table</option>
                      </SearchableSelect>
                    </label>
                  </div>

                  {filteredListings.length === 0 ? (
                    listings.length === 0 && (profile?.business_details?.length ?? 0) > 0 ? (
                      <div style={{ display: "grid", gap: "1rem" }}>
                        {profile?.is_package ? (() => {
                          const coverUrl =
                            (profile as unknown as { cover_image?: string; logo?: string }).cover_image ||
                            profile.business_details?.map((b) => (b as unknown as { media_urls?: string[]; image_url?: string }).media_urls?.[0] || (b as unknown as { image_url?: string }).image_url).find(Boolean);
                          if (viewingPackageDetail) {
                            return (
                              <div style={{ display: "grid", gap: "1rem" }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  style={{ width: "fit-content" }}
                                  onClick={() => setViewingPackageDetail(false)}
                                >
                                  ← Back to My listings
                                </button>
                                <article className="card" style={{ display: "grid", gap: "1rem", padding: "1.25rem", borderRadius: "16px", border: "1px solid var(--border)" }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                      <h3 style={{ margin: 0, color: "var(--primary-dark)" }}>{profile.business_name}</h3>
                                      <span className="badge badge-gold">Package ({profile.business_details!.length} services)</span>
                                    </div>
                                    <span className="badge" style={{ background: "var(--success)", color: "#fff", fontSize: "0.75rem" }}>Approved</span>
                                  </div>
                                  {profile.about && <p className="ek-small text-muted" style={{ margin: 0 }}>{profile.about}</p>}
                                  <div style={{ display: "grid", gap: "0.75rem" }}>
                                    {profile.business_details!.map((b, idx) => (
                                      <div key={idx} style={{ padding: "0.85rem 1rem", borderRadius: "12px", background: "var(--page)", border: "1px solid var(--border)", display: "grid", gap: "0.3rem" }}>
                                        <strong style={{ fontSize: "0.95rem", color: "var(--primary-dark)" }}>{b.category}</strong>
                                        {b.details && <p className="ek-small text-muted" style={{ margin: 0, lineHeight: 1.5 }}>{b.details}</p>}
                                      </div>
                                    ))}
                                  </div>
                                </article>
                              </div>
                            );
                          }
                          return (
                          <article
                            className="card"
                            role="button"
                            tabIndex={0}
                            onClick={() => setViewingPackageDetail(true)}
                            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setViewingPackageDetail(true); } }}
                            style={{ display: "grid", padding: 0, overflow: "hidden", borderRadius: "16px", border: "1px solid var(--border)", maxWidth: "22rem", cursor: "pointer" }}
                          >
                            <div style={{ height: "155px", background: "linear-gradient(135deg, var(--soft), var(--soft-gold))", position: "relative", display: "grid", placeItems: "center", overflow: "hidden" }}>
                              {coverUrl ? (
                                <img src={coverUrl} alt={profile.business_name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              ) : (
                                <strong style={{ fontSize: "1.1rem", color: "var(--primary-dark)", textAlign: "center", padding: "1rem" }}>
                                  {profile.business_name}
                                </strong>
                              )}
                              <span className="badge badge-gold" style={{ position: "absolute", top: "0.75rem", left: "0.75rem" }}>
                                Package ({profile.business_details!.length} services)
                              </span>
                              <span className="badge" style={{ position: "absolute", top: "0.75rem", right: "0.75rem", background: "var(--success)", color: "#fff", fontSize: "0.72rem" }}>
                                Approved
                              </span>
                            </div>
                            <div style={{ padding: "1rem 1.1rem", display: "grid", gap: "0.65rem" }}>
                              <strong style={{ fontSize: "1rem", color: "var(--primary-dark)" }}>{profile.business_name}</strong>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                                {profile.business_details!.map((b, idx) => (
                                  <span key={idx} className="badge" style={{ background: "var(--page)", border: "1px solid var(--border)", color: "var(--primary-dark)", fontSize: "0.76rem" }}>
                                    {b.category}
                                  </span>
                                ))}
                              </div>
                              <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--primary-dark)" }}>
                                View details →
                              </span>
                            </div>
                          </article>
                          );
                        })() : (
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem" }}>
                            {profile!.business_details!.map((b, idx) => (
                              <article key={idx} className="card" style={{ display: "grid", gap: "0.45rem", padding: "1rem", borderRadius: "14px", border: "1px solid var(--border)" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                                  <strong style={{ color: "var(--primary-dark)" }}>{b.category}</strong>
                                  <span className="badge" style={{ background: "var(--success)", color: "#fff", fontSize: "0.72rem" }}>Approved</span>
                                </div>
                                {b.details && <p className="ek-small text-muted" style={{ margin: 0 }}>{b.details}</p>}
                              </article>
                            ))}
                          </div>
                        )}
                        <div style={{ textAlign: "center", paddingTop: "0.5rem" }}>
                          <Link className="btn btn-primary" to="/supplier/listings/create" onClick={resetListingForm}>+ Add another listing</Link>
                        </div>
                      </div>
                    ) : (
                    <div style={{ textAlign: "center", padding: "2rem" }}>
                      <p className="text-muted">No listings match this filter yet.</p>
                      {canPost && <Link className="btn btn-primary btn-sm" to="/supplier/listings/create">Create your first listing</Link>}
                    </div>
                    )
                  ) : (
                    <>
                      <style>{`
                        .inventory-scroll { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
                        .inventory-table { width: 100%; border-collapse: collapse; min-width: 34rem; }
                        .inventory-table th:last-child,
                        .inventory-table td:last-child { width: 1%; white-space: nowrap; text-align: right; }
                        .inventory-grid {
                          display: grid;
                          grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
                          gap: 1rem;
                        }
                        .inventory-grid > article {
                          min-height: 19rem;
                          display: flex;
                          flex-direction: column;
                        }
                        .inventory-grid > article img,
                        .inventory-grid > article .inventory-placeholder {
                          height: 13rem;
                          object-fit: cover;
                        }
                        .inventory-grid > article .inventory-info {
                          padding: 1rem;
                          flex: 1;
                          display: grid;
                          gap: 0.45rem;
                          align-content: start;
                        }
                        @media (max-width: 760px) {
                          .inventory-table { min-width: 0; }
                          .inventory-table thead { display: none; }
                          .inventory-table tbody, .inventory-table tr, .inventory-table td, .inventory-table th {
                            display: block;
                            width: 100%;
                          }
                          .inventory-table tr {
                            border: 1px solid var(--border);
                            border-radius: 12px;
                            padding: 0.85rem;
                            margin-bottom: 0.75rem;
                            background: var(--surface);
                          }
                          .inventory-table th, .inventory-table td {
                            padding: 0.3rem 0;
                            border: none;
                          }
                        }
                      `}</style>
                    {listingView === "table" ? (
                      <div className="inventory-scroll" tabIndex={0} role="region" aria-label="Your listings">
                        <table className="inventory-table">
                          <thead><tr><th>Listing</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
                          <tbody>{filteredListings.map(item => <tr key={item.id} onClick={() => navigate(`/supplier/listings/${item.id}`)} style={{ cursor: "pointer" }}>
                            <th scope="row"><Link to={`/supplier/listings/${item.id}`} onClick={(e) => e.stopPropagation()}>{item.title}</Link><small>{item.category.name}</small></th>
                            <td><strong>{formatINR(item.price)}</strong><small>{formatPriceUnit(item.price_unit)}</small></td>
                            <td><StatusBadge status={item.status} /></td>
                            <td onClick={(e) => e.stopPropagation()}>{listingActions(item)}</td>
                          </tr>)}</tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="inventory-grid">
                        {filteredListings.map(item => <article key={item.id} onClick={() => navigate(`/supplier/listings/${item.id}`)} style={{ cursor: "pointer", position: "relative" }}>
                          <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", top: "0.6rem", right: "0.6rem", zIndex: 5 }}>
                            {listingActions(item)}
                          </div>
                          {item.cover?.file_url ? <img src={item.cover.file_url} alt="" /> :
                            <div className="inventory-placeholder">{item.category.name}</div>}
                          <div className="inventory-info">
                            <div><small>{item.category.name}</small><StatusBadge status={item.status} /></div>
                            <Link to={`/supplier/listings/${item.id}`} onClick={(e) => e.stopPropagation()}>{item.title}</Link>
                            <span><strong>{formatINR(item.price)}</strong> {formatPriceUnit(item.price_unit)}</span>
                          </div>
                        </article>)}
                      </div>
                    )}
                    </>
                  )}
                </section>
              ) : canPost ? (
                <div style={{ display: "grid", gap: "1rem" }}>
                  {/* Listing Form */}

                  {/* Two-column layout: Form on left, Summary on right */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 22rem), 1fr))", gap: "1rem", alignItems: "start" }}>
                <section className="card listing-editor" style={{ gridColumn: "span 1" }}>
                  <div className="listing-heading">
                    <h2>
                      {editingListing ? `Edit Listing #${editingListing.id}` : "Listing details"}
                    </h2>
                    <Link className="btn btn-secondary btn-sm" to="/supplier/listings">
                      ← Back to Listings
                    </Link>
                  </div>

                  {editingListing?.status === "REJECTED" && editingListing.status_reason && (
                    <div className="alert alert-error">
                      <strong>Rejected Reason:</strong> {editingListing.status_reason}
                    </div>
                  )}
                  {listingStep === 0 && (
                    <>
                  <div style={{ display: "grid", gap: "0.5rem", marginBottom: "0.5rem" }}>
                    <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>Listing Type *</span>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))", gap: "0.65rem" }}>
                      <button
                        type="button"
                        onClick={() => setLIsPackage(false)}
                        style={{
                          textAlign: "left",
                          padding: "0.75rem 1rem",
                          borderRadius: "12px",
                          border: !lIsPackage ? "2px solid var(--primary)" : "1px solid var(--border)",
                          background: !lIsPackage ? "var(--soft)" : "var(--surface)",
                          color: "var(--text)",
                          cursor: "pointer",
                          display: "grid",
                          gap: "0.15rem",
                        }}
                      >
                        <strong>Single Business</strong>
                        <small className="text-muted">One business or service category</small>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLIsPackage(true)}
                        style={{
                          textAlign: "left",
                          padding: "0.75rem 1rem",
                          borderRadius: "12px",
                          border: lIsPackage ? "2px solid var(--primary)" : "1px solid var(--border)",
                          background: lIsPackage ? "var(--soft)" : "var(--surface)",
                          color: "var(--text)",
                          cursor: "pointer",
                          display: "grid",
                          gap: "0.15rem",
                        }}
                      >
                        <strong>Package (Multiple Businesses)</strong>
                        <small className="text-muted">Bundle multiple businesses/services together</small>
                      </button>
                    </div>
                  </div>

                  <div className={lIsPackage ? undefined : "ek-grid-2"}>
                    {!lIsPackage && (
                      <label className="field">
                        <span>Category *</span>
                        <SearchableSelect value={lCatId} onChange={e => { setLCatId(Number(e.target.value)); setListingFormError(""); }}>
                          {categories.filter(c => !isVenueCategory(c.name) || c.id === editingListing?.category.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </SearchableSelect>
                      </label>
                    )}
                    <label className="field">
                      <span>{lIsPackage ? "Package title" : venueListing ? "Venue name" : "Listing title"} *</span>
                      <input list={venueListing ? "venue-names" : undefined} value={lTitle} onChange={(e) => setLTitle(e.target.value)} placeholder={lIsPackage ? "Complete Wedding Package" : venueListing ? "Grand Garden Banquet Hall" : "Wedding Candid Photography"} />
                    </label>
                  </div>

                  {venueListing && listingCities.length > 1 && <small role="status">Choose one city for this venue or remove the extra service cities.</small>}
                  {venueListing && <datalist id="venue-names">
                    {listings.filter(item => isVenueCategory(item.category.name)).map(item => <option key={item.id} value={item.title} />)}
                  </datalist>}
                  {!venueListing && (
                    <div className="field" style={{ display: "grid", gap: "0.45rem" }}>
                      <span style={{ fontWeight: 600 }}>Service coverage</span>
                      <div style={{ position: "relative" }}>
                        <input
                          type="text"
                          disabled={busy}
                          value={cityQuery}
                          onFocus={() => setCityDropdownOpen(true)}
                          onBlur={() => setTimeout(() => setCityDropdownOpen(false), 180)}
                          onChange={(e) => {
                            setCityQuery(e.target.value);
                            setCityDropdownOpen(true);
                          }}
                          style={{ paddingRight: "2.25rem" }}
                          placeholder={nationwide ? "All cities (Pan India) selected — type to switch to a city…" : "Type city name to search, or select All cities…"}
                        />
                        <button
                          type="button"
                          aria-label="Toggle service coverage list"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setCityDropdownOpen((v) => !v)}
                          style={{
                            position: "absolute",
                            right: "0.5rem",
                            top: "50%",
                            transform: "translateY(-50%)",
                            background: "transparent",
                            border: "none",
                            color: "var(--muted)",
                            cursor: "pointer",
                            fontSize: "0.9rem",
                            padding: "0.25rem 0.4rem",
                          }}
                        >
                          ▾
                        </button>
                      </div>
                      {cityDropdownOpen && (
                        <div
                          role="listbox"
                          aria-label="Service coverage options"
                          style={{
                            maxHeight: "230px",
                            overflowY: "auto",
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                            borderRadius: "12px",
                            boxShadow: "0 8px 24px rgba(18, 22, 33, 0.1)",
                            display: "grid",
                          }}
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={nationwide}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setAllCitiesSelected(true);
                              setCityQuery("");
                              setCityDropdownOpen(false);
                            }}
                            style={{
                              textAlign: "left",
                              padding: "0.65rem 0.9rem",
                              border: "none",
                              borderBottom: "1px solid var(--border)",
                              background: nationwide ? "var(--soft)" : "transparent",
                              fontWeight: 700,
                              color: "var(--primary-dark)",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "0.6rem",
                            }}
                          >
                            <span
                              aria-hidden="true"
                              style={{
                                width: "16px",
                                height: "16px",
                                borderRadius: "999px",
                                border: nationwide ? "5px solid var(--primary)" : "1.5px solid var(--border)",
                                background: "#fff",
                                flexShrink: 0,
                              }}
                            />
                            <span>All cities (Pan India)</span>
                          </button>
                          {cityQuery.trim().length < 2 ? (
                            <div style={{ padding: "0.7rem 0.9rem", fontSize: "0.84rem", color: "var(--muted)" }}>
                              Type at least 2 letters to search cities.
                            </div>
                          ) : cityLoading ? (
                            <div style={{ padding: "0.7rem 0.9rem", fontSize: "0.84rem", color: "var(--muted)" }}>
                              Searching cities…
                            </div>
                          ) : cityResults.length === 0 ? (
                            <div style={{ padding: "0.7rem 0.9rem", fontSize: "0.84rem", color: "var(--muted)" }}>
                              No cities found for &ldquo;{cityQuery.trim()}&rdquo;.
                            </div>
                          ) : cityResults.map((c) => {
                            const extra = c as CityItem & { district?: string; taluka?: string };
                            const fullLabel = [c.name, extra.taluka, extra.district, c.state].filter(Boolean).join(", ");
                            const isSelected = !nationwide && listingCities.some((p) => p.id === c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setAllCitiesSelected(false);
                                  setListingCities((prev) =>
                                    prev.some((p) => p.id === c.id)
                                      ? prev.filter((p) => p.id !== c.id)
                                      : [...prev, { id: c.id, name: fullLabel }],
                                  );
                                }}
                                style={{
                                  textAlign: "left",
                                  padding: "0.6rem 0.9rem",
                                  border: "none",
                                  borderBottom: "1px solid var(--border)",
                                  background: isSelected ? "var(--soft)" : "transparent",
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "0.6rem",
                                }}
                              >
                                <span
                                  aria-hidden="true"
                                  style={{
                                    width: "16px",
                                    height: "16px",
                                    borderRadius: "999px",
                                    border: isSelected ? "5px solid var(--primary)" : "1.5px solid var(--border)",
                                    background: "#fff",
                                    flexShrink: 0,
                                  }}
                                />
                                <span style={{ display: "grid", gap: "0.1rem" }}>
                                  <strong style={{ fontSize: "0.9rem", color: "var(--text)" }}>{c.name}</strong>
                                  <span className="ek-small text-muted" style={{ fontSize: "0.78rem" }}>{fullLabel}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {nationwide ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                          <span className="badge badge-gold">All cities (Pan India)</span>
                          <small className="text-muted">Customers in any city in India can request this service.</small>
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                          {listingCities.map((city, index) => (
                            <button
                              key={city.id ?? city.name}
                              type="button"
                              className="btn btn-secondary btn-sm"
                              aria-label={"Remove " + city.name}
                              onClick={() => setListingCities((previous) => previous.filter((_, i) => i !== index))}
                            >
                              {city.name} &times;
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {lIsPackage && (
                    <fieldset style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.9rem", display: "grid", gap: "0.65rem", marginBottom: "0.5rem" }}>
                      <legend style={{ padding: "0 0.4rem", fontWeight: 700, fontSize: "0.9rem" }}>
                        Package Businesses ({lPackageBusinesses.length})
                      </legend>
                      {lPackageBusinesses.map((row, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: "grid",
                            gap: "0.5rem",
                            padding: "0.75rem",
                            borderRadius: "10px",
                            background: "var(--page)",
                            border: "1px solid var(--border)",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                            <strong style={{ fontSize: "0.85rem", color: "var(--primary-dark)" }}>
                              Business #{idx + 1}
                            </strong>
                            {lPackageBusinesses.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: "var(--error, #b42318)" }}
                                onClick={() => setLPackageBusinesses((prev) => prev.filter((_, i) => i !== idx))}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <select
                            value={
                              row.category === "__other__" || (row.category && !categories.some((c) => c.name === row.category))
                                ? "__other__"
                                : row.category
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              const lower = val.toLowerCase();
                              const defaultUnit = /cater|food|meal|tiffin/.test(lower)
                                ? "PER_PLATE"
                                : /dj|band|sound|anchor|emcee/.test(lower)
                                  ? "PER_HOUR"
                                  : /venue|hall|lawn|resort/.test(lower)
                                    ? "PER_DAY"
                                    : "PER_EVENT";
                              setLPackageBusinesses((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, category: val === "__other__" ? "__other__" : val, price_unit: defaultUnit }
                                    : item,
                                ),
                              );
                            }}
                          >
                            <option value="">Select category</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.name}>{c.name}</option>
                            ))}
                            <option value="__other__">Other (type manually)</option>
                          </select>
                          {(row.category === "__other__" || (row.category && !categories.some((c) => c.name === row.category))) && (
                            <input
                              placeholder="Type category name manually…"
                              value={row.category === "__other__" ? "" : row.category}
                              onChange={(e) =>
                                setLPackageBusinesses((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, category: e.target.value || "__other__" } : item)),
                                )
                              }
                            />
                          )}
                          <textarea
                            rows={2}
                            placeholder="Details for this business in the package…"
                            value={row.details}
                            onChange={(e) =>
                              setLPackageBusinesses((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, details: e.target.value } : item)),
                              )
                            }
                          />
                          <div className="ek-grid-2">
                            <label className="field">
                              <span>Price (₹)</span>
                              <input
                                type="text"
                                inputMode="numeric"
                                placeholder="e.g. 25000"
                                value={row.price}
                                onChange={(e) =>
                                  setLPackageBusinesses((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, price: e.target.value.replace(/[^0-9.]/g, "") } : item,
                                    ),
                                  )
                                }
                              />
                            </label>
                            <label className="field">
                              <span>Charge Basis</span>
                              <select
                                value={["PER_EVENT", "PER_PLATE", "PER_DAY", "PER_HOUR", "PER_PACKAGE"].includes(row.price_unit) ? row.price_unit : "__other__"}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setLPackageBusinesses((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, price_unit: val === "__other__" ? "__other__" : val } : item)),
                                  );
                                }}
                              >
                                <option value="PER_EVENT">Per Event</option>
                                <option value="PER_PLATE">Per Plate (Catering)</option>
                                <option value="PER_DAY">Per Day</option>
                                <option value="PER_HOUR">Per Hour</option>
                                <option value="PER_PACKAGE">Per Package</option>
                                <option value="__other__">Other</option>
                              </select>
                              {!["PER_EVENT", "PER_PLATE", "PER_DAY", "PER_HOUR", "PER_PACKAGE"].includes(row.price_unit) && (
                                <div style={{ display: "grid", gap: "0.25rem", marginTop: "0.45rem" }}>
                                  <input
                                    type="text"
                                    required
                                    maxLength={40}
                                    placeholder="Enter custom unit (e.g. Per Sq Ft, Per Person)"
                                    value={row.price_unit === "__other__" ? "" : row.price_unit}
                                    onChange={(e) => {
                                      const cleaned = e.target.value.replace(/[^a-zA-Z\s/-]/g, "");
                                      setLPackageBusinesses((prev) =>
                                        prev.map((item, i) => (i === idx ? { ...item, price_unit: cleaned || "__other__" } : item)),
                                      );
                                    }}
                                  />
                                  {(row.price_unit === "__other__" || !row.price_unit.trim()) && (
                                    <small className="field-error">Enter a custom unit (letters only, e.g. Per Sq Ft).</small>
                                  )}
                                </div>
                              )}
                            </label>
                          </div>
                          <label className="field">
                            <span>Photos / Videos for this business</span>
                            <small className="text-muted" style={{ marginTop: "-0.15rem" }}>
                              Required image size: <strong>1200 × 800 px</strong> (3:2) · Max <strong>5 MB</strong> each (JPG, PNG, WebP) · MP4 videos up to <strong>50 MB</strong> each
                            </small>
                            <input
                              type="file"
                              multiple
                              accept="image/jpeg,image/png,image/webp,video/mp4"
                              onChange={async (e) => {
                                const picked = Array.from(e.target.files ?? []);
                                e.target.value = "";
                                const accepted: File[] = [];
                                for (const file of picked) {
                                  const isVideo = file.type === "video/mp4";
                                  const maxMb = isVideo ? 50 : 5;
                                  if (file.size > maxMb * 1024 * 1024) {
                                    showToast(`${file.name} exceeds the ${maxMb} MB limit.`, { tone: "error" });
                                    continue;
                                  }
                                  if (!isVideo && file.type.startsWith("image/")) {
                                    const dims = await new Promise<{ w: number; h: number } | null>((resolve) => {
                                      const url = URL.createObjectURL(file);
                                      const img = new Image();
                                      img.onload = () => {
                                        URL.revokeObjectURL(url);
                                        resolve({ w: img.naturalWidth, h: img.naturalHeight });
                                      };
                                      img.onerror = () => {
                                        URL.revokeObjectURL(url);
                                        resolve(null);
                                      };
                                      img.src = url;
                                    });
                                    if (!dims || dims.w !== 1200 || dims.h !== 800) {
                                      const actual = dims ? `${dims.w}×${dims.h} px` : "unknown size";
                                      showToast(`${file.name} is ${actual}. Required size: 1200×800 px.`, { tone: "error" });
                                      continue;
                                    }
                                  }
                                  accepted.push(file);
                                }
                                if (accepted.length > 0) {
                                  setLPackageBusinesses((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, files: [...item.files, ...accepted] } : item)),
                                  );
                                  showToast(`${accepted.length} file${accepted.length === 1 ? "" : "s"} added successfully.`, { tone: "success" });
                                }
                              }}
                            />
                            {row.files.length > 0 && (
                              <small role="status" style={{ color: "var(--success)", fontWeight: 600 }}>
                                ✓ {row.files.length} image{row.files.length === 1 ? "" : "s"} uploaded successfully: {row.files.map((f) => f.name).join(", ")}
                              </small>
                            )}
                          </label>
                        </div>
                      ))}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", paddingTop: "0.25rem" }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setLPackageBusinesses((prev) => [
                              ...prev,
                              { category: "", details: "", price: "", price_unit: "PER_EVENT", files: [] },
                            ])
                          }
                        >
                          + Add another business
                        </button>
                        <strong style={{ fontSize: "0.95rem", color: "var(--primary)" }}>
                          Package Total:{" "}
                          {formatINR(
                            lPackageBusinesses.reduce((sum, item) => sum + (Number(item.price) || 0), 0),
                          )}
                        </strong>
                      </div>
                    </fieldset>
                  )}

                  {venueListing && (
                    <fieldset className="venue-fields">
                      <legend>Venue details</legend>
                      <div className="ek-grid-2">
                        <label className="field">Venue type *
                          <input required list="venue-types" placeholder="Choose a type or enter your own" value={venue.type}
                            onChange={e => setVenue({ ...venue, type: e.target.value })} />
                          <datalist id="venue-types">{venueTypes.map(type => <option key={type} value={type} />)}</datalist>
                        </label>
                        <label className="field">Setting *
                          <SearchableSelect required value={venue.setting} onChange={e => setVenue({ ...venue, setting: e.target.value })}>
                            <option value="">Select setting</option>
                            <option>Indoor</option><option>Outdoor</option><option>Indoor and outdoor</option>
                          </SearchableSelect>
                        </label>
                        <label className="field">Maximum guests *
                          <input required type="number" min="1" step="1" placeholder="300" value={venue.capacity}
                            onChange={e => setVenue({ ...venue, capacity: e.target.value })} />
                        </label>

                      </div>
                      <label className="field">Public venue address *
                        <input required value={venue.address} placeholder="Street, locality and PIN code" onChange={e => setVenue({ ...venue, address: e.target.value })} />
                      </label>
                      <small>Each venue has its own listing, address, photos and menus.</small>
                    </fieldset>
                  )}
                  {venueListing ? (
                    <fieldset className="venue-fields">
                      <legend>Venue pricing</legend>
                      <div className="ek-grid-2">
                        <label className="field">Pricing model *
                          <SearchableSelect value={lPriceUnit} onChange={e => setLPriceUnit(e.target.value)}>
                            {Object.entries(venueUnits).map(([unit, label]) => <option key={unit} value={unit}>{label}</option>)}
                          </SearchableSelect>
                        </label>
                        <label className="field">Base rate (₹) *
                          <input required type="number" min="0.01" step="0.01" value={lPrice}
                            onChange={e => setLPrice(e.target.value)} placeholder={lPriceUnit === "PER_PLATE" ? "850" : "50000"} />
                        </label>
                      </div>
                      <small>My Listings and package totals use the base rate. Optional rates are shown separately for reference.</small>
                      <details open={Boolean(venue.veg || venue.nonVeg || venue.rental)}>
                        <summary>Optional standard rates</summary>
                        <div className="ek-grid-2">
                        {additionalRates.map(([key, label]) => (
                          <label className="field" key={key}>{label} (₹)
                            <input type="number" min="0.01" step="0.01" placeholder="Optional" value={venue[key] ?? ""}
                              onChange={e => setVenue({ ...venue, [key]: e.target.value })} />
                          </label>
                        ))}
                        </div>
                      </details>
                    </fieldset>
                  ) : !lIsPackage ? (
                    <>
                    <div className="ek-grid-2">
                    <label className="field">
                      <span>Price (₹) *</span>
                      <input type="text" inputMode="numeric" value={lPrice} onChange={(e) => setLPrice(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="25000" />
                    </label>
                    <label className="field">
                      <span>Price Unit</span>
                      <select
                        value={needsPriceUnit ? "" : (["PER_EVENT", "PER_DAY", "PER_HOUR", "PER_PLATE", "PER_PACKAGE"].includes(lPriceUnit) ? lPriceUnit : "__other__")}
                        onChange={(e) => setLPriceUnit(e.target.value)}
                      >
                        {needsPriceUnit && <option value="" disabled>Choose a price unit</option>}
                        <option value="PER_EVENT">Per Event</option>
                        <option value="PER_DAY">Per Day</option>
                        <option value="PER_HOUR">Per Hour</option>
                        {allowPerPlate && <option value="PER_PLATE">Per Plate</option>}
                        <option value="PER_PACKAGE">Per Package</option>
                        <option value="__other__">Other</option>
                      </select>
                    </label>
                  </div>
                  {!["PER_EVENT", "PER_DAY", "PER_HOUR", "PER_PLATE", "PER_PACKAGE"].includes(lPriceUnit) && (
                    <label className="field">
                      <span>Custom Price Unit *</span>
                      <input
                        type="text"
                        required
                        maxLength={40}
                        placeholder="e.g. Per Sq Ft, Per Person"
                        value={lPriceUnit === "__other__" ? "" : lPriceUnit}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^a-zA-Z\s/-]/g, "");
                          setLPriceUnit(cleaned || "__other__");
                        }}
                      />
                      {(lPriceUnit === "__other__" || !lPriceUnit.trim()) && (
                        <small className="field-error">Enter a custom price unit (letters only, e.g. Per Sq Ft).</small>
                      )}
                    </label>
                  )}
                    </>
                  ) : null}
                  <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: "0.5rem" }}>
                    <button type="button" className="btn btn-primary" onClick={() => setListingStep(1)}>
                      Next: Pricing & Description →
                    </button>
                  </div>
                  </>
                  )}
                  {listingStep === 1 && (
                    <>

                  <fieldset className="venue-fields listing-menus location-rates">
                    <legend>Venue pricing (optional)</legend>
                    <small>Your base price applies by default. Add a location if your service costs more or less inside or outside the venue.</small>
                    {locations.map((row, index) => (
                      <div className="menu-entry" key={index}>
                        <div className="listing-heading">
                          <strong>Venue {index + 1}</strong>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLocations(locations.filter((_, i) => i !== index))}>Remove</button>
                        </div>
                        <label className="field">Venue name or location
                          <input list="location-suggestions" placeholder="Select or type a hall or location" value={row.name} maxLength={120}
                            onChange={e => setLocations(locations.map((r,i) => i === index ? { ...r, name: e.target.value } : r))} />
                        </label>
                        <div className="ek-grid-2">
                          {(["inside", "outside"] as const).map(key => (
                            <label className="field" key={key}>{key === "inside" ? "Inside" : "Outside"} (₹ {formatPriceUnit(lPriceUnit)})
                              <input type="number" min="0.01" step="0.01" placeholder={key === "inside" ? "100000" : "20000"} value={row[key]}
                                onChange={e => setLocations(locations.map((r,i) => i === index ? { ...r, [key]: e.target.value } : r))} />
                            </label>
                          ))}
                        </div>
                        <small>Enter either rate or both. Each rate is the full service price.</small>
                      </div>
                    ))}
                    <datalist id="location-suggestions">
                      {listings.filter(item => isVenueCategory(item.category.name)).map(item => <option key={item.id} value={item.title} />)}
                    </datalist>
                    <button className="btn btn-secondary" type="button" onClick={() => setLocations([...locations, { name: "", inside: "", outside: "" }])}>
                      {locations.length ? "+ Add another venue" : "+ Add venue"}
                    </button>
                  </fieldset>
                  {allowPerPlate && <ListingMenus menus={menus} change={setMenus} />}
                  <label className="field">
                    <span>What's included in this price &amp; business details *</span>
                    <textarea
                      rows={5}
                      placeholder={venueListing
                        ? "List everything included in this amount: hall capacity, dining options, parking, rooms, decor/sound rules, and any extra charges."
                        : "Explain in detail what you provide in this amount: deliverables, hours/days covered, team size, equipment/materials included, and any extra charges."}
                      value={lDesc}
                      onChange={(e) => setLDesc(e.target.value)}
                    />
                    <small className="text-muted">Be specific about what the customer gets for {lPrice.trim() ? formatINR(Number(lPrice)) : "this price"} so they can compare and book faster.</small>
                  </label>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                    <h3 style={{ margin: 0 }}>Events</h3>
                    {eventTypes.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          const allSelected = eventTypes.every((et) =>
                            listingEvents.some((sel) => sel.id === et.id),
                          );
                          setListingEvents(allSelected ? [] : eventTypes.map((et) => ({ id: et.id, name: et.name })));
                        }}
                      >
                        {eventTypes.every((et) => listingEvents.some((sel) => sel.id === et.id))
                          ? "Clear all"
                          : "Select all"}
                      </button>
                    )}
                  </div>
                  <ListingPicker label="Event types served" placeholder="Search or add an event type"
                    options={eventTypes} selected={listingEvents} onChange={setListingEvents} showSelectAll />

                  <small className="text-muted">Select multiple options or type a missing name and choose “Add manually”. Manual entries appear in the listing description.</small>
                    <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "0.5rem" }}>
                      <button type="button" className="btn btn-secondary" onClick={() => setListingStep(0)}>
                        ← Back
                      </button>
                      <button type="button" className="btn btn-primary" onClick={() => setListingStep(2)}>
                        Next: Photos & Submit →
                      </button>
                    </div>
                    </>
                  )}
                  {listingStep === 2 && (
                    <>
                  {lIsPackage && (
                    <div className="card" style={{ padding: "1rem", borderRadius: "12px", background: "var(--page)", border: "1px solid var(--border)", display: "grid", gap: "0.55rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                        <strong style={{ color: "var(--primary-dark)" }}>Package Price Summary</strong>
                        <strong style={{ fontSize: "1.1rem", color: "var(--primary)" }}>
                          Total: {formatINR(lPackageBusinesses.reduce((sum, item) => sum + (Number(item.price) || 0), 0))}
                        </strong>
                      </div>
                      <div style={{ display: "grid", gap: "0.35rem" }}>
                        {lPackageBusinesses.map((b, i) => (
                          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.86rem" }}>
                            <span>{b.category && b.category !== "__other__" ? b.category : `Business #${i + 1}`}</span>
                            <strong>{formatINR(Number(b.price) || 0)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {!lIsPackage && (
                    <div style={{ display: "grid", gap: "0.75rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
                    <ListingMediaPicker
                      saved={editingListing?.media ?? []}
                      files={listingMediaFiles}
                      change={files => { setListingMediaFiles(files); setListingFormError(""); }}
                      busy={busy}
                      progress={mediaProgress}
                    />
                    {editingListing && editingListing.media.length > 0 && (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 11rem), 1fr))", gap: "0.65rem" }}>
                        {editingListing.media.map((m, idx) => (
                          <div key={m.id} className="card" style={{ padding: "0.45rem", display: "grid", gap: "0.4rem" }}>
                            {m.media_type === "VIDEO" ? (
                              <video src={m.file_url || undefined} controls style={{ width: "100%", height: "6.5rem", borderRadius: "8px" }} />
                            ) : (
                              <img src={m.file_url || undefined} alt={m.caption || ""} style={{ width: "100%", height: "6.5rem", objectFit: "cover", borderRadius: "8px" }} />
                            )}
                            <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
                              {!m.is_cover && m.media_type !== "VIDEO" && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  style={{ minHeight: "1.6rem", fontSize: "0.72rem" }}
                                  onClick={async () => {
                                    await setListingCoverMedia(m.id);
                                    setEditingListing(await getSupplierListingDetail(editingListing.id));
                                  }}
                                >
                                  Set Cover
                                </button>
                              )}
                              {m.is_cover && <span className="badge badge-gold">Cover</span>}
                              {idx > 0 && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ minHeight: "1.6rem", padding: "0 0.35rem" }}
                                  onClick={async () => {
                                    const ids = editingListing.media.map((x) => x.id);
                                    [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
                                    await reorderListingMedia(editingListing.id, ids);
                                    setEditingListing(await getSupplierListingDetail(editingListing.id));
                                  }}
                                >
                                  ← Move
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: "var(--error)", minHeight: "1.6rem", padding: "0 0.35rem" }}
                                onClick={async () => {
                                  await deleteListingMedia(m.id);
                                  setEditingListing(await getSupplierListingDetail(editingListing.id));
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.65rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
                    {listingFormError && <p className="alert alert-error" role="alert" style={{ width: "100%", margin: 0 }}>{listingFormError}</p>}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setListingStep(1)}>
                      ← Back
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void handleSaveOrSubmitListing(false)}>
                      Save Draft
                    </button>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={handleAttemptSubmitListing}>
                      {busy ? "Saving…" : "Submit for Approval ✓"}
                    </button>
                  </div>
                    </>
                  )}
                </section>

                {/* Right-hand Summary Card */}
                <aside className="card" style={{ display: "grid", gap: "0.85rem", borderRadius: "16px", padding: "1.25rem", position: "sticky", top: "5.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3 style={{ margin: 0, fontSize: "1.05rem" }}>Listing Summary</h3>
                    <span className="badge badge-gold">
                      {[Boolean(lTitle.trim()), Boolean(lPrice.trim()), listingMediaFiles.length > 0 || (editingListing?.media?.length ?? 0) > 0].filter(Boolean).length}/3 required
                    </span>
                  </div>
                  <div style={{ display: "grid", gap: "0.6rem", fontSize: "0.88rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", paddingBottom: "0.45rem", borderBottom: "1px solid var(--border)" }}>
                      <span className="text-muted">Category</span>
                      <strong>{categories.find(c => c.id === lCatId)?.name || "Not selected"}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", paddingBottom: "0.45rem", borderBottom: "1px solid var(--border)" }}>
                      <span className="text-muted">Title</span>
                      <strong>{lTitle.trim() || "Not added"}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", paddingBottom: "0.45rem", borderBottom: "1px solid var(--border)" }}>
                      <span className="text-muted">Coverage</span>
                      <strong>{nationwide ? "Pan India" : `${listingCities.length} ${listingCities.length === 1 ? "city" : "cities"}`}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", paddingBottom: "0.45rem", borderBottom: "1px solid var(--border)" }}>
                      <span className="text-muted">Price</span>
                      <strong>{lPrice.trim() ? formatINR(Number(lPrice)) : "Not added"}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", paddingBottom: "0.45rem", borderBottom: "1px solid var(--border)" }}>
                      <span className="text-muted">Photos</span>
                      <strong>{listingMediaFiles.length + (editingListing?.media?.length ?? 0)} added</strong>
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={handleAttemptSubmitListing}>
                    {busy ? "Saving…" : "Submit for Approval →"}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={resetListingForm}>
                    Reset form
                  </button>
                </aside>
                  </div>
                  {missingListingFields.length > 0 && createPortal(
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label="Required fields remaining"
                      onClick={() => setMissingListingFields([])}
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
                            Please complete these fields
                          </h3>
                          <button
                            type="button"
                            aria-label="Close"
                            onClick={() => setMissingListingFields([])}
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
                          Complete the following required {missingListingFields.length === 1 ? "field" : "fields"} before submitting for approval:
                        </p>
                        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: "0.45rem" }}>
                          {missingListingFields.map((field) => (
                            <li key={field.label}>
                              <button
                                type="button"
                                onClick={() => {
                                  setListingStep(field.step);
                                  setMissingListingFields([]);
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                style={{
                                  width: "100%",
                                  textAlign: "left",
                                  padding: "0.55rem 0.75rem",
                                  borderRadius: "10px",
                                  border: "1px solid color-mix(in srgb, var(--error, #b42318) 28%, var(--border))",
                                  background: "color-mix(in srgb, var(--error, #b42318) 6%, var(--surface))",
                                  color: "var(--error, #b42318)",
                                  font: "inherit",
                                  fontSize: "0.86rem",
                                  fontWeight: 600,
                                  cursor: "pointer",
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: "0.5rem",
                                }}
                              >
                                <span>• {field.label}</span>
                                <span style={{ fontSize: "0.76rem", whiteSpace: "nowrap", opacity: 0.85 }}>
                                  Go →
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                        <div style={{ display: "flex", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setMissingListingFields([])}
                          >
                            OK
                          </button>
                        </div>
                      </div>
                    </div>
                  , document.body)}
                  <ConfirmModal
                    open={confirmSubmitListing}
                    title="Submit listing for approval?"
                    message="Are you sure you want to submit this listing for approval?"
                    confirmLabel="Yes, submit"
                    onConfirm={() => {
                      setConfirmSubmitListing(false);
                      void handleSaveOrSubmitListing(true);
                    }}
                    onCancel={() => setConfirmSubmitListing(false)}
                  />
                </div>
              ) : (
                <section className="card" style={{ display: "grid", gap: "0.75rem", padding: "1.25rem", textAlign: "center", justifyItems: "center" }}>
                  <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                    {subStatus === null ? "Checking subscription…" : "Active subscription required"}
                  </h2>
                  <p className="text-muted" style={{ margin: 0, maxWidth: "30rem" }}>
                    {subStatus === null
                      ? "Please wait while we verify your active plan."
                      : "You need an active subscription plan before creating or editing a service listing."}
                  </p>
                  {subStatus !== null && (
                    <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "center", marginTop: "0.25rem" }}>
                      <Link className="btn btn-primary" to="/supplier/subscription">
                        View Subscription Plans →
                      </Link>
                      <Link className="btn btn-secondary" to="/supplier/listings">
                        ← Back to Listings
                      </Link>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* PAGE 13: LEADS */}
          {section === "leads" && (
            leadId ? (
              <section className="card" style={{ display: "grid", gap: "1rem" }}>
                {leadDetailError ? (
                  <div className="alert alert-error" role="alert">
                    {leadDetailError}{" "}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLeadDetailAttempt((attempt) => attempt + 1)}>Retry</button>
                  </div>
                ) : !selectedLead || String(selectedLead.id) !== leadId ? (
                  <p className="text-muted" role="status">Loading lead details...</p>
                ) : (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h2 style={{ margin: 0 }}>Lead #{selectedLead.id}</h2>
                        <StatusBadge status={selectedLead.is_expired ? "EXPIRED" : selectedLead.status} />
                      </div>
                      <div className="ek-small" style={{ display: "grid", gap: "0.3rem" }}>
                        <div><strong>Event:</strong> {selectedLead.event_type} on {selectedLead.event_date ? new Date(selectedLead.event_date + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""}</div>
                        <div><strong>Location:</strong> {selectedLead.city}, {selectedLead.state} {selectedLead.venue_pincode ? `(${selectedLead.venue_pincode})` : ""}</div>
                        <div style={{ overflowWrap: "anywhere" }}>
                          <strong>Venue type:</strong> {selectedLead.venue_type || "Not specified"}
                        </div>
                        {selectedLead.venue && <div><strong>Venue:</strong> {selectedLead.venue}</div>}
                        {selectedLead.guest_count && <div><strong>Guests:</strong> {selectedLead.guest_count}</div>}
                        {selectedLead.item_notes && <div><strong>Notes:</strong> {selectedLead.item_notes}</div>}
                        {selectedLead.admin_message && <div><strong>Coordinator Note:</strong> {selectedLead.admin_message}</div>}
                        {selectedLead.customer_decision_status && selectedLead.customer_decision_status !== "NONE" && (
                          <div>Customer decision &middot; {selectedLead.customer_decision_status}
                            {selectedLead.customer_decision_status === "PENDING" && selectedLead.customer_decision_deadline &&
                              " by " + new Date(selectedLead.customer_decision_deadline).toLocaleString()}
                          </div>
                        )}
                        {selectedLead.quoted_price && <div><strong>Your Quote:</strong> {formatINR(selectedLead.quoted_price)}</div>}
                      </div>

                      {selectedLead.connection ? (
                        <div className="card alert-success" style={{ display: "grid", gap: "0.45rem" }}>
                          <strong>✓ Connected — Customer Contact Unlocked</strong>
                          <div>{selectedLead.connection.customer.full_name}</div>
                          {selectedLead.connection.venue_address && (
                            <div className="ek-caption">{selectedLead.connection.venue_address} {selectedLead.connection.landmark ? `(${selectedLead.connection.landmark})` : ""}</div>
                          )}
                          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                            {selectedLead.connection.customer.phone ? (
                              <a className="btn btn-primary btn-sm" href={`tel:${selectedLead.connection.customer.phone}`}>
                                📞 {selectedLead.connection.customer.phone}
                              </a>
                            ) : (
                              <span className="ek-small text-muted" style={{ padding: "0.25rem 0.5rem", borderRadius: "8px", border: "1px dashed var(--border)" }}>
                                📞 Phone not provided by customer
                              </span>
                            )}
                            {selectedLead.connection.customer.email && (
                              <a className="btn btn-secondary btn-sm" href={`mailto:${selectedLead.connection.customer.email}`}>
                                ✉ {selectedLead.connection.customer.email}
                              </a>
                            )}
                            {(selectedLead.request_status === "CONFIRMED" || selectedLead.request_status === "COMPLETED") && !selectedLead.connection.job_done_at && (
                              <button
                                type="button"
                                className="btn btn-accent btn-sm"
                                onClick={async () => {
                                  try {
                                    const upd = await markSupplierLeadDone(selectedLead.id);
                                    setSelectedLead(upd);
                                    showToast("Marked job done!", { tone: "success" });
                                  } catch (err) {
                                    showToast(err instanceof Error ? err.message : "Cannot mark done.", { tone: "error" });
                                  }
                                }}
                              >
                                Mark Job Done ✓
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="card" style={{ background: "var(--soft)", display: "grid", gap: "0.25rem" }}>
                          <strong className="ek-small">🔒 Customer Contact Protected</strong>
                          <span className="ek-caption text-muted">
                            Customer phone, email, and exact street address appear automatically once our team connects you.
                          </span>
                        </div>
                      )}

                      {!selectedLead.connection && selectedLead.status === "ACCEPTED" && (
                        <p className="ek-small" style={{ color: "var(--success)", fontWeight: 600 }}>
                          ✓ Booking confirmed.
                        </p>
                      )}
                      {!selectedLead.connection && selectedLead.status === "QUOTED" && (
                        <p className="text-muted ek-small">Waiting for Event Karya to coordinate a connection.</p>
                      )}
                      {(selectedLead.status === "SENT" || selectedLead.status === "VIEWED") && !selectedLead.is_expired && (
                        <div style={{ display: "grid", gap: "0.65rem" }}>
                          <label className="field" style={{ margin: 0 }}>
                            <span>Message / Extra Details (optional)</span>
                            <textarea
                              rows={3}
                              value={acceptMsgInput}
                              onChange={(e) => setAcceptMsgInput(e.target.value)}
                              placeholder="Add notes, website link, or portfolio link for the customer..."
                            />
                          </label>
                          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                          {subStatus?.has_active_plan === false && (
                            <p className="text-muted ek-small" style={{ flexBasis: "100%", margin: 0 }}>
                              An active subscription is required to accept or quote this lead.
                            </p>
                          )}
                          <button
                            type="button"
                            className="btn btn-accent btn-sm"
                            disabled={subStatus?.has_active_plan === false}
                            onClick={async () => {
                              try {
                                const upd = await acceptSupplierLead(selectedLead.id, acceptMsgInput.trim());
                                setSelectedLead(upd);
                                setAcceptMsgInput("");
                                await refreshSupplierData();
                                showToast("Booking confirmed! Customer details are now available.", { tone: "success" });
                              } catch (err) {
                                const fieldErrors = extractFieldErrors(err);
                                const feeMsg = fieldErrors.connection_fee;
                                showToast(
                                  feeMsg
                                    ? `${feeMsg} Please pay the connection fee to continue.`
                                    : err instanceof Error
                                      ? err.message
                                      : "Cannot accept lead.",
                                  { tone: "error" },
                                );
                              }
                            }}
                          >
                            ✓ Accept Lead
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setDeclineModalOpen(true)}
                          >
                            Decline
                          </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
              </section>
            ) : (
              <section className="card" style={{ display: "grid", gap: ".9rem" }}>
                <div className="lead-summary">
                  <button type="button" aria-pressed={leadTab === "ALL"} onClick={() => setLeadTab("ALL")}>
                    <strong>{matchingLeads.length}</strong>{leadSearch ? "Matching leads" : "Recent leads"}
                    <small>Show all statuses</small>
                  </button>
                  <div className="lead-bars" role="group" aria-label="Filter leads by status">
                    {stages.map(([id, label, color], index) => (
                      <button key={id} type="button" aria-pressed={leadTab === id} onClick={() => setLeadTab(leadTab === id ? "ALL" : id)}>
                        {label}
                        <span aria-hidden="true"><i style={{ background: color, width: (100 * counts[index] / Math.max(1, ...counts)) + "%" }} /></span>
                        <b>{counts[index]}</b>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="ek-portal-toolbar lead-filters">
                  <label>Search leads
                    <input type="search" value={leadSearch} onChange={(event) => setLeadSearch(event.target.value)} placeholder="City, event, or category" />
                  </label>
                  <label>Status
                    <SearchableSelect value={leadTab} onChange={(event) => setLeadTab(event.target.value)}>
                      <option value="ALL">All leads</option>
                      <option value="NEW">New or viewed</option>
                      <option value="QUOTED">Quoted</option>
                      <option value="ACCEPTED">Accepted</option>
                      <option value="CLOSED">Declined or expired</option>
                    </SearchableSelect>
                  </label>
                </div>
                {loadingDash && !leads.length ? (
                  <SkeletonCardGrid count={3} />
                ) : filteredLeads.length === 0 ? (
                  <div className="ek-portal-empty">
                    <h3>{leadSearch || leadTab !== "ALL" ? "No matching leads" : "No leads yet"}</h3>
                    {leadSearch || leadTab !== "ALL" ? (
                      <button type="button" className="btn btn-secondary" onClick={() => { setLeadSearch(""); setLeadTab("ALL"); }}>Clear filters</button>
                    ) : <p className="text-muted">New requests from the Event Karya team will appear here.</p>}
                  </div>
                ) : filteredLeads.map((lead) => (
                  <Link key={lead.id} className="ek-portal-item ek-portal-lead" to={`/supplier/leads/${lead.id}`}>
                    <span>
                      <strong>{lead.event_type} in {lead.city}</strong>
                      <small>{lead.event_date} · {lead.category}{lead.expires_at ? ` · Expires ${new Date(lead.expires_at).toLocaleDateString()}` : ""}</small>
                    </span>
                    <StatusBadge status={lead.is_expired ? "EXPIRED" : lead.status} />
                  </Link>
                ))}
              </section>
            )
          )}

          {/* PAGE 14: SUPPLIER REVIEWS */}
          {section === "reviews" && (
            <section className="card" style={{ display: "grid", gap: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                  Customer Reviews ({supReviewSummary?.count ?? supReviews.length})
                </h2>
                <SearchableSelect
                  value={ratingFilter}
                  onChange={(e) => setRatingFilter(e.target.value ? Number(e.target.value) : "")}
                  style={{ width: "auto" }}
                >
                  <option value="">All Ratings</option>
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>{r} ★</option>
                  ))}
                </SearchableSelect>
              </div>

              {supReviews.length === 0 ? (
                <p className="text-muted" style={{ margin: 0 }}>No reviews yet.</p>
              ) : (
                supReviews.map((rev) => (
                  <div key={rev.id} className="card" style={{ display: "grid", gap: "0.5rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <strong>{rev.customer_name} · ★ {rev.rating}/5</strong>
                      <div style={{ display: "flex", gap: "0.35rem" }}>
                        {!rev.delivered && <span className="badge badge-error">Reported Not Delivered</span>}
                        {rev.is_hidden && <span className="badge badge-warn">Hidden by Moderation</span>}
                      </div>
                    </div>
                    {rev.comment && <p className="ek-small" style={{ margin: 0 }}>{rev.comment}</p>}
                    {rev.supplier_reply && (
                      <p className="ek-small text-muted" style={{ margin: 0 }}>
                        <strong>Your reply:</strong> {rev.supplier_reply}
                      </p>
                    )}
                  </div>
                ))
              )}
            </section>
          )}

          {/* Quote Drawer */}
      {quoteDrawerOpen && selectedLead && (
        <div className="ek-drawer-backdrop" onClick={() => setQuoteDrawerOpen(false)}>
          <div className="ek-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>Send Quote (#{selectedLead.id})</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQuoteDrawerOpen(false)}>✕</button>
            </div>
            <label className="field">
              <span>Quoted Price (₹) *</span>
              <input
                type="number"
                min="0"
                required
                value={quotePriceInput}
                onChange={(e) => setQuotePriceInput(e.target.value)}
                placeholder="22000.00"
              />
            </label>
            <label className="field">
              <span>Message / Inclusions</span>
              <textarea
                rows={4}
                value={quoteMessageInput}
                onChange={(e) => setQuoteMessageInput(e.target.value)}
                placeholder="Describe inclusions, setup timing, and validity..."
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!quotePriceInput.trim() || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const upd = await quoteSupplierLead(
                    selectedLead.id,
                    quotePriceInput.trim(),
                    quoteMessageInput.trim(),
                  );
                  setSelectedLead(upd);
                  setQuoteDrawerOpen(false);
                  await refreshSupplierData();
                  showToast("Quote sent!", { tone: "success" });
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Could not send quote.", { tone: "error" });
                } finally {
                  setBusy(false);
                }
              }}
            >
              Submit Quote ✓
            </button>
          </div>
        </div>
      )}

      {/* Decline Lead Modal */}
      {declineModalOpen && selectedLead && (
        <div className="ek-modal-backdrop" onClick={() => setDeclineModalOpen(false)}>
          <div className="ek-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Decline Lead #{selectedLead.id}</h3>
            <label className="field">
              <span>Reason *</span>
              <textarea
                rows={3}
                value={declineReasonInput}
                onChange={(e) => setDeclineReasonInput(e.target.value)}
                placeholder="e.g. Date already booked"
              />
            </label>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "1rem" }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDeclineModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={!declineReasonInput.trim()}
                onClick={async () => {
                  try {
                    const upd = await declineSupplierLead(selectedLead.id, declineReasonInput.trim());
                    setSelectedLead(upd);
                    setDeclineModalOpen(false);
                    setAcceptMsgInput("");
                    await refreshSupplierData();
                    showToast("Lead declined.", { tone: "info" });
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Could not decline.", { tone: "error" });
                  }
                }}
              >
                Confirm Decline
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteListingId)}
        title="Delete this listing?"
        message="All listing media and pricing will be permanently removed."
        confirmLabel="Delete Listing"
        danger
        onConfirm={async () => {
          if (deleteListingId) {
            try {
              await deleteSupplierListing(deleteListingId);
              setListings((previous) => previous.filter((item) => item.id !== deleteListingId));
              showToast("Listing deleted.", { tone: "success" });
            } catch (error) {
              showToast(error instanceof Error ? error.message : "Could not delete the listing.", { tone: "error" });
            }
          }
          setDeleteListingId(null);
        }}
        onCancel={() => setDeleteListingId(null)}
      />

    </PortalWorkspace>
  );
}

export default SupplierPortalPage;
