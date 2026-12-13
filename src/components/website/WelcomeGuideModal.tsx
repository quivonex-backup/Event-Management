import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import {
  useAuth,
  type PortalView,
} from "../../context/AuthContext";

type GuideAction = {
  title: string;
  description: string;
  path: string;
  label: string;
  view: PortalView;
};

export function WelcomeGuideModal() {
  const navigate = useNavigate();

  const {
    user,
    portalView,
    setPortalView,
    welcomeOpen,
    dismissWelcome,
  } = useAuth();

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const isOpen = Boolean(user && welcomeOpen);

  const supplierAccount = Boolean(
    user?.is_supplier ||
      user?.role?.toUpperCase() === "SUPPLIER",
  );

  const businessView =
    supplierAccount && portalView === "supplier";

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const frame = window.requestAnimationFrame(() => {
      closeRef.current?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        dismissWelcome();
        return;
      }

      if (event.key !== "Tab") return;

      const controls = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
        ) ?? [],
      ).filter(
        (element) =>
          element.getClientRects().length > 0 &&
          element.getAttribute("aria-hidden") !== "true",
      );

      const first = controls[0];
      const last = controls[controls.length - 1];

      if (!first || !last) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const active = document.activeElement;
      const outside = !dialogRef.current?.contains(active);

      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || outside)
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;

      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, dismissWelcome]);

  if (!user || !isOpen) return null;

  const displayName =
    [user.first_name, user.last_name]
      .filter(Boolean)
      .join(" ")
      .trim() || "there";

  const customerActions: GuideAction[] = [
    {
      title: "Plan my event",
      description:
        "Choose services and put your event requirements together.",
      path: "/package-builder",
      label: "Start planning",
      view: "customer",
    },
    {
      title: "Explore services",
      description:
        "Browse options by location, category and budget.",
      path: "/services",
      label: "Browse services",
      view: "customer",
    },
    {
      title: "Track my requests",
      description:
        "Review your submitted requests and their progress.",
      path: "/customer/requests",
      label: "View requests",
      view: "customer",
    },
  ];

  const supplierActions: GuideAction[] = [
    {
      title: "Business profile",
      description:
        "Review your business details and the locations you serve.",
      path: "/supplier/profile",
      label: "Open profile",
      view: "supplier",
    },
    {
      title: "Verification documents",
      description:
        "Upload your KYC documents and check verification progress.",
      path: "/supplier/kyc",
      label: "View verification",
      view: "supplier",
    },
    {
      title: "Listings and leads",
      description:
        "Manage your service listings and review customer leads.",
      path: "/supplier/dashboard",
      label: "Open workspace",
      view: "supplier",
    },
  ];

  const actions = businessView
    ? supplierActions
    : customerActions;

  const supplierStatus = user.supplier_status;

  const statusMessage =
    supplierStatus === "PENDING"
      ? "Your supplier application is awaiting review. Complete your profile and documents."
      : supplierStatus === "REJECTED"
        ? "Your supplier application needs attention. Review the feedback in your business profile."
        : supplierStatus === "BLOCKED"
          ? "Supplier access is restricted. Check your account details or contact support."
          : supplierStatus === "APPROVED"
            ? "Your supplier profile is approved. Listing approval and subscription rules still apply."
            : "Complete your business profile and verification to prepare your supplier account.";

  function goTo(path: string, view: PortalView) {
    setPortalView(view);
    dismissWelcome();
    navigate(path);
  }

  return createPortal(
    <div
      className="ek-welcome-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          dismissWelcome();
        }
      }}
    >
      <style>{`
        .ek-welcome-overlay {
          position: fixed;
          inset: 0;
          z-index: 1500;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow-y: auto;
          padding: max(16px, env(safe-area-inset-top))
            max(16px, env(safe-area-inset-right))
            max(16px, env(safe-area-inset-bottom))
            max(16px, env(safe-area-inset-left));
          background: rgb(0 0 0 / 48%);
        }

        .ek-welcome-panel {
          width: 100%;
          max-width: 660px;
          max-height: calc(100dvh - 48px);
          overflow-y: auto;
          overscroll-behavior: contain;
          border: 1px solid var(--border);
          border-radius: 18px;
          background: var(--surface);
          color: var(--text);
          box-shadow: 0 20px 64px rgb(0 0 0 / 20%);
        }

        .ek-welcome-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 24px 24px 18px;
          border-bottom: 1px solid var(--border);
        }

        .ek-welcome-eyebrow {
          margin: 0 0 8px;
          color: var(--primary);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .ek-welcome-header h2 {
          margin: 0;
          font-size: clamp(21px, 3vw, 26px);
          line-height: 1.3;
          overflow-wrap: anywhere;
        }

        .ek-welcome-description {
          margin: 9px 0 0;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.6;
        }

        .ek-welcome-close {
          display: grid;
          place-items: center;
          flex: 0 0 44px;
          width: 44px;
          min-height: 44px;
          border: 1px solid var(--border);
          border-radius: 10px;
          background: transparent;
          color: var(--text);
          font-size: 22px;
          cursor: pointer;
        }

        .ek-welcome-body {
          display: grid;
          gap: 16px;
          padding: 20px 24px;
        }

        .ek-welcome-switch {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 6px;
          padding: 5px;
          border: 1px solid var(--border);
          border-radius: 11px;
        }

        .ek-welcome-switch button {
          min-width: 0;
          min-height: 44px;
          padding: 9px 10px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--muted);
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }

        .ek-welcome-switch button[aria-pressed="true"] {
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .ek-welcome-status {
          margin: 0;
          padding: 12px;
          border: 1px solid var(--border);
          border-left: 3px solid var(--primary);
          border-radius: 9px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.6;
        }

        .ek-welcome-list {
          display: grid;
          gap: 10px;
          padding: 0;
          margin: 0;
          list-style: none;
        }

        .ek-welcome-item {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          min-width: 0;
          padding: 14px;
          border: 1px solid var(--border);
          border-radius: 11px;
        }

        .ek-welcome-number {
          display: grid;
          place-items: center;
          flex: 0 0 28px;
          height: 28px;
          border: 1px solid var(--border);
          border-radius: 9px;
          color: var(--primary);
          font-size: 12px;
          font-weight: 700;
        }

        .ek-welcome-item-copy {
          flex: 1;
          min-width: 0;
        }

        .ek-welcome-item h3 {
          margin: 0;
          color: var(--text);
          font-size: 14px;
          line-height: 1.5;
        }

        .ek-welcome-item p {
          margin: 4px 0 6px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.6;
        }

        .ek-welcome-action {
          min-height: 44px;
          padding: 6px 0;
          border: 0;
          background: transparent;
          color: var(--primary);
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          text-align: left;
          cursor: pointer;
        }

        .ek-welcome-footer {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: 10px;
          padding: 16px 24px 22px;
          border-top: 1px solid var(--border);
        }

        .ek-welcome-footer .btn {
          min-height: 46px;
          padding: 10px 16px;
          border-radius: 9px;
          font-size: 13px;
          white-space: normal;
        }

        .ek-welcome-note {
          margin: 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .ek-welcome-panel button:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        @media (hover: hover) {
          .ek-welcome-action:hover {
            text-decoration: underline;
          }
        }

        @media (max-width: 480px) {
          .ek-welcome-overlay {
            padding: 12px;
          }

          .ek-welcome-panel {
            max-height: calc(100dvh - 24px);
            border-radius: 14px;
          }

          .ek-welcome-header {
            padding: 18px 16px 16px;
          }

          .ek-welcome-body {
            padding: 16px;
          }

          .ek-welcome-footer {
            padding: 16px;
          }

          .ek-welcome-footer .btn {
            flex: 1 1 100%;
          }

          .ek-welcome-item {
            padding: 12px;
            gap: 10px;
          }
        }
      `}</style>

      <div
        ref={dialogRef}
        className="ek-welcome-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ek-welcome-title"
        aria-describedby="ek-welcome-description"
        tabIndex={-1}
      >
        <header className="ek-welcome-header">
          <div>
            <p className="ek-welcome-eyebrow">
              {businessView ? "Your supplier workspace" : "Welcome to Event Karya"}
            </p>

            <h2 id="ek-welcome-title">
              Welcome, {displayName}
            </h2>

            <p
              id="ek-welcome-description"
              className="ek-welcome-description"
            >
              {businessView
                ? "Here’s where to manage your business and prepare your services."
                : "Choose your next step to start planning or track an existing request."}
            </p>
          </div>

          <button
            ref={closeRef}
            type="button"
            className="ek-welcome-close"
            aria-label="Close welcome guide"
            onClick={dismissWelcome}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className="ek-welcome-body">
          {supplierAccount && (
            <div
              className="ek-welcome-switch"
              role="group"
              aria-label="Choose how to use your account"
            >
              <button
                type="button"
                aria-pressed={!businessView}
                onClick={() => setPortalView("customer")}
              >
                Plan an event
              </button>

              <button
                type="button"
                aria-pressed={businessView}
                onClick={() => setPortalView("supplier")}
              >
                Manage my business
              </button>
            </div>
          )}

          {businessView && (
            <p className="ek-welcome-status">{statusMessage}</p>
          )}

          <ol className="ek-welcome-list">
            {actions.map((action, index) => (
              <li className="ek-welcome-item" key={action.path}>
                <span className="ek-welcome-number" aria-hidden="true">
                  {index + 1}
                </span>

                <div className="ek-welcome-item-copy">
                  <h3>{action.title}</h3>
                  <p>{action.description}</p>

                  <button
                    type="button"
                    className="ek-welcome-action"
                    onClick={() => goTo(action.path, action.view)}
                  >
                    {action.label} →
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <p className="ek-welcome-note">
            {businessView
              ? "Plan visibility and available actions depend on your account, subscription and approval status."
              : "You can reopen this guide from your account menu whenever you need it."}
          </p>
        </div>

        <footer className="ek-welcome-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={dismissWelcome}
          >
            Continue exploring
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              goTo(
                businessView
                  ? "/supplier/dashboard"
                  : "/package-builder",
                businessView ? "supplier" : "customer",
              )
            }
          >
            {businessView ? "Open business dashboard →" : "Plan my event →"}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export default WelcomeGuideModal;