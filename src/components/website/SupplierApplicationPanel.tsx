import LocationFields from "./LocationFields";
import KycDocuments from "./KycDocuments";
import ProfileSummary from "./ProfileSummary";
import { Stepper } from "../ui/PlatformUI";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { ApiError, extractFieldErrors } from "../../api/client";
import {
  applySupplierProfile,
  fetchBrowseCategories,
  getSupplierKycDocuments,
  getSupplierProfile,
  updateSupplierProfile,
  uploadSupplierKycDocument,
  type CategoryItem,
  type KycDocument,
  type KycDocumentType,
  type StateItem,
  type SupplierProfile,
} from "../../api/platform";
import { StatusBadge } from "../ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";


type ApplicationProps = {
  existing: boolean;
  canSubmit: boolean;
  personalProfileUrl?: string;
  states: StateItem[];
  initial: {
    fullName: string;
    stateId: number | "";
    cityId: number | "";
    address: string;
    pincode: string;
  };
};

export default function SupplierApplicationPanel({ existing, canSubmit, states, initial, personalProfileUrl = "#personal-profile" }: ApplicationProps) {
  const { user, refreshUser, updateUserAndTokens, isApprovedSupplier, setPortalView } =
    useAuth();
  const { showToast } = usePackage();

  const [loading, setLoading] = useState(existing);

  const [profile, setProfile] = useState<SupplierProfile | null>(null);
  const [kycDocs, setKycDocs] = useState<KycDocument[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState(false);

  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState(initial.fullName);
  const [stateId, setStateId] = useState(initial.stateId);
  const [cityId, setCityId] = useState(initial.cityId);
  const [pincode, setPincode] = useState(initial.pincode);
  const [address, setAddress] = useState(initial.address);
  const [about, setAbout] = useState("");
  const [googleMapUrl, setGoogleMapUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [appStep, setAppStep] = useState(0);
  const [appIsPackage, setAppIsPackage] = useState(false);
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [visitingCardDetails, setVisitingCardDetails] = useState("");
  const [shopActLicenseNumber, setShopActLicenseNumber] = useState("");
  const [selectedKycType, setSelectedKycType] = useState<KycDocumentType>("AADHAAR_CARD");
  const [pendingKycFiles, setPendingKycFiles] = useState<Partial<Record<KycDocumentType, File>>>({});
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [otherCategoryRows, setOtherCategoryRows] = useState<Record<number, boolean>>({});
  const draftKey = `ek_supplier_app_draft_${user?.id || "anon"}`;

  useEffect(() => {
    fetchBrowseCategories()
      .then((list) => setCategories(Array.isArray(list) ? list : []))
      .catch(() => setCategories([]));
  }, []);
  const [businessDetails, setBusinessDetails] = useState<Array<{ category: string; details: string; price?: string; price_unit?: string; mediaFiles?: File[] }>>([
    { category: "", details: "", price: "", price_unit: "PER_EVENT", mediaFiles: [] },
  ]);

  useEffect(() => {
    if (existing) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const d = JSON.parse(raw) as Record<string, unknown>;
      if (typeof d.businessName === "string") setBusinessName(d.businessName);
      if (typeof d.ownerName === "string") setOwnerName(d.ownerName);
      if (d.stateId !== undefined) setStateId(d.stateId as number | "");
      if (d.cityId !== undefined) setCityId(d.cityId as number | "");
      if (typeof d.pincode === "string") setPincode(d.pincode);
      if (typeof d.address === "string") setAddress(d.address);
      if (typeof d.about === "string") setAbout(d.about);
      if (typeof d.googleMapUrl === "string") setGoogleMapUrl(d.googleMapUrl);
      if (typeof d.instagramUrl === "string") setInstagramUrl(d.instagramUrl);
      if (typeof d.facebookUrl === "string") setFacebookUrl(d.facebookUrl);
      if (typeof d.youtubeUrl === "string") setYoutubeUrl(d.youtubeUrl);
      if (typeof d.websiteUrl === "string") setWebsiteUrl(d.websiteUrl);
      if (typeof d.aadhaarNumber === "string") setAadhaarNumber(d.aadhaarNumber);
      if (typeof d.visitingCardDetails === "string") setVisitingCardDetails(d.visitingCardDetails);
      if (typeof d.shopActLicenseNumber === "string") setShopActLicenseNumber(d.shopActLicenseNumber);
      if (typeof d.appIsPackage === "boolean") setAppIsPackage(d.appIsPackage);
      if (Array.isArray(d.businessDetails) && d.businessDetails.length > 0) {
        setBusinessDetails(d.businessDetails as Array<{ category: string; details: string }>);
      }
      if (typeof d.appStep === "number") setAppStep(d.appStep);
    } catch {
      // ignore invalid draft JSON
    }
  }, [draftKey, existing]);

  useEffect(() => {
    if (existing || profile) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          businessName,
          ownerName,
          stateId,
          cityId,
          pincode,
          address,
          about,
          googleMapUrl,
          instagramUrl,
          facebookUrl,
          youtubeUrl,
          websiteUrl,
          aadhaarNumber,
          visitingCardDetails,
          shopActLicenseNumber,
          appIsPackage,
          businessDetails,
          appStep,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    draftKey,
    existing,
    profile,
    businessName,
    ownerName,
    stateId,
    cityId,
    pincode,
    address,
    about,
    googleMapUrl,
    instagramUrl,
    facebookUrl,
    youtubeUrl,
    websiteUrl,
    aadhaarNumber,
    visitingCardDetails,
    shopActLicenseNumber,
    appIsPackage,
    businessDetails,
    appStep,
  ]);
  const [attempt, setAttempt] = useState(0);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function fillFrom(p: SupplierProfile) {
    setBusinessName(p.business_name ?? "");
    setOwnerName(p.owner_name ?? "");
    setStateId(p.state_id ?? "");
    setCityId(p.city_id ?? "");
    setPincode(p.pincode ?? "");
    setAddress(p.address ?? "");
    setAbout(p.about ?? "");
    setAadhaarNumber(p.aadhaar_number ?? "");
    setVisitingCardDetails(p.visiting_card_details ?? "");
    setShopActLicenseNumber(p.shop_act_license_number ?? "");
    const pAny = p as unknown as Record<string, string | undefined>;
    setGoogleMapUrl(pAny.google_map_url ?? "");
    setInstagramUrl(pAny.instagram_url ?? "");
    setFacebookUrl(pAny.facebook_url ?? "");
    setYoutubeUrl(pAny.youtube_url ?? "");
    setWebsiteUrl(pAny.website_url ?? "");
    setBusinessDetails(
      p.business_details?.length ? p.business_details : [{ category: "", details: "" }],
    );
  }

  useEffect(() => {
    // A first-time applicant has no supplier record to fetch.
    if (!existing) return;
    let active = true;
    getSupplierProfile().then(async business => {
      if (!active) return;
      if (!business?.id) throw new Error("Missing supplier profile");
      setLoadFailed(false);
      setProfile(business);
      fillFrom(business);
      setLoading(false);
      const docs = await getSupplierKycDocuments().catch(() => []);
      if (active) setKycDocs(Array.isArray(docs) ? docs : []);
    }).catch((err) => {
      if (!active) return;
      setLoading(false);
      // A supplier account with no business record yet (registered as supplier,
      // never applied) makes the API answer 400/404. That is a first-time
      // applicant, not a load failure, so show the application form.
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
        setLoadFailed(false);
        setProfile(null);
        return;
      }
      setLoadFailed(true);
    });
    return () => { active = false; };
  }, [existing, attempt, user?.id]);


  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit || busy) return;
    setError("");
    setFieldErrors({});

    if (!businessName.trim() || !stateId || !cityId || !/^\d{6}$/.test(pincode.trim())) {
      setError("Business name, city and a 6-digit pincode are required.");
      return;
    }

    setBusy(true);
    const validBusinessDetails = businessDetails
      .map((item) => ({ category: item.category.trim(), details: item.details.trim() }))
      .filter((item) => item.category || item.details);
    const isPackage = validBusinessDetails.length > 1;
    try {
      if (profile) {
        const updated = await updateSupplierProfile({
          business_name: businessName.trim(),
          city_id: Number(cityId),
          pincode: pincode.trim(),
          owner_name: ownerName.trim(),
          address: address.trim(),
          about: about.trim(),
          aadhaar_number: aadhaarNumber.trim(),
          visiting_card_details: visitingCardDetails.trim(),
          shop_act_license_number: shopActLicenseNumber.trim(),
          ...(googleMapUrl.trim() ? { google_map_url: googleMapUrl.trim() } : {}),
          ...(instagramUrl.trim() ? { instagram_url: instagramUrl.trim() } : {}),
          ...(facebookUrl.trim() ? { facebook_url: facebookUrl.trim() } : {}),
          ...(youtubeUrl.trim() ? { youtube_url: youtubeUrl.trim() } : {}),
          ...(websiteUrl.trim() ? { website_url: websiteUrl.trim() } : {}),
          business_details: validBusinessDetails,
          is_package: isPackage,
        } as Parameters<typeof updateSupplierProfile>[0]);
        setProfile(updated);
        const queued = Object.entries(pendingKycFiles) as Array<[KycDocumentType, File | undefined]>;
        for (const [docType, file] of queued) {
          if (file) {
            await uploadSupplierKycDocument(docType, file).catch(() => undefined);
          }
        }
        setPendingKycFiles({});
        setEditing(false);
        showToast("Application updated. Check the review status below.", { tone: "success" });
      } else {
        const res = await applySupplierProfile({
          business_name: businessName.trim(),
          city_id: Number(cityId),
          pincode: pincode.trim(),
          ...(ownerName.trim() ? { owner_name: ownerName.trim() } : {}),
          ...(address.trim() ? { address: address.trim() } : {}),
          ...(about.trim() ? { about: about.trim() } : {}),
          ...(aadhaarNumber.trim() ? { aadhaar_number: aadhaarNumber.trim() } : {}),
          ...(visitingCardDetails.trim() ? { visiting_card_details: visitingCardDetails.trim() } : {}),
          ...(shopActLicenseNumber.trim() ? { shop_act_license_number: shopActLicenseNumber.trim() } : {}),
          ...(googleMapUrl.trim() ? { google_map_url: googleMapUrl.trim() } : {}),
          ...(instagramUrl.trim() ? { instagram_url: instagramUrl.trim() } : {}),
          ...(facebookUrl.trim() ? { facebook_url: facebookUrl.trim() } : {}),
          ...(youtubeUrl.trim() ? { youtube_url: youtubeUrl.trim() } : {}),
          ...(websiteUrl.trim() ? { website_url: websiteUrl.trim() } : {}),
          ...(validBusinessDetails.length ? { business_details: validBusinessDetails, is_package: isPackage } : {}),
        } as Parameters<typeof applySupplierProfile>[0]);
        updateUserAndTokens(res.user, res.tokens);
        setProfile(res);
        const queued = Object.entries(pendingKycFiles) as Array<[KycDocumentType, File | undefined]>;
        for (const [docType, file] of queued) {
          if (file) {
            await uploadSupplierKycDocument(docType, file).catch(() => undefined);
          }
        }
        setPendingKycFiles({});
        localStorage.removeItem(draftKey);
        showToast("Application sent to admin for approval.", {
          tone: "success",
        });
      }
      await refreshUser();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(
        err instanceof Error ? err.message : "Could not submit application.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckStatus() {
    setBusy(true);
    try {
      await refreshUser();
      const p = await getSupplierProfile();
      setProfile(p);
      if (p.approval_status === "APPROVED") {
        showToast("Admin approval confirmed. Checking workspace access.", {
          tone: "success",
        });
      } else if (p.approval_status === "PENDING") {
        showToast("Still waiting for admin approval.", { tone: "info" });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not check status.", { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="card">
        <p className="text-muted" style={{ margin: 0 }}>
          Loading supplier application…
        </p>
      </section>
    );
  }

  if (loadFailed && !profile) {
    return <section className="card" role="alert">
      <p>Could not load your supplier application.</p>
      <button type="button" className="btn btn-secondary" onClick={() => {
        setLoading(true);
        setAttempt(value => value + 1);
      }}>Try again</button>
    </section>;
  }

  const status = profile?.approval_status;
  const showForm = (!profile && !loadFailed) || (editing && status !== "BLOCKED");

  return (
    <section
      className="card"
      style={{ display: "grid", gap: "1.1rem", borderTop: "4px solid var(--accent)" }}
    >
      <div>
        <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
          {profile ? "Supplier Application" : "Become a Supplier"}
        </h2>
        <p className="text-muted" style={{ margin: "0.3rem 0 0" }}>
          {profile
            ? "Track your application here."
            : "Enter your business details and submit them for admin review. Once approved, you can open your supplier dashboard and choose a plan to publish listings."}
        </p>
      </div>

      {profile && (
        <div
          className={`alert ${
            status === "APPROVED"
              ? "alert-success"
              : status === "PENDING"
                ? "alert-warn"
                : "alert-error"
          }`}
          style={{ display: "grid", gap: "0.5rem" }}
        >
          <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
            <strong>{profile.business_name}</strong>
            <StatusBadge status={profile.approval_status} />
          </div>
          {status === "PENDING" && (
            <span>
              Your application has been sent to admin. You will get access to the
              Supplier panel once it is approved.
            </span>
          )}
          {status === "REJECTED" && (
            <span>
              Rejected: {profile.status_reason || "Please fix your details and submit again."}
            </span>
          )}
          {status === "BLOCKED" && (
            <span>
              Blocked: {profile.status_reason || "Please contact Event Karya support."}
            </span>
          )}
          {status === "APPROVED" && (
            <span>Your supplier account is approved.</span>
          )}

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {isApprovedSupplier ? (
              <Link className="btn btn-primary btn-sm" to="/supplier/dashboard" onClick={() => setPortalView("supplier")}>
                Open Supplier Panel →
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() => void handleCheckStatus()}
              >
                Check approval status
              </button>
            )}
            {(status === "PENDING" || status === "REJECTED") && !editing && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditing(true)}
              >
                Edit application
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="alert alert-error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      {showForm && (
        <div style={{ display: "grid", gap: "1rem" }}>
          <Stepper
            steps={["1. Business & KYC Documents", "2. Business Type & Submit"]}
            currentStep={appStep}
            onSelectStep={setAppStep}
          />
        <form id="supplier-application-form" onSubmit={handleSubmit} style={{ display: "grid", gap: "1rem" }}>
          {!canSubmit && (
            <div className="alert alert-info" role="status">
              You can fill in your business details now. Before submitting,{" "}
              <a href={personalProfileUrl}>complete and save your personal profile</a>.
              Your business details will stay here.
            </div>
          )}

          {appStep === 0 && (
            <>
              <div className="card" style={{ padding: "1.1rem", borderRadius: "14px", display: "grid", gap: "0.9rem" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--primary-dark)" }}>Step 1: Business &amp; Location Details</h3>
                  <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
                    Tell customers who you are and where your business operates.
                  </p>
                </div>
                <div className="ek-grid-2">
                  <label className="field">
                    <span>Business Name *</span>
                    <input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Shree Event Decorators"
                      required
                    />
                    {fieldErrors.business_name && (
                      <span className="field-error">{fieldErrors.business_name}</span>
                    )}
                  </label>
                  <label className="field">
                    <span>Owner Name</span>
                    <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Your full name" />
                  </label>
                </div>

                <LocationFields required states={states} stateId={stateId} cityId={cityId} cityName={profile?.city}
                  pincode={pincode} onChange={value => {
                    setPincode(value.pincode);
                    setStateId(value.stateId);
                    setCityId(value.cityId);
                  }} />
                {fieldErrors.city_id && <span className="field-error">{fieldErrors.city_id}</span>}
                {fieldErrors.pincode && <span className="field-error">{fieldErrors.pincode}</span>}

                <div className="ek-grid-2">
                  <label className="field">
                    <span>Business Address</span>
                    <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, area, landmark" />
                  </label>
                  <label className="field">
                    <span>Google Map Location Link</span>
                    <input
                      type="url"
                      value={googleMapUrl}
                      onChange={(e) => setGoogleMapUrl(e.target.value)}
                      placeholder="https://maps.google.com/?q=..."
                    />
                  </label>
                </div>

                <label className="field">
                  <span>About your business</span>
                  <textarea
                    rows={3}
                    value={about}
                    onChange={(e) => setAbout(e.target.value)}
                    placeholder="Services you offer, years of experience, event types…"
                  />
                </label>
              </div>

              <div className="card" style={{ padding: "1.1rem", borderRadius: "14px", display: "grid", gap: "0.85rem" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--primary-dark)" }}>KYC &amp; Document Verification</h3>
                  <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
                    Select a document type, enter its details, and upload the matching document photo or PDF.
                  </p>
                </div>

                <div className="ek-grid-2">
                  <label className="field">
                    <span>Select Document Type</span>
                    <select
                      value={selectedKycType}
                      onChange={(e) => setSelectedKycType(e.target.value as KycDocumentType)}
                    >
                      <option value="AADHAAR_CARD">Aadhaar Card</option>
                      <option value="SHOP_ACT_LICENSE">Shop Act License</option>
                      <option value="VISITING_CARD">Visiting Card</option>
                    </select>
                  </label>

                  {selectedKycType === "AADHAAR_CARD" && (
                    <label className="field">
                      <span>Aadhaar Card Number</span>
                      <input
                        value={aadhaarNumber}
                        onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                        placeholder="Enter 12-digit Aadhaar number"
                        inputMode="numeric"
                        maxLength={12}
                        pattern="[2-9][0-9]{11}"
                      />
                      {aadhaarNumber.length > 0 && !/^[2-9]\d{11}$/.test(aadhaarNumber) && (
                        <small style={{ color: "var(--error, #b91c1c)", fontWeight: 500 }}>
                          {aadhaarNumber.length < 12
                            ? `Enter ${12 - aadhaarNumber.length} more digit${12 - aadhaarNumber.length === 1 ? "" : "s"} (12 digits required).`
                            : "Aadhaar number must start with digits 2–9."}
                        </small>
                      )}
                      {aadhaarNumber.length === 12 && /^[2-9]\d{11}$/.test(aadhaarNumber) && (
                        <small style={{ color: "var(--success, #168064)", fontWeight: 600 }}>
                          ✓ Valid 12-digit Aadhaar number
                        </small>
                      )}
                    </label>
                  )}

                  {selectedKycType === "SHOP_ACT_LICENSE" && (
                    <label className="field">
                      <span>Shop Act License Number</span>
                      <input
                        value={shopActLicenseNumber}
                        onChange={(e) => setShopActLicenseNumber(e.target.value)}
                        placeholder="Enter Shop Act License number"
                        maxLength={60}
                      />
                    </label>
                  )}

                  {selectedKycType === "VISITING_CARD" && (
                    <label className="field">
                      <span>Visiting Card Details</span>
                      <input
                        value={visitingCardDetails}
                        onChange={(e) => setVisitingCardDetails(e.target.value)}
                        placeholder="Business phone, tagline, or website on visiting card"
                        maxLength={200}
                      />
                    </label>
                  )}
                </div>

                <div style={{ display: "grid", gap: "0.35rem", padding: "0.75rem", borderRadius: "10px", background: "var(--page)", border: "1px dashed var(--border)" }}>
                  <label className="field" style={{ margin: 0 }}>
                    <span>
                      Upload{" "}
                      {selectedKycType === "AADHAAR_CARD"
                        ? "Aadhaar Card"
                        : selectedKycType === "SHOP_ACT_LICENSE"
                          ? "Shop Act License"
                          : "Visiting Card"}{" "}
                      (JPG, PNG, WebP, or PDF)
                    </span>
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setPendingKycFiles((prev) => ({ ...prev, [selectedKycType]: file }));
                      }}
                    />
                  </label>
                  {pendingKycFiles[selectedKycType] && (
                    <span className="ek-small" style={{ color: "var(--success, #166534)", fontWeight: 600 }}>
                      ✓ Selected: {pendingKycFiles[selectedKycType]!.name} (will upload on submit)
                    </span>
                  )}
                  {!pendingKycFiles[selectedKycType] && kycDocs.some((d) => d.document_type === selectedKycType) && (
                    <span className="ek-small" style={{ color: "var(--success, #166534)", fontWeight: 600 }}>
                      ✓ Already uploaded
                    </span>
                  )}
                </div>

                {(aadhaarNumber.trim() || shopActLicenseNumber.trim() || visitingCardDetails.trim() || Object.keys(pendingKycFiles).length > 0) && (
                  <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                    {(aadhaarNumber.trim() || pendingKycFiles.AADHAAR_CARD) && (
                      <span className="badge">Aadhaar Card {pendingKycFiles.AADHAAR_CARD ? "📎" : "✓"}</span>
                    )}
                    {(shopActLicenseNumber.trim() || pendingKycFiles.SHOP_ACT_LICENSE) && (
                      <span className="badge">Shop Act License {pendingKycFiles.SHOP_ACT_LICENSE ? "📎" : "✓"}</span>
                    )}
                    {(visitingCardDetails.trim() || pendingKycFiles.VISITING_CARD) && (
                      <span className="badge">Visiting Card {pendingKycFiles.VISITING_CARD ? "📎" : "✓"}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="card" style={{ padding: "1.1rem", borderRadius: "14px", display: "grid", gap: "0.85rem" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--primary-dark)" }}>Social Media &amp; Website Links (Optional)</h3>
                  <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
                    Help customers explore your portfolio and social pages.
                  </p>
                </div>
                <div className="ek-grid-2">
                  <label className="field">
                    <span>Instagram Link</span>
                    <input
                      type="url"
                      value={instagramUrl}
                      onChange={(e) => setInstagramUrl(e.target.value)}
                      placeholder="https://instagram.com/yourbusiness"
                    />
                  </label>
                  <label className="field">
                    <span>Facebook Link</span>
                    <input
                      type="url"
                      value={facebookUrl}
                      onChange={(e) => setFacebookUrl(e.target.value)}
                      placeholder="https://facebook.com/yourbusiness"
                    />
                  </label>
                </div>
                <div className="ek-grid-2">
                  <label className="field">
                    <span>YouTube / Other Link</span>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://youtube.com/@yourbusiness"
                    />
                  </label>
                  <label className="field">
                    <span>Website Link</span>
                    <input
                      type="url"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://yourbusiness.com"
                    />
                  </label>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                {profile ? (
                  <button type="button" className="btn btn-ghost" onClick={() => { fillFrom(profile); setEditing(false); }}>
                    Cancel
                  </button>
                ) : <span />}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (!businessName.trim()) {
                      setError("Please enter your Business Name before continuing.");
                      return;
                    }
                    setError("");
                    setAppStep(1);
                  }}
                >
                  Next: Business Type &amp; Services →
                </button>
              </div>
            </>
          )}

          {appStep === 1 && (
            <>
              <div className="card" style={{ padding: "1.1rem", borderRadius: "14px", display: "grid", gap: "0.9rem" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--primary-dark)" }}>Step 2: Business Type &amp; Categories</h3>
                  <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
                    Choose whether you offer a single service or a multi-service package, then list your categories.
                  </p>
                </div>

                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>Business Type *</span>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))", gap: "0.65rem" }}>
                    <button
                      type="button"
                      onClick={() => setAppIsPackage(false)}
                      style={{
                        textAlign: "left",
                        padding: "0.75rem 1rem",
                        borderRadius: "12px",
                        border: !appIsPackage ? "2px solid var(--primary)" : "1px solid var(--border)",
                        background: !appIsPackage ? "var(--soft)" : "var(--surface)",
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
                      onClick={() => setAppIsPackage(true)}
                      style={{
                        textAlign: "left",
                        padding: "0.75rem 1rem",
                        borderRadius: "12px",
                        border: appIsPackage ? "2px solid var(--primary)" : "1px solid var(--border)",
                        background: appIsPackage ? "var(--soft)" : "var(--surface)",
                        color: "var(--text)",
                        cursor: "pointer",
                        display: "grid",
                        gap: "0.15rem",
                      }}
                    >
                      <strong>Package (Multiple Businesses)</strong>
                      <small className="text-muted">Bundle multiple businesses together</small>
                    </button>
                  </div>
                </div>

                <fieldset style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.9rem", display: "grid", gap: "0.75rem" }}>
                  <legend style={{ padding: "0 0.4rem", fontWeight: 700, fontSize: "0.9rem" }}>
                    Business Categories &amp; Details{" "}
                    {(appIsPackage || businessDetails.filter((b) => b.category.trim()).length > 1) && (
                      <span className="badge badge-gold" style={{ marginLeft: "0.4rem" }}>Package</span>
                    )}
                  </legend>
                  {(appIsPackage ? businessDetails : businessDetails.slice(0, 1)).map((row, idx) => {
                    const knownCat = categories.some((c) => c.name.toLowerCase() === row.category.trim().toLowerCase());
                    const isOther = Boolean(otherCategoryRows[idx]) || (Boolean(row.category.trim()) && categories.length > 0 && !knownCat);
                    return (
                    <div key={idx} style={{ display: "grid", gap: "0.5rem", paddingBottom: "0.65rem", borderBottom: "1px solid var(--border)" }}>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <select
                          style={{ flex: 1 }}
                          value={isOther ? "__OTHER__" : row.category}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "__OTHER__") {
                              setOtherCategoryRows((prev) => ({ ...prev, [idx]: true }));
                              setBusinessDetails((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, category: knownCat ? "" : item.category } : item)),
                              );
                            } else {
                              setOtherCategoryRows((prev) => ({ ...prev, [idx]: false }));
                              setBusinessDetails((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, category: val } : item)),
                              );
                            }
                          }}
                        >
                          <option value="">Select category…</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                          <option value="__OTHER__">Other (type manually)</option>
                        </select>
                        {appIsPackage && businessDetails.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setBusinessDetails((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      {isOther && (
                        <input
                          placeholder="Type your category (e.g. Mehendi, Anchor, Tent House)"
                          value={row.category}
                          onChange={(e) =>
                            setBusinessDetails((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, category: e.target.value } : item)),
                            )
                          }
                        />
                      )}
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "0.5rem" }}>
                        <label className="field" style={{ margin: 0 }}>
                          <span>Price (₹)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="e.g. 25000"
                            value={row.price ?? ""}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, "");
                              setBusinessDetails((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, price: val } : item)),
                              );
                            }}
                          />
                        </label>
                        <label className="field" style={{ margin: 0 }}>
                          <span>Pricing Unit</span>
                          <select
                            value={row.price_unit || "PER_EVENT"}
                            onChange={(e) =>
                              setBusinessDetails((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, price_unit: e.target.value } : item)),
                              )
                            }
                          >
                            <option value="PER_EVENT">Per Event</option>
                            <option value="PER_PLATE">Per Plate (Catering)</option>
                            <option value="PER_DAY">Per Day</option>
                            <option value="PER_HOUR">Per Hour</option>
                            <option value="PER_PACKAGE">Per Package</option>
                          </select>
                        </label>
                      </div>
                      <label className="field" style={{ margin: 0 }}>
                        <span>Photos &amp; Videos for {row.category || `Business #${idx + 1}`}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/*,video/*"
                          onChange={(e) => {
                            const files = Array.from(e.target.files ?? []);
                            setBusinessDetails((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, mediaFiles: files } : item)),
                            );
                          }}
                        />
                        {row.mediaFiles && row.mediaFiles.length > 0 && (
                          <small style={{ color: "var(--success, #166534)", fontWeight: 600 }}>
                            ✓ {row.mediaFiles.length} file{row.mediaFiles.length === 1 ? "" : "s"} selected
                          </small>
                        )}
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Enter business details for this category…"
                        value={row.details}
                        onChange={(e) =>
                          setBusinessDetails((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, details: e.target.value } : item)),
                          )
                        }
                      />
                    </div>
                    );
                  })}
                  {appIsPackage && (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ width: "fit-content" }}
                        onClick={() => setBusinessDetails((prev) => [...prev, { category: "", details: "", price: "", price_unit: "PER_EVENT", mediaFiles: [] }])}
                      >
                        + Add another business category
                      </button>
                      <strong style={{ fontSize: "0.95rem", color: "var(--primary-dark)" }}>
                        Package Total: ₹
                        {businessDetails
                          .reduce((sum, b) => sum + (Number(b.price) || 0), 0)
                          .toLocaleString("en-IN")}
                      </strong>
                    </div>
                  )}
                </fieldset>
              </div>

              <div className="card" style={{ padding: "1.1rem", borderRadius: "14px", display: "grid", gap: "0.85rem" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--primary-dark)" }}>Social Media &amp; Website Links (Optional)</h3>
                  <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
                    Help customers explore your portfolio and social pages.
                  </p>
                </div>
                <div className="ek-grid-2">
                  <label className="field">
                    <span>Instagram Link</span>
                    <input
                      type="url"
                      value={instagramUrl}
                      onChange={(e) => setInstagramUrl(e.target.value)}
                      placeholder="https://instagram.com/yourbusiness"
                    />
                  </label>
                  <label className="field">
                    <span>Facebook Link</span>
                    <input
                      type="url"
                      value={facebookUrl}
                      onChange={(e) => setFacebookUrl(e.target.value)}
                      placeholder="https://facebook.com/yourbusiness"
                    />
                  </label>
                </div>
                <div className="ek-grid-2">
                  <label className="field">
                    <span>YouTube / Other Link</span>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://youtube.com/@yourbusiness"
                    />
                  </label>
                  <label className="field">
                    <span>Website Link</span>
                    <input
                      type="url"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://yourbusiness.com"
                    />
                  </label>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setAppStep(0)}>
                  ← Back: Business &amp; KYC
                </button>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  {profile && (
                    <button type="button" className="btn btn-ghost" onClick={() => { fillFrom(profile); setEditing(false); }}>
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary" disabled={busy || !canSubmit}>
                    {busy ? "Submitting…" : profile ? "Save & Resubmit to Admin" : "Submit for Admin Approval"}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
        </div>
      )}

      {profile && !showForm && (
        <div style={{ display: "grid", gap: "1rem" }}>
          <ProfileSummary
            name={profile.business_name}
            fields={[
              ["Owner", profile.owner_name],
              ["Email", profile.email || user?.email],
              ["Phone", profile.phone || user?.phone],
              ["State", profile.state],
              ["City", profile.city],
              ["Pincode", profile.pincode],
              ["Address", profile.address],
              ["About", profile.about],
              ["Aadhaar Card", profile.aadhaar_number || aadhaarNumber],
              ["Visiting Card", profile.visiting_card_details || visitingCardDetails],
              ["Shop Act License", profile.shop_act_license_number || shopActLicenseNumber],
              ["Instagram", (profile as unknown as Record<string, string | undefined>).instagram_url || instagramUrl],
              ["Facebook", (profile as unknown as Record<string, string | undefined>).facebook_url || facebookUrl],
              ["YouTube / Other", (profile as unknown as Record<string, string | undefined>).youtube_url || youtubeUrl],
              ["Website", (profile as unknown as Record<string, string | undefined>).website_url || websiteUrl],
            ]}
            onEdit={() => setEditing(true)}
          />
          {profile.business_details && profile.business_details.length > 0 && (
            <div className="card" style={{ padding: "1.1rem", borderRadius: "14px", display: "grid", gap: "0.65rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <strong style={{ fontSize: "0.98rem" }}>
                  {profile.is_package ? "Business Package" : profile.business_details[0].category}
                </strong>
                {profile.is_package && <span className="badge badge-gold">Package ({profile.business_details.length} businesses)</span>}
              </div>
              {profile.is_package ? (
                <div style={{ display: "grid", gap: "0.55rem" }}>
                  {profile.business_details.map((b, i) => (
                    <div key={i} style={{ padding: "0.6rem 0.75rem", borderRadius: "10px", background: "var(--page)", border: "1px solid var(--border)" }}>
                      <strong>{b.category}</strong>
                      {b.details && <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>{b.details}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ek-small text-muted" style={{ margin: 0 }}>
                  {profile.business_details[0].details}
                </p>
              )}
            </div>
          )}
        </div>
      )}

    </section>
  );
}
