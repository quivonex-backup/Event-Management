import KycDocuments from "./KycDocuments";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { ApiError, extractFieldErrors } from "../../api/client";
import {
  applySupplierProfile,
  getSupplierKycDocuments,
  getSupplierProfile,
  lookupPincode,
  searchCities,
  updateSupplierProfile,
  type CityItem,
  type KycDocument,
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
  const [attempt, setAttempt] = useState(0);
  const [cities, setCities] = useState<CityItem[]>([]);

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

  useEffect(() => {
    if (!stateId) return;
    let active = true;
    searchCities({ state_id: Number(stateId), page_size: 200 })
      .then(res => { if (active) setCities(res.results ?? []); })
      .catch(() => { if (active) setError("Could not load cities. Please select the state again."); });
    return () => { active = false; };
  }, [stateId]);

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
    try {
      if (profile) {
        const updated = await updateSupplierProfile({
          business_name: businessName.trim(),
          city_id: Number(cityId),
          pincode: pincode.trim(),
          owner_name: ownerName.trim(),
          address: address.trim(),
          about: about.trim(),
        });
        setProfile(updated);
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
        });
        updateUserAndTokens(res.user, res.tokens);
        setProfile(res);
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
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.9rem" }}>
          {!canSubmit && (
            <div className="alert alert-info" role="status">
              You can fill in your business details now. Before submitting,{" "}
              <a href={personalProfileUrl}>complete and save your personal profile</a>.
              Your business details will stay here.
            </div>
          )}
          <div className="ek-grid-2">
            <label className="field">
              <span>Business Name *</span>
              <input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                required
              />
              {fieldErrors.business_name && (
                <span className="field-error">{fieldErrors.business_name}</span>
              )}
            </label>
            <label className="field">
              <span>Owner Name</span>
              <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
            </label>
          </div>

          <div className="ek-grid-2">
            <label className="field">
              <span>State *</span>
              <select
                required
                value={stateId}
                onChange={(e) => {
                  setCities([]);
                  setStateId(e.target.value ? Number(e.target.value) : "");
                  setCityId("");
                }}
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
                required
                value={cityId}
                onChange={(e) =>
                  setCityId(e.target.value ? Number(e.target.value) : "")
                }
              >
                <option value="">Select city</option>
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {fieldErrors.city_id && (
                <span className="field-error">{fieldErrors.city_id}</span>
              )}
            </label>
          </div>

          <div className="ek-grid-2">
            <label className="field">
              <span>Pincode *</span>
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                onBlur={async () => {
                  if (pincode.length === 6) {
                    const res = await lookupPincode(pincode).catch(() => null);
                    if (res?.found && res.results[0]) {
                      setStateId(res.results[0].state_id);
                      setCityId(res.results[0].city_id);
                    }
                  }
                }}
              />
              {fieldErrors.pincode && (
                <span className="field-error">{fieldErrors.pincode}</span>
              )}
            </label>
            <label className="field">
              <span>Business Address</span>
              <input value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
          </div>

          <label className="field">
            <span>About your business</span>
            <textarea
              rows={4}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Services you offer, experience, event types…"
            />
          </label>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={busy || !canSubmit}>
              {busy
                ? "Submitting…"
                : profile
                  ? "Save & Resubmit to Admin"
                  : "Submit for Admin Approval"}
            </button>
            {profile && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  fillFrom(profile);
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {profile && status !== "APPROVED" && status !== "BLOCKED" && (
        <KycDocuments key={profile.id} profile={profile} docs={kycDocs} update={setKycDocs} />
      )}
    </section>
  );
}