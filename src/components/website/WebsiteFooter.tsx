import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

const CURRENT_YEAR = new Date().getFullYear();
const MOBILE_QUERY = "(max-width: 40rem)";

/** True on phones. Footer sections become accordions only there. */
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(MOBILE_QUERY).matches,
  );

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}

function FooterSection({
  id,
  title,
  isMobile,
  className = "",
  children,
}: {
  id: string;
  title: ReactNode;
  isMobile: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const expanded = !isMobile || open;

  return (
    <div className={`ek-footer-col ${expanded ? "is-open" : ""} ${className}`}>
      <h3 className="ek-footer-heading">
        {isMobile ? (
          <button
            type="button"
            className="ek-footer-toggle"
            aria-expanded={open}
            aria-controls={`ek-footer-${id}`}
            onClick={() => setOpen((v) => !v)}
          >
            <span>{title}</span>
            <svg
              className="ek-footer-chevron"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        ) : (
          title
        )}
      </h3>
      <div id={`ek-footer-${id}`} className="ek-footer-col-body">
        {children}
      </div>
    </div>
  );
}

export function WebsiteFooter() {
  const { user, portalView, isApprovedSupplier: isSupplier } = useAuth();
  const isMobile = useIsMobile();


  return (
    <footer className="ek-footer">
      <style>{`
        @keyframes ekFooterUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .ek-footer {
          margin-top: auto;
          background: linear-gradient(180deg, color-mix(in srgb, var(--soft) 52%, var(--surface)) 0%, var(--surface) 100%);
          color: var(--text);
          border-top: 3px solid var(--primary);
        }
        .ek-footer-main > * {
          animation: ekFooterUp 460ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        .ek-footer-main > *:nth-child(2) { animation-delay: 50ms; }
        .ek-footer-main > *:nth-child(3) { animation-delay: 100ms; }
        .ek-footer-main > *:nth-child(4) { animation-delay: 150ms; }
        .ek-footer-main > *:nth-child(5) { animation-delay: 200ms; }
        .ek-footer-main > *:nth-child(6) { animation-delay: 250ms; }
        .ek-social-row a {
          transition: transform 180ms ease, background-color 180ms ease, border-color 180ms ease, color 180ms ease;
        }
        .ek-social-row a:hover {
          transform: translateY(-3px);
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-footer-main > * { animation: none; }
          .ek-social-row a { transition: none; }
        }

        .ek-footer-main {
          padding-block: clamp(2rem, 4.5vw, 3.5rem) clamp(1.5rem, 3vw, 2.5rem);
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(0, 1.2fr);
          gap: clamp(1.5rem, 3.5vw, 2.75rem);
          align-items: start;
        }

        .ek-footer-main > * { min-width: 0; }
        .ek-footer-brandcol { grid-column: 1 / -1; }
        @media (min-width: 40.01rem) {
          .ek-footer-brandcol {
            display: flex;
            align-items: center;
            gap: 1.75rem;
            padding-bottom: 1.5rem;
            border-bottom: 1px solid var(--border);
          }
          .ek-footer-brandcol .ek-footer-tagline { margin: 0; max-width: 60ch; flex: 1; }
          .ek-footer-brandcol .ek-social-row { margin: 0 0 0 auto; }
        }

        .ek-footer-brand {
          display: inline-flex;
          align-items: center;
          gap: 0.65rem;
          text-decoration: none;
        }

        .ek-footer-emblem {
          width: 48px;
          height: 36px;
          border-radius: 9px;
          background: #ffffff;
          border: 1px solid var(--border);
          overflow: hidden;
          display: grid;
          place-items: center;
          flex-shrink: 0;
        }

        .ek-footer-emblem img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: 50% 34%;
          transform: scale(2.85);
          transform-origin: 50% 36%;
        }

        .ek-footer-tagline {
          margin: 0.9rem 0 1.15rem;
          color: var(--muted);
          font-size: 0.9rem;
          line-height: 1.6;
          max-width: 34ch;
        }

        .ek-social-row {
          display: flex;
          gap: 0.6rem;
          align-items: center;
          flex-wrap: wrap;
        }

        .ek-social-pill {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 999px;
          border: 1px solid var(--border);
          background: var(--page);
          display: grid;
          place-items: center;
          text-decoration: none;
          color: var(--text);
          transition: border-color 180ms ease-out, color 180ms ease-out, transform 180ms ease-out;
        }

        .ek-social-pill:hover {
          background: var(--primary);
          border-color: var(--primary);
          color: #ffffff;
          transform: translateY(-2px);
        }

        .ek-footer-heading {
          margin: 0 0 0.85rem;
          padding-bottom: 0.4rem;
          border-bottom: 1px solid color-mix(in srgb, var(--primary) 16%, transparent);
          font-family: var(--font-display);
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--plum);
        }

        .ek-footer-toggle {
          all: unset;
          box-sizing: border-box;
          width: 100%;
          min-height: 3rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          cursor: pointer;
          font: inherit;
          text-transform: inherit;
          letter-spacing: inherit;
          color: inherit;
          -webkit-tap-highlight-color: transparent;
        }

        .ek-footer-toggle:focus-visible {
          outline: 2px solid var(--plum);
          outline-offset: 2px;
          border-radius: 6px;
        }

        .ek-footer-chevron { transition: transform 200ms ease-out; flex-shrink: 0; }
        .ek-footer-toggle[aria-expanded="true"] .ek-footer-chevron { transform: rotate(180deg); }

        .ek-footer-links {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0.2rem;
        }

        .ek-footer-links a,
        .ek-footer-contact-item {
          display: inline-flex;
          align-items: center;
          min-height: 2.5rem;
          color: var(--muted);
          font-size: 0.9rem;
          font-weight: 500;
          text-decoration: none;
          line-height: 1.45;
          overflow-wrap: anywhere;
          transition: color 160ms ease-out;
        }

        .ek-footer-links a:hover,
        .ek-footer-contact-link:hover {
          color: var(--plum);
        }

        .ek-footer-help {
          color: var(--primary) !important;
          font-weight: 600 !important;
        }

        .ek-footer-bottom {
          border-top: 1px solid var(--border);
          padding-block: 1.15rem;
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          gap: 0.85rem;
          font-size: 0.84rem;
          color: var(--muted);
        }

        .ek-footer-bottom > :first-child { justify-self: start; }
        .ek-footer-bottom > .ek-footer-powered { justify-self: center; text-align: center; }
        .ek-footer-bottom > .ek-footer-bottom-links { justify-self: end; }

        .ek-footer-bottom-links {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.35rem 1.15rem;
        }

        .ek-footer-bottom-links a {
          color: var(--muted);
          text-decoration: none;
          font-weight: 500;
          padding-block: 0.5rem;
        }

        .ek-footer-bottom-links a:hover {
          color: var(--plum);
        }

        /* ---------- Tablet ---------- */
        @media (max-width: 64rem) {
          .ek-footer-main {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .ek-footer-brandcol { grid-column: 1 / -1; }
          .ek-footer-tagline { max-width: 56ch; }
          .ek-footer-contactcol { grid-column: 1 / -1; }
          .ek-footer-contactcol .ek-footer-links {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            column-gap: 1.5rem;
          }
        }

        /* ---------- Phone: accordions ---------- */
        @media (max-width: 40rem) {
          .ek-footer-main {
            grid-template-columns: 1fr;
            gap: 0;
            padding-block: 1.75rem 0.5rem;
          }

          .ek-footer-brandcol {
            padding-bottom: 1.5rem;
            text-align: center;
          }
          .ek-footer-brandcol .ek-footer-tagline {
            margin-inline: auto;
            max-width: 38ch;
          }
          .ek-footer-brandcol .ek-social-row { justify-content: center; }

          .ek-footer-col {
            border-top: 1px solid var(--border);
          }
          .ek-footer-col:last-child {
            border-bottom: 1px solid var(--border);
          }
          .ek-footer-col .ek-footer-heading { margin: 0; }

          .ek-footer-col-body {
            display: none;
            padding-bottom: 0.9rem;
          }
          .ek-footer-col.is-open .ek-footer-col-body { display: block; }

          .ek-footer-contactcol .ek-footer-links {
            grid-template-columns: 1fr;
          }
          .ek-footer-contact-item { min-height: 2.25rem; }

          .ek-footer-bottom {
            grid-template-columns: 1fr;
            justify-items: center;
            text-align: center;
            gap: 0.4rem;
            padding-block: 0.85rem 0.5rem;
            border-top: 1px solid var(--border);
          }
          .ek-footer-bottom > .ek-footer-bottom-links {
            order: 2;
          }
          .ek-footer-bottom > .ek-footer-powered {
            order: 3;
          }
          .ek-footer-bottom > :first-child,
          .ek-footer-bottom > .ek-footer-powered,
          .ek-footer-bottom > .ek-footer-bottom-links {
            justify-self: center;
          }
          .ek-footer-bottom-links { justify-content: center; }
        }

        /* Keep the last row clear of the fixed mobile bottom nav + home indicator */
        @media (max-width: 48rem) {
          .ek-footer { padding-bottom: env(safe-area-inset-bottom, 0px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .ek-footer-chevron, .ek-social-pill { transition: none; }
        }
      `}</style>

      <div className="container">
        <div className="ek-footer-main">
          <div className="ek-footer-brandcol">
            <Link to="/" className="ek-footer-brand">
              <span className="ek-footer-emblem">
                <img
                  src={`${import.meta.env.BASE_URL}ek-logo.webp`}
                  alt="Event Karya"
                  loading="lazy"
                />
              </span>
              <strong
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "1.15rem",
                  color: "var(--text)",
                }}
              >
                Event <span style={{ color: "var(--plum)" }}>Karya</span>
              </strong>
            </Link>
            <p className="ek-footer-tagline">
              Plan Your Perfect Event, All in One Place — build curated
              celebration packages and connect with KYC-verified suppliers
              across India.
            </p>
            <div className="ek-social-row">
              <a href="mailto:support@eventkarya.in" className="ek-social-pill" aria-label="Email Event Karya" title="Email support">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </a>
            </div>
          </div>

          <FooterSection id="quick" title="Start Planning" isMobile={isMobile}>
            <ul className="ek-footer-links">
              <li><Link to="/services">Search by Vendor</Link></li>
              <li><Link to="/services?browse=city&state_id=&city_id=">Search by City</Link></li>
              <li><Link to="/venues">Find Venues</Link></li>
              <li><Link to="/package-builder">Build Event Package</Link></li>
              <li><Link to="/customer/dashboard">My Requests</Link></li>
              <li><Link to="/customer/notifications">Notifications</Link></li>
            </ul>
          </FooterSection>

          <FooterSection id="ideas" title="Wedding Ideas" isMobile={isMobile}>
            <ul className="ek-footer-links">
              <li><Link to="/wedding-ideas">Inspiration Gallery</Link></li>
              <li><Link to="/wedding-ideas?style=destination">Destination Weddings</Link></li>
              <li><Link to="/invitations">Wedding Card Maker</Link></li>
              <li><Link to="/invitations?type=save-date">Save the Date</Link></li>
            </ul>
          </FooterSection>

          <FooterSection id="vendors" title="Wedding Services" isMobile={isMobile}>
            <ul className="ek-footer-links">
              {[
                ["Wedding Photography", "photography"],
                ["Bridal Makeup & Hair", "makeup"],
                ["Wedding Decor", "decor"],
                ["Mehendi Artists", "mehendi"],
                ["Wedding Catering", "catering"],
                ["Music & DJs", "DJ"],
                ["Wedding Planners", "planner"],
              ].map(([label, keyword]) => (
                <li key={keyword}><Link to={`/services?search=${encodeURIComponent(keyword)}`}>{label}</Link></li>
              ))}
            </ul>
          </FooterSection>

          {isSupplier ? <FooterSection id="suppliers" title="For Suppliers" isMobile={isMobile}>
            <ul className="ek-footer-links">
              <li><Link to="/supplier/profile">Business Profile</Link></li>
              <li><Link to="/supplier/dashboard">Supplier Dashboard</Link></li>
              <li><Link to="/subscription-plans">Plans &amp; Pricing</Link></li>
              <li><Link to="/supplier/listings">Manage Listings</Link></li>
              <li><Link to="/supplier/leads">Leads &amp; Quotes</Link></li>
            </ul>
          </FooterSection> : (
            <FooterSection id="account" title="My Account" isMobile={isMobile}>
              <ul className="ek-footer-links">
                <li><Link to="/account/settings">Settings</Link></li>
                <li><Link to="/account/profile?tab=saved">Saved services</Link></li>
                <li><Link to="/compare">Compare suppliers</Link></li>
                <li><Link to="/customer/support">Help &amp; support</Link></li>
              </ul>
            </FooterSection>
          )}

          <FooterSection
            id="contact"
            title="Event Karya"
            isMobile={isMobile}
            className="ek-footer-contactcol"
          >
            <div className="ek-footer-links">
              <Link to="/">Home</Link>
              <Link to="/about">About Event Karya</Link>
              <Link to="/terms-and-conditions#terms-6">Cancellations &amp; Refunds</Link>
              <Link to="/contact" className="ek-footer-contact-item ek-footer-contact-link">Contact us</Link>
              <a href="mailto:support@eventkarya.in" className="ek-footer-contact-item ek-footer-contact-link">
                support@eventkarya.in
              </a>
              <a href="tel:+912048509900" className="ek-footer-contact-item ek-footer-contact-link">
                +91 20 4850 9900 (9 AM – 8 PM)
              </a>
              <span className="ek-footer-contact-item">
                Pune · Mumbai · Delhi NCR · Bengaluru
              </span>
              <Link
                to={isSupplier && portalView === "supplier" ? "/supplier/support" : "/customer/support"}
                className="ek-footer-contact-item ek-footer-contact-link ek-footer-help"
              >
                Help Center →
              </Link>
            </div>
          </FooterSection>
        </div>

        <div className="ek-footer-bottom">
          <span>© {CURRENT_YEAR} Event Karya · All rights reserved.</span>
          <span className="ek-footer-powered" style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
            Powered by{" "}
            <a
              href="https://quivonex.com"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "var(--text)",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Quivonex Solutions
            </a>
          </span>
          <div className="ek-footer-bottom-links">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms-and-conditions">Terms and Conditions</Link>
            {user ? (
              <Link
                to={
                  isSupplier && portalView === "supplier"
                    ? "/supplier/dashboard"
                    : "/customer/dashboard"
                }
              >
                Go to Workspace
              </Link>
            ) : (
              <>
                <Link to="/login">Login / Register</Link>
                <Link to="/register">Create an account</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}

export default WebsiteFooter;