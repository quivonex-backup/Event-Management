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
  { label: "Small Function / Party Halls", q: "party hall" },
  { label: "Destination Venues", q: "destination" },
  { label: "4 Star & Above Hotels", q: "hotel" },
  { label: "Farmhouses", q: "farmhouse" },
];

// Fallback list shown until the live categories load.
const FALLBACK_VENDOR_LABELS = ["Photographers", "Makeup Artists", "Decorators", "Caterers", "DJ & Entertainment", "Wedding Planners"];

type MegaKey = "venues" | "vendors";

export function WebsiteHeader() {
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const headerRef = useRef<HTMLElement>(null);
  const {
    user,
    portalView,
    setPortalView,
    location: siteLocation,
    setLocation: setSiteLocation,
    logout,
  } = useAuth();
  const { items: packageItems } = usePackage();
  const currentPath = `${routerLocation.pathname}${routerLocation.search}`;

  const [scrolled, setScrolled] = useState(false);
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [openAccountPath, setOpenAccountPath] = useState<string | null>(null);
  const [openLocationPath, setOpenLocationPath] = useState<string | null>(null);
  const [openBellPath, setOpenBellPath] = useState<string | null>(null);
  const [searchFocus, setSearchFocus] = useState(false);
  const [openSearchPath, setOpenSearchPath] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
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
  const megaKey: MegaKey | null = openMega && openMega.path === currentPath ? openMega.key : null;

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (headerRef.current && event.target instanceof Node && !headerRef.current.contains(event.target)) {
        setOpenAccountPath(null);
        setOpenLocationPath(null);
        setOpenBellPath(null);
        setSearchFocus(false);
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
    fetchBrowseCategories({ state_id: siteLocation.state_id, city_id: siteLocation.city_id })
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
    const scope = user.is_supplier && portalView === "supplier" ? "supplier" : "customer";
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
    setSearchFocus(false);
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
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email || "Account";

  const isSupplierAccount = Boolean(user?.is_supplier || user?.role?.toUpperCase() === "SUPPLIER");
  const effectivePortal = isSupplierAccount && portalView === "supplier" ? "supplier" : "customer";

  const venueCat = useMemo(() => categories.find((c) => /venue|hall/i.test(c.name)), [categories]);
  const venueBase = venueCat ? `/services?category=${venueCat.id}` : "/services";
  const venueLink = (q: string) =>
    venueCat ? `/services?category=${venueCat.id}&q=${encodeURIComponent(q)}` : `/services?q=${encodeURIComponent(q)}`;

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
          { label: "My Requests", to: "/customer/dashboard" },
          { label: "Event Package Builder", to: "/package-builder" },
          { label: "Saved Suppliers", to: "/account/profile?tab=saved" },
          { label: "Notifications", to: "/customer/notifications" },
          { label: "Profile & Settings", to: "/account/profile" },
          ...(!isSupplierAccount ? [{ label: "Become a Supplier", to: "/supplier/profile" }] : []),
        ];

  const filteredNotifs = bellTab === "unread" ? notifications.filter((n) => !n.is_read) : notifications;

  const locationLabel = siteLocation.city_name
    ? `${siteLocation.city_name}`
    : siteLocation.state_name || "All India";

  const plainLinks = [
    { label: "Gallery", to: "/gallery" },
    { label: "Real Events", to: "/real-events" },
    { label: "Blog", to: "/blog" },
    { label: "E-Invites", to: "/e-invites" },
  ];

  function toggleMega(key: MegaKey) {
    setOpenMega(megaKey === key ? null : { path: currentPath, key });
  }

  return (
    <header
      ref={headerRef}
      className="ek-header"
      data-scrolled={scrolled}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeMenus();
      }}
    >
      <style>{`
        @import url("https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap");

        .ek-header {
          position: sticky;
          top: 0;
          z-index: 40;
          background: color-mix(in srgb, var(--surface) 97%, transparent);
          backdrop-filter: blur(12px);
          color: var(--text);
          border-bottom: 1px solid var(--border);
          transition: box-shadow 200ms ease-out;
          font-family: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        }
        .ek-header button, .ek-header input, .ek-header select { font-family: inherit; }
        .ek-header[data-scrolled="true"] { box-shadow: 0 8px 24px rgba(20, 39, 37, 0.08); }

        /* ---- top utility bar ---- */
        .ek-topbar { background: var(--plum-dark); color: #fff; font-size: 0.8rem; font-weight: 600; }
        .ek-topbar-inner { display: flex; align-items: center; justify-content: space-between; gap: 1rem; min-height: 2.5rem; }
        .ek-topbar-links { display: inline-flex; align-items: center; gap: 1.75rem; }
        .ek-topbar a { display: inline-flex; align-items: center; gap: 0.45rem; color: rgba(255,255,255,0.95); text-decoration: none; }
        .ek-topbar a:hover { color: #fff; text-decoration: underline; text-underline-offset: 0.25em; }
        .ek-header[data-scrolled="true"] .ek-topbar { display: none; }

        .ek-main-bar { background: var(--surface); }

        /* Desktop: one row. Logo, links beside it, utilities pushed right. */
        .ek-header-inner {
          position: relative;
          display: flex;
          align-items: center;
          gap: 2rem;
          padding-block: 0.7rem;
        }

        .ek-brand { display: inline-flex; align-items: center; gap: 0.6rem; text-decoration: none; flex-shrink: 0; }
        .ek-brand-emblem {
          width: 48px;
          height: 36px;
          border-radius: 8px;
          background: #ffffff;
          overflow: hidden;
          display: grid;
          place-items: center;
          flex-shrink: 0;
        }
        .ek-brand-emblem img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 50% 34%;
          transform: scale(2.85);
          transform-origin: 50% 36%;
        }
        .ek-brand-copy { display: grid; gap: 0.02rem; line-height: 1.05; white-space: nowrap; }
        .ek-wordmark {
          font-family: "Playfair Display", Georgia, serif;
          font-size: 1.2rem;
          letter-spacing: -0.01em;
          display: inline-flex;
          align-items: baseline;
          gap: 0.25rem;
        }
        .ek-wordmark-bold { font-weight: 800; color: var(--text); }
        .ek-wordmark-light { font-weight: 700; color: var(--plum); }
        .ek-brand-tag { font-size: 0.6rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }

        .ek-navigation { display: flex; align-items: center; flex: 1; min-width: 0; gap: 1.25rem; }
        .ek-nav-links-group {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 1.9rem;
          padding-block: 0.15rem;
        }

        .ek-nav-item { position: relative; display: inline-flex; align-items: center; }
        .ek-nav-link {
          position: relative;
          padding-block: 0.45rem;
          border-bottom: 2px solid transparent;
          font-size: 0.88rem;
          font-weight: 600;
          color: var(--text);
          text-decoration: none;
          white-space: nowrap;
          transition: color 160ms ease-out, border-color 160ms ease-out;
        }
        .ek-nav-link:hover { color: var(--plum); }
        .ek-nav-link[aria-current="page"] { color: var(--plum); border-bottom-color: var(--plum); }

        .ek-caret {
          border: 0;
          background: transparent;
          color: var(--muted);
          font-size: 0.7rem;
          padding: 0.3rem 0.2rem;
          cursor: pointer;
        }
        .ek-nav-item:hover .ek-caret,
        .ek-caret[aria-expanded="true"] { color: var(--plum); }

        .ek-new-pill {
          margin-left: 0.3rem;
          padding: 0.05rem 0.4rem;
          border-radius: 999px;
          background: var(--plum);
          color: #fff;
          font-size: 0.58rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          vertical-align: middle;
        }

        /* ---- mega menus ---- */
        .ek-mega {
          position: absolute;
          top: 100%;
          left: -1rem;
          z-index: 70;
          min-width: 30rem;
          display: grid;
          grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
          gap: 1.25rem;
          padding: 1.1rem 1.25rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow-hover);
        }
        .ek-mega[hidden] { display: none; }
        .ek-mega-title {
          margin: 0 0 0.55rem;
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.07em;
          text-transform: uppercase;
          color: var(--muted);
        }
        .ek-mega-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.1rem 1rem; }
        .ek-mega-list a {
          padding: 0.38rem 0.45rem;
          border-radius: 8px;
          font-size: 0.86rem;
          font-weight: 600;
          color: var(--text);
          text-decoration: none;
        }
        .ek-mega-list a:hover { background: var(--soft); color: var(--plum); }
        .ek-mega-promo {
          display: grid;
          gap: 0.5rem;
          align-content: center;
          padding: 1rem;
          border-radius: 14px;
          background: linear-gradient(160deg, var(--soft) 0%, var(--soft-gold) 100%);
          border: 1px solid var(--border);
        }
        .ek-mega-promo strong { font-family: "Playfair Display", Georgia, serif; font-size: 1.02rem; }
        .ek-mega-promo p { margin: 0; font-size: 0.8rem; line-height: 1.5; color: var(--muted); }

        .ek-nav-utilities { margin-left: auto; display: flex; align-items: center; justify-content: flex-end; gap: 0.45rem; flex-wrap: nowrap; flex-shrink: 0; }
        .ek-pill-btn { border-radius: 9px; font-size: 0.84rem; white-space: nowrap; padding-inline: 0.9rem; }
        .ek-dropdown-wrap { position: relative; }

        .ek-popover {
          position: absolute;
          top: calc(100% + 0.55rem);
          right: 0;
          width: min(25rem, calc(100vw - 2rem));
          padding: 0.85rem;
          border-radius: var(--radius);
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow-hover);
          display: grid;
          gap: 0.5rem;
          z-index: 60;
        }
        .ek-popover[hidden] { display: none; }

        .ek-account-header { display: grid; gap: 0.2rem; padding-bottom: 0.55rem; border-bottom: 1px solid var(--border); }
        .ek-account-link {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          text-align: left;
          padding: 0.45rem 0.65rem;
          border-radius: 10px;
          border: 0;
          background: transparent;
          color: var(--text);
          font-size: 0.875rem;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
        }
        .ek-account-link:hover { background: var(--soft); color: var(--primary); }

        .ek-bell-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 1.2rem;
          height: 1.2rem;
          padding: 0 0.35rem;
          border-radius: 999px;
          background: var(--coral);
          color: #fff;
          font-size: 0.7rem;
          font-weight: 700;
        }

        /* ---- inline search bar ---- */
        .ek-header-search {
          position: absolute;
          top: calc(100% + 0.35rem);
          left: 50%;
          transform: translateX(-50%);
          z-index: 70;
          display: none;
          align-items: center;
          gap: 0.5rem;
          width: min(100%, 34rem);
          box-shadow: var(--shadow-hover);
          padding: 0.28rem 0.3rem 0.28rem 0.95rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--page);
          transition: border-color 160ms ease-out, background 160ms ease-out, box-shadow 160ms ease-out;
        }
        .ek-header-search:focus-within { border-color: var(--primary); background: var(--surface); box-shadow: var(--shadow); }
        .ek-header-search[data-open="true"] { display: flex; }
        .ek-search-icon { color: var(--muted); flex-shrink: 0; }
        .ek-header .ek-header-search input[type="search"],
        .ek-header .ek-header-search input[type="search"]:focus {
          flex: 1;
          min-width: 0;
          height: auto;
          min-height: 0;
          border: 0;
          border-radius: 0;
          outline: none;
          background: transparent;
          box-shadow: none;
          padding: 0.35rem 0;
          font-size: 0.88rem;
          color: var(--text);
        }
        .ek-search-go { border-radius: 999px; min-height: 2rem; padding-inline: 1rem; }
        .ek-search-suggest {
          position: absolute;
          top: calc(100% + 0.5rem);
          left: 0;
          right: 0;
          z-index: 70;
          display: grid;
          gap: 0.5rem;
          padding: 0.85rem 1rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: var(--shadow-hover);
        }
        .ek-search-suggest .ek-mega-title { margin: 0; }
        .ek-search-chips-row { display: flex; flex-wrap: wrap; gap: 0.4rem; }
        .ek-search-chips-row a {
          padding: 0.25rem 0.7rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--page);
          color: var(--text);
          font-size: 0.8rem;
          font-weight: 600;
          text-decoration: none;
        }
        .ek-search-chips-row a:hover { border-color: var(--plum); color: var(--plum); }

        .ek-header .ek-menu-button { display: none; }

        .ek-mobile-only { display: none; }
        .ek-mega-register { font-size: 0.78rem; font-weight: 700; color: var(--plum); text-decoration: none; }
        .ek-mega-register:hover { text-decoration: underline; }
        .ek-mega, .ek-popover, .ek-search-suggest { color: var(--text); }
        .ek-search-toggle { width: 2.5rem; padding: 0; justify-content: center; border-radius: 999px; }

        /* ---- desktop: coloured main bar like WedMeGood ---- */
        @media (min-width: 80.0625rem) {
          .ek-main-bar { background: var(--plum); color: #fff; }
          .ek-wordmark-bold, .ek-wordmark-light { color: #fff; }
          .ek-brand-tag { color: rgba(255,255,255,0.82); }
          .ek-nav-link { color: #fff; font-size: 0.95rem; font-weight: 500; }
          .ek-nav-link:hover { color: #fff; border-bottom-color: rgba(255,255,255,0.7); }
          .ek-nav-link[aria-current="page"] { color: #fff; border-bottom-color: #fff; }
          .ek-caret { color: rgba(255,255,255,0.85); }
          .ek-nav-item:hover .ek-caret, .ek-caret[aria-expanded="true"] { color: #fff; }
          .ek-new-pill { background: #fff; color: var(--plum-dark); }

          .ek-nav-utilities > .ek-pill-btn,
          .ek-nav-utilities > .ek-dropdown-wrap > .ek-pill-btn,
          .ek-nav-utilities > div:last-child:not(.ek-dropdown-wrap) > a.btn-secondary {
            background: rgba(255,255,255,0.16);
            border: 0;
            color: #fff;
            box-shadow: none;
          }
          .ek-nav-utilities > .ek-pill-btn:hover,
          .ek-nav-utilities > .ek-dropdown-wrap > .ek-pill-btn:hover,
          .ek-nav-utilities > div:last-child:not(.ek-dropdown-wrap) > a.btn-secondary:hover {
            background: rgba(255,255,255,0.26);
          }
          .ek-nav-utilities > div:last-child:not(.ek-dropdown-wrap) > a.btn-primary {
            background: var(--plum-dark);
            border: 0;
            color: #fff;
            box-shadow: 0 6px 14px rgba(0,0,0,0.18);
          }
        }

        .ek-nav-links-group { flex-wrap: nowrap; min-width: 0; }

        /* ---- compact desktop (1280px - 1600px): keep everything on one row ---- */
        @media (min-width: 80.0625rem) and (max-width: 100rem) {
          .ek-header-inner { gap: 1.25rem; }
          .ek-navigation { gap: 0.75rem; }
          .ek-brand-tag { display: none; }
          .ek-nav-links-group { gap: 1.05rem; }
          .ek-nav-link { font-size: 0.86rem; }
          .ek-nav-utilities { gap: 0.35rem; }
          .ek-pill-btn { padding-inline: 0.65rem; font-size: 0.78rem; }
          .ek-nav-utilities > .ek-dropdown-wrap > .ek-pill-btn > span:not(.ek-bell-badge) {
            max-width: 5rem;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .ek-nav-utilities > .ek-dropdown-wrap > .ek-pill-btn > span[style*="max-width"] { max-width: 4.5rem !important; }
        }

        /* ---- tablet + mobile (below 1280px): menu button layout ---- */
        @media (max-width: 80rem) {
          .ek-header { max-width: 100vw; }
          .ek-header-inner > * { min-width: 0; }
          .ek-topbar-tagline { display: none; }
          .ek-topbar-inner { justify-content: flex-end; }

          /* Row 1: logo + Menu. Row 2: search. Row 3: menu panel. */
          .ek-header-inner {
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            grid-template-areas:
              "brand menu"
              "search search"
              "nav nav";
            column-gap: 0.75rem;
            row-gap: 0.6rem;
            padding-block: 0.65rem 0.4rem;
          }
          .ek-brand { grid-area: brand; gap: 0.5rem; }
          .ek-brand-emblem { width: 42px; height: 32px; }
          .ek-wordmark { font-size: 1.05rem; }
          .ek-header .ek-menu-button {
            display: inline-flex;
            grid-area: menu;
            align-items: center;
            justify-content: center;
            min-height: 2.5rem;
            padding-inline: 1rem;
          }
          .ek-header-search {
            grid-area: search;
            position: static;
            transform: none;
            display: flex;
            width: 100%;
            box-shadow: none;
          }
          .ek-search-toggle { display: none; }
          .ek-nav-utilities { margin-left: 0; }

          .ek-navigation {
            grid-area: nav;
            flex: none;
            display: none;
            width: 100%;
            flex-direction: column;
            gap: 0.9rem;
            padding-block: 0.75rem 0.9rem;
            border-top: 1px solid var(--border);
            max-height: calc(100vh - 9rem);
            overflow-y: auto;
          }
          .ek-navigation[data-open="true"] { display: flex; }

          /* Links: full-width rows, caret as a separate tap target */
          .ek-nav-links-group {
            display: grid;
            justify-content: stretch;
            gap: 0.4rem;
            width: 100%;
            margin-inline: 0;
            padding-block: 0;
            border-top: 0;
          }
          .ek-nav-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.4rem; align-items: stretch; }
          .ek-nav-item:not(:has(.ek-caret)) { grid-template-columns: minmax(0, 1fr); }
          .ek-nav-link {
            display: flex;
            align-items: center;
            padding: 0.8rem 0.95rem;
            border-bottom: 0;
            border-radius: 12px;
            background: var(--page);
            font-size: 0.92rem;
          }
          .ek-nav-link[aria-current="page"] { background: var(--soft-gold); border-bottom: 0; }
          .ek-caret {
            width: 3rem;
            border: 1px solid var(--border);
            border-radius: 12px;
            background: var(--page);
            font-size: 0.8rem;
            padding: 0;
          }
          .ek-mega {
            position: static;
            grid-column: 1 / -1;
            min-width: 0;
            width: 100%;
            grid-template-columns: 1fr;
            gap: 0.9rem;
            padding: 0.85rem;
            box-shadow: none;
          }
          .ek-mega-list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.1rem 0.5rem; }

          /* Utilities: one tidy column of full-width controls */
          .ek-nav-utilities {
            display: flex;
            flex-direction: column;
            align-items: stretch;
            justify-content: flex-start;
            gap: 0.5rem;
            width: 100%;
            padding-top: 0.75rem;
            border-top: 1px solid var(--border);
          }
          .ek-nav-utilities > * { min-width: 0; }
          .ek-nav-utilities .ek-dropdown-wrap { width: 100%; }
          .ek-nav-utilities .ek-pill-btn {
            width: 100%;
            min-height: 2.6rem;
            justify-content: flex-start;
            gap: 0.55rem;
          }
          .ek-nav-utilities > div:last-child:not(.ek-dropdown-wrap) { display: flex; width: 100%; }
          .ek-nav-utilities > div:last-child:not(.ek-dropdown-wrap) a { flex: 1; justify-content: center; }
          .ek-mobile-only { display: inline; }
          .ek-popover { position: static; width: 100%; box-shadow: none; margin-top: 0.35rem; }
        }

        @media (max-width: 40rem) {
          .ek-topbar { display: none; }
        }
      `}</style>

      {/* Top utility bar */}
      <div className="ek-topbar">
        <div className="container ek-topbar-inner">
          <span className="ek-topbar-tagline">India&apos;s Favourite Event Planning Platform</span>
          <div className="ek-topbar-links">
            <Link to="/write-review" onClick={closeMenus}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8" />
                <path d="M8 8h6M8 12h4" />
                <path d="M18.5 12.5l2 2L14 21l-3 .5.5-3z" />
              </svg>
              Write A Review
            </Link>
            <Link to="/download-app" onClick={closeMenus}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="6" y="2" width="12" height="20" rx="2" />
                <path d="M12 7v6M9.5 11l2.5 2.5L14.5 11" />
                <path d="M11 18.5h2" />
              </svg>
              Download App
            </Link>
          </div>
        </div>
      </div>

      <div className="ek-main-bar">
      <div className="container ek-header-inner">
        <NavLink to="/" className="ek-brand" onClick={closeMenus}>
          <span className="ek-brand-emblem">
            <img src={`${import.meta.env.BASE_URL}ek-logo.webp`} alt="Event Karya" />
          </span>
          <span className="ek-brand-copy">
            <span className="ek-wordmark">
              <span className="ek-wordmark-bold">Event</span>
              <span className="ek-wordmark-light">Karya</span>
            </span>
            <span className="ek-brand-tag">Event Package Hub</span>
          </span>
        </NavLink>

        <button
          type="button"
          className="btn btn-secondary btn-sm ek-menu-button"
          aria-expanded={menuOpen}
          aria-controls="website-main-nav"
          onClick={() => setOpenMenuPath(menuOpen ? null : currentPath)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <form className="ek-header-search" data-open={searchOpen} onSubmit={handleSearchSubmit} role="search">
          <svg className="ek-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={searchInputRef}
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onFocus={() => setSearchFocus(true)}
            placeholder="Search venues, photographers, decorators…"
            aria-label="Search vendors"
          />
          <button type="submit" className="btn btn-primary btn-sm ek-search-go">
            Search
          </button>
          {searchFocus && !searchTerm && categories.length > 0 && (
            <div className="ek-search-suggest">
              <span className="ek-mega-title">Popular searches</span>
              <div className="ek-search-chips-row">
                {categories.slice(0, 6).map((c) => (
                  <Link key={c.id} to={`/services?category=${c.id}`} onClick={closeMenus}>
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </form>

        <nav id="website-main-nav" className="ek-navigation" data-open={menuOpen} aria-label="Primary navigation">
          <div className="ek-nav-links-group">
            {/* Venues mega menu */}
            <div
              className="ek-nav-item"
              onMouseEnter={() => setOpenMega({ path: currentPath, key: "venues" })}
              onMouseLeave={() => setOpenMega(null)}
            >
              <Link to={venueBase} className="ek-nav-link" onClick={closeMenus}>
                Venues
              </Link>
              <button
                type="button"
                className="ek-caret"
                aria-label="Toggle venues menu"
                aria-expanded={megaKey === "venues"}
                onClick={() => toggleMega("venues")}
              >
                ▾
              </button>
              <div className="ek-mega" hidden={megaKey !== "venues"}>
                <div>
                  <p className="ek-mega-title">Venue types</p>
                  <div className="ek-mega-list">
                    <Link to={venueBase} onClick={closeMenus}>
                      View all venues
                    </Link>
                    {VENUE_TYPES.map((v) => (
                      <Link key={v.q} to={venueLink(v.q)} onClick={closeMenus}>
                        {v.label}
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="ek-mega-promo">
                  <strong>Not sure where to start?</strong>
                  <p>Tell us your guest count and budget. Verified venues send you quotes.</p>
                  <Link to="/package-builder" className="btn btn-primary btn-sm" onClick={closeMenus}>
                    Build a package
                  </Link>
                </div>
              </div>
            </div>

            {/* Vendors mega menu */}
            <div
              className="ek-nav-item"
              onMouseEnter={() => setOpenMega({ path: currentPath, key: "vendors" })}
              onMouseLeave={() => setOpenMega(null)}
            >
              <Link to="/services" className="ek-nav-link" onClick={closeMenus}>
                Vendors
              </Link>
              <button
                type="button"
                className="ek-caret"
                aria-label="Toggle vendors menu"
                aria-expanded={megaKey === "vendors"}
                onClick={() => toggleMega("vendors")}
              >
                ▾
              </button>
              <div className="ek-mega" hidden={megaKey !== "vendors"}>
                <div>
                  <p className="ek-mega-title">Vendor categories</p>
                  <div className="ek-mega-list">
                    <Link to="/services" onClick={closeMenus}>
                      All vendors
                    </Link>
                    {vendorCategories.length > 0
                      ? vendorCategories.slice(0, 11).map((c) => (
                          <Link key={c.id} to={`/services?category=${c.id}`} onClick={closeMenus}>
                            {c.name}
                          </Link>
                        ))
                      : FALLBACK_VENDOR_LABELS.map((label) => (
                          <Link key={label} to={`/services?q=${encodeURIComponent(label)}`} onClick={closeMenus}>
                            {label}
                          </Link>
                        ))}
                  </div>
                </div>
                <div className="ek-mega-promo">
                  <strong>Compare quotes side by side</strong>
                  <p>Shortlist vendors and send one request to all of them.</p>
                  <Link to="/package-builder" className="btn btn-primary btn-sm" onClick={closeMenus}>
                    Start a request
                  </Link>
                  <Link to={user ? "/supplier/profile" : "/register"} className="ek-mega-register" onClick={closeMenus}>
                    Are you a vendor? Register your business →
                  </Link>
                </div>
              </div>
            </div>

            {plainLinks.map((item) => (
              <div key={item.to} className="ek-nav-item">
                <NavLink to={item.to} className="ek-nav-link" onClick={closeMenus}>
                  {item.label}
                </NavLink>
              </div>
            ))}

            <div className="ek-nav-item">
              <NavLink to="/package-builder" className="ek-nav-link" onClick={closeMenus}>
                Packages
                {packageItems.length > 0 ? (
                  <span
                    className="ek-bell-badge"
                    style={{ marginLeft: "0.35rem", background: "var(--primary)", color: "var(--on-primary)" }}
                  >
                    {packageItems.length}
                  </span>
                ) : (
                  <span className="ek-new-pill">New</span>
                )}
              </NavLink>
            </div>
          </div>

          <div className="ek-nav-utilities">
            {/* Search toggle (desktop) */}
            <button
              type="button"
              className="btn btn-secondary btn-sm ek-pill-btn ek-search-toggle"
              aria-label="Search vendors"
              aria-expanded={searchOpen}
              onClick={() => {
                setOpenLocationPath(null);
                setOpenAccountPath(null);
                setOpenBellPath(null);
                setOpenMega(null);
                setOpenSearchPath(searchOpen ? null : currentPath);
                window.setTimeout(() => searchInputRef.current?.focus(), 0);
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>

            {/* Location Picker */}
            <div className="ek-dropdown-wrap">
              <button
                type="button"
                className="btn btn-secondary btn-sm ek-pill-btn"
                aria-expanded={locationOpen}
                onClick={() => {
                  setOpenAccountPath(null);
                  setOpenBellPath(null);
                  setOpenLocationPath(locationOpen ? null : currentPath);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{locationLabel}</span>
              </button>
              <div className="ek-popover" style={{ width: "min(18rem, calc(100vw - 2rem))" }} hidden={!locationOpen}>
                <div className="ek-account-header">
                  <strong>Service Location</strong>
                  <span className="text-muted ek-caption">Updates supplier search across all pages</span>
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
                  <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => setOpenLocationPath(null)}>
                    Apply
                  </button>
                </div>
              </div>
            </div>

            {user && isSupplierAccount && (
              <button
                type="button"
                className="btn btn-secondary btn-sm ek-pill-btn"
                onClick={() => {
                  const next = effectivePortal === "supplier" ? "customer" : "supplier";
                  setPortalView(next);
                  closeMenus();
                  navigate(next === "supplier" ? "/supplier/dashboard" : "/customer/dashboard");
                }}
              >
                {effectivePortal === "supplier" ? "Customer View" : "Supplier View"}
              </button>
            )}

            {/* Notification Bell */}
            <div className="ek-dropdown-wrap">
              <button
                type="button"
                className="btn btn-secondary btn-sm ek-pill-btn"
                aria-expanded={bellOpen}
                aria-label="Notifications"
                onClick={() => {
                  setOpenLocationPath(null);
                  setOpenAccountPath(null);
                  setOpenBellPath(bellOpen ? null : currentPath);
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span className="ek-mobile-only">Notifications</span>
                {unreadCount > 0 && <span className="ek-bell-badge">{unreadCount}</span>}
              </button>

              <div className="ek-popover" hidden={!bellOpen}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>Notifications</strong>
                  {user && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: "1.8rem", padding: "0 0.5rem" }}
                      disabled={unreadCount === 0}
                      onClick={() => {
                        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                        setUnreadCount(0);
                        void markNotificationsRead(effectivePortal, { all: true }).catch(() => undefined);
                      }}
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                {!user ? (
                  <p className="text-muted ek-small" style={{ textAlign: "center", paddingBlock: "1rem", margin: 0 }}>
                    Sign in to see live updates on your event requests and leads.
                  </p>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${bellTab === "all" ? "btn-primary" : "btn-secondary"}`}
                        style={{ flex: 1, minHeight: "2rem" }}
                        onClick={() => setBellTab("all")}
                      >
                        All ({notifications.length})
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${bellTab === "unread" ? "btn-primary" : "btn-secondary"}`}
                        style={{ flex: 1, minHeight: "2rem" }}
                        onClick={() => setBellTab("unread")}
                      >
                        Unread ({notifications.filter((n) => !n.is_read).length})
                      </button>
                    </div>

                    <div style={{ display: "grid", gap: "0.45rem", maxHeight: "17rem", overflowY: "auto" }}>
                      {filteredNotifs.length === 0 ? (
                        <p className="text-muted ek-small" style={{ textAlign: "center", paddingBlock: "1rem", margin: 0 }}>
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
                            <span style={{ fontSize: "1.05rem" }}>{notifIcon(n.kind)}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.35rem" }}>
                                <strong style={{ fontSize: "0.84rem" }}>{n.title}</strong>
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
                      to={effectivePortal === "supplier" ? "/supplier/support" : "/customer/notifications"}
                      className="btn btn-secondary btn-sm"
                      onClick={closeMenus}
                    >
                      View all notifications →
                    </Link>
                  </>
                )}
              </div>
            </div>

            <ThemeSwitcher compact />

            {user ? (
              <div className="ek-dropdown-wrap">
                <button
                  type="button"
                  className="btn btn-primary btn-sm ek-pill-btn"
                  aria-expanded={accountOpen}
                  onClick={() => {
                    setOpenLocationPath(null);
                    setOpenBellPath(null);
                    setOpenAccountPath(accountOpen ? null : currentPath);
                  }}
                >
                  <span
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "999px",
                      background: "var(--accent)",
                      color: "#1f1b2e",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                    }}
                  >
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span style={{ maxWidth: "7rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {displayName}
                  </span>
                  <span>{accountOpen ? "▴" : "▾"}</span>
                </button>

                <div className="ek-popover" style={{ width: "min(16rem, calc(100vw - 2rem))" }} hidden={!accountOpen}>
                  <div className="ek-account-header">
                    <strong>{displayName}</strong>
                    <span className="badge" style={{ width: "fit-content" }}>
                      {effectivePortal.toUpperCase()} MODE
                    </span>
                  </div>

                  {portalLinks.map(({ label, to }) => (
                    <NavLink key={to} to={to} className="ek-account-link" onClick={closeMenus}>
                      <span>{label}</span>
                    </NavLink>
                  ))}

                  <button type="button" className="ek-account-link" style={{ color: "var(--error)" }} onClick={() => void handleLogout()}>
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "nowrap" }}>
                <Link to="/login" className="btn btn-secondary btn-sm ek-pill-btn" onClick={closeMenus}>
                  Log In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm ek-pill-btn" onClick={closeMenus}>
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </nav>
      </div>
      </div>
    </header>
  );
}

export default WebsiteHeader;