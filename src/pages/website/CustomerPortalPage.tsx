import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";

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
  type CustomerRequestDetail,
  type CustomerRequestSummary,
  type CustomerReviewItem,
  type PendingReviewTarget,
  type RequestTimelineEvent,
} from "../../api/platform";
import {
  Breadcrumbs,
  ConfirmModal,
  SkeletonCardGrid,
  StatusBadge,
  Stepper,
} from "../../components/ui/PlatformUI";
import SupportNotificationsPanel from "../../components/website/SupportNotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type Section =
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
  const { user, location: siteLocation } = useAuth();
  const { showToast } = usePackage();
  const { requestId } = useParams();

  const [requests, setRequests] = useState<CustomerRequestSummary[]>([]);
  const [statusTab, setStatusTab] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const [detail, setDetail] = useState<CustomerRequestDetail | null>(null);
  const [timeline, setTimeline] = useState<RequestTimelineEvent[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [deleteDraftId, setDeleteDraftId] = useState<number | null>(null);

  // Reviews
  const [toReview, setToReview] = useState<PendingReviewTarget[]>([]);
  const [reviews, setReviews] = useState<CustomerReviewItem[]>([]);
  const [reviewConnectionId, setReviewConnectionId] = useState<number | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewDelivered, setReviewDelivered] = useState(true);
  const [reviewComment, setReviewComment] = useState("");

  async function loadPortalLists() {
    if (!user) return;
    setLoading(true);
    setApiError("");
    const [reqRes, revRes] = await Promise.allSettled([
      searchCustomerRequests({
        ...(statusTab !== "ALL" ? { status: statusTab } : {}),
        ...(siteLocation.state_id ? { state_id: siteLocation.state_id } : {}),
        ...(siteLocation.city_id ? { city_id: siteLocation.city_id } : {}),
        page: 1,
        page_size: 25,
      }),
      searchCustomerReviews(1, 20),
    ]);
    if (reqRes.status === "fulfilled") {
      setRequests(reqRes.value.results ?? []);
    } else {
      setRequests([]);
      setApiError(
        reqRes.reason instanceof Error
          ? reqRes.reason.message
          : "Could not load your event requests.",
      );
    }
    if (revRes.status === "fulfilled") {
      setToReview(revRes.value.to_review ?? []);
      setReviews(revRes.value.results ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadPortalLists();
  }, [user, section, statusTab, siteLocation.state_id, siteLocation.city_id]);

  async function loadRequestDetail(id: number) {
    setLoadingDetail(true);
    try {
      const [detRes, tlRes] = await Promise.all([
        getCustomerRequestDetail(id),
        getCustomerRequestTimeline(id),
      ]);
      setDetail(detRes);
      setTimeline(tlRes ?? []);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not load request details.",
        { tone: "error" },
      );
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (!user || !requestId || section !== "detail") {
      setDetail(null);
      setTimeline([]);
      return;
    }
    void loadRequestDetail(Number(requestId));
  }, [user, requestId, section]);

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
            <Link className="btn btn-primary" to="/login?redirect=/customer/dashboard">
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

  return (
    <div className="container ek-page">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "My Requests Dashboard" },
        ]}
      />

      <header className="ek-page-header" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>My Requests Dashboard</h1>
          <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
            Live event requests, supplier connections, timelines, reviews, and support tickets.
          </p>
        </div>
        <Link className="btn btn-primary btn-sm" to="/package-builder">
          + New Event Request
        </Link>
      </header>

      <nav style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        {[
          { label: "Requests & Connections", to: "/customer/dashboard", active: section === "dashboard" || section === "requests" || section === "detail" },
          { label: `Reviews${toReview.length ? ` (${toReview.length})` : ""}`, to: "/customer/reviews", active: section === "reviews" },
          { label: "Notifications & Support", to: "/customer/notifications", active: section === "support" },
          { label: "Profile & Settings", to: "/account/profile", active: false },
        ].map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`btn btn-sm ${t.active ? "btn-primary" : "btn-secondary"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {/* NOTIFICATIONS & SUPPORT */}
      {section === "support" && <SupportNotificationsPanel scope="customer" />}

      {/* REVIEWS */}
      {section === "reviews" && (
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <section className="card" style={{ display: "grid", gap: "0.85rem" }}>
            <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
              Rate Your Completed Suppliers ({toReview.length})
            </h2>
            {toReview.length === 0 ? (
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
      {(section === "dashboard" || section === "requests" || section === "detail" || section === "create") && (
        <div style={{ display: "grid", gap: "1.4rem" }}>
          <section className="card" style={{ display: "grid", gap: "0.9rem" }}>
            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
              {[
                { key: "ALL", label: "All" },
                { key: "DRAFT", label: "Draft" },
                { key: "SUBMITTED", label: "Submitted" },
                { key: "UNDER_REVIEW", label: "Under Review" },
                { key: "SUPPLIERS_CONTACTED", label: "Suppliers Contacted" },
                { key: "CONFIRMED", label: "Confirmed" },
                { key: "COMPLETED", label: "Completed" },
                { key: "CANCELLED", label: "Cancelled" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`btn btn-sm ${statusTab === t.key ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setStatusTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by request ID, event type, or city..."
                style={{ flex: "1 1 15rem" }}
              />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                style={{ width: "auto" }}
                aria-label="Filter by event date"
              />
            </div>

            {apiError && (
              <div className="alert alert-error" role="alert">
                {apiError}
              </div>
            )}

            {loading ? (
              <SkeletonCardGrid count={3} />
            ) : filteredRequests.length === 0 ? (
              <div style={{ textAlign: "center", paddingBlock: "2.25rem", display: "grid", gap: "0.75rem", justifyItems: "center" }}>
                <span style={{ fontSize: "2rem" }}>📋</span>
                <h3 style={{ margin: 0 }}>No requests found</h3>
                <p className="text-muted" style={{ margin: 0 }}>
                  Create your event package request to get matched with verified local suppliers.
                </p>
                <Link className="btn btn-primary" to="/package-builder">
                  Build Your First Package →
                </Link>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {filteredRequests.map((req) => (
                  <div
                    key={req.id}
                    className="card"
                    style={{
                      padding: "1rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.85rem",
                    }}
                  >
                    <div style={{ display: "grid", gap: "0.25rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                        <strong>🎉 #{req.id} {req.event_type.name}</strong>
                        <StatusBadge status={req.status} />
                      </div>
                      <span className="text-muted ek-small">
                        {req.event_date} · {req.city.name}, {req.city.state} · {req.item_count} service(s)
                        {req.guest_count ? ` · ${req.guest_count} guests` : ""}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
                      <Link className="btn btn-primary btn-sm" to={`/customer/requests/${req.id}`}>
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
          </section>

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
                          Request #{detail.id} — {detail.event_type.name}
                        </h2>
                        <span className="ek-small text-muted">
                          {detail.event_date} · {detail.city.name}, {detail.city.state}
                          {detail.venue_pincode ? ` (${detail.venue_pincode})` : ""}
                        </span>
                      </div>
                      <StatusBadge status={detail.status} />
                    </div>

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
                            onClick={async () => {
                              try {
                                const updated = await submitCustomerRequest(detail.id);
                                setDetail(updated);
                                await loadPortalLists();
                                showToast("Draft submitted!", { tone: "success" });
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : "Could not submit draft.", { tone: "error" });
                              }
                            }}
                          >
                            Submit Draft Now ✓
                          </button>
                        </>
                      )}

                      {detail.status === "SUPPLIERS_CONTACTED" && detail.connections.length > 0 && (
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
                        No suppliers connected yet. Once our team connects a matched supplier to your request, their name, agreed quote, phone number, and email will appear here.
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
                    {detail.estimated_total && (
                      <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.5rem", display: "flex", justifyContent: "space-between" }}>
                        <span>Estimated Total</span>
                        <strong style={{ color: "var(--primary)" }}>{formatINR(detail.estimated_total)}</strong>
                      </div>
                    )}
                  </section>

                  <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                    <h3 style={{ margin: 0 }}>Activity Log</h3>
                    {timeline.length === 0 ? (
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
            ) : null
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
            await deleteCustomerRequest(deleteDraftId).catch(() => undefined);
            setRequests((p) => p.filter((x) => x.id !== deleteDraftId));
          }
          setDeleteDraftId(null);
        }}
        onCancel={() => setDeleteDraftId(null)}
      />
    </div>
  );
}

export default CustomerPortalPage;
