import { Link, NavLink, Outlet } from "react-router-dom";

import WebsiteHeader from "../components/website/WebsiteHeader";
import WebsiteFooter from "../components/website/WebsiteFooter";
import { BackToTopButton } from "../components/ui/PlatformUI";
import { formatINR } from "../api/platform";
import { useAuth } from "../context/AuthContext";
import { usePackage } from "../context/PackageContext";

export function WebsiteLayout() {
  const { user, portalView } = useAuth();
  const { items, shortlistIds, estimatedTotal, toasts, dismissToast } =
    usePackage();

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

      {/* Mobile Bottom Navigation */}
      <nav className="ek-mobile-bottom-nav" aria-label="Mobile quick navigation">
        <NavLink to="/" end className="ek-mobile-nav-item">
          <span aria-hidden="true">🏠</span>
          <span>Home</span>
        </NavLink>
        <NavLink to="/services" className="ek-mobile-nav-item">
          <span aria-hidden="true">🔍</span>
          <span>Suppliers</span>
        </NavLink>
        <NavLink to="/package-builder" className="ek-mobile-nav-item">
          <span aria-hidden="true">✨</span>
          <span>Package{items.length > 0 ? ` (${items.length})` : ""}</span>
        </NavLink>
        <NavLink to={workspaceRoute} className="ek-mobile-nav-item">
          <span aria-hidden="true">📋</span>
          <span>{user?.is_supplier && portalView === "supplier" ? "Leads" : "Requests"}</span>
        </NavLink>
        <NavLink to={user ? "/account/profile" : "/login"} className="ek-mobile-nav-item">
          <span aria-hidden="true">👤</span>
          <span>{user ? "Profile" : "OTP Login"}</span>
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
      {(items.length > 0 || shortlistIds.length > 0) && (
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
        </aside>
      )}

      <BackToTopButton />
    </div>
  );
}

export default WebsiteLayout;
