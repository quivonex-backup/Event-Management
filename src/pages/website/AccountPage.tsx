import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  changePassword,
  deleteAccountPhoto,
  sendVerificationOTP,
  updateAccount,
  uploadAccountPhoto,
  verifyAccountOTP,
} from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import {
  fetchBrowseListingDetail,
  fetchStates,
  formatINR,
  formatPriceUnit,
  getCustomerProfile,
  lookupPincode,
  searchCities,
  updateCustomerProfile,
  type CityItem,
  type PublicListingDetail,
  type StateItem,
} from "../../api/platform";
import { Breadcrumbs, OtpInputBoxes } from "../../components/ui/PlatformUI";
import SupportNotificationsPanel from "../../components/website/SupportNotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type SettingsTab = "profile" | "saved" | "security" | "support";

export function AccountPage({
  initialTab = "profile",
}: {
  initialTab?: "profile" | "password";
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, refreshUser, logout } = useAuth();
  const { shortlistIds, toggleShortlist, showToast } = usePackage();

  const [tab, setTab] = useState<SettingsTab>(() => {
    const qTab = searchParams.get("tab");
    if (qTab === "saved" || qTab === "security" || qTab === "support") {
      return qTab;
    }
    return initialTab === "password" ? "security" : "profile";
  });

  // Live Profile fields
  const [fullName, setFullName] = useState(
    [user?.first_name, user?.last_name].filter(Boolean).join(" "),
  );
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [cpAddress, setCpAddress] = useState("");
  const [cpStateId, setCpStateId] = useState<number | "">("");
  const [cpCityId, setCpCityId] = useState<number | "">("");
  const [cpPincode, setCpPincode] = useState("");
  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Live email verification for legacy unverified accounts
  const [verifyOtpSent, setVerifyOtpSent] = useState(false);
  const [verifyOtpCode, setVerifyOtpCode] = useState("");

  // Live Saved Suppliers resolved from backend browse/listings/detail/
  const [savedListings, setSavedListings] = useState<PublicListingDetail[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);

  // Change Password
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (!user) return;
    setFullName([user.first_name, user.last_name].filter(Boolean).join(" "));
    setPhone(user.phone ?? "");
    Promise.allSettled([fetchStates(), getCustomerProfile()]).then(([st, cp]) => {
      if (st.status === "fulfilled" && Array.isArray(st.value)) setStates(st.value);
      if (cp.status === "fulfilled") {
        if (cp.value.full_name) setFullName(cp.value.full_name);
        setCpStateId(cp.value.state_id ?? "");
        setCpCityId(cp.value.city_id ?? "");
        setCpPincode(cp.value.pincode ?? "");
        setCpAddress(cp.value.address ?? "");
      }
    });
  }, [user]);

  useEffect(() => {
    if (!cpStateId) {
      setCities([]);
      return;
    }
    searchCities({ state_id: Number(cpStateId), page_size: 200 })
      .then((res) => setCities(res.results ?? []))
      .catch(() => undefined);
  }, [cpStateId]);

  useEffect(() => {
    if (tab !== "saved") return;
    if (shortlistIds.length === 0) {
      setSavedListings([]);
      return;
    }
    let active = true;
    setLoadingSaved(true);
    Promise.allSettled(
      shortlistIds.map((id) => fetchBrowseListingDetail({ id })),
    ).then((results) => {
      if (!active) return;
      const resolved: PublicListingDetail[] = [];
      for (const r of results) {
        if (r.status === "fulfilled") resolved.push(r.value);
      }
      setSavedListings(resolved);
      setLoadingSaved(false);
    });
    return () => {
      active = false;
    };
  }, [tab, shortlistIds]);

  if (!user) {
    return (
      <div className="container ek-page" style={{ maxWidth: "38rem" }}>
        <section className="card" style={{ display: "grid", gap: "1rem", textAlign: "center", justifyItems: "center" }}>
          <h1 style={{ margin: 0, color: "var(--primary-dark)" }}>Profile &amp; Settings</h1>
          <p className="text-muted" style={{ margin: 0 }}>
            Sign in with your Event Karya account to manage your profile, saved suppliers, notifications, and password.
          </p>
          <Link className="btn btn-primary" to="/login?redirect=/account/profile">
            Login / Register →
          </Link>
        </section>
      </div>
    );
  }

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError("");
    setFieldErrors({});
    try {
      const parts = fullName.trim().split(" ");
      await updateAccount({
        first_name: parts[0] || "",
        last_name: parts.slice(1).join(" "),
        phone: phone.trim(),
      });
      await updateCustomerProfile({
        full_name: fullName.trim(),
        city_id: cpCityId === "" ? null : Number(cpCityId),
        address: cpAddress.trim(),
        pincode: cpPincode.trim(),
      });
      await refreshUser();
      showToast("Profile settings saved!", { tone: "success" });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setProfileError(
        err instanceof Error ? err.message : "Could not save profile changes.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast("New passwords do not match.", { tone: "error" });
      return;
    }
    try {
      await changePassword(oldPassword, newPassword, "user");
      showToast("Password updated. Please sign in again.", { tone: "success" });
      await logout();
      navigate("/login");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not change password.", {
        tone: "error",
      });
    }
  }

  return (
    <div className="container ek-page">
      <style>{`
        .ek-settings-layout {
          display: grid;
          grid-template-columns: 16rem minmax(0, 1fr);
          gap: 1.5rem;
          align-items: start;
        }

        .ek-settings-nav {
          display: grid;
          gap: 0.35rem;
        }

        @media (max-width: 56rem) {
          .ek-settings-layout { grid-template-columns: 1fr; }
          .ek-settings-nav {
            display: flex;
            flex-wrap: wrap;
          }
        }
      `}</style>

      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Profile & Settings" }]} />

      <header className="ek-page-header" style={{ marginBottom: "1rem" }}>
        <div>
          <h1>Profile &amp; Settings</h1>
          <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
            Signed in as <strong>{user.email}</strong>
            {user.phone ? ` · ${user.phone}` : ""}
          </p>
        </div>
        {!user.is_supplier && (
          <Link className="btn btn-accent btn-sm" to="/supplier/profile">
            Become a Supplier →
          </Link>
        )}
      </header>

      {!user.is_verified && (
        <div className="alert alert-warn" style={{ marginBottom: "1rem", display: "grid", gap: "0.6rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
            <strong>Your email address is not verified yet.</strong>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                try {
                  const res = await sendVerificationOTP("user");
                  setVerifyOtpSent(true);
                  showToast(res.message || "Verification OTP sent to your email.", { tone: "info" });
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Could not send code.", { tone: "error" });
                }
              }}
            >
              Send Verification OTP
            </button>
          </div>
          {verifyOtpSent && (
            <div style={{ display: "flex", gap: "0.65rem", alignItems: "center", flexWrap: "wrap" }}>
              <OtpInputBoxes value={verifyOtpCode} onChange={setVerifyOtpCode} />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  try {
                    await verifyAccountOTP(verifyOtpCode, "user");
                    await refreshUser();
                    setVerifyOtpSent(false);
                    showToast("Email verified!", { tone: "success" });
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Invalid code.", { tone: "error" });
                  }
                }}
              >
                Confirm OTP
              </button>
            </div>
          )}
        </div>
      )}

      <div className="ek-settings-layout">
        <aside className="card ek-settings-nav" style={{ padding: "0.75rem" }}>
          {(
            [
              ["profile", "👤 My Profile"],
              ["saved", `♥ Saved Suppliers (${shortlistIds.length})`],
              ["security", "🔒 Password & Security"],
              ["support", "🔔 Notifications & Support"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`btn btn-sm ${tab === key ? "btn-primary" : "btn-ghost"}`}
              style={{ justifyContent: "flex-start" }}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ justifyContent: "flex-start", color: "var(--error)" }}
            onClick={() => {
              void logout();
              navigate("/");
            }}
          >
            🚪 Logout
          </button>
        </aside>

        <div>
          {tab === "profile" && (
            <section className="card" style={{ display: "grid", gap: "1.15rem" }}>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>My Profile</h2>

              {profileError && (
                <p className="alert alert-error" role="alert" style={{ margin: 0 }}>
                  {profileError}
                </p>
              )}

              <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
                {user.photo_url ? (
                  <img
                    src={user.photo_url}
                    alt={fullName}
                    style={{ width: "68px", height: "68px", borderRadius: "999px", objectFit: "cover", border: "2px solid var(--primary)" }}
                  />
                ) : (
                  <div
                    style={{
                      width: "68px",
                      height: "68px",
                      borderRadius: "999px",
                      background: "var(--soft)",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "1.3rem",
                      fontWeight: 800,
                      color: "var(--primary)",
                    }}
                  >
                    {(fullName || user.email || "EK").slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                    Upload Avatar (max 2MB)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          await uploadAccountPhoto(f);
                          await refreshUser();
                          showToast("Avatar updated!", { tone: "success" });
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : "Upload failed.", { tone: "error" });
                        }
                      }}
                    />
                  </label>
                  {user.photo_url && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void deleteAccountPhoto().then(refreshUser)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: "0.9rem" }}>
                <div className="ek-grid-2">
                  <label className="field">
                    <span>Full Name</span>
                    <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </label>

                  <label className="field">
                    <span>Mobile Number</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" />
                  </label>
                </div>

                <label className="field">
                  <span>Email Address</span>
                  <input value={user.email} disabled />
                </label>

                <div className="ek-grid-2">
                  <label className="field">
                    <span>State</span>
                    <select
                      value={cpStateId}
                      onChange={(e) => {
                        setCpStateId(e.target.value ? Number(e.target.value) : "");
                        setCpCityId("");
                      }}
                    >
                      <option value="">Select state</option>
                      {states.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span>City</span>
                    <select
                      value={cpCityId}
                      onChange={(e) => setCpCityId(e.target.value ? Number(e.target.value) : "")}
                    >
                      <option value="">Select city</option>
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="ek-grid-2">
                  <label className="field">
                    <span>Pincode</span>
                    <input
                      maxLength={6}
                      value={cpPincode}
                      onChange={(e) => setCpPincode(e.target.value.replace(/\D/g, ""))}
                      onBlur={async () => {
                        if (cpPincode.length === 6) {
                          const res = await lookupPincode(cpPincode).catch(() => null);
                          if (res?.found && res.results[0]) {
                            setCpStateId(res.results[0].state_id);
                            setCpCityId(res.results[0].city_id);
                          }
                        }
                      }}
                    />
                    {fieldErrors.pincode && (
                      <span className="field-error">{fieldErrors.pincode}</span>
                    )}
                  </label>

                  <label className="field">
                    <span>Address</span>
                    <input value={cpAddress} onChange={(e) => setCpAddress(e.target.value)} />
                  </label>
                </div>

                <button type="submit" className="btn btn-primary" disabled={savingProfile} style={{ width: "fit-content" }}>
                  {savingProfile ? "Saving…" : "Save Changes"}
                </button>
              </form>
            </section>
          )}

          {tab === "saved" && (
            <section className="card" style={{ display: "grid", gap: "1rem" }}>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                Saved Suppliers ({shortlistIds.length})
              </h2>
              {loadingSaved ? (
                <p className="text-muted">Loading saved suppliers…</p>
              ) : savedListings.length === 0 ? (
                <div style={{ textAlign: "center", paddingBlock: "2rem" }}>
                  <p className="text-muted">No saved suppliers available.</p>
                  <Link className="btn btn-primary btn-sm" to="/services">
                    Explore Suppliers →
                  </Link>
                </div>
              ) : (
                <div className="ek-grid">
                  {savedListings.map((s) => (
                    <div key={s.id} className="card" style={{ padding: "0.95rem", display: "grid", gap: "0.55rem" }}>
                      <strong>{s.supplier?.business_name || s.business_name}</strong>
                      <span className="ek-small text-muted">
                        {s.title} · {s.supplier?.city || s.supplier_city || "India"}
                      </span>
                      <strong style={{ color: "var(--primary)" }}>
                        {formatINR(s.price)} {formatPriceUnit(s.price_unit)}
                      </strong>
                      <div style={{ display: "flex", gap: "0.45rem" }}>
                        <Link className="btn btn-primary btn-sm" style={{ flex: 1 }} to={`/services/${s.id}`}>
                          View
                        </Link>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => toggleShortlist(s.id, s.business_name)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === "security" && (
            <section className="card" style={{ display: "grid", gap: "0.85rem" }}>
              <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Change Password</h2>
              <p className="text-muted ek-small" style={{ margin: 0 }}>
                Updating your password logs out all active sessions for security.
              </p>
              <form onSubmit={handleChangePassword} style={{ display: "grid", gap: "0.75rem" }}>
                <input type="password" placeholder="Current password" required value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} />
                <input type="password" placeholder="New password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                <input type="password" placeholder="Confirm password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                <button type="submit" className="btn btn-primary btn-sm" style={{ width: "fit-content" }}>
                  Update Password
                </button>
              </form>
            </section>
          )}

          {tab === "support" && <SupportNotificationsPanel scope="customer" />}
        </div>
      </div>
    </div>
  );
}

export default AccountPage;
