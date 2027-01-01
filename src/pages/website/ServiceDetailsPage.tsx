import { sampleImage } from "../../lib/serviceImage";
import { readLocations } from "../../lib/locationRates";
import { readMenus } from "../../lib/listingMenus";
import { readChoices } from "../../lib/listingChoices";
import { isVenueCategory } from "../../lib/venue";
import { readVenue, venueRates, venueUnits } from "../../lib/venueDetails";
import { CompareToggle, ComparisonLinks } from "../../components/website/ComparisonControls";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import {
  fetchBrowseListingDetail,
  formatINR,
  formatPriceUnit,
  searchBrowseListings,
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

import { decodeListingId, encodeListingId } from "../../lib/urlId";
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
    items,
    addItem,
    details,
    updateDetails,
    showToast,
  } = usePackage();

  const [listing, setListing] = useState<PublicListingDetail | null>(null);
  const [similarPackages, setSimilarPackages] = useState<PublicListingDetail["similar"]>([]);
  const [reviewsFailed, setReviewsFailed] = useState(false);
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const [reviews, setReviews] = useState<PublicReviewItem[]>([]);
  const [reviewSummary, setReviewSummary] =
    useState<PublicReviewSummary | null>(null);

  const [videos, setVideos] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [section, setSection] = useState("projects");

  useEffect(() => {
    setVideos(false);
    setExpanded(false);
    setPortfolioOpen(false);
    setLightboxIndex(null);
    setBookingDate(details.eventDate || localStorage.getItem("ek_hero_event_date") || "");
    setBookingNotes("");
    setQuantity(1);
  }, [listingId]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedPkgIndices, setSelectedPkgIndices] = useState<number[]>([]);
  const [expandedPkgIdx, setExpandedPkgIdx] = useState<number | null>(null);
  useEffect(() => {
    if (listing?.is_package && listing.package_businesses?.length) {
      setSelectedPkgIndices(listing.package_businesses.map((_, i) => i));
    } else {
      setSelectedPkgIndices([]);
    }
  }, [listing?.id, listing?.is_package, listing?.package_businesses?.length]);
  const [bookingDate, setBookingDate] = useState(() => details.eventDate || localStorage.getItem("ek_hero_event_date") || "");
  const [bookingNotes, setBookingNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState("");

  useEffect(() => {
    let active = true;
    const id = decodeListingId(listingId);
    if (listingId && /^\d+$/.test(listingId) && id > 0) {
      const qs = params.toString();
      navigate(`/services/${encodeListingId(id)}${qs ? `?${qs}` : ""}`, { replace: true });
    }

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

  useEffect(() => {
    if (!listing?.is_package) {
      setSimilarPackages([]);
      return;
    }
    let active = true;
    setSimilarPackages([]);
    const loadRelatedPackages = async () => {
      try {
        const search = await searchBrowseListings({
          is_package: true,
          category_id: listing.category.id,
          page_size: 12,
        });
        let packages = (search.results || []).filter((item) => item.is_package && item.id !== listing.id);
        if (!packages.length) {
          const broaderSearch = await searchBrowseListings({ is_package: true, page_size: 12 });
          packages = (broaderSearch.results || []).filter((item) => item.is_package && item.id !== listing.id);
        }
        if (active) setSimilarPackages(packages.slice(0, 8));
      } catch {
        if (active) setSimilarPackages([]);
      }
    };
    void loadRelatedPackages();
    return () => { active = false; };
  }, [listing?.id, listing?.is_package, listing?.category.id]);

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
    const selectedServices =
      listing.is_package && listing.package_businesses?.length
        ? selectedPkgIndices.map((idx) => listing.package_businesses![idx]).filter(Boolean)
        : undefined;
    addItem({
      listingId: listing.id,
      quantity,
      ...(selectedServices ? { selected_package_services: selectedServices } : {}),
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
  const listingCity = listing?.cities?.length
    ? [listing.cities[0].name, listing.cities[0].state].filter(Boolean).join(", ")
    : "";
  const city = venueCity || listingCity || [listing?.supplier?.city || listing?.supplier_city, listing?.supplier?.state].filter(Boolean).join(", ");
  const rating = reviewSummary?.average ?? listing?.rating_average;
  const count = reviewSummary?.count ?? listing?.rating_count ?? reviews.length;
  const unit = formatPriceUnit(listing?.price_unit);
  const otherRates = venueRates.filter(([key]) => venue?.[key]);
  const portfolioImages = imageMedia;
  const showVideos = videoMedia.length > 0 && (videos || !portfolioImages.length);
  const mediaCount = showVideos ? videoMedia.length : portfolioImages.length;
  const hasPricing = menuInfo.menus.length > 0 || locationInfo.rates.length > 0;
  const navItems: [string, string][] = [
    ["projects", "Portfolio"],
    ["about", "About"],
    ...(hasPricing ? [["menus", "Menus"] as [string, string]] : []),
    ["reviews", "Reviews"],
  ];

  useEffect(() => {
    if (!listing || loading) return;
    function trackSection() {
      const current = ["reviews", "menus", "about"].find(id => {
        const element = document.getElementById(id);
        return element && element.getBoundingClientRect().top <= 210;
      });
      setSection(current ?? "projects");
    }
    trackSection();
    window.addEventListener("scroll", trackSection, { passive: true });
    return () => window.removeEventListener("scroll", trackSection);
  }, [listing, loading]);

  const relatedListings = listing?.is_package
    ? similarPackages ?? []
    : listing?.similar ?? [];

  async function share() {
    const url = window.location.href;
    const title = name || listing?.business_name || listing?.title || "Event Karya supplier";
    const text = listing
      ? `Take a look at ${title} on Event Karya.`
      : "Take a look at this supplier on Event Karya.";

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        // Closing the native share sheet is a normal user action.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast("Listing link copied!", { tone: "info" });
    } catch {
      window.prompt("Copy the listing link", url);
    }
  }

  return (
    <div className="container ek-page sd-page">
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.85rem" }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>
          ← Back
        </button>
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
      </div>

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
        <article>
          {/* Identity card */}
          <header className="sd-ident">
            <div className="sd-ident-lead">
              <div className="sd-ident-thumb" aria-hidden="true">
                <img
                  src={portfolioImages[0]?.url || sampleImage(`${listing.category.name} ${listing.title}`)}
                  alt=""
                />
              </div>
              <div className="sd-ident-info">
                <div className="sd-ident-pills">
                  {listing.is_package && listing.package_businesses?.length ? (
                    listing.package_businesses
                      .map((b) => b.category)
                      .filter(Boolean)
                      .map((cat, idx) => (
                        <span key={idx} className="sd-pill">{cat}</span>
                      ))
                  ) : (
                    <span className="sd-pill">{listing.category.name}</span>
                  )}
                  <span className="sd-pill sd-ok">✓ KYC Verified</span>
                </div>
                <h1>{name || listing.title}</h1>
                {city && (
                  <span className="sd-ident-loc">
                    📍 {city}
                  </span>
                )}
                <div className="sd-ident-meta">
                  <a href="#reviews" className="sd-meta-item sd-meta-rating">
                    {rating != null ? (
                      <><b>★ {Number(rating).toFixed(1)}</b> <span>({count} {count === 1 ? "review" : "reviews"})</span></>
                    ) : (
                      <><b>★ New</b> <span>vendor</span></>
                    )}
                  </a>
                  <span className="sd-meta-item">
                    {listing.is_package ? "📦 Ready-Made Package" : `🏷 ${listing.category.name}`}
                  </span>
                </div>
              </div>
            </div>
            <div className="sd-ident-side">
              <button type="button" className="sd-btn" aria-pressed={saved} onClick={() => toggleShortlist(listing.id, listing.business_name)}>
                {saved ? "♥ Saved" : "♡ Shortlist"}
              </button>
              <button type="button" className="sd-btn" onClick={share}>↗ Share</button>
            </div>
            <div className="sd-ident-contact" aria-label="Contact this supplier">
              <a className="sd-message-action" href="#enquiry">Message</a>
            </div>
          </header>

          {/* Sticky tabs */}
          <nav className="sd-tabs" aria-label="Supplier sections">
            {navItems.map(([id, label]) => (
              <a key={id} href={"#" + id} aria-current={section === id ? "location" : undefined}>{label}</a>
            ))}
            <a href="#enquiry">Contact</a>
          </nav>

          <div className="sd-grid">
            <main>
              <section id="projects" className="sd-sec">
                <div className="sd-portfolio-head">
                  <h2>Portfolio</h2>
                  {portfolioImages.length > 0 && (
                    <button
                      type="button"
                      className="sd-all-photos-link"
                      onClick={() => { setVideos(false); setPortfolioOpen(true); }}
                    >
                      All Photos ({portfolioImages.length}) →
                    </button>
                  )}
                </div>
                {mediaCount > 0 ? (
                  <>
                    <div className="sd-chips">
                      <button type="button" className="sd-chip" aria-pressed={!showVideos} disabled={!portfolioImages.length}
                        onClick={() => { setVideos(false); setExpanded(false); }}>Photos ({portfolioImages.length})</button>
                      <button type="button" className="sd-chip" aria-pressed={showVideos} disabled={!videoMedia.length}
                        onClick={() => { setVideos(true); setExpanded(false); }}>Videos ({videoMedia.length})</button>
                    </div>
                    <div className="sd-gallery" data-count={Math.min(mediaCount, 12)}>
                      {showVideos
                        ? videoMedia.slice(0, expanded ? undefined : 12).map(media => (
                            <video key={media.id} src={media.file_url!} controls preload="metadata"
                              aria-label={media.caption || listing.title} />
                          ))
                        : portfolioImages.slice(0, expanded ? undefined : 5).map((media, index) => {
                            const extraCount = !expanded && index === 4 && portfolioImages.length > 5 ? portfolioImages.length - 5 : 0;
                            return (
                            <button key={index} type="button"
                              className={index === 0 && portfolioImages.length >= 4 ? "sd-photo sd-photo-featured" : "sd-photo"}
                              onClick={() => extraCount > 0 ? setPortfolioOpen(true) : setLightboxIndex(index)}
                              aria-label={extraCount > 0 ? `View all ${portfolioImages.length} photos` : `Open portfolio photo ${index + 1}`}>
                              <img loading={index === 0 ? "eager" : "lazy"} src={media.url} alt={media.caption} />
                              {index === 0 && <span className="sd-photo-label"><strong>Portfolio</strong>
                                <small>{portfolioImages.length} photos &middot; tap to view</small></span>}
                              {extraCount > 0 && (
                                <span
                                  style={{
                                    position: "absolute",
                                    inset: 0,
                                    background: "rgba(15, 23, 42, 0.62)",
                                    color: "#fff",
                                    display: "grid",
                                    placeItems: "center",
                                    fontSize: "1.6rem",
                                    fontWeight: 700,
                                    letterSpacing: "0.02em",
                                  }}
                                >
                                  +{extraCount}
                                </span>
                              )}
                            </button>
                            );
                          })}
                    </div>
                    {mediaCount > 12 && (
                      <button type="button" className="sd-btn" style={{ marginTop: ".8rem" }} onClick={() => setExpanded(!expanded)}>
                        {expanded ? "Show less" : `View ${mediaCount - 12} more`}
                      </button>
                    )}
                  </>
                ) : <p>This supplier hasn&#39;t added photos or videos yet.</p>}
              </section>

              <section id="about" className="sd-sec">
                <h2>About {name} &middot; {listing.category.name}</h2>
                <p style={{ whiteSpace: "pre-line" }}>
                  {locationInfo.description || "No detailed service description provided."}
                </p>
                {listing.supplier?.about && <>
                  <h3>About {listing.supplier.business_name}</h3>
                  <p style={{ whiteSpace: "pre-line" }}>{listing.supplier.about}</p>
                </>}
                {listing.event_types?.length ? <>
                  <h3>Suitable event types</h3>
                  <div className="sd-chips">
                    {listing.event_types.map(event => <span key={event.id} className="sd-chip">{event.name}</span>)}
                  </div>
                </> : null}
                <h3>Cities served</h3>
                {listing.serves_all_cities ? (
                  <div className="sd-chips"><span className="sd-chip">All cities (Pan India)</span></div>
                ) : !listing.cities?.length ? (
                  <p>Primary location: {[listing.supplier?.city || listing.supplier_city, listing.supplier?.state].filter(Boolean).join(", ") || "Not specified"}</p>
                ) : (
                  <div className="sd-chips">
                    {listing.cities.map(place => <span key={place.id} className="sd-chip">{place.name}, {place.state_code}</span>)}
                  </div>
                )}
              </section>

              {hasPricing && (
                <section id="menus" className="sd-sec">
                  {locationInfo.rates.length > 0 && (
                    <>
                      <h2>Venue pricing</h2>
                      <div className="sd-tickets">
                        {locationInfo.rates.map((rate, index) => (
                          <div key={index} className="sd-ticket">
                            <small>{rate.name}</small>
                            {rate.inside && <b>Inside · {formatINR(rate.inside)} {unit}</b>}
                            {rate.outside && <b>Outside · {formatINR(rate.outside)} {unit}</b>}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                  {menuInfo.menus.length > 0 && (
                    <>
                      <h2 style={locationInfo.rates.length ? { marginTop: "1.6rem" } : undefined}>Menus &amp; pricing</h2>
                      <div className="sd-tickets">
                        {menuInfo.menus.map((menu, index) => (
                          <div key={index} className="sd-ticket">
                            <small>{menu.name}</small>
                            <b>{formatINR(menu.price)} per plate</b>
                            {menu.items && <small>{menu.items}</small>}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}

              <section id="reviews" className="sd-sec">
                <h2>Supplier reviews</h2>
                {reviewSummary && reviewSummary.count > 0 && (
                  <div className="sd-rev">
                    <div className="sd-big">
                      {reviewSummary.average != null ? Number(reviewSummary.average).toFixed(1) : "—"}
                      <small>{reviewSummary.count} reviews</small>
                    </div>
                    <div>
                      {["5", "4", "3", "2", "1"].map((star) => {
                        const c = reviewSummary.stars?.[star] ?? 0;
                        const pct = reviewSummary.count ? Math.round((c / reviewSummary.count) * 100) : 0;
                        return (
                          <div key={star} className="sd-bar">
                            <span>{star}★</span>
                            <i><s style={{ width: `${pct}%` }} /></i>
                            <span>{c}</span>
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
                  <p>No verified customer reviews yet.</p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="sd-quote">
                      <div className="sd-quote-top">
                        <strong>{rev.customer_name} · ★ {rev.rating}/5</strong>
                        <span className="sd-pill">{rev.event_type} · {rev.service}</span>
                      </div>
                      {rev.comment && <p>{rev.comment}</p>}
                      {rev.supplier_reply && (
                        <div className="sd-reply"><b>Supplier reply:</b> {rev.supplier_reply}</div>
                      )}
                    </div>
                  ))
                )}
              </section>

            </main>

            {/* Booking card */}
            <aside id="enquiry" className="sd-book">
              <small>{venue ? venueUnits[listing.price_unit] : listing.title}</small>
              <div className="sd-price">{formatINR(listing.price)} <small>{unit}</small></div>
              <button
                type="button"
                className={items.some((item) => item.listingId === listing.id) ? "sd-go sd-alt" : "sd-go"}
                onClick={handleAddToPackage}
                style={{
                  marginTop: "0.65rem",
                  ...(items.some((item) => item.listingId === listing.id)
                    ? { background: "var(--soft)", borderColor: "var(--primary)", color: "var(--primary-dark)" }
                    : undefined),
                }}
              >
                {items.some((item) => item.listingId === listing.id) ? "✓ Added to cart" : "+ Add to cart"}
              </button>
              <div className="sd-trust"><span>⚡ Quotes in 24h</span></div>

              {venue && otherRates.length > 0 && (
                <div className="sd-rates">
                  <small>Other rates · Not included in the package total</small>
                  {otherRates.map(([key, label]) => (
                    <div key={key}><span>{label}</span><b>{formatINR(venue[key])}</b></div>
                  ))}
                </div>
              )}

              {listing.is_package && listing.package_businesses && listing.package_businesses.length > 0 && (
                <div style={{ display: "grid", gap: "0.5rem", padding: "0.75rem", borderRadius: "10px", background: "var(--page)", border: "1px solid var(--border)" }}>
                  <strong style={{ fontSize: "0.88rem" }}>Select services from this package</strong>
                  {listing.package_businesses.map((biz, idx) => {
                    const checked = selectedPkgIndices.includes(idx);
                    const isExpanded = expandedPkgIdx === idx;
                    const bizAny = biz as Record<string, unknown>;
                    const extraInfo = [
                      bizAny.menu ? `Menu: ${String(bizAny.menu)}` : "",
                      bizAny.inclusions ? `Inclusions: ${String(bizAny.inclusions)}` : "",
                      bizAny.deliverables ? `Deliverables: ${String(bizAny.deliverables)}` : "",
                      bizAny.specifications ? `Specifications: ${String(bizAny.specifications)}` : "",
                      bizAny.notes ? `Notes: ${String(bizAny.notes)}` : "",
                    ].filter(Boolean);
                    return (
                      <div key={idx} style={{ display: "grid", gap: "0.35rem", padding: "0.45rem 0.55rem", borderRadius: "8px", background: isExpanded ? "var(--surface)" : "transparent", border: isExpanded ? "1px solid var(--border)" : "1px solid transparent" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", fontSize: "0.85rem" }}>
                          <label style={{ display: "flex", alignItems: "flex-start", gap: "0.45rem", cursor: "pointer", flex: 1 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedPkgIndices((prev) =>
                                  prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                                )
                              }
                              style={{ width: "auto", marginTop: "0.15rem" }}
                            />
                            <span>
                              <strong>{biz.category}</strong>
                              {biz.details && <small className="text-muted" style={{ display: "block" }}>{biz.details}</small>}
                            </span>
                          </label>
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.2rem" }}>
                            {biz.price !== undefined && biz.price !== "" && (
                              <strong style={{ whiteSpace: "nowrap", color: "var(--primary)" }}>
                                {formatINR(biz.price)} <small className="text-muted">{formatPriceUnit((biz.price_unit || "PER_EVENT") as typeof listing.price_unit)}</small>
                              </strong>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedPkgIdx(isExpanded ? null : idx)}
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                color: "var(--primary)",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              {isExpanded ? "Hide details ▴" : "View details ▾"}
                            </button>
                          </div>
                        </div>
                        {isExpanded && (
                          <div style={{ paddingLeft: "1.45rem", paddingTop: "0.3rem", borderTop: "1px dashed var(--border)", fontSize: "0.82rem", display: "grid", gap: "0.25rem" }}>
                            <div>
                              <strong>Service:</strong> {biz.category}
                            </div>
                            {biz.details ? (
                              <div>
                                <strong>What&apos;s included:</strong> {biz.details}
                              </div>
                            ) : (
                              <div className="text-muted">No additional menu or inclusion details provided by the supplier.</div>
                            )}
                            {extraInfo.map((line, i) => (
                              <div key={i}>{line}</div>
                            ))}
                            {biz.price !== undefined && biz.price !== "" && (
                              <div>
                                <strong>Pricing:</strong> {formatINR(biz.price)} {formatPriceUnit((biz.price_unit || "PER_EVENT") as typeof listing.price_unit)}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--border)", paddingTop: "0.45rem", fontSize: "0.88rem" }}>
                    <span>Selected subtotal</span>
                    <strong style={{ color: "var(--primary)" }}>
                      {formatINR(
                        selectedPkgIndices.reduce(
                          (sum, idx) => sum + (Number(listing.package_businesses?.[idx]?.price) || 0),
                          0,
                        ),
                      )}
                    </strong>
                  </div>
                </div>
              )}

              <label>Event date
                <input
                  id="event-date"
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={bookingDate}
                  onChange={e => {
                    const next = e.target.value;
                    setBookingDate(next);
                    localStorage.setItem("ek_hero_event_date", next);
                    updateDetails({ eventDate: next });
                  }}
                />
              </label>
              <label>Event details
                <textarea rows={3} value={bookingNotes} onChange={e => setBookingNotes(e.target.value)} placeholder="Guest count, venue and special requests" />
              </label>

              <div className="sd-total">
                <span>{formatINR(listing.price)} × {quantity}</span>
                <b>{formatINR(Number(listing.price) * quantity)}</b>
              </div>
              <small className="sd-note">Estimate only. Confirm inclusions and any additional costs with the supplier.</small>

              <button type="button" className="sd-go" onClick={handleBuildWithListing}>Continue to package builder →</button>
              <small className="sd-note">Review your request before sending. Contact details unlock once our team connects you.</small>
              <div className="sd-compare"><CompareToggle listing={listing} /> <ComparisonLinks /></div>
              <Link to="/contact" className="sd-report">Report an existing issue during the payment process</Link>
            </aside>
              {!!relatedListings.length && (
                <section className="sd-sec sd-similar-section">
                  <h2>{listing.is_package ? "Similar packages" : `Similar suppliers in ${listing.category.name}`}</h2>
                  <div className="sd-scroll">
                    {relatedListings.map(sim => {
                      const inPackage = items.some((it) => it.listingId === sim.id);
                      const simImage = sim.cover?.file_url && sim.cover.media_type !== "VIDEO"
                        ? sim.cover.file_url
                        : sampleImage(`${sim.category.name} ${sim.title}`);
                      return (
                        <div key={sim.id} className="sd-sim" style={{ display: "flex", flexDirection: "column" }}>
                          <Link
                            to={"/services/" + sim.id}
                            style={{ textDecoration: "none", color: "inherit", display: "block", flex: 1 }}
                          >
                            <img src={simImage} alt={sim.title} loading="lazy" />
                            <p>
                              <b>{sim.business_name || sim.title}</b>
                              <small>{sim.supplier_city} {sim.rating_average != null && "★ " + Number(sim.rating_average).toFixed(1)}</small>
                              {formatINR(sim.price)} {formatPriceUnit(sim.price_unit)}
                            </p>
                          </Link>
                          <div style={{ padding: "0 0.75rem 0.75rem" }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${inPackage ? "btn-secondary" : "btn-primary"}`}
                              disabled={inPackage}
                              style={{ width: "100%", justifyContent: "center", fontWeight: 600 }}
                              onClick={() => {
                                if (inPackage) return;
                                addItem({
                                  listingId: sim.id,
                                  ...(sim.is_package && sim.package_businesses?.length
                                    ? { selected_package_services: sim.package_businesses }
                                    : {}),
                                  rating_average: sim.rating_average,
                                  rating_count: sim.rating_count,
                                  categoryId: sim.category.id,
                                  categoryName: sim.category.name,
                                  title: sim.title,
                                  supplierName: sim.business_name,
                                  city: sim.supplier_city || "India",
                                  price: Number(sim.price) || 0,
                                  priceUnit: sim.price_unit,
                                  imageUrl: sim.cover?.file_url ?? null,
                                });
                                showToast(`Added "${sim.title}" to your package`);
                              }}
                            >
                              {inPackage ? "✓ In package" : "+ Add to package"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <Link className="sd-more" to={listing.is_package ? "/services?package=1" : "/services?category=" + listing.category.id}>
                    {listing.is_package ? "View more packages" : "View more suppliers"}
                  </Link>
                </section>
              )}
          </div>
        </article>
      )}

      {portfolioOpen && listing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${name} portfolio`}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9900,
            background: "var(--surface, #fff)",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              position: "sticky",
              top: 0,
              zIndex: 10,
              background: "var(--surface, #fff)",
              borderBottom: "1px solid var(--border, #e5e7eb)",
              padding: "0.85rem clamp(1rem, 4vw, 2.5rem)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", minWidth: 0 }}>
              <button
                type="button"
                className="sd-btn"
                onClick={() => setPortfolioOpen(false)}
                style={{ flexShrink: 0 }}
              >
                ← Back
              </button>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: "block", fontSize: "1.05rem", color: "var(--primary-dark)" }}>
                  {name} · Portfolio
                </strong>
                <span className="ek-caption text-muted">
                  {city} · {portfolioImages.length} photos{videoMedia.length ? ` · ${videoMedia.length} videos` : ""}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <button
                type="button"
                className="sd-chip"
                aria-pressed={!showVideos}
                disabled={!portfolioImages.length}
                onClick={() => setVideos(false)}
              >
                Photos ({portfolioImages.length})
              </button>
              {videoMedia.length > 0 && (
                <button
                  type="button"
                  className="sd-chip"
                  aria-pressed={showVideos}
                  onClick={() => setVideos(true)}
                >
                  Videos ({videoMedia.length})
                </button>
              )}
              <button
                type="button"
                className="sd-btn"
                aria-label="Close portfolio"
                onClick={() => setPortfolioOpen(false)}
                style={{ padding: "0.35rem 0.7rem", fontSize: "1.1rem", lineHeight: 1 }}
              >
                ×
              </button>
            </div>
          </div>

          <div
            className="sd-portfolio-bento"
            style={{
              width: "100%",
              maxWidth: "1280px",
              margin: "0 auto",
              padding: "1.25rem clamp(1rem, 4vw, 2.5rem) 3rem",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))",
              gridAutoRows: "210px",
              gridAutoFlow: "dense",
              gap: "0.85rem",
            }}
          >
            <style>{`
              @media (min-width: 768px) {
                .sd-portfolio-bento .sd-bento-0 { grid-column: span 2; grid-row: span 2; }
                .sd-portfolio-bento .sd-bento-3 { grid-column: span 2; }
                .sd-portfolio-bento .sd-bento-5 { grid-row: span 2; }
              }
            `}</style>
            {showVideos
              ? videoMedia.map((media) => (
                  <video
                    key={media.id}
                    src={media.file_url!}
                    controls
                    preload="metadata"
                    aria-label={media.caption || listing.title}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: "12px",
                      background: "#000",
                    }}
                  />
                ))
              : portfolioImages.map((media, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`sd-bento-${index % 6}`}
                    onClick={() => setLightboxIndex(index)}
                    aria-label={`Open portfolio photo ${index + 1}`}
                    style={{
                      padding: 0,
                      border: "1px solid var(--border, #e5e7eb)",
                      borderRadius: "12px",
                      overflow: "hidden",
                      background: "var(--soft, #f8fafc)",
                      cursor: "pointer",
                      position: "relative",
                      display: "block",
                      width: "100%",
                      height: "100%",
                    }}
                  >
                    <img
                      src={media.url}
                      alt={media.caption || `${name} photo ${index + 1}`}
                      loading="lazy"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </button>
                ))}
          </div>
        </div>
      )}

      {lightboxIndex !== null && portfolioImages[lightboxIndex] && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          onClick={() => setLightboxIndex(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10050,
            background: "rgba(15, 23, 42, 0.92)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <button
            type="button"
            aria-label="Close photo preview"
            onClick={(e) => { e.stopPropagation(); setLightboxIndex(null); }}
            style={{
              position: "fixed",
              top: "1rem",
              right: "1rem",
              zIndex: 2,
              width: "2.75rem",
              height: "2.75rem",
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.4)",
              background: "rgba(15,23,42,0.85)",
              color: "#fff",
              fontSize: "1.6rem",
              lineHeight: 1,
              cursor: "pointer",
              display: "grid",
              placeItems: "center",
            }}
          >
            ×
          </button>
          {portfolioImages.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev === null ? 0 : (prev - 1 + portfolioImages.length) % portfolioImages.length,
                  );
                }}
                style={{
                  position: "fixed",
                  left: "1rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  zIndex: 2,
                  width: "2.75rem",
                  height: "2.75rem",
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.4)",
                  background: "rgba(15,23,42,0.82)",
                  color: "#fff",
                  fontSize: "1.6rem",
                  lineHeight: 1,
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev === null ? 0 : (prev + 1) % portfolioImages.length,
                  );
                }}
                style={{
                  position: "fixed",
                  right: "1rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  zIndex: 2,
                  width: "2.75rem",
                  height: "2.75rem",
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.4)",
                  background: "rgba(15,23,42,0.82)",
                  color: "#fff",
                  fontSize: "1.6rem",
                  lineHeight: 1,
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                ›
              </button>
            </>
          )}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "92vw",
              maxHeight: "90vh",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.75rem",
            }}
          >
            <img
              src={portfolioImages[lightboxIndex].url}
              alt={portfolioImages[lightboxIndex].caption || `${name} photo ${lightboxIndex + 1}`}
              style={{
                maxWidth: "92vw",
                maxHeight: "82vh",
                objectFit: "contain",
                borderRadius: "10px",
                boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
              }}
            />
            <span style={{ color: "#fff", fontSize: "0.88rem" }}>
              {lightboxIndex + 1} / {portfolioImages.length}
              {portfolioImages[lightboxIndex].caption ? ` · ${portfolioImages[lightboxIndex].caption}` : ""}
            </span>
          </div>
        </div>
      , document.body)}
    </div>
  );
}

export default ServiceDetailsPage;
