import ProfileSummary from "../../components/website/ProfileSummary";
import AccountControls from "../../components/website/AccountControls";
import { CompareToggle } from "../../components/website/ComparisonControls";
import SupplierApplicationPanel from "../../components/website/SupplierApplicationPanel";
import { hasBasicProfile } from "../../lib/profileCompletion";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  changePassword,
  deleteAccountPhoto,
  updateAccount,
  uploadAccountPhoto,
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
  type CustomerProfile,
  type PublicListingDetail,
  type StateItem,
} from "../../api/platform";

import SupportNotificationsPanel from "../../components/website/SupportNotificationsPanel";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type SettingsTab = "profile" | "saved" | "security" | "support";

function resolveTab(
  query: URLSearchParams,
  initialTab: "profile" | "password",
): SettingsTab {
  const requested = query.get("tab");

  if (
    requested === "profile" ||
    requested === "saved" ||
    requested === "security" ||
    requested === "support"
  ) {
    return requested;
  }

  return initialTab === "password" ? "security" : "profile";
}

export function AccountPage({
  initialTab = "profile",
  panelTab,
}: {
  panelTab?: "profile" | "saved";
  initialTab?: "profile" | "password";
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    user,
    loading: checkingSession,
    portalView,
    setPortalView,
    isApprovedSupplier: supplierAccount,
    checkingSupplier,
    refreshUser,
    updateUserAndTokens,
    logout,
  } = useAuth();

  const {
    shortlistIds,
    toggleShortlist,
    showToast,
  } = usePackage();

  const tab = initialTab === "password" ? "security" : panelTab ?? resolveTab(searchParams, initialTab);
  const settings = tab === "security";

  const profilePending = useRef(false);
  const passwordPending = useRef(false);
  const photoPending = useRef(false);
  const logoutPending = useRef(false);

  const photoInput = useRef<HTMLInputElement>(null);
  const locationRevision = useRef(0);
  const userId = user?.id;

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [stateId, setStateId] = useState<number | "">("");
  const [cityId, setCityId] = useState<number | "">("");
  const [pincode, setPincode] = useState("");

  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);

  const [profileLoading, setProfileLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);

  const [locationError, setLocationError] = useState("");
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [cityAttempt, setCityAttempt] = useState(0);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeMessage, setPincodeMessage] = useState("");

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoBroken, setPhotoBroken] = useState(false);

  const [savedListings, setSavedListings] = useState<PublicListingDetail[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedFailed, setSavedFailed] = useState(0);
  const [savedAttempt, setSavedAttempt] = useState(0);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const [editingPersonal, setEditingPersonal] = useState(false);
  const [savedPersonal, setSavedPersonal] = useState<CustomerProfile | null>(null);
  function fillPersonalProfile(profile: CustomerProfile) {
    setSavedPersonal(profile);
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setAddress(profile.address ?? "");
    setStateId(profile.state_id ?? "");
    setCityId(profile.city_id ?? "");
    setPincode(profile.pincode ?? "");
    setComplete(hasBasicProfile(profile));
  }
  const [complete, setComplete] = useState(false);
  const applying = tab === "profile" && searchParams.get("apply") === "1";
  const hasApplication = Boolean(user?.supplier_status || user?.is_supplier);
  const showApplication = applying && profileReady && complete && !checkingSupplier && !supplierAccount;

  useEffect(() => {
    // Admin approved the application while the user is on the apply screen.
    if (supplierAccount && applying) {
      setPortalView("supplier");
      navigate("/supplier/dashboard", { replace: true });
    }
  }, [supplierAccount, applying, navigate, setPortalView]);

  function startApplication() {
    setSearchParams({ tab: "profile", apply: "1" });
    window.scrollTo(0, 0);
  }

  const supportScope =
    supplierAccount && portalView === "supplier"
      ? "supplier"
      : "customer";

  useEffect(() => {
    if (!userId || settings) return;

    let active = true;

    setProfileLoading(true);
    setProfileReady(false);
    setProfileLoadError("");
    setLocationError("");

    void Promise.allSettled([
      fetchStates(),
      getCustomerProfile(),
    ]).then(([statesResult, profileResult]) => {
      if (!active) return;

      if (statesResult.status === "fulfilled") {
        setStates(statesResult.value);
      } else {
        setLocationError("Could not load states. Retry loading your profile.");
      }

      if (profileResult.status === "fulfilled") {
        const profile = profileResult.value;

        fillPersonalProfile(profile);
        setProfileReady(true);
      } else {
        setProfileLoadError(
          profileResult.reason instanceof Error
            ? profileResult.reason.message
            : "Could not load your profile.",
        );
      }

      setProfileLoading(false);
    });

    return () => {
      active = false;
      locationRevision.current += 1;
    };
  }, [userId, profileAttempt, settings]);

  useEffect(() => {
    setPhotoBroken(false);
  }, [user?.photo_url]);

  useEffect(() => {
    let active = true;

    if (!stateId) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }

    setCitiesLoading(true);
    setLocationError("");

    void searchCities({
      state_id: Number(stateId),
      page_size: 200,
    })
      .then((result) => {
        if (active) setCities(result.results ?? []);
      })
      .catch((requestError: unknown) => {
        if (!active) return;

        setCities([]);
        setLocationError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load cities. Please retry.",
        );
      })
      .finally(() => {
        if (active) setCitiesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [stateId, cityAttempt]);

  useEffect(() => {
    if (tab !== "saved" || !userId) return;

    let active = true;

    setSavedFailed(0);

    if (shortlistIds.length === 0) {
      setSavedListings([]);
      setSavedLoading(false);
      return;
    }

    setSavedLoading(true);

    void Promise.allSettled(
      shortlistIds.map((id) => fetchBrowseListingDetail({ id })),
    ).then((results) => {
      if (!active) return;

      const listings: PublicListingDetail[] = [];
      let failures = 0;

      for (const result of results) {
        if (result.status === "fulfilled") {
          listings.push(result.value);
        } else {
          failures++;
        }
      }

      setSavedListings(listings);
      setSavedFailed(failures);
      setSavedLoading(false);
    });

    return () => {
      active = false;
    };
  }, [tab, userId, shortlistIds, savedAttempt]);

  function chooseTab(next: SettingsTab) {
    if (next === "security") return navigate("/account/settings");
    const query = new URLSearchParams(searchParams);
    query.set("tab", next);
    setSearchParams(query);
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      profilePending.current ||
      !profileReady ||
      !user
    ) {
      return;
    }

    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errs.full_name = "Enter your full name (at least 2 characters).";
    }
    const cleanPhone = phone.replace(/[\s-]/g, "");
    if (!cleanPhone || !/^\+?\d{10,13}$/.test(cleanPhone)) {
      errs.phone = "Enter a valid 10-digit mobile number.";
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      errs.pincode = "Enter a valid 6-digit pincode.";
    }
    if (Object.keys(errs).length > 0) {
      const firstMsg = Object.values(errs)[0];
      setProfileErrors(errs);
      setProfileError(firstMsg);
      showToast(firstMsg, { tone: "error" });
      return;
    }

    profilePending.current = true;
    setSavingProfile(true);
    setProfileError("");
    setProfileSuccess("");
    setProfileErrors({});

    let accountSaved = false;

    try {
      const parts = fullName.trim().split(/\s+/).filter(Boolean);

      const account = await updateAccount({
        first_name: parts[0] ?? "",
        last_name: parts.slice(1).join(" "),
        phone: phone.trim(),
      });

      accountSaved = true;
      updateUserAndTokens(account);

      const saved = await updateCustomerProfile({
        full_name: fullName.trim(),
        city_id: cityId === "" ? null : Number(cityId),
        address: address.trim(),
        pincode: pincode.trim(),
      });

      fillPersonalProfile(saved);
      setEditingPersonal(false);
      if (applying && hasBasicProfile(saved)) window.scrollTo(0, 0);
      await refreshUser();
      setProfileSuccess("Your profile changes have been saved.");
      showToast("Profile updated.", { tone: "success" });
    } catch (requestError) {
      setProfileErrors(extractFieldErrors(requestError));

      const detail =
        requestError instanceof Error
          ? requestError.message
          : "Please try again.";

      setProfileError(
        accountSaved
          ? `Name and phone were saved, but the remaining profile details could not be saved. ${detail}`
          : `Could not save your profile. ${detail}`,
      );
    } finally {
      profilePending.current = false;
      setSavingProfile(false);
    }
  }

  async function handlePincodeLookup() {
    if (!/^\d{6}$/.test(pincode) || pincodeLoading) return;

    const revision = ++locationRevision.current;
    const requestedPincode = pincode;

    setPincodeLoading(true);
    setPincodeMessage("");

    try {
      const result = await lookupPincode(requestedPincode);

      if (revision !== locationRevision.current) return;

      if (result.found && result.results[0]) {
        setStateId(result.results[0].state_id);
        setCityId(result.results[0].city_id);
        setPincodeMessage("Location filled from your pincode. Please check it.");
      } else {
        setPincodeMessage(
          "No location found. Select your state and city manually.",
        );
      }
    } catch {
      if (revision === locationRevision.current) {
        setPincodeMessage(
          "Could not look up this pincode. Select your location manually.",
        );
      }
    } finally {
      if (revision === locationRevision.current) {
        setPincodeLoading(false);
      }
    }
  }

  async function handlePhoto(file: File) {
    if (photoPending.current) return;

    setPhotoError("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Choose a JPG, PNG or WebP image.");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Choose an image smaller than 2 MB.");
      return;
    }

    photoPending.current = true;
    setPhotoBusy(true);

    try {
      const account = await uploadAccountPhoto(file);
      updateUserAndTokens(account);
      showToast("Profile photo updated.", { tone: "success" });
    } catch (requestError) {
      setPhotoError(
        requestError instanceof Error
          ? requestError.message
          : "Could not upload your photo.",
      );
    } finally {
      photoPending.current = false;
      setPhotoBusy(false);

      if (photoInput.current) {
        photoInput.current.value = "";
      }
    }
  }

  async function removePhoto() {
    if (photoPending.current) return;

    if (!window.confirm("Remove your profile photo?")) return;

    photoPending.current = true;
    setPhotoBusy(true);
    setPhotoError("");

    try {
      const account = await deleteAccountPhoto();
      updateUserAndTokens(account);
      showToast("Profile photo removed.", { tone: "success" });
    } catch (requestError) {
      setPhotoError(
        requestError instanceof Error
          ? requestError.message
          : "Could not remove your photo.",
      );
    } finally {
      photoPending.current = false;
      setPhotoBusy(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordPending.current) return;

    setPasswordError("");
    setPasswordErrors({});

    if (newPassword !== confirmPassword) {
      setPasswordErrors({
        confirm_password: "Passwords do not match.",
      });
      return;
    }

    passwordPending.current = true;
    setPasswordBusy(true);

    try {
      await changePassword(oldPassword, newPassword, "user");

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");

      showToast("Password updated. Sign in again to continue.", {
        tone: "success",
      });

      await logout();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setPasswordErrors(extractFieldErrors(requestError));
      setPasswordError(
        requestError instanceof Error
          ? requestError.message
          : "Could not change your password.",
      );
    } finally {
      passwordPending.current = false;
      setPasswordBusy(false);
    }
  }

  async function handleLogout() {
    if (logoutPending.current) return;

    logoutPending.current = true;
    setLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
      navigate("/", { replace: true });
    } catch (requestError) {
      setLogoutError(
        requestError instanceof Error
          ? requestError.message
          : "Could not sign out. Please retry.",
      );
    } finally {
      logoutPending.current = false;
      setLoggingOut(false);
    }
  }

  function profileFieldError(name: string) {
    const text =
      profileErrors[name] ||
      (name === "city_id" ? profileErrors.city : "");

    return text ? (
      <span className="account-error" role="alert">
        {text}
      </span>
    ) : null;
  }

  const initials = (fullName || user?.email || "EK")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const loginPath = `/login?redirect=${encodeURIComponent(
    `${location.pathname}${location.search}`,
  )}`;

  return (
    <div className="account-page" style={panelTab ? {padding: 0} : settings ? {maxWidth: "760px"} : undefined}>
      <style>{`
        .account-page {
          width: 100%;
          max-width: 1200px;
          margin-inline: auto;
          padding: clamp(16px, 3vw, 32px);
          color: var(--text);
          box-sizing: border-box;
        }

        .account-page *,
        .account-page *::before,
        .account-page *::after {
          box-sizing: border-box;
        }

        .account-page-header,
        .account-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .account-page-header {
          margin-bottom: 20px;
        }

        .account-page h1 {
          margin: 0;
          color: var(--text);
          font-size: clamp(23px, 2.5vw, 29px);
          line-height: 1.3;
        }

        .account-page h2 {
          margin: 0;
          color: var(--text);
          font-size: 18px;
          line-height: 1.4;
        }

        .account-description {
          margin: 7px 0 0;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.65;
          overflow-wrap: anywhere;
        }

        .account-layout {
          display: grid;
          grid-template-columns: 210px minmax(0, 1fr);
          gap: 20px;
          align-items: start;
        }

        .account-panel,
        .account-sidebar {
          min-width: 0;
          padding: 22px;
          border: 1px solid var(--border);
          border-radius: 14px;
          background: var(--surface);
        }

        .account-sidebar {
          display: grid;
          gap: 6px;
          padding: 10px;
        }

        .account-sidebar button {
          min-height: 46px;
          padding: 10px 12px;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: var(--muted);
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
          overflow-wrap: anywhere;
        }

        .account-sidebar button[aria-current="page"] {
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .account-sidebar .account-signout {
          margin-top: 6px;
          border-top: 1px solid var(--border);
          border-radius: 0;
          color: var(--error, #b42318);
        }

        .account-content,
        .account-stack {
          display: grid;
          gap: 18px;
          min-width: 0;
        }
        .account-panel {
          padding: clamp(1.15rem, 2.5vw, 1.75rem);
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
          animation: settingsFadeIn 300ms cubic-bezier(.22, 1, .36, 1);
        }

        .account-banner {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 16px;
          margin-bottom: 18px;
          border: 1px solid var(--border);
          border-left: 4px solid var(--primary);
          border-radius: 12px;
          background: linear-gradient(120deg, var(--soft), var(--soft-gold));
          font-size: 13px;
          line-height: 1.6;
        }

        .account-banner p {
          margin: 0;
        }

        .account-form {
          display: grid;
          gap: 17px;
          margin-top: 20px;
        }

        .account-fields {
          display: grid;
          gap: 17px;
          min-width: 0;
          margin: 0;
          padding: 0;
          border: 0;
        }

        .account-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .account-field {
          display: grid;
          align-content: start;
          gap: 7px;
          min-width: 0;
        }

        .account-field label {
          font-size: 13px;
          font-weight: 600;
        }

        .account-field input,
        .account-field select,
        .account-field textarea {
          width: 100%;
          min-width: 0;
          min-height: 46px;
          padding: 11px 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 16px;
          transition: border-color 180ms ease, box-shadow 180ms ease;
        }
        .account-field input:focus,
        .account-field select:focus,
        .account-field textarea:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent);
          outline: none;
        }

        .account-field textarea {
          min-height: 86px;
          resize: vertical;
        }

        .account-hint {
          margin: 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .account-error {
          color: var(--error, #b42318);
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .account-page .alert {
          margin: 14px 0 0;
          font-size: 13px;
          line-height: 1.65;
          overflow-wrap: anywhere;
        }

        .account-page .btn {
          min-height: 46px;
          padding: 10px 14px;
          border-radius: 9px;
          font-size: 13px;
          white-space: normal;
        }

        .account-page button:disabled {
          cursor: not-allowed;
          opacity: .65;
        }

        .account-page input:focus-visible,
        .account-page select:focus-visible,
        .account-page textarea:focus-visible,
        .account-page button:focus-visible,
        .account-page a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        .account-photo-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 16px;
          margin-top: 20px;
          padding-bottom: 20px;
          border-bottom: 1px solid var(--border);
        }

        .account-avatar {
          display: grid;
          place-items: center;
          flex: 0 0 64px;
          width: 64px;
          height: 64px;
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: 50%;
          background: var(--soft, var(--surface));
          color: var(--primary);
          font-size: 21px;
          font-weight: 700;
        }

        .account-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .account-photo-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 6px;
        }

        .account-saved-grid {
          display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,19rem),1fr)); gap:.8rem;
        }
        .account-saved-card {
          display:flex; flex-direction:column; gap:.55rem; min-width:0; padding:.85rem;
          border:1px solid var(--border); border-radius:.85rem; background:var(--surface);
        }
        .account-saved-card strong { font-size:.95rem; overflow-wrap:anywhere; }
        .account-saved-card .account-hint { font-size:.82rem; margin:0; color:var(--muted); }
        .account-saved-actions {
          display:flex; flex-wrap:wrap; gap:.3rem; margin-top:auto; padding-top:.55rem; border-top:1px solid var(--border);
        }
        .account-saved-actions .btn { min-height:2rem; padding:.4rem .55rem; font-size:.8rem; border-radius:.5rem; }
        .account-saved-actions button:last-child { border-color:transparent; color:var(--error); margin-left:auto; }

        .settings-action, .settings-buttons {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: .75rem;
          justify-content: space-between;
        }
        .settings-action { padding-top: 1rem; border-top: 1px solid var(--border); }
        .settings-action > div:first-child { flex: 1 1 18rem; }
        .settings-action:last-child strong { color: var(--error); }
        .settings-confirm { width: 100%; padding: 1rem; background: var(--page); border-radius: .7rem; overflow-wrap: anywhere; }
        .settings-confirm p { margin: 0 0 .75rem; }
        .settings-buttons { justify-content: flex-end; }
        @keyframes settingsFadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .account-security-grid {
          display: grid;
          gap: 1.15rem;
          animation: settingsFadeIn 320ms cubic-bezier(.22, 1, .36, 1);
        }
        .account-security-cards {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 0.85rem;
        }
        .account-sec-stat {
          padding: 1rem 1.15rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--surface);
          display: grid;
          gap: 0.25rem;
          transition: transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease;
        }
        .account-sec-stat:hover {
          transform: translateY(-3px);
          border-color: var(--primary);
          box-shadow: var(--shadow);
        }
        .account-security {
          max-width: 680px;
          padding: 1.35rem 1.45rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
        }

        .account-password {
          position: relative;
        }

        .account-password input {
          padding-right: 66px;
        }

        .account-password button {
          position: absolute;
          inset-block: 1px;
          right: 2px;
          min-width: 60px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--primary);
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .account-empty {
          display: grid;
          justify-items: start;
          gap: 12px;
          padding-block: 20px;
        }

        .account-empty p {
          margin: 0;
        }

        .account-guest {
          max-width: 520px;
          margin-inline: auto;
        }

        @media (max-width: 800px) {
          .account-layout {
            grid-template-columns: minmax(0, 1fr);
            gap: 16px;
          }

          .account-sidebar {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .account-sidebar .account-signout {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 540px) {
          .account-grid,
          .account-saved-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .account-panel {
            padding: 18px 16px;
          }

          .account-page-header {
            align-items: flex-start;
          }

          .account-page h2 {
            font-size: 17px;
          }
        }
      `}</style>

      {checkingSession ? (
        <section className="account-panel account-guest" role="status">
          <h1>Opening your account…</h1>
          <p className="account-description">
            Please wait while we check your session.
          </p>
        </section>
      ) : !user ? (
        <section className="account-panel account-guest account-stack">
          <h1>Your account</h1>

          <p className="account-description">
            Sign in to update your profile, view saved services and
            manage your account.
          </p>

          <Link className="btn btn-primary" to={loginPath}>
            Sign in →
          </Link>
        </section>
      ) : (
        <>
          {!panelTab && <header className="account-page-header">
            <div>
              <h1>{settings ? "Settings" : "My account"}</h1>
              <p className="account-description">{user.email}</p>
            </div>

          </header>}

          {!user.is_verified && (
            <div className="account-banner">
              <p>
                <strong>Verify your email</strong>
                <br />
                Confirm your email address to complete account verification.
              </p>

              <Link className="btn btn-primary" to="/verify-email">
                Verify email
              </Link>
            </div>
          )}

          <div className="account-layout" style={panelTab || settings ? {display:"block"} : undefined}>
            {!panelTab && !settings && <nav className="account-sidebar" aria-label="Account settings">
              {(
                [
                  ["profile", "My profile"],
                  ["saved", `Saved services (${shortlistIds.length})`],
                  ["security", "Settings"],
                  ["support", "Support & notifications"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-current={tab === key ? "page" : undefined}
                  onClick={() => chooseTab(key)}
                >
                  {label}
                </button>
              ))}

              <button
                type="button"
                className="account-signout"
                disabled={loggingOut || passwordBusy || savingProfile || photoBusy}
                onClick={() => void handleLogout()}
              >
                {loggingOut ? "Signing out…" : "Sign out"}
              </button>

              {logoutError && (
                <span className="account-error" role="alert">
                  {logoutError}
                </span>
              )}
            </nav>}

            <div className="account-content">
              {tab === "profile" && !editingPersonal && (supplierAccount || (profileReady && complete)) && !checkingSupplier && (
                <div className="account-panel account-stack">
                  {supplierAccount ? (
                    <Link className="btn btn-secondary" to="/supplier/dashboard" onClick={() => setPortalView("supplier")}>
                      Open supplier dashboard
                    </Link>
                  ) : showApplication ? (
                    <button type="button" className="btn btn-secondary" onClick={() => setSearchParams({ tab: "profile" })}>
                      Back to personal profile
                    </button>
                  ) : (
                    <>
                      <strong>{hasApplication ? "Supplier application" : "Offer your services on Event Karya"}</strong>
                      <button type="button" className="btn btn-primary" onClick={startApplication}>
                        {hasApplication ? "View supplier application" : "Become a supplier"}
                      </button>
                    </>
                  )}
                </div>
              )}
              {showApplication && (
                <SupplierApplicationPanel
                  key={user.id}
                  existing={hasApplication}
                  canSubmit={profileReady && complete && !savingProfile}
                  initial={{ fullName, address, stateId, cityId, pincode }}
                  states={states}
                />
              )}
              {tab === "profile" && !showApplication && (
                <section id="personal-profile" className="account-panel" tabIndex={-1} style={{ scrollMarginTop: "10rem" }}>
                  {applying && profileReady && !complete && (
                    <div className="alert alert-info" role="status">
                      <strong>Step 1 of 2 · Complete your profile</strong>
                      <p>Save your personal details below to enable application submission. An admin will review your application before you can access supplier tools.</p>
                    </div>
                  )}
                  <h2>Personal information</h2>
                  <p className="account-description">
                    Keep your contact details and location up to date.
                  </p>

                  {profileLoading ? (
                    <p className="account-description" role="status">
                      Loading your profile…
                    </p>
                  ) : profileLoadError ? (
                    <div className="account-empty">
                      <p className="account-error" role="alert">
                        {profileLoadError}
                      </p>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setProfileAttempt((value) => value + 1)}
                      >
                        Retry loading profile
                      </button>
                    </div>
                  ) : complete && savedPersonal && !editingPersonal ? (
                    <>
                      {profileSuccess && <p className="alert alert-success" role="status">{profileSuccess}</p>}
                      <ProfileSummary
                        name={savedPersonal.full_name}
                        avatar={<div className="account-avatar">
                          {user.photo_url && !photoBroken
                            ? <img src={user.photo_url} alt="Your profile" onError={() => setPhotoBroken(true)} />
                            : <span aria-hidden="true">{initials}</span>}
                        </div>}
                        fields={[
                          ["Email", user.email],
                          ["Mobile number", savedPersonal.phone],
                          ["State", savedPersonal.state || states.find(s => s.id === stateId)?.name],
                          ["City", savedPersonal.city || cities.find(c => c.id === cityId)?.name],
                          ["Pincode", savedPersonal.pincode],
                          ["Address", savedPersonal.address],
                        ]}
                        onEdit={() => { setProfileSuccess(""); setEditingPersonal(true); }}
                      />
                    </>
                  ) : (
                    <>
                      <div className="account-photo-row">
                        <div className="account-avatar">
                          {user.photo_url && !photoBroken ? (
                            <img
                              src={user.photo_url}
                              alt="Your profile"
                              onError={() => setPhotoBroken(true)}
                            />
                          ) : (
                            <span aria-hidden="true">{initials}</span>
                          )}
                        </div>

                        <div>
                          <input
                            ref={photoInput}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            hidden
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void handlePhoto(file);
                            }}
                          />

                          <div className="account-photo-actions">
                            <button
                              type="button"
                              className="btn btn-secondary"
                              disabled={photoBusy || savingProfile}
                              onClick={() => photoInput.current?.click()}
                            >
                              {photoBusy ? "Updating…" : "Upload photo"}
                            </button>

                            {(user.photo_url || user.photo) && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                disabled={photoBusy || savingProfile}
                                onClick={() => void removePhoto()}
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <p className="account-hint">
                            JPG, PNG or WebP. Maximum 2 MB.
                          </p>
                        </div>
                      </div>

                      {photoError && (
                        <p className="account-error" role="alert">
                          {photoError}
                        </p>
                      )}

                      {profileError && (
                        <p className="alert alert-error" role="alert">
                          {profileError}
                        </p>
                      )}

                      {profileSuccess && (
                        <p className="alert alert-success" role="status">
                          {profileSuccess}
                        </p>
                      )}

                      {!complete && <p className="account-description">Complete your name, mobile number, state, city, six-digit pincode and address, then save your profile.</p>}
                      <form
                        className="account-form"
                        onSubmit={handleSaveProfile}
                        aria-busy={savingProfile}
                      >
                        <fieldset
                          className="account-fields"
                          disabled={savingProfile || photoBusy}
                        >
                          <div className="account-grid">
                            <div className="account-field">
                              <label htmlFor="account-name">Full name</label>
                              <input
                                id="account-name"
                                autoComplete="name"
                                value={fullName}
                                onChange={(event) => setFullName(event.target.value)}
                              />
                              {profileFieldError("full_name")}
                              {profileFieldError("first_name")}
                              {profileFieldError("last_name")}
                            </div>

                            <div className="account-field">
                              <label htmlFor="account-phone">Mobile number</label>
                              <input
                                id="account-phone"
                                type="tel"
                                autoComplete="tel"
                                placeholder="+919876543210"
                                value={phone}
                                onChange={(event) => setPhone(event.target.value)}
                              />
                              {profileFieldError("phone")}
                            </div>
                          </div>

                          <div className="account-field">
                            <label htmlFor="account-email">Email address</label>
                            <input
                              id="account-email"
                              type="email"
                              value={user.email}
                              readOnly
                            />
                            <span className="account-hint">
                              Your account email cannot be changed here.
                            </span>
                          </div>

                          <div className="account-grid">
                            <div className="account-field">
                              <label htmlFor="account-state">State</label>
                              <select
                                id="account-state"
                                value={stateId}
                                onChange={(event) => {
                                  locationRevision.current++;
                                  setPincodeLoading(false);
                                  setStateId(
                                    event.target.value
                                      ? Number(event.target.value)
                                      : "",
                                  );
                                  setCityId("");
                                  setPincodeMessage("");
                                }}
                              >
                                <option value="">Select state</option>
                                {states.map((state) => (
                                  <option key={state.id} value={state.id}>
                                    {state.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="account-field">
                              <label htmlFor="account-city">City</label>
                              <select
                                id="account-city"
                                value={cityId}
                                disabled={!stateId || citiesLoading}
                                onChange={(event) => {
                                  locationRevision.current++;
                                  setPincodeLoading(false);
                                  setCityId(
                                    event.target.value
                                      ? Number(event.target.value)
                                      : "",
                                  );
                                }}
                              >
                                <option value="">
                                  {citiesLoading ? "Loading cities…" : "Select city"}
                                </option>
                                {cities.map((city) => (
                                  <option key={city.id} value={city.id}>
                                    {city.name}
                                  </option>
                                ))}
                              </select>
                              {profileFieldError("city_id")}
                            </div>
                          </div>

                          {locationError && (
                            <div className="account-stack">
                              <span className="account-error" role="alert">
                                {locationError}
                              </span>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => {
                                  if (states.length === 0) {
                                    setProfileAttempt((value) => value + 1);
                                  } else {
                                    setCityAttempt((value) => value + 1);
                                  }
                                }}
                              >
                                Retry location options
                              </button>
                            </div>
                          )}

                          <div className="account-field">
                            <label htmlFor="account-pincode">Pincode</label>
                            <input
                              id="account-pincode"
                              inputMode="numeric"
                              autoComplete="postal-code"
                              maxLength={6}
                              pattern="[0-9]{6}"
                              value={pincode}
                              onChange={(event) => {
                                locationRevision.current++;
                                setPincodeLoading(false);
                                setPincodeMessage("");
                                setPincode(event.target.value.replace(/\D/g, ""));
                              }}
                              onBlur={() => void handlePincodeLookup()}
                            />
                            {profileFieldError("pincode")}
                            {(pincodeLoading || pincodeMessage) && (
                              <span className="account-hint" role="status">
                                {pincodeLoading
                                  ? "Checking pincode…"
                                  : pincodeMessage}
                              </span>
                            )}
                          </div>

                          <div className="account-field">
                            <label htmlFor="account-address">Address</label>
                            <textarea
                              id="account-address"
                              autoComplete="street-address"
                              rows={3}
                              value={address}
                              onChange={(event) => setAddress(event.target.value)}
                            />
                            {profileFieldError("address")}
                          </div>

                          <div className="profile-form-actions">
                            <button
                              type="submit"
                              className="btn btn-primary"
                              disabled={savingProfile || pincodeLoading}
                            >
                              {savingProfile ? "Saving changes…" : applying && !complete ? "Save and continue to application" : "Save changes"}
                            </button>
                            {editingPersonal && savedPersonal && (
                              <button type="button" className="btn btn-secondary" disabled={savingProfile || photoBusy || pincodeLoading}
                                onClick={() => {
                                  fillPersonalProfile(savedPersonal);
                                  setEditingPersonal(false);
                                  setProfileErrors({});
                                  setProfileError("");
                                  setLocationError("");
                                }}>Cancel</button>
                            )}
                          </div>
                        </fieldset>
                      </form>
                    </>
                  )}
                </section>
              )}

              {tab === "saved" && (
                <section className={panelTab ? "saved-panel" : "account-panel"}>
                  {!panelTab && <>
                  <div className="account-row">
                    <div>
                      <h2>Saved services</h2>
                      <p className="account-description">
                        {shortlistIds.length} saved for later.
                      </p>
                    </div>

                    <Link className="btn btn-secondary" to="/services">
                      Browse services
                    </Link>
                  </div>
</>}
                  {savedLoading ? (
                    <p className="account-description" role="status">
                      Loading your saved services…
                    </p>
                  ) : (
                    <>
                      {savedFailed > 0 && (
                        <div className="account-banner" style={{ marginTop: 16 }}>
                          <p>
                            {savedFailed} saved services could not be loaded.
                            They may be unavailable or temporarily unreachable.
                          </p>
                          <button
                            className="btn btn-secondary"
                            type="button"
                            onClick={() => setSavedAttempt((value) => value + 1)}
                          >
                            Retry
                          </button>
                        </div>
                      )}

                      {savedListings.length === 0 ? (
                        <div className="account-empty">
                          <p className="account-description">
                            {shortlistIds.length === 0
                              ? "Save services while browsing to find them here."
                              : "No saved services could be displayed."}
                          </p>
                        </div>
                      ) : (
                        <div className="account-saved-grid">
                          {savedListings.map((listing) => (
                            <article
                              key={listing.id}
                              className="account-saved-card"
                            >
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                                <strong>{listing.title}</strong>
                                {listing.category?.name && (
                                  <span className="badge" style={{ fontSize: "0.72rem", flexShrink: 0 }}>
                                    {listing.category.name}
                                  </span>
                                )}
                              </div>

                              <span className="account-hint">
                                {listing.supplier?.business_name ||
                                  listing.business_name} · {listing.supplier?.city ||
                                  listing.supplier_city ||
                                  "Location not specified"}
                              </span>

                              <strong style={{ color: "var(--primary)" }}>
                                {formatINR(listing.price)}{" "}
                                {formatPriceUnit(listing.price_unit)}
                              </strong>

                              <div className="account-saved-actions" style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
                                <CompareToggle listing={listing} />
                                <Link
                                  className="btn btn-primary btn-sm"
                                  to={`/services/${listing.id}`}
                                >
                                  View details
                                </Link>

                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  aria-label={`Remove ${listing.title} from saved services`}
                                  onClick={() =>
                                    toggleShortlist(
                                      listing.id,
                                      listing.business_name,
                                    )
                                  }
                                >
                                  Remove
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {tab === "security" && (
                <section className="account-panel account-security-grid">
                  <div className="account-security-cards">
                    <div className="account-sec-stat">
                      <span className="ek-caption text-muted">Account status</span>
                      <strong style={{ color: "var(--success)" }}>✓ Active &amp; Verified</strong>
                    </div>
                    <div className="account-sec-stat">
                      <span className="ek-caption text-muted">Signed in email</span>
                      <strong style={{ overflowWrap: "anywhere" }}>{user.email}</strong>
                    </div>
                    <div className="account-sec-stat">
                      <span className="ek-caption text-muted">Quick actions</span>
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.15rem" }}>
                        <Link className="btn btn-secondary btn-sm" to="/account/profile">Edit profile</Link>
                        <Link className="btn btn-ghost btn-sm" to="/contact">Support</Link>
                      </div>
                    </div>
                  </div>

                  <div className="account-security">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", marginBottom: "0.35rem" }}>
                          <span className="badge" style={{ background: "var(--soft)", color: "var(--primary)" }}>🔒 Security</span>
                          <h2 style={{ margin: 0 }}>Change password</h2>
                        </div>

                        <p className="account-description" style={{ margin: 0 }}>
                          Choose a strong password. After updating it, you’ll
                          sign in again.
                        </p>
                      </div>

                      {!showPasswordForm && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => setShowPasswordForm(true)}
                        >
                          Change password
                        </button>
                      )}
                    </div>

                    {showPasswordForm && (
                      <>
                    {passwordError && (
                      <p className="alert alert-error" role="alert">
                        {passwordError}
                      </p>
                    )}

                    <form
                      className="account-form"
                      onSubmit={handleChangePassword}
                      aria-busy={passwordBusy}
                    >
                      <fieldset
                        className="account-fields"
                        disabled={passwordBusy || loggingOut}
                      >
                        {[
                          {
                            id: "account-old-password",
                            name: "old_password",
                            label: "Current password",
                            value: oldPassword,
                            setValue: setOldPassword,
                            autocomplete: "current-password",
                          },
                          {
                            id: "account-new-password",
                            name: "new_password",
                            label: "New password",
                            value: newPassword,
                            setValue: setNewPassword,
                            autocomplete: "new-password",
                          },
                          {
                            id: "account-confirm-password",
                            name: "confirm_password",
                            label: "Confirm new password",
                            value: confirmPassword,
                            setValue: setConfirmPassword,
                            autocomplete: "new-password",
                          },
                        ].map((field, index) => (
                          <div className="account-field" key={field.id}>
                            <label htmlFor={field.id}>{field.label} *</label>

                            <div className="account-password">
                              <input
                                id={field.id}
                                name={field.name}
                                type={showPasswords ? "text" : "password"}
                                autoComplete={field.autocomplete}
                                required
                                value={field.value}
                                onChange={(event) =>
                                  field.setValue(event.target.value)
                                }
                                aria-invalid={Boolean(passwordErrors[field.name])}
                              />

                              {index === 0 && (
                                <button
                                  type="button"
                                  aria-label={
                                    showPasswords
                                      ? "Hide all passwords"
                                      : "Show all passwords"
                                  }
                                  aria-pressed={showPasswords}
                                  onClick={() =>
                                    setShowPasswords((value) => !value)
                                  }
                                >
                                  {showPasswords ? "Hide" : "Show"}
                                </button>
                              )}
                            </div>

                            {passwordErrors[field.name] && (
                              <span className="account-error" role="alert">
                                {passwordErrors[field.name]}
                              </span>
                            )}
                          </div>
                        ))}

                        <p className="account-hint">
                          Use a password you don’t use on another website.
                          Your account’s password validation rules apply.
                        </p>

                        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                          <button type="submit" className="btn btn-primary">
                            {passwordBusy
                              ? "Updating password…"
                              : "Update password"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                              setShowPasswordForm(false);
                              setOldPassword("");
                              setNewPassword("");
                              setConfirmPassword("");
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </fieldset>
                    </form>
                      </>
                    )}
                  </div>
                </section>
              )}

              {settings && <AccountControls />}

              {tab === "support" && (
                <SupportNotificationsPanel scope={supportScope} />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AccountPage;