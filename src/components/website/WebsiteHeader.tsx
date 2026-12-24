import LocationFields from "./LocationFields";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { VenueBusinesses } from "./VenueBusinesses";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import {
  fetchBrowseCategories,
  fetchStates,
  getUnreadNotificationCount,
  type CategoryItem,
  type StateItem,
} from "../../api/platform";
import { useAuth } from "../../context/AuthContext";
import { LANGUAGE_LABELS, useLanguage, type AppLanguage } from "../../context/LanguageContext";
import { usePackage } from "../../context/PackageContext";
import { isVenueCategory, VENUE_SEARCH_TYPES } from "../../lib/venue";



const FALLBACK_VENDOR_LABELS = [
  "Photographers",
  "Makeup Artists",
  "Decorators",
  "Caterers",
  "DJ & Entertainment",
  "Wedding Planners",
];

type MegaKey = "venues" | "vendors";

const drawerIcons = {
  switch: "M3 7h17l-4-4M21 17H4l4 4",
  logout: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  settings: "M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  profile: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  venue: "M3 21h18M5 21V9l7-6 7 6v12M10 21v-6h4v6",
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  plan: "M7 3h10v4H7zM7 5H4v16h16V5h-3M8 12h8M8 16h6",
  invite: "M2 5h20v14H2zM2 5l10 8L22 5",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  saved: "M20.8 5.7a5 5 0 0 0-7.1 0L12 7.4l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.2a5 5 0 0 0 0-7.1Z",
  info: "M12 11v5M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
};

function DrawerIcon({ name }: { name: keyof typeof drawerIcons }) {
  return (
    <span className="ek-drawer-icon" aria-hidden="true">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={drawerIcons[name]} />
      </svg>
    </span>
  );
}

export function WebsiteHeader() {
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const headerRef = useRef<HTMLElement>(null);
  const topbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    const topbar = topbarRef.current;
    if (!header || !topbar) return;

    // Let the utility strip scroll past the viewport before the navbar sticks.
    const observer = new ResizeObserver(() => {
      header.style.top = `-${topbar.getBoundingClientRect().height}px`;
    });
    observer.observe(topbar, { box: "border-box" });
    return () => observer.disconnect();
  }, []);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuDialogRef = useRef<HTMLDialogElement>(null);

  const {
    user,
    isApprovedSupplier: isSupplierAccount,
    portalView,
    setPortalView,
    location: siteLocation,
    setLocation: setSiteLocation,
    openWelcome,
    logout,
  } = useAuth();
  const { shortlistIds } = usePackage();
  const { lang, setLang, t } = useLanguage();
  const inWorkspace = !routerLocation.state?.standalone &&
    (/^\/(customer|supplier)\//.test(routerLocation.pathname) ||
      (routerLocation.pathname === "/package-builder" && !routerLocation.state?.standaloneBuilder));
  const navbarState = inWorkspace ? undefined : { standalone: true };
  const currentPath = `${routerLocation.pathname}${routerLocation.search}`;

  const [scrolled, setScrolled] = useState(false);
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [openAccountPath, setOpenAccountPath] = useState<string | null>(null);
  const [openLocationPath, setOpenLocationPath] = useState<string | null>(null);
  const [openSearchPath, setOpenSearchPath] = useState<string | null>(null);
  const [openMega, setOpenMega] = useState<{ path: string; key: MegaKey } | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [notificationRefresh, setNotificationRefresh] = useState(0);


  const [states, setStates] = useState<StateItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [notificationCount, setNotificationCount] = useState<{ key: string; supplier: number; customer: number }>();

  const menuOpen = openMenuPath === currentPath;
  const accountOpen = openAccountPath === currentPath;
  const locationOpen = openLocationPath === currentPath;
  const searchOpen = openSearchPath === currentPath;
  useEffect(() => {
    const dialog = searchDialog.current;
    const header = headerRef.current;
    if (!dialog || !header) return;
    if (searchOpen) {
      const positionSearch = () => {
        dialog.style.setProperty("--nav-bottom", header.getBoundingClientRect().bottom + "px");
      };
      positionSearch();
      const observer = new ResizeObserver(positionSearch);
      observer.observe(header);
      dialog.showModal();
      searchInputRef.current?.focus();
      return () => observer.disconnect();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [searchOpen]);

  const searchTrigger = (
  <button
    type="button"
    className="ek-wmg-icon-btn ek-wmg-tile ek-wmg-search-btn"
    aria-label="Search vendors"
    aria-expanded={searchOpen}
    aria-haspopup="dialog"
    aria-controls="vendor-search"
    onClick={() => {
      closeMenus();
      setOpenSearchPath(currentPath);
    }}
  >
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
    <span className="ek-wmg-btn-label">Search</span>
  </button>
  );

  const megaKey: MegaKey | null =
    openMega && openMega.path === currentPath ? openMega.key : null;

  useEffect(() => {
    const dialog = menuDialogRef.current;
    if (!dialog) return;

    const mobile = window.matchMedia("(max-width: 59.99rem)");
    function syncDrawer() {
      if (menuOpen && mobile.matches && !dialog?.open) dialog?.showModal();
      if ((!menuOpen || !mobile.matches) && dialog?.open) dialog.close();
    }
    syncDrawer();
    mobile.addEventListener("change", syncDrawer);
    return () => mobile.removeEventListener("change", syncDrawer);
  }, [menuOpen]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setOpenAccountPath(null);
        setOpenLocationPath(null);
        setOpenSearchPath(null);
        setOpenMega(null);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    let active = true;
    fetchStates()
      .then((res) => {
        if (active && Array.isArray(res)) setStates(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchBrowseCategories({
      state_id: siteLocation.state_id,
      city_id: siteLocation.city_id,
    })
      .then((res) => {
        if (active && Array.isArray(res)) setCategories(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [siteLocation.state_id, siteLocation.city_id]);


  function closeMenus() {
    setOpenMenuPath(null);
    setOpenAccountPath(null);
    setOpenLocationPath(null);
    setOpenSearchPath(null);
    setOpenMega(null);
  }

  async function handleLogout() {
    closeMenus();
    await logout();
    navigate("/");
  }

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const term = searchTerm.trim();
    closeMenus();
    navigate(term ? `/services?q=${encodeURIComponent(term)}` : "/services");
    setSearchTerm("");
  }

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.email ||
    "Account";


  const effectivePortal =
    isSupplierAccount && portalView === "supplier" ? "supplier" : "customer";

  const dashboardRoute =
    effectivePortal === "supplier" ? "/supplier/dashboard" : "/customer/dashboard";

  const venueBase = "/venues";
  const venueLink = (q: string) => `/venues?search=${encodeURIComponent(q)}`;

  const vendorCategories = categories.filter((category) => !isVenueCategory(category.name));

  const portalLinks: Array<{ label: string; to: string; icon: keyof typeof drawerIcons; hint: string }> = [
    { label: "Dashboard", to: dashboardRoute, icon: "dashboard", hint: "See recent activity and next steps" },
    ...(effectivePortal === "supplier" ? [
      { label: "Leads & quotes", to: "/supplier/leads", icon: "plan" as const, hint: "Review enquiries and send quotes" },
      { label: "My listings", to: "/supplier/listings", icon: "venue" as const, hint: "Manage services, photos and prices" },
    ] : [
      { label: "Compare suppliers", to: "/compare", icon: "search" as const, hint: "Review your selections by category" },
      { label: "Saved suppliers", to: "/customer/saved", icon: "saved" as const, hint: "Revisit your shortlist" },
    ]),
    { label: "Settings", to: "/account/settings", icon: "settings", hint: "Manage password and account access" },
  ];

  function switchWorkspace() {
    const next = effectivePortal === "supplier" ? "customer" : "supplier";
    setPortalView(next);
    closeMenus();
    navigate(next === "supplier" ? "/supplier/dashboard" : "/customer/dashboard");
  }

  const notificationAccount = user ? `${user.id}:${isSupplierAccount}` : "";
  const counts = notificationCount?.key === notificationAccount ? notificationCount : undefined;
  const unreadCount = (counts?.customer ?? 0) + (counts?.supplier ?? 0);
  const inbox = !counts || counts[effectivePortal] || !unreadCount
    ? effectivePortal : counts.supplier ? "supplier" : "customer";
  const notificationPath = `/${inbox}/notifications`;

  useEffect(() => {
    if (!notificationAccount) return;
    let active = true;
    let request = 0;

    async function refreshUnread() {
      if (document.visibilityState === "hidden") return;
      const version = ++request;
      try {
        const [customer, supplier] = await Promise.allSettled([
          getUnreadNotificationCount("customer"),
          isSupplierAccount ? getUnreadNotificationCount("supplier") : Promise.resolve({ unread_count: 0 }),
        ]);
        if (active && version === request) {
          setNotificationCount(previous => ({
            key: notificationAccount,
            customer: customer.status === "fulfilled" ? customer.value.unread_count : previous?.key === notificationAccount ? previous.customer : 0,
            supplier: supplier.status === "fulfilled" ? supplier.value.unread_count : previous?.key === notificationAccount ? previous.supplier : 0,
          }));
        }
      } catch {
        // Keep the last known count while the connection is unavailable.
      }
    }

    void refreshUnread();
    const timer = window.setInterval(refreshUnread, 30_000);
    window.addEventListener("focus", refreshUnread);
    document.addEventListener("visibilitychange", refreshUnread);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshUnread);
      document.removeEventListener("visibilitychange", refreshUnread);
    };
  }, [notificationAccount, isSupplierAccount, notificationRefresh]);

  useEffect(() => {
    if (!notificationAccount) return;
    function refreshBadge() {
      setNotificationRefresh((value) => value + 1);
    }
    window.addEventListener("website-notifications-updated", refreshBadge);
    return () => window.removeEventListener("website-notifications-updated", refreshBadge);
  }, [notificationAccount]);

  const favouritesLink = shortlistIds.length > 0 && (
    <Link
      to="/customer/saved" state={navbarState}
      className="ek-wmg-icon-btn ek-wmg-tile ek-wmg-shortlist-btn"
      aria-label={`${shortlistIds.length} shortlisted vendors`}
      title="Shortlisted vendors"
      onClick={closeMenus}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
      <span className="ek-wmg-btn-label">Saved</span>
      <span className="ek-bell-badge" aria-hidden="true">{shortlistIds.length > 99 ? "99+" : shortlistIds.length}</span>
    </Link>
  );

  const notificationBell = (
    <Link className="ek-wmg-icon-btn ek-wmg-tile ek-wmg-bell-btn"
      state={navbarState} to={user ? notificationPath : "/login?redirect=/customer/notifications"}
      aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      onClick={closeMenus}>
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      <span className="ek-wmg-btn-label">Alerts</span>
      {unreadCount > 0 && (
        <span className="ek-bell-badge" aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>
      )}
    </Link>
  );

  const drawerLinks: { label: string; to: string; icon: keyof typeof drawerIcons; count?: number }[] = [
    { label: "Venues", to: venueBase, icon: "venue" },
    { label: "Find vendors", to: "/services", icon: "search" },
    { label: "Packages", to: "/package-builder", icon: "plan" },
    { label: "Plans", to: "/subscription-plans", icon: "plan" },
    { label: "E-invite", to: "/invitations", icon: "invite" },
    { label: "Compare suppliers", to: "/compare", icon: "search" },
    ...(user ? [
      { label: "Saved suppliers", to: "/customer/saved", icon: "saved" as const, count: shortlistIds.length },
      { label: "Notifications", to: notificationPath, icon: "bell" as const, count: unreadCount },
    ] : []),
    ...(user ? [{ label: "Settings", to: "/account/settings", icon: "settings" as const }] : []),
    { label: "About Event Karya", to: "/about", icon: "info" },
    { label: "Contact us", to: "/contact", icon: "info" },
  ];

  const locationLabel = siteLocation.city_name
    ? siteLocation.city_name
    : siteLocation.state_name || "All Cities";

  function applyLocation() {
    setOpenLocationPath(null);
    if (routerLocation.pathname !== "/services" && routerLocation.pathname !== "/venues") return;
    const params = new URLSearchParams(routerLocation.search);
    params.delete("state_id");
    params.delete("city_id");
    params.delete("page");
    const filters = params.toString();
    navigate(`${routerLocation.pathname}${filters ? `?${filters}` : ""}`, { replace: true });
  }

  function toggleMega(key: MegaKey) {
    setOpenMega(megaKey === key ? null : { path: currentPath, key });
  }

  return (
    <header
      ref={headerRef}
      className="ek-wmg-header"
      data-scrolled={scrolled}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeMenus();
      }}
    >
      <style>{`
        @keyframes ekHeaderSlideDown {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes ekLogoFade {
          from { opacity: 0; transform: scale(0.96); }
          to { opacity: 1; transform: scale(1); }
        }
        .ek-wmg-header {
          position: sticky;
          top: 0;
          z-index: 45;
          width: 100%;
          animation: ekHeaderSlideDown 360ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
          transition: box-shadow 180ms ease-out;
        }
        .ek-wmg-brand {
          animation: ekLogoFade 420ms cubic-bezier(0.22, 1, 0.36, 1) 80ms backwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-wmg-header, .ek-wmg-brand { animation: none; }
        }
        .ek-wmg-header[data-scrolled="true"] {
          box-shadow: 0 8px 26px rgba(15, 23, 42, 0.16);
        }
        .ek-wmg-header *, .ek-wmg-header *::before, .ek-wmg-header *::after {
          box-sizing: border-box;
        }

        /* Top utility strip */
        .ek-wmg-topbar {
          background: var(--header-top-bg, var(--plum-dark));
          color: rgba(255, 255, 255, 0.94);
          font-size: 0.78rem;
          font-weight: 500;
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        }
        .ek-wmg-topbar-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          min-height: 2.25rem;
          padding-block: 0.25rem;
        }
        .ek-wmg-top-left {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          min-width: 0;
        }
        .ek-wmg-tagline {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          opacity: 0.9;
        }
        .ek-wmg-city-trigger {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.22rem 0.65rem;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.24);
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }
        .ek-wmg-city-trigger:hover {
          background: rgba(255, 255, 255, 0.22);
        }
        .ek-wmg-top-right {
          display: flex;
          align-items: center;
          gap: 1.15rem;
          flex-shrink: 0;
        }
        .ek-wmg-top-link {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          color: rgba(255, 255, 255, 0.94);
          text-decoration: none;
          font-weight: 600;
          white-space: nowrap;
        }
        .ek-wmg-top-link:hover {
          color: var(--header-highlight, #b9ffea);
          text-decoration: underline;
          text-underline-offset: 0.2em;
        }

        /* Tier 2: Signature Main Colored Navigation Bar */
        .ek-wmg-mainbar {
          background: var(--header-bg, var(--primary));
          color: #ffffff;
        }
        .ek-wmg-main-inner {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          min-height: 3.85rem;
          padding-block: 0.4rem;
        }

        .ek-wmg-brand {
          display: inline-flex;
          align-items: center;
          gap: 0.55rem;
          text-decoration: none;
          flex-shrink: 0;
          color: #ffffff;
        }
        .ek-wmg-brand-emblem {
          width: 52px;
          height: 42px;
          border-radius: 8px;
          background: #ffffff;
          overflow: hidden;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.14);
        }
        .ek-wmg-brand-emblem img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 50% 34%;
          transform: scale(2.75);
          transform-origin: 50% 36%;
        }
        .ek-wmg-wordmark {
          font-family: var(--font-display);
          font-size: 1.2rem;
          font-weight: 800;
          color: #ffffff;
          letter-spacing: -0.01em;
          white-space: nowrap;
        }

        .ek-wmg-mobile-actions {
          display: none;
          align-items: center;
          gap: 0.45rem;
          flex-shrink: 0;
        }

        .ek-wmg-nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex: 1;
          min-width: 0;
          gap: 1rem;
        }

        .ek-wmg-links {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.25rem 1.25rem;
          min-width: 0;
        }
        .ek-wmg-item {
          position: relative;
          display: inline-flex;
          align-items: center;
        }
        .ek-wmg-link {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          min-height: 2.5rem;
          padding: 0.35rem 0.4rem;
          border-bottom: 2px solid transparent;
          color: #ffffff;
          font-size: 18px;
          font-weight: 500;
          text-decoration: none;
          white-space: nowrap;
          transition: background-color 140ms ease, border-color 140ms ease;
        }
        .ek-wmg-item:hover .ek-wmg-link, .ek-wmg-link:focus-visible {
          background-color: rgb(255 255 255 / 9%);
          color: #ffffff;
          border-bottom-color: rgb(255 255 255 / 60%);
          border-radius: .4rem .4rem 0 0;
        }
        .ek-wmg-link[aria-current="page"] {
          color: var(--header-highlight, #b9ffea);
          opacity: 1;
          border-bottom-color: var(--header-highlight, #b9ffea);
        }
        .ek-wmg-caret {
          border: 0;
          background: transparent;
          color: rgba(255, 255, 255, 0.88);
          font-size: 0.72rem;
          padding: 0.35rem 0.25rem;
          cursor: pointer;
          min-height: 2.25rem;
        }
        .ek-wmg-caret:is(:hover, :focus-visible, [aria-expanded="true"]) {
          background: rgba(255, 255, 255, 0.14);
          border-radius: 6px;
          color: #ffffff;
        }


        /* Mega Menu */
        .ek-wmg-mega {
          position: absolute;
          top: 100%;
          left: 0;
          z-index: 80;
          min-width: min(31rem, 90vw);
          display: grid;
          grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
          gap: 1.15rem;
          padding: 1.1rem 1.25rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          box-shadow: var(--shadow-hover);
        }
        .ek-wmg-mega[hidden] { display: none; }
        .ek-wmg-mega-title {
          margin: 0 0 0.5rem;
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.07em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ek-wmg-mega-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.15rem 0.75rem;
        }
        .ek-wmg-mega-list a {
          padding: 0.38rem 0.5rem;
          border-radius: 8px;
          font-size: 0.85rem;
          font-weight: 600;
          color: var(--text);
          text-decoration: none;
        }
        .ek-wmg-mega-list a:hover {
          background: var(--soft);
          color: var(--primary);
        }
        .ek-wmg-mega-promo {
          display: grid;
          gap: 0.5rem;
          align-content: center;
          padding: 0.95rem;
          border-radius: 12px;
          background: linear-gradient(155deg, var(--soft) 0%, var(--soft-gold) 100%);
          border: 1px solid var(--border);
        }
        .ek-wmg-mega-promo strong { font-size: 0.96rem; color: var(--text); }
        .ek-wmg-mega-promo p { margin: 0; font-size: 0.8rem; line-height: 1.5; color: var(--muted); }

        /* Right Side Utilities */
        .ek-wmg-utils {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 0.45rem;
          flex-shrink: 0;
        }
        .ek-wmg-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.35rem;
          min-height: 2.3rem;
          padding: 0 0.72rem;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.25);
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
          white-space: nowrap;
        }
        .ek-wmg-icon-btn:is(:hover, [aria-expanded="true"]) {
          background: rgb(255 255 255 / 16%);
          border-color: var(--header-highlight, #b9ffea);
          color: var(--header-highlight, #b9ffea);
        }
        .ek-wmg-header :is(.ek-wmg-top-link, .ek-wmg-city-trigger, .ek-theme-trigger, .ek-wmg-link, .ek-wmg-caret, .ek-wmg-icon-btn, .ek-wmg-login-btn):focus-visible {
          outline: 2px solid var(--header-highlight, #b9ffea);
          outline-offset: 3px;
        }
        .ek-wmg-login-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.3rem;
          padding: 0 1.05rem;
          border-radius: 999px;
          border: 0;
          background: #ffffff;
          color: var(--plum-dark);
          font-size: 0.84rem;
          font-weight: 700;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
        }
        .ek-wmg-login-btn:is(:hover, [aria-expanded="true"]) {
          background: var(--soft-gold);
          color: var(--plum-dark);
        }

        .ek-wmg-account-wrap { position: relative; }
        .ek-wmg-account-trigger { gap: 0.45rem; padding-inline: 0.65rem; }
        .ek-wmg-account-trigger svg { flex-shrink: 0; }
        .ek-wmg-account-trigger[aria-expanded="true"] svg { transform: rotate(180deg); }
        /* Keep the pointer inside the wrapper across the gap above the panel. */
        .ek-wmg-account-wrap:has(.ek-wmg-account-trigger[aria-expanded="true"])::after {
          content: "";
          position: absolute;
          inset: 100% 0 auto;
          height: 0.55rem;
        }
        .ek-wmg-avatar {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 1.5rem;
          height: 1.5rem;
          border-radius: 50%;
          background: var(--plum-dark);
          color: #fff;
          font-size: 0.75rem;
        }

        /* Account name (truncates instead of pushing the nav) */
        .ek-wmg-tile { position: relative; }
        .ek-wmg-tile svg { flex-shrink: 0; }
        .ek-wmg-shortlist-btn svg { color: var(--header-highlight, #b9ffea); }

        .ek-wmg-account-name {
          font-size: 1.15rem;
          max-width: 6.5rem;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .ek-dropdown-wrap { position: relative; }
        .ek-popover {
          position: absolute;
          top: calc(100% + 0.5rem);
          right: 0;
          width: min(23rem, calc(100vw - 1.5rem));
          padding: 0.85rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          box-shadow: var(--shadow-hover);
          display: grid;
          gap: 0.5rem;
          z-index: 85;
        }
        .ek-popover[hidden] { display: none; }

        .ek-popover-left { left: 0; right: auto; }

        .ek-wmg-account-panel {
          width: min(21rem, calc(100vw - 1.5rem));
          gap: 0.15rem;
          padding: 0.6rem;
          max-height: calc(100dvh - 8rem);
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .ek-wmg-account-panel .ek-account-header {
          padding: 0.45rem 0.65rem 0.6rem;
          margin-bottom: 0.25rem;
          overflow-wrap: anywhere;
        }
        .ek-wmg-account-panel .ek-account-header span {
          color: var(--muted);
          font-size: 0.75rem;
        }
        .ek-wmg-account-panel .ek-account-link {
          min-height: 44px;
          justify-content: flex-start;
          gap: .7rem;
          line-height: 1.35;
        }
        .ek-wmg-account-panel .ek-account-link small {
          display: block;
          margin-top: .15rem;
          color: var(--muted);
          font-size: .76rem;
          font-weight: 400;
        }
        .ek-wmg-account-panel a.ek-account-link::after {
          content: "›";
          margin-left: auto;
          font-size: 1.15rem;
          color: var(--muted);
        }
        .ek-wmg-account-panel .ek-account-link:focus-visible { outline: 2px solid var(--primary); }
        .ek-wmg-account-footer .ek-account-link:last-child .ek-drawer-icon { color: inherit; background: transparent; }
        .ek-wmg-account-footer {
          border-top: 1px solid var(--border);
          margin-top: 0.25rem;
          padding-top: 0.25rem;
        }

        .ek-account-header {
          display: grid;
          gap: 0.2rem;
          padding-bottom: 0.5rem;
          border-bottom: 1px solid var(--border);
        }
        .ek-account-link {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          text-align: left;
          padding: 0.48rem 0.65rem;
          border-radius: 9px;
          border: 0;
          background: transparent;
          color: var(--text);
          font-size: 0.875rem;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
        }
        .ek-account-link:hover {
          background: var(--soft);
          color: var(--primary);
        }

        .ek-wmg-header :is(.ek-wmg-bell-btn,.ek-wmg-shortlist-btn) {
          position: relative;
          width: 44px;
          height: 44px;
          padding: 0;
          overflow: visible;
          background: transparent;
          border: 0;
        }
        .ek-wmg-header :is(.ek-wmg-bell-btn,.ek-wmg-shortlist-btn):hover { background: #ffffff21; }
        .ek-wmg-header :is(.ek-wmg-bell-btn,.ek-wmg-shortlist-btn) .ek-wmg-btn-label { display: none; }
        .ek-bell-badge {
          position: absolute;
          top: 0;
          left: 55%;
          display: inline-flex;
          justify-content: center;
          align-items: center;
          min-width: 19px;
          height: 19px;
          padding: 0 4px;
          border-radius: 99px;
          background: #c91e36;
          box-shadow: 0 0 0 2px var(--header-bg);
          color: white;
          font-size: 11px;
          font-weight: 700;
          line-height: 1;
          font-variant-numeric: tabular-nums;
          pointer-events: none;
        }

        html:has(.ek-search-dialog[open]) { overflow: hidden; }
        .ek-search-dialog {
          position: fixed;
          inset: calc(var(--nav-bottom) + 12px) 0 auto;
          margin: 0 auto;
          max-height: calc(100dvh - var(--nav-bottom) - 24px);
          width: min(42rem, calc(100vw - 2rem));
          padding: 0;
          border: 0;
          border-radius: 1.15rem;
          color: var(--text);
          background: var(--surface);
          box-shadow: var(--shadow-hover);
        }
        .ek-search-dialog::backdrop { background: rgb(10 35 55 / 24%); }
        .ek-wmg-search-bar {
          display: flex;
          align-items: center;
          gap: .6rem;
          padding: .75rem .75rem .75rem 1.2rem;
        }
        .ek-wmg-search-bar input {
          flex: 1;
          min-width: 0;
          border: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          min-height: 44px !important;
          padding: .25rem !important;
          font-size: 16px;
        }
        .ek-wmg-search-bar button { min-height: 44px; min-width: 44px; }
        .ek-wmg-mobile-actions .ek-wmg-search-btn { min-width: 44px; min-height: 44px; padding: 0; margin-right: .45rem; }
        .ek-wmg-mobile-actions .ek-wmg-btn-label { display: none; }
        @media (max-width: 35rem) {
          .ek-wmg-search-bar { flex-wrap: wrap; padding: .85rem; gap: .4rem; }
          .ek-wmg-search-bar button[type="submit"] { order: 1; width: 100%; }
        }

        /* Desktop (>= 1120px).
           Columns are auto | 1fr | auto so the right-hand utilities
           can never overlap the centered links. */
        @media (min-width: 70rem) {
          .ek-wmg-main-inner {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr) auto auto;
            align-items: center;
            gap: 0.65rem;
          }
          .ek-wmg-brand { justify-self: start; }
          .ek-wmg-nav { display: contents; }
          .ek-wmg-links {
            justify-self: center;
            width: 100%;
            justify-content: center;
            gap: .25rem clamp(.65rem, 1vw, 2rem);
          }
          .ek-wmg-link {
            font-size: clamp(1.08rem, 1.25vw, 1.2rem);
            padding-inline: .25rem;
            min-height: 44px;
          }
          .ek-wmg-utils {
            justify-self: end;
            gap: 0.35rem;
          }
          /* Search is icon-only on desktop */
          .ek-wmg-btn-label { display: none; }
          .ek-wmg-tile { padding: 0 0.7rem; }
          .ek-wmg-account-name { max-width: 6rem; }
        }

        /* Compact desktop (1120px - 1280px or zoomed) */
        @media (min-width: 70rem) and (max-width: 80rem) {
          .ek-wmg-tagline { display: none; }
          .ek-wmg-links { gap: .25rem .5rem; }
          .ek-wmg-link { font-size: 1rem; padding-inline: .25rem; }
          .ek-wmg-icon-btn { padding: 0 0.6rem; font-size: 0.78rem; }
          .ek-wmg-login-btn { padding: 0 0.8rem; }
          .ek-wmg-account-name { max-width: 4.2rem; }
        }

        /* Tablet & Mobile (< 1120px) */
        @media (max-width: 69.99rem) {
          .ek-wmg-tagline { display: none; }
          .ek-wmg-top-right a:first-child { display: none; }
          .ek-wmg-top-right { gap: 0.8rem; }
          .ek-wmg-city-trigger { max-width: 11rem; }
          .ek-wmg-city-trigger span:nth-child(2) {
            overflow: hidden;
            text-overflow: ellipsis;
          }
          /* keep the city picker floating instead of pushing the top strip */
          .ek-wmg-topbar .ek-popover {
            position: absolute;
            top: calc(100% + 0.5rem);
            left: 0;
            right: auto;
            margin-top: 0;
            box-shadow: var(--shadow-hover);
          }

          .ek-wmg-main-inner {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.5rem 0.65rem;
            min-height: 3.5rem;
            padding-block: 0.5rem;
          }
          .ek-wmg-brand { flex: 1; min-width: 0; }
          .ek-wmg-wordmark { overflow: hidden; text-overflow: ellipsis; }
          .ek-wmg-account-wrap, .ek-wmg-nav { display: none; }
          .ek-wmg-mobile-actions { display: inline-flex; }
          .ek-wmg-menu-trigger { min-width: 44px; min-height: 44px; padding-inline: .65rem; }
        }

        /* Small phones (< 480px) */
        @media (max-width: 29.99rem) {
          .ek-wmg-mobile-actions { gap: 0; }
          .ek-wmg-wordmark { font-size: 1rem; white-space: normal; line-height: 1.1; }
          .ek-wmg-brand-emblem { width: 46px; height: 37px; }
          .ek-wmg-top-right { gap: 0.45rem; }
          .ek-wmg-top-link { font-size: 0.72rem; }
          .ek-wmg-city-trigger { max-width: min(8.5rem, 32vw); }
        }
        @media (max-width: 22rem) {
          .ek-wmg-brand { gap: .3rem; }
          .ek-wmg-brand-emblem { width: 38px; height: 32px; }
          .ek-wmg-mobile-actions .ek-wmg-search-btn { margin-right: 0; }
        }

        html:has(.ek-mobile-drawer[open]) { overflow: hidden; }
        .ek-mobile-drawer {
          position: fixed;
          inset: 0 0 0 auto;
          width: min(26rem, calc(100% - 1.5rem));
          max-width: none;
          height: 100%;
          max-height: none;
          margin: 0;
          padding: 0;
          border: 0;
          background: var(--surface);
          color: var(--text);
          box-shadow: -12px 0 36px rgb(18 27 38 / 18%);
        }
        .ek-mobile-drawer[open] { animation: ekDrawerEnter 220ms ease-out; }
        .ek-mobile-drawer::backdrop { background: rgb(15 23 42 / 52%); }
        @keyframes ekDrawerEnter { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .ek-drawer-body {
          display: flex;
          flex-direction: column;
          min-height: 100%;
          gap: 1.15rem;
          padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) 1rem;
        }
        .ek-drawer-top { display: flex; align-items: center; gap: .65rem; }
        .ek-drawer-identity { display: grid; flex: 1; min-width: 0; overflow-wrap: anywhere; }
        .ek-drawer-identity small { color: var(--muted); }
        .ek-drawer-close {
          order: 1;
          min-width: 44px;
          min-height: 44px;
          border: 1px solid var(--border);
          border-radius: 10px;
          background: var(--surface);
          color: var(--text);
          font-size: 1.25rem;
          cursor: pointer;
        }
        .ek-drawer-icon {
          display: grid;
          place-items: center;
          flex: 0 0 2rem;
          width: 2rem;
          height: 2rem;
          border-radius: 8px;
          background: var(--soft);
          color: var(--primary-dark);
        }
        .ek-drawer-top > .ek-drawer-icon { border-radius: 50%; }
        .ek-drawer-group { display: grid; gap: .35rem; }
        .ek-drawer-group h2 {
          margin: 0;
          color: var(--muted);
          font-size: .8rem;
          font-weight: 700;
        }
        .ek-drawer-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
        .ek-drawer-row, .ek-drawer-tile {
          display: flex;
          align-items: center;
          gap: .6rem;
          min-width: 0;
          min-height: 44px;
          padding: .4rem .5rem;
          border: 1px solid transparent;
          border-radius: 10px;
          color: var(--text);
          font-size: .9rem;
          font-weight: 600;
          line-height: 1.35;
          text-decoration: none;
        }
        .ek-drawer-profile, .ek-drawer-tile {
          border-color: var(--border);
          background: var(--surface);
        }
        .ek-drawer-profile { background: var(--soft-gold); }
        .ek-drawer-row:is(:hover, [aria-current="page"]), .ek-drawer-tile:hover { background: var(--soft); }
        .ek-drawer-row-label { flex: 1; overflow-wrap: anywhere; }
        .ek-drawer-chevron { color: var(--muted); }
        .ek-drawer-count { color: var(--primary-dark); font-size: .8rem; }
        .ek-drawer-logout {
          margin-top: auto;
          min-height: 44px;
          border: 1px solid color-mix(in srgb, var(--error) 35%, var(--border));
          border-radius: 10px;
          background: var(--surface);
          color: var(--error);
          font-weight: 700;
          cursor: pointer;
        }
        .ek-mobile-drawer :focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) {
          .ek-mobile-drawer[open] { animation: none; }
        }
      `}</style>

      <dialog
        ref={menuDialogRef}
        id="website-mobile-drawer"
        className="ek-mobile-drawer"
        aria-labelledby="website-drawer-title"
        onClose={() => {
          if (!menuDialogRef.current?.open) setOpenMenuPath(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMenus();
        }}
      >
        <div className="ek-drawer-body">
          <div className="ek-drawer-top">
            <button type="button" className="ek-drawer-close" aria-label="Close menu" onClick={closeMenus}>
              &times;
            </button>
            <DrawerIcon name="profile" />
            <div className="ek-drawer-identity">
              <strong id="website-drawer-title">{user ? displayName : "Event Karya"}</strong>
              <small>{user ? "My account" : "Plan your event"}</small>
            </div>
          </div>

          <Link state={navbarState} to={user ? `/${effectivePortal}/profile` : "/login"} className="ek-drawer-row ek-drawer-profile" onClick={closeMenus}>
            <DrawerIcon name="profile" />
            <span className="ek-drawer-row-label">{user ? "My profile" : "Sign in"}</span>
            <span className="ek-drawer-chevron" aria-hidden="true">&rsaquo;</span>
          </Link>
          {!user && (
            <Link state={navbarState} to="/register" className="ek-drawer-row ek-drawer-profile" onClick={closeMenus}>
              <DrawerIcon name="profile" />
              <span className="ek-drawer-row-label">Register</span>
              <span className="ek-drawer-chevron" aria-hidden="true">&rsaquo;</span>
            </Link>
          )}

          {user && (
            <section className="ek-drawer-group" aria-labelledby="drawer-dashboards">
              <h2 id="drawer-dashboards">My dashboards</h2>
              <div className="ek-drawer-tiles">
                <Link to="/customer/dashboard" className="ek-drawer-tile" onClick={() => { setPortalView("customer"); closeMenus(); }}>
                  <DrawerIcon name="dashboard" /> Customer
                </Link>
                {isSupplierAccount && (
                  <Link to="/supplier/dashboard" className="ek-drawer-tile" onClick={() => { setPortalView("supplier"); closeMenus(); }}>
                    <DrawerIcon name="venue" /> Supplier
                  </Link>
                )}
              </div>
            </section>
          )}

          <nav className="ek-drawer-group" aria-labelledby="drawer-explore">
            <h2 id="drawer-explore">Explore</h2>
            {drawerLinks.map(({ label, to, icon, count }) => (
              <NavLink key={to} to={to} state={to === "/package-builder" ? { standaloneBuilder: true } : navbarState} className="ek-drawer-row" onClick={closeMenus}>
                <DrawerIcon name={icon} />
                <span className="ek-drawer-row-label">{label}</span>
                {Boolean(count) && <span className="ek-drawer-count">{count}</span>}
                <span className="ek-drawer-chevron" aria-hidden="true">&rsaquo;</span>
              </NavLink>
            ))}
          </nav>

          {user && (
            <button type="button" className="ek-drawer-logout" onClick={() => void handleLogout()}>
              Log out
            </button>
          )}
        </div>
      </dialog>

      {/* Tier 1: WedMeGood-style Top Strip (City Selector + Reviews + Vendor CTA + Theme) */}
      <div className="ek-wmg-topbar" ref={topbarRef}>
        <div className="container ek-wmg-topbar-inner">
          <div className="ek-wmg-top-left">
            <span className="ek-wmg-tagline">
              India&apos;s Event &amp; Wedding Planning Platform
            </span>

            <div className="ek-dropdown-wrap">
              <button
                type="button"
                className="ek-wmg-city-trigger"
                aria-expanded={locationOpen}
                onClick={() => {
                  setOpenAccountPath(null);
                  setOpenMega(null);
                  setOpenLocationPath(locationOpen ? null : currentPath);
                }}
              >
                <span aria-hidden="true">📍</span>
                <span>{locationLabel}</span>
                <span aria-hidden="true" style={{ fontSize: "0.65rem" }}>▾</span>
              </button>

              <div
                className="ek-popover ek-popover-left"
                style={{ width: "min(21rem, calc(100vw - 1.5rem))", maxHeight: "75dvh", overflowY: "auto" }}
                hidden={!locationOpen}
              >
                <div className="ek-account-header">
                  <strong>Select Event City</strong>
                  <span className="text-muted ek-caption">
                    Updates vendor &amp; venue search across all pages
                  </span>
                </div>
                {locationOpen && <LocationFields states={states} stateId={siteLocation.state_id}
                  cityId={siteLocation.city_id} cityName={siteLocation.city_name}
                  onChange={value => setSiteLocation({
                    state_id: value.stateId || undefined,
                    state_name: states.find(s => s.id === value.stateId)?.name,
                    city_id: value.cityId || undefined,
                    city_name: value.cityName || undefined,
                  })} />}
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setSiteLocation({});
                      applyLocation();
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={applyLocation}
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="ek-wmg-top-right">
            <label
              className="notranslate"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3rem",
                background: "rgba(255,255,255,0.16)",
                border: "1px solid rgba(255,255,255,0.28)",
                padding: "0.18rem 0.55rem",
                borderRadius: "999px",
                color: "#ffffff",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <span aria-hidden="true">🌐</span>
              <select
                aria-label="Select language"
                value={lang}
                onChange={(e) => setLang(e.target.value as AppLanguage)}
                style={{
                  width: "auto",
                  minHeight: 0,
                  height: "auto",
                  padding: "0 0.2rem 0 0",
                  lineHeight: 1.2,
                  background: "transparent",
                  border: "none",
                  color: "#ffffff",
                  font: "inherit",
                  fontWeight: 600,
                  cursor: "pointer",
                  outline: "none",
                }}
              >
                {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((code) => (
                  <option key={code} value={code} style={{ color: "#1f1b24", background: "#ffffff" }}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </label>
            <Link
              state={navbarState} to={user ? "/customer/reviews" : "/login?redirect=/customer/reviews"}
              className="ek-wmg-top-link"
              onClick={closeMenus}
            >
              {t("top.writeReview", "✍ Write A Review")}
            </Link>
            {isSupplierAccount && (
              <Link to="/supplier/listings" state={navbarState} className="ek-wmg-top-link" onClick={closeMenus}>{t("top.myListings", "My listings")}</Link>
            )}

          </div>
        </div>
      </div>

      {/* Tier 2: WedMeGood Signature Main Coloured Navbar */}
      <div className="ek-wmg-mainbar">
        <div className="container ek-wmg-main-inner">
          <NavLink to="/" className="ek-wmg-brand" aria-label="Event Karya home" onClick={closeMenus}>
            <span className="ek-wmg-brand-emblem">
              <img src={`${import.meta.env.BASE_URL}ek-logo.webp`} alt="" />
            </span>
            <span className="ek-wmg-wordmark">Event Karya</span>
          </NavLink>

          <div className="ek-wmg-mobile-actions">
            {favouritesLink}
            {user && notificationBell}
            {searchTrigger}
            <button
              type="button"
              className="ek-wmg-login-btn ek-wmg-menu-trigger"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              aria-controls="website-mobile-drawer"
              aria-haspopup="dialog"
              onClick={() => {
                closeMenus();
                setOpenMenuPath(menuOpen ? null : currentPath);
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d={menuOpen ? "m6 6 12 12M18 6 6 18" : "M4 6h16M4 12h16M4 18h16"} />
              </svg>
            </button>
          </div>

          <nav
            id="website-main-nav"
            className="ek-wmg-nav"
            aria-label="Primary navigation"
          >
            <div className="ek-wmg-links">
              <div className="ek-wmg-item">
                <NavLink to="/" end className="ek-wmg-link" onClick={closeMenus}>
                  {t("nav.home", "Home")}
                </NavLink>
              </div>

              {/* Venues */}
              <div
                className="ek-wmg-item"
                onMouseEnter={() => {
                  if (window.matchMedia("(min-width: 70rem) and (hover: hover)").matches) {
                    setOpenMega({ path: currentPath, key: "venues" });
                  }
                }}
                onMouseLeave={() => {
                  if (window.matchMedia("(min-width: 70rem) and (hover: hover)").matches) {
                    setOpenMega(null);
                  }
                }}
              >
                <NavLink to={venueBase} className="ek-wmg-link" onClick={closeMenus}>
                  {t("nav.venues", "Venues")}
                </NavLink>
                <button
                  type="button"
                  className="ek-wmg-caret"
                  aria-label="Toggle venues menu"
                  aria-expanded={megaKey === "venues"}
                  onClick={() => toggleMega("venues")}
                >
                  ▾
                </button>
                <div className="ek-wmg-mega" hidden={megaKey !== "venues"}>
                  <div>
                    <p className="ek-wmg-mega-title">By Venue Type</p>
                    <div className="ek-wmg-mega-list">
                      <Link to={venueBase} onClick={closeMenus}>
                        All Venues
                      </Link>
                      {VENUE_SEARCH_TYPES.map((v) => (
                        <Link key={v.search} to={venueLink(v.search)} onClick={closeMenus}>
                          {v.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div className="ek-wmg-mega-promo">
                    {megaKey === "venues" && (
                      <VenueBusinesses
                        key={locationLabel}
                        label={siteLocation.city_name || siteLocation.state_name || "India"}
                        stateId={siteLocation.state_id}
                        cityId={siteLocation.city_id}
                        venueIds={categories.filter(c => isVenueCategory(c.name) && c.listing_count !== 0).map(c => c.id)}
                        onSelect={closeMenus}
                      />
                    )}
                    <Link
                      to="/package-builder"
                      state={{ standaloneBuilder: true }}
                      className="btn btn-primary btn-sm"
                      onClick={closeMenus}
                    >
                      Build a Package
                    </Link>
                  </div>
                </div>
              </div>

              {/* Vendors */}
              <div
                className="ek-wmg-item"
                onMouseEnter={() => {
                  if (window.matchMedia("(min-width: 70rem) and (hover: hover)").matches) {
                    setOpenMega({ path: currentPath, key: "vendors" });
                  }
                }}
                onMouseLeave={() => {
                  if (window.matchMedia("(min-width: 70rem) and (hover: hover)").matches) {
                    setOpenMega(null);
                  }
                }}
              >
                <NavLink to="/services" className="ek-wmg-link" onClick={closeMenus}>
                  {t("nav.vendors", "Vendors")}
                </NavLink>
                <button
                  type="button"
                  className="ek-wmg-caret"
                  aria-label="Toggle vendors menu"
                  aria-expanded={megaKey === "vendors"}
                  onClick={() => toggleMega("vendors")}
                >
                  ▾
                </button>
                <div className="ek-wmg-mega" hidden={megaKey !== "vendors"}>
                  <div>
                    <p className="ek-wmg-mega-title">Vendor Categories</p>
                    <div className="ek-wmg-mega-list">
                      <Link to="/services" onClick={closeMenus}>
                        All Vendors
                      </Link>
                      {vendorCategories.length > 0
                        ? vendorCategories.slice(0, 9).map((c) => (
                            <Link
                              key={c.id}
                              to={`/services?category=${c.id}`}
                              onClick={closeMenus}
                            >
                              {c.name}
                            </Link>
                          ))
                        : FALLBACK_VENDOR_LABELS.map((label) => (
                            <Link
                              key={label}
                              to={`/services?q=${encodeURIComponent(label)}`}
                              onClick={closeMenus}
                            >
                              {label}
                            </Link>
                          ))}
                    </div>
                  </div>
                  <div className="ek-wmg-mega-promo">
                    <strong>Compare Quotes Side by Side</strong>
                    <p>Shortlist vendors and submit one unified event brief.</p>
                    <Link
                      to="/package-builder"
                      state={{ standaloneBuilder: true }}
                      className="btn btn-primary btn-sm"
                      onClick={closeMenus}
                    >
                      Build Package
                    </Link>

                  </div>
                </div>
              </div>

              <div className="ek-wmg-item">
                <NavLink to="/package-builder" state={{ standaloneBuilder: true }} className="ek-wmg-link" onClick={closeMenus}>{t("nav.packages", "Packages")}</NavLink>
              </div>
              <div className="ek-wmg-item">
                <NavLink to="/subscription-plans" className="ek-wmg-link" onClick={closeMenus}>{t("nav.plans", "Plans")}</NavLink>
              </div>
              {user && (
                <div className="ek-wmg-item">
                  <NavLink to="/compare" className="ek-wmg-link" onClick={closeMenus}>{t("nav.compare", "Compare")}</NavLink>
                </div>
              )}
              <div className="ek-wmg-item">
                <NavLink to="/invitations" className="ek-wmg-link" onClick={closeMenus}>{t("nav.einvite", "E-invite")}</NavLink>
              </div>

              {!user && (
                <div className="ek-wmg-item">
                  <NavLink to="/subscription-plans" className="ek-wmg-link" onClick={closeMenus}>Plans</NavLink>
                </div>
              )}

              <div className="ek-wmg-item">
                <NavLink to="/about" className="ek-wmg-link" onClick={closeMenus}>
                  {t("nav.about", "About")}
                </NavLink>
              </div>
              <div className="ek-wmg-item">
                <NavLink to="/contact" className="ek-wmg-link" onClick={closeMenus}>{t("nav.contact", "Contact")}</NavLink>
              </div>
            </div>

            <div className="ek-wmg-utils">
              {searchTrigger}

              {favouritesLink}
              {notificationBell}

            </div>
          </nav>

          <div
            className="ek-wmg-account-wrap"
            onPointerEnter={(event) => {
              if (user && event.pointerType === "mouse" && !accountOpen) {
                closeMenus();
                setOpenAccountPath(currentPath);
              }
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse" && !event.currentTarget.querySelector("#website-account-panel :focus")) {
                setOpenAccountPath(null);
              }
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setOpenAccountPath(null);
            }}
          >
            {user ? (
              <>
                <button
                  type="button"
                  className="ek-wmg-login-btn ek-wmg-account-trigger"
                  aria-label={`Account for ${displayName}`}
                  aria-controls="website-account-panel"
                  aria-expanded={accountOpen}
                  onClick={() => {
                    closeMenus();
                    setOpenAccountPath(accountOpen ? null : currentPath);
                  }}
                >
                  <span className="ek-wmg-avatar" aria-hidden="true">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="ek-wmg-account-name">{displayName}</span>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 6l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                <div id="website-account-panel" className="ek-popover ek-wmg-account-panel" hidden={!accountOpen}>
                  <div className="ek-account-header">
                    <strong>{displayName}</strong>
                    <span>{effectivePortal === "supplier" ? "Supplier workspace" : "Customer workspace"}</span>
                  </div>

                  {portalLinks.map(({ label, to, icon, hint }) => (
                    <Link key={to} to={to} state={to === dashboardRoute ? undefined : navbarState} className="ek-account-link" onClick={closeMenus}>
                      <DrawerIcon name={icon} />
                      <span>{label}<small>{hint}</small></span>
                    </Link>
                  ))}

                  {isSupplierAccount && (
                    <button type="button" className="ek-account-link" onClick={switchWorkspace}>
                      <DrawerIcon name="switch" />
                      {effectivePortal === "supplier" ? "Switch to customer" : "Switch to supplier"}
                    </button>
                  )}

                  <div className="ek-wmg-account-footer">
                    <button
                      type="button"
                      className="ek-account-link"
                      onClick={() => {
                        closeMenus();
                        openWelcome();
                      }}
                    >
                      <DrawerIcon name="info" />
                      Quick start guide
                    </button>
                    <button
                      type="button"
                      className="ek-account-link"
                      style={{ color: "var(--error)" }}
                      onClick={() => void handleLogout()}
                    >
                      <DrawerIcon name="logout" />
                      Log out
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <Link to="/login" className="ek-wmg-login-btn" onClick={closeMenus}>
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="ek-wmg-login-btn"
                  style={{
                    background: "rgba(255, 255, 255, 0.16)",
                    color: "#fff",
                    border: "1px solid rgba(255, 255, 255, 0.45)",
                  }}
                  onClick={closeMenus}
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          <dialog
            ref={searchDialog}
            id="vendor-search"
            className="ek-search-dialog"
            aria-label="Search vendors"
            onCancel={() => setOpenSearchPath(null)}
            onClick={event => { if (event.target === event.currentTarget) setOpenSearchPath(null); }}
          >
          <form
            className="ek-wmg-search-bar"
            onSubmit={handleSearchSubmit}
            role="search"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ color: "var(--muted)", flexShrink: 0 }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search venues, photographers, decorators…"
              aria-label="Search vendors"
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ borderRadius: "999px" }}>
              Search
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="Close search"
              onClick={() => setOpenSearchPath(null)}
              style={{ fontSize: "1.2rem", paddingInline: "0.4rem" }}
            >
              ✕
            </button>
          </form>
          </dialog>
        </div>
      </div>
    </header>
  );
}

export default WebsiteHeader;
