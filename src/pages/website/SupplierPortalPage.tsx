import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { ApiError, extractFieldErrors } from "../../api/client";
import {
  acceptSupplierLead,
  applySupplierProfile,
  createPaymentOrder,
  createSupplierListing,
  declineSupplierLead,
  deleteListingMedia,
  deleteSupplierKycDocument,
  deleteSupplierListing,
  fetchCatalogCategories,
  fetchEventTypes,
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
  lookupPincode,
  markSupplierLeadDone,
  pauseSupplierListing,
  quoteSupplierLead,
  reorderListingMedia,
  replySupplierReview,
  resumeSupplierListing,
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
  uploadSupplierKycDocument,
  verifyPaymentOrder,
  type CategoryItem,
  type CityItem,
  type EventTypeItem,
  type KycDocument,
  type KycDocumentType,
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
  Breadcrumbs,
  ConfirmModal,
  DonutBreakdownChart,
  LineTrendSvg,
  MiniTrendChart,
  SkeletonCardGrid,
  StatusBadge,
} from "../../components/ui/PlatformUI";
import ThemeSwitcher from "../../components/ThemeSwitcher";
import SupportNotificationsPanel from "../../components/website/SupportNotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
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

export function SupplierPortalPage({ section }: { section: Section }) {
  const { user, refreshUser, updateUserAndTokens, logout } = useAuth();
  const { showToast } = usePackage();
  const { listingId, leadId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Business Profile & Onboarding State
  const [profile, setProfile] = useState<SupplierProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [profileStateId, setProfileStateId] = useState<number | "">("");
  const [profileCityId, setProfileCityId] = useState<number | "">("");
  const [profilePincode, setProfilePincode] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [profileAbout, setProfileAbout] = useState("");
  const [profileError, setProfileError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // KYC
  const [kycDocs, setKycDocs] = useState<KycDocument[]>([]);
  const [kycDocType, setKycDocType] = useState<KycDocumentType>("ID_PROOF");
  const [dragOverKyc, setDragOverKyc] = useState(false);

  // Pickers
  const [states, setStates] = useState<StateItem[]>([]);
  const [profileCities, setProfileCities] = useState<CityItem[]>([]);
  const [allCities, setAllCities] = useState<CityItem[]>([]);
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
  const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
  const [paymentMessage, setPaymentMessage] = useState("");

  // Listings (Page 12)
  const [listings, setListings] = useState<SupplierListingCard[]>([]);
  const [listingSearch, setListingSearch] = useState("");
  const [listingStatusTab, setListingStatusTab] = useState("ALL");
  const [listingView, setListingView] = useState<"grid" | "table">("grid");
  const [deleteListingId, setDeleteListingId] = useState<number | null>(null);
  const [editingListing, setEditingListing] = useState<SupplierListingDetail | null>(null);

  // Add / Edit Listing Fields
  const [lTitle, setLTitle] = useState("");
  const [lCatId, setLCatId] = useState<number | "">("");
  const [lPrice, setLPrice] = useState("");
  const [lPriceUnit, setLPriceUnit] = useState("PER_EVENT");
  const [lDesc, setLDesc] = useState("");
  const [lEventTypeIds, setLEventTypeIds] = useState<number[]>([]);
  const [lCityIds, setLCityIds] = useState<number[]>([]);
  const [cityPickerStateId, setCityPickerStateId] = useState<number | "">("");
  const [listingMediaFiles, setListingMediaFiles] = useState<File[]>([]);
  const [listingFormError, setListingFormError] = useState("");

  // Leads (Page 13)
  const [leads, setLeads] = useState<SupplierLeadCard[]>([]);
  const [leadTab, setLeadTab] = useState("ALL");
  const [leadSearch, setLeadSearch] = useState("");
  const [selectedLead, setSelectedLead] = useState<SupplierLeadDetail | null>(null);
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

  const [topSearch, setTopSearch] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      fetchStates(),
      fetchCatalogCategories(),
      fetchEventTypes(),
      fetchSubscriptionPlans(),
    ]).then(([st, cat, ev, pl]) => {
      if (st.status === "fulfilled" && Array.isArray(st.value)) setStates(st.value);
      if (cat.status === "fulfilled" && Array.isArray(cat.value)) {
        setCategories(cat.value);
        if (cat.value.length > 0) setLCatId((prev) => prev || cat.value[0].id);
      }
      if (ev.status === "fulfilled" && Array.isArray(ev.value)) setEventTypes(ev.value);
      if (pl.status === "fulfilled" && Array.isArray(pl.value)) {
        setPlans(pl.value);
        if (pl.value.length > 0) {
          setSelectedOrderPlanId((prev) => prev ?? pl.value[0].id);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!profileStateId) {
      setProfileCities([]);
      return;
    }
    searchCities({ state_id: Number(profileStateId), page_size: 200 })
      .then((res) => setProfileCities(res.results ?? []))
      .catch(() => undefined);
  }, [profileStateId]);

  useEffect(() => {
    if (!cityPickerStateId) {
      setAllCities([]);
      return;
    }
    searchCities({ state_id: Number(cityPickerStateId), page_size: 200 })
      .then((res) => setAllCities(res.results ?? []))
      .catch(() => undefined);
  }, [cityPickerStateId]);

  async function refreshSupplierData() {
    if (!user) return;
    setProfileLoading(true);
    try {
      const prof = await getSupplierProfile();
      setProfile(prof);
      setBusinessName(prof.business_name);
      setOwnerName(prof.owner_name ?? "");
      setProfileStateId(prof.state_id ?? "");
      setProfileCityId(prof.city_id ?? "");
      setProfilePincode(prof.pincode ?? "");
      setProfileAddress(prof.address ?? "");
      setProfileAbout(prof.about ?? "");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        setProfile(null);
      }
    } finally {
      setProfileLoading(false);
    }

    if (!user.is_supplier) return;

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
    if (leadRes.status === "fulfilled") {
      setLeads(leadRes.value.results ?? []);
    }
    if (subRes.status === "fulfilled") setSubStatus(subRes.value);
    if (histRes.status === "fulfilled") setSubHistory(histRes.value ?? []);
    if (payRes.status === "fulfilled") setPayments(payRes.value.results ?? []);
  }

  useEffect(() => {
    void refreshSupplierData();
  }, [user?.id, user?.is_supplier, section, listingStatusTab]);

  useEffect(() => {
    if (!user?.is_supplier || section !== "reviews") return;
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
  }, [user?.is_supplier, section, ratingFilter]);

  useEffect(() => {
    if (!listingId || !user?.is_supplier) {
      setEditingListing(null);
      return;
    }
    getSupplierListingDetail(Number(listingId))
      .then((det) => {
        setEditingListing(det);
        setLTitle(det.title);
        setLCatId(det.category.id);
        setLPrice(det.price);
        setLPriceUnit(det.price_unit);
        setLDesc(det.description ?? "");
        setLEventTypeIds(det.event_types.map((e) => e.id));
        setLCityIds(det.cities.map((c) => c.id));
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : "Could not load listing.", {
          tone: "error",
        });
      });
  }, [listingId, user?.is_supplier]);

  useEffect(() => {
    if (!leadId || !user?.is_supplier) return;
    getSupplierLeadDetail(Number(leadId))
      .then(setSelectedLead)
      .catch(() => undefined);
  }, [leadId, user?.is_supplier]);

  async function openLeadDetail(id: number) {
    try {
      const det = await getSupplierLeadDetail(id);
      setSelectedLead(det);
      setQuotePriceInput(det.quoted_price ?? "");
      setQuoteMessageInput(det.supplier_message ?? "");
      setLeads((prev) =>
        prev.map((l) => (l.id === det.id ? { ...l, status: det.status } : l)),
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not open lead detail.", {
        tone: "error",
      });
    }
  }

  async function handleApplySupplier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileError("");
    setFieldErrors({});
    if (!businessName.trim() || !profileCityId || !profilePincode.trim()) {
      setProfileError("Business name, city, and 6-digit pincode are required.");
      return;
    }

    setBusy(true);
    try {
      const res = await applySupplierProfile({
        business_name: businessName.trim(),
        city_id: Number(profileCityId),
        pincode: profilePincode.trim(),
        ...(ownerName.trim() ? { owner_name: ownerName.trim() } : {}),
        ...(profileAddress.trim() ? { address: profileAddress.trim() } : {}),
        ...(profileAbout.trim() ? { about: profileAbout.trim() } : {}),
      });
      updateUserAndTokens(res.user, res.tokens);
      setProfile(res);
      showToast("Supplier application submitted! Now upload KYC documents.", {
        tone: "success",
      });
      await refreshSupplierData();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setProfileError(
        err instanceof Error ? err.message : "Could not submit supplier profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateSupplier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileError("");
    setFieldErrors({});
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
      setProfile(updated);
      await refreshUser();
      showToast("Supplier business profile updated!", { tone: "success" });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setProfileError(
        err instanceof Error ? err.message : "Could not update profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadKycFiles(files: File[]) {
    if (files.length === 0) return;
    setBusy(true);
    try {
      for (const f of files) {
        const doc = await uploadSupplierKycDocument(kycDocType, f);
        setKycDocs((prev) => [...prev, doc]);
      }
      showToast("KYC document uploaded!", { tone: "success" });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not upload KYC document.", {
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveOrSubmitListing(submitForApproval: boolean) {
    setListingFormError("");
    if (!lTitle.trim() || !lCatId || !lPrice.trim()) {
      setListingFormError("Title, category, and price are required.");
      return;
    }
    setBusy(true);
    try {
      let current: SupplierListingDetail;
      if (editingListing) {
        current = await updateSupplierListing({
          id: editingListing.id,
          category_id: Number(lCatId),
          title: lTitle.trim(),
          price: lPrice.trim(),
          price_unit: lPriceUnit,
          description: lDesc.trim(),
          event_type_ids: lEventTypeIds,
          city_ids: lCityIds,
        });
      } else {
        current = await createSupplierListing({
          category_id: Number(lCatId),
          title: lTitle.trim(),
          price: lPrice.trim(),
          price_unit: lPriceUnit,
          description: lDesc.trim(),
          ...(lEventTypeIds.length ? { event_type_ids: lEventTypeIds } : {}),
          ...(lCityIds.length ? { city_ids: lCityIds } : {}),
        });
      }

      for (const f of listingMediaFiles) {
        await uploadListingMedia({ listing_id: current.id, file: f });
      }
      setListingMediaFiles([]);

      if (submitForApproval) {
        current = await submitSupplierListing(current.id);
        showToast("Listing submitted for admin approval!", { tone: "success" });
      } else {
        showToast("Listing saved cleanly.", { tone: "success" });
      }
      setEditingListing(current);
      await refreshSupplierData();
      if (!listingId) {
        navigate(`/supplier/listings/${current.id}/edit`);
      }
    } catch (err) {
      setListingFormError(
        err instanceof Error ? err.message : "Could not save listing.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startRazorpayCheckout(plan: SubscriptionPlan) {
    setPaymentMessage("");
    setBusy(true);
    try {
      const ord = await createPaymentOrder(plan.id);
      const ready = await ensureRazorpayLoaded();
      if (!ready || !window.Razorpay) {
        setPaymentMessage("Razorpay checkout script failed to load. Check network access and retry.");
        setBusy(false);
        return;
      }

      const rzp = new window.Razorpay({
        ...ord.checkout,
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await verifyPaymentOrder(resp);
            setPaymentMessage(
              `Payment confirmed! Invoice #${verified.invoice_number || "generated"} is ready.`,
            );
            showToast(`Plan "${plan.name}" activated!`, { tone: "success" });
            await refreshSupplierData();
          } catch {
            setPaymentMessage(
              "Payment is being confirmed by Razorpay webhook. Refresh payment history shortly — do not pay again.",
            );
          }
        },
      });
      rzp.open();
    } catch (err) {
      setPaymentMessage(
        err instanceof Error ? err.message : "Could not initiate payment order.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="container ek-page" style={{ maxWidth: "40rem" }}>
        <section className="card" style={{ display: "grid", gap: "1rem", textAlign: "center", justifyItems: "center" }}>
          <span className="badge badge-gold">Supplier Hub</span>
          <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
            Sign in to Event Karya
          </h1>
          <p className="text-muted" style={{ margin: 0 }}>
            Sign in or register an Event Karya account, then apply in one click via &ldquo;Become a Supplier&rdquo;.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link className="btn btn-primary" to="/login?redirect=/supplier/profile">
              Sign In
            </Link>
            <Link className="btn btn-accent" to="/register">
              Create Account (OTP)
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const sidebarLinks = [
    { key: "dashboard", label: "Dashboard", icon: "📊", to: "/supplier/dashboard" },
    { key: "listings", label: "Listings", icon: "📋", to: "/supplier/listings" },
    {
      key: "leads",
      label: `Leads${dashboard?.cards.new_leads ? ` (${dashboard.cards.new_leads})` : ""}`,
      icon: "📩",
      to: "/supplier/leads",
    },
    { key: "subscription", label: "Plans & Payments", icon: "💎", to: "/supplier/payments" },
    { key: "reviews", label: "Reviews", icon: "⭐", to: "/supplier/reviews" },
    { key: "notifications", label: "Alerts & Support", icon: "🔔", to: "/supplier/support" },
    { key: "profile", label: user.is_supplier ? "Business & KYC" : "Become a Supplier", icon: "🏢", to: "/supplier/profile" },
  ] as const;

  const activeNavKey =
    section === "create-listing"
      ? "listings"
      : section === "payments"
        ? "subscription"
        : section === "support"
          ? "notifications"
          : section === "kyc"
            ? "profile"
            : section;

  const selectedPlan =
    plans.find((p) => p.id === selectedOrderPlanId) ?? plans[0] ?? null;

  const filteredListings = listings.filter((l) => {
    if (!listingSearch.trim() && !topSearch.trim()) return true;
    const q = (listingSearch || topSearch).toLowerCase();
    return (
      l.title.toLowerCase().includes(q) ||
      l.category.name.toLowerCase().includes(q)
    );
  });

  const filteredLeads = leads.filter((l) => {
    if (leadTab === "NEW" && l.status !== "SENT" && l.status !== "VIEWED") return false;
    if (leadTab === "QUOTED" && l.status !== "QUOTED") return false;
    if (leadTab === "ACCEPTED" && l.status !== "ACCEPTED") return false;
    if (leadTab === "CLOSED" && !["DECLINED", "EXPIRED", "CANCELLED"].includes(l.status)) return false;
    const q = (leadSearch || topSearch).trim().toLowerCase();
    if (q && !`${l.id} ${l.category} ${l.event_type} ${l.city}`.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const needsBecomeSupplier = !user.is_supplier || profile === null;

  return (
    <div className="ek-sup-shell">
      <style>{`
        .ek-sup-shell {
          min-height: 100%;
          width: 100%;
          max-width: calc(var(--content-width) + (var(--container-gutter) * 2));
          margin-inline: auto;
          padding-inline: clamp(0.5rem, 1.5vw, 1.5rem);
          display: grid;
          grid-template-columns: 15.5rem minmax(0, 1fr);
          background: var(--page);
        }

        .ek-sup-sidebar {
          background: var(--surface);
          border-left: 1px solid var(--border);
          border-right: 1px solid var(--border);
          padding: 1.15rem 0.85rem;
          display: grid;
          align-content: space-between;
          gap: 1.25rem;
          position: sticky;
          top: 6.1rem;
          height: calc(100dvh - 6.1rem);
          overflow-y: auto;
        }

        .ek-sup-topbar {
          background: var(--surface);
          border-bottom: 1px solid var(--border);
          border-right: 1px solid var(--border);
          padding: 0.75rem clamp(0.85rem, 2.5vw, 1.75rem);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.85rem;
          flex-wrap: wrap;
        }

        .ek-sup-main {
          padding: clamp(0.9rem, 2.5vw, 1.75rem);
          display: grid;
          gap: 1.25rem;
          align-content: start;
          border-right: 1px solid var(--border);
        }

        @media (max-width: 75rem) {
          .ek-sup-shell { max-width: 100%; padding-inline: 0; }
        }

        @media (max-width: 60rem) {
          .ek-sup-shell { grid-template-columns: 1fr; padding-inline: 0; padding-bottom: 5rem; }
          .ek-sup-sidebar { display: none; }
          .ek-sup-topbar, .ek-sup-main { border-left: none; border-right: none; }
        }
      `}</style>

      {/* Left Sidebar */}
      <aside className="ek-sup-sidebar">
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <Link to="/" style={{ display: "flex", alignItems: "center", gap: "0.6rem", textDecoration: "none" }}>
            <span style={{ width: "44px", height: "34px", borderRadius: "10px", background: "#f6f4f0", overflow: "hidden", display: "grid", placeItems: "center", border: "1px solid var(--border)" }}>
              <img src={`${import.meta.env.BASE_URL}ek-logo.webp`} alt="Event Karya" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 41%", transform: "scale(2.45)" }} />
            </span>
            <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, color: "var(--text)" }}>
              Supplier Hub
            </span>
          </Link>

          <nav style={{ display: "grid", gap: "0.3rem" }} aria-label="Supplier Panel">
            {sidebarLinks.map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={`btn btn-sm ${activeNavKey === item.key ? "btn-primary" : "btn-ghost"}`}
                style={{ justifyContent: "flex-start" }}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div style={{ display: "grid", gap: "0.5rem" }}>
          <Link className="btn btn-secondary btn-sm" to="/customer/dashboard">
            ← Switch to Customer View
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: "var(--error)", justifyContent: "flex-start" }}
            onClick={() => {
              void logout();
              navigate("/");
            }}
          >
            🚪 Logout
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div style={{ minWidth: 0 }}>
        <header className="ek-sup-topbar">
          <input
            type="search"
            value={topSearch}
            onChange={(e) => setTopSearch(e.target.value)}
            placeholder="Filter leads or listings..."
            style={{ maxWidth: "22rem", minHeight: "2.35rem" }}
            aria-label="Search supplier workspace"
          />
          <div style={{ display: "flex", gap: "0.55rem", alignItems: "center", flexWrap: "wrap" }}>
            <ThemeSwitcher />
            <Link className="btn btn-secondary btn-sm" to="/customer/dashboard">
              Customer View
            </Link>
            <Link className="btn btn-secondary btn-sm" to="/supplier/support">
              🔔 Alerts
            </Link>
            <Link className="btn btn-primary btn-sm" to="/supplier/profile">
              🏢 {profile?.business_name || user.first_name || "Supplier"}
            </Link>
          </div>
        </header>

        <main className="ek-sup-main">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Supplier Panel", to: "/supplier/dashboard" },
              { label: activeNavKey.toUpperCase() },
            ]}
          />

          {/* Real Approval Status Banner */}
          {profile && profile.approval_status !== "APPROVED" && (
            <div
              className={`alert ${
                profile.approval_status === "PENDING"
                  ? "alert-warn"
                  : "alert-error"
              }`}
            >
              <strong>
                {profile.approval_status === "PENDING" && "Your supplier profile is under review."}
                {profile.approval_status === "REJECTED" &&
                  `Rejected: ${profile.status_reason || "Please fix details and save your profile."}`}
                {profile.approval_status === "BLOCKED" &&
                  `Blocked: ${profile.status_reason || "Contact Event Karya support."}`}
              </strong>
            </div>
          )}

          {/* BECOME A SUPPLIER (when not applied yet) or PAGE 9/14 BUSINESS PROFILE & KYC */}
          {(section === "profile" || section === "kyc" || needsBecomeSupplier) && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              {profileLoading ? (
                <p className="text-muted">Loading supplier profile…</p>
              ) : needsBecomeSupplier ? (
                <section className="card" style={{ display: "grid", gap: "1rem", borderTop: "4px solid var(--accent)" }}>
                  <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
                    Become a Supplier
                  </h1>
                  <p className="text-muted" style={{ margin: 0 }}>
                    Submit your business details below. Once approved by admin, you can purchase a subscription plan and publish live event listings.
                  </p>
                  {profileError && (
                    <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{profileError}</p>
                  )}
                  <form onSubmit={handleApplySupplier} style={{ display: "grid", gap: "0.9rem" }}>
                    <div className="ek-grid-2">
                      <label className="field">
                        <span>Business Name *</span>
                        <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Utsav Blooms & Concepts" />
                        {fieldErrors.business_name && <span className="field-error">{fieldErrors.business_name}</span>}
                      </label>
                      <label className="field">
                        <span>Owner Name</span>
                        <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
                      </label>
                    </div>

                    <div className="ek-grid-2">
                      <label className="field">
                        <span>Pincode (6 digits — fills State &amp; City) *</span>
                        <input
                          required
                          maxLength={6}
                          value={profilePincode}
                          onChange={(e) => setProfilePincode(e.target.value.replace(/\D/g, ""))}
                          onBlur={async () => {
                            if (profilePincode.length === 6) {
                              const hit = await lookupPincode(profilePincode).catch(() => null);
                              if (hit?.found && hit.results[0]) {
                                setProfileStateId(hit.results[0].state_id);
                                setProfileCityId(hit.results[0].city_id);
                              }
                            }
                          }}
                        />
                        {fieldErrors.pincode && <span className="field-error">{fieldErrors.pincode}</span>}
                      </label>

                      <label className="field">
                        <span>State *</span>
                        <select value={profileStateId} onChange={(e) => { setProfileStateId(e.target.value ? Number(e.target.value) : ""); setProfileCityId(""); }}>
                          <option value="">Select state</option>
                          {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </label>
                    </div>

                    <label className="field">
                      <span>City *</span>
                      <select required value={profileCityId} onChange={(e) => setProfileCityId(e.target.value ? Number(e.target.value) : "")}>
                        <option value="">Select city</option>
                        {profileCities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      {fieldErrors.city_id && <span className="field-error">{fieldErrors.city_id}</span>}
                    </label>

                    <label className="field">
                      <span>Business Address (shown on GST invoices)</span>
                      <input value={profileAddress} onChange={(e) => setProfileAddress(e.target.value)} />
                    </label>

                    <label className="field">
                      <span>About Your Business</span>
                      <textarea rows={3} value={profileAbout} onChange={(e) => setProfileAbout(e.target.value)} />
                    </label>

                    <button type="submit" className="btn btn-primary" disabled={busy} style={{ width: "fit-content" }}>
                      {busy ? "Submitting…" : "Apply as Supplier →"}
                    </button>
                  </form>
                </section>
              ) : (
                <>
                  <section className="card" style={{ display: "grid", gap: "1rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
                      <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>Business Profile</h1>
                      <StatusBadge status={profile.approval_status} />
                    </div>
                    {profileError && (
                      <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{profileError}</p>
                    )}
                    <form onSubmit={handleUpdateSupplier} style={{ display: "grid", gap: "0.9rem" }}>
                      <div className="ek-grid-2">
                        <label className="field"><span>Business Name *</span><input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></label>
                        <label className="field"><span>Owner Name</span><input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} /></label>
                      </div>
                      <div className="ek-grid-2">
                        <label className="field">
                          <span>State</span>
                          <select value={profileStateId} onChange={(e) => { setProfileStateId(e.target.value ? Number(e.target.value) : ""); setProfileCityId(""); }}>
                            <option value="">Select state</option>
                            {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                          </select>
                        </label>
                        <label className="field">
                          <span>City</span>
                          <select value={profileCityId} onChange={(e) => setProfileCityId(e.target.value ? Number(e.target.value) : "")}>
                            <option value="">Select city</option>
                            {profileCities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        </label>
                      </div>
                      <div className="ek-grid-2">
                        <label className="field"><span>Pincode</span><input maxLength={6} value={profilePincode} onChange={(e) => setProfilePincode(e.target.value.replace(/\D/g, ""))} /></label>
                        <label className="field"><span>Address</span><input value={profileAddress} onChange={(e) => setProfileAddress(e.target.value)} /></label>
                      </div>
                      <label className="field"><span>About Business</span><textarea rows={3} value={profileAbout} onChange={(e) => setProfileAbout(e.target.value)} /></label>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busy} style={{ width: "fit-content" }}>
                        {busy ? "Saving…" : "Save Business Profile"}
                      </button>
                    </form>
                  </section>

                  <section className="card" style={{ display: "grid", gap: "1rem" }}>
                    <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>KYC Verification Documents</h2>
                    <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
                      <select value={kycDocType} onChange={(e) => setKycDocType(e.target.value as KycDocumentType)} style={{ width: "auto" }}>
                        <option value="ID_PROOF">ID Proof</option>
                        <option value="BUSINESS_PROOF">Business Proof / GST</option>
                        <option value="ADDRESS_PROOF">Address Proof</option>
                        <option value="OTHER">Other Document</option>
                      </select>
                      <div
                        onDragOver={(e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setDragOverKyc(true); }}
                        onDragLeave={() => setDragOverKyc(false)}
                        onDrop={(e: DragEvent<HTMLDivElement>) => {
                          e.preventDefault();
                          setDragOverKyc(false);
                          void handleUploadKycFiles(Array.from(e.dataTransfer.files));
                        }}
                        style={{
                          flex: "1 1 18rem",
                          border: `2px dashed ${dragOverKyc ? "var(--primary)" : "var(--field-border)"}`,
                          borderRadius: "var(--radius)",
                          padding: "0.9rem 1rem",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: "0.5rem",
                        }}
                      >
                        <span className="ek-small text-muted">Drop PDF, JPG, PNG (max 5 MB)</span>
                        <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                          Upload File
                          <input
                            type="file"
                            accept=".pdf,image/jpeg,image/png"
                            hidden
                            onChange={(e) => {
                              const fs = Array.from(e.target.files ?? []);
                              void handleUploadKycFiles(fs);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {kycDocs.length === 0 ? (
                      <p className="text-muted ek-small" style={{ margin: 0 }}>No KYC documents uploaded yet.</p>
                    ) : (
                      <div style={{ display: "grid", gap: "0.55rem" }}>
                        {kycDocs.map((d) => (
                          <div key={d.id} className="card" style={{ padding: "0.75rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                            <div>
                              <strong>{d.document_type}:</strong> {d.original_name} ({Math.round(d.size_bytes / 1024)} KB)
                            </div>
                            <div style={{ display: "flex", gap: "0.45rem" }}>
                              {d.file_url && (
                                <a className="btn btn-secondary btn-sm" href={d.file_url} target="_blank" rel="noreferrer">
                                  View
                                </a>
                              )}
                              {profile.approval_status !== "APPROVED" && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ color: "var(--error)" }}
                                  onClick={async () => {
                                    await deleteSupplierKycDocument(d.id).catch(() => undefined);
                                    setKycDocs((prev) => prev.filter((x) => x.id !== d.id));
                                  }}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {/* PAGE 10: SUPPLIER DASHBOARD */}
          {section === "dashboard" && !needsBecomeSupplier && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              {loadingDash && !dashboard ? (
                <SkeletonCardGrid count={4} />
              ) : dashboardError || !dashboard ? (
                <div className="card" style={{ padding: "2rem" }}>
                  <h2 style={{ marginTop: 0 }}>Dashboard Notice</h2>
                  <p className="text-muted" style={{ marginBottom: 0 }}>
                    {dashboardError || "No supplier dashboard metrics available yet."}
                  </p>
                </div>
              ) : (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                    <div>
                      <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
                        Welcome back, {dashboard.profile.business_name}
                      </h1>
                      <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.35rem", flexWrap: "wrap" }}>
                        <StatusBadge status={dashboard.profile.approval_status} />
                        <span className={`badge ${dashboard.subscription.has_active_plan ? "badge-success" : "badge-warn"}`}>
                          {dashboard.subscription.has_active_plan
                            ? `${dashboard.subscription.plan_name} · ${dashboard.subscription.days_left ?? 0}d left`
                            : "No Active Plan"}
                        </span>
                        <span className="badge">
                          Listings: {dashboard.subscription.listings_used} / {dashboard.subscription.listings_limit}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <Link className="btn btn-primary btn-sm" to="/supplier/listings/create">+ Add Listing</Link>
                      <Link className="btn btn-secondary btn-sm" to="/supplier/leads">View Leads</Link>
                      <Link className="btn btn-accent btn-sm" to="/supplier/payments">Plans &amp; Billing</Link>
                    </div>
                  </div>

                  {!dashboard.subscription.has_active_plan ? (
                    <div className="alert alert-warn" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                      <strong>Activate a subscription plan to publish listings and receive customer leads.</strong>
                      <Link className="btn btn-accent btn-sm" to="/supplier/payments">Buy a Plan</Link>
                    </div>
                  ) : (dashboard.subscription.days_left ?? 99) <= 7 ? (
                    <div className="alert alert-warn" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                      <strong>⚠ Your subscription expires in {dashboard.subscription.days_left} days — renew to keep listings visible!</strong>
                      <Link className="btn btn-accent btn-sm" to="/supplier/payments">Renew Now</Link>
                    </div>
                  ) : null}

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12.5rem), 1fr))", gap: "1rem" }}>
                    {[
                      { label: "New Leads", value: dashboard.cards.new_leads, sub: `${dashboard.cards.leads_this_month} this month`, icon: "📩" },
                      { label: "Live Listings", value: dashboard.cards.live_listings, sub: `${dashboard.cards.listings_waiting_approval} pending approval`, icon: "📋" },
                      { label: "Won / Responded (Mo)", value: dashboard.cards.won_this_month, sub: `${dashboard.cards.connections_this_month} connected`, icon: "🤝" },
                      {
                        label: "Rating",
                        value: dashboard.cards.rating_average != null ? `★ ${dashboard.cards.rating_average.toFixed(1)}` : "—",
                        sub: `${dashboard.cards.rating_count} reviews`,
                        icon: "⭐",
                      },
                    ].map((kpi) => (
                      <div key={kpi.label} className="card" style={{ display: "grid", gap: "0.35rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span className="text-muted ek-small">{kpi.label}</span>
                          <span>{kpi.icon}</span>
                        </div>
                        <strong style={{ fontSize: "1.75rem", color: "var(--primary)" }}>{kpi.value}</strong>
                        <span className="ek-caption text-muted">{kpi.sub}</span>
                      </div>
                    ))}
                  </div>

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

                  <div className="ek-grid-2">
                    <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                      <h3 style={{ margin: 0 }}>Upcoming Events ({dashboard.upcoming_events.length})</h3>
                      {dashboard.upcoming_events.length === 0 ? (
                        <p className="text-muted ek-small" style={{ margin: 0 }}>
                          No upcoming connected events yet.
                        </p>
                      ) : (
                        dashboard.upcoming_events.map((ev) => (
                          <div key={ev.connection_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>
                            <div>
                              <strong>{ev.event_type} · {ev.city}</strong>
                              <div className="ek-caption text-muted">{ev.event_date} · {ev.service}</div>
                            </div>
                            <Link className="btn btn-secondary btn-sm" to={`/supplier/leads/${ev.lead_id}`}>
                              Open Lead
                            </Link>
                          </div>
                        ))
                      )}
                    </section>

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
                              <strong>{row.title}</strong>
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
          {(section === "subscription" || section === "payments") && !needsBecomeSupplier && (
            <div style={{ display: "grid", gap: "1.4rem" }}>
              {subStatus && (
                <div className={`alert ${subStatus.has_active_plan ? "alert-success" : "alert-warn"}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                  <strong>
                    {subStatus.has_active_plan && subStatus.current
                      ? `Active Plan: ${subStatus.current.plan_name} · ${subStatus.days_left} days left · ${subStatus.listings_used} of ${subStatus.listings_limit} listings used`
                      : "No active subscription plan — choose a plan below to publish listings."}
                  </strong>
                  <span className="ek-caption">
                    {subStatus.upcoming.length > 0 ? `${subStatus.upcoming.length} upcoming renewal(s)` : ""}
                  </span>
                </div>
              )}

              {paymentMessage && (
                <div className="alert alert-info" role="status">{paymentMessage}</div>
              )}

              {plans.length === 0 ? (
                <div className="card text-muted">No subscription plans available yet.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 16rem), 1fr))", gap: "1.15rem" }}>
                  {plans.map((p) => {
                    const sel = selectedPlan?.id === p.id;
                    return (
                      <article
                        key={p.id}
                        className="card"
                        style={{
                          border: p.is_featured ? "2px solid var(--accent)" : undefined,
                          outline: sel ? "2px solid var(--primary)" : undefined,
                          display: "grid",
                          gap: "0.75rem",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <h3 style={{ margin: 0 }}>{p.name}</h3>
                          {p.is_featured && <span className="badge badge-gold">Featured</span>}
                        </div>
                        {p.description && <p className="ek-small text-muted" style={{ margin: 0 }}>{p.description}</p>}
                        <strong style={{ fontSize: "1.75rem", color: "var(--primary)" }}>{formatINR(p.price)}</strong>
                        <span className="ek-small text-muted">
                          Up to {p.max_active_listings} active listings · {p.duration_months} month(s)
                        </span>
                        <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${sel ? "btn-accent" : "btn-secondary"}`}
                            onClick={() => setSelectedOrderPlanId(p.id)}
                          >
                            {sel ? "Selected ✓" : "Select"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => void startRazorpayCheckout(p)}
                          >
                            Pay {formatINR(p.price)} →
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Payment History */}
              <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                <h2 style={{ margin: 0 }}>Payment History ({payments.length})</h2>
                {payments.length === 0 ? (
                  <p className="text-muted" style={{ margin: 0 }}>No payments recorded yet.</p>
                ) : (
                  payments.map((p) => (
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
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              try {
                                setInvoice(await getPaymentInvoice(p.id));
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : "Could not load invoice.", { tone: "error" });
                              }
                            }}
                          >
                            View Invoice
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {invoice && (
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
                )}
              </section>

              {/* Subscription History */}
              {subHistory.length > 0 && (
                <section className="card" style={{ display: "grid", gap: "0.65rem" }}>
                  <h3 style={{ margin: 0 }}>Subscription Periods ({subHistory.length})</h3>
                  {subHistory.map((rec) => (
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
          {(section === "listings" || section === "create-listing") && !needsBecomeSupplier && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              {section === "listings" ? (
                <section className="card" style={{ display: "grid", gap: "1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                    <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>Manage Listings ({listings.length})</h1>
                    <Link
                      className="btn btn-primary btn-sm"
                      to="/supplier/listings/create"
                      onClick={() => {
                        setEditingListing(null);
                        setLTitle("");
                        setLPrice("");
                        setLDesc("");
                        setLEventTypeIds([]);
                        setLCityIds([]);
                      }}
                    >
                      + Add New Listing
                    </Link>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.65rem" }}>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      {["ALL", "APPROVED", "PENDING_APPROVAL", "REJECTED", "DRAFT", "PAUSED"].map((st) => (
                        <button key={st} type="button" className={`btn btn-sm ${listingStatusTab === st ? "btn-primary" : "btn-secondary"}`} onClick={() => setListingStatusTab(st)}>
                          {st.replace(/_/g, " ")}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: "0.45rem" }}>
                      <input type="search" value={listingSearch} onChange={(e) => setListingSearch(e.target.value)} placeholder="Search my listings..." style={{ width: "auto" }} />
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setListingView(listingView === "grid" ? "table" : "grid")}>
                        {listingView === "grid" ? "Table View" : "Grid View"}
                      </button>
                    </div>
                  </div>

                  {filteredListings.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2rem" }}>
                      <p className="text-muted">No listings match this filter yet.</p>
                      <Link className="btn btn-primary btn-sm" to="/supplier/listings/create">
                        Create Your First Listing →
                      </Link>
                    </div>
                  ) : (
                    <div className={listingView === "grid" ? "ek-grid" : undefined} style={listingView === "table" ? { display: "grid", gap: "0.65rem" } : undefined}>
                      {filteredListings.map((item) => (
                        <article key={item.id} className="card" style={{ display: "grid", gap: "0.65rem", padding: "0.95rem" }}>
                          {item.cover?.file_url && listingView === "grid" && (
                            <img src={item.cover.file_url} alt={item.title} style={{ width: "100%", height: "10rem", objectFit: "cover", borderRadius: "10px" }} />
                          )}
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                            <strong>{item.title}</strong>
                            <StatusBadge status={item.status} />
                          </div>
                          <span className="ek-small text-muted">
                            {item.category.name} · {formatINR(item.price)} {formatPriceUnit(item.price_unit)}
                          </span>
                          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                            {item.status !== "PENDING_APPROVAL" && (
                              <Link className="btn btn-secondary btn-sm" to={`/supplier/listings/${item.id}/edit`}>
                                Edit / Media
                              </Link>
                            )}
                            {(item.status === "DRAFT" || item.status === "REJECTED") && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={async () => {
                                  try {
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
                            {item.status === "APPROVED" && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={async () => {
                                  await pauseSupplierListing(item.id);
                                  await refreshSupplierData();
                                }}
                              >
                                Pause
                              </button>
                            )}
                            {item.status === "PAUSED" && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={async () => {
                                  try {
                                    await resumeSupplierListing(item.id);
                                    await refreshSupplierData();
                                  } catch (err) {
                                    showToast(err instanceof Error ? err.message : "Cannot resume.", { tone: "error" });
                                  }
                                }}
                              >
                                Resume
                              </button>
                            )}
                            <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--error)" }} onClick={() => setDeleteListingId(item.id)}>
                              Delete
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <section className="card" style={{ display: "grid", gap: "1.1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
                    <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
                      {editingListing ? `Edit Listing #${editingListing.id}` : "Create Listing"}
                    </h1>
                    <Link className="btn btn-secondary btn-sm" to="/supplier/listings">
                      ← Back to Listings
                    </Link>
                  </div>

                  {editingListing?.status === "REJECTED" && editingListing.status_reason && (
                    <div className="alert alert-error">
                      <strong>Rejected Reason:</strong> {editingListing.status_reason}
                    </div>
                  )}

                  {listingFormError && (
                    <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{listingFormError}</p>
                  )}

                  <div className="ek-grid-2">
                    <label className="field">
                      <span>Listing Title *</span>
                      <input value={lTitle} onChange={(e) => setLTitle(e.target.value)} placeholder="Wedding Candid Photography" />
                    </label>
                    <label className="field">
                      <span>Category *</span>
                      <select value={lCatId} onChange={(e) => setLCatId(Number(e.target.value))}>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </label>
                  </div>

                  <div className="ek-grid-2">
                    <label className="field">
                      <span>Price (₹) *</span>
                      <input type="number" min="0" value={lPrice} onChange={(e) => setLPrice(e.target.value)} placeholder="25000" />
                    </label>
                    <label className="field">
                      <span>Price Unit</span>
                      <select value={lPriceUnit} onChange={(e) => setLPriceUnit(e.target.value)}>
                        <option value="PER_EVENT">Per Event</option>
                        <option value="PER_DAY">Per Day</option>
                        <option value="PER_HOUR">Per Hour</option>
                        <option value="PER_PLATE">Per Plate</option>
                        <option value="PER_PACKAGE">Per Package</option>
                      </select>
                    </label>
                  </div>

                  <label className="field">
                    <span>Description</span>
                    <textarea rows={3} value={lDesc} onChange={(e) => setLDesc(e.target.value)} />
                  </label>

                  <div className="field">
                    <label>Event Types Served</label>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                      {eventTypes.map((ev) => {
                        const sel = lEventTypeIds.includes(ev.id);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            className={`btn btn-sm ${sel ? "btn-primary" : "btn-secondary"}`}
                            onClick={() =>
                              setLEventTypeIds((prev) =>
                                prev.includes(ev.id) ? prev.filter((x) => x !== ev.id) : [...prev, ev.id],
                              )
                            }
                          >
                            {ev.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="field">
                    <label>Service Cities</label>
                    <div style={{ display: "grid", gap: "0.6rem" }}>
                      <select value={cityPickerStateId} onChange={(e) => setCityPickerStateId(e.target.value ? Number(e.target.value) : "")}>
                        <option value="">Choose state to pick service cities</option>
                        {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                      {allCities.length > 0 && (
                        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", maxHeight: "9rem", overflowY: "auto" }}>
                          {allCities.map((c) => {
                            const sel = lCityIds.includes(c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                className={`btn btn-sm ${sel ? "btn-primary" : "btn-secondary"}`}
                                onClick={() =>
                                  setLCityIds((prev) =>
                                    prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                                  )
                                }
                              >
                                {c.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {lCityIds.length > 0 && (
                        <span className="ek-caption text-muted">{lCityIds.length} city ID(s) selected</span>
                      )}
                    </div>
                  </div>

                  {/* Media Upload & Reorder */}
                  <div style={{ display: "grid", gap: "0.75rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
                    <h3 style={{ margin: 0 }}>Photos &amp; Videos</h3>
                    <label className="btn btn-secondary btn-sm" style={{ width: "fit-content", cursor: "pointer" }}>
                      📷 Select Photos / MP4 Videos
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,video/mp4"
                        hidden
                        onChange={async (e) => {
                          const files = Array.from(e.target.files ?? []);
                          if (files.length === 0) return;
                          if (editingListing) {
                            setBusy(true);
                            try {
                              for (const f of files) {
                                await uploadListingMedia({ listing_id: editingListing.id, file: f });
                              }
                              setEditingListing(await getSupplierListingDetail(editingListing.id));
                              showToast("Media uploaded!", { tone: "success" });
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : "Upload failed.", { tone: "error" });
                            } finally {
                              setBusy(false);
                            }
                          } else {
                            setListingMediaFiles((p) => [...p, ...files]);
                          }
                        }}
                      />
                    </label>
                    {listingMediaFiles.length > 0 && (
                      <div className="ek-small text-muted">
                        Queued to upload on save: {listingMediaFiles.map((f) => f.name).join(", ")}
                      </div>
                    )}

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

                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.65rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void handleSaveOrSubmitListing(false)}>
                      Save Draft
                    </button>
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void handleSaveOrSubmitListing(true)}>
                      {busy ? "Saving…" : "Submit for Approval ✓"}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* PAGE 13: LEADS */}
          {section === "leads" && !needsBecomeSupplier && (
            <div style={{ display: "grid", gap: "1.25rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                  {[
                    ["ALL", `All (${leads.length})`],
                    ["NEW", "New / Viewed"],
                    ["QUOTED", "Quoted"],
                    ["ACCEPTED", "Accepted"],
                    ["CLOSED", "Declined / Expired"],
                  ].map(([k, lbl]) => (
                    <button key={k} type="button" className={`btn btn-sm ${leadTab === k ? "btn-primary" : "btn-secondary"}`} onClick={() => setLeadTab(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <input type="search" value={leadSearch} onChange={(e) => setLeadSearch(e.target.value)} placeholder="Search leads by city/event..." style={{ width: "auto" }} />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 20rem), 1fr))", gap: "1.15rem", alignItems: "start" }}>
                <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                  {filteredLeads.length === 0 ? (
                    <p className="text-muted" style={{ margin: 0 }}>No leads found in this filter.</p>
                  ) : (
                    filteredLeads.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        className="card"
                        style={{ textAlign: "left", cursor: "pointer", padding: "0.85rem", borderColor: selectedLead?.id === l.id ? "var(--primary)" : undefined }}
                        onClick={() => void openLeadDetail(l.id)}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                          <strong>#{l.id} {l.event_type} ({l.city})</strong>
                          <StatusBadge status={l.is_expired ? "EXPIRED" : l.status} />
                        </div>
                        <div className="ek-caption text-muted">
                          {l.event_date} · {l.category}
                          {l.expires_at ? ` · Expires ${new Date(l.expires_at).toLocaleDateString()}` : ""}
                        </div>
                      </button>
                    ))
                  )}
                </section>

                <section className="card" style={{ display: "grid", gap: "0.9rem" }}>
                  {!selectedLead ? (
                    <p className="text-muted" style={{ margin: 0 }}>
                      Click any lead on the left to load its full event brief (marking SENT leads as VIEWED).
                    </p>
                  ) : (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <h2 style={{ margin: 0 }}>Lead #{selectedLead.id}</h2>
                        <StatusBadge status={selectedLead.is_expired ? "EXPIRED" : selectedLead.status} />
                      </div>
                      <div className="ek-small" style={{ display: "grid", gap: "0.3rem" }}>
                        <div><strong>Event:</strong> {selectedLead.event_type} on {selectedLead.event_date}</div>
                        <div><strong>Location:</strong> {selectedLead.city}, {selectedLead.state} {selectedLead.venue_pincode ? `(${selectedLead.venue_pincode})` : ""}</div>
                        {selectedLead.venue && <div><strong>Venue:</strong> {selectedLead.venue}</div>}
                        {selectedLead.guest_count && <div><strong>Guests:</strong> {selectedLead.guest_count}</div>}
                        {selectedLead.item_notes && <div><strong>Notes:</strong> {selectedLead.item_notes}</div>}
                        {selectedLead.admin_message && <div><strong>Coordinator Note:</strong> {selectedLead.admin_message}</div>}
                        {selectedLead.quoted_price && <div><strong>Your Quote:</strong> {formatINR(selectedLead.quoted_price)}</div>}
                      </div>

                      {selectedLead.connection ? (
                        <div className="card alert-success" style={{ display: "grid", gap: "0.45rem" }}>
                          <strong>✓ Connected — Customer Contact Unlocked</strong>
                          <div>{selectedLead.connection.customer.full_name}</div>
                          {selectedLead.connection.venue_address && (
                            <div className="ek-caption">{selectedLead.connection.venue_address} {selectedLead.connection.landmark ? `(${selectedLead.connection.landmark})` : ""}</div>
                          )}
                          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                            {selectedLead.connection.customer.phone && (
                              <a className="btn btn-primary btn-sm" href={`tel:${selectedLead.connection.customer.phone}`}>
                                📞 {selectedLead.connection.customer.phone}
                              </a>
                            )}
                            {selectedLead.connection.customer.email && (
                              <a className="btn btn-secondary btn-sm" href={`mailto:${selectedLead.connection.customer.email}`}>
                                ✉ {selectedLead.connection.customer.email}
                              </a>
                            )}
                            {selectedLead.request_status === "CONFIRMED" && !selectedLead.connection.job_done_at && (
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

                      {(selectedLead.status === "SENT" || selectedLead.status === "VIEWED") && !selectedLead.is_expired && (
                        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => setQuoteDrawerOpen(true)}>
                            💬 Send Quote
                          </button>
                          <button
                            type="button"
                            className="btn btn-accent btn-sm"
                            onClick={async () => {
                              try {
                                const upd = await acceptSupplierLead(selectedLead.id, acceptMsgInput);
                                setSelectedLead(upd);
                                await refreshSupplierData();
                                showToast("Lead accepted!", { tone: "success" });
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : "Cannot accept lead.", { tone: "error" });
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
                      )}
                    </>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* PAGE 14: SUPPLIER REVIEWS */}
          {section === "reviews" && !needsBecomeSupplier && (
            <section className="card" style={{ display: "grid", gap: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
                  Customer Reviews ({supReviewSummary?.count ?? supReviews.length})
                </h1>
                <select
                  value={ratingFilter}
                  onChange={(e) => setRatingFilter(e.target.value ? Number(e.target.value) : "")}
                  style={{ width: "auto" }}
                >
                  <option value="">All Ratings</option>
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>{r} ★</option>
                  ))}
                </select>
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
                    <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                      <input
                        placeholder="Write or update public reply..."
                        value={replyDrafts[rev.id] ?? rev.supplier_reply ?? ""}
                        onChange={(e) => setReplyDrafts((p) => ({ ...p, [rev.id]: e.target.value }))}
                        style={{ flex: "1 1 16rem" }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={async () => {
                          const text = (replyDrafts[rev.id] ?? rev.supplier_reply ?? "").trim();
                          if (!text) return;
                          const upd = await replySupplierReview(rev.id, text);
                          setSupReviews((p) => p.map((x) => (x.id === upd.id ? upd : x)));
                          showToast("Reply saved!", { tone: "success" });
                        }}
                      >
                        Save Reply
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {/* PAGE 14: SUPPLIER NOTIFICATIONS & SUPPORT */}
          {section === "support" && !needsBecomeSupplier && (
            <SupportNotificationsPanel scope="supplier" />
          )}
        </main>
      </div>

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
            await deleteSupplierListing(deleteListingId).catch(() => undefined);
            setListings((p) => p.filter((x) => x.id !== deleteListingId));
          }
          setDeleteListingId(null);
        }}
        onCancel={() => setDeleteListingId(null)}
      />

      {/* Mobile Bottom Nav */}
      <nav className="ek-mobile-bottom-nav" aria-label="Supplier mobile navigation">
        <Link to="/supplier/dashboard" className="ek-mobile-nav-item">
          <span aria-hidden="true">📊</span>
          <span>Home</span>
        </Link>
        <Link to="/supplier/listings" className="ek-mobile-nav-item">
          <span aria-hidden="true">📋</span>
          <span>Listings</span>
        </Link>
        <Link to="/supplier/leads" className="ek-mobile-nav-item">
          <span aria-hidden="true">📩</span>
          <span>Leads</span>
        </Link>
        <Link to="/supplier/payments" className="ek-mobile-nav-item">
          <span aria-hidden="true">💎</span>
          <span>Plans</span>
        </Link>
        <Link to="/supplier/profile" className="ek-mobile-nav-item">
          <span aria-hidden="true">🏢</span>
          <span>Profile</span>
        </Link>
      </nav>
    </div>
  );
}

export default SupplierPortalPage;
