import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";

import WebsiteHeader from "../components/website/WebsiteHeader";
import WebsiteFooter from "../components/website/WebsiteFooter";
import WelcomeGuideModal from "../components/website/WelcomeGuideModal";
import { BackToTopButton } from "../components/ui/PlatformUI";
import { formatINR } from "../api/platform";
import { useAuth } from "../context/AuthContext";
import { usePackage } from "../context/PackageContext";

export function WebsiteLayout() {
  const { user, portalView } = useAuth();
  const { items, shortlistIds, estimatedTotal, toasts, dismissToast } =
    usePackage();
  const [drawerHidden, setDrawerHidden] = useState(false);

  const workspaceRoute =
    user?.is_supplier && portalView === "supplier"
      ? "/supplier/dashboard"
      : "/customer/dashboard";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100dvh",
        backgroundColor: "var(--page)",
        color: "var(--text)",
      }}
    >
      <WebsiteHeader />

      <main id="main-content" style={{ flex: 1 }}>
        <Outlet />
      </main>

      <WebsiteFooter />

      <WelcomeGuideModal />

      {/* Mobile Bottom Navigation */}
      <nav className="ek-mobile-bottom-nav" aria-label="Mobile quick navigation">
        <NavLink to="/" end className="ek-mobile-nav-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span>Home</span>
        </NavLink>
        <NavLink to="/services" className="ek-mobile-nav-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span>Services</span>
        </NavLink>
        <NavLink to="/package-builder" className="ek-mobile-nav-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
          <span>Packages{items.length > 0 ? ` (${items.length})` : ""}</span>
        </NavLink>
        <NavLink to={workspaceRoute} className="ek-mobile-nav-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
          <span>{user?.is_supplier && portalView === "supplier" ? "Leads" : "Requests"}</span>
        </NavLink>
        <NavLink to={user ? "/account/profile" : "/login"} className="ek-mobile-nav-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>{user ? "Profile" : "Login"}</span>
        </NavLink>
      </nav>

      {/* Global Toast Notifications */}
      {toasts.length > 0 && (
        <div className="ek-toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="ek-toast" data-tone={t.tone ?? "info"}>
              <span>{t.text}</span>
              <div style={{ display: "flex", gap: "0.45rem", alignItems: "center", flexShrink: 0 }}>
                {t.actionTo && t.actionLabel && (
                  <Link
                    to={t.actionTo}
                    onClick={() => dismissToast(t.id)}
                    style={{ color: "#fde68a", fontWeight: 700, fontSize: "0.82rem", whiteSpace: "nowrap" }}
                  >
                    {t.actionLabel}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                  style={{
                    border: 0,
                    background: "transparent",
                    color: "#fff",
                    cursor: "pointer",
                    fontWeight: 700,
                  }}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sticky Shortlist & Package Drawer on Desktop */}
      {!drawerHidden && (items.length > 0 || shortlistIds.length > 0) && (
        <aside className="ek-shortlist-drawer" aria-label="Package and shortlist summary">
          {items.length > 0 && (
            <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>
              ✨ <strong>{items.length}</strong> in package ·{" "}
              <strong style={{ color: "#fde68a" }}>{formatINR(estimatedTotal)}</strong>
            </span>
          )}
          {shortlistIds.length > 0 && (
            <span style={{ fontSize: "0.84rem", opacity: 0.9 }}>
              ♥ <strong>{shortlistIds.length}</strong> shortlisted
            </span>
          )}
          <Link className="btn btn-accent btn-sm" style={{ borderRadius: "999px" }} to="/package-builder">
            Open Builder →
          </Link>
          <button
            type="button"
            onClick={() => setDrawerHidden(true)}
            aria-label="Close package summary"
            title="Close"
            style={{
              width: "1.75rem",
              height: "1.75rem",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.28)",
              background: "rgba(255,255,255,0.14)",
              color: "#ffffff",
              cursor: "pointer",
              display: "grid",
              placeItems: "center",
              fontSize: "0.85rem",
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </aside>
      )}

      <BackToTopButton />
    </div>
  );
}

export default WebsiteLayout;
