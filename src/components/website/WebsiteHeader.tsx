import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import {
  fetchStates,
  getUnreadNotificationCount,
  markNotificationsRead,
  searchCities,
  searchNotifications,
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
  const [bellTab, setBellTab] = useState<"all" | "unread">("all");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [states, setStates] = useState<StateItem[]>([]);
  const [cities, setCities] = useState<CityItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const menuOpen = openMenuPath === currentPath;
  const accountOpen = openAccountPath === currentPath;
  const locationOpen = openLocationPath === currentPath;
  const bellOpen = openBellPath === currentPath;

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
        if (typeof res.unread_count === "number") {
          setUnreadCount(res.unread_count);
        }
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
  }

  async function handleLogout() {
    closeMenus();
    await logout();
    navigate("/");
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

  const navItems = user
    ? [
        { label: "Home", to: "/" },
        { label: "Services", to: "/services" },
        { label: "Packages", to: "/package-builder", isPackage: true },
        {
          label: effectivePortal === "supplier" ? "Dashboard" : "Requests",
          to:
            effectivePortal === "supplier"
              ? "/supplier/dashboard"
              : "/customer/dashboard",
        },
      ]
    : [
        { label: "Home", to: "/" },
        { label: "Services", to: "/services" },
        { label: "Packages", to: "/package-builder", isPackage: true },
        { label: "How It Works", to: "/#how-it-works" },
      ];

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
          ...(!isSupplierAccount
            ? [{ label: "Become a Supplier", to: "/supplier/profile" }]
            : []),
        ];

  const filteredNotifs =
    bellTab === "unread"
      ? notifications.filter((n) => !n.is_read)
      : notifications;

  const locationLabel = siteLocation.city_name
    ? `${siteLocation.city_name}`
    : siteLocation.state_name || "All India";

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
        .ek-header {
          position: sticky;
          top: 0;
          z-index: 40;
          background: color-mix(in srgb, var(--surface) 97%, transparent);
          backdrop-filter: blur(12px);
          color: var(--text);
          border-bottom: 1px solid var(--border);
          transition: box-shadow 200ms ease-out;
        }

        .ek-header[data-scrolled="true"] {
          box-shadow: 0 8px 24px rgba(20, 39, 37, 0.08);
        }

        .ek-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.25rem;
          padding-block: 0.8rem;
        }

        .ek-brand {
          display: inline-flex;
          align-items: center;
          gap: 0.6rem;
          text-decoration: none;
          flex-shrink: 0;
        }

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

        .ek-brand-copy {
          display: grid;
          gap: 0.02rem;
          line-height: 1.05;
          white-space: nowrap;
        }

        .ek-wordmark {
          font-family: var(--font-display);
          font-size: 1.12rem;
          letter-spacing: -0.02em;
          display: inline-flex;
          align-items: baseline;
          gap: 0.25rem;
        }

        .ek-wordmark-bold { font-weight: 800; color: var(--text); }
        .ek-wordmark-light { font-weight: 700; color: var(--plum); }
        .ek-brand-tag {
          font-size: 0.6rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--muted);
        }

        .ek-navigation {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          flex: 1;
          min-width: 0;
        }

        .ek-nav-links-group {
          display: inline-flex;
          align-items: center;
          gap: 1.15rem;
          margin-inline: auto;
        }

        .ek-nav-link {
          padding-block: 0.45rem;
          border-bottom: 2px solid transparent;
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--text);
          text-decoration: none;
          white-space: nowrap;
          transition: color 160ms ease-out, border-color 160ms ease-out;
        }

        .ek-nav-link:hover { color: var(--plum); }
        .ek-nav-link[aria-current="page"] {
          color: var(--plum);
          border-bottom-color: var(--plum);
        }

        .ek-nav-utilities {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 0.45rem;
          flex-wrap: nowrap;
          flex-shrink: 0;
        }

        .ek-pill-btn {
          border-radius: 9px;
          font-size: 0.84rem;
          white-space: nowrap;
          padding-inline: 0.9rem;
        }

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

        .ek-account-header {
          display: grid;
          gap: 0.2rem;
          padding-bottom: 0.55rem;
          border-bottom: 1px solid var(--border);
        }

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

        .ek-account-link:hover {
          background: var(--soft);
          color: var(--primary);
        }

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

        .ek-header .ek-menu-button { display: none; }

        @media (max-width: 72rem) {
          .ek-nav-link { padding: 0.36rem 0.62rem; font-size: 0.81rem; }
          .ek-pill-btn { padding-inline: 0.7rem; font-size: 0.78rem; }
        }

        @media (max-width: 64rem) {
          .ek-header-inner { flex-wrap: wrap; gap: 0.65rem; padding-block: 0.65rem; }
          .ek-brand { flex: 1; min-width: 0; gap: 0.5rem; }
          .ek-brand-emblem { width: 42px; height: 32px; }
          .ek-wordmark { font-size: 1rem; }
          .ek-brand-tag { display: none; }
          .ek-header .ek-menu-button { display: inline-flex; min-height: 2.5rem; }
          .ek-navigation {
            display: none;
            width: 100%;
            flex-direction: column;
            align-items: stretch;
            gap: 0.85rem;
            padding-block: 0.85rem;
            border-top: 1px solid var(--border);
          }
          .ek-navigation[data-open="true"] { display: flex; }
          .ek-nav-links-group {
            display: grid;
            gap: 0.25rem;
            margin-inline: 0;
            width: 100%;
          }
          .ek-nav-link {
            border-bottom: 0;
            border-radius: 10px;
            padding: 0.65rem 0.75rem;
            background: var(--page);
          }
          .ek-nav-link[aria-current="page"] {
            background: var(--soft-gold);
            border-bottom: 0;
          }
          .ek-nav-utilities {
            flex-wrap: wrap;
            justify-content: flex-start;
            gap: 0.55rem;
            width: 100%;
          }
          .ek-popover { position: static; width: 100%; box-shadow: none; margin-top: 0.35rem; }
        }
      `}</style>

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

        <nav
          id="website-main-nav"
          className="ek-navigation"
          data-open={menuOpen}
          aria-label="Primary navigation"
        >
          <div className="ek-nav-links-group">
            {navItems.map((item) =>
              item.to.includes("#") ? (
                <Link
                  key={item.to}
                  to={item.to}
                  className="ek-nav-link"
                  onClick={closeMenus}
                >
                  {item.label}
                </Link>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className="ek-nav-link"
                  onClick={closeMenus}
                >
                  {item.label}
                  {"isPackage" in item && item.isPackage && packageItems.length > 0 && (
                    <span
                      className="ek-bell-badge"
                      style={{ marginLeft: "0.35rem", background: "var(--primary)", color: "var(--on-primary)" }}
                    >
                      {packageItems.length}
                    </span>
                  )}
                </NavLink>
              ),
            )}
          </div>

          <div className="ek-nav-utilities">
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
                  <span className="text-muted ek-caption">
                    Updates supplier search across all pages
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

            {user && isSupplierAccount && (
              <button
                type="button"
                className="btn btn-secondary btn-sm ek-pill-btn"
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

            {/* 400px Notification Bell Dropdown */}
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
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, is_read: true })),
                        );
                        setUnreadCount(0);
                        void markNotificationsRead(effectivePortal, { all: true }).catch(
                          () => undefined,
                        );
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
                  <span
                    style={{
                      maxWidth: "7rem",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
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
                    style={{ color: "var(--error)" }}
                    onClick={() => void handleLogout()}
                  >
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "nowrap" }}>
                <Link
                  to="/login"
                  className="btn btn-secondary btn-sm ek-pill-btn"
                  onClick={closeMenus}
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="btn btn-primary btn-sm ek-pill-btn"
                  onClick={closeMenus}
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export default WebsiteHeader;
