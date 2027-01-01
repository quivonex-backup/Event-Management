import { useEffect, useState, type CSSProperties } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";

import FirstVisitTerms from "../components/website/FirstVisitTerms";
import WebsiteHeader from "../components/website/WebsiteHeader";
import WebsiteFooter from "../components/website/WebsiteFooter";
import WelcomeGuideModal from "../components/website/WelcomeGuideModal";
import { BackToTopButton } from "../components/ui/PlatformUI";

import { formatINR } from "../api/platform";
import { useAuth } from "../context/AuthContext";
import {
  acceptSupplierLead,
  decideCustomerLead,
  declineSupplierLead,
  getCustomerRequestDetail,
  getSupplierSubscription,
  searchCustomerRequests,
  searchSupplierLeads,
  type CustomerRequestDetail,
  type SupplierLeadCard,
} from "../api/platform";
import { usePackage } from "../context/PackageContext";
import venuesHero from "../assets/hero-venues-generated.png";
import ideasHero from "../assets/hero-ideas-generated.png";
import planningHero from "../assets/hero-planning-generated.png";
import brandHero from "../assets/hero-brand-generated.png";
import invitationHero from "../assets/hero-invitations-generated.png";
import servicesRightBackdrop from "../assets/services-right-backdrop.jpg";
import servicesCoupleHero from "../assets/hero-services-couple-generated.png";
import venuesCoupleHero from "../assets/hero-venues-couple-generated.png";
import vendorDetailHero from "../assets/hero-vendor-detail-generated.png";

function heroArtworkFor(pathname: string): string {
  const [section] = pathname.split("/").filter(Boolean);
  if (pathname === "/services") return servicesCoupleHero;
  if (pathname === "/venues") return venuesCoupleHero;
  if (section === "services" && pathname.split("/").filter(Boolean).length === 2) return vendorDetailHero;
  if (section === "services" || section === "venues") return servicesRightBackdrop;
  if (section === "wedding-ideas") return ideasHero;
  if (section === "invitations") return invitationHero;
  if (["package-builder", "customer", "supplier", "compare", "account", "subscription-plans"].includes(section ?? "")) return planningHero;
  return brandHero;
}

type IconName = "home" | "search" | "dashboard" | "profile";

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

      {name === "dashboard" && (
        <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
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
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scrollScaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });
  const { user, loading: authLoading, portalView, isApprovedSupplier } = useAuth();
  const [needsPlanPayment, setNeedsPlanPayment] = useState(false);
  const [planBannerDismissed, setPlanBannerDismissed] = useState(false);
  const [pendingLead, setPendingLead] = useState<{
    requestId: number;
    lead: NonNullable<CustomerRequestDetail["items"][number]["leads"]>[number];
  } | null>(null);
  const [decidingLead, setDecidingLead] = useState(false);
  const [newSupplierLead, setNewSupplierLead] = useState<SupplierLeadCard | null>(null);
  const [leadBannerDismissed, setLeadBannerDismissed] = useState(false);
  const [respondingLead, setRespondingLead] = useState(false);

  useEffect(() => {
    if (authLoading || !isApprovedSupplier) {
      setNewSupplierLead(null);
      return;
    }
    let cancelled = false;
    searchSupplierLeads({ page: 1, page_size: 10 })
      .then((res) => {
        if (cancelled) return;
        const rows = res?.results ?? [];
        const firstActive =
          rows.find((row) => (row.status === "SENT" || row.status === "VIEWED") && !row.is_expired) ?? null;
        setNewSupplierLead(firstActive);
      })
      .catch(() => {
        if (!cancelled) setNewSupplierLead(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isApprovedSupplier, authLoading, pathname]);

  useEffect(() => {
    if (authLoading || !user) {
      setPendingLead(null);
      return;
    }
    let cancelled = false;
    searchCustomerRequests({})
      .then(async (res) => {
        const list = Array.isArray(res) ? res : (res?.results ?? []);
        const activeFirst = [
          ...list.filter((r) => r.status === "SUPPLIERS_CONTACTED" || r.status === "WAITING_CUSTOMER"),
          ...list.filter((r) => r.status !== "SUPPLIERS_CONTACTED" && r.status !== "WAITING_CUSTOMER"),
        ];
        for (const req of activeFirst.slice(0, 3)) {
          const detail = await getCustomerRequestDetail(req.id).catch(() => null);
          const lead = detail?.items
            ?.filter((item) => item.selection_status === "WAITING_CUSTOMER")
            .flatMap((item) => item.leads ?? [])
            .find((l) => l.customer_decision_status === "PENDING");
          if (lead && !cancelled) {
            setPendingLead({ requestId: req.id, lead });
            return;
          }
        }
        if (!cancelled) setPendingLead(null);
      })
      .catch(() => { if (!cancelled) setPendingLead(null); });
    return () => { cancelled = true; };
  }, [user, authLoading]);

  useEffect(() => {
    if (authLoading || !isApprovedSupplier) {
      setNeedsPlanPayment(false);
      return;
    }
    getSupplierSubscription()
      .then((res) => setNeedsPlanPayment(res?.has_active_plan !== true))
      .catch(() => setNeedsPlanPayment(false));
  }, [isApprovedSupplier, authLoading, pathname]);

  const {
    items,
    shortlistIds,
    estimatedTotal,
    toasts,
    dismissToast,
  } = usePackage();

  const [drawerHidden, setDrawerHidden] = useState(false);

  const supplierView = isApprovedSupplier && portalView === "supplier";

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
    pathname !== "/package-builder" &&
    !pathname.startsWith("/supplier");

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
      to: user ? (supplierView ? "/supplier/dashboard" : "/customer/dashboard") : "/subscription-plans",
      label: user ? "Dashboard" : "Plans",
      icon: "dashboard" as IconName,
    },
    {
      to: user ? (supplierView ? "/supplier/profile" : "/customer/profile") : "/login",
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
          position: relative;
          isolation: isolate;
          flex: 1;
          width: 100%;
          min-width: 0;
          background: var(--page);
        }

        .ek-site-content::before {
          content: "";
          position: absolute;
          z-index: 0;
          inset: 0 0 auto;
          height: clamp(18rem, 35vw, 27rem);
          pointer-events: none;
          background-image:
            linear-gradient(90deg, var(--page) 0%, color-mix(in srgb, var(--page) 78%, transparent) 42%, color-mix(in srgb, var(--page) 16%, transparent) 100%),
            linear-gradient(0deg, var(--page), transparent 62%),
            var(--site-hero-image);
          background-position: center, center, right center;
          background-size: cover;
          background-repeat: no-repeat;
          animation: ekSiteHeroFloat 20s ease-in-out infinite alternate;
        }

        .ek-site-content[data-home="true"]::before,
        .ek-site-content[data-page="package-builder"]::before { display: none; }
        .ek-site-content[data-page="services"]::before,
        .ek-site-content[data-page="venues"]::before { height: clamp(20rem, 32vw, 26rem); }

        @media (max-width: 52rem) {
          .ek-site-content::before {
            display: none;
          }
        }

        @media (hover: hover) and (prefers-reduced-motion: no-preference) {
          .ek-site-content[data-page="venues"]::before {
            transition: filter 500ms ease, background-position 700ms ease;
          }
          .ek-site-content[data-page="venues"]:has(.ek-service-hero:hover)::before {
            background-position: center, center, calc(100% + 10px) center;
            filter: saturate(1.05);
          }
        }

        @keyframes ekSiteHeroFloat {
          from { transform: translateY(-4px) scale(1); }
          to { transform: translateY(5px) scale(1.012); }
        }

        .ek-site-content > * {
          position: relative;
          z-index: 1;
        }

        .ek-page-header h1::after {
          content: "";
          display: block;
          width: clamp(3rem, 6vw, 5rem);
          height: 3px;
          margin-top: .65rem;
          border-radius: 999px;
          background: linear-gradient(90deg, var(--primary), color-mix(in srgb, var(--header-highlight) 70%, transparent));
          transform-origin: left;
          animation: ekSiteTitleLine 480ms cubic-bezier(.22, 1, .36, 1) both;
        }

        @keyframes ekSiteTitleLine {
          from { transform: scaleX(.3); opacity: .3; }
          to { transform: scaleX(1); opacity: 1; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ek-site-content::before { animation: none; }
          .ek-page-header h1::after { animation: none; }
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
          margin: 12px auto;
          padding: 10px 12px;
          border: 1px solid var(--border);
          border-left: 4px solid var(--primary);
          border-radius: 14px;
          background: var(--surface);
          color: var(--text);
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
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

        @media (min-width: 960px) {
          .ek-site-plan-summary {
            position: fixed;
            bottom: 1.25rem;
            left: 1.25rem;
            width: auto;
            max-width: calc(100vw - 2.5rem);
            margin: 0;
            z-index: 45;
            border-radius: 999px;
            padding: 0.55rem 0.75rem 0.55rem 1.15rem;
          }
          .ek-site-plan-summary .ek-site-dismiss {
            width: 32px;
            height: 32px;
          }
        }

        .ek-plan-mobile { display: none; }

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
            padding-bottom: calc(${showSummary ? 96 : 56}px + env(safe-area-inset-bottom));
          }

          .ek-site-dock {
            position: fixed;
            inset-inline: 0;
            bottom: 0;
            z-index: 90;
          }

          .ek-site-plan-summary {
            width: 100%;
            margin: 0;
            padding: 9px 6px 9px 16px;
            gap: 4px;
            border: 0;
            border-radius: 0;
            box-shadow: 0 -4px 18px rgb(0 0 0 / 10%);
          }

          .ek-site-plan-copy, .ek-plan-desktop { display: none; }
          .ek-plan-mobile { display: block; }

          .ek-site-plan-summary > .ek-plan-mobile {
            min-width: 0;
            font-size: 16px;
            line-height: 1.3;
            overflow-wrap: anywhere;
          }

          .ek-plan-mobile small {
            display: block;
            color: var(--muted);
            font-size: 12px;
          }

          .ek-site-plan-summary .ek-site-dismiss {
            border: 0;
            font-size: 20px;
            color: var(--muted);
          }

          .ek-site-bottom-nav {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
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

      <div
        id="main-content"
        className="ek-site-content"
        data-home={pathname === "/" ? "true" : "false"}
        data-page={pathname.split("/").filter(Boolean)[0] ?? "home"}
        style={{ "--site-hero-image": `url("${heroArtworkFor(pathname)}")` } as CSSProperties}
        tabIndex={-1}
      >
        {newSupplierLead && !leadBannerDismissed && !pendingLead && !pathname.startsWith("/supplier/leads") && (
          <aside
            role="status"
            aria-label="New supplier lead alert"
            style={{
              position: "fixed",
              top: "8.25rem",
              right: "0.65rem",
              zIndex: 90,
              width: "min(235px, 64vw)",
              padding: "0.5rem 0.6rem",
              borderRadius: "12px",
              border: "1px solid color-mix(in srgb, var(--primary) 26%, var(--border))",
              background: "var(--surface)",
              boxShadow: "0 10px 24px rgba(18, 22, 33, 0.18)",
              display: "grid",
              gap: "0.3rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.35rem" }}>
              <Link
                to={`/supplier/leads/${newSupplierLead.id}`}
                style={{ fontSize: "0.76rem", lineHeight: 1.28, fontWeight: 700, color: "var(--primary-dark)", textDecoration: "none" }}
              >
                Lead #{newSupplierLead.id} · {newSupplierLead.category}
              </Link>
              <button
                type="button"
                aria-label="Dismiss new lead prompt"
                onClick={() => setLeadBannerDismissed(true)}
                style={{
                  width: "22px",
                  height: "22px",
                  borderRadius: "999px",
                  background: "var(--soft)",
                  border: "1px solid var(--border)",
                  color: "var(--muted)",
                  fontSize: "0.85rem",
                  lineHeight: 1,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                ×
              </button>
            </div>
            <p className="ek-small text-muted" style={{ margin: 0, fontSize: "0.68rem", lineHeight: 1.32 }}>
              {newSupplierLead.event_type} in {newSupplierLead.city}
              {newSupplierLead.event_date ? ` on ${new Date(newSupplierLead.event_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.35rem", marginTop: "0.05rem" }}>
              <button
                type="button"
                disabled={respondingLead}
                className="btn btn-primary btn-sm"
                style={{ width: "100%", minHeight: "30px", padding: "0.2rem 0.45rem", justifyContent: "center", fontSize: "0.72rem", fontWeight: 600 }}
                onClick={async () => {
                  setRespondingLead(true);
                  try {
                    await acceptSupplierLead(newSupplierLead.id, "");
                    setNewSupplierLead(null);
                  } finally {
                    setRespondingLead(false);
                  }
                }}
              >
                {respondingLead ? "Accepting..." : "✓ Accept"}
              </button>
              <button
                type="button"
                disabled={respondingLead}
                className="btn btn-secondary btn-sm"
                style={{ width: "100%", minHeight: "30px", padding: "0.2rem 0.45rem", justifyContent: "center", fontSize: "0.72rem", fontWeight: 600 }}
                onClick={async () => {
                  setRespondingLead(true);
                  try {
                    await declineSupplierLead(newSupplierLead.id, "");
                    setNewSupplierLead(null);
                  } finally {
                    setRespondingLead(false);
                  }
                }}
              >
                Decline
              </button>
            </div>
          </aside>
        )}

        {pendingLead && (
          <aside
            role="status"
            aria-label="Supplier decision prompt"
            style={{
              position: "fixed",
              top: "6.75rem",
              right: "1.25rem",
              zIndex: 85,
              width: "min(248px, 68vw)",
              padding: "0.55rem 0.65rem",
              borderRadius: "12px",
              border: "1px solid color-mix(in srgb, var(--primary) 26%, var(--border))",
              background: "var(--surface)",
              boxShadow: "0 10px 24px rgba(18, 22, 33, 0.16)",
              display: "grid",
              gap: "0.35rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.35rem" }}>
              <strong style={{ fontSize: "0.76rem", lineHeight: 1.28, color: "var(--primary-dark)" }}>
                {pendingLead.lead.business_name || "A supplier"} accepted your request
              </strong>
              <button
                type="button"
                aria-label="Dismiss supplier decision prompt"
                onClick={() => setPendingLead(null)}
                style={{
                  width: "22px",
                  height: "22px",
                  borderRadius: "999px",
                  background: "var(--soft)",
                  border: "1px solid var(--border)",
                  color: "var(--muted)",
                  fontSize: "0.85rem",
                  lineHeight: 1,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                ×
              </button>
            </div>
            {pendingLead.lead.customer_decision_deadline && (
              <p className="ek-small text-muted" style={{ margin: 0, fontSize: "0.68rem", lineHeight: 1.3 }}>
                Decide by {new Date(pendingLead.lead.customer_decision_deadline).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              </p>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.35rem", marginTop: "0.05rem" }}>
              {(["ACCEPT", "REJECT"] as const).map((decision) => (
                <button
                  key={decision}
                  type="button"
                  disabled={decidingLead}
                  className={decision === "ACCEPT" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm"}
                  style={{ width: "100%", minHeight: "30px", padding: "0.2rem 0.45rem", justifyContent: "center", fontSize: "0.72rem", fontWeight: 600 }}
                  onClick={async () => {
                    const reason = decision === "REJECT"
                      ? window.prompt("Reject this reply and move to the next choice? Optional reason", "")
                      : window.confirm("Confirm this supplier and share contact details?") ? "" : null;
                    if (reason === null) return;
                    setDecidingLead(true);
                    try {
                      await decideCustomerLead(pendingLead.lead.id, decision, reason);
                      setPendingLead(null);
                    } finally {
                      setDecidingLead(false);
                    }
                  }}
                >
                  {decision === "ACCEPT" ? "Accept" : "Reject"}
                </button>
              ))}
            </div>
          </aside>
        )}
        {isApprovedSupplier && needsPlanPayment && !planBannerDismissed && !pathname.startsWith("/supplier/subscription") && (
          <aside
            role="status"
            aria-label="Subscription payment reminder"
            style={{
              position: "fixed",
              top: "6.75rem",
              right: "1.25rem",
              zIndex: 85,
              width: "min(340px, calc(100vw - 2rem))",
              padding: "0.95rem 1.1rem",
              borderRadius: "16px",
              border: "1px solid color-mix(in srgb, var(--accent) 50%, var(--border))",
              background: "linear-gradient(145deg, var(--soft-gold), var(--surface) 72%)",
              boxShadow: "0 14px 36px rgba(18, 22, 33, 0.16)",
              display: "grid",
              gap: "0.45rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
              <strong style={{ fontSize: "0.92rem", color: "var(--primary-dark)", lineHeight: 1.35 }}>
                Your business is approved — complete payment to go live
              </strong>
              <button
                type="button"
                aria-label="Dismiss payment reminder"
                onClick={() => setPlanBannerDismissed(true)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--muted)",
                  fontSize: "1.15rem",
                  lineHeight: 1,
                  cursor: "pointer",
                  padding: "0.1rem 0.25rem",
                }}
              >
                ×
              </button>
            </div>
            <p className="ek-small text-muted" style={{ margin: 0, lineHeight: 1.45 }}>
              Choose and pay for a subscription plan to make your business and listings visible to customers on the website.
            </p>
            <Link className="btn btn-primary btn-sm" to="/supplier/subscription" style={{ width: "fit-content", marginTop: "0.15rem" }}>
              Choose Plan &amp; Pay →
            </Link>
          </aside>
        )}
        {reducedMotion ? (
          <Outlet />
        ) : (
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        )}
      </div>

      <WebsiteFooter />
      <motion.div
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: "3px",
          transformOrigin: "0% 50%",
          scaleX: reducedMotion ? scrollYProgress : scrollScaleX,
          background: "linear-gradient(90deg, var(--primary), #f59e0b, var(--plum))",
          zIndex: 1300,
          pointerEvents: "none",
        }}
      />
      <FirstVisitTerms />
      <WelcomeGuideModal />

      <div className="ek-site-dock">
        {showSummary && (
          <aside
            className="ek-site-plan-summary"
            aria-label="Event plan and shortlist summary"
          >
            <div className="ek-plan-mobile">
              <strong>{items.length ? formatINR(estimatedTotal) : "Your shortlist"}</strong>
              <small>
                {items.length > 0 && (items.length === 1 ? "1 service" : items.length + " services")}
                {items.length > 0 && shortlistIds.length > 0 && " \u00b7 "}
                {shortlistIds.length > 0 && shortlistIds.length + " shortlisted"}
              </small>
            </div>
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

            <Link
              className="btn btn-primary btn-sm"
              to="/package-builder"
              style={{ borderRadius: "999px", paddingInline: "1rem" }}
            >
              <span className="ek-plan-desktop">Open my plan &rarr;</span>
              <span className="ek-plan-mobile">View plan</span>
            </Link>

            <button
              type="button"
              className="ek-site-dismiss"
              aria-label="Hide event plan summary"
              onClick={() => setDrawerHidden(true)}
              style={{ borderRadius: "999px" }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </aside>
        )}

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
                  isActive ? " active" : ""
                }`
              }
              aria-label={item.label}
            >
              <span className="ek-site-bottom-icon">
                <NavigationIcon name={item.icon} />

              </span>

              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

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
