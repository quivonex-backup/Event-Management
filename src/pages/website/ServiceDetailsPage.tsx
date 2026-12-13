import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  fetchBrowseListingDetail,
  formatINR,
  formatPriceUnit,
  searchBrowseReviews,
  type PublicListingDetail,
  type PublicReviewItem,
  type PublicReviewSummary,
} from "../../api/platform";
import {
  Breadcrumbs,
  MediaLightbox,
} from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type DetailTab = "about" | "portfolio" | "reviews" | "cities";

export function ServiceDetailsPage() {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { location } = useAuth();
  const {
    shortlistIds,
    toggleShortlist,
    addItem,
    updateDetails,
    showToast,
  } = usePackage();

  const [listing, setListing] = useState<PublicListingDetail | null>(null);
  const [reviewsFailed, setReviewsFailed] = useState(false);
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const [reviews, setReviews] = useState<PublicReviewItem[]>([]);
  const [reviewSummary, setReviewSummary] =
    useState<PublicReviewSummary | null>(null);

  const [activeTab, setActiveTab] = useState<DetailTab>("about");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingNotes, setBookingNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState("");

  useEffect(() => {
    let active = true;
    const id = Number(listingId);

    async function load() {
      setLoading(true);
      setNotFoundError("");
      if (!Number.isFinite(id) || id <= 0) {
        setListing(null);
        setNotFoundError("Invalid listing ID.");
        setLoading(false);
        return;
      }
      try {
        const [detailRes, reviewsRes] = await Promise.allSettled([
          fetchBrowseListingDetail({
            id,
            ...(location.state_id ? { state_id: location.state_id } : {}),
            ...(location.city_id ? { city_id: location.city_id } : {}),
          }),
          searchBrowseReviews({ listing_id: id, page: 1, page_size: 20 }),
        ]);
        if (!active) return;
        if (detailRes.status === "rejected") throw detailRes.reason;
        setListing(detailRes.value);
        setReviewsFailed(reviewsRes.status === "rejected");
        setReviews(reviewsRes.status === "fulfilled" ? reviewsRes.value.results ?? [] : []);
        setReviewSummary(reviewsRes.status === "fulfilled" ? reviewsRes.value.summary ?? null : null);
      } catch (err) {
        if (!active) return;
        setListing(null);
        setNotFoundError(
          err instanceof Error
            ? err.message
            : "This service is not available.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [listingId, location.state_id, location.city_id, reviewAttempt]);

  const imageMedia = useMemo(() => {
    if (!listing?.media) return [];
    return listing.media
      .filter((m) => m.media_type !== "VIDEO" && Boolean(m.file_url))
      .map((m) => ({
        url: m.file_url as string,
        type: m.media_type ?? "IMAGE",
        caption: m.caption || listing.title,
      }));
  }, [listing]);

  const videoMedia = useMemo(() => {
    if (!listing?.media) return [];
    return listing.media.filter(
      (m) => m.media_type === "VIDEO" && Boolean(m.file_url),
    );
  }, [listing]);

  function handleAddToPackage() {
    if (!listing) return;
    addItem({
      listingId: listing.id,
      rating_average: listing.rating_average,
      rating_count: listing.rating_count,
      categoryId: listing.category.id,
      categoryName: listing.category.name,
      title: listing.title,
      supplierName: listing.supplier?.business_name || listing.business_name,
      city: listing.supplier?.city || listing.supplier_city || "India",
      price: Number(listing.price) || 0,
      priceUnit: listing.price_unit,
      imageUrl: imageMedia[0]?.url || listing.cover?.file_url || undefined,
    });
  }

  function handleBuildWithListing() {
    handleAddToPackage();
    updateDetails({
      ...(bookingDate ? { eventDate: bookingDate } : {}),
      ...(bookingNotes.trim() ? { notes: bookingNotes.trim() } : {}),
      ...(listing?.event_types?.[0]
        ? {
            eventTypeId: listing.event_types[0].id,
            eventTypeName: listing.event_types[0].name,
          }
        : {}),
    });
    navigate("/package-builder");
  }

  const saved = listing ? shortlistIds.includes(listing.id) : false;

  return (
    <div className="container ek-page">
      <style>{`
        .ek-mosaic-gallery {
          display: grid;
          grid-template-columns: 1.5fr 1fr;
          gap: 0.75rem;
          position: relative;
        }

        .ek-mosaic-thumbs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem;
        }

        .ek-detail-cols {
          display: grid;
          grid-template-columns: minmax(0, 65%) minmax(0, 35%);
          gap: 1.5rem;
          align-items: start;
        }

        .ek-mobile-sticky-bar { display: none; }

        @media (max-width: 56rem) {
          .ek-mosaic-gallery { grid-template-columns: 1fr; }
          .ek-detail-cols { grid-template-columns: 1fr; }
          .ek-mobile-sticky-bar {
            position: fixed;
            left: 0;
            right: 0;
            bottom: 4.1rem;
            z-index: 42;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem 1rem;
            background: var(--surface);
            border-top: 1px solid var(--border);
            box-shadow: 0 -8px 24px rgba(31, 27, 46, 0.12);
          }
        }
      `}</style>

      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Find Suppliers", to: "/services" },
          ...(listing
            ? [{ label: listing.category.name, to: `/services?category=${listing.category.id}` }]
            : []),
          { label: listing?.supplier?.business_name || listing?.title || "Service Detail" },
        ]}
      />

      {loading ? (
        <div className="card" style={{ padding: "2rem" }}>
          <p className="text-muted" style={{ margin: 0 }}>
            Loading live supplier details…
          </p>
        </div>
      ) : notFoundError || !listing ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1.5rem", display: "grid", gap: "0.9rem", justifyItems: "center" }}>
          <span style={{ fontSize: "2.25rem" }}>🔍</span>
          <h2 style={{ margin: 0 }}>This service is not available</h2>
          <p className="text-muted" style={{ margin: 0 }}>
            {notFoundError || "The listing may have been paused or removed."}
          </p>
          <Link className="btn btn-primary" to="/services">
            Browse Active Suppliers →
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "1.5rem" }}>
          {/* Gallery */}
          {imageMedia.length > 0 && (
            <div className="ek-mosaic-gallery">
              <button
                type="button"
                onClick={() => setLightboxIndex(0)}
                style={{
                  border: "1px solid var(--border)",
                  padding: 0,
                  borderRadius: "var(--radius)",
                  overflow: "hidden",
                  height: "22rem",
                  cursor: "zoom-in",
                  background: "var(--soft)",
                }}
              >
                <img
                  src={imageMedia[0].url}
                  alt={imageMedia[0].caption}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </button>

              {imageMedia.length > 1 && (
                <div className="ek-mosaic-thumbs">
                  {imageMedia.slice(1, 5).map((m, idx) => (
                    <button
                      key={`${m.url}-${idx}`}
                      type="button"
                      onClick={() => setLightboxIndex(idx + 1)}
                      style={{
                        border: "1px solid var(--border)",
                        padding: 0,
                        borderRadius: "var(--radius-sm)",
                        overflow: "hidden",
                        height: "10.6rem",
                        cursor: "zoom-in",
                      }}
                    >
                      <img
                        src={m.url}
                        alt={m.caption}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ position: "absolute", bottom: "0.85rem", right: "0.85rem" }}
                onClick={() => setLightboxIndex(0)}
              >
                📷 View all photos ({imageMedia.length})
              </button>
            </div>
          )}

          {/* Header */}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem" }}>
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
              {listing.supplier?.photo_url && (
                <img
                  src={listing.supplier.photo_url}
                  alt={listing.supplier.business_name}
                  style={{ width: "60px", height: "60px", borderRadius: "999px", objectFit: "cover", border: "2px solid var(--primary)" }}
                />
              )}
              <div>
                <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap", marginBottom: "0.4rem" }}>
                  <span className="badge badge-success">✓ Verified Supplier</span>
                  <span className="badge">{listing.category.name}</span>
                  {listing.rating_average != null && (
                    <span className="badge badge-gold">
                      ★ {Number(listing.rating_average).toFixed(1)} ({listing.rating_count ?? 0} reviews)
                    </span>
                  )}
                </div>
                <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>
                  {listing.title}
                </h1>
                <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
                  <strong>{listing.supplier?.business_name || listing.business_name}</strong> · 📍{" "}
                  {[listing.supplier?.city || listing.supplier_city, listing.supplier?.state]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href);
                  showToast("Listing link copied!", { tone: "info" });
                }}
              >
                ↗ Share
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => toggleShortlist(listing.id, listing.business_name)}
              >
                {saved ? "♥ Saved" : "♡ Save"}
              </button>
            </div>
          </div>

          {/* Main 2-Col */}
          <div className="ek-detail-cols">
            <div style={{ display: "grid", gap: "1.15rem" }}>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }} role="tablist">
                {(
                  [
                    ["about", "About & Event Types"],
                    ["portfolio", `Portfolio (${imageMedia.length + videoMedia.length})`],
                    ["reviews", `Reviews (${reviewSummary?.count ?? reviews.length})`],
                    ["cities", `Service Cities (${listing.cities?.length ?? 0})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    className={`btn btn-sm ${activeTab === key ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => setActiveTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {activeTab === "about" && (
                <section className="card" style={{ display: "grid", gap: "1rem" }}>
                  <div>
                    <h3 style={{ marginTop: 0 }}>Service Overview</h3>
                    <p className="text-muted" style={{ margin: 0, whiteSpace: "pre-line" }}>
                      {listing.description || "No detailed service description provided."}
                    </p>
                  </div>

                  {listing.supplier?.about && (
                    <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
                      <h4 style={{ margin: "0 0 0.35rem" }}>About {listing.supplier.business_name}</h4>
                      <p className="text-muted ek-small" style={{ margin: 0, whiteSpace: "pre-line" }}>
                        {listing.supplier.about}
                      </p>
                    </div>
                  )}

                  {listing.event_types && listing.event_types.length > 0 && (
                    <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem" }}>
                      <h4 style={{ margin: "0 0 0.45rem" }}>Suitable Event Types</h4>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                        {listing.event_types.map((ev) => (
                          <span key={ev.id} className="badge">
                            {ev.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {activeTab === "portfolio" && (
                <section className="card" style={{ display: "grid", gap: "0.9rem" }}>
                  <h3 style={{ margin: 0 }}>Photos &amp; Videos</h3>
                  {imageMedia.length === 0 && videoMedia.length === 0 ? (
                    <p className="text-muted" style={{ margin: 0 }}>
                      No media items uploaded for this listing yet.
                    </p>
                  ) : (
                    <>
                      {imageMedia.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 11rem), 1fr))", gap: "0.75rem" }}>
                          {imageMedia.map((m, idx) => (
                            <button
                              key={`${m.url}-${idx}`}
                              type="button"
                              onClick={() => setLightboxIndex(idx)}
                              style={{ padding: 0, border: "1px solid var(--border)", borderRadius: "10px", overflow: "hidden", height: "9rem", cursor: "zoom-in" }}
                            >
                              <img src={m.url} alt={m.caption} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            </button>
                          ))}
                        </div>
                      )}
                      {videoMedia.length > 0 && (
                        <div style={{ display: "grid", gap: "0.75rem" }}>
                          {videoMedia.map((v) => (
                            <div key={v.id} className="card" style={{ padding: "0.65rem" }}>
                              <video controls src={v.file_url || undefined} style={{ width: "100%", borderRadius: "8px", maxHeight: "22rem" }} />
                              {v.caption && <div className="ek-caption text-muted" style={{ marginTop: "0.35rem" }}>{v.caption}</div>}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {activeTab === "reviews" && (
                <section className="card" style={{ display: "grid", gap: "1rem" }}>
                  <h3 style={{ margin: 0 }}>Supplier Reviews</h3>
                  {reviewSummary && reviewSummary.count > 0 && (
                    <div className="ek-review-summary-grid">
                      <div style={{ textAlign: "center" }}>
                        <strong style={{ fontSize: "2.25rem", color: "var(--primary)" }}>
                          {reviewSummary.average != null
                            ? Number(reviewSummary.average).toFixed(1)
                            : "—"}
                        </strong>
                        <div className="text-muted ek-caption">{reviewSummary.count} reviews</div>
                      </div>
                      <div style={{ display: "grid", gap: "0.3rem" }}>
                        {["5", "4", "3", "2", "1"].map((star) => {
                          const c = reviewSummary.stars?.[star] ?? 0;
                          const pct = reviewSummary.count
                            ? Math.round((c / reviewSummary.count) * 100)
                            : 0;
                          return (
                            <div key={star} style={{ display: "grid", gridTemplateColumns: "2.2rem 1fr 2.2rem", gap: "0.5rem", alignItems: "center", fontSize: "0.82rem" }}>
                              <span>{star}★</span>
                              <div style={{ height: "8px", borderRadius: "999px", background: "var(--soft)", overflow: "hidden" }}>
                                <div style={{ width: `${pct}%`, height: "100%", background: "var(--primary)" }} />
                              </div>
                              <span className="text-muted">{c}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {reviewsFailed ? (
                    <div className="alert alert-error" role="alert">
                      Reviews could not be loaded.{" "}
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReviewAttempt((attempt) => attempt + 1)}>Retry</button>
                    </div>
                  ) : reviews.length === 0 ? (
                    <p className="text-muted" style={{ margin: 0 }}>
                      No verified customer reviews yet.
                    </p>
                  ) : (
                    reviews.map((rev) => (
                      <div key={rev.id} style={{ borderTop: "1px solid var(--border)", paddingTop: "0.75rem", display: "grid", gap: "0.35rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.4rem" }}>
                          <strong>{rev.customer_name} · ★ {rev.rating}/5</strong>
                          <span className="badge">{rev.event_type} · {rev.service}</span>
                        </div>
                        {rev.comment && <p style={{ margin: 0 }}>{rev.comment}</p>}
                        {rev.supplier_reply && (
                          <div className="card" style={{ background: "var(--soft)", padding: "0.65rem 0.85rem", fontSize: "0.88rem" }}>
                            <strong>Supplier Reply:</strong> {rev.supplier_reply}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </section>
              )}

              {activeTab === "cities" && (
                <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
                  <h3 style={{ margin: 0 }}>Cities Served</h3>
                  {!listing.cities || listing.cities.length === 0 ? (
                    <p className="text-muted" style={{ margin: 0 }}>
                      Primary location: {[listing.supplier?.city || listing.supplier_city, listing.supplier?.state].filter(Boolean).join(", ") || "Pan-India"}
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                      {listing.cities.map((c) => (
                        <span key={c.id} className="badge">
                          📍 {c.name}, {c.state_code}
                        </span>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right 35% Action Card */}
            <aside className="card" style={{ position: "sticky", top: "5.25rem", display: "grid", gap: "0.9rem" }}>
              <div>
                <span className="ek-caption text-muted">Price</span>
                <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "var(--primary)" }}>
                  {formatINR(listing.price)}{" "}
                  <span className="ek-small text-muted" style={{ fontWeight: 500 }}>
                    {formatPriceUnit(listing.price_unit)}
                  </span>
                </div>
              </div>

              <label className="field">
                <span>Event Date (optional)</span>
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </label>

              <label className="field">
                <span>Quantity</span>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>

              <label className="field">
                <span>Notes for Supplier</span>
                <textarea
                  rows={2}
                  value={bookingNotes}
                  onChange={(e) => setBookingNotes(e.target.value)}
                  placeholder="Share date, guest count, or custom requirements..."
                />
              </label>

              <button type="button" className="btn btn-primary" onClick={handleAddToPackage}>
                + Add to My Package
              </button>
              <button type="button" className="btn btn-accent" onClick={handleBuildWithListing}>
                Add &amp; Open Package Builder →
              </button>
              <p className="ek-caption text-muted" style={{ textAlign: "center", margin: 0 }}>
                🔒 Supplier phone &amp; email unlock after our team connects you on your event request.
              </p>
            </aside>
          </div>

          {/* Similar Suppliers */}
          {listing.similar && listing.similar.length > 0 && (
            <section style={{ display: "grid", gap: "0.9rem" }}>
              <h2 style={{ margin: 0 }}>Similar Suppliers in {listing.category.name}</h2>
              <div className="ek-grid">
                {listing.similar.map((sim) => (
                  <Link
                    key={sim.id}
                    to={`/services/${sim.id}`}
                    className="card card-interactive"
                    style={{ display: "grid", gap: "0.45rem", textDecoration: "none", color: "var(--text)" }}
                  >
                    <span className="badge" style={{ width: "fit-content" }}>{sim.category.name}</span>
                    <strong>{sim.title}</strong>
                    <span className="text-muted ek-small">
                      {sim.business_name} · {sim.supplier_city || "India"}
                    </span>
                    <strong style={{ color: "var(--primary)" }}>
                      {formatINR(sim.price)} {formatPriceUnit(sim.price_unit)}
                    </strong>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {listing && (
        <div className="ek-mobile-sticky-bar">
          <div>
            <div className="ek-caption text-muted">Price</div>
            <strong style={{ color: "var(--primary)" }}>{formatINR(listing.price)}</strong>
          </div>
          <div style={{ display: "flex", gap: "0.45rem" }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAddToPackage}>
              + Package
            </button>
            <button type="button" className="btn btn-accent btn-sm" onClick={handleBuildWithListing}>
              Build Request
            </button>
          </div>
        </div>
      )}

      {lightboxIndex !== null && (
        <MediaLightbox
          items={imageMedia}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
}

export default ServiceDetailsPage;
