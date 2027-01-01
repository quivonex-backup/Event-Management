import { CustomerOverview } from "../../components/website/DashboardOverview";
import SearchableSelect from "../../components/ui/SearchableSelect";
import AccountPage from "./AccountPage";
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";

import {
  cancelCustomerRequest,
  confirmCustomerRequest,
  createCustomerReview,
  deleteCustomerRequest,
  formatINR,
  formatPriceUnit,
  getCustomerRequestDetail,
  getCustomerRequestTimeline,
  searchCustomerRequests,
  searchCustomerReviews,
  submitCustomerRequest,
  decideCustomerLead,
  type CustomerRequestDetail,
  type CustomerRequestSummary,
  type CustomerReviewItem,
  type PendingReviewTarget,
  type RequestTimelineEvent,
} from "../../api/platform";
import {
  ConfirmModal,
  SkeletonCardGrid,
  StatusBadge,
  Stepper,
} from "../../components/ui/PlatformUI";
import PortalWorkspace from "../../components/website/PortalWorkspace";
import SupportNotificationsPanel from "../../components/website/SupportNotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

const PackageBuilderPage = lazy(() => import("./PackageBuilderPage"));

type Section =
  | "packages"
  | "profile" | "saved"
  | "dashboard"
  | "requests"
  | "create"
  | "detail"
  | "reviews"
  | "support";

const REQUEST_TIMELINE_STEPS = [
  "Submitted",
  "Under Review",
  "Suppliers Contacted",
  "Confirmed",
];

function timelineStepFromStatus(status: string): number {
  switch (status) {
    case "DRAFT":
    case "SUBMITTED":
      return 0;
    case "UNDER_REVIEW":
      return 1;
    case "SUPPLIERS_CONTACTED":
      return 2;
    case "CONFIRMED":
    case "COMPLETED":
      return 3;
    default:
      return 0;
  }
}

export function CustomerPortalPage({ section }: { section: Section }) {
  const { user, loading: accountLoading, location: siteLocation } = useAuth();
  const location = useLocation();
  const { showToast, items } = usePackage();
  const { requestId } = useParams();

  const [totalRequests, setTotalRequests] = useState(0);
  const [reviewError, setReviewError] = useState(false);
  const [requests, setRequests] = useState<CustomerRequestSummary[]>([]);
  const [statusTab, setStatusTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const [deciding, setDeciding] = useState(false);
  const [detail, setDetail] = useState<CustomerRequestDetail | null>(null);
  const [timelineUnavailable, setTimelineUnavailable] = useState(false);
  const [timeline, setTimeline] = useState<RequestTimelineEvent[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [deleteDraftId, setDeleteDraftId] = useState<number | null>(null);
  const [submitDraftDetail, setSubmitDraftDetail] = useState<CustomerRequestDetail | null>(null);
  const [leadDecisionModal, setLeadDecisionModal] = useState<{ leadId: number; decision: "ACCEPT" | "REJECT" } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Reviews
  const [toReview, setToReview] = useState<PendingReviewTarget[]>([]);
  const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
  const [reviewConnectionId, setReviewConnectionId] = useState<number | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewDelivered, setReviewDelivered] = useState(true);
  const [reviewComment, setReviewComment] = useState("");

  const listVersion = useRef(0);
  const detailVersion = useRef(0);

  async function loadPortalLists() {
    if (!user) return;
    const version = ++listVersion.current;
    setLoading(true);
    setApiError("");
    const [reqRes, revRes] = await Promise.allSettled([
      searchCustomerRequests({
        ...(section === "requests" && statusTab !== "ALL" ? { status: statusTab } : {}),
        ...(siteLocation.state_id ? { state_id: siteLocation.state_id } : {}),
        ...(siteLocation.city_id ? { city_id: siteLocation.city_id } : {}),
        page: 1,
        page_size: 25,
      }),
      searchCustomerReviews(1, 20),
    ]);
    if (version !== listVersion.current) return;
    if (reqRes.status === "fulfilled") {
      setRequests(reqRes.value.results ?? []);
      setTotalRequests(reqRes.value.count ?? reqRes.value.results?.length ?? 0);
    } else {
      setRequests([]);
      setApiError(
        reqRes.reason instanceof Error
          ? reqRes.reason.message
          : "Could not load your event requests.",
      );
    }
    setReviewError(revRes.status === "rejected");
    if (revRes.status === "fulfilled") {
      setToReview(revRes.value.to_review ?? []);
      setReviews(revRes.value.results ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadPortalLists();
    return () => { listVersion.current += 1; };
  }, [user, section, statusTab, siteLocation.state_id, siteLocation.city_id]);

  async function loadRequestDetail(id: number) {
    const version = ++detailVersion.current;
    setLoadingDetail(true);
    setDetail(null);
    setTimeline([]);
    try {
      const detRes = await getCustomerRequestDetail(id);
      if (version !== detailVersion.current) return;
      setDetail(detRes);
      const tlRes = await getCustomerRequestTimeline(id).catch(() => null);
      if (version !== detailVersion.current) return;
      setTimelineUnavailable(tlRes === null);
      setTimeline(tlRes ?? []);
    } catch (err) {
      if (version !== detailVersion.current) return;
      showToast(
        err instanceof Error ? err.message : "Could not load request details.",
        { tone: "error" },
      );
    } finally {
      if (version === detailVersion.current) setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (!user || !requestId || section !== "detail") {
      setDetail(null);
      setTimeline([]);
      return;
    }
    void loadRequestDetail(Number(requestId));
    return () => { detailVersion.current += 1; };
  }, [user, requestId, section]);

  if (user && section === "create") {
    return (
      <Navigate
        to={requestId ? `/package-builder?draftId=${encodeURIComponent(requestId)}` : "/package-builder"}
        replace
      />
    );
  }

  if (accountLoading) return <div className="container ek-page" role="status">Loading your workspace...</div>;

  if (section === "packages" && (!user || location.state?.standaloneBuilder)) {
    return <PackageBuilderPage key={new URLSearchParams(location.search).get("draftId") ?? "new"} />;
  }

  if (!user) {
    return (
      <div className="container ek-page" style={{ maxWidth: "40rem" }}>
        <section className="card" style={{ display: "grid", gap: "1rem", textAlign: "center", justifyItems: "center" }}>
          <span className="badge badge-gold">Customer Portal</span>
          <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>My Requests Dashboard</h1>
          <p className="text-muted" style={{ margin: 0 }}>
            Sign in with your Event Karya account to manage requests, view matched connections, unlock phone &amp; email contacts, and leave verified reviews.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link className="btn btn-primary" to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}>
              Sign In
            </Link>
            <Link className="btn btn-accent" to="/package-builder">
              Build Package →
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const filteredRequests = requests.filter((r) => {
    if (dateFilter && r.event_date !== dateFilter) return false;
    if (searchQuery.trim()) {
      const hay = `${r.id} ${r.event_type.name} ${r.city.name} ${r.city.state}`.toLowerCase();
      if (!hay.includes(searchQuery.trim().toLowerCase())) return false;
    }
    return true;
  });

  async function handleReviewSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reviewConnectionId) return;
    try {
      const res = await createCustomerReview({
        connection_id: reviewConnectionId,
        rating: reviewRating,
        comment: reviewComment.trim(),
        delivered: reviewDelivered,
      });
      if (!reviewDelivered && res.ticket_id) {
        showToast(
          `Sorry! Our team will contact you. Support Ticket #${res.ticket_id} opened.`,
          { tone: "info" },
        );
      } else {
        showToast("Review submitted! Thank you.", { tone: "success" });
      }
      setReviewConnectionId(null);
      setReviewComment("");
      await loadPortalLists();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not submit review.", {
        tone: "error",
      });
    }
  }

  const accountSection = section === "profile" || section === "saved" ? section : null;
  const heading = section === "profile" ? { title: "My profile", description: "Update your contact details and event location." }
    : section === "saved" ? { title: "Saved services", description: "Revisit your shortlist and compare suppliers." }
    : section === "detail"
    ? { title: requestId ? `Request #${requestId}` : "Request details", description: "Review your event details, supplier connections, and request timeline." }
    : section === "reviews"
      ? { title: "Reviews", description: "Review completed services and see replies from suppliers." }
      : section === "support"
        ? location.pathname.endsWith("/support")
          ? { title: "Help & support", description: "Ask a question or follow up on a ticket." }
          : { title: "Notifications", description: "Open an update to see the related event request, review or support ticket." }
        : section === "requests"
          ? { title: "Event requests", description: "Find your drafts, track open requests, and review completed events." }
          : { title: user.first_name ? "Welcome, " + user.first_name : "Your event dashboard", description: "Plan an event, check a request, or pick up where you left off." };

  const requestRows = filteredRequests;

  return (
    <PortalWorkspace
      mode="customer"
      title={section === "packages" ? "" : heading.title}
      description={heading.description}
      links={[
        { label: "Dashboard", to: "/customer/dashboard", icon: "overview", active: section === "dashboard" },
        { label: "Cart", to: "/package-builder", icon: "plan", active: section === "packages", count: items.length },
        { label: "Event requests", to: "/customer/requests", icon: "requests", active: section === "requests" || section === "detail" },
        { label: "Reviews", to: "/customer/reviews", icon: "reviews", active: section === "reviews", count: toReview.length },
        { label: "Notifications", to: "/customer/notifications", icon: "alerts", active: section === "support" && !location.pathname.endsWith("/support") },
        { label: "Help & support", to: "/customer/support", icon: "leads", active: location.pathname.endsWith("/support") },
        { label: "My profile", to: "/customer/profile", icon: "account", active: section === "profile" },
        { label: "Saved services", to: "/customer/saved", icon: "listings", active: section === "saved" },
      ]}
      action={section === "profile" ? null
        : section === "saved" ? <Link className="btn btn-primary" to="/services">Browse services</Link>
        : section === "detail"
        ? <Link className="btn btn-secondary" to="/customer/requests">Back to requests</Link>
        : section === "reviews"
        ? (
          <a
            className="btn btn-primary"
            href="#write-review-section"
            onClick={() => void loadPortalLists()}
          >
            Write a Review
          </a>
        )
        : <Link className="btn btn-primary" to="/package-builder">New event request</Link>}
    >
      {section === "packages" && (
        <Suspense fallback={<p role="status">Loading packages...</p>}>
          <PackageBuilderPage key={new URLSearchParams(location.search).get("draftId") ?? "new"} />
        </Suspense>
      )}
      {accountSection && <AccountPage panelTab={accountSection} />}
      {section === "dashboard" && (
        <CustomerOverview requests={requests} total={totalRequests} reviews={reviewError ? null : toReview.length}
          loading={loading} error={apiError} retry={() => void loadPortalLists()} />
      )}

      {/* NOTIFICATIONS & SUPPORT */}
      {section === "support" && <SupportNotificationsPanel scope="customer" />}

      {/* REVIEWS */}
      {section === "reviews" && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <section id="write-review-section" className="card" style={{ display: "grid", gap: "0.85rem" }}>
            <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
              Rate Your Completed Suppliers ({toReview.length})
            </h2>
            {loading ? (
              <p role="status" className="text-muted" style={{ margin: 0 }}>
                Loading completed suppliers...
              </p>
            ) : reviewError ? (
              <div style={{ display: "grid", gap: "0.5rem" }}>
                <p className="text-muted" style={{ margin: 0 }}>
                  Could not load your completed bookings right now.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ width: "fit-content" }}
                  onClick={() => void loadPortalLists()}
                >
                  Retry
                </button>
              </div>
            ) : toReview.length === 0 ? (
              <p className="text-muted" style={{ margin: 0 }}>
                No completed vendor bookings awaiting your review.
              </p>
            ) : (
              toReview.map((item) => (
                <div key={item.connection_id} className="card" style={{ background: "var(--soft)", display: "grid", gap: "0.7rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                    <div>
                      <strong>{item.business_name} · {item.service}</strong>
                      <div className="ek-caption text-muted">
                        {item.event_type} · {item.event_date} (Request #{item.request_id})
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setReviewConnectionId(item.connection_id)}
                    >
                      Write Review
                    </button>
                  </div>
                  {reviewConnectionId === item.connection_id && (
                    <form onSubmit={handleReviewSubmit} style={{ display: "grid", gap: "0.65rem" }}>
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={`btn btn-sm ${reviewRating >= star ? "btn-primary" : "btn-secondary"}`}
                            onClick={() => setReviewRating(star)}
                          >
                            ★ {star}
                          </button>
                        ))}
                      </div>
                      <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <input
                          type="checkbox"
                          checked={reviewDelivered}
                          onChange={(e) => setReviewDelivered(e.target.checked)}
                          style={{ width: "auto" }}
                        />
                        <span>Was everything delivered properly? (Unchecking opens a support ticket)</span>
                      </label>
                      <textarea
                        rows={2}
                        required={!reviewDelivered}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder={
                          reviewDelivered
                            ? "Share feedback on service quality..."
                            : "Please tell us what went wrong (required)..."
                        }
                      />
                      <button type="submit" className="btn btn-primary btn-sm" style={{ width: "fit-content" }}>
                        Submit Review
                      </button>
                    </form>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
            <h3 style={{ margin: 0 }}>My Past Reviews ({reviews.length})</h3>
            {reviews.length === 0 ? (
              <p className="text-muted" style={{ margin: 0 }}>No reviews submitted yet.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} style={{ borderBottom: "1px solid var(--border)", paddingBottom: "0.65rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
                    <strong>{r.business_name} · ★ {r.rating}/5</strong>
                    <span className="ek-caption text-muted">{new Date(r.created_at).toLocaleDateString()}</span>
                  </div>
                  {r.comment && <p className="text-muted ek-small" style={{ margin: "0.2rem 0 0" }}>{r.comment}</p>}
                  {r.supplier_reply && (
                    <div className="ek-caption" style={{ marginTop: "0.3rem", color: "var(--primary)" }}>
                      <strong>Supplier Reply:</strong> {r.supplier_reply}
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* REQUESTS LIST & DETAIL */}
      {(section === "requests" || section === "detail" || section === "create") && (
        <div style={{ display: "grid", gap: "1.4rem" }}>
          {section !== "detail" && <section className="card" style={{ display: "grid", gap: "1rem" }}>
            <div className="ek-portal-item-actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <h2 className="ek-portal-section-heading">{"Find a request"}</h2>
            </div>
            {section === "requests" && (
              <div className="ek-portal-toolbar">
                <label>
                  Search requests
                  <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Request ID, event, or city" />
                </label>
                <label>
                  Status
                  <SearchableSelect value={statusTab} onChange={(event) => setStatusTab(event.target.value)}>
                    <option value="ALL">All statuses</option>
                    <option value="DRAFT">Draft</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="UNDER_REVIEW">Under review</option>
                    <option value="SUPPLIERS_CONTACTED">Suppliers contacted</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </SearchableSelect>
                </label>
                <label>
                  Event date
                  <input type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} />
                </label>
              </div>
            )}
            {apiError && (
              <div className="alert alert-error" role="alert">
                {apiError}
              </div>
            )}

            {loading ? (
              <SkeletonCardGrid count={3} />
            ) : apiError ? (
              <button className="btn btn-secondary" style={{ justifySelf: "start" }} onClick={() => void loadPortalLists()}>Retry</button>
            ) : requestRows.length === 0 ? (
              <div className="ek-portal-empty">
                <h3>{section === "requests" && (searchQuery || statusTab !== "ALL" || dateFilter) ? "No matching requests" : "No event requests yet"}</h3>
                {section === "requests" && (searchQuery || statusTab !== "ALL" || dateFilter) ? (
                  <button type="button" className="btn btn-secondary" onClick={() => { setSearchQuery(""); setStatusTab("ALL"); setDateFilter(""); }}>Clear filters</button>
                ) : (
                  <>
                    <p className="text-muted">Start an event plan to tell us what you need.</p>
                    <Link className="btn btn-primary" to="/package-builder">Build an event plan</Link>
                  </>
                )}
              </div>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {requestRows.map((req) => (
                  <div
                    key={req.id}
                    className="ek-portal-item"
                  >
                    <div style={{ display: "grid", gap: "0.25rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                        <strong>{req.event_type.name}</strong>
                        <StatusBadge status={req.status} />
                      </div>
                      <span className="text-muted ek-small">
                        {req.event_date ? new Date(req.event_date + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""} · {req.city.name}, {req.city.state} · {req.item_count} service(s)
                        {req.guest_count ? ` · ${req.guest_count} guests` : ""}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                      <Link className="btn btn-secondary btn-sm" to={`/customer/requests/${req.id}`}>
                        View Details
                      </Link>
                      {req.status === "DRAFT" && (
                        <>
                          <Link className="btn btn-secondary btn-sm" to={`/package-builder?draftId=${req.id}`}>
                            Edit Draft
                          </Link>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--error)" }}
                            onClick={() => setDeleteDraftId(req.id)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>}

          {/* REQUEST DETAIL WORKSPACE */}
          {section === "detail" && (
            loadingDetail ? (
              <div className="card">
                <p className="text-muted" style={{ margin: 0 }}>Loading live request details…</p>
              </div>
            ) : detail ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 20rem), 1fr))", gap: "1.25rem", alignItems: "start" }}>
                <div style={{ display: "grid", gap: "1.25rem" }}>
                  <section className="card" style={{ display: "grid", gap: "0.95rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                      <div>
                        <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                          {detail.event_type.name}
                        </h2>
                        <span className="ek-small text-muted">
                          {detail.event_date ? new Date(detail.event_date + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""} · {detail.city.name}, {detail.city.state}
                          {detail.venue_pincode ? ` (${detail.venue_pincode})` : ""}
                        </span>
                      </div>
                      <StatusBadge status={detail.status} />
                    </div>

                    <dl style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))",
                      gap: "0.75rem", margin: 0,
                    }}>
                      <div style={{ minWidth: 0 }}>
                        <dt className="ek-caption text-muted">Venue type</dt>
                        <dd style={{ margin: "0.25rem 0 0", overflowWrap: "anywhere" }}>
                          {detail.venue_type?.name || "Not specified"}
                        </dd>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <dt className="ek-caption text-muted">Venue name</dt>
                        <dd style={{ margin: "0.25rem 0 0", overflowWrap: "anywhere" }}>
                          {detail.venue || "Not specified"}
                        </dd>
                      </div>
                    </dl>

                    {(detail.venue_address || detail.landmark) && (
                      <div>Address: {[detail.venue_address, detail.landmark].filter(Boolean).join(", ")}</div>
                    )}
                    {detail.notes && <div style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{detail.notes}</div>}

                    {detail.status === "CANCELLED" ? (
                      <div className="alert alert-error">
                        <strong>Cancelled</strong>
                        {detail.cancel_reason && <div>Reason: {detail.cancel_reason}</div>}
                      </div>
                    ) : (
                      <Stepper
                        steps={REQUEST_TIMELINE_STEPS}
                        currentStep={timelineStepFromStatus(detail.status)}
                      />
                    )}

                    <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}>
                      {detail.status === "DRAFT" && (
                        <>
                          <Link className="btn btn-secondary btn-sm" to={`/package-builder?draftId=${detail.id}`}>
                            Edit Draft
                          </Link>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              if (detail.items.some(i => !i.preferred_listing && !i.supplier_preferences?.length)) {
                                showToast("Edit the draft and choose a supplier for every service.", { tone: "error" });
                                return;
                              }
                              setSubmitDraftDetail(detail);
                            }}
                          >
                            Submit Draft Now ✓
                          </button>
                        </>
                      )}

                      {detail.status === "SUPPLIERS_CONTACTED" && detail.connections.length > 0 && !detail.items.some(i => i.supplier_preferences?.length) && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={async () => {
                            try {
                              const updated = await confirmCustomerRequest(detail.id);
                              setDetail(updated);
                              await loadPortalLists();
                              showToast("Event confirmed!", { tone: "success" });
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : "Could not confirm booking.", { tone: "error" });
                            }
                          }}
                        >
                          Confirm Connected Booking ✓
                        </button>
                      )}

                      {["SUBMITTED", "UNDER_REVIEW", "SUPPLIERS_CONTACTED", "CONFIRMED"].includes(detail.status) && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: "var(--error)" }}
                          onClick={() => {
                            setCancelReason("");
                            setCancelTargetId(detail.id);
                          }}
                        >
                          Cancel Request
                        </button>
                      )}
                    </div>
                  </section>

                  {/* Real Connected Suppliers */}
                  <section className="card" style={{ display: "grid", gap: "1rem" }}>
                    <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                      Connected Suppliers ({detail.connections.length})
                    </h2>
                    {detail.connections.length === 0 ? (
                      <p className="text-muted" style={{ margin: 0 }}>
                        No suppliers connected yet. Once you accept a supplier reply, their name, agreed quote, phone number, and email will appear here.
                      </p>
                    ) : (
                      <div className="ek-grid">
                        {detail.connections.map((c) => (
                          <article key={c.id} className="card" style={{ display: "grid", gap: "0.55rem", background: "var(--success-bg)" }}>
                            <span className="badge" style={{ width: "fit-content" }}>{c.category}</span>
                            <div style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}>
                              {c.supplier.photo_url && (
                                <img
                                  src={c.supplier.photo_url}
                                  alt={c.supplier.business_name}
                                  style={{ width: "44px", height: "44px", borderRadius: "999px", objectFit: "cover" }}
                                />
                              )}
                              <div>
                                <strong>{c.supplier.business_name}</strong>
                                {c.supplier.owner_name && (
                                  <div className="ek-caption text-muted">{c.supplier.owner_name} · {c.supplier.city}</div>
                                )}
                              </div>
                            </div>
                            {c.agreed_price && (
                              <strong style={{ color: "var(--primary)", fontSize: "1.2rem" }}>
                                Agreed: {formatINR(c.agreed_price)}
                              </strong>
                            )}
                            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                              {c.supplier.phone && (
                                <>
                                  <a className="btn btn-primary btn-sm" href={`tel:${c.supplier.phone}`}>
                                    📞 {c.supplier.phone}
                                  </a>
                                  <a
                                    className="btn btn-sm"
                                    style={{ background: "#25D366", color: "#fff", borderColor: "#25D366", fontWeight: 600 }}
                                    href={`https://wa.me/${c.supplier.phone.replace(/\D/g, "").length === 10 ? "91" : ""}${c.supplier.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${c.supplier.business_name}, I connected with you on Event Karya regarding my ${detail.event_type.name} booking.`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    💬 WhatsApp
                                  </a>
                                  <a
                                    className="btn btn-accent btn-sm"
                                    href={`https://wa.me/${c.supplier.phone.replace(/\D/g, "")}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    💬 WhatsApp
                                  </a>
                                </>
                              )}
                              {c.supplier.email && (
                                <a className="btn btn-secondary btn-sm" href={`mailto:${c.supplier.email}`}>
                                  ✉ {c.supplier.email}
                                </a>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                <aside style={{ display: "grid", gap: "1rem" }}>
                  <section className="card" style={{ display: "grid", gap: "0.6rem" }}>
                    <h3 style={{ margin: 0 }}>Requested Services ({detail.items.length})</h3>
                    {detail.items.map((item) => (
                      <div key={item.id} style={{ fontSize: "0.88rem", display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                        <span>
                          <strong>{item.category.name}</strong> × {item.quantity}
                          {item.preferred_listing ? ` (${item.preferred_listing.title})` : ""}
                        </span>
                        {item.preferred_listing && (
                          <strong>
                            {formatINR(item.preferred_listing.price)} {formatPriceUnit(item.preferred_listing.price_unit)}
                          </strong>
                        )}
                      </div>
                    ))}
                    {detail.items.map(item => item.supplier_preferences?.length ? (
                      <section key={item.id} style={{ borderTop: "1px solid var(--border)", paddingTop: "0.75rem" }}>
                        <strong>{item.category.name} &middot; {item.selection_status?.replaceAll("_", " ")}</strong>
                        {item.supplier_preferences.map(p => (
                          <div key={p.priority} className="ek-small">{p.priority}. {p.business_name} &middot; {p.listing.title} &middot; {p.status}</div>
                        ))}
                        {item.selection_status === "EXHAUSTED" && <p>No suppliers remain for this service.</p>}
                        {item.leads?.map(lead => (
                          <div key={lead.id} style={{ marginTop: "0.75rem" }}>
                            <strong>{lead.business_name} &middot; {lead.status}</strong>
                            {lead.quoted_price && <span> &middot; {formatINR(lead.quoted_price)}</span>}
                            {lead.supplier_message && <p>{lead.supplier_message}</p>}
                            {lead.customer_rejection_reason && <p>{lead.customer_rejection_reason}</p>}
                            {item.selection_status === "WAITING_CUSTOMER" && lead.customer_decision_status === "PENDING" && (
                              <>
                                <div
                                  role="status"
                                  aria-label="Supplier decision prompt"
                                  style={{
                                    position: "fixed",
                                    top: "6.75rem",
                                    right: "1.25rem",
                                    zIndex: 90,
                                    width: "min(340px, calc(100vw - 2rem))",
                                    padding: "1rem 1.1rem",
                                    borderRadius: "18px",
                                    border: "1px solid color-mix(in srgb, var(--primary) 30%, var(--border))",
                                    background: "var(--surface)",
                                    boxShadow: "0 14px 36px rgba(18, 22, 33, 0.16)",
                                    display: "grid",
                                    gap: "0.55rem",
                                  }}
                                >
                                  <strong style={{ fontSize: "0.92rem", color: "var(--primary-dark)" }}>
                                    {lead.business_name || "A supplier"} accepted your request
                                  </strong>
                                  {lead.customer_decision_deadline && (
                                    <p className="ek-small text-muted" style={{ margin: 0 }}>
                                      Decide by {new Date(lead.customer_decision_deadline).toLocaleString()}
                                    </p>
                                  )}
                                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                                    {(["ACCEPT", "REJECT"] as const).map(decision => (
                                      <button
                                        key={decision}
                                        disabled={deciding}
                                        className={decision === "ACCEPT" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                                        onClick={() => {
                                          setRejectReason("");
                                          setLeadDecisionModal({ leadId: lead.id, decision });
                                        }}
                                      >
                                        {decision === "ACCEPT" ? "Accept and connect" : "Reject"}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </section>
                    ) : null)}
                    {(() => {
                      const quotedRows = detail.items.flatMap((it) =>
                        (it.leads ?? [])
                          .filter((l) => l.quoted_price || l.supplier_message)
                          .map((l) => ({ item: it, lead: l })),
                      );
                      if (!quotedRows.length) return null;
                      return (
                        <section style={{ borderTop: "1px solid var(--border)", paddingTop: "0.85rem", display: "grid", gap: "0.6rem" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.4rem" }}>
                            <strong style={{ color: "var(--primary-dark)" }}>Quote Comparison ({quotedRows.length})</strong>
                            <span className="ek-caption text-muted">Compare supplier quotes side by side</span>
                          </div>
                          <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                              <thead>
                                <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left", color: "var(--muted)" }}>
                                  <th style={{ padding: "0.5rem 0.6rem" }}>Service</th>
                                  <th style={{ padding: "0.5rem 0.6rem" }}>Supplier</th>
                                  <th style={{ padding: "0.5rem 0.6rem" }}>Quoted Price</th>
                                  <th style={{ padding: "0.5rem 0.6rem" }}>Notes / Inclusions</th>
                                  <th style={{ padding: "0.5rem 0.6rem" }}>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {quotedRows.map(({ item, lead }) => (
                                  <tr key={lead.id} style={{ borderBottom: "1px solid var(--border)" }}>
                                    <td style={{ padding: "0.55rem 0.6rem", fontWeight: 600 }}>{item.category.name}</td>
                                    <td style={{ padding: "0.55rem 0.6rem" }}>{lead.business_name}</td>
                                    <td style={{ padding: "0.55rem 0.6rem", fontWeight: 700, color: "var(--primary)" }}>
                                      {lead.quoted_price ? formatINR(lead.quoted_price) : "Pending"}
                                    </td>
                                    <td style={{ padding: "0.55rem 0.6rem", color: "var(--muted)", maxWidth: "240px" }}>
                                      {lead.supplier_message || "—"}
                                    </td>
                                    <td style={{ padding: "0.55rem 0.6rem" }}>
                                      <StatusBadge status={lead.status} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      );
                    })()}
                    {detail.estimated_total && (
                      <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.5rem", display: "flex", justifyContent: "space-between" }}>
                        <span>Estimated Total</span>
                        <strong style={{ color: "var(--primary)" }}>{formatINR(detail.estimated_total)}</strong>
                      </div>
                    )}
                  </section>

                  <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                    <h3 style={{ margin: 0 }}>Activity Log</h3>
                    {timelineUnavailable ? <button className="btn btn-secondary" onClick={() => void loadRequestDetail(detail.id)}>Retry loading activity</button> : timeline.length === 0 ? (
                      <p className="text-muted ek-small" style={{ margin: 0 }}>No timeline entries yet.</p>
                    ) : (
                      timeline.map((ev, i) => (
                        <div key={i} style={{ paddingBottom: "0.55rem", borderBottom: "1px solid var(--border)" }}>
                          <strong className="ek-small">
                            {ev.from_status ? `${ev.from_status} → ` : ""}
                            {ev.to_status}
                          </strong>
                          {ev.note && <div className="text-muted ek-caption">{ev.note}</div>}
                          <div className="text-muted ek-caption">{new Date(ev.created_at).toLocaleString()}</div>
                        </div>
                      ))
                    )}
                  </section>
                </aside>
              </div>
            ) : (
              <section className="card" role="alert">
                <h2>Request unavailable</h2>
                <p>This request may have been deleted or belongs to a different account.</p>
                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "center" }}>
                  <Link className="btn btn-primary" to="/customer/requests">
                    ← Back to requests
                  </Link>
                  <button className="btn btn-secondary" onClick={() => void loadRequestDetail(Number(requestId))}>
                    Retry
                  </button>
                </div>
              </section>
            )
          )}
        </div>
      )}

      {/* Cancel Request Modal */}
      {cancelTargetId !== null && (
        <div className="ek-modal-backdrop" onClick={() => setCancelTargetId(null)}>
          <div className="ek-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Cancel Request #{cancelTargetId}?</h3>
            <label className="field">
              <span>Reason for cancellation *</span>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Tell our team why you are cancelling..."
              />
            </label>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "1rem" }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCancelTargetId(null)}>
                Keep Request
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={!cancelReason.trim()}
                onClick={async () => {
                  try {
                    const updated = await cancelCustomerRequest(cancelTargetId, cancelReason.trim());
                    setDetail(updated);
                    await loadPortalLists();
                    showToast(`Request #${cancelTargetId} cancelled.`, { tone: "info" });
                    setCancelTargetId(null);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Could not cancel.", { tone: "error" });
                  }
                }}
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteDraftId)}
        title={`Delete draft #${deleteDraftId ?? ""}?`}
        message="This draft event request will be permanently deleted."
        confirmLabel="Delete Draft"
        danger
        onConfirm={async () => {
          if (deleteDraftId) {
            try {
              await deleteCustomerRequest(deleteDraftId);
              setRequests((previous) => previous.filter((item) => item.id !== deleteDraftId));
              showToast("Draft deleted.", { tone: "success" });
            } catch (error) {
              showToast(error instanceof Error ? error.message : "Could not delete the draft.", { tone: "error" });
            }
          }
          setDeleteDraftId(null);
        }}
        onCancel={() => setDeleteDraftId(null)}
      />

      <ConfirmModal
        open={Boolean(submitDraftDetail)}
        title="Submit event request?"
        message="We will contact one supplier at a time per service in your chosen order. A decline, rejection, or timeout moves to the next choice."
        confirmLabel="Submit request"
        onConfirm={async () => {
          const target = submitDraftDetail;
          setSubmitDraftDetail(null);
          if (!target) return;
          try {
            const updated = await submitCustomerRequest(target.id);
            setDetail(updated);
            await loadPortalLists();
            showToast("Draft submitted!", { tone: "success" });
          } catch (err) {
            showToast(err instanceof Error ? err.message : "Could not submit draft.", { tone: "error" });
          }
        }}
        onCancel={() => setSubmitDraftDetail(null)}
      />

      {leadDecisionModal && (
        <div
          className="ek-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => !deciding && setLeadDecisionModal(null)}
        >
          <div className="ek-modal-dialog" style={{ maxWidth: "28rem" }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 0.5rem" }}>
              {leadDecisionModal.decision === "ACCEPT" ? "Confirm & connect supplier?" : "Reject supplier reply?"}
            </h3>
            <p className="text-muted" style={{ margin: "0 0 0.9rem" }}>
              {leadDecisionModal.decision === "ACCEPT"
                ? "Confirm this supplier and share contact details so you can finalize your booking."
                : "Reject this reply and move to the next choice. You can add an optional reason below."}
            </p>
            {leadDecisionModal.decision === "REJECT" && (
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Optional reason (e.g. budget mismatch, unavailable date)…"
                style={{
                  width: "100%",
                  marginBottom: "1rem",
                  padding: "0.6rem 0.75rem",
                  borderRadius: "10px",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--text)",
                  font: "inherit",
                  resize: "vertical",
                }}
              />
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={deciding}
                onClick={() => setLeadDecisionModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-sm ${leadDecisionModal.decision === "REJECT" ? "btn-danger" : "btn-primary"}`}
                disabled={deciding}
                onClick={async () => {
                  const current = leadDecisionModal;
                  setDeciding(true);
                  try {
                    setDetail(await decideCustomerLead(current.leadId, current.decision, current.decision === "REJECT" ? rejectReason.trim() : ""));
                    if (detail) await Promise.all([loadPortalLists(), loadRequestDetail(detail.id)]);
                    setLeadDecisionModal(null);
                    setRejectReason("");
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Decision failed.", { tone: "error" });
                  } finally {
                    setDeciding(false);
                  }
                }}
              >
                {deciding ? "Saving…" : leadDecisionModal.decision === "ACCEPT" ? "Confirm & connect" : "Reject reply"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalWorkspace>
  );
}

export default CustomerPortalPage;
