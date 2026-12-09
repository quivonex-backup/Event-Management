import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { extractFieldErrors } from "../../api/client";
import {
  addCustomerRequestItem,
  createCustomerRequest,
  fetchBrowseCategories,
  fetchCatalogCategories,
  fetchEventTypes,
  fetchStates,
  formatINR,
  formatPriceUnit,
  getCustomerRequestDetail,
  lookupPincode,
  removeCustomerRequestItem,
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
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const [eventTypes, setEventTypes] = useState<EventTypeItem[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [catalogListings, setCatalogListings] = useState<PublicListingCard[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Confirmed/Saved real request from backend
  const [submittedRequest, setSubmittedRequest] =
    useState<CustomerRequestDetail | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchEventTypes(),
      fetchStates(),
      fetchBrowseCategories({
        ...(details.stateId ? { state_id: Number(details.stateId) } : {}),
        ...(details.cityId ? { city_id: Number(details.cityId) } : {}),
      }),
      fetchCatalogCategories(),
    ]).then(([evRes, stRes, browseCatRes, allCatRes]) => {
      if (!active) return;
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
      const cats =
        browseCatRes.status === "fulfilled" && browseCatRes.value.length > 0
          ? browseCatRes.value
          : allCatRes.status === "fulfilled"
            ? allCatRes.value
            : [];
      setCategories(cats);
      if (cats.length > 0) {
        setActiveCategoryTab((prev) => prev ?? cats[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, []);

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
      return;
    }
    let active = true;
    searchCities({ state_id: Number(details.stateId), page_size: 200 })
      .then((res) => {
        if (active) setCities(res.results ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [details.stateId]);

  // Load live backend listings for active category tab
  useEffect(() => {
    let active = true;
    setLoadingServices(true);
    searchBrowseListings({
      ...(activeCategoryTab ? { category_id: activeCategoryTab } : {}),
      ...(details.stateId ? { state_id: Number(details.stateId) } : {}),
      ...(details.cityId ? { city_id: Number(details.cityId) } : {}),
      ...(serviceSearch.trim() ? { search: serviceSearch.trim() } : {}),
      page: 1,
      page_size: 20,
    })
      .then((res) => {
        if (active) setCatalogListings(res.results ?? []);
      })
      .catch(() => {
        if (active) setCatalogListings([]);
      })
      .finally(() => {
        if (active) setLoadingServices(false);
      });
    return () => {
      active = false;
    };
  }, [activeCategoryTab, details.stateId, details.cityId, serviceSearch]);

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
          venue: det.venue ?? "",
          venueAddress: det.venue_address ?? "",
          landmark: det.landmark ?? "",
          venuePincode: det.venue_pincode ?? "",
          guestCount: det.guest_count ? String(det.guest_count) : "",
          budget: det.budget ? String(det.budget) : "",
          notes: det.notes ?? "",
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [draftIdParam, user]);

  async function handlePincodeLookup() {
    const clean = details.venuePincode.trim();
    if (clean.length !== 6) return;
    try {
      const res = await lookupPincode(clean);
      if (res.found && res.results.length > 0) {
        const hit = res.results[0];
        updateDetails({
          stateId: hit.state_id,
          cityId: hit.city_id,
          cityName: hit.city,
        });
        showToast(`Pincode matched: ${hit.city}, ${hit.state}`, { tone: "info" });
      }
    } catch {
      // Let user select state/city manually if pincode lookup returns not found
    }
  }

  function validateStep(nextStep: number): boolean {
    setFormError("");
    if (nextStep > 0 && step === 0) {
      if (!details.eventTypeId) {
        setFormError("Please select an event type.");
        return false;
      }
      if (!details.eventDate) {
        setFormError("Please select your future event date.");
        return false;
      }
      if (!details.cityId) {
        setFormError("Please choose your event State and City (or lookup by pincode).");
        return false;
      }
    }
    if (nextStep >= 2 && items.length === 0) {
      setFormError("Add at least one service category or supplier listing before continuing.");
      return false;
    }
    return true;
  }

  function goStep(target: number) {
    if (target > step && !validateStep(target)) return;
    setFormError("");
    setStep(target);
  }

  async function persistRequestOnBackend(submitImmediately: boolean) {
    setFormError("");
    setFieldErrors({});

    if (!user) {
      setFormError("Please sign in or register first to save or submit your event request.");
      return;
    }
    if (!details.eventTypeId || !details.eventDate || !details.cityId) {
      setFormError("Event type, future event date, and city are required.");
      setStep(0);
      return;
    }
    if (items.length === 0) {
      setFormError("Please add at least one service before saving.");
      setStep(1);
      return;
    }
    if (submitImmediately && !termsAccepted) {
      setFormError("Please confirm event details before submitting.");
      return;
    }
    if (submitImmediately && details.venuePincode.trim().length !== 6) {
      setFormError("A valid 6-digit venue pincode is required to submit your request.");
      setStep(0);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        event_type_id: Number(details.eventTypeId),
        event_date: details.eventDate,
        city_id: Number(details.cityId),
        ...(details.venue.trim() ? { venue: details.venue.trim() } : {}),
        ...(details.venueAddress.trim()
          ? { venue_address: details.venueAddress.trim() }
          : {}),
        ...(details.landmark.trim() ? { landmark: details.landmark.trim() } : {}),
        ...(details.venuePincode.trim()
          ? { venue_pincode: details.venuePincode.trim() }
          : {}),
        ...(details.guestCount.trim()
          ? { guest_count: Number(details.guestCount) }
          : {}),
        ...(details.budget.trim() ? { budget: details.budget.trim() } : {}),
        ...(details.notes.trim() ? { notes: details.notes.trim() } : {}),
      };

      let working: CustomerRequestDetail;
      if (editingDraftId) {
        working = await updateCustomerRequest({ id: editingDraftId, ...payload });
        for (const existingItem of working.items) {
          await removeCustomerRequestItem(existingItem.id);
        }
      } else {
        working = await createCustomerRequest(payload);
        setEditingDraftId(working.id);
      }

      for (const pkg of items) {
        working = await addCustomerRequestItem({
          request_id: working.id,
          category_id: pkg.categoryId,
          ...(pkg.listingId ? { preferred_listing_id: pkg.listingId } : {}),
          quantity: pkg.quantity,
          ...(pkg.notes ? { notes: pkg.notes } : {}),
        });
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
  const budgetTarget = Number(details.budget) || 0;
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

  return (
    <div className="container ek-page">
      <style>{`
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

        @media (max-width: 60rem) {
          .ek-wizard-grid { grid-template-columns: 1fr; }
          .ek-wizard-sidebar { display: none; }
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

              <div className="field">
                <label>Event Type *</label>
                {eventTypes.length === 0 ? (
                  <p className="text-muted ek-small" style={{ margin: 0 }}>
                    Loading event types from catalog…
                  </p>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))", gap: "0.65rem" }}>
                    {eventTypes.map((ev) => {
                      const selected = details.eventTypeId === ev.id;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() =>
                            updateDetails({
                              eventTypeId: ev.id,
                              eventTypeName: ev.name,
                            })
                          }
                          style={{
                            padding: "0.75rem",
                            borderRadius: "12px",
                            border: selected
                              ? "2.5px solid var(--primary)"
                              : "1px solid var(--border)",
                            background: selected ? "var(--soft)" : "var(--surface)",
                            textAlign: "left",
                            cursor: "pointer",
                            fontWeight: 700,
                            fontSize: "0.9rem",
                            color: "var(--text)",
                          }}
                        >
                          🎉 {ev.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="ek-grid-2">
                <label className="field">
                  <span>Event Date (must be future) *</span>
                  <input
                    type="date"
                    value={details.eventDate}
                    onChange={(e) => updateDetails({ eventDate: e.target.value })}
                  />
                </label>

                <label className="field">
                  <span>Expected Guests</span>
                  <div style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        updateDetails({
                          guestCount: String(Math.max(10, (Number(details.guestCount) || 100) - 25)),
                        })
                      }
                    >
                      −25
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={details.guestCount}
                      onChange={(e) => updateDetails({ guestCount: e.target.value })}
                      style={{ textAlign: "center" }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        updateDetails({
                          guestCount: String((Number(details.guestCount) || 100) + 25),
                        })
                      }
                    >
                      +25
                    </button>
                  </div>
                </label>
              </div>

              <div className="ek-grid-2">
                <label className="field">
                  <span>Venue Pincode (6 digits — auto-fills State/City) *</span>
                  <input
                    maxLength={6}
                    value={details.venuePincode}
                    onChange={(e) => updateDetails({ venuePincode: e.target.value.replace(/\D/g, "") })}
                    onBlur={() => void handlePincodeLookup()}
                    placeholder="411045"
                  />
                </label>

                <label className="field">
                  <span>Venue Place Name</span>
                  <input
                    value={details.venue}
                    onChange={(e) => updateDetails({ venue: e.target.value })}
                    placeholder="Royal Banquet Hall"
                  />
                </label>
              </div>

              <div className="ek-grid-2">
                <label className="field">
                  <span>State *</span>
                  <select
                    value={details.stateId}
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
                </label>

                <label className="field">
                  <span>City *</span>
                  <select
                    value={details.cityId}
                    onChange={(e) => {
                      const cid = e.target.value ? Number(e.target.value) : "";
                      const c = cities.find((x) => x.id === cid);
                      updateDetails({
                        cityId: cid,
                        cityName: c?.name ?? "",
                      });
                    }}
                  >
                    <option value="">Select city</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="ek-grid-2">
                <label className="field">
                  <span>Street / Venue Address</span>
                  <input
                    value={details.venueAddress}
                    onChange={(e) => updateDetails({ venueAddress: e.target.value })}
                    placeholder="Street, area, hall address"
                  />
                </label>

                <label className="field">
                  <span>Landmark</span>
                  <input
                    value={details.landmark}
                    onChange={(e) => updateDetails({ landmark: e.target.value })}
                    placeholder="Near Baner High Street"
                  />
                </label>
              </div>

              <label className="field">
                <span>Special Notes</span>
                <textarea
                  rows={2}
                  value={details.notes}
                  onChange={(e) => updateDetails({ notes: e.target.value })}
                  placeholder="Theme preferences, dietary notes, or setup timings..."
                />
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-primary" onClick={() => goStep(1)}>
                  Save &amp; Continue →
                </button>
              </div>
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

              <input
                type="search"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search live listings inside selected category..."
              />

              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`btn btn-sm ${
                      activeCategoryTab === cat.id ? "btn-primary" : "btn-secondary"
                    }`}
                    onClick={() => setActiveCategoryTab(cat.id)}
                  >
                    {cat.name}
                    {typeof cat.listing_count === "number" ? ` (${cat.listing_count})` : ""}
                  </button>
                ))}
              </div>

              {loadingServices ? (
                <p className="text-muted">Loading live supplier listings…</p>
              ) : catalogListings.length === 0 ? (
                <div className="card" style={{ textAlign: "center", padding: "2rem", background: "var(--soft)", display: "grid", gap: "0.65rem", justifyItems: "center" }}>
                  <p className="text-muted" style={{ margin: 0 }}>
                    No specific listings found in this category/city yet — you can still request quotes for this category above!
                  </p>
                </div>
              ) : (
                <div className="ek-grid-2">
                  {catalogListings.map((srv) => {
                    const added = items.some((x) => x.listingId === srv.id);
                    return (
                      <article
                        key={srv.id}
                        className="card"
                        style={{
                          padding: "0.85rem",
                          display: "grid",
                          gap: "0.55rem",
                          borderColor: added ? "var(--success)" : "var(--border)",
                          background: added ? "var(--success-bg)" : "var(--surface)",
                        }}
                      >
                        {srv.cover?.file_url && (
                          <img
                            src={srv.cover.file_url}
                            alt={srv.title}
                            style={{ width: "100%", height: "7.5rem", objectFit: "cover", borderRadius: "10px" }}
                          />
                        )}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong>{srv.business_name}</strong>
                          {srv.rating_average != null && (
                            <span className="badge badge-gold">★ {Number(srv.rating_average).toFixed(1)}</span>
                          )}
                        </div>
                        <span className="ek-small text-muted">{srv.title}</span>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ color: "var(--primary)" }}>
                            {formatINR(srv.price)}{" "}
                            <span className="ek-caption text-muted">{formatPriceUnit(srv.price_unit)}</span>
                          </strong>
                          <button
                            type="button"
                            className={`btn btn-sm ${added ? "btn-secondary" : "btn-primary"}`}
                            onClick={() => {
                              if (added) {
                                const found = items.find((i) => i.listingId === srv.id);
                                if (found) removeItem(found.id);
                              } else {
                                addItem({
                                  listingId: srv.id,
                                  categoryId: srv.category.id,
                                  categoryName: srv.category.name,
                                  title: srv.title,
                                  supplierName: srv.business_name,
                                  city: srv.supplier_city || "India",
                                  price: Number(srv.price) || 0,
                                  priceUnit: srv.price_unit,
                                  imageUrl: srv.cover?.file_url,
                                });
                              }
                            }}
                          >
                            {added ? "Added ✓" : "+ Add"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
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
                  type="number"
                  min="0"
                  step="5000"
                  value={details.budget}
                  onChange={(e) => updateDetails({ budget: e.target.value })}
                  placeholder="200000"
                />
                <input
                  type="range"
                  min="25000"
                  max="1500000"
                  step="5000"
                  value={Math.min(1500000, Math.max(25000, budgetTarget || 150000))}
                  onChange={(e) => updateDetails({ budget: e.target.value })}
                  style={{ accentColor: "var(--primary)" }}
                />
              </label>

              <div className={`alert ${budgetStatus.tone}`}>
                <strong>Estimated Preferred Listings Total: {formatINR(estimatedTotal)}</strong>
                <div className="ek-small">{budgetStatus.msg}</div>
              </div>

              {donutSlices.length > 0 && (
                <DonutBreakdownChart
                  slices={donutSlices}
                  centerValue={formatINR(estimatedTotal)}
                  centerLabel="Estimated Split"
                />
              )}

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <button type="button" className="btn btn-secondary" onClick={() => goStep(1)}>
                  ← Back
                </button>
                <button type="button" className="btn btn-primary" onClick={() => goStep(3)}>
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
                  {details.guestCount || "N/A"} guests · {details.cityName}{" "}
                  {details.venuePincode ? `(${details.venuePincode})` : ""}
                </div>
                {details.venue && (
                  <div className="ek-caption text-muted">
                    Venue: {details.venue} {details.venueAddress ? `· ${details.venueAddress}` : ""}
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, color: "var(--primary-dark)" }}>Package Summary</h3>
            <span className="badge badge-gold">{items.length} items</span>
          </div>
          <div className="ek-small text-muted">
            {details.eventTypeName || "Event"} · {details.eventDate || "Select date"}
          </div>

          {items.length === 0 ? (
            <p className="text-muted ek-small">No services added yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "0.55rem", maxHeight: "19rem", overflowY: "auto" }}>
              {items.map((item) => (
                <div key={item.id} style={{ padding: "0.6rem", borderRadius: "10px", border: "1px solid var(--border)", display: "grid", gap: "0.3rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong className="ek-small">{item.title}</strong>
                    <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: "1.4rem", padding: "0 0.3rem" }} onClick={() => removeItem(item.id)}>
                      ✕
                    </button>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", gap: "0.3rem", alignItems: "center" }}>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: "1.6rem", padding: "0 0.45rem" }} onClick={() => updateItemQuantity(item.id, -1)}>
                        −
                      </button>
                      <span className="ek-small">{item.quantity}</span>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: "1.6rem", padding: "0 0.45rem" }} onClick={() => updateItemQuantity(item.id, 1)}>
                        +
                      </button>
                    </div>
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
                <div className="ek-caption text-muted">Target Budget: {formatINR(budgetTarget)}</div>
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
