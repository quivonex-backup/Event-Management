import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import FirstVisitTerms from "../components/website/FirstVisitTerms";
import PackageComparison from "../components/website/PackageComparison";
import WebsiteHeader from "../components/website/WebsiteHeader";
import WebsiteFooter from "../components/website/WebsiteFooter";
import WelcomeGuideModal from "../components/website/WelcomeGuideModal";
import { BackToTopButton } from "../components/ui/PlatformUI";

import { formatINR } from "../api/platform";
import { useAuth } from "../context/AuthContext";
import { usePackage } from "../context/PackageContext";

type IconName = "home" | "search" | "package" | "requests" | "profile";

function NavigationIcon({ name }: { name: IconName }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === "home" && (
        <>
          <path d="m3 10 9-7 9 7v10H3z" />
          <path d="M9 20v-7h6v7" />
        </>
      )}

      {name === "search" && (
        <>
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="m16 16 5 5" />
        </>
      )}

      {name === "package" && (
        <>
          <path d="m12 3 9 5-9 5-9-5z" />
          <path d="M3 8v9l9 5 9-5V8" />
          <path d="M12 13v9M7.5 5.5l9 5" />
        </>
      )}

      {name === "requests" && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4" />
        </>
      )}

      {name === "profile" && (
        <>
          <circle cx="12" cy="7" r="4" />
          <path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" />
        </>
      )}
    </svg>
  );
}

export function WebsiteLayout() {
  const { pathname } = useLocation();
  const { user, portalView } = useAuth();

  const {
    items,
    shortlistIds,
    estimatedTotal,
    toasts,
    dismissToast,
  } = usePackage();

  const [drawerHidden, setDrawerHidden] = useState(false);

  const supplierView = Boolean(
    (user?.is_supplier ||
      user?.role?.toUpperCase() === "SUPPLIER") &&
      portalView === "supplier",
  );

  const requestsPath = supplierView
    ? "/supplier/leads"
    : "/customer/requests";

  const requestsLink = user
    ? requestsPath
    : `/login?redirect=${encodeURIComponent(requestsPath)}`;

  const authPage = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  const hasSelections = items.length > 0 || shortlistIds.length > 0;

  const showSummary =
    hasSelections &&
    !drawerHidden &&
    !authPage &&
    pathname !== "/package-builder";

  const navigation = [
    {
      to: "/",
      label: "Home",
      icon: "home" as IconName,
      end: true,
    },
    {
      to: "/services",
      label: "Services",
      icon: "search" as IconName,
    },
    {
      to: "/package-builder",
      label: "My plan",
      icon: "package" as IconName,
      count: items.length,
    },
    {
      to: requestsLink,
      label: supplierView ? "Leads" : "Requests",
      icon: "requests" as IconName,
      requiresLogin: !user,
    },
    {
      to: user ? "/account/profile" : "/login",
      label: user ? "Account" : "Sign in",
      icon: "profile" as IconName,
    },
  ];

  return (
    <div className="ek-site-layout">
      <style>{`
        .ek-site-layout {
          display: flex;
          flex-direction: column;
          min-height: 100vh;
          min-height: 100dvh;
          min-width: 0;
          background: var(--page, var(--background));
          color: var(--text);
        }

        .ek-site-layout,
        .ek-site-layout *,
        .ek-site-layout *::before,
        .ek-site-layout *::after {
          box-sizing: border-box;
        }

        .ek-site-content {
          flex: 1;
          width: 100%;
          min-width: 0;
        }

        .ek-site-content img,
        .ek-site-content video {
          max-width: 100%;
        }

        .ek-site-skip {
          position: fixed;
          top: 8px;
          left: 12px;
          z-index: 2000;
          padding: 12px 16px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: var(--surface);
          color: var(--primary);
          transform: translateY(-160%);
        }

        .ek-site-skip:focus {
          transform: translateY(0);
        }

        .ek-site-bottom-nav {
          display: none;
        }

        .ek-site-plan-summary {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto auto;
          align-items: center;
          gap: 10px;
          width: min(520px, calc(100% - 24px));
          margin: 12px max(12px, var(--container-gutter)) 0 auto;
          padding: 10px 12px;
          border: 1px solid var(--border);
          border-radius: 14px;
          background: var(--surface);
          color: var(--text);
          box-shadow: 0 8px 30px rgb(0 0 0 / 12%);
        }

        .ek-site-plan-copy {
          display: grid;
          gap: 4px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .ek-site-plan-copy strong {
          font-size: 13px;
          overflow-wrap: anywhere;
        }

        .ek-site-plan-copy span {
          color: var(--muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .ek-site-plan-summary .btn {
          min-height: 44px;
          padding: 10px 14px;
          border-radius: 9px;
          font-size: 13px;
        }

        .ek-site-dismiss {
          display: grid;
          place-items: center;
          flex: 0 0 44px;
          width: 44px;
          min-height: 44px;
          padding: 0;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: transparent;
          color: inherit;
          cursor: pointer;
        }

        .ek-site-toasts {
          position: fixed;
          top: max(16px, env(safe-area-inset-top));
          right: max(16px, env(safe-area-inset-right));
          z-index: 1200;
          display: grid;
          gap: 10px;
          width: min(400px, calc(100vw - 32px));
          max-height: calc(100dvh - 32px);
          overflow-y: auto;
        }

        .ek-site-toast {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 12px;
          border: 1px solid var(--border);
          border-left: 4px solid var(--primary);
          border-radius: 12px;
          background: var(--surface);
          color: var(--text);
          box-shadow: 0 8px 26px rgb(0 0 0 / 12%);
        }

        .ek-site-toast[data-tone="success"] {
          border-left-color: var(--success, #15803d);
        }

        .ek-site-toast[data-tone="error"] {
          border-left-color: var(--error, #b42318);
        }

        .ek-site-toast-copy {
          display: grid;
          gap: 6px;
          flex: 1;
          min-width: 0;
          align-self: center;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .ek-site-toast-copy a {
          color: var(--primary);
          font-weight: 700;
        }

        @media (max-width: 30rem) {
          .ek-site-plan-summary {
            grid-template-columns: minmax(0, 1fr) auto;
            gap: 6px;
            margin-inline: auto;
          }

          .ek-site-plan-summary .btn {
            grid-column: 1 / -1;
            grid-row: 2;
          }

          .ek-site-plan-summary .ek-site-dismiss {
            grid-area: 1 / 2;
          }
        }

        .ek-site-bottom-link:focus-visible,
        .ek-site-dismiss:focus-visible,
        .ek-site-plan-summary a:focus-visible,
        .ek-site-toast a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        @media (hover: hover) {
          .ek-site-bottom-link:hover,
          .ek-site-dismiss:hover {
            background: var(--soft, var(--surface));
            color: var(--primary);
          }
        }

        @media (max-width: 959px) {
          .ek-site-layout {
            padding-bottom: calc(72px + env(safe-area-inset-bottom));
          }

          .ek-site-bottom-nav {
            position: fixed;
            inset-inline: 0;
            bottom: 0;
            z-index: 90;
            display: grid;
            grid-template-columns: repeat(5, minmax(0, 1fr));
            align-items: stretch;
            gap: 3px;
            padding:
              6px
              max(6px, env(safe-area-inset-right))
              calc(6px + env(safe-area-inset-bottom))
              max(6px, env(safe-area-inset-left));
            border-top: 1px solid var(--border);
            background: var(--surface);
            box-shadow: 0 -3px 16px rgb(0 0 0 / 4%);
          }

          .ek-site-bottom-link {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 5px;
            min-width: 0;
            min-height: 54px;
            padding: 5px 2px;
            border-radius: 9px;
            color: var(--muted);
            text-decoration: none;
            text-align: center;
            font-size: 11px;
            line-height: 1.3;
            overflow-wrap: anywhere;
          }

          .ek-site-bottom-link.active {
            background: var(--soft, var(--surface));
            color: var(--primary);
            font-weight: 700;
          }

          .ek-site-bottom-icon {
            position: relative;
            display: grid;
            place-items: center;
          }

          .ek-site-bottom-count {
            position: absolute;
            top: -7px;
            left: 13px;
            display: grid;
            place-items: center;
            min-width: 16px;
            min-height: 16px;
            padding: 1px 4px;
            border-radius: 99px;
            background: var(--primary);
            color: var(--on-primary, #fff);
            font-size: 9px;
            font-weight: 700;
          }



          .ek-site-toasts {
            top: max(12px, env(safe-area-inset-top));
            right: 12px;
            width: min(400px, calc(100vw - 24px));
          }
        }
      `}</style>

      <a className="ek-site-skip" href="#main-content">
        Skip to content
      </a>

      <WebsiteHeader />

      {showSummary && (
        <aside
          className="ek-site-plan-summary"
          aria-label="Event plan and shortlist summary"
        >
          <div className="ek-site-plan-copy">
            <strong>
              {items.length > 0
                ? `${items.length} ${
                    items.length === 1 ? "service" : "services"
                  } in your plan`
                : "Your shortlist is ready"}
            </strong>

            <span>
              {items.length > 0 && (
                <>Estimated total: {formatINR(estimatedTotal)}</>
              )}

              {items.length > 0 && shortlistIds.length > 0 && " · "}

              {shortlistIds.length > 0 &&
                `${shortlistIds.length} shortlisted`}
            </span>
          </div>

          <Link className="btn btn-primary" to="/package-builder">
            Open my plan →
          </Link>

          <button
            type="button"
            className="ek-site-dismiss"
            aria-label="Hide event plan summary"
            onClick={() => setDrawerHidden(true)}
          >
            <span aria-hidden="true">×</span>
          </button>
        </aside>
      )}

      <div id="main-content" className="ek-site-content" tabIndex={-1}>
        <Outlet />
        <PackageComparison />
      </div>

      <WebsiteFooter />
      <FirstVisitTerms />
      <WelcomeGuideModal />

      <nav
        className="ek-site-bottom-nav"
        aria-label="Mobile quick navigation"
      >
        {navigation.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `ek-site-bottom-link${
                isActive && !item.requiresLogin ? " active" : ""
              }`
            }
            aria-label={
              item.count
                ? `${item.label}, ${item.count} services selected`
                : item.label
            }
          >
            <span className="ek-site-bottom-icon">
              <NavigationIcon name={item.icon} />

              {Boolean(item.count) && (
                <span className="ek-site-bottom-count" aria-hidden="true">
                  {(item.count ?? 0) > 99 ? "99+" : item.count}
                </span>
              )}
            </span>

            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div
        className="ek-site-toasts"
        role="status"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="ek-site-toast"
            data-tone={toast.tone ?? "info"}
          >
            <div className="ek-site-toast-copy">
              <span>{toast.text}</span>

              {toast.actionTo && toast.actionLabel && (
                <Link
                  to={toast.actionTo}
                  onClick={() => dismissToast(toast.id)}
                >
                  {toast.actionLabel}
                </Link>
              )}
            </div>

            <button
              type="button"
              className="ek-site-dismiss"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        ))}
      </div>

      <BackToTopButton />
    </div>
  );
}

export default WebsiteLayout;