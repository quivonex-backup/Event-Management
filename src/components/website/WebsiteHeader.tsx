import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import {
  fetchBrowseCategories,
  fetchStates,
  getUnreadNotificationCount,
  markNotificationsRead,
  searchCities,
  searchNotifications,
  type CategoryItem,
  type CityItem,
  type NotificationItem,
  type StateItem,
} from "../../api/platform";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";
import ThemeSwitcher from "../ThemeSwitcher";

function notifIcon(kind: string): string {
  if (kind.includes("quote") || kind.includes("ticket")) return "💬";
  if (kind.includes("match") || kind.includes("connect") || kind.includes("supplier")) return "🤝";
  if (kind.includes("lead")) return "📩";
  if (kind.includes("payment") || kind.includes("subscription")) return "💳";
  if (kind.includes("review")) return "⭐";
  return "🔔";
}

const VENUE_TYPES = [
  { label: "Banquet Halls", q: "banquet" },
  { label: "Marriage Gardens / Lawns", q: "lawn" },
  { label: "Wedding Resorts", q: "resort" },
  { label: "Party & Function Halls", q: "party hall" },
  { label: "Destination Venues", q: "destination" },
  { label: "Hotels & Farmhouses", q: "hotel" },
];

const FALLBACK_VENDOR_LABELS = [
  "Photographers",
  "Makeup Artists",
  "Decorators",
  "Caterers",
  "DJ & Entertainment",
  "Wedding Planners",
];

type MegaKey = "venues" | "vendors";

export function WebsiteHeader() {
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const headerRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    user,
    portalView,
    setPortalView,
    location: siteLocation,
    setLocation: setSiteLocation,
    openWelcome,
    logout,
  } = useAuth();
  const { items: packageItems, shortlistIds } = usePackage();
  const currentPath = `${routerLocation.pathname}${routerLocation.search}`;

  const [scrolled, setScrolled] = useState(false);
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [openAccountPath, setOpenAccountPath] = useState<string | null>(null);
  const [openLocationPath, setOpenLocationPath] = useState<string | null>(null);
  const [openBellPath, setOpenBellPath] = useState<string | null>(null);
  const [openSearchPath, setOpenSearchPath] = useState<string | null>(null);
  const [openMega, setOpenMega] = useState<{ path: string; key: MegaKey } | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [bellTab, setBellTab] = useState<"all" | "unread">("all");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const menuOpen = openMenuPath === currentPath;
  const accountOpen = openAccountPath === currentPath;
  const locationOpen = openLocationPath === currentPath;
  const bellOpen = openBellPath === currentPath;
  const searchOpen = openSearchPath === currentPath;
  const megaKey: MegaKey | null =
    openMega && openMega.path === currentPath ? openMega.key : null;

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
        setOpenBellPath(null);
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

  useEffect(() => {
    let active = true;
    if (!siteLocation.state_id) return;
    searchCities({ state_id: siteLocation.state_id, page_size: 200 })
      .then((res) => {
        if (active && Array.isArray(res.results)) setCities(res.results);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [siteLocation.state_id]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    let active = true;
    const scope =
      user.is_supplier && portalView === "supplier" ? "supplier" : "customer";
    getUnreadNotificationCount(scope)
      .then((res) => {
        if (active) setUnreadCount(res.unread_count ?? 0);
      })
      .catch(() => undefined);
    searchNotifications(scope, { page: 1, page_size: 8 })
      .then((res) => {
        if (!active) return;
        setNotifications(Array.isArray(res.results) ? res.results : []);
        if (typeof res.unread_count === "number") setUnreadCount(res.unread_count);
      })
      .catch(() => {
        if (active) setNotifications([]);
      });
    return () => {
      active = false;
    };
  }, [user, portalView, routerLocation.pathname]);

  function closeMenus() {
    setOpenMenuPath(null);
    setOpenAccountPath(null);
    setOpenLocationPath(null);
    setOpenBellPath(null);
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

  const isSupplierAccount = Boolean(
    user?.is_supplier || user?.role?.toUpperCase() === "SUPPLIER",
  );
  const effectivePortal =
    isSupplierAccount && portalView === "supplier" ? "supplier" : "customer";

  const dashboardRoute =
    effectivePortal === "supplier" ? "/supplier/dashboard" : "/customer/dashboard";

  const venueCat = useMemo(
    () => categories.find((c) => /venue|hall/i.test(c.name)),
    [categories],
  );
  const venueBase = venueCat
    ? `/services?category=${venueCat.id}`
    : `/services?q=${encodeURIComponent("venue")}`;
  const venueLink = (q: string) =>
    venueCat
      ? `/services?category=${venueCat.id}&q=${encodeURIComponent(q)}`
      : `/services?q=${encodeURIComponent(q)}`;

  const vendorCategories = categories.filter((c) => c.id !== venueCat?.id);

  const portalLinks =
    effectivePortal === "supplier"
      ? [
          { label: "Supplier Dashboard", to: "/supplier/dashboard" },
          { label: "Manage Listings", to: "/supplier/listings" },
          { label: "Leads & Quotes", to: "/supplier/leads" },
          { label: "Plans & Payments", to: "/supplier/payments" },
          { label: "Supplier Profile", to: "/supplier/profile" },
          { label: "Account Settings", to: "/account/profile" },
        ]
      : [
          { label: "My Requests Dashboard", to: "/customer/dashboard" },
          { label: "Build Event Package", to: "/package-builder" },
          { label: "Saved Suppliers", to: "/account/profile?tab=saved" },
          { label: "Notifications & Support", to: "/customer/notifications" },
          { label: "Profile & Settings", to: "/account/profile" },
          ...(!isSupplierAccount
            ? [{ label: "Become a Supplier", to: "/supplier/profile" }]
            : []),
        ];

  const filteredNotifs =
    bellTab === "unread" ? notifications.filter((n) => !n.is_read) : notifications;

  const locationLabel = siteLocation.city_name
    ? siteLocation.city_name
    : siteLocation.state_name || "All Cities";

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
        .ek-wmg-header {
          position: sticky;
          top: 0;
          z-index: 45;
          width: 100%;
          transition: box-shadow 180ms ease-out;
        }
        .ek-wmg-header[data-scrolled="true"] {
          box-shadow: 0 8px 26px rgba(15, 23, 42, 0.16);
        }
        .ek-wmg-header *, .ek-wmg-header *::before, .ek-wmg-header *::after {
          box-sizing: border-box;
        }

        /* Tier 1: WedMeGood-style Top Utility Strip */
        .ek-wmg-topbar {
          background: var(--plum-dark);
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
          color: #ffffff;
          text-decoration: underline;
          text-underline-offset: 0.2em;
        }

        /* Tier 2: Signature Main Colored Navigation Bar */
        .ek-wmg-mainbar {
          background: var(--plum);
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
          width: 42px;
          height: 34px;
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
          padding: 0.35rem 0.1rem;
          border-bottom: 2px solid transparent;
          color: #ffffff;
          font-size: 0.92rem;
          font-weight: 600;
          text-decoration: none;
          white-space: nowrap;
          opacity: 0.95;
          transition: opacity 140ms ease, border-color 140ms ease;
        }
        .ek-wmg-link:hover {
          color: #ffffff;
          opacity: 1;
          border-bottom-color: rgba(255, 255, 255, 0.65);
        }
        .ek-wmg-link[aria-current="page"] {
          color: #ffffff;
          opacity: 1;
          border-bottom-color: #ffffff;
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
        .ek-wmg-caret:hover {
          color: #ffffff;
        }

        .ek-wmg-badge-pill {
          padding: 0.08rem 0.42rem;
          border-radius: 999px;
          background: #ffffff;
          color: var(--plum-dark);
          font-size: 0.65rem;
          font-weight: 800;
        }

        /* Mega Menu */
        .ek-wmg-mega {
          position: absolute;
          top: calc(100% + 0.4rem);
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
        .ek-wmg-icon-btn:hover {
          background: rgba(255, 255, 255, 0.24);
          color: #ffffff;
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
        .ek-wmg-login-btn:hover {
          background: #fef2f8;
          color: var(--plum-dark);
        }

        /* Account name (truncates instead of pushing the nav) */
        .ek-wmg-tile { position: relative; }
        .ek-wmg-tile svg { flex-shrink: 0; }
        .ek-wmg-shortlist-btn svg { color: #ffd6ea; }

        .ek-wmg-account-name {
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

        .ek-bell-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 1.15rem;
          height: 1.15rem;
          padding: 0 0.3rem;
          border-radius: 999px;
          background: #ffffff;
          color: var(--plum-dark);
          font-size: 0.68rem;
          font-weight: 800;
        }

        /* Expandable Search Popover */
        .ek-wmg-search-bar {
          position: absolute;
          top: calc(100% + 0.35rem);
          right: clamp(0.75rem, 2vw, 2rem);
          width: min(calc(100% - 1.5rem), 32rem);
          z-index: 80;
          display: none;
          align-items: center;
          gap: 0.45rem;
          padding: 0.35rem 0.45rem 0.35rem 0.9rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--surface);
          color: var(--text);
          box-shadow: var(--shadow-hover);
        }
        .ek-wmg-search-bar[data-open="true"] { display: flex; }
        .ek-wmg-search-bar input {
          flex: 1;
          min-width: 0;
          border: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          min-height: 2.1rem !important;
          padding: 0.25rem 0 !important;
          font-size: 0.9rem;
        }

        /* Desktop (>= 960px).
           Columns are auto | 1fr | auto so the right-hand utilities
           can never overlap the centered links. */
        @media (min-width: 60rem) {
          .ek-wmg-main-inner {
            display: grid;
            grid-template-columns: auto minmax(0, 1fr) auto;
            align-items: center;
            gap: 1.25rem;
          }
          .ek-wmg-brand { justify-self: start; }
          .ek-wmg-nav { display: contents; }
          .ek-wmg-links {
            justify-self: center;
            justify-content: center;
            flex-wrap: nowrap;
            min-width: 0;
            gap: 0.25rem 1.25rem;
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

        /* Compact desktop (960px - 1280px or zoomed) */
        @media (min-width: 60rem) and (max-width: 80rem) {
          .ek-wmg-tagline { display: none; }
          .ek-wmg-links { gap: 0.2rem 0.7rem; }
          .ek-wmg-link { font-size: 0.85rem; }
          .ek-wmg-icon-btn { padding: 0 0.6rem; font-size: 0.78rem; }
          .ek-wmg-login-btn { padding: 0 0.8rem; }
          .ek-wmg-account-name { max-width: 4.2rem; }
        }

        /* Tablet & Mobile (< 960px) */
        @media (max-width: 59.99rem) {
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
          .ek-wmg-brand { min-width: 0; }
          .ek-wmg-mobile-actions {
            display: inline-flex;
            margin-left: auto;
          }
          .ek-wmg-mobile-actions .ek-wmg-icon-btn,
          .ek-wmg-mobile-actions .ek-wmg-login-btn {
            width: auto;
            min-height: 2.3rem;
          }

          /* Search bar drops in right under the logo row, above the menu */
          .ek-wmg-search-bar {
            position: static;
            order: 2;
            width: 100%;
            right: auto;
          }

          .ek-wmg-nav {
            display: none;
            order: 3;
            width: 100%;
            flex: none;
            flex-direction: column;
            align-items: stretch;
            gap: 0.85rem;
            padding: 0.75rem 0 0.5rem;
            border-top: 1px solid rgba(255, 255, 255, 0.2);
            max-height: calc(100dvh - 6.5rem);
            overflow-y: auto;
            overscroll-behavior: contain;
          }
          .ek-wmg-nav[data-open="true"] { display: flex; }
          .ek-wmg-links {
            display: grid;
            grid-template-columns: 1fr;
            gap: 0.3rem;
            width: 100%;
          }
          .ek-wmg-item {
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            gap: 0.35rem;
            align-items: center;
          }
          .ek-wmg-item:not(:has(.ek-wmg-caret)) {
            grid-template-columns: minmax(0, 1fr);
          }
          .ek-wmg-link {
            width: 100%;
            min-height: 2.75rem;
            padding: 0.55rem 0.85rem;
            border-radius: 10px;
            border-bottom: 0;
            background: rgba(255, 255, 255, 0.1);
          }
          .ek-wmg-link[aria-current="page"] {
            background: rgba(255, 255, 255, 0.24);
          }
          .ek-wmg-caret {
            min-width: 2.75rem;
            min-height: 2.75rem;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.14);
          }
          .ek-wmg-mega {
            position: static;
            grid-column: 1 / -1;
            min-width: 0;
            width: 100%;
            grid-template-columns: 1fr;
            box-shadow: none;
            margin-top: 0.25rem;
          }
          .ek-wmg-mega-list { grid-template-columns: 1fr 1fr; }

          /* Utilities: a row of icon tiles, then full-width actions */
          .ek-wmg-utils {
            display: flex;
            flex-wrap: wrap;
            align-items: stretch;
            justify-content: stretch;
            gap: 0.5rem;
            width: 100%;
            padding-top: 0.75rem;
            border-top: 1px solid rgba(255, 255, 255, 0.2);
          }
          .ek-wmg-bell-wrap { display: contents; }
          .ek-wmg-tile {
            flex: 1 1 0;
            min-width: 5rem;
            min-height: 3.4rem;
            flex-direction: column;
            gap: 0.25rem;
            padding: 0.45rem 0.4rem;
            border-radius: 14px;
            font-size: 0.74rem;
          }
          .ek-wmg-tile .ek-bell-badge {
            position: absolute;
            top: 0.3rem;
            right: 0.55rem;
          }
          .ek-wmg-search-btn { order: 1; }
          .ek-wmg-shortlist-btn { order: 2; }
          .ek-wmg-bell-btn { order: 3; }
          .ek-wmg-bell-pop { order: 4; flex: 1 1 100%; }
          .ek-wmg-toggle-btn { order: 5; flex: 1 1 100%; }
          .ek-wmg-account-wrap { order: 6; flex: 1 1 100%; }
          .ek-wmg-utils > .ek-wmg-login-btn { order: 7; flex: 1 1 100%; }
          .ek-wmg-icon-btn,
          .ek-wmg-login-btn {
            justify-content: center;
          }
          .ek-wmg-toggle-btn,
          .ek-wmg-account-wrap .ek-wmg-login-btn,
          .ek-wmg-utils > .ek-wmg-login-btn {
            width: 100%;
          }
          .ek-wmg-account-name { max-width: none; }
          .ek-popover {
            position: static;
            width: 100%;
            box-shadow: none;
            margin-top: 0.3rem;
          }
        }

        /* Small phones (< 480px) */
        @media (max-width: 29.99rem) {
          .ek-wmg-wordmark { font-size: 1.05rem; }
          .ek-wmg-brand-emblem { width: 38px; height: 30px; }
          .ek-wmg-dash-btn { display: none; }
          .ek-wmg-top-link { font-size: 0.74rem; }
          .ek-wmg-city-trigger { max-width: 8.5rem; }
          .ek-wmg-tile { min-width: 4.4rem; }
        }
      `}</style>

      {/* Tier 1: WedMeGood-style Top Strip (City Selector + Reviews + Vendor CTA + Theme) */}
      <div className="ek-wmg-topbar">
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
                  setOpenBellPath(null);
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
                style={{ width: "min(18rem, calc(100vw - 1.5rem))" }}
                hidden={!locationOpen}
              >
                <div className="ek-account-header">
                  <strong>Select Event City</strong>
                  <span className="text-muted ek-caption">
                    Updates vendor &amp; venue search across all pages
                  </span>
                </div>
                <label className="field">
                  <span>State</span>
                  <select
                    value={siteLocation.state_id ?? ""}
                    onChange={(e) => {
                      const id = e.target.value ? Number(e.target.value) : undefined;
                      const found = states.find((s) => s.id === id);
                      setSiteLocation({
                        state_id: id,
                        state_name: found?.name,
                        city_id: undefined,
                        city_name: undefined,
                      });
                      if (!id) setCities([]);
                    }}
                  >
                    <option value="">All India</option>
                    {states.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>City</span>
                  <select
                    value={siteLocation.city_id ?? ""}
                    disabled={!siteLocation.state_id}
                    onChange={(e) => {
                      const id = e.target.value ? Number(e.target.value) : undefined;
                      const found = cities.find((c) => c.id === id);
                      setSiteLocation({
                        ...siteLocation,
                        city_id: id,
                        city_name: found?.name,
                      });
                    }}
                  >
                    <option value="">All cities</option>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setSiteLocation({});
                      setCities([]);
                      setOpenLocationPath(null);
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => setOpenLocationPath(null)}
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="ek-wmg-top-right">
            <Link
              to={user ? "/customer/reviews" : "/login?redirect=/customer/reviews"}
              className="ek-wmg-top-link"
              onClick={closeMenus}
            >
              ✍ Write A Review
            </Link>
            <Link
              to={user ? "/supplier/profile" : "/register"}
              className="ek-wmg-top-link"
              onClick={closeMenus}
            >
              List Your Business
            </Link>
            <ThemeSwitcher compact />
          </div>
        </div>
      </div>

      {/* Tier 2: WedMeGood Signature Main Coloured Navbar */}
      <div className="ek-wmg-mainbar">
        <div className="container ek-wmg-main-inner">
          <NavLink to="/" className="ek-wmg-brand" onClick={closeMenus}>
            <span className="ek-wmg-brand-emblem">
              <img src={`${import.meta.env.BASE_URL}ek-logo.webp`} alt="Event Karya" />
            </span>
            <span className="ek-wmg-wordmark">Event Karya</span>
          </NavLink>

          <div className="ek-wmg-mobile-actions">
            {user && (
              <Link
                to={dashboardRoute}
                className="ek-wmg-icon-btn ek-wmg-dash-btn"
                onClick={closeMenus}
              >
                Dashboard
              </Link>
            )}
            <button
              type="button"
              className="ek-wmg-login-btn"
              aria-expanded={menuOpen}
              aria-controls="website-main-nav"
              onClick={() => setOpenMenuPath(menuOpen ? null : currentPath)}
            >
              {menuOpen ? "Close ✕" : "Menu ☰"}
            </button>
          </div>

          <nav
            id="website-main-nav"
            className="ek-wmg-nav"
            data-open={menuOpen}
            aria-label="Primary navigation"
          >
            <div className="ek-wmg-links">
              <div className="ek-wmg-item">
                <NavLink to="/" end className="ek-wmg-link" onClick={closeMenus}>
                  Home
                </NavLink>
              </div>

              {/* Venues */}
              <div
                className="ek-wmg-item"
                onMouseEnter={() => {
                  if (window.matchMedia("(min-width: 60rem) and (hover: hover)").matches) {
                    setOpenMega({ path: currentPath, key: "venues" });
                  }
                }}
                onMouseLeave={() => {
                  if (window.matchMedia("(min-width: 60rem) and (hover: hover)").matches) {
                    setOpenMega(null);
                  }
                }}
              >
                <Link to={venueBase} className="ek-wmg-link" onClick={closeMenus}>
                  Venues
                </Link>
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
                      {VENUE_TYPES.map((v) => (
                        <Link key={v.q} to={venueLink(v.q)} onClick={closeMenus}>
                          {v.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div className="ek-wmg-mega-promo">
                    <strong>Destination &amp; Banquet Quotes</strong>
                    <p>Tell us your guest count and budget to get verified quotes.</p>
                    <Link
                      to="/package-builder"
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
                  if (window.matchMedia("(min-width: 60rem) and (hover: hover)").matches) {
                    setOpenMega({ path: currentPath, key: "vendors" });
                  }
                }}
                onMouseLeave={() => {
                  if (window.matchMedia("(min-width: 60rem) and (hover: hover)").matches) {
                    setOpenMega(null);
                  }
                }}
              >
                <Link to="/services" className="ek-wmg-link" onClick={closeMenus}>
                  Vendors
                </Link>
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
                      className="btn btn-primary btn-sm"
                      onClick={closeMenus}
                    >
                      Build Package
                    </Link>
                    <Link
                      to="/supplier/profile"
                      style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--plum)" }}
                      onClick={closeMenus}
                    >
                      Register as a Vendor →
                    </Link>
                  </div>
                </div>
              </div>

              <div className="ek-wmg-item">
                <NavLink
                  to="/package-builder"
                  className="ek-wmg-link"
                  onClick={closeMenus}
                >
                  Packages
                  {packageItems.length > 0 ? (
                    <span className="ek-wmg-badge-pill">{packageItems.length}</span>
                  ) : (
                    <span className="ek-wmg-badge-pill">New</span>
                  )}
                </NavLink>
              </div>

              <div className="ek-wmg-item">
                <NavLink
                  to={user ? dashboardRoute : "/subscription-plans"}
                  className="ek-wmg-link"
                  onClick={closeMenus}
                >
                  {user
                    ? effectivePortal === "supplier"
                      ? "Supplier Hub"
                      : "Requests"
                    : "Plans"}
                </NavLink>
              </div>

              <div className="ek-wmg-item">
                <NavLink to="/about" className="ek-wmg-link" onClick={closeMenus}>
                  About
                </NavLink>
              </div>
            </div>

            <div className="ek-wmg-utils">
              <button
                type="button"
                className="ek-wmg-icon-btn ek-wmg-tile ek-wmg-search-btn"
                aria-label="Search vendors"
                aria-expanded={searchOpen}
                onClick={() => {
                  setOpenLocationPath(null);
                  setOpenAccountPath(null);
                  setOpenBellPath(null);
                  setOpenMega(null);
                  setOpenMenuPath(null);
                  setOpenSearchPath(searchOpen ? null : currentPath);
                  window.setTimeout(() => searchInputRef.current?.focus(), 0);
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

              {shortlistIds.length > 0 && (
                <Link
                  to="/account/profile?tab=saved"
                  className="ek-wmg-icon-btn ek-wmg-tile ek-wmg-shortlist-btn"
                  aria-label={`${shortlistIds.length} shortlisted vendors`}
                  title="Shortlisted vendors"
                  onClick={closeMenus}
                >
                  <svg
                    width="15"
                    height="15"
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
                  <span className="ek-bell-badge">{shortlistIds.length}</span>
                </Link>
              )}

              {user && isSupplierAccount && (
                <button
                  type="button"
                  className="ek-wmg-icon-btn ek-wmg-toggle-btn"
                  onClick={() => {
                    const next =
                      effectivePortal === "supplier" ? "customer" : "supplier";
                    setPortalView(next);
                    closeMenus();
                    navigate(
                      next === "supplier"
                        ? "/supplier/dashboard"
                        : "/customer/dashboard",
                    );
                  }}
                >
                  {effectivePortal === "supplier" ? "Customer View" : "Supplier View"}
                </button>
              )}

              {/* Notifications Bell */}
              <div className="ek-dropdown-wrap ek-wmg-bell-wrap">
                <button
                  type="button"
                  className="ek-wmg-icon-btn ek-wmg-tile ek-wmg-bell-btn"
                  aria-expanded={bellOpen}
                  aria-label="Notifications"
                  onClick={() => {
                    setOpenLocationPath(null);
                    setOpenAccountPath(null);
                    setOpenBellPath(bellOpen ? null : currentPath);
                  }}
                >
                  <svg
                    width="15"
                    height="15"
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
                    <span className="ek-bell-badge">{unreadCount}</span>
                  )}
                </button>

                <div className="ek-popover ek-wmg-bell-pop" hidden={!bellOpen}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <strong>Notifications</strong>
                    {user && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ minHeight: "1.8rem", padding: "0 0.5rem" }}
                        disabled={unreadCount === 0}
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((n) => ({ ...n, is_read: true })),
                          );
                          setUnreadCount(0);
                          void markNotificationsRead(effectivePortal, {
                            all: true,
                          }).catch(() => undefined);
                        }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {!user ? (
                    <p
                      className="text-muted ek-small"
                      style={{ textAlign: "center", paddingBlock: "1rem", margin: 0 }}
                    >
                      Sign in to see live updates on requests and leads.
                    </p>
                  ) : (
                    <>
                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            bellTab === "all" ? "btn-primary" : "btn-secondary"
                          }`}
                          style={{ flex: 1, minHeight: "2rem" }}
                          onClick={() => setBellTab("all")}
                        >
                          All ({notifications.length})
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            bellTab === "unread" ? "btn-primary" : "btn-secondary"
                          }`}
                          style={{ flex: 1, minHeight: "2rem" }}
                          onClick={() => setBellTab("unread")}
                        >
                          Unread ({notifications.filter((n) => !n.is_read).length})
                        </button>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gap: "0.45rem",
                          maxHeight: "16rem",
                          overflowY: "auto",
                        }}
                      >
                        {filteredNotifs.length === 0 ? (
                          <p
                            className="text-muted ek-small"
                            style={{
                              textAlign: "center",
                              paddingBlock: "1rem",
                              margin: 0,
                            }}
                          >
                            No notifications yet.
                          </p>
                        ) : (
                          filteredNotifs.map((n) => (
                            <div
                              key={n.id}
                              style={{
                                padding: "0.55rem 0.65rem",
                                borderRadius: "10px",
                                background: n.is_read ? "var(--surface)" : "var(--soft)",
                                border: "1px solid var(--border)",
                                display: "flex",
                                gap: "0.6rem",
                                alignItems: "flex-start",
                              }}
                            >
                              <span style={{ fontSize: "1.05rem" }}>
                                {notifIcon(n.kind)}
                              </span>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: "0.35rem",
                                  }}
                                >
                                  <strong style={{ fontSize: "0.84rem" }}>
                                    {n.title}
                                  </strong>
                                  {!n.is_read && (
                                    <span
                                      style={{
                                        width: "8px",
                                        height: "8px",
                                        borderRadius: "999px",
                                        background: "var(--primary)",
                                        flexShrink: 0,
                                        marginTop: "0.3rem",
                                      }}
                                    />
                                  )}
                                </div>
                                <div className="text-muted ek-caption">{n.body}</div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <Link
                        to={
                          effectivePortal === "supplier"
                            ? "/supplier/support"
                            : "/customer/notifications"
                        }
                        className="btn btn-secondary btn-sm"
                        onClick={closeMenus}
                      >
                        View all notifications →
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {user ? (
                <div className="ek-dropdown-wrap ek-wmg-account-wrap">
                  <button
                    type="button"
                    className="ek-wmg-login-btn"
                    aria-expanded={accountOpen}
                    onClick={() => {
                      setOpenLocationPath(null);
                      setOpenBellPath(null);
                      setOpenAccountPath(accountOpen ? null : currentPath);
                    }}
                    style={{ gap: "0.45rem" }}
                  >
                    <span
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "999px",
                        background: "var(--plum)",
                        color: "#fff",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {displayName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="ek-wmg-account-name">{displayName}</span>
                    <span aria-hidden="true">{accountOpen ? "▴" : "▾"}</span>
                  </button>

                  <div
                    className="ek-popover"
                    style={{ width: "min(16.5rem, calc(100vw - 1.5rem))" }}
                    hidden={!accountOpen}
                  >
                    <div className="ek-account-header">
                      <strong>{displayName}</strong>
                      <span className="badge" style={{ width: "fit-content" }}>
                        {effectivePortal.toUpperCase()} MODE
                      </span>
                    </div>

                    {portalLinks.map(({ label, to }) => (
                      <NavLink
                        key={to}
                        to={to}
                        className="ek-account-link"
                        onClick={closeMenus}
                      >
                        <span>{label}</span>
                      </NavLink>
                    ))}

                    <button
                      type="button"
                      className="ek-account-link"
                      onClick={() => {
                        closeMenus();
                        openWelcome();
                      }}
                    >
                      <span>Quick Start Guide ✨</span>
                    </button>

                    <button
                      type="button"
                      className="ek-account-link"
                      style={{ color: "var(--error)" }}
                      onClick={() => void handleLogout()}
                    >
                      <span>Log out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="ek-wmg-login-btn"
                  onClick={closeMenus}
                >
                  Log In
                </Link>
              )}
            </div>
          </nav>

          {/* Expandable Search Bar */}
          <form
            className="ek-wmg-search-bar"
            data-open={searchOpen}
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
              style={{ minWidth: "2rem", paddingInline: "0.4rem" }}
            >
              ✕
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

export default WebsiteHeader;