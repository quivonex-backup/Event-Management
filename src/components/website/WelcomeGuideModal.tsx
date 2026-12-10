import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

export function WelcomeGuideModal() {
  const navigate = useNavigate();
  const { user, portalView, welcomeOpen, dismissWelcome } = useAuth();

  useEffect(() => {
    if (!welcomeOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") dismissWelcome();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [welcomeOpen, dismissWelcome]);

  if (!user || !welcomeOpen) return null;

  const isSupplier = Boolean(
    (user.is_supplier || user.role?.toUpperCase() === "SUPPLIER") &&
      portalView === "supplier",
  );

  const displayName =
    [user.first_name, user.last_name].filter(Boolean).join(" ") ||
    user.email.split("@")[0] ||
    "there";

  const steps = isSupplier
    ? [
        {
          icon: "🏢",
          title: "1. Complete Business Profile & KYC",
          copy: "Add your business details, cities served, and verification documents to get approved.",
          to: "/supplier/profile",
          cta: "Open Profile",
        },
        {
          icon: "💎",
          title: "2. Activate a Subscription Plan",
          copy: "Pick a plan to publish services publicly and start receiving customer event leads.",
          to: "/supplier/payments",
          cta: "View Plans",
        },
        {
          icon: "📋",
          title: "3. Create Service Listings",
          copy: "Upload photos, set starting pricing, and submit your services for quick approval.",
          to: "/supplier/listings/create",
          cta: "Add Listing",
        },
        {
          icon: "💬",
          title: "4. Send Quotes & Connect",
          copy: "Review matched leads, submit quotes, and unlock direct customer contact details.",
          to: "/supplier/leads",
          cta: "View Leads",
        },
      ]
    : [
        {
          icon: "🔍",
          title: "1. Browse Verified Vendors",
          copy: "Explore venues, caterers, decorators, and photographers filtered by city and budget.",
          to: "/services",
          cta: "Browse Services",
        },
        {
          icon: "📦",
          title: "2. Build Your Event Package",
          copy: "Shortlist services into one package, set your event date & budget, and submit once.",
          to: "/package-builder",
          cta: "Build Package",
        },
        {
          icon: "📊",
          title: "3. Track Requests & Quotes",
          copy: "Monitor your request timeline, compare vendor quotes, and confirm your event.",
          to: "/customer/dashboard",
          cta: "My Requests",
        },
        {
          icon: "🤝",
          title: "4. Connect Directly",
          copy: "Once confirmed, unlock supplier contact info, leave reviews, or raise support tickets.",
          to: "/account/profile",
          cta: "My Profile",
        },
      ];

  function goTo(to: string) {
    dismissWelcome();
    navigate(to);
  }

  return (
    <div
      className="ek-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ek-welcome-title"
      onClick={dismissWelcome}
    >
      <div
        className="ek-modal-dialog"
        style={{
          maxWidth: "42rem",
          width: "min(94vw, 42rem)",
          maxHeight: "90dvh",
          overflowY: "auto",
          padding: "clamp(1.25rem, 3vw, 1.85rem)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "1rem",
            marginBottom: "1rem",
          }}
        >
          <div>
            <span className="badge badge-gold" style={{ marginBottom: "0.45rem" }}>
              {isSupplier ? "Supplier Quick Start" : "Welcome to Event Karya"}
            </span>
            <h2 id="ek-welcome-title" style={{ margin: 0, color: "var(--primary-dark)" }}>
              Welcome, {displayName}! Here&apos;s what you can do
            </h2>
            <p className="text-muted ek-small" style={{ margin: "0.3rem 0 0" }}>
              {isSupplier
                ? "Follow these simple steps to set up your business and win event bookings."
                : "Everything you need to plan, bundle, and book verified event vendors in one place."}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close welcome guide"
            onClick={dismissWelcome}
            style={{ flexShrink: 0 }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 15.5rem), 1fr))",
            gap: "0.75rem",
            marginBottom: "1.25rem",
          }}
        >
          {steps.map((step) => (
            <div
              key={step.title}
              className="card"
              style={{
                padding: "0.95rem",
                background: "var(--page)",
                display: "grid",
                gap: "0.45rem",
                alignContent: "space-between",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginBottom: "0.25rem" }}>
                  <span aria-hidden="true" style={{ fontSize: "1.15rem" }}>{step.icon}</span>
                  <strong style={{ fontSize: "0.92rem", color: "var(--text)" }}>{step.title}</strong>
                </div>
                <p className="text-muted ek-caption" style={{ margin: 0, lineHeight: 1.5 }}>
                  {step.copy}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifySelf: "start", marginTop: "0.25rem" }}
                onClick={() => goTo(step.to)}
              >
                {step.cta} →
              </button>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
            paddingTop: "0.75rem",
            borderTop: "1px solid var(--border)",
          }}
        >
          <span className="ek-caption text-muted">
            You can reopen this guide anytime from your Account menu.
          </span>
          <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={dismissWelcome}
            >
              Got it
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                goTo(isSupplier ? "/supplier/dashboard" : "/package-builder")
              }
            >
              {isSupplier ? "Go to Supplier Dashboard →" : "Start Building Package →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WelcomeGuideModal;
