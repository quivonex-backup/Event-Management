import LocationFields from "../../components/website/LocationFields";
import { createPortal } from "react-dom";
import ProfileSummary from "../../components/website/ProfileSummary";
import { CompareToggle } from "../../components/website/ComparisonControls";
import ThemeSwitcher from "../../components/ThemeSwitcher";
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
  confirmDeactivateAccount,
  confirmDeleteAccount,
  formatINR,
  sendDeactivateAccountOtp,
  sendDeleteAccountOtp,
  formatPriceUnit,
  getCustomerProfile,
  updateCustomerProfile,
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
  const [openSavedMenuId, setOpenSavedMenuId] = useState<number | null>(null);
  const [showFirstTimeWelcome, setShowFirstTimeWelcome] = useState(
    () => localStorage.getItem("ek_first_time_welcome") === "1",
  );
  const [accountActionMode, setAccountActionMode] = useState<"deactivate" | "delete" | null>(null);
  const [accountActionStep, setAccountActionStep] = useState<"confirm" | "otp">("confirm");
  const [accountActionOtp, setAccountActionOtp] = useState("");
  const [accountOtpCooldown, setAccountOtpCooldown] = useState(0);
  const [accountActionBusy, setAccountActionBusy] = useState(false);
  const [accountActionError, setAccountActionError] = useState("");

  useEffect(() => {
    if (accountOtpCooldown <= 0) return;
    const id = window.setInterval(() => setAccountOtpCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [accountOtpCooldown]);
  useEffect(() => {
    if (openSavedMenuId === null) return;
    const close = () => setOpenSavedMenuId(null);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [openSavedMenuId]);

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
  const userId = user?.id;

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [stateId, setStateId] = useState<number | "">("");
  const [cityId, setCityId] = useState<number | "">("");
  const [pincode, setPincode] = useState("");

  const [states, setStates] = useState<StateItem[]>([]);

  const [profileLoading, setProfileLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profilePopupOpen, setProfilePopupOpen] = useState(false);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);

  const [locationError, setLocationError] = useState("");
  const [pincodeLoading, setPincodeLoading] = useState(false);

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
        if (!hasBasicProfile(profile)) {
          setEditingPersonal(true);
        }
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
    };
  }, [userId, profileAttempt, settings]);

  useEffect(() => {
    setPhotoBroken(false);
  }, [user?.photo_url]);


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
    if (!fullName.trim()) {
      errs.full_name = "Enter your full name.";
    }
    if (!cleanPhone || !/^\+?\d{10,13}$/.test(cleanPhone)) {
      errs.phone = "Enter a valid 10-digit mobile number.";
    }
    if (!pincode.trim() || !/^\d{6}$/.test(pincode.trim())) {
      errs.pincode = "Enter a valid 6-digit pincode.";
    }
    if (!cityId) {
      errs.city_id = "Select your state and city / village.";
    }
    if (!address.trim()) {
      errs.address = "Enter your address.";
    }
    if (Object.keys(errs).length > 0) {
      const firstKey = Object.keys(errs)[0];
      const firstMsg = errs[firstKey];
      setProfileErrors(errs);
      setProfileError(firstMsg);
      setProfilePopupOpen(true);
      const idMap: Record<string, string> = {
        full_name: "account-name",
        phone: "account-phone",
        address: "account-address",
      };
      window.setTimeout(() => {
        const targetEl = idMap[firstKey]
          ? document.getElementById(idMap[firstKey])
          : document.querySelector<HTMLElement>(".account-form input, .account-form select, .account-form textarea");
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
          targetEl.focus();
        }
      }, 60);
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
      if (hasBasicProfile(saved)) {
        showToast("Profile complete! Redirecting to Business Profile…", { tone: "success" });
        await refreshUser();
        navigate("/supplier/profile");
        return;
      }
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


  async function handlePhoto(file: File) {
    if (photoPending.current) return;

    setPhotoError("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      const msg = "Choose a JPG, PNG or WebP image.";
      setPhotoError(msg);
      showToast(msg, { tone: "error" });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      const msg = "Choose an image smaller than 2 MB.";
      setPhotoError(msg);
      showToast(msg, { tone: "error" });
      return;
    }

    photoPending.current = true;
    setPhotoBusy(true);

    try {
      const account = await uploadAccountPhoto(file);
      updateUserAndTokens(account);
      showToast("Profile photo updated.", { tone: "success" });
    } catch (requestError) {
      const msg =
        requestError instanceof Error
          ? requestError.message
          : "Could not upload your photo.";
      setPhotoError(msg);
      showToast(msg, { tone: "error" });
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
    <div className={settings ? "account-page account-settings-page" : "account-page"} style={panelTab ? {padding: 0} : settings ? {maxWidth: "920px"} : undefined}>
      <style>{`
        .account-page {
          width: 100%;
          max-width: 1200px;
          margin-inline: auto;
          padding: 4px clamp(16px, 3vw, 32px) clamp(16px, 3vw, 32px);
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
          margin-bottom: 4px;
        }

        .account-settings-page .account-page-header {
          position: relative;
          display: flex;
          align-items: center;
          min-height: 150px;
          padding: clamp(1.35rem, 4vw, 2.4rem);
          margin-bottom: 1.15rem;
          overflow: hidden;
          border: 1px solid color-mix(in srgb, var(--primary) 22%, var(--border));
          border-radius: 22px;
          background: linear-gradient(125deg, color-mix(in srgb, var(--primary) 12%, var(--surface)), var(--surface) 68%);
          box-shadow: var(--shadow);
        }

        .account-settings-page .account-page-header::after {
          position: absolute;
          right: -42px;
          top: -78px;
          width: 230px;
          height: 230px;
          border: 1px solid color-mix(in srgb, var(--primary) 18%, transparent);
          border-radius: 50%;
          box-shadow: 0 0 0 28px color-mix(in srgb, var(--primary) 5%, transparent), 0 0 0 58px color-mix(in srgb, var(--primary) 4%, transparent);
          content: "";
          pointer-events: none;
        }

        .settings-heading { position: relative; z-index: 1; }
        .settings-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: .45rem;
          margin-bottom: .55rem;
          color: var(--primary);
          font-size: .7rem;
          font-weight: 800;
          letter-spacing: .12em;
          text-transform: uppercase;
        }
        .settings-eyebrow::before { width: 7px; height: 7px; border-radius: 50%; background: currentColor; content: ""; }
        .account-settings-page .account-page-header h1 { font-size: clamp(1.8rem, 4vw, 2.45rem); letter-spacing: -.04em; }
        .account-settings-page .account-description { max-width: 42rem; font-size: .9rem; }
        .settings-header-badge {
          position: relative;
          z-index: 1;
          display: inline-flex;
          align-items: center;
          gap: .5rem;
          flex: 0 0 auto;
          padding: .62rem .85rem;
          border: 1px solid var(--border);
          border-radius: 999px;
          background: color-mix(in srgb, var(--surface) 88%, transparent);
          color: var(--text);
          font-size: .75rem;
          font-weight: 700;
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
          padding: clamp(1.25rem, 2.8vw, 1.9rem);
          border-radius: 14px;
          border: 1px solid var(--border);
          border-top: 3px solid var(--primary);
          background: linear-gradient(180deg, color-mix(in srgb, var(--soft) 28%, var(--surface)) 0%, var(--surface) 140px);
          box-shadow: 0 10px 30px rgba(18, 22, 33, 0.06);
          animation: settingsFadeIn 300ms cubic-bezier(.22, 1, .36, 1);
        }
        .account-panel h2 {
          padding-bottom: 0.45rem;
          border-bottom: 1px solid color-mix(in srgb, var(--primary) 15%, transparent);
          margin-bottom: 0.5rem;
        }
        .account-panel input:focus,
        .account-panel select:focus,
        .account-panel textarea:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 15%, transparent);
          outline: none;
        }
        @media (max-width: 40rem) {
          .account-panel { padding: 1rem; border-radius: 12px; }
          .account-grid { grid-template-columns: 1fr; }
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
          max-width: none;
          padding: 1.35rem 1.45rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow);
        }

        .account-settings-page .account-security-grid { gap: 1rem !important; }
        .account-settings-page .account-sec-stat { min-height: 112px; background: linear-gradient(145deg, var(--surface), var(--page)); }
        .account-settings-page .account-security { position: relative; overflow: hidden; }
        .account-settings-page .account-security h2 { letter-spacing: -.02em; }
        .account-settings-page .settings-action-card {
          position: relative;
          min-height: 170px;
          padding: 1.35rem 1.45rem !important;
          border-radius: 18px !important;
          background: linear-gradient(145deg, var(--surface), var(--page)) !important;
          box-shadow: var(--shadow);
          transition: transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease;
        }
        .account-settings-page .settings-action-card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px color-mix(in srgb, var(--text) 9%, transparent); }
        .account-settings-page .settings-action-card h3 { letter-spacing: -.02em; }
        .account-settings-page .settings-action-card p { max-width: 35rem; line-height: 1.65; }
        .account-settings-page .settings-action-card:last-child { background: linear-gradient(145deg, color-mix(in srgb, var(--error, #b42318) 5%, var(--surface)), var(--surface)) !important; }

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
            <div className={settings ? "settings-heading" : undefined}>
              {settings && <span className="settings-eyebrow">Your account</span>}
              <h1>{settings ? "Account settings" : "My account"}</h1>
              <p className="account-description">{settings ? `Manage your security and account preferences. Signed in as ${user.email}` : user.email}</p>
            </div>
            {settings && <span className="settings-header-badge" aria-label="Account is active">● <span>Account active</span></span>}
            {!settings && !profileLoading && !profileLoadError && !applying &&
              (!savedPersonal?.full_name?.trim() ||
                !savedPersonal?.phone?.trim() ||
                !savedPersonal?.state_id ||
                !savedPersonal?.city_id ||
                !savedPersonal?.pincode?.trim() ||
                !/^\d{6}$/.test(savedPersonal.pincode.trim()) ||
                !savedPersonal?.address?.trim()) && (
                <div
                  role="status"
                  style={{
                    flex: "1 1 320px",
                    padding: "0.85rem 1.15rem",
                    borderRadius: "12px",
                    border: "1px solid color-mix(in srgb, var(--primary) 35%, var(--border))",
                    borderLeft: "5px solid var(--primary)",
                    background: "color-mix(in srgb, var(--primary) 10%, var(--surface))",
                    boxShadow: "0 4px 14px rgba(18, 22, 33, 0.08)",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    fontSize: "0.92rem",
                    lineHeight: 1.45,
                  }}
                >
                  <span aria-hidden="true" style={{ fontSize: "1.2rem", flexShrink: 0 }}>ℹ️</span>
                  <div>
                    <strong style={{ color: "var(--primary-dark)" }}>For Business Profile: </strong>
                    <span style={{ color: "var(--text)", fontWeight: 500 }}>
                      First complete this profile. Once saved, you will be redirected to the Business Profile.
                    </span>
                  </div>
                </div>
              )}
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
              {tab === "profile" && !editingPersonal && profileReady && !checkingSupplier && (
                <div
                  className="account-panel"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    padding: "0.85rem 1.25rem",
                    background: "linear-gradient(120deg, var(--soft), var(--soft-gold))",
                  }}
                >
                  {supplierAccount ? (
                    <>
                      <span style={{ fontWeight: 600, fontSize: "0.92rem" }}>💼 Supplier workspace</span>
                      <Link
                        className="btn btn-primary btn-sm"
                        style={{ borderRadius: "999px" }}
                        to="/supplier/dashboard"
                        onClick={() => setPortalView("supplier")}
                      >
                        Open supplier dashboard →
                      </Link>
                    </>
                  ) : showApplication ? (
                    <>
                      <span style={{ fontWeight: 600, fontSize: "0.92rem" }}>Supplier application</span>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearchParams({ tab: "profile" })}>
                        Back to personal profile
                      </button>
                    </>
                  ) : applying && !complete ? (
                    <>
                      <span style={{ fontWeight: 600, fontSize: "0.92rem" }}>Complete your personal profile before applying as a supplier.</span>
                      <button type="button" className="btn btn-primary btn-sm" style={{ borderRadius: "999px" }} onClick={() => setEditingPersonal(true)}>
                        Complete profile
                      </button>
                    </>
                  ) : (
                    <>
                      <strong style={{ fontSize: "0.95rem" }}>{hasApplication ? "Supplier application" : "Offer your services on Event Karya"}</strong>
                      <button type="button" className="btn btn-primary btn-sm" style={{ borderRadius: "999px" }} onClick={startApplication}>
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
                  {showFirstTimeWelcome && createPortal(
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label="Welcome to Event Karya"
                      onClick={() => {
                        localStorage.removeItem("ek_first_time_welcome");
                        setShowFirstTimeWelcome(false);
                      }}
                      style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 9999,
                        background: "rgba(15, 23, 42, 0.65)",
                        display: "grid",
                        placeItems: "center",
                        padding: "1rem",
                      }}
                    >
                      <div
                        className="card"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          width: "min(92vw, 28rem)",
                          padding: "1.5rem",
                          borderRadius: "16px",
                          display: "grid",
                          gap: "0.85rem",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <h3 style={{ margin: 0, fontSize: "1.15rem", color: "var(--primary-dark)" }}>
                            🎉 Welcome to Event Karya!
                          </h3>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              localStorage.removeItem("ek_first_time_welcome");
                              setShowFirstTimeWelcome(false);
                            }}
                          >
                            ✕
                          </button>
                        </div>
                        <p className="ek-small" style={{ margin: 0, lineHeight: 1.55 }}>
                          Here&apos;s how to get started:
                        </p>
                        <ul style={{ margin: 0, paddingLeft: "1.15rem", display: "grid", gap: "0.4rem", fontSize: "0.88rem" }}>
                          <li><strong>1. Complete your profile:</strong> Fill in your name, phone, and city below.</li>
                          <li><strong>2. Plan an event:</strong> Browse verified vendors or build a custom package.</li>
                          <li><strong>3. Offering services?</strong> Apply as a supplier from your profile to list your business.</li>
                        </ul>
                        <div style={{ display: "flex", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              localStorage.removeItem("ek_first_time_welcome");
                              setShowFirstTimeWelcome(false);
                            }}
                          >
                            Got it, let&apos;s start!
                          </button>
                        </div>
                      </div>
                    </div>,
                    document.body,
                  )}
                  {(() => {
                    const checks = [
                      Boolean(savedPersonal?.full_name?.trim()),
                      Boolean(savedPersonal?.phone?.trim()),
                      Boolean(user.email?.trim()),
                      Boolean(savedPersonal?.state_id),
                      Boolean(savedPersonal?.city_id),
                      Boolean(savedPersonal?.pincode?.trim() && /^\d{6}$/.test(savedPersonal.pincode.trim())),
                      Boolean(savedPersonal?.address?.trim()),
                    ];
                    const doneCount = checks.filter(Boolean).length;
                    const pct = Math.round((doneCount / checks.length) * 100);
                    return (
                      <div
                        className="card"
                        style={{
                          padding: "0.9rem 1.1rem",
                          marginBottom: "1rem",
                          borderRadius: "14px",
                          background: "var(--page)",
                          display: "grid",
                          gap: "0.45rem",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.9rem" }}>
                          <strong>Profile completion</strong>
                          <strong style={{ color: pct === 100 ? "var(--success)" : "var(--primary)" }}>{pct}%</strong>
                        </div>
                        <div style={{ height: "7px", borderRadius: "999px", background: "var(--border)", overflow: "hidden" }}>
                          <div
                            style={{
                              height: "100%",
                              width: `${pct}%`,
                              background: pct === 100 ? "var(--success)" : "var(--primary)",
                              borderRadius: "999px",
                              transition: "width 240ms ease",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })()}
                  {applying && profileReady && !complete && (() => {
                    const missing: string[] = [];
                    if (!savedPersonal?.full_name?.trim()) missing.push("Full name");
                    if (!savedPersonal?.phone?.trim()) missing.push("Mobile number");
                    if (!savedPersonal?.state_id) missing.push("State");
                    if (!savedPersonal?.city_id) missing.push("City / Village");
                    if (!savedPersonal?.pincode?.trim() || !/^\d{6}$/.test(savedPersonal.pincode.trim())) missing.push("6-digit Pincode");
                    if (!savedPersonal?.address?.trim()) missing.push("Address");
                    return (
                      <div className="alert alert-info" role="status" style={{ display: "grid", gap: "0.35rem" }}>
                        <strong>Step 1 of 2 · Complete your profile to open the Supplier Form</strong>
                        <p style={{ margin: 0 }}>
                          {missing.length > 0
                            ? <>Please fill in: <strong>{missing.join(", ")}</strong> and click <strong>Save &amp; continue</strong>. Once saved, you will be taken straight to the Supplier Application form. (Profile photo is optional.)</>
                            : "Save your personal details below to continue to the Supplier Application form."}
                        </p>
                      </div>
                    );
                  })()}
                  <h2>Personal information</h2>
                  <p className="account-description">
                    Keep your contact details and location up to date.
                  </p>
                  {!profileLoading && !profileLoadError && !applying && (() => {
                    const missing: Array<{ label: string; selector: string }> = [];
                    if (!savedPersonal?.full_name?.trim()) missing.push({ label: "Full name", selector: "#account-name" });
                    if (!savedPersonal?.phone?.trim()) missing.push({ label: "Mobile number", selector: "#account-phone" });
                    if (!savedPersonal?.state_id) missing.push({ label: "State", selector: 'select[name="state"], select[id*="state" i], .location-fields select' });
                    if (!savedPersonal?.city_id) missing.push({ label: "City / Village", selector: 'input[name="city"], select[name="city"], input[id*="city" i], input[placeholder*="city" i]' });
                    if (!savedPersonal?.pincode?.trim() || !/^\d{6}$/.test(savedPersonal.pincode.trim())) missing.push({ label: "Pincode (6 digits)", selector: 'input[name="pincode"], input[id*="pincode" i], input[placeholder*="pincode" i], input[maxlength="6"]' });
                    if (!savedPersonal?.address?.trim()) missing.push({ label: "Address", selector: "#account-address" });
                    if (missing.length === 0) return null;
                    return (
                      <div
                        className="alert alert-warning"
                        role="status"
                        style={{ marginBottom: "1rem", fontSize: "0.88rem", display: "flex", flexWrap: "wrap", gap: "0.45rem", alignItems: "center" }}
                      >
                        <div style={{ flexBasis: "100%", fontWeight: 600, color: "var(--primary-dark)" }}>
                          For Business Profile, first complete this profile. Once saved, you will be redirected to the Business Profile.
                        </div>
                        <strong>Fields needed to complete:</strong>
                        {missing.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: "0.2rem 0.6rem", fontSize: "0.8rem", borderRadius: "999px" }}
                            onClick={() => {
                              setEditingPersonal(true);
                              setTimeout(() => {
                                const el = document.querySelector<HTMLElement>(item.selector);
                                if (el) {
                                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                                  el.focus();
                                }
                              }, 80);
                            }}
                          >
                            + {item.label}
                          </button>
                        ))}
                      </div>
                    );
                  })()}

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
                  ) : savedPersonal && !editingPersonal ? (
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
                          ["City", savedPersonal.city],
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
                              {photoBusy ? "Updating…" : "Upload photo (Optional)"}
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

                      {profilePopupOpen && Object.keys(profileErrors).length > 0 && createPortal(
                        <div
                          role="dialog"
                          aria-modal="true"
                          aria-label="Please complete required profile fields"
                          onClick={() => setProfilePopupOpen(false)}
                          style={{
                            position: "fixed",
                            inset: 0,
                            zIndex: 9999,
                            background: "rgba(15, 23, 42, 0.6)",
                            display: "grid",
                            placeItems: "center",
                            padding: "1rem",
                          }}
                        >
                          <div
                            className="card"
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              width: "min(92vw, 26rem)",
                              padding: "1.35rem",
                              borderRadius: "16px",
                              display: "grid",
                              gap: "0.85rem",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--error, #b42318)" }}>
                                Complete Required Fields
                              </h3>
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfilePopupOpen(false)}>✕</button>
                            </div>
                            <ul style={{ margin: 0, paddingLeft: "1.15rem", display: "grid", gap: "0.3rem", fontSize: "0.88rem", color: "var(--error, #b42318)" }}>
                              {Object.entries(profileErrors).map(([k, msg]) => {
                                const labels: Record<string, string> = {
                                  full_name: "Full Name",
                                  phone: "Mobile Number",
                                  pincode: "Pincode",
                                  city_id: "State / City",
                                  address: "Address",
                                };
                                return (
                                  <li key={k}>
                                    <strong>{labels[k] || k}:</strong> {msg}
                                  </li>
                                );
                              })}
                            </ul>
                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                              <button type="button" className="btn btn-primary btn-sm" onClick={() => setProfilePopupOpen(false)}>
                                Fix Now
                              </button>
                            </div>
                          </div>
                        </div>,
                        document.body,
                      )}
                      {!complete && <p className="account-description">Complete your name, mobile number, state, city, six-digit pincode and address, then save your profile.</p>}
                      <form
                        noValidate
                        className="account-form"
                        onSubmit={handleSaveProfile}
                        aria-busy={savingProfile}
                      >
                        <fieldset
                          className="account-fields"
                          disabled={savingProfile || photoBusy}
                          style={{ display: "grid", gap: "1rem" }}
                        >
                          <div
                            style={{
                              padding: "1.15rem",
                              borderRadius: "14px",
                              border: "1px solid color-mix(in srgb, var(--primary) 16%, var(--border))",
                              background: "var(--surface)",
                              display: "grid",
                              gap: "0.85rem",
                            }}
                          >
                            <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: "0.5rem" }}>
                              <strong style={{ fontSize: "0.98rem", color: "var(--primary-dark)" }}>1. Contact Information</strong>
                            </div>
                          <div className="account-grid">
                            <div className="account-field">
                              <label htmlFor="account-name">Full name *</label>
                              <input
                                id="account-name"
                                autoComplete="name"
                                aria-invalid={Boolean(profileErrors.full_name)}
                                value={fullName}
                                onChange={(event) => setFullName(event.target.value)}
                              />
                              {profileFieldError("full_name")}
                              {profileFieldError("first_name")}
                              {profileFieldError("last_name")}
                            </div>

                            <div className="account-field">
                              <label htmlFor="account-phone">Mobile number *</label>
                              <input
                                id="account-phone"
                                type="tel"
                                autoComplete="tel"
                                placeholder="+919876543210"
                                aria-invalid={Boolean(profileErrors.phone)}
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
                          </div>

                          <div
                            style={{
                              padding: "1.15rem",
                              borderRadius: "14px",
                              border: "1px solid color-mix(in srgb, var(--primary) 16%, var(--border))",
                              background: "var(--surface)",
                              display: "grid",
                              gap: "0.85rem",
                            }}
                          >
                            <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: "0.5rem" }}>
                              <strong style={{ fontSize: "0.98rem", color: "var(--primary-dark)" }}>2. Location &amp; Address</strong>
                            </div>
                          <LocationFields states={states} stateId={stateId} cityId={cityId}
                            cityName={savedPersonal?.city} pincode={pincode} onChecking={setPincodeLoading}
                            onChange={value => {
                              setPincode(value.pincode);
                              setStateId(value.stateId);
                              setCityId(value.cityId);
                            }} />
                          {profileFieldError("pincode")}
                          {profileFieldError("city_id")}

                          {locationError && (
                            <div className="account-stack">
                              <span className="account-error" role="alert">
                                {locationError}
                              </span>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => {
                                  setProfileAttempt(value => value + 1);
                                }}
                              >
                                Retry location options
                              </button>
                            </div>
                          )}

                          <hr style={{ border: 0, borderTop: "1px solid var(--border)", margin: "0.25rem 0" }} />

                          <div className="account-field">
                            <label htmlFor="account-address">Address *</label>
                            <textarea
                              id="account-address"
                              autoComplete="street-address"
                              rows={3}
                              placeholder="House / flat no., street, landmark…"
                              aria-invalid={Boolean(profileErrors.address)}
                              value={address}
                              onChange={(event) => setAddress(event.target.value)}
                            />
                            {profileFieldError("address")}
                          </div>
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
                  <div style={{ marginTop: "1rem", display: "flex", justifyContent: "flex-end" }}>
                    <Link className="btn btn-secondary btn-sm" to="/account/settings">
                      ⚙️ Account Settings →
                    </Link>
                  </div>
                </section>
              )}

              {accountActionMode && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label={accountActionMode === "deactivate" ? "Deactivate Account" : "Delete Account"}
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9999,
                    background: "rgba(15, 23, 42, 0.65)",
                    display: "grid",
                    placeItems: "center",
                    padding: "1rem",
                  }}
                >
                  <div className="card" style={{ width: "min(92vw, 28rem)", padding: "1.35rem", display: "grid", gap: "0.85rem", borderRadius: "16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 style={{ margin: 0 }}>
                        {accountActionMode === "deactivate" ? "Deactivate Account" : "Delete Account (7-Day Soft Delete)"}
                      </h3>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={accountActionBusy}
                        onClick={() => setAccountActionMode(null)}
                      >
                        ✕
                      </button>
                    </div>

                    {accountActionStep === "confirm" ? (
                      <>
                        <p className="ek-small" style={{ margin: 0, lineHeight: 1.55 }}>
                          {accountActionMode === "deactivate"
                            ? "Your account and listings will be hidden. You can reactivate your account anytime simply by logging back in."
                            : "Your account will be scheduled for permanent deletion in 7 days. Logging back in before 7 days will automatically cancel the deletion."}
                        </p>
                        {accountActionError && <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{accountActionError}</p>}
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                          <button type="button" className="btn btn-secondary btn-sm" disabled={accountActionBusy} onClick={() => setAccountActionMode(null)}>
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={accountActionBusy}
                            onClick={async () => {
                              setAccountActionBusy(true);
                              setAccountActionError("");
                              try {
                                if (accountActionMode === "deactivate") {
                                  await sendDeactivateAccountOtp();
                                } else {
                                  await sendDeleteAccountOtp();
                                }
                                setAccountActionStep("otp");
                                setAccountOtpCooldown(60);
                                showToast("OTP sent to your email.", { tone: "success" });
                              } catch (err) {
                                setAccountActionError(err instanceof Error ? err.message : "Could not send OTP.");
                              } finally {
                                setAccountActionBusy(false);
                              }
                            }}
                          >
                            {accountActionBusy ? "Sending OTP…" : "Send Email OTP"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="ek-small text-muted" style={{ margin: 0 }}>
                          Enter the OTP sent to your email to confirm.
                        </p>
                        <label className="field">
                          <span>Email OTP *</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="Enter OTP"
                            value={accountActionOtp}
                            onChange={(e) => setAccountActionOtp(e.target.value)}
                          />
                        </label>
                        {accountActionError && <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{accountActionError}</p>}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={accountActionBusy || accountOtpCooldown > 0}
                            onClick={async () => {
                              setAccountActionBusy(true);
                              setAccountActionError("");
                              try {
                                if (accountActionMode === "deactivate") {
                                  await sendDeactivateAccountOtp();
                                } else {
                                  await sendDeleteAccountOtp();
                                }
                                setAccountOtpCooldown(60);
                                showToast("OTP sent to your email.", { tone: "success" });
                              } catch (err) {
                                setAccountActionError(err instanceof Error ? err.message : "Could not resend OTP.");
                              } finally {
                                setAccountActionBusy(false);
                              }
                            }}
                          >
                            {accountOtpCooldown > 0 ? `Resend OTP (${accountOtpCooldown}s)` : "Resend OTP"}
                          </button>
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <button type="button" className="btn btn-secondary btn-sm" disabled={accountActionBusy} onClick={() => setAccountActionMode(null)}>
                              Cancel
                            </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{
                              background: accountActionMode === "delete" ? "var(--error, #b42318)" : "var(--primary)",
                              color: "#fff",
                            }}
                            disabled={accountActionBusy || !accountActionOtp.trim()}
                            onClick={async () => {
                              setAccountActionBusy(true);
                              setAccountActionError("");
                              try {
                                if (accountActionMode === "deactivate") {
                                  await confirmDeactivateAccount(accountActionOtp.trim());
                                  localStorage.removeItem("ek_pending_deletion_at");
                                  await logout();
                                  showToast("Your account has been deactivated. Log in anytime to reactivate.", { tone: "info" });
                                  navigate("/login", {
                                    replace: true,
                                    state: { notice: "Your account has been deactivated. Log in anytime to reactivate." },
                                  });
                                } else {
                                  const res = await confirmDeleteAccount(accountActionOtp.trim());
                                  const scheduledAt = res?.deletion_scheduled_at || new Date(Date.now() + 7 * 86400000).toISOString();
                                  const userEmail = user?.email ?? "";
                                  localStorage.setItem("ek_pending_deletion_at", scheduledAt);
                                  await logout();
                                  showToast("Account scheduled for permanent deletion in 7 days. Log in before then to cancel.", { tone: "info" });
                                  navigate("/activate-account", {
                                    replace: true,
                                    state: {
                                      email: userEmail,
                                      message: res?.message || "Your account is scheduled for permanent deletion in 7 days. Log in before then to cancel.",
                                      deletion_scheduled_at: scheduledAt,
                                    },
                                  });
                                }
                              } catch (err) {
                                setAccountActionError(err instanceof Error ? err.message : "Invalid or expired OTP.");
                              } finally {
                                setAccountActionBusy(false);
                              }
                            }}
                          >
                            {accountActionBusy ? "Confirming…" : accountActionMode === "deactivate" ? "Confirm Deactivate" : "Confirm Delete"}
                          </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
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
                              style={{ position: "relative", padding: 0, overflow: "visible", borderRadius: "14px", display: "grid", gridTemplateRows: "auto 1fr" }}
                            >
                              <div
                                style={{ position: "absolute", top: "0.75rem", right: "0.75rem", zIndex: 10 }}
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  aria-label={`Options for ${listing.title}`}
                                  aria-expanded={openSavedMenuId === listing.id}
                                  onClick={() => setOpenSavedMenuId(openSavedMenuId === listing.id ? null : listing.id)}
                                  style={{
                                    width: "2rem",
                                    height: "2rem",
                                    borderRadius: "999px",
                                    border: "1px solid var(--border)",
                                    background: "var(--surface)",
                                    color: "var(--text)",
                                    display: "grid",
                                    placeItems: "center",
                                    cursor: "pointer",
                                    fontSize: "1.1rem",
                                    lineHeight: 1,
                                    boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                                  }}
                                >
                                  ⋮
                                </button>
                                {openSavedMenuId === listing.id && (
                                  <div
                                    role="menu"
                                    className="account-saved-menu"
                                    style={{
                                      position: "absolute",
                                      top: "2.2rem",
                                      right: 0,
                                      minWidth: "9.5rem",
                                      background: "var(--surface)",
                                      border: "1px solid var(--border)",
                                      borderRadius: "10px",
                                      boxShadow: "0 10px 24px rgba(0,0,0,0.12)",
                                      padding: "0.3rem",
                                      display: "grid",
                                      gap: "0.15rem",
                                      fontSize: "0.85rem",
                                      zIndex: 20,
                                    }}
                                  >
                                    <CompareToggle listing={listing} />
                                    <style>{`
                                      .account-saved-menu .btn {
                                        min-height: 28px;
                                        padding: 0.2rem 0.5rem;
                                        font-size: 0.8rem;
                                        width: 100%;
                                        justify-content: flex-start;
                                      }
                                    `}</style>
                                    <Link
                                      className="btn btn-ghost btn-sm"
                                      style={{ justifyContent: "flex-start", minHeight: "30px", padding: "0.25rem 0.5rem" }}
                                      to={`/services/${listing.id}`}
                                      onClick={() => setOpenSavedMenuId(null)}
                                    >
                                      View details
                                    </Link>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      style={{ justifyContent: "flex-start", minHeight: "30px", padding: "0.25rem 0.5rem", color: "var(--error, #b42318)" }}
                                      aria-label={`Remove ${listing.title} from saved services`}
                                      onClick={() => {
                                        setOpenSavedMenuId(null);
                                        toggleShortlist(
                                          listing.id,
                                          listing.business_name,
                                        );
                                      }}
                                    >
                                      Remove
                                    </button>
                                  </div>
                                )}
                              </div>
                              {listing.cover?.file_url && (
                                <div style={{ aspectRatio: "16 / 10", overflow: "hidden", background: "var(--soft)" }}>
                                  <img
                                    src={listing.cover.file_url}
                                    alt={listing.title}
                                    loading="lazy"
                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                  />
                                </div>
                              )}
                              <div style={{ padding: "1rem", display: "grid", gap: "0.55rem", alignContent: "space-between" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem", paddingRight: "2.5rem" }}>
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

                              <strong style={{ color: "var(--primary)", fontSize: "1.08rem" }}>
                                {formatINR(listing.price)}{" "}
                                {formatPriceUnit(listing.price_unit)}
                              </strong>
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
                <section className="account-panel account-security-grid" style={{ display: "grid", gap: "1.15rem" }}>
                  <div
                    className="account-security-cards"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))",
                      gap: "0.85rem",
                    }}
                  >
                    <div className="account-sec-stat" style={{ display: "grid", gap: "0.35rem", alignContent: "center", minHeight: 0, padding: "0.9rem 1.1rem", borderRadius: "14px", background: "var(--page)", border: "1px solid var(--border)" }}>
                      <span className="ek-caption text-muted">Account status</span>
                      <strong style={{ color: "var(--success)", fontSize: "0.96rem" }}>✓ Active &amp; Verified</strong>
                    </div>
                    <div className="account-sec-stat" style={{ display: "grid", gap: "0.35rem", alignContent: "center", minHeight: 0, padding: "0.9rem 1.1rem", borderRadius: "14px", background: "var(--page)", border: "1px solid var(--border)" }}>
                      <span className="ek-caption text-muted">Signed in email</span>
                      <strong style={{ overflowWrap: "anywhere", fontSize: "0.94rem" }}>{user.email}</strong>
                    </div>
                    <div className="account-sec-stat" style={{ display: "grid", gap: "0.45rem", alignContent: "center", minHeight: 0, padding: "0.9rem 1.1rem", borderRadius: "14px", background: "var(--page)", border: "1px solid var(--border)" }}>
                      <span className="ek-caption text-muted">Quick actions</span>
                      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                        <Link className="btn btn-secondary btn-sm" style={{ minHeight: "32px", padding: "0.3rem 0.7rem", whiteSpace: "nowrap" }} to="/account/profile">Edit profile</Link>
                        <Link className="btn btn-secondary btn-sm" style={{ minHeight: "32px", padding: "0.3rem 0.7rem", whiteSpace: "nowrap" }} to="/contact">Support</Link>
                      </div>
                    </div>
                  </div>

                  <div
                    className="account-security"
                    style={{
                      position: "relative",
                      zIndex: 20,
                      overflow: "visible",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.85rem",
                      padding: "1.25rem 1.35rem",
                      borderRadius: "16px",
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: "2.5rem",
                          height: "2.5rem",
                          borderRadius: "12px",
                          background: "var(--soft)",
                          color: "var(--primary)",
                          display: "grid",
                          placeItems: "center",
                          fontSize: "1.15rem",
                          flexShrink: 0,
                        }}
                      >
                        🎨
                      </span>
                      <div>
                        <h2 style={{ margin: "0 0 0.2rem", fontSize: "1.08rem" }}>Website color theme</h2>
                        <p className="account-description" style={{ margin: 0 }}>
                          Choose a color palette for the website.
                        </p>
                      </div>
                    </div>
                    <ThemeSwitcher />
                  </div>

                  <div
                    className="account-security"
                    style={{
                      padding: "1.25rem 1.35rem",
                      borderRadius: "16px",
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: "2.5rem",
                            height: "2.5rem",
                            borderRadius: "12px",
                            background: "var(--soft)",
                            color: "var(--primary)",
                            display: "grid",
                            placeItems: "center",
                            fontSize: "1.15rem",
                            flexShrink: 0,
                          }}
                        >
                          🔒
                        </span>
                        <div>
                          <h2 style={{ margin: "0 0 0.2rem", fontSize: "1.08rem" }}>Change password</h2>
                          <p className="account-description" style={{ margin: 0 }}>
                            Choose a strong password. After updating it, you’ll sign in again.
                          </p>
                        </div>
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

              {settings && (
                <div
                  style={{
                    marginTop: "1rem",
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
                    gap: "1rem",
                  }}
                >
                  <section
                    className="card settings-action-card"
                    data-settings-card="deactivate"
                    style={{
                      padding: "1.25rem 1.35rem",
                      borderRadius: "16px",
                      borderColor: "var(--border)",
                      display: "grid",
                      gap: "0.75rem",
                      alignContent: "space-between",
                    }}
                  >
                    <div>
                      <h3 style={{ margin: "0 0 0.3rem", fontSize: "1.02rem" }}>Deactivate Account</h3>
                      <p className="text-muted ek-small" style={{ margin: 0 }}>
                        Temporarily pause your account. Your profile and listings will be hidden until you reactivate with email OTP.
                      </p>
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ whiteSpace: "nowrap" }}
                        onClick={() => {
                          setAccountActionMode("deactivate");
                          setAccountActionStep("confirm");
                          setAccountActionOtp("");
                          setAccountActionError("");
                        }}
                      >
                        Deactivate Account
                      </button>
                    </div>
                  </section>

                  <section
                    className="card settings-action-card"
                    data-settings-card="delete"
                    style={{
                      padding: "1.25rem 1.35rem",
                      borderRadius: "16px",
                      borderColor: "color-mix(in srgb, var(--error, #b42318) 28%, var(--border))",
                      background: "linear-gradient(180deg, color-mix(in srgb, var(--error, #b42318) 4%, var(--surface)) 0%, var(--surface) 100%)",
                      display: "grid",
                      gap: "0.75rem",
                      alignContent: "space-between",
                    }}
                  >
                    <div>
                      <h3 style={{ margin: "0 0 0.3rem", fontSize: "1.02rem", color: "var(--error, #b42318)" }}>Delete Account</h3>
                      <p className="text-muted ek-small" style={{ margin: 0 }}>
                        Schedule permanent deletion after 7 days. Requires email OTP verification.
                      </p>
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: "var(--error, #b42318)",
                          color: "#fff",
                          borderColor: "var(--error, #b42318)",
                          whiteSpace: "nowrap",
                        }}
                        onClick={() => {
                          setAccountActionMode("delete");
                          setAccountActionStep("confirm");
                          setAccountActionOtp("");
                          setAccountActionError("");
                        }}
                      >
                        Delete Account
                      </button>
                    </div>
                  </section>
                </div>
              )}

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
