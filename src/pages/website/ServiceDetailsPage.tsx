import { sampleImage } from "../../lib/serviceImage";
import { readLocations } from "../../lib/locationRates";
import { readMenus } from "../../lib/listingMenus";
import { readChoices } from "../../lib/listingChoices";
import { isVenueCategory } from "../../lib/venue";
import { readVenue, venueRates, venueUnits } from "../../lib/venueDetails";
import { CompareToggle, ComparisonLinks } from "../../components/website/ComparisonControls";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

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

import "./service-details.css";

export function ServiceDetailsPage() {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { location } = useAuth();
  const [params] = useSearchParams();
  const explicitArea = params.has("state_id") || params.has("city_id");
  const stateId = explicitArea ? Number(params.get("state_id")) : location.state_id;
  const cityId = explicitArea ? Number(params.get("city_id")) : location.city_id;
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

  const [videos, setVideos] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [section, setSection] = useState("projects");

  useEffect(() => {
    setVideos(false);
    setExpanded(false);
    setLightboxIndex(null);
    setBookingDate("");
    setBookingNotes("");
    setQuantity(1);
  }, [listingId]);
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
            ...(stateId ? { state_id: stateId } : {}),
            ...(cityId ? { city_id: cityId } : {}),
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
  }, [listingId, stateId, cityId, reviewAttempt]);

  const imageMedia = useMemo(() => {
    if (!listing) return [];
    const media = listing.media ?? [];
    const cover = listing.cover?.file_url ? listing.cover : media.find(item => item.is_cover);
    return (cover ? [cover, ...media.filter(item => item.file_url !== cover.file_url)] : media)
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
      quantity,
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

  const name = listing?.supplier?.business_name || listing?.business_name;
  const menuInfo = readMenus(listing?.description ?? "");
  const locationInfo = readLocations(menuInfo.description);
  const venueInfo = listing && isVenueCategory(listing.category.name) ? readVenue(locationInfo.description) : null;
  const venue = venueInfo?.venue;
  const venueCity = (venueInfo || locationInfo.rates.length > 0) && (
    listing?.cities?.find(c => c.id === cityId)?.name || listing?.cities?.[0]?.name ||
    readChoices(venueInfo?.description ?? locationInfo.description).cities[0]?.name
  );
  const city = venueCity || [listing?.supplier?.city || listing?.supplier_city, listing?.supplier?.state].filter(Boolean).join(", ");
  const rating = reviewSummary?.average ?? listing?.rating_average;
  const count = reviewSummary?.count ?? listing?.rating_count ?? reviews.length;
  const unit = formatPriceUnit(listing?.price_unit);
  const otherRates = venueRates.filter(([key]) => venue?.[key]);
  const showVideos = videoMedia.length > 0 && (videos || !imageMedia.length);
  const mediaCount = showVideos ? videoMedia.length : imageMedia.length;

  useEffect(() => {
    if (!listing || loading) return;
    function trackSection() {
      const current = ["reviews", "about"].find(id => {
        const element = document.getElementById(id);
        return element && element.getBoundingClientRect().top <= 210;
      });
      setSection(current ?? "projects");
    }
    trackSection();
    window.addEventListener("scroll", trackSection, { passive: true });
    return () => window.removeEventListener("scroll", trackSection);
  }, [listing, loading]);

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Listing link copied!", { tone: "info" });
    } catch {
      window.prompt("Copy the listing link", window.location.href);
    }
  }

  return (
    <div className="container ek-page service-profile">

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
        <article className="sp-body">
          <header className="sp-intro">
            {imageMedia.length ? (
              <button className="sp-cover" onClick={() => setLightboxIndex(0)}>
                <img src={imageMedia[0].url} alt={imageMedia[0].caption} style={{ maxHeight: "360px", width: "100%", objectFit: "cover" }} />
              </button>
            ) : videoMedia.length ? (
              <video className="sp-cover" controls src={videoMedia[0].file_url!} style={{ maxHeight: "360px", width: "100%", objectFit: "cover" }} />
            ) : <div className="sp-cover sp-sample">
              <img src={sampleImage(listing.category.name)} alt="" style={{ maxHeight: "360px", width: "100%", objectFit: "cover" }} />
              <span>Illustrative photo</span>
            </div>}
            <div className="sp-box sp-identity">
              <div className="sp-row">
                <div>
                  <div className="sp-badges">
                    <span className="sp-category">{listing.category.name}</span>
                    <span className="sp-verified-pill">✓ KYC Verified</span>
                  </div>
                  <h1>{name || listing.title}</h1>
                  {city && <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(city)} target="_blank" rel="noreferrer" style={{ color: "var(--muted)", fontSize: "0.92rem" }}>📍 {city} · View map ↗</a>}
                </div>
                <a href="#reviews" className="sp-rating">
                  {rating != null ? <strong>★ {Number(rating).toFixed(1)}</strong> : <span>New Vendor</span>}
                  <span>{count} {count === 1 ? "review" : "reviews"}</span>
                </a>
              </div>
              <div className="sp-actions">
                {(imageMedia.length > 0 || videoMedia.length > 0) && <a href="#projects">{imageMedia.length ? `📷 ${imageMedia.length} Photos` : "🎬 Videos"}</a>}
                <button aria-pressed={saved} onClick={() => toggleShortlist(listing.id, listing.business_name)}>{saved ? "♥ Saved" : "♡ Shortlist"}</button>
                <a href="#reviews">★ Reviews</a>
                <button onClick={share}>↗ Share</button>
              </div>
            </div>
          </header>

          <aside className="sp-side" id="enquiry">
            <section className="sp-box sp-price">
              <details>
                <summary>Price estimate <span>Pricing info ⌄</span></summary>
                <p>{formatINR(listing.price)} × {quantity} = <b>{formatINR(Number(listing.price) * quantity)}</b>. Confirm inclusions and any additional costs with the supplier.</p>
              </details>
              <div className="sp-row">
                <div><small>{venue ? venueUnits[listing.price_unit] : listing.category.name}</small><h3>{listing.title}</h3></div>
                <div><strong>{formatINR(listing.price)}</strong><small>{unit}</small></div>
              </div>
              <div className="sp-price-trust">
                <span>✓ Zero booking fee</span>
                <span>⚡ Quotes in 24h</span>
              </div>
              {venue && otherRates.length > 0 && (
                <div className="sp-venue-rates">
                  <small>Other rates · Not included in the package total</small>
                  {otherRates.map(([key, label]) => <div key={key}>
                    <span>{label}</span><b>{formatINR(venue[key])}</b>
                  </div>)}
                </div>
              )}
            </section>
            {locationInfo.rates.length > 0 && <section className="sp-box sp-menus">
              <h2>Venue pricing</h2>
              {locationInfo.rates.map((rate, index) => <div key={index}>
                <strong style={{ flexBasis: "100%" }}>{rate.name}</strong>
                {rate.inside && <span>Inside · {formatINR(rate.inside)} {unit}</span>}
                {rate.outside && <span>Outside · {formatINR(rate.outside)} {unit}</span>}
              </div>)}
            </section>}
            {menuInfo.menus.length > 0 && <section className="sp-box sp-menus">
              <h2>Menus &amp; pricing</h2>
              {menuInfo.menus.map((menu, index) => <div key={index}>
                <strong>{menu.name}</strong>
                <b>{formatINR(menu.price)} per plate</b>
                {menu.items && <small>{menu.items}</small>}
              </div>)}
            </section>}
            <section className="sp-box sp-request">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <h3>Plan your event</h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddToPackage}>+ Add to package</button>
              </div>
              <div className="sp-pair">
                <label className="field">Event date
                  <input id="event-date" type="date" value={bookingDate} onChange={e => setBookingDate(e.target.value)} />
                </label>
                <label className="field">Quantity
                  <input type="number" min="1" value={quantity} onChange={e => setQuantity(Math.max(1, Math.floor(Number(e.target.value)) || 1))} />
                </label>
              </div>
              <label className="field">Event details
                <textarea rows={3} value={bookingNotes} onChange={e => setBookingNotes(e.target.value)} placeholder="Guest count, venue and special requests" />
              </label>
              <button className="btn btn-primary" onClick={handleBuildWithListing}>Continue to package builder →</button>
              <small>Review your request before sending. Contact details unlock once our team connects you.</small>
              <div className="sp-compare"><CompareToggle listing={listing} /> <ComparisonLinks /></div>
            </section>
            <Link to="/contact">Report an issue</Link>
          </aside>

          <nav className="sp-box sp-nav" aria-label="Supplier sections">
            {["projects", "about", "reviews"].map(id => (
              <a key={id} href={"#" + id} aria-current={section === id ? "location" : undefined}>{id}</a>
            ))}
            <a href="#enquiry">Contact</a>
          </nav>
          <section id="projects" className="sp-box sp-projects">
            {mediaCount > 0 && <div className="sp-tabs">
              <button aria-pressed={!showVideos} disabled={!imageMedia.length} onClick={() => { setVideos(false); setExpanded(false); }}>Portfolio ({imageMedia.length})</button>
              <button aria-pressed={showVideos} disabled={!videoMedia.length} onClick={() => { setVideos(true); setExpanded(false); }}>Videos ({videoMedia.length})</button>
            </div>}
            {!mediaCount && <div className="sp-empty"><h3>Portfolio</h3><p>This supplier hasn’t added photos or videos yet.</p></div>}
            <div className="sp-gallery">
              {showVideos ? videoMedia.slice(0, expanded ? undefined : 12).map(m =>
                <video key={m.id} src={m.file_url!} controls preload="metadata" aria-label={m.caption || listing.title} />
              ) : imageMedia.slice(0, expanded ? undefined : 12).map((m,i) =>
                <button key={i} onClick={() => setLightboxIndex(i)}><img loading="lazy" src={m.url} alt={m.caption} /></button>
              )}
            </div>
            {mediaCount > 12 && <button className="btn btn-secondary" onClick={() => setExpanded(!expanded)}>{expanded ? "Show less" : "View " + (mediaCount - 12) + " more"}</button>}
          </section>
          <section id="about" className="sp-box sp-info">
            <h2>About {name} · {listing.category.name}</h2>
          <div>
            <h3 style={{ marginTop: 0 }}>Service Overview</h3>
            <p className="text-muted" style={{ margin: 0, whiteSpace: "pre-line" }}>
              {locationInfo.description || "No detailed service description provided."}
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
          <h3 style={{ margin: 0 }}>Cities Served</h3>
          {listing.serves_all_cities ? (
            <span className="badge">All cities (Pan India)</span>
          ) : !listing.cities || listing.cities.length === 0 ? (
            <p className="text-muted" style={{ margin: 0 }}>
              Primary location: {[listing.supplier?.city || listing.supplier_city, listing.supplier?.state].filter(Boolean).join(", ") || "Not specified"}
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
          <section id="reviews" className="sp-box sp-info">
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
          {!!listing.similar?.length && (
            <section className="sp-box sp-info">
              <div className="sp-row">
                <h2>Similar suppliers in {listing.category.name}</h2>
                <Link to={"/services?category=" + listing.category.id}>View more</Link>
              </div>
              <div className="sp-similar">
                {listing.similar.map(sim => (
                  <Link key={sim.id} to={"/services/" + sim.id}>
                    {sim.cover?.file_url && sim.cover.media_type !== "VIDEO" ?
                      <img src={sim.cover.file_url} alt={sim.title} loading="lazy" /> :
                      <img src={sampleImage(sim.category.name)} alt="" loading="lazy" />}
                    <strong>{sim.business_name || sim.title}</strong>
                    <small>{sim.supplier_city} {sim.rating_average != null && "★ " + Number(sim.rating_average).toFixed(1)}</small>
                    <b>{formatINR(sim.price)} {formatPriceUnit(sim.price_unit)}</b>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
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
